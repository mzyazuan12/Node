// ============================================
// Agent Tool System
// Specialized tools the AI agent can use for debugging
// ============================================

import * as fs from 'fs/promises';
import * as path from 'path';
import { spawn } from 'child_process';
import {
    AgentToolName,
    ToolResult,
    ImportAnalysis,
    CodeStructure,
    FileChange,
} from './types';

/**
 * Tool execution context
 */
export interface ToolContext {
    workspaceDir: string;
    fileVersions: Map<string, string[]>;
    log: (message: string) => void;
}

/**
 * Base tool interface
 */
export interface Tool {
    name: AgentToolName;
    description: string;
    parameters: Record<string, { type: string; description: string; required: boolean }>;
    execute: (params: Record<string, unknown>, ctx: ToolContext) => Promise<ToolResult>;
}

// ============================================
// File Operations Tools
// ============================================

/**
 * Read file contents
 */
export const readFileTool: Tool = {
    name: 'read_file',
    description: 'Read the contents of a file. Returns the full file content with line numbers.',
    parameters: {
        path: { type: 'string', description: 'Path to the file relative to workspace', required: true },
        startLine: { type: 'number', description: 'Optional start line (1-indexed)', required: false },
        endLine: { type: 'number', description: 'Optional end line (1-indexed)', required: false },
    },
    async execute(params, ctx) {
        const startTime = Date.now();
        try {
            const filePath = path.join(ctx.workspaceDir, params.path as string);
            const content = await fs.readFile(filePath, 'utf-8');
            const lines = content.split('\n');

            let result = lines;
            const startLine = (params.startLine as number) || 1;
            const endLine = (params.endLine as number) || lines.length;

            if (params.startLine || params.endLine) {
                result = lines.slice(startLine - 1, endLine);
            }

            // Format with line numbers
            const formatted = result
                .map((line, i) => `${(startLine + i).toString().padStart(4, ' ')} | ${line}`)
                .join('\n');

            return {
                success: true,
                data: {
                    content: formatted,
                    totalLines: lines.length,
                    path: params.path,
                },
                duration: Date.now() - startTime,
            };
        } catch (error) {
            return {
                success: false,
                error: `Failed to read file: ${error instanceof Error ? error.message : 'Unknown error'}`,
                duration: Date.now() - startTime,
            };
        }
    },
};

/**
 * Write file contents
 */
export const writeFileTool: Tool = {
    name: 'write_file',
    description: 'Write content to a file. Creates the file if it does not exist.',
    parameters: {
        path: { type: 'string', description: 'Path to the file relative to workspace', required: true },
        content: { type: 'string', description: 'The content to write', required: true },
    },
    async execute(params, ctx) {
        const startTime = Date.now();
        try {
            const filePath = path.join(ctx.workspaceDir, params.path as string);

            // Store previous version for rollback
            try {
                const oldContent = await fs.readFile(filePath, 'utf-8');
                const versions = ctx.fileVersions.get(params.path as string) || [];
                versions.push(oldContent);
                ctx.fileVersions.set(params.path as string, versions);
            } catch {
                // File doesn't exist yet, that's fine
            }

            // Ensure directory exists
            await fs.mkdir(path.dirname(filePath), { recursive: true });

            // Write the file
            await fs.writeFile(filePath, params.content as string, 'utf-8');

            ctx.log(`Modified: ${params.path}`);

            return {
                success: true,
                data: {
                    path: params.path,
                    bytesWritten: (params.content as string).length,
                },
                duration: Date.now() - startTime,
            };
        } catch (error) {
            return {
                success: false,
                error: `Failed to write file: ${error instanceof Error ? error.message : 'Unknown error'}`,
                duration: Date.now() - startTime,
            };
        }
    },
};

/**
 * Rollback a file to a previous version
 */
