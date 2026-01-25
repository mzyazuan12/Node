// ============================================
// AI Debugging Agent Core
// Main agent loop with tool selection, memory, and strategies
// ============================================

import { getOpenRouterClient } from '../openrouter/client';
import { OpenRouterMessage, PlannerOutput, CoderOutput, FileEdit } from '../openrouter/types';
import {
    AgentState,
    AgentConfig,
    AgentResult,
    AgentAction,
    AgentActionType,
    DiagnosedError,
    DiagnosisResult,
    MemoryEntry,
    ToolInvocation,
    FixStrategy,
    PlannedFix,
} from './types';
import { diagnoseErrors, formatDiagnosisForLLM, areErrorsFixable } from './diagnosis';
import { executeTool, getToolDescriptions, ToolContext } from './tools';
import { ContextEngine, FileContext } from './context';

/**
 * Default agent configuration
 */
const DEFAULT_CONFIG: AgentConfig = {
    maxIterations: 10,
    maxFixAttempts: 3,
    timeoutMs: 10 * 60 * 1000, // 10 minutes
    enableRollback: true,
    enableSelfReflection: true,
    verboseLogging: true,
    fixStrategies: [
        'direct_fix',
        'type_annotation',
        'import_fix',
        'null_check',
        'optional_chaining',
        'type_guard',
        'fallback_safe',
    ],
    skipCategories: [],
};

/**
 * Log callback type
 */
export type AgentLogCallback = (message: string, level: 'info' | 'success' | 'error' | 'warning' | 'debug') => void;

/**
 * AI Debugging Agent
 * Handles the complete debugging loop with tools, memory, and strategies
 */
export class DebuggingAgent {
    private config: AgentConfig;
    private state: AgentState;
    private contextEngine: ContextEngine;
    private toolContext: ToolContext;
    private onLog: AgentLogCallback;
    private plan: PlannerOutput;

    constructor(
        workspaceDir: string,
        contextEngine: ContextEngine,
        plan: PlannerOutput,
        config: Partial<AgentConfig> = {},
        onLog: AgentLogCallback = console.log
    ) {
        this.config = { ...DEFAULT_CONFIG, ...config };
        this.contextEngine = contextEngine;
        this.plan = plan;
        this.onLog = onLog;

        this.state = {
            phase: 'initializing',
            iteration: 0,
            maxIterations: this.config.maxIterations,
            errors: [],
            fixedErrors: [],
            failedFixes: [],
            memory: [],
            actions: [],
            fileVersions: new Map(),
            startTime: Date.now(),
            lastActionTime: Date.now(),
        };

        this.toolContext = {
            workspaceDir,
            fileVersions: this.state.fileVersions,
            log: (msg) => this.onLog(msg, 'info'),
        };
    }

    /**
     * Run the debugging agent
     */
    async run(
        failingStep: string,
        errorOutput: string,
        currentFiles: { path: string; content: string }[]
    ): Promise<AgentResult> {
        const startTime = Date.now();

        try {
            // Phase 1: Diagnose errors
            this.state.phase = 'diagnosing';
            const diagnosis = await this.diagnosePhase(failingStep, errorOutput);

            if (diagnosis.errors.length === 0) {
                this.onLog('No errors to fix', 'success');
                return this.buildResult(true);
            }

            if (!areErrorsFixable(diagnosis)) {
                this.onLog('Errors are not automatically fixable', 'warning');
                return this.buildResult(false);
            }

            this.state.errors = diagnosis.errors;
            this.addMemory('observation', `Diagnosed ${diagnosis.errors.length} errors. Root cause: ${diagnosis.summary.rootCause?.message || 'Unknown'}`);

            // Phase 2: Investigate and gather context
            this.state.phase = 'investigating';
            const context = await this.investigatePhase(diagnosis, currentFiles);

            // Phase 3: Plan fixes
            this.state.phase = 'planning';
            const fixes = await this.planFixesPhase(diagnosis, context);

            // Phase 4: Execute fixes iteratively
            this.state.phase = 'fixing';
            const fixResult = await this.executeFixesPhase(fixes, diagnosis, context);

            if (!fixResult.success) {
                // Phase 5: Self-reflection if fixes failed
                if (this.config.enableSelfReflection) {
                    this.state.phase = 'reflecting';
                    await this.reflectPhase();
                }
            }

            this.state.phase = fixResult.success ? 'complete' : 'failed';
            return this.buildResult(fixResult.success);

        } catch (error) {
            const errorMsg = error instanceof Error ? error.message : 'Unknown error';
            this.onLog(`Agent failed: ${errorMsg}`, 'error');
            this.state.phase = 'failed';
            return this.buildResult(false);
        }
    }

