// ============================================
// AI Debugging Agent Core
// Main agent loop with tool selection, memory, strategies, and pre-validation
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

// ============================================
// Pre-Validation System
// Catches errors BEFORE applying changes
// ============================================

/**
 * Validation result for generated code
 */
export interface ValidationResult {
    valid: boolean;
    errors: ValidationError[];
    warnings: ValidationWarning[];
}

export interface ValidationError {
    file: string;
    line?: number;
    type: 'syntax' | 'import' | 'type' | 'structure';
    message: string;
    severity: 'error' | 'warning';
}

export interface ValidationWarning {
    file: string;
    message: string;
}

/**
 * Pre-validate generated code before applying
 */
export async function preValidateCode(
    files: FileEdit[],
    existingFiles: Map<string, string>,
    projectType: 'nextjs' | 'react' | 'vue' | 'node' | 'static-html' | 'unknown' = 'unknown'
): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    for (const file of files) {
        const ext = file.path.split('.').pop() || '';
        
        // 1. Check for empty content
        if (!file.content || file.content.trim().length === 0) {
            errors.push({
                file: file.path,
                type: 'structure',
                message: 'File content is empty',
                severity: 'error',
            });
            continue;
        }

        // 2. Syntax validation for TypeScript/JavaScript
        if (['ts', 'tsx', 'js', 'jsx'].includes(ext)) {
            const syntaxErrors = validateJsSyntax(file.content, file.path);
            errors.push(...syntaxErrors);
            
            // 3. Import validation
            const importErrors = validateImports(file.content, file.path, existingFiles, files);
            errors.push(...importErrors);
            
            // 4. TypeScript-specific checks
            if (['ts', 'tsx'].includes(ext)) {
                const tsErrors = validateTypeScript(file.content, file.path);
                errors.push(...tsErrors);
            }
            
            // 5. React-specific checks
            if (['tsx', 'jsx'].includes(ext)) {
                const reactErrors = validateReact(file.content, file.path, projectType);
                errors.push(...reactErrors);
            }
        }
        
        // 6. JSON validation
        if (ext === 'json') {
            try {
                JSON.parse(file.content);
            } catch (e) {
                errors.push({
                    file: file.path,
                    type: 'syntax',
                    message: `Invalid JSON: ${(e as Error).message}`,
                    severity: 'error',
                });
            }
        }
        
        // 7. HTML validation
        if (['html', 'htm'].includes(ext)) {
            const htmlErrors = validateHtml(file.content, file.path);
            errors.push(...htmlErrors);
        }
        
        // 8. CSS validation
        if (ext === 'css') {
            const cssErrors = validateCss(file.content, file.path);
            errors.push(...cssErrors);
        }
    }

    return {
        valid: errors.filter(e => e.severity === 'error').length === 0,
        errors,
        warnings,
    };
}

/**
 * Validate JavaScript/TypeScript syntax
 */
function validateJsSyntax(content: string, filePath: string): ValidationError[] {
    const errors: ValidationError[] = [];
    
    // Check balanced braces
    const counts = { '{': 0, '}': 0, '[': 0, ']': 0, '(': 0, ')': 0 };
    let inString = false;
    let stringChar = '';
    let inTemplate = false;
    let inComment = false;
    let inMultilineComment = false;
    
    for (let i = 0; i < content.length; i++) {
        const char = content[i];
        const nextChar = content[i + 1];
        const prevChar = content[i - 1];
        
        // Handle comments
        if (!inString && !inTemplate) {
            if (char === '/' && nextChar === '/') {
                inComment = true;
                continue;
            }
            if (char === '/' && nextChar === '*') {
                inMultilineComment = true;
                continue;
            }
            if (inMultilineComment && char === '*' && nextChar === '/') {
                inMultilineComment = false;
                i++;
                continue;
            }
            if (inComment && char === '\n') {
                inComment = false;
                continue;
            }
        }
        
        if (inComment || inMultilineComment) continue;
        
        // Handle strings
        if ((char === '"' || char === "'" || char === '`') && prevChar !== '\\') {
            if (!inString && !inTemplate) {
                inString = char !== '`';
                inTemplate = char === '`';
                stringChar = char;
            } else if (char === stringChar) {
                inString = false;
                inTemplate = false;
                stringChar = '';
            }
        }
        
        if (!inString && !inTemplate && char in counts) {
            counts[char as keyof typeof counts]++;
        }
    }
    
    if (counts['{'] !== counts['}']) {
        errors.push({
            file: filePath,
            type: 'syntax',
            message: `Unbalanced curly braces: ${counts['{']} open, ${counts['}']} close`,
            severity: 'error',
        });
    }
    if (counts['['] !== counts[']']) {
        errors.push({
            file: filePath,
            type: 'syntax',
            message: `Unbalanced square brackets: ${counts['[']} open, ${counts[']']} close`,
            severity: 'error',
        });
    }
    if (counts['('] !== counts[')']) {
        errors.push({
            file: filePath,
            type: 'syntax',
            message: `Unbalanced parentheses: ${counts['(']} open, ${counts[')']} close`,
            severity: 'error',
        });
    }
    
    // Check for common error patterns
    if (content.includes('<<<<<<') || content.includes('>>>>>>')) {
        errors.push({
            file: filePath,
            type: 'syntax',
            message: 'Contains merge conflict markers',
            severity: 'error',
        });
    }
    
    // Check for incomplete statements
    const lines = content.split('\n');
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        
        // Check for trailing operators at end of non-continuing lines
        if (/[+\-*\/&|=]$/.test(line) && !line.endsWith('=>') && !line.endsWith('&&') && !line.endsWith('||')) {
            // Could be a multi-line expression, just a warning
        }
    }
    
    return errors;
}

