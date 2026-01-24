import { NextRequest, NextResponse } from 'next/server';
import { mockProjects } from '@/lib/mock-data';
import { CreateProjectInput, Project, ApiResponse } from '@/lib/types';

// GET /api/projects - List all projects
export async function GET(request: NextRequest) {
    try {
        // TODO: Phase 3 - Replace with Supabase query
        // const { data, error } = await supabase
        //   .from('projects')
        //   .select('*')
        //   .eq('user_id', userId);

        const response: ApiResponse<Project[]> = {
            success: true,
            data: mockProjects,
        };

        return NextResponse.json(response);
    } catch (error) {
        return NextResponse.json(
            { success: false, error: 'Failed to fetch projects' },
            { status: 500 }
        );
    }
}

// POST /api/projects - Create a new project
export async function POST(request: NextRequest) {
    try {
        const body: CreateProjectInput = await request.json();

        // Validate required fields
        if (!body.name) {
            return NextResponse.json(
                { success: false, error: 'Project name is required' },
                { status: 400 }
            );
        }

        // TODO: Phase 3 - Replace with Supabase insert
        // const { data, error } = await supabase
        //   .from('projects')
        //   .insert({
        //     user_id: userId,
        //     name: body.name,
        //     github_repo_url: body.githubRepoUrl,
        //     install_command: body.installCommand || 'npm install',
        //     build_command: body.buildCommand || 'npm run build',
        //     test_command: body.testCommand || 'npm test',
        //   })
        //   .select()
        //   .single();

        // Create mock project
        const newProject: Project = {
            id: `proj-${Date.now()}`,
            userId: 'user-1', // TODO: Get from auth
            name: body.name,
            githubRepoUrl: body.githubRepoUrl,
            installCommand: body.installCommand || 'npm install',
            buildCommand: body.buildCommand || 'npm run build',
            testCommand: body.testCommand || 'npm test',
            status: 'active',
            createdAt: new Date().toISOString(),
        };

        const response: ApiResponse<Project> = {
            success: true,
            data: newProject,
        };

        return NextResponse.json(response, { status: 201 });
    } catch (error) {
        return NextResponse.json(
            { success: false, error: 'Failed to create project' },
            { status: 500 }
        );
    }
}
