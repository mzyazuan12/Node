// ============================================
// Enhanced Agent Tool System
// Comprehensive tools for intelligent code manipulation
// ============================================

import * as fs from 'fs/promises';
import * as path from 'path';
import { spawn } from 'child_process';
import {
    AgentToolName,
    ToolResult,
    ImportAnalysis,
    CodeStructure,
} from './types';
import { introspectProject, getProjectSummary, ProjectConfig } from '../sandbox/introspection';

/**
 * Tool execution context
 */
export interface ToolContext {
    workspaceDir: string;
    fileVersions: Map<string, string[]>;
    log: (message: string) => void;
    projectConfig?: ProjectConfig;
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
                    rawContent: result.join('\n'),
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
 * Create a new file
 */
export const createFileTool: Tool = {
    name: 'create_file',
    description: 'Create a new file with content. Creates parent directories if needed.',
    parameters: {
        path: { type: 'string', description: 'Path to the new file relative to workspace', required: true },
        content: { type: 'string', description: 'Initial content for the file', required: true },
    },
    async execute(params, ctx) {
        const startTime = Date.now();
        try {
            const filePath = path.join(ctx.workspaceDir, params.path as string);

            // Check if file already exists
            try {
                await fs.access(filePath);
                return {
                    success: false,
                    error: `File already exists: ${params.path}`,
                    duration: Date.now() - startTime,
                };
            } catch {
                // File doesn't exist, we can create it
            }

            // Ensure directory exists
            await fs.mkdir(path.dirname(filePath), { recursive: true });

            // Create the file
            await fs.writeFile(filePath, params.content as string, 'utf-8');

            ctx.log(`Created: ${params.path}`);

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
                error: `Failed to create file: ${error instanceof Error ? error.message : 'Unknown error'}`,
                duration: Date.now() - startTime,
            };
        }
    },
};

/**
 * Delete a file
 */
export const deleteFileTool: Tool = {
    name: 'delete_file',
    description: 'Delete a file from the workspace.',
    parameters: {
        path: { type: 'string', description: 'Path to the file to delete', required: true },
    },
    async execute(params, ctx) {
        const startTime = Date.now();
        try {
            const filePath = path.join(ctx.workspaceDir, params.path as string);

            // Store content for potential rollback
            try {
                const content = await fs.readFile(filePath, 'utf-8');
                const versions = ctx.fileVersions.get(params.path as string) || [];
                versions.push(content);
                ctx.fileVersions.set(params.path as string, versions);
            } catch {
                // File might not exist
            }

            await fs.unlink(filePath);
            ctx.log(`Deleted: ${params.path}`);

            return {
                success: true,
                data: { path: params.path, deleted: true },
                duration: Date.now() - startTime,
            };
        } catch (error) {
            return {
                success: false,
                error: `Failed to delete file: ${error instanceof Error ? error.message : 'Unknown error'}`,
                duration: Date.now() - startTime,
            };
        }
    },
};

/**
 * Rename/move a file
 */
export const renameFileTool: Tool = {
    name: 'rename_file',
    description: 'Rename or move a file to a new location.',
    parameters: {
        oldPath: { type: 'string', description: 'Current path of the file', required: true },
        newPath: { type: 'string', description: 'New path for the file', required: true },
    },
    async execute(params, ctx) {
        const startTime = Date.now();
        try {
            const oldFilePath = path.join(ctx.workspaceDir, params.oldPath as string);
            const newFilePath = path.join(ctx.workspaceDir, params.newPath as string);

            // Ensure target directory exists
            await fs.mkdir(path.dirname(newFilePath), { recursive: true });

            await fs.rename(oldFilePath, newFilePath);
            ctx.log(`Renamed: ${params.oldPath} → ${params.newPath}`);

            return {
                success: true,
                data: {
                    oldPath: params.oldPath,
                    newPath: params.newPath,
                },
                duration: Date.now() - startTime,
            };
        } catch (error) {
            return {
                success: false,
                error: `Failed to rename file: ${error instanceof Error ? error.message : 'Unknown error'}`,
                duration: Date.now() - startTime,
            };
        }
    },
};

/**
 * Copy a file
 */