export const rollbackChangeTool: Tool = {
    name: 'rollback_change',
    description: 'Rollback a file to its previous version before the last change.',
    parameters: {
        path: { type: 'string', description: 'Path to the file relative to workspace', required: true },
        version: { type: 'number', description: 'Optional version index (0 = original, -1 = latest backup)', required: false },
    },
    async execute(params, ctx) {
        const startTime = Date.now();
        try {
            const versions = ctx.fileVersions.get(params.path as string);
            if (!versions || versions.length === 0) {
                return {
                    success: false,
                    error: 'No previous versions available for rollback',
                    duration: Date.now() - startTime,
                };
            }

            const versionIndex = (params.version as number) ?? versions.length - 1;
            const content = versions[versionIndex];

            if (!content) {
                return {
                    success: false,
                    error: `Version ${versionIndex} not found`,
                    duration: Date.now() - startTime,
                };
            }

            const filePath = path.join(ctx.workspaceDir, params.path as string);
            await fs.writeFile(filePath, content, 'utf-8');

            ctx.log(`Rolled back: ${params.path} to version ${versionIndex}`);

            return {
                success: true,
                data: { path: params.path, restoredVersion: versionIndex },
                duration: Date.now() - startTime,
            };
        } catch (error) {
            return {
                success: false,
                error: `Failed to rollback: ${error instanceof Error ? error.message : 'Unknown error'}`,
                duration: Date.now() - startTime,
            };
        }
    },
};

// ============================================
// Search Tools
// ============================================

/**
 * Search for files matching a pattern
 */
export const searchFilesTool: Tool = {
    name: 'search_files',
    description: 'Search for files matching a glob pattern or containing specific text.',
    parameters: {
        pattern: { type: 'string', description: 'Glob pattern (e.g., "**/*.ts") or text to search for', required: true },
        type: { type: 'string', description: 'Search type: "glob" or "content"', required: false },
        maxResults: { type: 'number', description: 'Maximum results to return (default: 20)', required: false },
    },
    async execute(params, ctx) {
        const startTime = Date.now();
        try {
            const pattern = params.pattern as string;
            const searchType = (params.type as string) || 'glob';
            const maxResults = (params.maxResults as number) || 20;

            const results: string[] = [];
            const excludeDirs = ['node_modules', '.git', '.next', 'dist', 'build', '.turbo'];

            async function walkDir(dir: string): Promise<void> {
                if (results.length >= maxResults) return;

                const entries = await fs.readdir(dir, { withFileTypes: true });

                for (const entry of entries) {
                    if (results.length >= maxResults) break;
                    if (excludeDirs.includes(entry.name)) continue;

                    const fullPath = path.join(dir, entry.name);
                    const relativePath = path.relative(ctx.workspaceDir, fullPath);

                    if (entry.isDirectory()) {
                        await walkDir(fullPath);
                    } else if (entry.isFile()) {
                        if (searchType === 'glob') {
                            // Simple glob matching
                            const globPattern = pattern.replace(/\*\*/g, '.*').replace(/\*/g, '[^/]*');
                            if (new RegExp(globPattern).test(relativePath)) {
                                results.push(relativePath);
                            }
                        } else {
                            // Content search
                            try {
                                const content = await fs.readFile(fullPath, 'utf-8');
                                if (content.includes(pattern)) {
                                    results.push(relativePath);
                                }
                            } catch {
                                // Skip binary files
                            }
                        }
                    }
                }
            }

            await walkDir(ctx.workspaceDir);

            return {
                success: true,
                data: { files: results, count: results.length },
                duration: Date.now() - startTime,
            };
        } catch (error) {
            return {
                success: false,
                error: `Search failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
                duration: Date.now() - startTime,
            };
        }
    },
};

/**
 * Search codebase for text with context
 */
export const searchCodebaseTool: Tool = {
    name: 'search_codebase',
    description: 'Search the codebase for text occurrences with surrounding context.',
    parameters: {
        query: { type: 'string', description: 'Text or regex pattern to search for', required: true },
        filePattern: { type: 'string', description: 'File pattern to limit search (e.g., "*.ts")', required: false },
        contextLines: { type: 'number', description: 'Lines of context before/after (default: 2)', required: false },
    },
    async execute(params, ctx) {
        const startTime = Date.now();
        try {
            const query = params.query as string;
            const contextLines = (params.contextLines as number) || 2;
            const filePattern = params.filePattern as string;

            const matches: Array<{
                file: string;
                line: number;
                match: string;
                context: string;
            }> = [];

            const excludeDirs = ['node_modules', '.git', '.next', 'dist', 'build'];

            async function searchFile(filePath: string): Promise<void> {
                try {
                    const content = await fs.readFile(filePath, 'utf-8');
                    const lines = content.split('\n');
                    const relativePath = path.relative(ctx.workspaceDir, filePath);

                    for (let i = 0; i < lines.length; i++) {
                        if (lines[i].includes(query)) {
                            const start = Math.max(0, i - contextLines);
                            const end = Math.min(lines.length, i + contextLines + 1);
                            const contextSnippet = lines.slice(start, end)
                                .map((l, idx) => `${(start + idx + 1).toString().padStart(4)} | ${l}`)
                                .join('\n');

                            matches.push({
                                file: relativePath,
                                line: i + 1,
                                match: lines[i].trim(),
                                context: contextSnippet,
                            });

                            if (matches.length >= 50) return;
                        }
                    }
                } catch {
                    // Skip unreadable files
                }
            }

            async function walkDir(dir: string): Promise<void> {
                if (matches.length >= 50) return;

                const entries = await fs.readdir(dir, { withFileTypes: true });

                for (const entry of entries) {
                    if (matches.length >= 50) break;
                    if (excludeDirs.includes(entry.name)) continue;

                    const fullPath = path.join(dir, entry.name);

                    if (entry.isDirectory()) {
                        await walkDir(fullPath);
                    } else if (entry.isFile()) {
                        if (filePattern) {
                            const ext = path.extname(entry.name);
                            if (!filePattern.includes(ext) && !filePattern.includes('*')) continue;
                        }
                        await searchFile(fullPath);
                    }
                }
            }

            await walkDir(ctx.workspaceDir);

            return {
                success: true,
                data: { matches, count: matches.length },
                duration: Date.now() - startTime,
            };
        } catch (error) {
            return {
                success: false,
                error: `Search failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
                duration: Date.now() - startTime,
            };
        }
    },
};

