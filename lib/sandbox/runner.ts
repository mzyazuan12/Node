// ============================================
// Enhanced Sandbox Runner
// Isolated workspace with rollback, granular verification, and debugging support
// ============================================

import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';
import { spawn, ChildProcess } from 'child_process';
import { introspectProject, getRepoTree, ProjectConfig } from './introspection';
import { RepoContext } from '../openrouter/types';

export interface SandboxOptions {
    repoUrl: string;
    branch?: string;
    githubToken: string;
    timeout?: number; // per-command timeout in ms
}

export interface CommandResult {
    success: boolean;
    exitCode: number;
    stdout: string;
    stderr: string;
    duration: number;
}

export interface VerificationResult {
    success: boolean;
    failedStep?: string;
    output?: string;
    stepResults: {
        step: string;
        success: boolean;
        duration: number;
        output: string;
    }[];
}

export interface FileSnapshot {
    path: string;
    content: string;
    timestamp: number;
}

export type LogCallback = (message: string, level: 'info' | 'success' | 'error' | 'warning') => void;

/**
 * Enhanced Sandbox runner with rollback and granular verification
 */
export class SandboxRunner {
    private workspaceDir: string;
    private options: SandboxOptions;
    private config: ProjectConfig | null = null;
    private onLog: LogCallback;

    // Rollback support
    private fileSnapshots: Map<string, FileSnapshot[]> = new Map();
    private snapshotIndex: number = 0;

    // ESLint config for coder
    private eslintConfig: string | null = null;

    constructor(options: SandboxOptions, onLog: LogCallback) {
        this.options = {
            timeout: 5 * 60 * 1000, // 5 minute default
            ...options,
        };
        this.workspaceDir = '';
        this.onLog = onLog;
    }

    /**
     * Create a fresh workspace directory
     */
    async setup(): Promise<string> {
        const timestamp = Date.now();
        const randomId = Math.random().toString(36).substring(7);
        this.workspaceDir = path.join(os.tmpdir(), `node-sandbox-${timestamp}-${randomId}`);

        await fs.mkdir(this.workspaceDir, { recursive: true });
        this.onLog(`Created sandbox: ${this.workspaceDir}`, 'info');

        return this.workspaceDir;
    }

    /**
     * Clone the repository
     */
    async cloneRepo(): Promise<void> {
        if (!this.workspaceDir) {
            throw new Error('Sandbox not set up');
        }

        // Build authenticated URL
        const url = new URL(this.options.repoUrl);
        url.username = this.options.githubToken;
        url.password = 'x-oauth-basic';

        this.onLog(`Cloning repository...`, 'info');

        const result = await this.runCommand('git', [
            'clone',
            '--depth', '1',
            '--single-branch',
            ...(this.options.branch ? ['--branch', this.options.branch] : []),
            url.toString(),
            '.',
        ]);

        if (!result.success) {
            throw new Error(`Clone failed: ${result.stderr}`);
        }

        this.onLog('Repository cloned', 'success');

        // Introspect the project
        this.config = await introspectProject(this.workspaceDir);
        this.onLog(`Detected ${this.config.packageManager} with ${this.config.hasNextJs ? 'Next.js' : 'unknown framework'}`, 'info');

        // Load ESLint config if available
        await this.loadEslintConfig();
    }

    /**
     * Load ESLint configuration
     */
    private async loadEslintConfig(): Promise<void> {
        const configFiles = ['.eslintrc.json', '.eslintrc.js', '.eslintrc', 'eslint.config.js', 'eslint.config.mjs'];

        for (const configFile of configFiles) {
            try {
                const configPath = path.join(this.workspaceDir, configFile);
                const content = await fs.readFile(configPath, 'utf-8');
                this.eslintConfig = content;
                this.onLog(`Loaded ESLint config from ${configFile}`, 'info');
                break;
            } catch {
                // Config file doesn't exist
            }
        }
    }

    /**
     * Create a new branch
     */
    async createBranch(branchName: string): Promise<void> {
        this.onLog(`Creating branch: ${branchName}`, 'info');

        const result = await this.runCommand('git', ['checkout', '-b', branchName]);

        if (!result.success) {
            throw new Error(`Branch creation failed: ${result.stderr}`);
        }
    }

    /**
     * Install dependencies
     */
    async installDeps(): Promise<void> {
        if (!this.config) {
            throw new Error('Project not introspected');
        }

        this.onLog(`Installing dependencies: ${this.config.installCommand}`, 'info');

        const [cmd, ...args] = this.config.installCommand.split(' ');
        const result = await this.runCommand(cmd, args, { timeout: 5 * 60 * 1000 });

        if (!result.success) {
            throw new Error(`Install failed: ${result.stderr}`);
        }

        this.onLog('Dependencies installed', 'success');
    }

