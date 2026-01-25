// ============================================
// Enhanced Coder Agent
// Stage B: Generate code changes with intelligent debugging
// World-class prompt engineering for maximum code quality
// ============================================

import { getOpenRouterClient } from './client';
import { CoderOutput, PlannerOutput, OpenRouterMessage, RepoContext } from './types';
import { diagnoseErrors, formatDiagnosisForLLM, DiagnosisResult } from '../agent';

/**
 * Build dynamic system prompt based on project type
 */
function buildSystemPrompt(projectType?: string, hasTypeScript?: boolean): string {
    const basePrompt = `You are an elite software engineer with exceptional attention to detail. You write production-ready, error-free code.

Your task is to generate COMPLETE file contents. You must be extraordinarily careful to avoid ANY syntax errors, type errors, or linting issues.

## CRITICAL RULES (NEVER VIOLATE):

1. **COMPLETE FILES ONLY** - Output the entire file content, never diffs or patches
2. **ZERO ERRORS** - Your code must compile and lint without any errors
3. **PRESERVE STYLE** - Match existing code style, formatting, and conventions exactly
4. **MINIMAL CHANGES** - Only modify what's necessary, don't refactor unrelated code
5. **VALID JSON** - Always output valid JSON matching the required schema
6. **CHECK IMPORTS** - Before adding an import, verify the module/export exists

## BEFORE WRITING ANY CODE:

1. Analyze existing imports and patterns in the file
2. Verify that all imports you add actually exist (check file paths, package names)
3. Ensure types match what's expected (check function signatures, interfaces)
4. Use optional chaining (?.) for any potentially undefined values
5. Add proper error handling for async operations

## TypeScript/JavaScript Best Practices:

- PREFER 'unknown' over 'any' - only use 'any' as absolute last resort
- USE optional chaining (?.) for property access that might be undefined
- USE nullish coalescing (??) for default values
- ADD explicit return types for public/exported functions
- DESTRUCTURE with default values: \`const { value = 'default' } = props\`
- AVOID type assertions (as X) unless absolutely necessary
- USE type guards for narrowing: \`if (typeof x === 'string')\`
- CHECK array bounds before accessing: \`arr[0] ?? undefined\`

## Import/Export Rules:

- VERIFY imports exist before adding them
- USE consistent import style (named vs default)
- GROUP imports: external packages → internal absolute → relative
- DON'T import non-existent components/functions
- CHECK file extensions for relative imports in non-TS projects`;

    // Add framework-specific rules
    let frameworkRules = '';
    
    if (projectType === 'nextjs') {
        frameworkRules = `

## Next.js App Router Rules (CRITICAL):

### FORBIDDEN IMPORTS (will cause build failure):
- ❌ NEVER: \`import { Html, Head, Main, NextScript } from 'next/document'\`
- ❌ NEVER: \`import Head from 'next/head'\` in app/ directory
- ❌ NEVER: \`import { useRouter } from 'next/router'\` in app/ directory

### CORRECT PATTERNS:
- ✅ USE: Direct <html> and <body> tags in app/layout.tsx
- ✅ USE: \`export const metadata = { title: '...', description: '...' }\` for SEO
- ✅ USE: \`import { useRouter, usePathname } from 'next/navigation'\`
- ✅ USE: \`"use client"\` at the VERY TOP of client components (before imports)

### Layout Pattern:
\`\`\`tsx
// app/layout.tsx - CORRECT
import './globals.css'

export const metadata = { title: 'My App', description: '...' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  )
}
\`\`\`

### Client Component Pattern:
\`\`\`tsx
"use client"  // MUST be first line

import { useState } from 'react'
// ... component with hooks
\`\`\`

### Server vs Client:
- Server Components: Default, can fetch data directly, no useState/useEffect
- Client Components: Need "use client", can use hooks, handle events`;
    } else if (projectType === 'react') {
        frameworkRules = `

## React Best Practices:

- USE functional components with hooks
- FOLLOW React hooks rules (top level, same order)
- ADD all dependencies to useEffect arrays
- USE useCallback for event handlers passed to children
- USE useMemo for expensive computations
- HANDLE component cleanup in useEffect return
- USE key prop for lists (never use array index for dynamic lists)`;
    } else if (projectType === 'vue') {
        frameworkRules = `

## Vue Best Practices:

- USE Composition API (setup function or <script setup>)
- USE ref() for primitive values, reactive() for objects
- USE computed() for derived values
- USE watch() for side effects
- HANDLE component lifecycle properly`;
    } else if (projectType === 'static-html') {
        frameworkRules = `

## Static HTML/CSS/JS:

- WRITE valid HTML5 markup
- USE semantic HTML elements (header, nav, main, article, etc.)
- ENSURE proper CSS selectors and valid property values
- LINK assets correctly (relative paths)
- TEST JavaScript syntax before outputting
- INCLUDE proper DOCTYPE and meta tags`;
    } else if (projectType === 'python') {
        frameworkRules = `

## Python Best Practices:

- FOLLOW PEP 8 style guidelines
- USE type hints for function parameters and returns
- HANDLE exceptions properly
- USE meaningful variable names
- IMPORT at top of file`;
    }

    return basePrompt + frameworkRules;
}

