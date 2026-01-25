import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/server';
import { ApiResponse } from '@/lib/types';

interface ProjectRow {
    id: string;
    user_id: string;
    name: string;
    github_repo_url: string | null;
    github_repo_owner: string | null;
    github_repo_name: string | null;
    install_command: string;
    build_command: string;
    test_command: string;
    vercel_deploy_hook: string | null;
    status: 'active' | 'paused' | 'archived';
    created_at: string;
}

interface Project {
    id: string;
    userId: string;
    name: string;
    githubRepoUrl: string | null;
    githubRepoOwner: string | null;
    githubRepoName: string | null;
    installCommand: string;
    buildCommand: string;
    testCommand: string;
    vercelDeployHook: string | null;
    status: 'active' | 'paused' | 'archived';
    createdAt: string;
}

function transformProject(row: ProjectRow): Project {
    return {
        id: row.id,
        userId: row.user_id,
        name: row.name,
        githubRepoUrl: row.github_repo_url,
        githubRepoOwner: row.github_repo_owner,
        githubRepoName: row.github_repo_name,
        installCommand: row.install_command,
        buildCommand: row.build_command,
        testCommand: row.test_command,
        vercelDeployHook: row.vercel_deploy_hook,
        status: row.status,
        createdAt: row.created_at,
    };
}

// GET /api/projects - List all projects for current user
export async function GET(request: NextRequest) {
    try {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized' },
                { status: 401 }
            );
        }

        // Use admin client to bypass RLS for reading
        const adminClient = createAdminClient();
        const { data: projects, error } = await adminClient
            .from('projects')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false });

        if (error) {
            console.error('[Projects API] Query error:', error);
            return NextResponse.json(
                { success: false, error: 'Failed to fetch projects' },
                { status: 500 }
            );
        }

        const response: ApiResponse<Project[]> = {
            success: true,
            data: (projects || []).map(transformProject),
        };

        return NextResponse.json(response);
    } catch (error) {
        console.error('[Projects API] Error:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to fetch projects' },
            { status: 500 }
        );
    }
}

// POST /api/projects - Create a new project
export async function POST(request: NextRequest) {
    try {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized' },
                { status: 401 }
            );
        }

        const body = await request.json();

        // Validate required fields
        if (!body.name) {
            return NextResponse.json(
                { success: false, error: 'Project name is required' },
                { status: 400 }
            );
        }

        // Parse GitHub URL if provided
        let githubRepoOwner: string | null = null;
        let githubRepoName: string | null = null;

        if (body.githubRepoUrl) {
            const match = body.githubRepoUrl.match(/github\.com\/([^\/]+)\/([^\/]+)/);
            if (match) {
                githubRepoOwner = match[1];
                githubRepoName = match[2].replace(/\.git$/, '');
            }
        }

        // Use admin client to bypass RLS for inserting
        const adminClient = createAdminClient();
        const { data: project, error } = await adminClient
            .from('projects')
            .insert({
                user_id: user.id,
                name: body.name,
                github_repo_url: body.githubRepoUrl || null,
                github_repo_owner: githubRepoOwner,
                github_repo_name: githubRepoName,
                install_command: body.installCommand || 'npm install',
                build_command: body.buildCommand || 'npm run build',
                test_command: body.testCommand || 'npm test',
                status: 'active',
            })
            .select()
            .single();

        if (error) {
            console.error('[Projects API] Insert error:', error);
            return NextResponse.json(
                { success: false, error: 'Failed to create project' },
                { status: 500 }
            );
        }

        const response: ApiResponse<Project> = {
            success: true,
            data: transformProject(project),
        };

        return NextResponse.json(response, { status: 201 });
    } catch (error) {
        console.error('[Projects API] Error:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to create project' },
            { status: 500 }
        );
    }
}