export const copyFileTool: Tool = {
    name: 'copy_file',
    description: 'Copy a file to a new location.',
    parameters: {
        sourcePath: { type: 'string', description: 'Path to the source file', required: true },
        destPath: { type: 'string', description: 'Path to the destination', required: true },
    },
    async execute(params, ctx) {
        const startTime = Date.now();
        try {
            const sourcePath = path.join(ctx.workspaceDir, params.sourcePath as string);
            const destPath = path.join(ctx.workspaceDir, params.destPath as string);

            // Ensure target directory exists
            await fs.mkdir(path.dirname(destPath), { recursive: true });

            await fs.copyFile(sourcePath, destPath);
            ctx.log(`Copied: ${params.sourcePath} → ${params.destPath}`);

            return {
                success: true,
                data: {
                    sourcePath: params.sourcePath,
                    destPath: params.destPath,
                },
                duration: Date.now() - startTime,
            };
        } catch (error) {
            return {
                success: false,
                error: `Failed to copy file: ${error instanceof Error ? error.message : 'Unknown error'}`,
                duration: Date.now() - startTime,
            };
        }
    },
};

/**
 * List directory contents
 */
export const listDirectoryTool: Tool = {
    name: 'list_directory',
    description: 'List files and directories in a path with metadata.',
    parameters: {
        path: { type: 'string', description: 'Directory path relative to workspace (default: root)', required: false },
        recursive: { type: 'boolean', description: 'Whether to list recursively', required: false },
        maxDepth: { type: 'number', description: 'Maximum depth for recursive listing', required: false },
    },
    async execute(params, ctx) {
        const startTime = Date.now();
        try {
            const dirPath = path.join(ctx.workspaceDir, (params.path as string) || '.');
            const recursive = params.recursive as boolean ?? false;
            const maxDepth = (params.maxDepth as number) ?? 3;
            const excludeDirs = ['node_modules', '.git', '.next', 'dist', 'build', '.turbo', '__pycache__', 'venv'];

            interface FileInfo {
                name: string;
                path: string;
                type: 'file' | 'directory';
                size?: number;
                extension?: string;
            }

            const files: FileInfo[] = [];

            async function walkDir(dir: string, depth: number): Promise<void> {
                if (depth > maxDepth) return;

                const entries = await fs.readdir(dir, { withFileTypes: true });

                for (const entry of entries) {
                    if (excludeDirs.includes(entry.name)) continue;
                    if (entry.name.startsWith('.') && entry.name !== '.env.example') continue;

                    const fullPath = path.join(dir, entry.name);
                    const relativePath = path.relative(ctx.workspaceDir, fullPath);

                    if (entry.isDirectory()) {
                        files.push({
                            name: entry.name,
                            path: relativePath,
                            type: 'directory',
                        });

                        if (recursive) {
                            await walkDir(fullPath, depth + 1);
                        }
                    } else if (entry.isFile()) {
                        const stat = await fs.stat(fullPath);
                        files.push({
                            name: entry.name,
                            path: relativePath,
                            type: 'file',
                            size: stat.size,
                            extension: path.extname(entry.name),
                        });
                    }
                }
            }

            await walkDir(dirPath, 1);

            return {
                success: true,
                data: {
                    path: params.path || '.',
                    files,
                    count: files.length,
                    directories: files.filter(f => f.type === 'directory').length,
                    fileCount: files.filter(f => f.type === 'file').length,
                },
                duration: Date.now() - startTime,
            };
        } catch (error) {
            return {
                success: false,
                error: `Failed to list directory: ${error instanceof Error ? error.message : 'Unknown error'}`,
                duration: Date.now() - startTime,
            };
        }
    },
};

/**
 * Check if file exists
 */