// Default system prompt for backwards compatibility
const SYSTEM_PROMPT = buildSystemPrompt('nextjs', true);

/**
 * Maximum characters per file to prevent token overflow
 */
const MAX_FILE_CHARS = 8000;

/**
 * Truncate large files intelligently to fit within token limits
 */
function truncateFileContent(content: string, maxChars: number = MAX_FILE_CHARS): string {
    if (content.length <= maxChars) return content;

    const lines = content.split('\n');

    // Always include imports (first section until first blank line after imports)
    let importEndIndex = 0;
    for (let i = 0; i < lines.length; i++) {
        if (lines[i].trim().startsWith('import') || lines[i].trim().startsWith('//') || lines[i].trim() === '') {
            importEndIndex = i + 1;
        } else if (importEndIndex > 0) {
            break;
        }
    }
    const importSection = lines.slice(0, Math.min(importEndIndex + 5, 50)).join('\n');

    // Include exports (last section)
    const exportStartIndex = lines.length - 30;
    const exportSection = lines.slice(Math.max(exportStartIndex, 0)).join('\n');

    // Calculate remaining space for middle content
    const remainingChars = maxChars - importSection.length - exportSection.length - 200;

    if (remainingChars > 500) {
        // Include some middle content
        const middleStart = importEndIndex + 5;
        const middleEnd = exportStartIndex;
        const middleLines = lines.slice(middleStart, middleEnd);
        const middleChars = middleLines.join('\n').length;

        if (middleChars <= remainingChars) {
            return content; // Fits after all
        }

        // Truncate middle
        const middleTruncated = middleLines.join('\n').slice(0, remainingChars);
        return `${importSection}\n\n// ... [middle section] ...\n${middleTruncated}\n\n// ... [truncated ${content.length - maxChars} chars] ...\n\n${exportSection}`;
    }

    // Simple truncation as fallback
    const halfMax = Math.floor(maxChars / 2) - 50;
    const start = content.slice(0, halfMax);
    const end = content.slice(-halfMax);

    return `${start}\n\n// ... [TRUNCATED: ${content.length - maxChars} characters removed for brevity] ...\n\n${end}`;
}

/**
 * Get the appropriate language tag for a file
 */
function getLanguageTag(filePath: string): string {
    const ext = filePath.split('.').pop()?.toLowerCase() || '';
    const map: Record<string, string> = {
        'ts': 'typescript',
        'tsx': 'tsx',
        'js': 'javascript',
        'jsx': 'jsx',
        'json': 'json',
        'html': 'html',
        'htm': 'html',
        'css': 'css',
        'scss': 'scss',
        'less': 'less',
        'py': 'python',
        'md': 'markdown',
        'yaml': 'yaml',
        'yml': 'yaml',
        'vue': 'vue',
        'svelte': 'svelte',
    };
    return map[ext] || 'text';
}

