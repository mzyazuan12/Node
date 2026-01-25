// ============================================
// Enhanced Repo Introspection
// Intelligent project detection for any project type
// ============================================

import * as fs from 'fs/promises';
import * as path from 'path';

/**
 * Supported project types
 */
export type ProjectType = 
    | 'nextjs'
    | 'react'
    | 'vue'
    | 'nuxt'
    | 'astro'
    | 'svelte'
    | 'angular'
    | 'express'
    | 'node'
    | 'static-html'
    | 'python'
    | 'unknown';

/**
 * Build tool types
 */
export type BuildTool = 
    | 'vite'
    | 'webpack'
    | 'turbopack'
    | 'esbuild'
    | 'rollup'
    | 'parcel'
    | 'none'
    | 'unknown';

/**
 * Enhanced project configuration
 */
export interface ProjectConfig {
    // Package manager detection
    packageManager: 'npm' | 'yarn' | 'pnpm' | 'bun' | 'none';
    installCommand: string;
    
    // Project type detection
    projectType: ProjectType;
    buildTool: BuildTool;
    
    // Framework specifics
    hasNextJs: boolean;
    hasTailwind: boolean;
    hasTypeScript: boolean;
    nextRouterType: 'app' | 'pages' | 'none';
    
    // Detected commands (intelligent override)
    detectedInstallCommand: string;
    detectedBuildCommand: string;
    detectedDevCommand: string;
    detectedTestCommand: string;
    detectedLintCommand: string;
    
    // Available scripts from package.json
    availableScripts: {
        lint?: string;
        typecheck?: string;
        test?: string;
        build?: string;
        dev?: string;
        start?: string;
    };
    
    // Directory structure
    srcDir: string;
    hasPackageJson: boolean;
    
    // Framework versions (for pattern selection)
    frameworkVersion?: string;
    
    // Files detected
    entryFiles: string[];
    configFiles: string[];
}

/**
 * Detect package manager from lock files
 */
