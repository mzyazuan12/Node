"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import { createClient } from "@/lib/supabase/client";

export interface Project {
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

interface ProjectContextType {
    projects: Project[];
    selectedProject: Project | null;
    selectedProjectId: string | null;
    setSelectedProjectId: (id: string) => void;
    loading: boolean;
    refreshProjects: () => Promise<void>;
}

const ProjectContext = createContext<ProjectContextType | null>(null);

export function ProjectProvider({ children }: { children: ReactNode }) {
    const [projects, setProjects] = useState<Project[]>([]);
    const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    const fetchProjects = useCallback(async () => {
        try {
            setLoading(true);
            const response = await fetch('/api/projects');
            const result = await response.json();

            if (result.success && result.data) {
                setProjects(result.data);

                // Auto-select first project if none selected
                if (!selectedProjectId && result.data.length > 0) {
                    setSelectedProjectId(result.data[0].id);
                }
            }
        } catch (error) {
            console.error('Failed to fetch projects:', error);
        } finally {
            setLoading(false);
        }
    }, [selectedProjectId]);

    useEffect(() => {
        fetchProjects();
    }, [fetchProjects]);

    // Listen for auth state changes to refetch projects
    useEffect(() => {
        const supabase = createClient();
        const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
            fetchProjects();
        });

        return () => {
            subscription.unsubscribe();
        };
    }, [fetchProjects]);

    const selectedProject = projects.find(p => p.id === selectedProjectId) || null;

    return (
        <ProjectContext.Provider value={{
            projects,
            selectedProject,
            selectedProjectId,
            setSelectedProjectId,
            loading,
            refreshProjects: fetchProjects,
        }}>
            {children}
        </ProjectContext.Provider>
    );
}

export function useProjects() {
    const context = useContext(ProjectContext);
    if (!context) {
        throw new Error('useProjects must be used within a ProjectProvider');
    }
    return context;
}
