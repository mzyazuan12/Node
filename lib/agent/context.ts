// ============================================
// Context Engine
// Smart file selection, import resolution, and dependency tracking
// ============================================

import * as fs from 'fs/promises';
import * as path from 'path';
import { DiagnosedError, ImportAnalysis } from './types';

/**
 * File context with content and metadata
 */
export interface FileContext {
    path: string;
    content: string;
    size: number;
    relevanceScore: number;
    isErrorSource: boolean;
    isImportedBy: string[];
    imports: string[];
}

/**
 * Dependency graph node
 */
interface DependencyNode {
    path: string;
    imports: Set<string>;
    importedBy: Set<string>;
    depth: number;
}

/**
 * Context engine for gathering relevant file context
 */
export class ContextEngine {
    private workspaceDir: string;
    private dependencyGraph: Map<string, DependencyNode>;
    private fileContentsCache: Map<string, string>;
    private eslintConfig: string | null = null;
    private tsconfigContent: string | null = null;

    constructor(workspaceDir: string) {
        this.workspaceDir = workspaceDir;
        this.dependencyGraph = new Map();
        this.fileContentsCache = new Map();
    }

    /**
     * Initialize the context engine by scanning the project
     */
    async initialize(): Promise<void> {
        // Load project configs
        await this.loadConfigs();
        
        // Build initial dependency graph for TypeScript/JavaScript files
        await this.buildDependencyGraph();
    }

    /**
     * Load project configuration files
     */
    private async loadConfigs(): Promise<void> {
        try {
            // Try to load ESLint config
            const eslintFiles = ['.eslintrc.json', '.eslintrc.js', '.eslintrc', 'eslint.config.js'];
            for (const file of eslintFiles) {
                try {
                    this.eslintConfig = await fs.readFile(path.join(this.workspaceDir, file), 'utf-8');
                    break;
                } catch {
                    continue;
                }
            }

            // Load tsconfig
            try {
                this.tsconfigContent = await fs.readFile(path.join(this.workspaceDir, 'tsconfig.json'), 'utf-8');
            } catch {
                // No tsconfig
            }
        } catch {
            // Configs are optional
        }
    }

    /**
     * Build the dependency graph for the project
     */
    private async buildDependencyGraph(): Promise<void> {
        const excludeDirs = ['node_modules', '.git', '.next', 'dist', 'build', '.turbo'];

        const walkDir = async (dir: string): Promise<void> => {
            try {
                const entries = await fs.readdir(dir, { withFileTypes: true });

                for (const entry of entries) {
                    if (excludeDirs.includes(entry.name)) continue;

                    const fullPath = path.join(dir, entry.name);

                    if (entry.isDirectory()) {
                        await walkDir(fullPath);
                    } else if (entry.isFile() && /\.(ts|tsx|js|jsx)$/.test(entry.name)) {
                        await this.analyzeFileImports(fullPath);
                    }
                }
            } catch {
                // Skip unreadable directories
            }
        };

        await walkDir(this.workspaceDir);

        // Build reverse dependencies (importedBy)
        for (const [filePath, node] of this.dependencyGraph) {
            for (const importPath of node.imports) {
                const importedNode = this.dependencyGraph.get(importPath);
                if (importedNode) {
                    importedNode.importedBy.add(filePath);
                }
            }
        }
    }

    /**
     * Analyze imports for a single file
     */
    private async analyzeFileImports(filePath: string): Promise<void> {
        try {
            const content = await fs.readFile(filePath, 'utf-8');
            const relativePath = path.relative(this.workspaceDir, filePath);

            // Cache the content
            this.fileContentsCache.set(relativePath, content);

            const imports = new Set<string>();

            // Extract imports
            const importPatterns = [
                /from\s+['"]([^'"]+)['"]/g,
                /import\s+['"]([^'"]+)['"]/g,
                /require\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
            ];

            for (const pattern of importPatterns) {
                let match;
                while ((match = pattern.exec(content)) !== null) {
                    const importPath = match[1];

                    // Resolve relative imports
                    if (importPath.startsWith('.')) {
                        const resolved = this.resolveImportPath(relativePath, importPath);
                        if (resolved) {
                            imports.add(resolved);
                        }
                    }
                }
            }

            this.dependencyGraph.set(relativePath, {
                path: relativePath,
                imports,
                importedBy: new Set(),
                depth: 0,
            });
        } catch {
            // Skip unreadable files
        }
    }