async function detectPackageManager(workspaceDir: string): Promise<'npm' | 'yarn' | 'pnpm' | 'bun' | 'none'> {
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

    // Check if package.json exists but no lock file
    try {
        await fs.access(path.join(workspaceDir, 'package.json'));
        return 'npm'; // Default to npm if package.json exists
    } catch {
        return 'none'; // No package manager (static site)
    }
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
 * Get all dependencies from package.json
 */
function getAllDependencies(packageJson: Record<string, unknown> | null): Record<string, string> {
    if (!packageJson) return {};
    
    return {
        ...(packageJson.dependencies as Record<string, string> || {}),
        ...(packageJson.devDependencies as Record<string, string> || {}),
    };
}

/**
 * Detect project type from dependencies and file structure
 */
async function detectProjectType(
    workspaceDir: string,
    packageJson: Record<string, unknown> | null
): Promise<ProjectType> {
    const deps = getAllDependencies(packageJson);
    
    // Check for frameworks in order of specificity
    if ('next' in deps) return 'nextjs';
    if ('nuxt' in deps || 'nuxt3' in deps) return 'nuxt';
    if ('astro' in deps) return 'astro';
    if ('@angular/core' in deps) return 'angular';
    if ('svelte' in deps || '@sveltejs/kit' in deps) return 'svelte';
    if ('vue' in deps) return 'vue';
    if ('react' in deps || 'react-dom' in deps) return 'react';
    if ('express' in deps || 'fastify' in deps || 'koa' in deps || 'hapi' in deps) return 'express';
    
    // Check for Node.js project (has package.json but no frontend framework)
    if (packageJson) return 'node';
    
    // Check for Python project
    const pythonFiles = ['requirements.txt', 'setup.py', 'pyproject.toml', 'Pipfile'];
    for (const file of pythonFiles) {
        try {
            await fs.access(path.join(workspaceDir, file));
            return 'python';
        } catch {
            // Not found
        }
    }
    
    // Check for static HTML
    const htmlFiles = ['index.html', 'index.htm'];
    for (const file of htmlFiles) {
        try {
            await fs.access(path.join(workspaceDir, file));
            return 'static-html';
        } catch {
            // Not found
        }
    }
    
    // Check in public or src directories
    const staticDirs = ['public', 'src', 'www', 'html'];
    for (const dir of staticDirs) {
        for (const file of htmlFiles) {
            try {
                await fs.access(path.join(workspaceDir, dir, file));
                return 'static-html';
            } catch {
                // Not found
            }
        }
    }
    
    return 'unknown';
}

/**
 * Detect build tool from config files and dependencies
 */
async function detectBuildTool(
    workspaceDir: string,
    packageJson: Record<string, unknown> | null
): Promise<BuildTool> {
    const deps = getAllDependencies(packageJson);
    
    // Check config files first (more reliable)
    const configChecks = [
        { files: ['vite.config.ts', 'vite.config.js', 'vite.config.mjs'], tool: 'vite' as const },
        { files: ['webpack.config.js', 'webpack.config.ts'], tool: 'webpack' as const },
        { files: ['esbuild.config.js', 'esbuild.config.mjs'], tool: 'esbuild' as const },
        { files: ['rollup.config.js', 'rollup.config.mjs'], tool: 'rollup' as const },
        { files: ['.parcelrc', 'parcel.config.js'], tool: 'parcel' as const },
    ];
    
    for (const { files, tool } of configChecks) {
        for (const file of files) {
            try {
                await fs.access(path.join(workspaceDir, file));
                return tool;
            } catch {
                // Not found
            }
        }
    }
    
    // Check Next.js for Turbopack (next.config with turbo)
    if ('next' in deps) {
        try {
            const nextConfig = await fs.readFile(
                path.join(workspaceDir, 'next.config.js'),
                'utf-8'
            ).catch(() => fs.readFile(
                path.join(workspaceDir, 'next.config.mjs'),
                'utf-8'
            ).catch(() => fs.readFile(
                path.join(workspaceDir, 'next.config.ts'),
                'utf-8'
            ).catch(() => '')));
            
            if (nextConfig.includes('turbo')) {
                return 'turbopack';
            }
        } catch {
            // Config not found
        }
    }
    
    // Check dependencies
    if ('vite' in deps) return 'vite';
    if ('webpack' in deps) return 'webpack';
    if ('esbuild' in deps) return 'esbuild';
    if ('rollup' in deps) return 'rollup';
    if ('parcel' in deps) return 'parcel';
    
    // No build tool detected (static site or simple Node)
    if (!packageJson) return 'none';
    
    return 'unknown';
}

/**
 * Detect if project uses TypeScript
 */
async function detectTypeScript(
    workspaceDir: string,
    packageJson: Record<string, unknown> | null
): Promise<boolean> {
    const deps = getAllDependencies(packageJson);
    
    // Check dependencies
    if ('typescript' in deps) return true;
    
    // Check for tsconfig
    const tsConfigs = ['tsconfig.json', 'tsconfig.base.json'];
    for (const file of tsConfigs) {
        try {
            await fs.access(path.join(workspaceDir, file));
            return true;
        } catch {
            // Not found
        }
    }
    
    return false;
}

/**
 * Detect available npm scripts with more thorough checking
 */
function detectScripts(packageJson: Record<string, unknown> | null): ProjectConfig['availableScripts'] {
    const scripts: ProjectConfig['availableScripts'] = {};

    if (!packageJson || !packageJson.scripts) {
        return scripts;
    }

    const pkgScripts = packageJson.scripts as Record<string, string>;

    // Lint detection (check multiple variations)
    const lintScripts = ['lint', 'lint:fix', 'eslint', 'lint:check'];
    for (const script of lintScripts) {
        if (pkgScripts[script]) {
            scripts.lint = script;
            break;
        }
    }

    // Typecheck detection
    const typecheckScripts = ['typecheck', 'type-check', 'tsc', 'types', 'check-types'];
    for (const script of typecheckScripts) {
        if (pkgScripts[script]) {
            scripts.typecheck = script;
            break;
        }
    }

    // Test detection
    const testScripts = ['test', 'test:unit', 'test:e2e', 'jest', 'vitest'];
    for (const script of testScripts) {
        if (pkgScripts[script]) {
            scripts.test = script;
            break;
        }
    }

    // Build detection
    const buildScripts = ['build', 'build:prod', 'compile', 'bundle'];
    for (const script of buildScripts) {
        if (pkgScripts[script]) {
            scripts.build = script;
            break;
        }
    }

    // Dev detection
    const devScripts = ['dev', 'start', 'serve', 'develop'];
    for (const script of devScripts) {
        if (pkgScripts[script]) {
            scripts.dev = script;
            break;
        }
    }

    // Start detection
    if (pkgScripts.start) scripts.start = 'start';

    return scripts;
}

/**
 * Check if project uses Tailwind CSS
 */
function hasTailwind(packageJson: Record<string, unknown> | null): boolean {
    const deps = getAllDependencies(packageJson);
    return 'tailwindcss' in deps;
}

/**
 * Detect source directory
 */
async function detectSrcDir(workspaceDir: string): Promise<string> {
    const candidates = ['src', 'app', 'pages', 'lib', 'source', 'www', 'public'];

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
        'app/layout.tsx', 'app/layout.js', 'app/page.tsx', 'app/page.js',
        'src/app/layout.tsx', 'src/app/layout.js', 'src/app/page.tsx', 'src/app/page.js',
    ];

    for (const indicator of appRouterIndicators) {
        try {
            await fs.access(path.join(workspaceDir, indicator));
            return 'app';
        } catch {
            // File doesn't exist
        }
    }

    // Check for Pages Router
    const pagesRouterIndicators = [
        'pages/_app.tsx', 'pages/_app.js', 'pages/index.tsx', 'pages/index.js',
        'src/pages/_app.tsx', 'src/pages/_app.js',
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
        case 'npm': return 'npm install';
        default: return '';
    }
}