/**
 * Validate imports
 */
function validateImports(
    content: string,
    filePath: string,
    existingFiles: Map<string, string>,
    newFiles: FileEdit[]
): ValidationError[] {
    const errors: ValidationError[] = [];
    const lines = content.split('\n');
    const fileDir = filePath.split('/').slice(0, -1).join('/');
    
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        
        // Match import statements
        const importMatch = line.match(/^import\s+(?:(?:\{[^}]+\}|\*\s+as\s+\w+|\w+)\s+from\s+)?['"](.+?)['"]/);
        
        if (importMatch) {
            const modulePath = importMatch[1];
            
            // Skip external packages
            if (!modulePath.startsWith('.') && !modulePath.startsWith('/')) {
                continue;
            }
            
            // Resolve relative path
            let resolvedPath = modulePath;
            if (modulePath.startsWith('.')) {
                const parts = fileDir.split('/').filter(Boolean);
                const moduleParts = modulePath.split('/');
                
                for (const part of moduleParts) {
                    if (part === '.') continue;
                    if (part === '..') {
                        parts.pop();
                    } else {
                        parts.push(part);
                    }
                }
                resolvedPath = parts.join('/');
            }
            
            // Add potential extensions
            const extensions = ['', '.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.tsx', '/index.js', '/index.jsx'];
            let found = false;
            
            for (const ext of extensions) {
                const fullPath = resolvedPath + ext;
                if (existingFiles.has(fullPath) || newFiles.some(f => f.path === fullPath)) {
                    found = true;
                    break;
                }
            }
            
            // Don't error on imports we can't verify - they might exist
            // This is just for catching obvious issues
        }
    }
    
    return errors;
}

/**
 * Validate TypeScript-specific patterns
 */
function validateTypeScript(content: string, filePath: string): ValidationError[] {
    const errors: ValidationError[] = [];
    
    // Check for unfinished type annotations
    if (content.includes(': ,') || content.includes(': ;') || content.includes(': )')) {
        errors.push({
            file: filePath,
            type: 'type',
            message: 'Contains incomplete type annotation',
            severity: 'error',
        });
    }
    
    // Check for 'any' usage (warning)
    const anyMatches = content.match(/:\s*any\b/g);
    if (anyMatches && anyMatches.length > 3) {
        // More than 3 'any' types is suspicious
    }
    
    return errors;
}

/**
 * Validate React-specific patterns
 */