    /**
     * Create a snapshot of current file states
     */
    async createSnapshot(files: string[]): Promise<number> {
        this.snapshotIndex++;

        for (const filePath of files) {
            try {
                const fullPath = path.join(this.workspaceDir, filePath);
                const content = await fs.readFile(fullPath, 'utf-8');

                const snapshots = this.fileSnapshots.get(filePath) || [];
                snapshots.push({
                    path: filePath,
                    content,
                    timestamp: Date.now(),
                });
                this.fileSnapshots.set(filePath, snapshots);
            } catch {
                // File might not exist yet
            }
        }

        return this.snapshotIndex;
    }

    /**
     * Rollback files to a previous snapshot
     */
    async rollbackToSnapshot(files?: string[]): Promise<void> {
        const filesToRollback = files || Array.from(this.fileSnapshots.keys());

        for (const filePath of filesToRollback) {
            const snapshots = this.fileSnapshots.get(filePath);
            if (snapshots && snapshots.length > 0) {
                const lastSnapshot = snapshots[snapshots.length - 1];
                const fullPath = path.join(this.workspaceDir, filePath);

                await fs.writeFile(fullPath, lastSnapshot.content, 'utf-8');
                this.onLog(`Rolled back: ${filePath}`, 'warning');

                // Remove this snapshot
                snapshots.pop();
                if (snapshots.length === 0) {
                    this.fileSnapshots.delete(filePath);
                }
            }
        }
    }

    /**
     * Apply file changes with automatic snapshot
     */
    async applyChanges(files: { path: string; content: string }[]): Promise<void> {
        // Create snapshot of existing files before changes
        await this.createSnapshot(files.map(f => f.path));

        for (const file of files) {
            const fullPath = path.join(this.workspaceDir, file.path);

            // Create directory if needed
            await fs.mkdir(path.dirname(fullPath), { recursive: true });

            // Write file
            await fs.writeFile(fullPath, file.content, 'utf-8');
            this.onLog(`Modified: ${file.path}`, 'info');
        }
    }

    /**
     * Read a file from the workspace
     */
    async readFile(filePath: string): Promise<string> {
        const fullPath = path.join(this.workspaceDir, filePath);
        return fs.readFile(fullPath, 'utf-8');
    }

    /**
     * Check if a file exists
     */
    async fileExists(filePath: string): Promise<boolean> {
        try {
            await fs.access(path.join(this.workspaceDir, filePath));
            return true;
        } catch {
            return false;
        }
    }

    /**
     * List files matching a pattern
     */
    async listFiles(pattern?: string): Promise<string[]> {
        const files: string[] = [];
        const excludeDirs = ['node_modules', '.git', '.next', 'dist', 'build'];

        const walkDir = async (dir: string): Promise<void> => {
            const entries = await fs.readdir(dir, { withFileTypes: true });

            for (const entry of entries) {
                if (excludeDirs.includes(entry.name)) continue;

                const fullPath = path.join(dir, entry.name);
                const relativePath = path.relative(this.workspaceDir, fullPath);

                if (entry.isDirectory()) {
                    await walkDir(fullPath);
                } else if (entry.isFile()) {
                    if (!pattern || relativePath.includes(pattern) || new RegExp(pattern).test(relativePath)) {
                        files.push(relativePath);
                    }
                }
            }
        };

        await walkDir(this.workspaceDir);
        return files;
    }