// ============================================
// Code Analysis Tools
// ============================================

/**
 * Analyze imports in a file
 */
export const analyzeImportsTool: Tool = {
    name: 'analyze_imports',
    description: 'Analyze imports and exports in a TypeScript/JavaScript file.',
    parameters: {
        path: { type: 'string', description: 'Path to the file relative to workspace', required: true },
    },
    async execute(params, ctx) {
        const startTime = Date.now();
        try {
            const filePath = path.join(ctx.workspaceDir, params.path as string);
            const content = await fs.readFile(filePath, 'utf-8');
            const lines = content.split('\n');

            const analysis: ImportAnalysis = {
                file: params.path as string,
                imports: [],
                exports: [],
                dependencies: [],
                dependents: [],
            };

            // Parse imports
            const importPatterns = [
                // import X from 'module'
                /^import\s+(\w+)\s+from\s+['"](.+?)['"]/,
                // import { X, Y } from 'module'
                /^import\s+\{([^}]+)\}\s+from\s+['"](.+?)['"]/,
                // import * as X from 'module'
                /^import\s+\*\s+as\s+(\w+)\s+from\s+['"](.+?)['"]/,
                // import 'module' (side effect)
                /^import\s+['"](.+?)['"]/,
                // import type { X } from 'module'
                /^import\s+type\s+\{([^}]+)\}\s+from\s+['"](.+?)['"]/,
            ];

            const exportPatterns = [
                // export default X
                /^export\s+default\s+(\w+)/,
                // export { X, Y }
                /^export\s+\{([^}]+)\}/,
                // export const/function/class X
                /^export\s+(?:const|let|var|function|class|interface|type)\s+(\w+)/,
                // export type { X }
                /^export\s+type\s+\{([^}]+)\}/,
            ];

            for (let i = 0; i < lines.length; i++) {
                const line = lines[i].trim();

                for (const pattern of importPatterns) {
                    const match = line.match(pattern);
                    if (match) {
                        const isTypeOnly = line.includes('import type');
                        let names: string[] = [];
                        let defaultImport: string | undefined;
                        let namespaceImport: string | undefined;
                        let module: string;

                        if (pattern.source.includes('\\*\\s+as')) {
                            namespaceImport = match[1];
                            module = match[2];
                        } else if (pattern.source.includes('\\{')) {
                            names = match[1].split(',').map(n => n.trim().split(' as ')[0]);
                            module = match[2];
                        } else if (match[2]) {
                            defaultImport = match[1];
                            module = match[2];
                        } else {
                            module = match[1];
                        }

                        const isRelative = module.startsWith('.') || module.startsWith('/');

                        analysis.imports.push({
                            module,
                            isRelative,
                            isTypeOnly,
                            names,
                            defaultImport,
                            namespaceImport,
                            line: i + 1,
                        });

                        if (isRelative) {
                            // Resolve relative path
                            const resolvedPath = path.join(path.dirname(params.path as string), module);
                            analysis.dependencies.push(resolvedPath);
                        }
                        break;
                    }
                }

                for (const pattern of exportPatterns) {
                    const match = line.match(pattern);
                    if (match) {
                        const isTypeOnly = line.includes('export type');
                        const isDefault = line.includes('export default');

                        if (match[1].includes(',')) {
                            // Multiple named exports
                            const names = match[1].split(',').map(n => n.trim());
                            for (const name of names) {
                                analysis.exports.push({
                                    name,
                                    isDefault: false,
                                    isTypeOnly,
                                    line: i + 1,
                                });
                            }
                        } else {
                            analysis.exports.push({
                                name: match[1],
                                isDefault,
                                isTypeOnly,
                                line: i + 1,
                            });
                        }
                        break;
                    }
                }
            }

            return {
                success: true,
                data: analysis,
                duration: Date.now() - startTime,
            };
        } catch (error) {
            return {
                success: false,
                error: `Failed to analyze imports: ${error instanceof Error ? error.message : 'Unknown error'}`,
                duration: Date.now() - startTime,
            };
        }
    },
};

/**
 * Get file structure (functions, classes, etc.)
 */
export const getFileStructureTool: Tool = {
    name: 'get_file_structure',
    description: 'Get the structure of a TypeScript/JavaScript file (functions, classes, interfaces, etc.).',
    parameters: {
        path: { type: 'string', description: 'Path to the file relative to workspace', required: true },
    },
    async execute(params, ctx) {
        const startTime = Date.now();
        try {
            const filePath = path.join(ctx.workspaceDir, params.path as string);
            const content = await fs.readFile(filePath, 'utf-8');
            const lines = content.split('\n');

            const structure: CodeStructure = {
                file: params.path as string,
                functions: [],
                classes: [],
                interfaces: [],
                types: [],
                variables: [],
            };

            // Simplified parsing (not full AST but catches common patterns)
            const functionPattern = /^(?:export\s+)?(?:async\s+)?function\s+(\w+)\s*(?:<[^>]+>)?\s*\(([^)]*)\)(?:\s*:\s*([^{]+))?/;
            const arrowFunctionPattern = /^(?:export\s+)?(?:const|let)\s+(\w+)\s*(?::\s*[^=]+)?\s*=\s*(?:async\s*)?\([^)]*\)\s*(?::\s*([^=]+))?\s*=>/;
            const classPattern = /^(?:export\s+)?(?:abstract\s+)?class\s+(\w+)/;
            const interfacePattern = /^(?:export\s+)?interface\s+(\w+)/;
            const typePattern = /^(?:export\s+)?type\s+(\w+)/;
            const constPattern = /^(?:export\s+)?(const|let|var)\s+(\w+)(?:\s*:\s*([^=]+))?\s*=/;

            let currentClass: { name: string; line: number; methods: string[]; properties: string[] } | null = null;
            let braceCount = 0;

            for (let i = 0; i < lines.length; i++) {
                const line = lines[i].trim();
                const isExported = line.startsWith('export');

                // Track brace depth for class end detection
                braceCount += (line.match(/{/g) || []).length;
                braceCount -= (line.match(/}/g) || []).length;

                if (currentClass && braceCount === 0) {
                    structure.classes.push({
                        ...currentClass,
                        endLine: i + 1,
                        isExported: lines[currentClass.line - 1].trim().startsWith('export'),
                    });
                    currentClass = null;
                }

                // Functions
                let match = line.match(functionPattern);
                if (match) {
                    structure.functions.push({
                        name: match[1],
                        line: i + 1,
                        endLine: i + 1, // Would need proper parsing for multi-line
                        params: match[2] ? match[2].split(',').map(p => p.trim()) : [],
                        returnType: match[3]?.trim(),
                        isAsync: line.includes('async'),
                        isExported,
                    });
                    continue;
                }

                // Arrow functions
                match = line.match(arrowFunctionPattern);
                if (match) {
                    structure.functions.push({
                        name: match[1],
                        line: i + 1,
                        endLine: i + 1,
                        params: [],
                        returnType: match[2]?.trim(),
                        isAsync: line.includes('async'),
                        isExported,
                    });
                    continue;
                }

                // Classes
                match = line.match(classPattern);
                if (match) {
                    currentClass = {
                        name: match[1],
                        line: i + 1,
                        methods: [],
                        properties: [],
                    };
                    braceCount = (line.match(/{/g) || []).length - (line.match(/}/g) || []).length;
                    continue;
                }

                // Interfaces
                match = line.match(interfacePattern);
                if (match) {
                    structure.interfaces.push({
                        name: match[1],
                        line: i + 1,
                        properties: [],
                        isExported,
                    });
                    continue;
                }

                // Types
                match = line.match(typePattern);
                if (match) {
                    structure.types.push({
                        name: match[1],
                        line: i + 1,
                        isExported,
                    });
                    continue;
                }

                // Variables (top-level only, outside classes)
                if (!currentClass) {
                    match = line.match(constPattern);
                    if (match) {
                        structure.variables.push({
                            name: match[2],
                            line: i + 1,
                            type: match[3]?.trim(),
                            isConst: match[1] === 'const',
                            isExported,
                        });
                    }
                }
            }

            return {
                success: true,
                data: structure,
                duration: Date.now() - startTime,
            };
        } catch (error) {
            return {
                success: false,
                error: `Failed to get structure: ${error instanceof Error ? error.message : 'Unknown error'}`,
                duration: Date.now() - startTime,
            };
        }
    },
};