/**
 * Build the user prompt for the coder
 */
function buildCoderPrompt(
    plan: PlannerOutput,
    fileContents: { path: string; content: string }[],
    eslintConfig?: string,
    repoContext?: Partial<RepoContext>
): string {
    // Calculate total content size and truncate if needed
    const processedFiles = fileContents.map(f => ({
        path: f.path,
        content: truncateFileContent(f.content),
        originalSize: f.content.length,
        language: getLanguageTag(f.path),
    }));

    const truncatedFiles = processedFiles.filter(f => f.originalSize > MAX_FILE_CHARS);
    const truncationWarning = truncatedFiles.length > 0
        ? `\n\n⚠️ Note: ${truncatedFiles.length} file(s) were truncated for brevity. Focus on the visible portions and maintain consistency with the existing code style.`
        : '';

    const eslintSection = eslintConfig
        ? `\n**ESLint Config (follow these rules):**\n\`\`\`json\n${eslintConfig.slice(0, 1000)}\n\`\`\``
        : '';

    // Build project context section
    let projectContext = '';
    if (repoContext) {
        const parts: string[] = [];
        if (repoContext.projectType) parts.push(`Project: ${repoContext.projectType}`);
        if (repoContext.packageManager) parts.push(`PM: ${repoContext.packageManager}`);
        if (repoContext.hasTypeScript) parts.push('TypeScript');
        if (repoContext.hasTailwind) parts.push('Tailwind');
        if (repoContext.nextRouterType) parts.push(`Next.js ${repoContext.nextRouterType} router`);
        if (parts.length > 0) {
            projectContext = `\n**Project:** ${parts.join(' | ')}`;
        }
    }

    return `## Implementation Plan

**Summary:** ${plan.summary}${projectContext}

**Files to Modify:**
${plan.files_to_modify.map(f => `- ${f.path} (${f.action}): ${f.reason}`).join('\n')}

${plan.tests_to_add.length > 0 ? `**Tests to Add:**
${plan.tests_to_add.map(t => `- ${t.path}: ${t.description}`).join('\n')}` : ''}

**Complexity:** ${plan.estimated_complexity}${truncationWarning}${eslintSection}

## Current File Contents

${processedFiles.map(f => `### ${f.path}
\`\`\`${f.language}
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

## CRITICAL REMINDERS:

1. **COMPLETE FILES** - Provide the entire file content, not patches
2. **VERIFY IMPORTS** - Only import things that exist
3. **NO SYNTAX ERRORS** - Double-check all brackets, braces, parentheses
4. **MINIMAL CHANGES** - Only modify what's necessary for the task
5. **MATCH STYLE** - Follow existing code patterns exactly
6. **HANDLE NULL** - Use optional chaining (?.) for potentially undefined values
7. **PROPER TYPES** - Add explicit types, prefer 'unknown' over 'any'`;
}

/**
 * Generate code changes from a plan
 * Uses high max tokens to prevent truncation of large files
 * Adapts prompt based on project type for maximum accuracy
 */
export async function generateCode(
    plan: PlannerOutput,
    fileContents: { path: string; content: string }[],
    eslintConfig?: string,
    repoContext?: Partial<RepoContext>
): Promise<CoderOutput> {
    const client = getOpenRouterClient();

    // Build dynamic system prompt based on project type
    const systemPrompt = buildSystemPrompt(
        repoContext?.projectType || 'unknown',
        repoContext?.hasTypeScript ?? true
    );

    const userPrompt = buildCoderPrompt(plan, fileContents, eslintConfig, repoContext);

    const messages: OpenRouterMessage[] = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
    ];

    // Use higher max tokens to prevent truncation of large code files
    const { data } = await client.chatJSON<CoderOutput>(messages, {
        temperature: 0.1,
        maxTokens: 16384,
    });

    // Validate the output
    if (!client.validateSchema<CoderOutput>(data, ['files', 'summary'])) {
        throw new Error('Invalid coder output structure');
    }

    console.log(`[Coder] Generated ${data.files.length} file edits for ${repoContext?.projectType || 'unknown'} project`);

    return data;
}