    /**
     * Run verification pipeline with detailed results
     */
    async verify(): Promise<VerificationResult> {
        if (!this.config) {
            throw new Error('Project not introspected');
        }

        const { availableScripts } = this.config;
        const stepResults: VerificationResult['stepResults'] = [];

        const getScriptCommand = (scriptName: string) => {
            const command = this.config?.packageManager || 'npm';
            const args = ['run', scriptName];
            return {
                command,
                args,
                display: `${command} ${args.join(' ')}`,
            };
        };

        const runStep = async (
            stepName: string,
            cmd: { command: string; args: string[]; display: string },
            timeout: number = 3 * 60 * 1000
        ): Promise<boolean> => {
            this.onLog(`Running ${stepName}: ${cmd.display}`, 'info');
            const startTime = Date.now();

            const result = await this.runCommand(cmd.command, cmd.args, { timeout });

            const stepResult = {
                step: stepName,
                success: result.success,
                duration: Date.now() - startTime,
                output: result.stdout + result.stderr,
            };
            stepResults.push(stepResult);

            if (!result.success) {
                return false;
            }

            this.onLog(`${stepName} passed`, 'success');
            return true;
        };

        // Lint
        if (availableScripts.lint) {
            const cmd = getScriptCommand(availableScripts.lint);
            if (!await runStep('lint', cmd)) {
                const lastResult = stepResults[stepResults.length - 1];
                return {
                    success: false,
                    failedStep: 'lint',
                    output: lastResult.output,
                    stepResults,
                };
            }
        }

        // Typecheck
        if (availableScripts.typecheck) {
            const cmd = getScriptCommand(availableScripts.typecheck);
            if (!await runStep('typecheck', cmd)) {
                const lastResult = stepResults[stepResults.length - 1];
                return {
                    success: false,
                    failedStep: 'typecheck',
                    output: lastResult.output,
                    stepResults,
                };
            }
        }

        // Test
        if (availableScripts.test) {
            const cmd = getScriptCommand(availableScripts.test);
            if (!await runStep('test', cmd, 5 * 60 * 1000)) {
                const lastResult = stepResults[stepResults.length - 1];
                return {
                    success: false,
                    failedStep: 'test',
                    output: lastResult.output,
                    stepResults,
                };
            }
        }

        // Build (always for Next.js)
        if (availableScripts.build || this.config.hasNextJs) {
            const buildScript = availableScripts.build || 'build';
            const cmd = getScriptCommand(buildScript);
            if (!await runStep('build', cmd, 10 * 60 * 1000)) {
                const lastResult = stepResults[stepResults.length - 1];
                return {
                    success: false,
                    failedStep: 'build',
                    output: lastResult.output,
                    stepResults,
                };
            }
        }

        return { success: true, stepResults };
    }

    /**
     * Run targeted verification for specific files
     */
    async verifyFiles(files: string[]): Promise<VerificationResult> {
        const stepResults: VerificationResult['stepResults'] = [];

        // TypeScript check for specific files
        const tsFiles = files.filter(f => f.endsWith('.ts') || f.endsWith('.tsx'));
        if (tsFiles.length > 0 && this.config?.availableScripts.typecheck) {
            this.onLog(`Type checking ${tsFiles.length} files...`, 'info');

            // Run tsc with --noEmit for specific files
            const result = await this.runCommand('npx', ['tsc', '--noEmit', ...tsFiles]);

            stepResults.push({
                step: 'typecheck',
                success: result.success,
                duration: result.duration,
                output: result.stdout + result.stderr,
            });

            if (!result.success) {
                return {
                    success: false,
                    failedStep: 'typecheck',
                    output: result.stdout + result.stderr,
                    stepResults,
                };
            }
        }

        // ESLint for specific files
        const lintableFiles = files.filter(f =>
            f.endsWith('.ts') || f.endsWith('.tsx') || f.endsWith('.js') || f.endsWith('.jsx')
        );
        if (lintableFiles.length > 0 && this.config?.availableScripts.lint) {
            this.onLog(`Linting ${lintableFiles.length} files...`, 'info');

            const result = await this.runCommand('npx', ['eslint', ...lintableFiles]);

            stepResults.push({
                step: 'lint',
                success: result.success,
                duration: result.duration,
                output: result.stdout + result.stderr,
            });

            if (!result.success) {
                return {
                    success: false,
                    failedStep: 'lint',
                    output: result.stdout + result.stderr,
                    stepResults,
                };
            }
        }

        return { success: true, stepResults };
    }

    /**
     * Run a quick syntax check
     */
    async quickSyntaxCheck(files: string[]): Promise<{ valid: boolean; errors: string[] }> {
        const errors: string[] = [];

        for (const filePath of files) {
            try {
                const content = await this.readFile(filePath);

                // Check for unbalanced braces
                const openBraces = (content.match(/{/g) || []).length;
                const closeBraces = (content.match(/}/g) || []).length;
                if (openBraces !== closeBraces) {
                    errors.push(`${filePath}: Unbalanced braces`);
                }

                // Check for unbalanced parentheses
                const openParens = (content.match(/\(/g) || []).length;
                const closeParens = (content.match(/\)/g) || []).length;
                if (openParens !== closeParens) {
                    errors.push(`${filePath}: Unbalanced parentheses`);
                }

                // Check for empty file
                if (content.trim().length === 0) {
                    errors.push(`${filePath}: Empty file`);
                }

            } catch (error) {
                errors.push(`${filePath}: Cannot read file`);
            }
        }

        return { valid: errors.length === 0, errors };
    }