/**
 * Get run command prefix for package manager
 */
function getRunPrefix(pm: ProjectConfig['packageManager']): string {
    switch (pm) {
        case 'bun': return 'bun run';
        case 'pnpm': return 'pnpm run';
        case 'yarn': return 'yarn';
        case 'npm': return 'npm run';
        default: return '';
    }
}

/**
 * Detect framework version
 */
function detectFrameworkVersion(
    packageJson: Record<string, unknown> | null,
    projectType: ProjectType
): string | undefined {
    const deps = getAllDependencies(packageJson);
    
    switch (projectType) {
        case 'nextjs':
            return deps['next'];
        case 'react':
            return deps['react'];
        case 'vue':
            return deps['vue'];
        case 'angular':
            return deps['@angular/core'];
        case 'svelte':
            return deps['svelte'];
        case 'astro':
            return deps['astro'];
        default:
            return undefined;
    }
}

/**
 * Detect entry files
 */
async function detectEntryFiles(workspaceDir: string, projectType: ProjectType): Promise<string[]> {
    const entries: string[] = [];
    
    const candidates: Record<ProjectType, string[]> = {
        'nextjs': ['app/page.tsx', 'app/page.js', 'pages/index.tsx', 'pages/index.js'],
        'react': ['src/index.tsx', 'src/index.js', 'src/App.tsx', 'src/App.js', 'index.tsx', 'index.js'],
        'vue': ['src/main.ts', 'src/main.js', 'src/App.vue'],
        'nuxt': ['app.vue', 'pages/index.vue'],
        'astro': ['src/pages/index.astro'],
        'svelte': ['src/routes/+page.svelte', 'src/App.svelte'],
        'angular': ['src/main.ts', 'src/app/app.component.ts'],
        'express': ['src/index.ts', 'src/index.js', 'index.ts', 'index.js', 'server.ts', 'server.js', 'app.ts', 'app.js'],
        'node': ['src/index.ts', 'src/index.js', 'index.ts', 'index.js', 'main.ts', 'main.js'],
        'static-html': ['index.html', 'public/index.html', 'src/index.html'],
        'python': ['main.py', 'app.py', 'src/main.py', 'src/app.py'],
        'unknown': [],
    };
    
    const toCheck = candidates[projectType] || [];
    
    for (const file of toCheck) {
        try {
            await fs.access(path.join(workspaceDir, file));
            entries.push(file);
        } catch {
            // Not found
        }
    }
    
    return entries;
}

/**
 * Detect config files
 */
async function detectConfigFiles(workspaceDir: string): Promise<string[]> {
    const configs: string[] = [];
    
    const candidates = [
        'package.json', 'tsconfig.json', 'next.config.js', 'next.config.mjs', 'next.config.ts',
        'vite.config.ts', 'vite.config.js', 'webpack.config.js',
        'tailwind.config.js', 'tailwind.config.ts', 'postcss.config.js', 'postcss.config.mjs',
        '.eslintrc.js', '.eslintrc.json', 'eslint.config.js', 'eslint.config.mjs',
        '.prettierrc', '.prettierrc.js', 'prettier.config.js',
        'jest.config.js', 'vitest.config.ts', 'vitest.config.js',
        '.env', '.env.local', '.env.example',
        'requirements.txt', 'pyproject.toml', 'setup.py',
    ];
    
    for (const file of candidates) {
        try {
            await fs.access(path.join(workspaceDir, file));
            configs.push(file);
        } catch {
            // Not found
        }
    }
    
    return configs;
}

/**
 * Intelligently determine the best command for an action
 */