    /**
     * Resolve a relative import path to an actual file
     */
    private resolveImportPath(fromFile: string, importPath: string): string | null {
        const fromDir = path.dirname(fromFile);
        const resolved = path.join(fromDir, importPath);

        // Try different extensions
        const extensions = ['', '.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.tsx', '/index.js'];

        for (const ext of extensions) {
            const withExt = resolved + ext;
            if (this.dependencyGraph.has(withExt) || this.fileContentsCache.has(withExt)) {
                return withExt;
            }
        }

        // Return the normalized path even if not found (might be added later)
        return resolved.replace(/\\/g, '/');
    }

    /**
     * Get context for fixing errors
     * Returns the most relevant files for understanding and fixing the errors
     */
    async getContextForErrors(
        errors: DiagnosedError[],
        maxFiles: number = 10,
        maxCharsPerFile: number = 8000
    ): Promise<FileContext[]> {
        const fileScores = new Map<string, number>();
        const errorFiles = new Set<string>();

        // Score files based on error relevance
        for (const error of errors) {
            if (error.file) {
                errorFiles.add(error.file);

                // Direct error source gets highest score
                const currentScore = fileScores.get(error.file) || 0;
                const severityBonus = error.severity === 'critical' ? 100 :
                    error.severity === 'high' ? 50 :
                        error.severity === 'medium' ? 25 : 10;
                fileScores.set(error.file, currentScore + 100 + severityBonus);

                // Files that import the error file
                const node = this.dependencyGraph.get(error.file);
                if (node) {
                    for (const importedBy of node.importedBy) {
                        const score = fileScores.get(importedBy) || 0;
                        fileScores.set(importedBy, score + 30);
                    }

                    // Files imported by the error file
                    for (const imp of node.imports) {
                        const score = fileScores.get(imp) || 0;
                        fileScores.set(imp, score + 20);
                    }
                }
            }
        }

        // Sort files by score
        const sortedFiles = Array.from(fileScores.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, maxFiles);

        // Build file contexts
        const contexts: FileContext[] = [];

        for (const [filePath, score] of sortedFiles) {
            try {
                let content = this.fileContentsCache.get(filePath);

                if (!content) {
                    const fullPath = path.join(this.workspaceDir, filePath);
                    content = await fs.readFile(fullPath, 'utf-8');
                    this.fileContentsCache.set(filePath, content);
                }

                // Truncate if needed
                const truncatedContent = content.length > maxCharsPerFile
                    ? this.smartTruncate(content, maxCharsPerFile, errors.filter(e => e.file === filePath))
                    : content;

                const node = this.dependencyGraph.get(filePath);

                contexts.push({
                    path: filePath,
                    content: truncatedContent,
                    size: content.length,
                    relevanceScore: score,
                    isErrorSource: errorFiles.has(filePath),
                    isImportedBy: node ? Array.from(node.importedBy) : [],
                    imports: node ? Array.from(node.imports) : [],
                });
            } catch {
                // Skip files that can't be read
            }
        }

        return contexts;
    }

    /**
     * Smart truncation that preserves error-related lines
     */
    private smartTruncate(
        content: string,
        maxChars: number,
        errorsInFile: DiagnosedError[]
    ): string {
        if (content.length <= maxChars) return content;

        const lines = content.split('\n');
        const errorLines = new Set<number>();

        // Mark error lines and their context
        for (const error of errorsInFile) {
            if (error.line) {
                for (let i = Math.max(0, error.line - 5); i < Math.min(lines.length, error.line + 5); i++) {
                    errorLines.add(i);
                }
            }
        }

        // Always include imports (first 50 lines or until first non-import/comment)
        const importEndLine = lines.findIndex((line, i) =>
            i > 5 && !line.trim().startsWith('import') && !line.trim().startsWith('//') && !line.trim().startsWith('*') && line.trim() !== ''
        );
        const importSection = lines.slice(0, Math.min(importEndLine > 0 ? importEndLine : 30, 50)).join('\n');

        // Include error-related lines
        const errorSection = Array.from(errorLines)
            .sort((a, b) => a - b)
            .map(i => `${(i + 1).toString().padStart(4)} | ${lines[i]}`)
            .join('\n');

        // Include exports (last 20 lines)
        const exportSection = lines.slice(-20).join('\n');

        // Combine sections
        const combined = `// === FILE START (imports) ===\n${importSection}\n\n// === ERROR CONTEXT ===\n${errorSection}\n\n// === FILE END (exports) ===\n${exportSection}`;

        if (combined.length <= maxChars) {
            return combined;
        }

        // If still too long, just do simple truncation
        const halfMax = Math.floor(maxChars / 2) - 50;
        return `${content.slice(0, halfMax)}\n\n// ... [TRUNCATED ${content.length - maxChars} chars] ...\n\n${content.slice(-halfMax)}`;
    }

    /**
     * Get files that depend on a given file
     */
    getDependents(filePath: string): string[] {
        const node = this.dependencyGraph.get(filePath);
        return node ? Array.from(node.importedBy) : [];
    }