export const fileExistsTool: Tool = {
    name: 'file_exists',
    description: 'Check if a file or directory exists.',
    parameters: {
        path: { type: 'string', description: 'Path to check', required: true },
    },
    async execute(params, ctx) {
        const startTime = Date.now();
        try {
            const filePath = path.join(ctx.workspaceDir, params.path as string);
            const stat = await fs.stat(filePath);

            return {
                success: true,
                data: {
                    path: params.path,
                    exists: true,
                    type: stat.isDirectory() ? 'directory' : 'file',
                    size: stat.size,
                },
                duration: Date.now() - startTime,
            };
        } catch {
            return {
                success: true,
                data: {
                    path: params.path,
                    exists: false,
                },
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
            const excludeDirs = ['node_modules', '.git', '.next', 'dist', 'build', '.turbo', '__pycache__', 'venv'];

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

            const excludeDirs = ['node_modules', '.git', '.next', 'dist', 'build', '__pycache__', 'venv'];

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
                /^import\s+(\w+)\s+from\s+['"](.+?)['"]/,
                /^import\s+\{([^}]+)\}\s+from\s+['"](.+?)['"]/,
                /^import\s+\*\s+as\s+(\w+)\s+from\s+['"](.+?)['"]/,
                /^import\s+['"](.+?)['"]/,
                /^import\s+type\s+\{([^}]+)\}\s+from\s+['"](.+?)['"]/,
            ];

            const exportPatterns = [
                /^export\s+default\s+(\w+)/,
                /^export\s+\{([^}]+)\}/,
                /^export\s+(?:const|let|var|function|class|interface|type)\s+(\w+)/,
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
    description: 'Get the structure of a file (functions, classes, interfaces, etc.). Works with TS, JS, Python, etc.',
    parameters: {
        path: { type: 'string', description: 'Path to the file relative to workspace', required: true },
    },
    async execute(params, ctx) {
        const startTime = Date.now();
        try {
            const filePath = path.join(ctx.workspaceDir, params.path as string);
            const content = await fs.readFile(filePath, 'utf-8');
            const lines = content.split('\n');
            const ext = path.extname(params.path as string);

            const structure: CodeStructure = {
                file: params.path as string,
                functions: [],
                classes: [],
                interfaces: [],
                types: [],
                variables: [],
            };

            // TypeScript/JavaScript patterns
            if (['.ts', '.tsx', '.js', '.jsx'].includes(ext)) {
                const functionPattern = /^(?:export\s+)?(?:async\s+)?function\s+(\w+)\s*(?:<[^>]+>)?\s*\(([^)]*)\)(?:\s*:\s*([^{]+))?/;
                const arrowFunctionPattern = /^(?:export\s+)?(?:const|let)\s+(\w+)\s*(?::\s*[^=]+)?\s*=\s*(?:async\s*)?\([^)]*\)\s*(?::\s*([^=]+))?\s*=>/;
                const classPattern = /^(?:export\s+)?(?:abstract\s+)?class\s+(\w+)/;
                const interfacePattern = /^(?:export\s+)?interface\s+(\w+)/;
                const typePattern = /^(?:export\s+)?type\s+(\w+)/;
                const constPattern = /^(?:export\s+)?(const|let|var)\s+(\w+)(?:\s*:\s*([^=]+))?\s*=/;

                for (let i = 0; i < lines.length; i++) {
                    const line = lines[i].trim();
                    const isExported = line.startsWith('export');

                    let match = line.match(functionPattern);
                    if (match) {
                        structure.functions.push({
                            name: match[1],
                            line: i + 1,
                            endLine: i + 1,
                            params: match[2] ? match[2].split(',').map(p => p.trim()) : [],
                            returnType: match[3]?.trim(),
                            isAsync: line.includes('async'),
                            isExported,
                        });
                        continue;
                    }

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

                    match = line.match(classPattern);
                    if (match) {
                        structure.classes.push({
                            name: match[1],
                            line: i + 1,
                            endLine: i + 1,
                            methods: [],
                            properties: [],
                            isExported,
                        });
                        continue;
                    }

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

                    match = line.match(typePattern);
                    if (match) {
                        structure.types.push({
                            name: match[1],
                            line: i + 1,
                            isExported,
                        });
                        continue;
                    }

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

            // Python patterns
            if (ext === '.py') {
                const functionPattern = /^(?:async\s+)?def\s+(\w+)\s*\(/;
                const classPattern = /^class\s+(\w+)/;

                for (let i = 0; i < lines.length; i++) {
                    const line = lines[i];
                    
                    let match = line.match(functionPattern);
                    if (match) {
                        structure.functions.push({
                            name: match[1],
                            line: i + 1,
                            endLine: i + 1,
                            params: [],
                            isAsync: line.includes('async'),
                            isExported: !match[1].startsWith('_'),
                        });
                        continue;
                    }

                    match = line.match(classPattern);
                    if (match) {
                        structure.classes.push({
                            name: match[1],
                            line: i + 1,
                            endLine: i + 1,
                            methods: [],
                            properties: [],
                            isExported: !match[1].startsWith('_'),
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

            const excludeDirs = ['node_modules', '.git', '.next', 'dist', 'build', '__pycache__', 'venv'];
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
                                lines[i].match(/(?:function|const|let|var|class|interface|type|def)\s+/) &&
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
                    } else if (entry.isFile() && /\.(ts|tsx|js|jsx|py|html|css|vue|svelte)$/.test(entry.name)) {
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
// Code Intelligence Tools
// ============================================

/**
 * Get diagnostics (lint/type errors) for files
 */
export const getDiagnosticsTool: Tool = {
    name: 'get_diagnostics',
    description: 'Run TypeScript and ESLint checks on files and get errors/warnings.',
    parameters: {
        files: { type: 'array', description: 'Files to check (array of paths)', required: false },
        checkType: { type: 'string', description: 'Check type: "all", "typescript", "eslint"', required: false },
    },
    async execute(params, ctx) {
        const startTime = Date.now();
        try {
            const checkType = (params.checkType as string) || 'all';
            const diagnostics: Array<{
                file: string;
                line: number;
                column: number;
                severity: 'error' | 'warning';
                message: string;
                source: 'typescript' | 'eslint';
            }> = [];

            // Run TypeScript check
            if (checkType === 'all' || checkType === 'typescript') {
                const tsResult = await runCommand('npx', ['tsc', '--noEmit', '--pretty', 'false'], ctx.workspaceDir, 60000);
                
                if (!tsResult.success && tsResult.output) {
                    // Parse TypeScript errors
                    const errorPattern = /(.+)\((\d+),(\d+)\):\s+(error|warning)\s+TS\d+:\s+(.+)/g;
                    let match;
                    while ((match = errorPattern.exec(tsResult.output)) !== null) {
                        diagnostics.push({
                            file: match[1],
                            line: parseInt(match[2]),
                            column: parseInt(match[3]),
                            severity: match[4] as 'error' | 'warning',
                            message: match[5],
                            source: 'typescript',
                        });
                    }
                }
            }

            // Run ESLint check
            if (checkType === 'all' || checkType === 'eslint') {
                const eslintResult = await runCommand('npx', ['eslint', '.', '--format', 'json'], ctx.workspaceDir, 60000);
                
                if (eslintResult.output) {
                    try {
                        const eslintOutput = JSON.parse(eslintResult.output);
                        for (const file of eslintOutput) {
                            for (const msg of file.messages || []) {
                                diagnostics.push({
                                    file: path.relative(ctx.workspaceDir, file.filePath),
                                    line: msg.line || 1,
                                    column: msg.column || 1,
                                    severity: msg.severity === 2 ? 'error' : 'warning',
                                    message: msg.message,
                                    source: 'eslint',
                                });
                            }
                        }
                    } catch {
                        // JSON parse failed, ESLint might not be configured
                    }
                }
            }

            return {
                success: true,
                data: {
                    diagnostics,
                    errorCount: diagnostics.filter(d => d.severity === 'error').length,
                    warningCount: diagnostics.filter(d => d.severity === 'warning').length,
                    hasErrors: diagnostics.some(d => d.severity === 'error'),
                },
                duration: Date.now() - startTime,
            };
        } catch (error) {
            return {
                success: false,
                error: `Failed to get diagnostics: ${error instanceof Error ? error.message : 'Unknown error'}`,
                duration: Date.now() - startTime,
            };
        }
    },
};

/**
 * Format code using project formatter
 */
export const formatCodeTool: Tool = {
    name: 'format_code',
    description: 'Format code using Prettier or the project\'s configured formatter.',
    parameters: {
        path: { type: 'string', description: 'Path to file to format', required: false },
        content: { type: 'string', description: 'Code content to format (if no path)', required: false },
    },
    async execute(params, ctx) {
        const startTime = Date.now();
        try {
            if (params.path) {
                // Format file in place
                const result = await runCommand('npx', ['prettier', '--write', params.path as string], ctx.workspaceDir, 30000);
                
                if (result.success) {
                    const filePath = path.join(ctx.workspaceDir, params.path as string);
                    const formatted = await fs.readFile(filePath, 'utf-8');
                    return {
                        success: true,
                        data: { path: params.path, formatted },
                        duration: Date.now() - startTime,
                    };
                } else {
                    return {
                        success: false,
                        error: result.output || 'Formatting failed',
                        duration: Date.now() - startTime,
                    };
                }
            } else if (params.content) {
                // Format content via stdin
                const result = await runCommand('npx', ['prettier', '--stdin-filepath', 'temp.ts'], ctx.workspaceDir, 30000, params.content as string);
                
                return {
                    success: result.success,
                    data: { formatted: result.output },
                    error: result.success ? undefined : 'Formatting failed',
                    duration: Date.now() - startTime,
                };
            }

            return {
                success: false,
                error: 'Must provide either path or content to format',
                duration: Date.now() - startTime,
            };
        } catch (error) {
            return {
                success: false,
                error: `Failed to format code: ${error instanceof Error ? error.message : 'Unknown error'}`,
                duration: Date.now() - startTime,
            };
        }
    },
};

/**
 * Validate syntax for any file type
 */
export const validateSyntaxTool: Tool = {
    name: 'validate_syntax',
    description: 'Quick syntax validation for any file type without full compilation.',
    parameters: {
        path: { type: 'string', description: 'Path to file', required: false },
        content: { type: 'string', description: 'Content to validate', required: false },
        language: { type: 'string', description: 'Language: "typescript", "javascript", "json", "html", "css", "python"', required: false },
    },
    async execute(params, ctx) {
        const startTime = Date.now();
        try {
            let content: string;
            let language: string;

            if (params.path) {
                const filePath = path.join(ctx.workspaceDir, params.path as string);
                content = await fs.readFile(filePath, 'utf-8');
                const ext = path.extname(params.path as string);
                language = params.language as string || extToLanguage(ext);
            } else if (params.content) {
                content = params.content as string;
                language = (params.language as string) || 'typescript';
            } else {
                return {
                    success: false,
                    error: 'Must provide either path or content',
                    duration: Date.now() - startTime,
                };
            }

            const errors: string[] = [];

            // Basic syntax checks
            if (language === 'json') {
                try {
                    JSON.parse(content);
                } catch (e) {
                    errors.push(`JSON parse error: ${(e as Error).message}`);
                }
            } else if (['typescript', 'javascript'].includes(language)) {
                // Check for unbalanced braces/brackets/parens
                const counts = {
                    '{': 0, '}': 0,
                    '[': 0, ']': 0,
                    '(': 0, ')': 0,
                };
                
                for (const char of content) {
                    if (char in counts) counts[char as keyof typeof counts]++;
                }

                if (counts['{'] !== counts['}']) errors.push('Unbalanced curly braces {}');
                if (counts['['] !== counts[']']) errors.push('Unbalanced square brackets []');
                if (counts['('] !== counts[')']) errors.push('Unbalanced parentheses ()');

                // Check for common issues
                if (content.includes('<<<<<<')) errors.push('Contains merge conflict markers');
            } else if (language === 'html') {
                // Basic HTML tag matching
                const openTags = (content.match(/<[a-z][^/>]*>/gi) || []).length;
                const closeTags = (content.match(/<\/[a-z][^>]*>/gi) || []).length;
                if (Math.abs(openTags - closeTags) > 5) {
                    errors.push('Significant mismatch in opening/closing tags');
                }
            }

            return {
                success: errors.length === 0,
                data: {
                    valid: errors.length === 0,
                    errors,
                    language,
                },
                duration: Date.now() - startTime,
            };
        } catch (error) {
            return {
                success: false,
                error: `Validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
                duration: Date.now() - startTime,
            };
        }
    },
};

/**
 * Get project information
 */
export const getProjectInfoTool: Tool = {
    name: 'get_project_info',
    description: 'Get comprehensive information about the project (type, framework, dependencies, etc.).',
    parameters: {},
    async execute(_params, ctx) {
        const startTime = Date.now();
        try {
            const config = await introspectProject(ctx.workspaceDir);

            return {
                success: true,
                data: {
                    ...config,
                    summary: getProjectSummary(config),
                },
                duration: Date.now() - startTime,
            };
        } catch (error) {
            return {
                success: false,
                error: `Failed to get project info: ${error instanceof Error ? error.message : 'Unknown error'}`,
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
 * Install a package using the detected package manager
 */
export const installPackageTool: Tool = {
    name: 'install_package',
    description: 'Install a package using the project\'s package manager (auto-detects npm/yarn/pnpm/bun).',
    parameters: {
        package: { type: 'string', description: 'Package name (e.g., "lodash" or "lodash@4.17.21")', required: true },
        dev: { type: 'boolean', description: 'Install as dev dependency', required: false },
    },
    async execute(params, ctx) {
        const startTime = Date.now();
        try {
            const config = await introspectProject(ctx.workspaceDir);
            const pkg = params.package as string;
            const isDev = params.dev as boolean ?? false;

            let cmd: string;
            let args: string[];

            switch (config.packageManager) {
                case 'bun':
                    cmd = 'bun';
                    args = ['add', pkg, ...(isDev ? ['-d'] : [])];
                    break;
                case 'pnpm':
                    cmd = 'pnpm';
                    args = ['add', pkg, ...(isDev ? ['-D'] : [])];
                    break;
                case 'yarn':
                    cmd = 'yarn';
                    args = ['add', pkg, ...(isDev ? ['--dev'] : [])];
                    break;
                default:
                    cmd = 'npm';
                    args = ['install', pkg, ...(isDev ? ['--save-dev'] : ['--save'])];
            }

            ctx.log(`Installing ${pkg} with ${config.packageManager}...`);

            const result = await runCommand(cmd, args, ctx.workspaceDir, 120000);

            return {
                success: result.success,
                data: {
                    package: pkg,
                    packageManager: config.packageManager,
                    dev: isDev,
                    output: result.output,
                },
                error: result.success ? undefined : result.output,
                duration: Date.now() - startTime,
            };
        } catch (error) {
            return {
                success: false,
                error: `Failed to install package: ${error instanceof Error ? error.message : 'Unknown error'}`,
                duration: Date.now() - startTime,
            };
        }
    },
};

/**
 * Run a package.json script
 */
export const runScriptTool: Tool = {
    name: 'run_script',
    description: 'Run a script from package.json using the appropriate package manager.',
    parameters: {
        script: { type: 'string', description: 'Script name (e.g., "build", "test", "lint")', required: true },
        args: { type: 'string', description: 'Additional arguments to pass to the script', required: false },
    },
    async execute(params, ctx) {
        const startTime = Date.now();
        try {
            const config = await introspectProject(ctx.workspaceDir);
            const script = params.script as string;
            const extraArgs = params.args as string;

            let cmd: string;
            let args: string[];

            switch (config.packageManager) {
                case 'bun':
                    cmd = 'bun';
                    args = ['run', script, ...(extraArgs ? extraArgs.split(' ') : [])];
                    break;
                case 'pnpm':
                    cmd = 'pnpm';
                    args = ['run', script, ...(extraArgs ? extraArgs.split(' ') : [])];
                    break;
                case 'yarn':
                    cmd = 'yarn';
                    args = [script, ...(extraArgs ? extraArgs.split(' ') : [])];
                    break;
                default:
                    cmd = 'npm';
                    args = ['run', script, ...(extraArgs ? ['--', ...extraArgs.split(' ')] : [])];
            }

            ctx.log(`Running ${script}...`);

            const result = await runCommand(cmd, args, ctx.workspaceDir, 300000);

            return {
                success: result.success,
                data: {
                    script,
                    packageManager: config.packageManager,
                    output: result.output,
                },
                error: result.success ? undefined : result.output,
                duration: Date.now() - startTime,
            };
        } catch (error) {
            return {
                success: false,
                error: `Failed to run script: ${error instanceof Error ? error.message : 'Unknown error'}`,
                duration: Date.now() - startTime,
            };
        }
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
                let result: { success: boolean; output: string };

                switch (check) {
                    case 'typecheck':
                        result = await runCommand('npx', ['tsc', '--noEmit'], ctx.workspaceDir, 60000);
                        break;
                    case 'lint':
                        result = await runCommand('npx', ['eslint', filePath], ctx.workspaceDir, 30000);
                        break;
                    case 'test':
                        result = await runCommand('npm', ['test', '--', '--findRelatedTests', filePath, '--passWithNoTests'], ctx.workspaceDir, 120000);
                        break;
                    default:
                        continue;
                }

                results[check] = {
                    success: result.success,
                    output: (result.output || '').slice(0, 500),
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
// Helper Functions
// ============================================

/**
 * Run a command and return result
 */
async function runCommand(
    cmd: string,
    args: string[],
    cwd: string,
    timeout: number = 60000,
    stdin?: string
): Promise<{ success: boolean; output: string }> {
    return new Promise((resolve) => {
        let output = '';
        let resolved = false;

        const proc = spawn(cmd, args, {
            cwd,
            shell: true,
            env: { ...process.env, CI: 'true', FORCE_COLOR: '0' },
        });

        if (stdin) {
            proc.stdin?.write(stdin);
            proc.stdin?.end();
        }

        const timeoutId = setTimeout(() => {
            if (!resolved) {
                proc.kill('SIGTERM');
                resolved = true;
                resolve({ success: false, output: output + '\nCommand timed out' });
            }
        }, timeout);

        proc.stdout?.on('data', (data) => { output += data.toString(); });
        proc.stderr?.on('data', (data) => { output += data.toString(); });

        proc.on('close', (code) => {
            if (!resolved) {
                clearTimeout(timeoutId);
                resolved = true;
                resolve({ success: code === 0, output });
            }
        });

        proc.on('error', (error) => {
            if (!resolved) {
                clearTimeout(timeoutId);
                resolved = true;
                resolve({ success: false, output: output + '\n' + error.message });
            }
        });
    });
}

/**
 * Map file extension to language
 */
function extToLanguage(ext: string): string {
    const map: Record<string, string> = {
        '.ts': 'typescript',
        '.tsx': 'typescript',
        '.js': 'javascript',
        '.jsx': 'javascript',
        '.json': 'json',
        '.html': 'html',
        '.htm': 'html',
        '.css': 'css',
        '.py': 'python',
        '.md': 'markdown',
        '.yaml': 'yaml',
        '.yml': 'yaml',
    };
    return map[ext] || 'unknown';
}

// ============================================
// Tool Registry
// ============================================

export const allTools: Tool[] = [
    // File operations
    readFileTool,
    writeFileTool,
    createFileTool,
    deleteFileTool,
    renameFileTool,
    copyFileTool,
    listDirectoryTool,
    fileExistsTool,
    rollbackChangeTool,
    // Search
    searchFilesTool,
    searchCodebaseTool,
    // Analysis
    analyzeImportsTool,
    getFileStructureTool,
    findReferencesTool,
    // Code intelligence
    getDiagnosticsTool,
    formatCodeTool,
    validateSyntaxTool,
    getProjectInfoTool,
    // Commands
    runCommandTool,
    installPackageTool,
    runScriptTool,
    verifyChangeTool,
];

export const toolsByName: Record<AgentToolName, Tool> = {
    // File operations
    read_file: readFileTool,
    write_file: writeFileTool,
    create_file: createFileTool,
    delete_file: deleteFileTool,
    rename_file: renameFileTool,
    copy_file: copyFileTool,
    list_directory: listDirectoryTool,
    file_exists: fileExistsTool,
    rollback_change: rollbackChangeTool,
    // Search
    search_files: searchFilesTool,
    search_codebase: searchCodebaseTool,
    // Analysis
    analyze_imports: analyzeImportsTool,
    get_file_structure: getFileStructureTool,
    find_references: findReferencesTool,
    // Code intelligence
    get_diagnostics: getDiagnosticsTool,
    format_code: formatCodeTool,
    validate_syntax: validateSyntaxTool,
    get_project_info: getProjectInfoTool,
    // Commands
    run_command: runCommandTool,
    install_package: installPackageTool,
    run_script: runScriptTool,
    verify_change: verifyChangeTool,
    // Aliases
    get_type_info: readFileTool,
    apply_fix: writeFileTool,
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
