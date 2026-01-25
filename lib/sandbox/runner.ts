// ============================================
// Sandbox Runner
// Isolated workspace for code changes and verification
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

export type LogCallback = (message: string, level: 'info' | 'success' | 'error' | 'warning') => void;

/**
 * Sandbox runner for isolated code changes
 */
export class SandboxRunner {
    private workspaceDir: string;
    private options: SandboxOptions;
    private config: ProjectConfig | null = null;
    private onLog: LogCallback;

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
     * Apply file changes
     */
    async applyChanges(files: { path: string; content: string }[]): Promise<void> {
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
     * Run verification pipeline
     */
    async verify(): Promise<{ success: boolean; failedStep?: string; output?: string }> {
        if (!this.config) {
            throw new Error('Project not introspected');
        }

        const { availableScripts, packageManager } = this.config;
        const runCmd = packageManager === 'npm' ? 'npm run' : packageManager;

        // Lint
        if (availableScripts.lint) {
            this.onLog(`Running lint: ${runCmd} ${availableScripts.lint}`, 'info');
            const result = await this.runCommand(runCmd, [availableScripts.lint]);
            if (!result.success) {
                return { success: false, failedStep: 'lint', output: result.stdout + result.stderr };
            }
            this.onLog('Lint passed', 'success');
        }

        // Typecheck
        if (availableScripts.typecheck) {
            this.onLog(`Running typecheck: ${runCmd} ${availableScripts.typecheck}`, 'info');
            const result = await this.runCommand(runCmd, [availableScripts.typecheck]);
            if (!result.success) {
                return { success: false, failedStep: 'typecheck', output: result.stdout + result.stderr };
            }
            this.onLog('Typecheck passed', 'success');
        }

        // Test
        if (availableScripts.test) {
            this.onLog(`Running tests: ${runCmd} ${availableScripts.test}`, 'info');
            const result = await this.runCommand(runCmd, [availableScripts.test]);
            if (!result.success) {
                return { success: false, failedStep: 'test', output: result.stdout + result.stderr };
            }
            this.onLog('Tests passed', 'success');
        }

        // Build (always for Next.js)
        if (availableScripts.build || this.config.hasNextJs) {
            const buildScript = availableScripts.build || 'build';
            this.onLog(`Running build: ${runCmd} ${buildScript}`, 'info');
            const result = await this.runCommand(runCmd, [buildScript], { timeout: 10 * 60 * 1000 });
            if (!result.success) {
                return { success: false, failedStep: 'build', output: result.stdout + result.stderr };
            }
            this.onLog('Build passed', 'success');
        }

        return { success: true };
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
        // This handles newlines, quotes, and special characters safely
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
            availableScripts: Object.values(this.config.availableScripts).filter(Boolean) as string[],
            relevantFiles: [], // Will be populated by caller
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
}

/**
 * Create a sandbox runner
 */
export function createSandbox(options: SandboxOptions, onLog: LogCallback): SandboxRunner {
    return new SandboxRunner(options, onLog);
}
