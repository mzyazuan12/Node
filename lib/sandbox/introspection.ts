// ============================================
// Repo Introspection
// Detect project configuration for sandbox
// ============================================

import * as fs from 'fs/promises';
import * as path from 'path';

export interface ProjectConfig {
    packageManager: 'npm' | 'yarn' | 'pnpm' | 'bun';
    installCommand: string;
    hasNextJs: boolean;
    hasTailwind: boolean;
    nextRouterType: 'app' | 'pages' | 'none';  // App Router vs Pages Router
    availableScripts: {
        lint?: string;
        typecheck?: string;
        test?: string;
        build?: string;
    };
    srcDir: string;
}

/**
 * Detect package manager from lock files
 */
async function detectPackageManager(workspaceDir: string): Promise<'npm' | 'yarn' | 'pnpm' | 'bun'> {
    const checks = [
        { file: 'bun.lockb', pm: 'bun' as const },
        { file: 'bun.lock', pm: 'bun' as const },
        { file: 'pnpm-lock.yaml', pm: 'pnpm' as const },
        { file: 'yarn.lock', pm: 'yarn' as const },
        { file: 'package-lock.json', pm: 'npm' as const },
    ];

    for (const { file, pm } of checks) {
        try {
            await fs.access(path.join(workspaceDir, file));
            return pm;
        } catch {
            // File doesn't exist, continue checking
        }
    }

    // Default to npm
    return 'npm';
}

/**
 * Read and parse package.json
 */
async function readPackageJson(workspaceDir: string): Promise<Record<string, unknown> | null> {
    try {
        const content = await fs.readFile(
            path.join(workspaceDir, 'package.json'),
            'utf-8'
        );
        return JSON.parse(content);
    } catch {
        return null;
    }
}

/**
 * Detect available npm scripts
 */
function detectScripts(packageJson: Record<string, unknown> | null): ProjectConfig['availableScripts'] {
    const scripts: ProjectConfig['availableScripts'] = {};

    if (!packageJson || !packageJson.scripts) {
        return scripts;
    }

    const pkgScripts = packageJson.scripts as Record<string, string>;

    // Lint detection
    if (pkgScripts.lint) scripts.lint = 'lint';
    else if (pkgScripts['lint:fix']) scripts.lint = 'lint:fix';

    // Typecheck detection
    if (pkgScripts.typecheck) scripts.typecheck = 'typecheck';
    else if (pkgScripts['type-check']) scripts.typecheck = 'type-check';
    else if (pkgScripts.tsc) scripts.typecheck = 'tsc';

    // Test detection
    if (pkgScripts.test) scripts.test = 'test';
    else if (pkgScripts['test:unit']) scripts.test = 'test:unit';

    // Build detection
    if (pkgScripts.build) scripts.build = 'build';

    return scripts;
}

/**
 * Check if project uses Next.js
 */
function hasNextJs(packageJson: Record<string, unknown> | null): boolean {
    if (!packageJson) return false;

    const deps = {
        ...(packageJson.dependencies as Record<string, string> || {}),
        ...(packageJson.devDependencies as Record<string, string> || {}),
    };

    return 'next' in deps;
}

/**
 * Check if project uses Tailwind CSS
 */
function hasTailwind(packageJson: Record<string, unknown> | null): boolean {
    if (!packageJson) return false;

    const deps = {
        ...(packageJson.dependencies as Record<string, string> || {}),
        ...(packageJson.devDependencies as Record<string, string> || {}),
    };

    return 'tailwindcss' in deps;
}

/**
 * Detect source directory
 */
async function detectSrcDir(workspaceDir: string): Promise<string> {
    const candidates = ['src', 'app', 'pages', 'lib'];

    for (const dir of candidates) {
        try {
            const stat = await fs.stat(path.join(workspaceDir, dir));
            if (stat.isDirectory()) {
                return dir;
            }
        } catch {
            // Directory doesn't exist
        }
    }

    return '.';
}

/**
 * Detect Next.js router type (App Router vs Pages Router)
 */
async function detectNextRouterType(workspaceDir: string): Promise<'app' | 'pages' | 'none'> {
    // Check for App Router (app/ directory with layout.tsx or page.tsx)
    const appRouterIndicators = [
        'app/layout.tsx',
        'app/layout.js',
        'app/page.tsx',
        'app/page.js',
        'src/app/layout.tsx',
        'src/app/layout.js',
        'src/app/page.tsx',
        'src/app/page.js',
    ];

    for (const indicator of appRouterIndicators) {
        try {
            await fs.access(path.join(workspaceDir, indicator));
            return 'app';
        } catch {
            // File doesn't exist
        }
    }

    // Check for Pages Router (pages/ directory with _app.tsx or index.tsx)
    const pagesRouterIndicators = [
        'pages/_app.tsx',
        'pages/_app.js',
        'pages/index.tsx',
        'pages/index.js',
        'src/pages/_app.tsx',
        'src/pages/_app.js',
    ];

    for (const indicator of pagesRouterIndicators) {
        try {
            await fs.access(path.join(workspaceDir, indicator));
            return 'pages';
        } catch {
            // File doesn't exist
        }
    }

    return 'none';
}

/**
 * Get install command for package manager
 */
function getInstallCommand(pm: ProjectConfig['packageManager']): string {
    switch (pm) {
        case 'bun': return 'bun install';
        case 'pnpm': return 'pnpm install';
        case 'yarn': return 'yarn install';
        default: return 'npm install';
    }
}

/**
 * Introspect a project directory
 */
export async function introspectProject(workspaceDir: string): Promise<ProjectConfig> {
    const packageManager = await detectPackageManager(workspaceDir);
    const packageJson = await readPackageJson(workspaceDir);
    const srcDir = await detectSrcDir(workspaceDir);
    const isNextJs = hasNextJs(packageJson);
    const nextRouterType = isNextJs ? await detectNextRouterType(workspaceDir) : 'none';

    return {
        packageManager,
        installCommand: getInstallCommand(packageManager),
        hasNextJs: isNextJs,
        hasTailwind: hasTailwind(packageJson),
        nextRouterType,
        availableScripts: detectScripts(packageJson),
        srcDir,
    };
}

/**
 * Get a simple directory tree representation
 */
export async function getRepoTree(
    workspaceDir: string,
    maxDepth = 3,
    excludeDirs = ['node_modules', '.git', '.next', 'dist', 'build', '.turbo']
): Promise<string> {
    const lines: string[] = [];

    async function walk(dir: string, prefix: string, depth: number): Promise<void> {
        if (depth > maxDepth) return;

        try {
            const entries = await fs.readdir(dir, { withFileTypes: true });

            // Sort: directories first, then files
            entries.sort((a, b) => {
                if (a.isDirectory() && !b.isDirectory()) return -1;
                if (!a.isDirectory() && b.isDirectory()) return 1;
                return a.name.localeCompare(b.name);
            });

            for (let i = 0; i < entries.length; i++) {
                const entry = entries[i];
                const isLast = i === entries.length - 1;
                const connector = isLast ? '└── ' : '├── ';
                const nextPrefix = prefix + (isLast ? '    ' : '│   ');

                if (excludeDirs.includes(entry.name)) continue;

                if (entry.isDirectory()) {
                    lines.push(`${prefix}${connector}${entry.name}/`);
                    await walk(path.join(dir, entry.name), nextPrefix, depth + 1);
                } else {
                    lines.push(`${prefix}${connector}${entry.name}`);
                }
            }
        } catch {
            // Cannot read directory
        }
    }

    lines.push(path.basename(workspaceDir) + '/');
    await walk(workspaceDir, '', 1);

    return lines.join('\n');
}
