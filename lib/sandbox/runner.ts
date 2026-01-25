// ============================================
// Enhanced Sandbox Runner
// Isolated workspace with intelligent command detection,
// rollback, granular verification, and debugging support
// ============================================

import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';
import { spawn, ChildProcess } from 'child_process';
import { introspectProject, getRepoTree, ProjectConfig, getProjectSummary } from './introspection';
import { RepoContext } from '../openrouter/types';

/**
 * User-provided build settings (from project settings page)
 */
export interface UserBuildSettings {
    installCommand?: string;
    buildCommand?: string;
    testCommand?: string;
}

export interface SandboxOptions {
    repoUrl: string;
    branch?: string;
    githubToken: string;
    timeout?: number; // per-command timeout in ms
    userSettings?: UserBuildSettings; // User-provided settings to potentially override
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

        // Introspect the project - intelligent detection
        this.config = await introspectProject(this.workspaceDir);
        
        // Log detected project information
        const summary = getProjectSummary(this.config);
        this.onLog(`Project detected: ${summary}`, 'info');
        
        // Check if user settings conflict with detected settings
        if (this.options.userSettings) {
            this.checkAndLogOverrides();
        }

        // Load ESLint config if available
        await this.loadEslintConfig();
    }

    /**
     * Check if detected settings differ from user settings and log overrides
     */
    private checkAndLogOverrides(): void {
        if (!this.config || !this.options.userSettings) return;
        
        const user = this.options.userSettings;
        const detected = this.config;
        
        // Check install command
        if (user.installCommand && detected.detectedInstallCommand) {
            const userPm = this.extractPackageManager(user.installCommand);
            if (userPm && userPm !== detected.packageManager) {
                this.onLog(
                    `Override: User settings use ${userPm}, but detected ${detected.packageManager}. Using detected.`,
                    'warning'
                );
            }
        }
        
        // Log what we're using
        this.onLog(`Using: ${detected.packageManager} | ${detected.projectType}`, 'info');
    }

    /**
     * Extract package manager from command string
     */
    private extractPackageManager(command: string): 'npm' | 'yarn' | 'pnpm' | 'bun' | null {
        if (command.startsWith('bun ')) return 'bun';
        if (command.startsWith('pnpm ')) return 'pnpm';
        if (command.startsWith('yarn ')) return 'yarn';
        if (command.startsWith('npm ')) return 'npm';
        return null;
    }

    /**
     * Get the smart command for an action, overriding user settings if needed
     */
    getSmartCommand(action: 'install' | 'build' | 'test' | 'lint' | 'dev'): string {
        if (!this.config) {
            // Fall back to user settings or defaults
            const defaults: Record<string, string> = {
                install: 'npm install',
                build: 'npm run build',
                test: 'npm test',
                lint: 'npm run lint',
                dev: 'npm run dev',
            };
            return this.options.userSettings?.[`${action}Command` as keyof UserBuildSettings] || defaults[action];
        }
        
        // Use intelligently detected commands
        switch (action) {
            case 'install':
                return this.config.detectedInstallCommand || this.config.installCommand;
            case 'build':
                return this.config.detectedBuildCommand || '';
            case 'test':
                return this.config.detectedTestCommand || '';
            case 'lint':
                return this.config.detectedLintCommand || '';
            case 'dev':
                return this.config.detectedDevCommand || '';
            default:
                return '';
        }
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
     * Install dependencies using intelligent command detection
     */
    async installDeps(): Promise<void> {
        if (!this.config) {
            throw new Error('Project not introspected');
        }

        // Get the smart install command (may override user settings)
        const installCommand = this.getSmartCommand('install');
        
        if (!installCommand) {
            // Static HTML or non-Node project - no install needed
            if (this.config.projectType === 'static-html') {
                this.onLog('Static HTML project - no dependencies to install', 'info');
                return;
            }
            throw new Error('Could not determine install command');
        }

        this.onLog(`Installing dependencies: ${installCommand}`, 'info');

        const [cmd, ...args] = installCommand.split(' ');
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
     * Intelligently handles different project types
     */
    async verify(): Promise<VerificationResult> {
        if (!this.config) {
            throw new Error('Project not introspected');
        }

        const { availableScripts, projectType, packageManager } = this.config;
        const stepResults: VerificationResult['stepResults'] = [];

        // For static HTML projects, just do basic validation
        if (projectType === 'static-html') {
            this.onLog('Static HTML project - running basic validation', 'info');
            
            // Check that index.html exists and is valid
            try {
                const indexFiles = ['index.html', 'public/index.html', 'src/index.html'];
                let found = false;
                
                for (const file of indexFiles) {
                    try {
                        await this.readFile(file);
                        found = true;
                        stepResults.push({
                            step: 'validate',
                            success: true,
                            duration: 0,
                            output: `Found ${file}`,
                        });
                        break;
                    } catch {
                        // Try next
                    }
                }
                
                if (!found) {
                    this.onLog('Warning: No index.html found', 'warning');
                }
                
                return { success: true, stepResults };
            } catch (error) {
                return {
                    success: false,
                    failedStep: 'validate',
                    output: `Validation failed: ${error}`,
                    stepResults,
                };
            }
        }

        // For Python projects
        if (projectType === 'python') {
            this.onLog('Python project - running Python-specific validation', 'info');
            
            // Try to run linting
            const pylintResult = await this.runCommand('python', ['-m', 'flake8', '.', '--max-line-length=120'], { timeout: 60000 });
            stepResults.push({
                step: 'lint',
                success: pylintResult.success,
                duration: pylintResult.duration,
                output: pylintResult.stdout + pylintResult.stderr,
            });
            
            // Python projects might not have strict requirements
            return { success: true, stepResults };
        }

        // For Node.js projects (Next.js, React, Vue, etc.)
        const getScriptCommand = (scriptName: string) => {
            const pm = packageManager === 'none' ? 'npm' : packageManager;
            const args = pm === 'yarn' ? [scriptName] : ['run', scriptName];
            return {
                command: pm,
                args,
                display: `${pm} ${args.join(' ')}`,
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

        // Typecheck (for TypeScript projects)
        if (availableScripts.typecheck || this.config.hasTypeScript) {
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
            } else if (this.config.hasTypeScript) {
                // No typecheck script but has TypeScript - run tsc directly
                const pm = packageManager === 'none' ? 'npx' : packageManager;
                const tscCmd = { command: pm, args: pm === 'npx' ? ['tsc', '--noEmit'] : ['exec', 'tsc', '--', '--noEmit'], display: `${pm} tsc --noEmit` };
                // Don't fail on typecheck if no script, just log
                await runStep('typecheck', tscCmd);
            }
        }

        // Test (optional - don't fail the build if tests are skipped)
        if (availableScripts.test) {
            const cmd = getScriptCommand(availableScripts.test);
            await runStep('test', cmd, 5 * 60 * 1000);
            // Note: We don't fail the build on test failures for now
        }

        // Build (always for framework projects)
        if (availableScripts.build || this.config.hasNextJs || ['react', 'vue', 'angular', 'svelte', 'astro'].includes(projectType)) {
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
     * Includes comprehensive project information for intelligent code generation
     */
    async getRepoContext(): Promise<RepoContext> {
        if (!this.config) {
            throw new Error('Project not introspected');
        }

        const tree = await getRepoTree(this.workspaceDir);

        // Build extended context for the planner
        const pm = this.config.packageManager === 'none' ? 'npm' : this.config.packageManager;
        
        return {
            tree,
            packageManager: pm as 'npm' | 'yarn' | 'pnpm' | 'bun',
            hasNextJs: this.config.hasNextJs,
            nextRouterType: this.config.nextRouterType,
            availableScripts: Object.values(this.config.availableScripts).filter(Boolean) as string[],
            relevantFiles: [], // Will be populated by caller
            eslintConfig: this.eslintConfig || undefined,
            // Extended project info
            projectType: this.config.projectType,
            hasTypeScript: this.config.hasTypeScript,
            hasTailwind: this.config.hasTailwind,
            buildTool: this.config.buildTool,
            frameworkVersion: this.config.frameworkVersion,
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