/**
 * Find all references to a symbol
 */
export const findReferencesTool: Tool = {
    name: 'find_references',
    description: 'Find all references to a symbol (function, variable, type, etc.) in the codebase.',
    parameters: {
        symbol: { type: 'string', description: 'The symbol name to find references for', required: true },
        filePattern: { type: 'string', description: 'File pattern to limit search (e.g., "*.ts")', required: false },
    },
    async execute(params, ctx) {
        const startTime = Date.now();
        try {
            const symbol = params.symbol as string;
            const references: Array<{
                file: string;
                line: number;
                context: string;
                type: 'definition' | 'import' | 'usage';
            }> = [];

            const excludeDirs = ['node_modules', '.git', '.next', 'dist', 'build'];

            // Word boundary pattern
            const symbolPattern = new RegExp(`\\b${symbol}\\b`);

            async function searchFile(filePath: string): Promise<void> {
                try {
                    const content = await fs.readFile(filePath, 'utf-8');
                    const lines = content.split('\n');
                    const relativePath = path.relative(ctx.workspaceDir, filePath);

                    for (let i = 0; i < lines.length; i++) {
                        if (symbolPattern.test(lines[i])) {
                            let type: 'definition' | 'import' | 'usage' = 'usage';

                            if (lines[i].includes('import')) {
                                type = 'import';
                            } else if (
                                lines[i].match(/(?:function|const|let|var|class|interface|type)\s+/) &&
                                lines[i].includes(symbol)
                            ) {
                                type = 'definition';
                            }

                            references.push({
                                file: relativePath,
                                line: i + 1,
                                context: lines[i].trim(),
                                type,
                            });

                            if (references.length >= 100) return;
                        }
                    }
                } catch {
                    // Skip unreadable files
                }
            }

            async function walkDir(dir: string): Promise<void> {
                if (references.length >= 100) return;

                const entries = await fs.readdir(dir, { withFileTypes: true });

                for (const entry of entries) {
                    if (references.length >= 100) break;
                    if (excludeDirs.includes(entry.name)) continue;

                    const fullPath = path.join(dir, entry.name);

                    if (entry.isDirectory()) {
                        await walkDir(fullPath);
                    } else if (entry.isFile() && /\.(ts|tsx|js|jsx)$/.test(entry.name)) {
                        await searchFile(fullPath);
                    }
                }
            }

            await walkDir(ctx.workspaceDir);

            return {
                success: true,
                data: {
                    symbol,
                    references,
                    count: references.length,
                    definitions: references.filter(r => r.type === 'definition'),
                    imports: references.filter(r => r.type === 'import'),
                    usages: references.filter(r => r.type === 'usage'),
                },
                duration: Date.now() - startTime,
            };
        } catch (error) {
            return {
                success: false,
                error: `Failed to find references: ${error instanceof Error ? error.message : 'Unknown error'}`,
                duration: Date.now() - startTime,
            };
        }
    },
};