    /**
     * Phase 1: Diagnose errors
     */
    private async diagnosePhase(failingStep: string, errorOutput: string): Promise<DiagnosisResult> {
        this.onLog('Diagnosing errors...', 'info');

        const diagnosis = diagnoseErrors(errorOutput, failingStep);

        this.addAction('diagnose', `Diagnosed ${diagnosis.errors.length} errors`, []);

        // Log diagnosis summary
        if (this.config.verboseLogging) {
            this.onLog(`Found ${diagnosis.summary.total} errors:`, 'info');
            Object.entries(diagnosis.summary.byCategory).forEach(([cat, count]) => {
                this.onLog(`  - ${cat}: ${count}`, 'debug');
            });
            if (diagnosis.summary.rootCause) {
                this.onLog(`Root cause: ${diagnosis.summary.rootCause.code || diagnosis.summary.rootCause.category} at ${diagnosis.summary.rootCause.file}:${diagnosis.summary.rootCause.line}`, 'warning');
            }
        }

        return diagnosis;
    }

    /**
     * Phase 2: Investigate and gather context
     */
    private async investigatePhase(
        diagnosis: DiagnosisResult,
        currentFiles: { path: string; content: string }[]
    ): Promise<FileContext[]> {
        this.onLog('Gathering context...', 'info');

        // Get context from the context engine
        let context = await this.contextEngine.getContextForErrors(diagnosis.errors);

        // Merge with current files (they have the latest changes)
        for (const file of currentFiles) {
            const existing = context.find(c => c.path === file.path);
            if (existing) {
                existing.content = file.content;
            } else {
                context.push({
                    path: file.path,
                    content: file.content,
                    size: file.content.length,
                    relevanceScore: 50,
                    isErrorSource: diagnosis.affectedFiles.includes(file.path),
                    isImportedBy: [],
                    imports: [],
                });
            }
        }

        // For import errors, find the source file
        for (const error of diagnosis.errors) {
            if (error.category === 'import_error' && error.file) {
                const related = this.contextEngine.getRelatedFiles(error.file, 1);
                for (const relatedPath of related) {
                    if (!context.find(c => c.path === relatedPath)) {
                        try {
                            const content = await this.contextEngine.readFile(relatedPath);
                            context.push({
                                path: relatedPath,
                                content,
                                size: content.length,
                                relevanceScore: 30,
                                isErrorSource: false,
                                isImportedBy: [],
                                imports: [],
                            });
                        } catch {
                            // File not found
                        }
                    }
                }
            }
        }

        this.addMemory('observation', `Gathered context from ${context.length} files`);
        this.onLog(`Context: ${context.length} files`, 'success');

        return context;
    }

    /**
     * Phase 3: Plan fixes using LLM
     */
    private async planFixesPhase(
        diagnosis: DiagnosisResult,
        context: FileContext[]
    ): Promise<CoderOutput> {
        this.onLog('Planning fixes...', 'info');

        const client = getOpenRouterClient();

        const systemPrompt = this.buildFixPlannerSystemPrompt();
        const userPrompt = this.buildFixPlannerUserPrompt(diagnosis, context);

        const messages: OpenRouterMessage[] = [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
        ];

        try {
            const { data } = await client.chatJSON<CoderOutput>(messages, {
                temperature: 0.1,
                maxTokens: 16384,
            });

            if (!data.files || !Array.isArray(data.files)) {
                throw new Error('Invalid fix plan structure');
            }

            this.addAction('plan_fix', `Planned ${data.files.length} file changes`, []);
            this.addMemory('action', `Generated fix plan: ${data.summary}`);

            this.onLog(`Fix plan: ${data.files.length} files`, 'success');

            return data;
        } catch (error) {
            const errorMsg = error instanceof Error ? error.message : 'Unknown error';
            this.onLog(`Failed to plan fixes: ${errorMsg}`, 'error');
            throw error;
        }
    }

