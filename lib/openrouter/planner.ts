// ============================================
// Enhanced Planner Agent
// Stage A: Generate intelligent implementation plan
// Adapts to any project type
// ============================================

import { getOpenRouterClient } from './client';
import { PlannerOutput, ClusterContext, RepoContext, OpenRouterMessage } from './types';

// Constraints for safe changes
const BLOCKED_PATHS = [
    '.github/workflows',
    '.env',
    '.env.local',
    '.env.production',
    'auth/',
    'billing/',
    'payment/',
    'secrets/',
];

/**
 * Build dynamic system prompt based on project type
 */
function buildPlannerSystemPrompt(repo: RepoContext): string {
    const basePrompt = `You are an elite software architect planning code changes. You create precise, minimal, and safe implementation plans.

## YOUR MISSION:
Analyze the issue and create a structured implementation plan that will result in error-free code.

## CRITICAL CONSTRAINTS:
1. NEVER touch these paths: ${BLOCKED_PATHS.join(', ')}
2. Make MINIMAL changes - only what's necessary
3. Prefer safe, reversible changes
4. ALWAYS output valid JSON matching the required schema
5. Consider the project's specific framework and patterns

## PLANNING PRINCIPLES:
- Identify the ROOT CAUSE, not just symptoms
- Consider side effects and dependencies
- Plan changes in the correct order
- Flag any risks or uncertainties`;

    // Add project-specific guidance
    let projectGuidance = '';
    
    if (repo.projectType === 'nextjs' || repo.hasNextJs) {
        projectGuidance = `

## Next.js ${repo.nextRouterType === 'app' ? 'App Router' : 'Pages Router'} Rules:
${repo.nextRouterType === 'app' ? `
- App Router uses app/ directory with page.tsx, layout.tsx, etc.
- NEVER plan to use Html, Head, Main from 'next/document' - that's Pages Router only!
- For layouts, use direct <html> and <body> tags in layout.tsx
- Client components need "use client" directive at the FIRST LINE
- Use Metadata API (export const metadata = {...}) for SEO, not next/head
- Use next/navigation for routing (useRouter, usePathname), NOT next/router
- Server Components are default - only add "use client" when using hooks/events
` : `
- Pages Router uses pages/ directory with _app.tsx, _document.tsx
- Use next/head for meta tags
- Use next/router for navigation
`}`;
    } else if (repo.projectType === 'react') {
        projectGuidance = `

## React Project Rules:
- Use functional components with hooks
- Follow React hooks rules
- Consider component composition
- Plan for proper state management`;
    } else if (repo.projectType === 'vue') {
        projectGuidance = `

## Vue Project Rules:
- Use Composition API where existing code uses it
- Follow Vue's reactivity patterns
- Consider component lifecycle`;
    } else if (repo.projectType === 'static-html') {
        projectGuidance = `

## Static HTML Project Rules:
- No build step required
- Direct file modifications
- Ensure proper HTML structure
- Link assets with correct relative paths`;
    } else if (repo.projectType === 'python') {
        projectGuidance = `

## Python Project Rules:
- Follow PEP 8 style
- Consider module structure
- Plan for proper imports`;
    }

    return basePrompt + projectGuidance;
}

/**
 * Generate an implementation plan for a cluster
 * Uses dynamic prompts based on project type
 */
export async function generatePlan(
    cluster: ClusterContext,
    repo: RepoContext
): Promise<PlannerOutput> {
    const client = getOpenRouterClient();

    // Build dynamic system prompt based on project
    const systemPrompt = buildPlannerSystemPrompt(repo);
    const userPrompt = buildPlannerPrompt(cluster, repo);

    const messages: OpenRouterMessage[] = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
    ];

    const { data } = await client.chatJSON<PlannerOutput>(messages, {
        temperature: 0.2,
        maxTokens: 2048,
    });

    // Validate the plan
    if (!client.validateSchema<PlannerOutput>(data, ['summary', 'files_to_modify'])) {
        throw new Error('Invalid plan structure from LLM');
    }

    // Filter out any blocked paths that might have slipped through
    data.files_to_modify = data.files_to_modify.filter(file => {
        const isBlocked = BLOCKED_PATHS.some(blocked =>
            file.path.includes(blocked)
        );
        if (isBlocked) {
            console.warn(`[Planner] Filtered blocked path: ${file.path}`);
        }
        return !isBlocked;
    });

    console.log(`[Planner] Generated plan for ${repo.projectType || 'unknown'} project with ${data.files_to_modify.length} files to modify`);

    return data;
}