// ============================================
// Command Execution Tools
// ============================================

/**
 * Run a command in the workspace
 */
export const runCommandTool: Tool = {
    name: 'run_command',
    description: 'Run a shell command in the workspace directory.',
    parameters: {
        command: { type: 'string', description: 'The command to run', required: true },
        timeout: { type: 'number', description: 'Timeout in milliseconds (default: 60000)', required: false },
    },
    async execute(params, ctx) {
        const startTime = Date.now();
        const timeout = (params.timeout as number) || 60000;

        return new Promise((resolve) => {
            let stdout = '';
            let stderr = '';
            let resolved = false;

            const [cmd, ...args] = (params.command as string).split(' ');
            const proc = spawn(cmd, args, {
                cwd: ctx.workspaceDir,
                shell: true,
                env: { ...process.env, CI: 'true', FORCE_COLOR: '0' },
            });

            const timeoutId = setTimeout(() => {
                if (!resolved) {
                    proc.kill('SIGTERM');
                    resolved = true;
                    resolve({
                        success: false,
                        error: 'Command timed out',
                        data: { stdout, stderr },
                        duration: Date.now() - startTime,
                    });
                }
            }, timeout);

            proc.stdout?.on('data', (data) => {
                stdout += data.toString();
            });

            proc.stderr?.on('data', (data) => {
                stderr += data.toString();
            });

            proc.on('close', (code) => {
                if (!resolved) {
                    clearTimeout(timeoutId);
                    resolved = true;
                    resolve({
                        success: code === 0,
                        data: {
                            exitCode: code,
                            stdout,
                            stderr,
                            output: stdout + stderr,
                        },
                        duration: Date.now() - startTime,
                    });
                }
            });

            proc.on('error', (error) => {
                if (!resolved) {
                    clearTimeout(timeoutId);
                    resolved = true;
                    resolve({
                        success: false,
                        error: error.message,
                        data: { stdout, stderr },
                        duration: Date.now() - startTime,
                    });
                }
            });
        });
    },
};