    /**
     * Commit changes
     * Uses a temp file for the commit message to avoid shell escaping issues
     */
    async commit(message: string): Promise<void> {
        this.onLog('Committing changes...', 'info');

        await this.runCommand('git', ['add', '-A']);

        // Configure git user for commit
        await this.runCommand('git', ['config', 'user.email', 'node@example.com']);
        await this.runCommand('git', ['config', 'user.name', 'Node Bot']);

        // Write commit message to a temp file to avoid shell escaping issues
        const commitMsgPath = path.join(this.workspaceDir, '.git', 'COMMIT_MSG_TEMP');
        await fs.writeFile(commitMsgPath, message, 'utf-8');

        try {
            const result = await this.runCommand('git', ['commit', '-F', commitMsgPath]);

            if (!result.success && !result.stderr.includes('nothing to commit')) {
                throw new Error(`Commit failed: ${result.stderr}`);
            }
        } finally {
            // Clean up temp file
            try {
                await fs.unlink(commitMsgPath);
            } catch {
                // Ignore cleanup errors
            }
        }
    }

    /**
     * Push branch to remote
     * Uses force push to handle cases where the remote branch already exists
     */
    async push(branchName: string): Promise<void> {
        this.onLog('Pushing to remote...', 'info');

        // First try a normal push
        let result = await this.runCommand('git', ['push', '-u', 'origin', branchName]);

        // If push failed due to remote having different commits, force push
        if (!result.success && result.stderr.includes('fetch first')) {
            this.onLog('Remote branch has diverged, force pushing...', 'warning');
            result = await this.runCommand('git', ['push', '-u', 'origin', branchName, '--force']);
        }

        if (!result.success) {
            throw new Error(`Push failed: ${result.stderr}`);
        }

        this.onLog(`Branch pushed: ${branchName}`, 'success');
    }

    /**
     * Get repo context for planning
     */
    async getRepoContext(): Promise<RepoContext> {
        if (!this.config) {
            throw new Error('Project not introspected');
        }

        const tree = await getRepoTree(this.workspaceDir);

        return {
            tree,
            packageManager: this.config.packageManager,
            hasNextJs: this.config.hasNextJs,
            nextRouterType: this.config.nextRouterType,
            availableScripts: Object.values(this.config.availableScripts).filter(Boolean) as string[],
            relevantFiles: [], // Will be populated by caller
            eslintConfig: this.eslintConfig || undefined,
        };
    }

    /**
     * Clean up the workspace
     */
    async cleanup(): Promise<void> {
        if (this.workspaceDir) {
            try {
                await fs.rm(this.workspaceDir, { recursive: true, force: true });
                this.onLog('Sandbox cleaned up', 'info');
            } catch (error) {
                console.error('[Sandbox] Cleanup failed:', error);
            }
        }
    }

    /**
     * Run a command in the workspace
     */
    private async runCommand(
        command: string,
        args: string[],
        options: { timeout?: number } = {}
    ): Promise<CommandResult> {
        const timeout = options.timeout || this.options.timeout || 5 * 60 * 1000;
        const startTime = Date.now();

        return new Promise((resolve) => {
            let stdout = '';
            let stderr = '';
            let resolved = false;

            const proc: ChildProcess = spawn(command, args, {
                cwd: this.workspaceDir,
                shell: true,
                env: {
                    ...process.env,
                    CI: 'true',
                    FORCE_COLOR: '0',
                },
            });

            const timeoutId = setTimeout(() => {
                if (!resolved) {
                    proc.kill('SIGTERM');
                    resolved = true;
                    resolve({
                        success: false,
                        exitCode: -1,
                        stdout,
                        stderr: stderr + '\nCommand timed out',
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
                        exitCode: code || 0,
                        stdout,
                        stderr,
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
                        exitCode: -1,
                        stdout,
                        stderr: stderr + '\n' + error.message,
                        duration: Date.now() - startTime,
                    });
                }
            });
        });
    }

    get workspace(): string {
        return this.workspaceDir;
    }

    get projectConfig(): ProjectConfig | null {
        return this.config;
    }

    get eslint(): string | null {
        return this.eslintConfig;
    }
}

/**
 * Create a sandbox runner
 */
export function createSandbox(options: SandboxOptions, onLog: LogCallback): SandboxRunner {
    return new SandboxRunner(options, onLog);
}