    /**
     * Phase 4: Execute fixes
     */
    private async executeFixesPhase(
        fixes: CoderOutput,
        diagnosis: DiagnosisResult,
        context: FileContext[]
    ): Promise<{ success: boolean }> {
        this.onLog('Executing fixes...', 'info');

        // Apply all fixes
        for (const file of fixes.files) {
            const result = await executeTool('write_file', {
                path: file.path,
                content: file.content,
            }, this.toolContext);

            if (!result.success) {
                this.onLog(`Failed to write ${file.path}: ${result.error}`, 'error');
                return { success: false };
            }

            // Invalidate cache
            this.contextEngine.invalidateCache(file.path);
        }

        this.addAction('execute_fix', `Applied ${fixes.files.length} file changes`, []);

        return { success: true };
    }

    /**
     * Phase 5: Self-reflection
     */
    private async reflectPhase(): Promise<void> {
        this.onLog('Reflecting on failures...', 'info');

        const memoryContext = this.state.memory
            .map(m => `[${m.type}] ${m.content}`)
            .join('\n');

        const client = getOpenRouterClient();

        const reflectionPrompt = `## Self-Reflection Task

You attempted to fix some errors but the verification still failed.

### Memory Log:
${memoryContext}

### Failed Errors:
${this.state.errors.filter(e => !this.state.fixedErrors.includes(e.id)).map(e => `- ${e.category}: ${e.message}`).join('\n')}

Analyze what went wrong and suggest a different approach. Be specific about:
1. What the root cause might be
2. What was missed in the first attempt
3. What strategy would work better

Respond in JSON:
{
  "analysis": "what went wrong",
  "missedFactors": ["list", "of", "missed", "factors"],
  "alternativeStrategy": "what to try differently",
  "shouldRetry": true/false
}`;

        try {
            const { data } = await client.chatJSON<{
                analysis: string;
                missedFactors: string[];
                alternativeStrategy: string;
                shouldRetry: boolean;
            }>([
                { role: 'system', content: 'You are a debugging expert reflecting on failed fix attempts.' },
                { role: 'user', content: reflectionPrompt },
            ], { temperature: 0.3 });

            this.addMemory('reflection', data.analysis);
            this.onLog(`Reflection: ${data.alternativeStrategy}`, 'info');

        } catch {
            // Reflection is optional
        }
    }

    /**
     * Build the system prompt for fix planning
     */
    private buildFixPlannerSystemPrompt(): string {
        return `You are an expert debugging AI that fixes code errors.

Your task is to analyze errors and generate COMPLETE fixed file contents.

CAPABILITIES:
- Fix TypeScript/JavaScript type errors
- Fix ESLint violations
- Fix import/export issues
- Fix null/undefined handling
- Fix React hook issues
- Fix async/await issues
- Fix build errors

CRITICAL RULES:
1. Output COMPLETE file contents, not patches or diffs
2. Maintain existing code style and conventions
3. Fix ALL related errors in a file at once
4. Be conservative - only change what's necessary
5. Ensure all imports are correct
6. Add null checks where needed
7. Use TypeScript types properly
8. ALWAYS output valid JSON

AVAILABLE FIX STRATEGIES:
${this.config.fixStrategies.map(s => `- ${s}`).join('\n')}

When unsure about a type, prefer:
- Using 'unknown' over 'any'
- Adding type guards over type assertions
- Using optional chaining (?.) for potentially undefined values
- Adding default values for optional parameters`;
    }

    /**
     * Build the user prompt for fix planning
     */
    private buildFixPlannerUserPrompt(
        diagnosis: DiagnosisResult,
        context: FileContext[]
    ): string {
        const diagnosisFormatted = formatDiagnosisForLLM(diagnosis);

        const filesFormatted = context
            .filter(c => c.isErrorSource || c.relevanceScore > 30)
            .slice(0, 8)
            .map(c => `### ${c.path} ${c.isErrorSource ? '(HAS ERRORS)' : '(related)'}\n\`\`\`typescript\n${c.content}\n\`\`\``)
            .join('\n\n');

        return `## Original Implementation Plan

**Summary:** ${this.plan.summary}

**Files to Modify:**
${this.plan.files_to_modify.map(f => `- ${f.path} (${f.action}): ${f.reason}`).join('\n')}

---

${diagnosisFormatted}

---

## Current File Contents

${filesFormatted}

---

## Required Output

Generate COMPLETE fixed file contents. Respond with JSON:

\`\`\`json
{
  "files": [
    {
      "path": "relative/path/to/file.ts",
      "content": "complete fixed file content here",
      "description": "what was fixed and why"
    }
  ],
  "summary": "summary of all fixes applied",
  "notes": ["any important notes"]
}
\`\`\`

CRITICAL:
1. Output COMPLETE file contents
2. Fix ALL errors in each file
3. Preserve existing functionality
4. Ensure imports are correct
5. Add proper type annotations where needed
6. Handle null/undefined properly`;
    }