/**
 * Build the user prompt for the planner
 */
function buildPlannerPrompt(cluster: ClusterContext, repo: RepoContext): string {
    // Build comprehensive project context
    const projectParts: string[] = [];
    projectParts.push(`**Project Type:** ${repo.projectType || 'unknown'}`);
    projectParts.push(`**Package Manager:** ${repo.packageManager}`);
    
    if (repo.hasNextJs) {
        projectParts.push(`**Framework:** Next.js (${repo.nextRouterType === 'app' ? 'App Router' : repo.nextRouterType === 'pages' ? 'Pages Router' : 'Unknown'})`);
    } else if (repo.projectType && repo.projectType !== 'unknown') {
        projectParts.push(`**Framework:** ${repo.projectType}`);
    }
    
    if (repo.hasTypeScript) projectParts.push('**TypeScript:** Yes');
    if (repo.hasTailwind) projectParts.push('**Tailwind:** Yes');
    if (repo.buildTool && repo.buildTool !== 'unknown') projectParts.push(`**Build Tool:** ${repo.buildTool}`);
    if (repo.availableScripts.length > 0) projectParts.push(`**Scripts:** ${repo.availableScripts.join(', ')}`);

    // Framework-specific warnings
    let frameworkWarning = '';
    if (repo.nextRouterType === 'app') {
        frameworkWarning = `
⚠️ **CRITICAL App Router Rules:**
- NEVER use imports from 'next/document' (Html, Head, Main, NextScript)
- Use direct <html>/<body> tags in app/layout.tsx
- Use Metadata API for SEO: \`export const metadata = {...}\`
- Client components MUST have "use client" as the FIRST LINE
- Use next/navigation, NOT next/router
`;
    }

    return `## Issue to Fix

**Title:** ${cluster.title}
**Type:** ${cluster.type}
**Severity:** ${cluster.severity}/10

**Summary:**
${cluster.summary}

${cluster.reproSteps?.length ? `**Reproduction Steps:**
${cluster.reproSteps.map((s, i) => `${i + 1}. ${s}`).join('\n')}` : ''}

${cluster.acceptanceCriteria?.length ? `**Acceptance Criteria:**
${cluster.acceptanceCriteria.map(c => `- ${c}`).join('\n')}` : ''}

**Evidence:**
- ${cluster.evidence.posts} user reports
- ${cluster.evidence.comments} comments
- ${cluster.evidence.engagement} total engagement
- Source: ${cluster.evidence.subreddit}

${cluster.primaryRequirement ? `**Primary Requirement (Top Voted):**
> "${cluster.primaryRequirement.content}"
> — u/${cluster.primaryRequirement.author} (${cluster.primaryRequirement.upvotes} upvotes)

⚠️ This is the highest-upvoted user suggestion and should be treated as the PRIMARY requirement.` : ''}

## Repository Context

${projectParts.join('\n')}
${frameworkWarning}

**Directory Structure:**
\`\`\`
${repo.tree}
\`\`\`

${repo.relevantFiles.length > 0 ? `**Relevant Files:**
${repo.relevantFiles.map(f => `### ${f.path}\n\`\`\`\n${f.content.slice(0, 500)}${f.content.length > 500 ? '\n...(truncated)' : ''}\n\`\`\``).join('\n\n')}` : ''}

## Required Output

Create a precise implementation plan. Respond with JSON:

\`\`\`json
{
  "summary": "Brief description of the fix approach",
  "files_to_modify": [
    {
      "path": "relative/path/to/file.ts",
      "action": "modify|create|delete",
      "reason": "Why this file needs to change"
    }
  ],
  "tests_to_add": [
    {
      "path": "relative/path/to/test.ts",
      "description": "What the test should verify"
    }
  ],
  "commands_to_run": ["npm run lint", "npm run build"],
  "risk_flags": [
    {
      "flag": "flag-name",
      "level": "low|medium|high",
      "reason": "Why this is a risk"
    }
  ],
  "estimated_complexity": "simple|moderate|complex"
}
\`\`\``;
}

export { BLOCKED_PATHS };