/**
 * Parse build/lint errors to extract specific issues
 * Enhanced with detailed error categorization
 */
function parseErrorOutput(errorOutput: string, failingStep: string): {
    parsed: string;
    diagnosis: DiagnosisResult;
} {
    // Use the full diagnosis engine
    const diagnosis = diagnoseErrors(errorOutput, failingStep);

    // Format for LLM consumption
    const parsed = formatDiagnosisForLLM(diagnosis);

    return { parsed, diagnosis };
}

/**
 * Enhanced fix system prompt with error-specific guidance
 */
function buildFixSystemPrompt(diagnosis: DiagnosisResult): string {
    const errorCategories = Object.keys(diagnosis.summary.byCategory);

    let categoryGuidance = '';

    if (errorCategories.includes('import_error')) {
        categoryGuidance += `
## IMPORT ERROR FIXES:
- Check if the imported module exists and the path is correct
- Check if the exported name matches the import
- For relative imports, verify the file extension and path
- For package imports, ensure the package is installed`;
    }

    if (errorCategories.includes('typescript_error') || errorCategories.includes('null_error')) {
        categoryGuidance += `
## TYPE ERROR FIXES:
- Add explicit type annotations where inference fails
- Use type guards for type narrowing (if (x) { ... } or typeof/instanceof checks)
- Use optional chaining (?.) for potentially undefined access
- Use nullish coalescing (??) for default values
- Add 'as const' for literal types where needed
- Use 'unknown' instead of 'any' when possible`;
    }

    if (errorCategories.includes('undefined_error')) {
        categoryGuidance += `
## UNDEFINED/NULL FIXES:
- Add null checks before accessing properties
- Use optional chaining: obj?.property instead of obj.property
- Use nullish coalescing: value ?? defaultValue
- Add type guards: if (value !== undefined) { ... }
- Consider adding default parameter values`;
    }

    if (errorCategories.includes('react_error')) {
        categoryGuidance += `
## REACT ERROR FIXES:
- Ensure hooks are called at the top level of components
- Add all dependencies to useEffect/useMemo/useCallback dependency arrays
- Add key props to elements in lists
- Use proper JSX syntax and escape special characters`;
    }

    if (errorCategories.includes('eslint_error') || errorCategories.includes('eslint_warning')) {
        categoryGuidance += `
## ESLINT FIXES:
- Remove unused variables or prefix with _ to indicate intentional
- Use === instead of == for comparison
- Use const for variables that are never reassigned
- Remove console statements or use a logger
- Add missing dependencies to useEffect arrays
- Replace 'any' with 'unknown' or a specific type`;
    }

    if (errorCategories.includes('next_error') || errorCategories.includes('build_error')) {
        categoryGuidance += `
## NEXT.JS APP ROUTER FIXES (CRITICAL):
- NEVER import Html, Head, Main, NextScript from 'next/document' - that's Pages Router only!
- In App Router, write html/body tags directly in app/layout.tsx
- Use Metadata API for head content: export const metadata = { title: '...', description: '...' }
- Client components MUST start with "use client" directive
- Use next/navigation (useRouter, usePathname) NOT next/router
- Add suppressHydrationWarning to html tag if doing client-side theme switching

CORRECT app/layout.tsx pattern:
\`\`\`tsx
import './globals.css'

export const metadata = { title: 'My App' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  )
}
\`\`\``;
    }

    return `You are an expert debugging AI that fixes code errors.

Your task is to analyze errors and generate COMPLETE fixed file contents.

CRITICAL RULES:
1. Output COMPLETE file contents, not patches or diffs
2. Fix ALL errors in each file at once
3. Make MINIMAL changes - preserve existing functionality
4. Maintain code style and conventions
5. Ensure all imports are correct and complete
6. ALWAYS output valid JSON

${categoryGuidance}

GENERAL STRATEGIES:
1. For type mismatches: Add explicit types or type assertions
2. For missing properties: Add the property or make it optional
3. For null/undefined: Add optional chaining or null checks
4. For import errors: Fix the import path or add missing exports
5. For unused variables: Remove or prefix with _`;
}