    /**
     * Build the final result
     */
    private buildResult(success: boolean): AgentResult {
        const filesModified = new Set<string>();
        for (const [path] of this.state.fileVersions) {
            filesModified.add(path);
        }

        return {
            success,
            fixedCount: this.state.fixedErrors.length,
            remainingErrors: this.state.errors.filter(e => !this.state.fixedErrors.includes(e.id)),
            filesModified: Array.from(filesModified),
            actions: this.state.actions,
            summary: success
                ? `Fixed ${this.state.fixedErrors.length} errors in ${filesModified.size} files`
                : `Failed to fix all errors after ${this.state.iteration} iterations`,
            duration: Date.now() - this.state.startTime,
        };
    }

    /**
     * Add a memory entry
     */
    private addMemory(type: MemoryEntry['type'], content: string): void {
        this.state.memory.push({
            type,
            content,
            timestamp: Date.now(),
        });
    }

    /**
     * Add an action
     */
    private addAction(type: AgentActionType, description: string, tools: ToolInvocation[]): void {
        this.state.actions.push({
            type,
            description,
            tools,
            timestamp: Date.now(),
        });
        this.state.lastActionTime = Date.now();
    }
}

/**
 * Simplified fix generator that works without full agent loop
 * For when we just need to generate a fix from diagnosis
 */
export async function generateFixFromDiagnosis(
    diagnosis: DiagnosisResult,
    currentFiles: { path: string; content: string }[],
    plan: PlannerOutput,
    onLog: AgentLogCallback = console.log
): Promise<CoderOutput> {
    const client = getOpenRouterClient();

    const diagnosisFormatted = formatDiagnosisForLLM(diagnosis);

    const filesFormatted = currentFiles
        .slice(0, 8)
        .map(c => `### ${c.path}\n\`\`\`typescript\n${c.content}\n\`\`\``)
        .join('\n\n');

    const systemPrompt = `You are an expert debugging AI that fixes code errors.

CRITICAL RULES:
1. Output COMPLETE file contents, not patches or diffs
2. Fix ALL errors in each file
3. Be conservative - only change what's necessary
4. Ensure all imports are correct
5. Handle null/undefined properly with optional chaining or type guards
6. ALWAYS output valid JSON

For TypeScript errors:
- Add missing imports where needed
- Fix type mismatches with proper types or type assertions
- Add null checks with optional chaining (?.)
- Use type guards for narrowing
- Add missing properties to objects
- Fix function signatures

For ESLint errors:
- Fix rule violations while maintaining functionality
- Add missing dependencies to useEffect
- Remove unused variables or prefix with _`;

    const userPrompt = `## Original Plan

**Summary:** ${plan.summary}

---

${diagnosisFormatted}

---

## Current Files

${filesFormatted}

---

## Output Required

Generate COMPLETE fixed files as JSON:

\`\`\`json
{
  "files": [
    {
      "path": "relative/path/to/file.ts",
      "content": "complete fixed file content",
      "description": "what was fixed"
    }
  ],
  "summary": "what was fixed overall",
  "notes": ["any notes"]
}
\`\`\``;

    onLog('Generating fix from diagnosis...', 'info');

    const { data } = await client.chatJSON<CoderOutput>([
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
    ], {
        temperature: 0.1,
        maxTokens: 16384,
    });

    if (!data.files || !Array.isArray(data.files)) {
        throw new Error('Invalid fix output structure');
    }

    onLog(`Generated fixes for ${data.files.length} files`, 'success');

    return data;
}

/**
 * Create and run a debugging agent
 */
export async function runDebuggingAgent(
    workspaceDir: string,
    failingStep: string,
    errorOutput: string,
    currentFiles: { path: string; content: string }[],
    plan: PlannerOutput,
    onLog: AgentLogCallback = console.log,
    config: Partial<AgentConfig> = {}
): Promise<AgentResult> {
    // Create context engine
    const contextEngine = new ContextEngine(workspaceDir);
    await contextEngine.initialize();

    // Create and run agent
    const agent = new DebuggingAgent(
        workspaceDir,
        contextEngine,
        plan,
        config,
        onLog
    );

    return await agent.run(failingStep, errorOutput, currentFiles);
}