function validateReact(
    content: string,
    filePath: string,
    projectType: string
): ValidationError[] {
    const errors: ValidationError[] = [];
    
    // Check for Next.js App Router mistakes
    if (projectType === 'nextjs') {
        // CRITICAL: Check for Pages Router imports in App Router
        if (content.includes("from 'next/document'") || content.includes('from "next/document"')) {
            if (content.includes('Html') || content.includes('Head') || content.includes('Main') || content.includes('NextScript')) {
                errors.push({
                    file: filePath,
                    type: 'import',
                    message: 'CRITICAL: Using next/document imports (Html, Head, Main, NextScript) which are for Pages Router only. In App Router, use direct <html> and <body> tags in layout.tsx',
                    severity: 'error',
                });
            }
        }
        
        // Check for next/head in app directory (should use Metadata API)
        if (filePath.includes('/app/') && content.includes("from 'next/head'")) {
            errors.push({
                file: filePath,
                type: 'import',
                message: 'Using next/head in App Router. Use the Metadata API (export const metadata = {...}) instead',
                severity: 'error',
            });
        }
        
        // Check for next/router in app directory (should use next/navigation)
        if (filePath.includes('/app/') && content.includes("from 'next/router'")) {
            errors.push({
                file: filePath,
                type: 'import',
                message: 'Using next/router in App Router. Use next/navigation (useRouter, usePathname) instead',
                severity: 'error',
            });
        }
    }
    
    // Check for hooks in non-components
    const hookUsage = content.match(/\b(useState|useEffect|useCallback|useMemo|useRef|useContext)\s*\(/g);
    if (hookUsage && hookUsage.length > 0) {
        // Check if file has 'use client' for App Router
        if (projectType === 'nextjs' && filePath.includes('/app/') && !content.includes("'use client'") && !content.includes('"use client"')) {
            // Check if it's a page/layout that might need to be client component
            if (!filePath.includes('layout.') && !filePath.includes('page.') && !filePath.includes('loading.') && !filePath.includes('error.')) {
                errors.push({
                    file: filePath,
                    type: 'structure',
                    message: 'Uses React hooks but might be missing "use client" directive for App Router',
                    severity: 'warning',
                });
            }
        }
    }
    
    // Check for React import (needed in some configs)
    const usesJsx = content.includes('</') || content.includes('/>');
    if (usesJsx && !content.includes("from 'react'") && !content.includes('from "react"')) {
        // This might be fine with new JSX transform, just note it
    }
    
    return errors;
}

/**
 * Validate HTML
 */
function validateHtml(content: string, filePath: string): ValidationError[] {
    const errors: ValidationError[] = [];
    
    // Check for basic structure issues
    const openTags = content.match(/<([a-z][a-z0-9]*)\b[^>]*>/gi) || [];
    const closeTags = content.match(/<\/([a-z][a-z0-9]*)\s*>/gi) || [];
    const selfClosing = content.match(/<([a-z][a-z0-9]*)\b[^>]*\/>/gi) || [];
    
    // Count non-void elements
    const voidElements = ['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'];
    
    let openCount = 0;
    let closeCount = closeTags.length;
    
    for (const tag of openTags) {
        const tagName = tag.match(/<([a-z][a-z0-9]*)/i)?.[1]?.toLowerCase();
        if (tagName && !voidElements.includes(tagName)) {
            openCount++;
        }
    }
    
    if (Math.abs(openCount - closeCount) > 2) {
        errors.push({
            file: filePath,
            type: 'syntax',
            message: `Potential unclosed HTML tags: ${openCount} open, ${closeCount} close`,
            severity: 'warning',
        });
    }
    
    return errors;
}

/**
 * Validate CSS
 */
function validateCss(content: string, filePath: string): ValidationError[] {
    const errors: ValidationError[] = [];
    
    // Check for balanced braces
    const openBraces = (content.match(/{/g) || []).length;
    const closeBraces = (content.match(/}/g) || []).length;
    
    if (openBraces !== closeBraces) {
        errors.push({
            file: filePath,
            type: 'syntax',
            message: `Unbalanced CSS braces: ${openBraces} open, ${closeBraces} close`,
            severity: 'error',
        });
    }
    
    return errors;
}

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
     * Phase 4: Execute fixes with pre-validation
     */
    private async executeFixesPhase(
        fixes: CoderOutput,
        diagnosis: DiagnosisResult,
        context: FileContext[]
    ): Promise<{ success: boolean }> {
        this.onLog('Validating fixes before applying...', 'info');

        // Build map of existing files for validation
        const existingFiles = new Map<string, string>();
        for (const file of context) {
            existingFiles.set(file.path, file.content);
        }

        // Pre-validate all changes before applying
        const validation = await preValidateCode(fixes.files, existingFiles, 'nextjs');
        
        if (!validation.valid) {
            this.onLog(`Pre-validation found ${validation.errors.length} issues:`, 'warning');
            
            // Log critical errors
            const criticalErrors = validation.errors.filter(e => e.severity === 'error');
            for (const error of criticalErrors.slice(0, 5)) {
                this.onLog(`  - ${error.file}: ${error.message}`, 'error');
            }
            
            // If there are Next.js App Router specific errors, these are critical
            const appRouterErrors = criticalErrors.filter(e => 
                e.message.includes('next/document') || 
                e.message.includes('Pages Router') ||
                e.message.includes('App Router')
            );
            
            if (appRouterErrors.length > 0) {
                this.onLog('Critical App Router errors detected - will not apply fixes', 'error');
                this.addMemory('observation', `Pre-validation blocked: ${appRouterErrors[0].message}`);
                return { success: false };
            }
            
            // For syntax errors, still don't apply
            const syntaxErrors = criticalErrors.filter(e => e.type === 'syntax');
            if (syntaxErrors.length > 0) {
                this.onLog('Syntax errors detected - will not apply fixes', 'error');
                this.addMemory('observation', `Pre-validation blocked: ${syntaxErrors[0].message}`);
                return { success: false };
            }
            
            // Other errors are warnings, we can still try
            this.onLog('Proceeding with warnings...', 'warning');
        } else {
            this.onLog('Pre-validation passed', 'success');
        }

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