/**
 * Generate a fix based on verification failure
 * Enhanced with intelligent error diagnosis and project-type awareness
 */
export async function generateFix(
    plan: PlannerOutput,
    currentFiles: { path: string; content: string }[],
    failingCommand: string,
    errorOutput: string,
    eslintConfig?: string,
    repoContext?: Partial<RepoContext>
): Promise<CoderOutput> {
    const client = getOpenRouterClient();

    // Diagnose errors using the new engine
    const { parsed, diagnosis } = parseErrorOutput(errorOutput, failingCommand);

    // Log diagnosis
    console.log(`[Coder] Diagnosed ${diagnosis.errors.length} errors:`);
    Object.entries(diagnosis.summary.byCategory).forEach(([cat, count]) => {
        console.log(`  - ${cat}: ${count}`);
    });

    // If we have a root cause, log it
    if (diagnosis.summary.rootCause) {
        console.log(`[Coder] Root cause: ${diagnosis.summary.rootCause.code || diagnosis.summary.rootCause.category} at ${diagnosis.summary.rootCause.file}:${diagnosis.summary.rootCause.line}`);
    }

    // Build enhanced system prompt based on error types
    const systemPrompt = buildFixSystemPrompt(diagnosis);

    // Truncate file contents to prevent overflow
    const processedFiles = currentFiles.map(f => ({
        path: f.path,
        content: truncateFileContent(f.content),
        hasErrors: diagnosis.affectedFiles.includes(f.path),
        language: getLanguageTag(f.path),
    }));

    // Prioritize error files
    const sortedFiles = processedFiles.sort((a, b) => {
        if (a.hasErrors && !b.hasErrors) return -1;
        if (!a.hasErrors && b.hasErrors) return 1;
        return 0;
    });

    const eslintSection = eslintConfig
        ? `\n**ESLint Config:**\n\`\`\`json\n${eslintConfig.slice(0, 500)}\n\`\`\``
        : '';

    // Build project context info
    let projectInfo = '';
    if (repoContext?.projectType) {
        projectInfo = `\n**Project:** ${repoContext.projectType}`;
        if (repoContext.nextRouterType) projectInfo += ` (${repoContext.nextRouterType} router)`;
    }

    const prompt = `## Fix Required - ${failingCommand.toUpperCase()} FAILED

The code changes caused a ${failingCommand} failure. You must fix ALL errors.

**Failing Step:** ${failingCommand}${projectInfo}

${parsed}
${eslintSection}

**Original Goal:** ${plan.summary}

**Current Files (with your changes):**
${sortedFiles.map(f => `### ${f.path}${f.hasErrors ? ' (HAS ERRORS)' : ''}
\`\`\`${f.language}
${f.content}
\`\`\``).join('\n\n')}

## How to Fix

1. Start with the ROOT CAUSE error (usually import or type definition issues)
2. Fix cascading errors that result from the root cause
3. For each error:
   - Identify the exact issue from the error message
   - Apply the minimal fix needed
   - Ensure the fix doesn't break other code

## Required Output

Respond with JSON containing the fixed files:

