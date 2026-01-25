// ============================================
// Planner Agent
// Stage A: Generate implementation plan from cluster
// ============================================

import { getOpenRouterClient } from './client';
import { PlannerOutput, ClusterContext, RepoContext, OpenRouterMessage } from './types';

// Constraints for safe changes (hackathon reliability)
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

const SYSTEM_PROMPT = `You are a senior software engineer planning code changes to fix issues reported by users.

Your task is to analyze the issue and create a structured implementation plan.

CRITICAL CONSTRAINTS:
1. NEVER touch these paths: ${BLOCKED_PATHS.join(', ')}
2. Only make MINIMAL changes needed to fix the issue
3. Prefer safe, reversible changes
4. Focus on: UI fixes, validation bugs, frontend features, basic API fixes
5. ALWAYS output valid JSON matching the required schema

NEXT.JS APP ROUTER RULES (if applicable):
- App Router uses app/ directory with page.tsx, layout.tsx, etc.
- NEVER plan to use Html, Head, Main from 'next/document' - that's Pages Router only
- For layouts, use direct html/body tags in layout.tsx
- Client components need "use client" directive
- Use Metadata API for SEO, not next/head
- Use next/navigation for routing (useRouter, usePathname)

For the given issue, analyze:
- What files need to be modified
- What tests should be added
- What commands to run for verification
- Any risks or concerns

Be conservative and safe. If unsure, flag it as a risk.`;

/**
 * Generate an implementation plan for a cluster
 */
export async function generatePlan(
    cluster: ClusterContext,
    repo: RepoContext
): Promise<PlannerOutput> {
    const client = getOpenRouterClient();

    const userPrompt = buildPlannerPrompt(cluster, repo);

    const messages: OpenRouterMessage[] = [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
    ];

    const { data, usage } = await client.chatJSON<PlannerOutput>(messages, {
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

    console.log(`[Planner] Generated plan with ${data.files_to_modify.length} files to modify`);

    return data;
}

/**
 * Build the user prompt for the planner
 */
function buildPlannerPrompt(cluster: ClusterContext, repo: RepoContext): string {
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

⚠️ This is the highest-upvoted user suggestion and should be treated as the PRIMARY requirement for this implementation.` : ''}

## Repository Context

**Package Manager:** ${repo.packageManager}
**Framework:** ${repo.hasNextJs ? `Next.js (${repo.nextRouterType === 'app' ? 'App Router' : repo.nextRouterType === 'pages' ? 'Pages Router' : 'Unknown'})` : 'Unknown'}
**Available Scripts:** ${repo.availableScripts.join(', ') || 'none detected'}
${repo.nextRouterType === 'app' ? `
**IMPORTANT - App Router Rules:**
- Use app/ directory structure with page.tsx, layout.tsx
- NO Html, Head, Main from 'next/document' - use direct html/body in layout.tsx
- Use Metadata API for SEO (export const metadata = {...})
- Client components need "use client" directive at top
- Use next/navigation (useRouter, usePathname, useSearchParams)
` : ''}

**Directory Structure:**
\`\`\`
${repo.tree}
\`\`\`

${repo.relevantFiles.length > 0 ? `**Relevant Files:**
${repo.relevantFiles.map(f => `### ${f.path}\n\`\`\`\n${f.content.slice(0, 500)}${f.content.length > 500 ? '\n...(truncated)' : ''}\n\`\`\``).join('\n\n')}` : ''}

## Required Output

Respond with a JSON object matching this exact schema:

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
  "commands_to_run": ["npm run lint", "npm run test"],
  "risk_flags": [
    {
      "flag": "touches-auth",
      "level": "low|medium|high",
      "reason": "Why this is a risk"
    }
  ],
  "estimated_complexity": "simple|moderate|complex"
}
\`\`\``;
}

export { BLOCKED_PATHS };
