// ============================================
// Coder Agent
// Stage B: Generate code changes from plan
// ============================================

import { getOpenRouterClient } from './client';
import { CoderOutput, PlannerOutput, OpenRouterMessage } from './types';

const SYSTEM_PROMPT = `You are an expert software engineer implementing code changes.

Your task is to generate the COMPLETE updated file contents for each file that needs modification.

CRITICAL RULES:
1. Output COMPLETE file contents, not diffs or patches
2. Maintain the existing code style and conventions
3. Add helpful comments where appropriate
4. Ensure code is production-ready and type-safe
5. ALWAYS output valid JSON matching the required schema
6. If a file is being created, include all necessary imports and boilerplate

For TypeScript/JavaScript:
- Use proper TypeScript types
- Follow existing import patterns
- Maintain consistent formatting`;

/**
 * Generate code changes from a plan
 * Uses high max tokens to prevent truncation of large files
 */
export async function generateCode(
    plan: PlannerOutput,
    fileContents: { path: string; content: string }[]
): Promise<CoderOutput> {
    const client = getOpenRouterClient();

    const userPrompt = buildCoderPrompt(plan, fileContents);

    const messages: OpenRouterMessage[] = [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
    ];

    // Use higher max tokens to prevent truncation of large code files
    // Most models support 16k-32k output tokens
    const { data, usage } = await client.chatJSON<CoderOutput>(messages, {
        temperature: 0.1,
        maxTokens: 16384,
    });

    // Validate the output
    if (!client.validateSchema<CoderOutput>(data, ['files', 'summary'])) {
        throw new Error('Invalid coder output structure');
    }

    console.log(`[Coder] Generated ${data.files.length} file edits`);

    return data;
}

/**
 * Build the user prompt for the coder
 */
function buildCoderPrompt(
    plan: PlannerOutput,
    fileContents: { path: string; content: string }[]
): string {
    return `## Implementation Plan

**Summary:** ${plan.summary}

**Files to Modify:**
${plan.files_to_modify.map(f => `- ${f.path} (${f.action}): ${f.reason}`).join('\n')}

${plan.tests_to_add.length > 0 ? `**Tests to Add:**
${plan.tests_to_add.map(t => `- ${t.path}: ${t.description}`).join('\n')}` : ''}

**Complexity:** ${plan.estimated_complexity}

## Current File Contents

${fileContents.map(f => `### ${f.path}
\`\`\`
${f.content}
\`\`\``).join('\n\n')}

## Required Output

Generate the COMPLETE updated contents for each file. Respond with JSON matching this schema:

\`\`\`json
{
  "files": [
    {
      "path": "relative/path/to/file.ts",
      "content": "complete file content here",
      "description": "What was changed and why"
    }
  ],
  "summary": "Brief summary of all changes made",
  "notes": ["Any important notes or caveats"]
}
\`\`\`

REMEMBER: Provide COMPLETE file contents, not patches or diffs.`;
}

/**
 * Generate a fix based on verification failure
 */
export async function generateFix(
    plan: PlannerOutput,
    currentFiles: { path: string; content: string }[],
    failingCommand: string,
    errorOutput: string
): Promise<CoderOutput> {
    const client = getOpenRouterClient();

    const prompt = `## Fix Required

The previous changes caused a verification failure.

**Failing Command:** ${failingCommand}

**Error Output (last 200 lines):**
\`\`\`
${errorOutput.split('\n').slice(-200).join('\n')}
\`\`\`

**Original Plan:** ${plan.summary}

**Current Files:**
${currentFiles.map(f => `### ${f.path}
\`\`\`
${f.content}
\`\`\``).join('\n\n')}

## Required Output

Fix the issue with MINIMAL changes. Respond with JSON:

\`\`\`json
{
  "files": [
    {
      "path": "relative/path/to/file.ts",
      "content": "complete fixed file content",
      "description": "What was fixed"
    }
  ],
  "summary": "What was fixed to resolve the error",
  "notes": ["Any important notes"]
}
\`\`\``;

    const messages: OpenRouterMessage[] = [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: prompt },
    ];

    const { data } = await client.chatJSON<CoderOutput>(messages, {
        temperature: 0.1,
        maxTokens: 16384,
    });

    if (!client.validateSchema<CoderOutput>(data, ['files', 'summary'])) {
        throw new Error('Invalid fix output structure');
    }

    console.log(`[Coder] Generated fix with ${data.files.length} file changes`);

    return data;
}