\`\`\`json
{
  "files": [
    {
      "path": "relative/path/to/file.ts",
      "content": "complete fixed file content",
      "description": "What was fixed and why"
    }
  ],
  "summary": "Specific description of what was fixed",
  "notes": ["Any important notes about the fix"]
}
\`\`\`

CRITICAL:
- Output COMPLETE file contents, not diffs
- Only include files that need changes
- Fix ALL errors in each file
- Ensure all imports are correct
- Ensure all types are valid
- Use optional chaining (?.) for potentially undefined values`;

    const messages: OpenRouterMessage[] = [
        { role: 'system', content: systemPrompt },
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

/**
 * Generate an iterative fix using the full agent
 * For complex cases that need multiple attempts
 */
export async function generateIterativeFix(
    plan: PlannerOutput,
    currentFiles: { path: string; content: string }[],
    failingCommand: string,
    errorOutput: string,
    eslintConfig?: string,
    maxAttempts: number = 3
): Promise<CoderOutput> {
    let lastOutput: CoderOutput | null = null;
    let lastError = errorOutput;
    let files = currentFiles;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        console.log(`[Coder] Fix attempt ${attempt}/${maxAttempts}`);

        try {
            const fix = await generateFix(plan, files, failingCommand, lastError, eslintConfig);
            lastOutput = fix;

            // Merge fixes into files for next iteration
            for (const fixedFile of fix.files) {
                const existingIndex = files.findIndex(f => f.path === fixedFile.path);
                if (existingIndex >= 0) {
                    files = [...files];
                    files[existingIndex] = { path: fixedFile.path, content: fixedFile.content };
                }
            }

            // If we got a fix, return it (verification happens in build-pipeline)
            return fix;
        } catch (error) {
            console.log(`[Coder] Attempt ${attempt} failed: ${error instanceof Error ? error.message : 'Unknown error'}`);

            if (attempt === maxAttempts) {
                throw error;
            }
        }
    }

    throw new Error('All fix attempts failed');
}

/**
 * Validate generated code for common issues
 */
export function validateGeneratedCode(files: { path: string; content: string }[]): {
    valid: boolean;
    issues: string[];
} {
    const issues: string[] = [];

    for (const file of files) {
        // Check for empty content
        if (!file.content || file.content.trim().length === 0) {
            issues.push(`${file.path}: Empty file content`);
            continue;
        }

        // Check for obviously broken syntax
        const content = file.content;

        // Unbalanced braces
        const openBraces = (content.match(/{/g) || []).length;
        const closeBraces = (content.match(/}/g) || []).length;
        if (openBraces !== closeBraces) {
            issues.push(`${file.path}: Unbalanced braces (${openBraces} open, ${closeBraces} close)`);
        }

        // Unbalanced parentheses
        const openParens = (content.match(/\(/g) || []).length;
        const closeParens = (content.match(/\)/g) || []).length;
        if (openParens !== closeParens) {
            issues.push(`${file.path}: Unbalanced parentheses (${openParens} open, ${closeParens} close)`);
        }

        // Check for common error patterns
        if (content.includes('<<<<<<') || content.includes('>>>>>>')) {
            issues.push(`${file.path}: Contains merge conflict markers`);
        }

        if (content.includes('undefined undefined') || content.includes('null null')) {
            issues.push(`${file.path}: Contains suspicious undefined/null patterns`);
        }

        // Check for TypeScript/JavaScript specific issues
        if (file.path.endsWith('.ts') || file.path.endsWith('.tsx')) {
            // Missing imports (very basic check)
            const usedIdentifiers = content.match(/\b(useState|useEffect|useCallback|useMemo|useRef)\b/g) || [];
            if (usedIdentifiers.length > 0 && !content.includes("from 'react'") && !content.includes('from "react"')) {
                if (!content.includes("import React") && !content.includes("import { ")) {
                    issues.push(`${file.path}: Uses React hooks but may be missing React import`);
                }
            }
        }
    }

    return {
        valid: issues.length === 0,
        issues,
    };
}