/**
 * Verify a specific change by running targeted checks
 */
export const verifyChangeTool: Tool = {
    name: 'verify_change',
    description: 'Verify a specific file change by running targeted checks (typecheck, lint, etc.).',
    parameters: {
        path: { type: 'string', description: 'Path to the file to verify', required: true },
        checks: { type: 'array', description: 'Checks to run: ["typecheck", "lint", "test"]', required: false },
    },
    async execute(params, ctx) {
        const startTime = Date.now();
        try {
            const filePath = params.path as string;
            const checks = (params.checks as string[]) || ['typecheck', 'lint'];

            const results: Record<string, { success: boolean; output: string }> = {};

            for (const check of checks) {
                let cmd: string;

                switch (check) {
                    case 'typecheck':
                        cmd = `npx tsc --noEmit ${filePath}`;
                        break;
                    case 'lint':
                        cmd = `npx eslint ${filePath}`;
                        break;
                    case 'test':
                        // Run tests related to this file
                        const testFile = filePath.replace(/\.tsx?$/, '.test.ts');
                        cmd = `npm test -- --findRelatedTests ${filePath} --passWithNoTests`;
                        break;
                    default:
                        continue;
                }

                const result = await runCommandTool.execute({ command: cmd, timeout: 30000 }, ctx);
                results[check] = {
                    success: result.success,
                    output: ((result.data as { output?: string })?.output || result.error || '').slice(0, 500),
                };
            }

            const allPassed = Object.values(results).every(r => r.success);

            return {
                success: allPassed,
                data: {
                    file: filePath,
                    checks: results,
                    allPassed,
                },
                duration: Date.now() - startTime,
            };
        } catch (error) {
            return {
                success: false,
                error: `Verification failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
                duration: Date.now() - startTime,
            };
        }
    },
};

// ============================================
// Tool Registry
// ============================================

export const allTools: Tool[] = [
    readFileTool,
    writeFileTool,
    rollbackChangeTool,
    searchFilesTool,
    searchCodebaseTool,
    analyzeImportsTool,
    getFileStructureTool,
    findReferencesTool,
    runCommandTool,
    verifyChangeTool,
];

export const toolsByName: Record<AgentToolName, Tool> = {
    read_file: readFileTool,
    write_file: writeFileTool,
    rollback_change: rollbackChangeTool,
    search_files: searchFilesTool,
    search_codebase: searchCodebaseTool,
    analyze_imports: analyzeImportsTool,
    get_file_structure: getFileStructureTool,
    find_references: findReferencesTool,
    run_command: runCommandTool,
    verify_change: verifyChangeTool,
    get_type_info: readFileTool, // Alias
    apply_fix: writeFileTool,    // Alias
};

/**
 * Execute a tool by name
 */
export async function executeTool(
    toolName: AgentToolName,
    params: Record<string, unknown>,
    ctx: ToolContext
): Promise<ToolResult> {
    const tool = toolsByName[toolName];
    if (!tool) {
        return {
            success: false,
            error: `Unknown tool: ${toolName}`,
            duration: 0,
        };
    }

    try {
        return await tool.execute(params, ctx);
    } catch (error) {
        return {
            success: false,
            error: `Tool execution failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
            duration: 0,
        };
    }
}

/**
 * Get tool descriptions for LLM
 */
export function getToolDescriptions(): string {
    return allTools.map(tool => {
        const params = Object.entries(tool.parameters)
            .map(([name, info]) => `  - ${name} (${info.type}${info.required ? ', required' : ''}): ${info.description}`)
            .join('\n');

        return `### ${tool.name}\n${tool.description}\nParameters:\n${params}`;
    }).join('\n\n');
}