function determineSmartCommand(
    action: 'install' | 'build' | 'dev' | 'test' | 'lint',
    pm: ProjectConfig['packageManager'],
    projectType: ProjectType,
    availableScripts: ProjectConfig['availableScripts']
): string {
    const runPrefix = getRunPrefix(pm);
    
    switch (action) {
        case 'install':
            return getInstallCommand(pm);
            
        case 'build':
            if (availableScripts.build) {
                return `${runPrefix} ${availableScripts.build}`;
            }
            // Default build commands by project type
            if (projectType === 'nextjs') return `${runPrefix} build`;
            if (projectType === 'react') return `${runPrefix} build`;
            if (projectType === 'vue') return `${runPrefix} build`;
            if (projectType === 'static-html') return ''; // No build needed
            if (projectType === 'python') return ''; // No build needed
            return '';
            
        case 'dev':
            if (availableScripts.dev) {
                return `${runPrefix} ${availableScripts.dev}`;
            }
            if (projectType === 'nextjs') return `${runPrefix} dev`;
            if (projectType === 'static-html') return ''; // Just serve files
            return '';
            
        case 'test':
            if (availableScripts.test) {
                return `${runPrefix} ${availableScripts.test}`;
            }
            if (projectType === 'python') return 'python -m pytest';
            return '';
            
        case 'lint':
            if (availableScripts.lint) {
                return `${runPrefix} ${availableScripts.lint}`;
            }
            if (projectType === 'python') return 'python -m flake8';
            return '';
    }
}

/**
 * Introspect a project directory - Enhanced version
 */
export async function introspectProject(workspaceDir: string): Promise<ProjectConfig> {
    const packageJson = await readPackageJson(workspaceDir);
    const hasPackageJson = packageJson !== null;
    
    const packageManager = await detectPackageManager(workspaceDir);
    const projectType = await detectProjectType(workspaceDir, packageJson);
    const buildTool = await detectBuildTool(workspaceDir, packageJson);
    const hasTypeScript = await detectTypeScript(workspaceDir, packageJson);
    const srcDir = await detectSrcDir(workspaceDir);
    const isNextJs = projectType === 'nextjs';
    const nextRouterType = isNextJs ? await detectNextRouterType(workspaceDir) : 'none';
    const availableScripts = detectScripts(packageJson);
    const frameworkVersion = detectFrameworkVersion(packageJson, projectType);
    const entryFiles = await detectEntryFiles(workspaceDir, projectType);
    const configFiles = await detectConfigFiles(workspaceDir);

    return {
        // Package manager
        packageManager,
        installCommand: getInstallCommand(packageManager),
        
        // Project type
        projectType,
        buildTool,
        
        // Framework specifics
        hasNextJs: isNextJs,
        hasTailwind: hasTailwind(packageJson),
        hasTypeScript,
        nextRouterType,
        
        // Smart commands (these override user settings when appropriate)
        detectedInstallCommand: determineSmartCommand('install', packageManager, projectType, availableScripts),
        detectedBuildCommand: determineSmartCommand('build', packageManager, projectType, availableScripts),
        detectedDevCommand: determineSmartCommand('dev', packageManager, projectType, availableScripts),
        detectedTestCommand: determineSmartCommand('test', packageManager, projectType, availableScripts),
        detectedLintCommand: determineSmartCommand('lint', packageManager, projectType, availableScripts),
        
        // Scripts
        availableScripts,
        
        // Structure
        srcDir,
        hasPackageJson,
        
        // Version info
        frameworkVersion,
        
        // Files
        entryFiles,
        configFiles,
    };
}

/**
 * Get a simple directory tree representation
 */
export async function getRepoTree(
    workspaceDir: string,
    maxDepth = 3,
    excludeDirs = ['node_modules', '.git', '.next', 'dist', 'build', '.turbo', '__pycache__', '.venv', 'venv']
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
                if (entry.name.startsWith('.') && entry.name !== '.env.example') continue;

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

/**
 * Get a summary string of the project for logging
 */
export function getProjectSummary(config: ProjectConfig): string {
    const parts: string[] = [];
    
    parts.push(`Type: ${config.projectType}`);
    
    if (config.packageManager !== 'none') {
        parts.push(`PM: ${config.packageManager}`);
    }
    
    if (config.buildTool !== 'none' && config.buildTool !== 'unknown') {
        parts.push(`Build: ${config.buildTool}`);
    }
    
    if (config.hasTypeScript) {
        parts.push('TypeScript');
    }
    
    if (config.hasNextJs) {
        parts.push(`Next.js (${config.nextRouterType} router)`);
    }
    
    if (config.hasTailwind) {
        parts.push('Tailwind');
    }
    
    return parts.join(' | ');
}