    /**
     * Get files that a given file depends on
     */
    getDependencies(filePath: string): string[] {
        const node = this.dependencyGraph.get(filePath);
        return node ? Array.from(node.imports) : [];
    }

    /**
     * Get all related files (imports and importedBy, up to depth)
     */
    getRelatedFiles(filePath: string, maxDepth: number = 2): string[] {
        const related = new Set<string>();
        const queue: Array<{ file: string; depth: number }> = [{ file: filePath, depth: 0 }];

        while (queue.length > 0) {
            const { file, depth } = queue.shift()!;

            if (depth >= maxDepth) continue;
            if (related.has(file)) continue;

            related.add(file);

            const node = this.dependencyGraph.get(file);
            if (node) {
                for (const imp of node.imports) {
                    if (!related.has(imp)) {
                        queue.push({ file: imp, depth: depth + 1 });
                    }
                }
                for (const dep of node.importedBy) {
                    if (!related.has(dep)) {
                        queue.push({ file: dep, depth: depth + 1 });
                    }
                }
            }
        }

        return Array.from(related);
    }

    /**
     * Read a file's content
     */
    async readFile(filePath: string): Promise<string> {
        // Check cache first
        if (this.fileContentsCache.has(filePath)) {
            return this.fileContentsCache.get(filePath)!;
        }

        const fullPath = path.join(this.workspaceDir, filePath);
        const content = await fs.readFile(fullPath, 'utf-8');
        this.fileContentsCache.set(filePath, content);
        return content;
    }

    /**
     * Invalidate cache for a file (after modification)
     */
    invalidateCache(filePath: string): void {
        this.fileContentsCache.delete(filePath);
    }

    /**
     * Get project ESLint config
     */
    getEslintConfig(): string | null {
        return this.eslintConfig;
    }

    /**
     * Get tsconfig content
     */
    getTsConfig(): string | null {
        return this.tsconfigContent;
    }

    /**
     * Find files that export a specific symbol
     */
    async findExportsOf(symbolName: string): Promise<string[]> {
        const results: string[] = [];
        const pattern = new RegExp(`export\\s+(?:default\\s+)?(?:const|let|var|function|class|interface|type)?\\s*(?:\\{[^}]*\\b${symbolName}\\b[^}]*\\}|${symbolName})\\b`);

        for (const [filePath, content] of this.fileContentsCache) {
            if (pattern.test(content)) {
                results.push(filePath);
            }
        }

        return results;
    }

    /**
     * Find the definition of an imported symbol
     */
    async findImportSource(filePath: string, symbolName: string): Promise<{ file: string; line: number } | null> {
        const content = await this.readFile(filePath);

        // Find the import statement for this symbol
        const importPattern = new RegExp(`import\\s+(?:\\{[^}]*\\b${symbolName}\\b[^}]*\\}|${symbolName}|\\*\\s+as\\s+${symbolName})\\s+from\\s+['"]([^'"]+)['"]`);
        const match = content.match(importPattern);

        if (!match) return null;

        const importPath = match[1];
        const resolved = this.resolveImportPath(filePath, importPath);

        if (!resolved) return null;

        // Find the export in the source file
        try {
            const sourceContent = await this.readFile(resolved);
            const lines = sourceContent.split('\n');

            for (let i = 0; i < lines.length; i++) {
                if (lines[i].includes(symbolName) && lines[i].includes('export')) {
                    return { file: resolved, line: i + 1 };
                }
            }
        } catch {
            // Source file not found
        }

        return null;
    }

    /**
     * Get context summary for LLM
     */
    getContextSummary(): string {
        const lines: string[] = [];
        lines.push(`## Project Context`);
        lines.push(`- Total files tracked: ${this.dependencyGraph.size}`);
        lines.push(`- Files in cache: ${this.fileContentsCache.size}`);
        lines.push(`- Has ESLint config: ${this.eslintConfig ? 'Yes' : 'No'}`);
        lines.push(`- Has tsconfig: ${this.tsconfigContent ? 'Yes' : 'No'}`);

        // Most connected files
        const byConnections = Array.from(this.dependencyGraph.values())
            .map(n => ({ path: n.path, connections: n.imports.size + n.importedBy.size }))
            .sort((a, b) => b.connections - a.connections)
            .slice(0, 5);

        lines.push(`\n### Most Connected Files:`);
        for (const f of byConnections) {
            lines.push(`- ${f.path}: ${f.connections} connections`);
        }

        return lines.join('\n');
    }
}

/**
 * Create a context engine for a workspace
 */
export async function createContextEngine(workspaceDir: string): Promise<ContextEngine> {
    const engine = new ContextEngine(workspaceDir);
    await engine.initialize();
    return engine;
}
