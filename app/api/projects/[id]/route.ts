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

// GET /api/projects/[id] - Get a single project
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized' },
                { status: 401 }
            );
        }

        const adminClient = createAdminClient();
        const { data: project, error } = await adminClient
            .from('projects')
            .select('*')
            .eq('id', id)
            .eq('user_id', user.id)
            .single();

        if (error || !project) {
            return NextResponse.json(
                { success: false, error: 'Project not found' },
                { status: 404 }
            );
        }

        const response: ApiResponse<Project> = {
            success: true,
            data: transformProject(project),
        };

        return NextResponse.json(response);
    } catch (error) {
        console.error('[Projects API] Error:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to fetch project' },
            { status: 500 }
        );
    }
}

// PUT /api/projects/[id] - Update a project
export async function PUT(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized' },
                { status: 401 }
            );
        }

        const body = await request.json();
        const adminClient = createAdminClient();

        // First verify ownership
        const { data: existingProject } = await adminClient
            .from('projects')
            .select('id')
            .eq('id', id)
            .eq('user_id', user.id)
            .single();

        if (!existingProject) {
            return NextResponse.json(
                { success: false, error: 'Project not found' },
                { status: 404 }
            );
        }

        // Build update object
        const updateData: Record<string, unknown> = {};
        if (body.name !== undefined) updateData.name = body.name;
        if (body.installCommand !== undefined) updateData.install_command = body.installCommand;
        if (body.buildCommand !== undefined) updateData.build_command = body.buildCommand;
        if (body.testCommand !== undefined) updateData.test_command = body.testCommand;
        if (body.vercelDeployHook !== undefined) updateData.vercel_deploy_hook = body.vercelDeployHook;
        if (body.status !== undefined) updateData.status = body.status;

        // Parse GitHub URL if provided
        if (body.githubRepoUrl !== undefined) {
            updateData.github_repo_url = body.githubRepoUrl;
            if (body.githubRepoUrl) {
                const match = body.githubRepoUrl.match(/github\.com\/([^\/]+)\/([^\/]+)/);
                if (match) {
                    updateData.github_repo_owner = match[1];
                    updateData.github_repo_name = match[2].replace(/\.git$/, '');
                }
            } else {
                updateData.github_repo_owner = null;
                updateData.github_repo_name = null;
            }
        }

        const { data: project, error } = await adminClient
            .from('projects')
            .update(updateData)
            .eq('id', id)
            .select()
            .single();

        if (error) {
            console.error('[Projects API] Update error:', error);
            return NextResponse.json(
                { success: false, error: 'Failed to update project' },
                { status: 500 }
            );
        }

        const response: ApiResponse<Project> = {
            success: true,
            data: transformProject(project),
        };

        return NextResponse.json(response);
    } catch (error) {
        console.error('[Projects API] Error:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to update project' },
            { status: 500 }
        );
    }
}

// DELETE /api/projects/[id] - Delete a project
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized' },
                { status: 401 }
            );
        }

        const adminClient = createAdminClient();

        // First verify ownership
        const { data: existingProject } = await adminClient
            .from('projects')
            .select('id')
            .eq('id', id)
            .eq('user_id', user.id)
            .single();

        if (!existingProject) {
            return NextResponse.json(
                { success: false, error: 'Project not found' },
                { status: 404 }
            );
        }

        // Delete the project (cascade will handle related records)
        const { error } = await adminClient
            .from('projects')
            .delete()
            .eq('id', id);

        if (error) {
            console.error('[Projects API] Delete error:', error);
            return NextResponse.json(
                { success: false, error: 'Failed to delete project' },
                { status: 500 }
            );
        }

        const response: ApiResponse<void> = {
            success: true,
        };

        return NextResponse.json(response);
    } catch (error) {
        console.error('[Projects API] Error:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to delete project' },
            { status: 500 }
        );
    }
}
