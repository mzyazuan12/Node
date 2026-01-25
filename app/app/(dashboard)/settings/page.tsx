"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  FolderLock,
  AlertTriangle,
  Save,
  RotateCcw,
  Loader2,
  Plug,
  Rocket,
} from "lucide-react";
import { useProjects } from "@/lib/contexts/project-context";
import Link from "next/link";

export default function SettingsPage() {
  const { selectedProject, selectedProjectId, refreshProjects, projects, loading: projectsLoading } = useProjects();
  
  const [projectName, setProjectName] = useState("");
  const [defaultBranch, setDefaultBranch] = useState("main");
  const [installCommand, setInstallCommand] = useState("npm install");
  const [buildCommand, setBuildCommand] = useState("npm run build");
  const [testCommand, setTestCommand] = useState("npm test");
  const [vercelDeployHook, setVercelDeployHook] = useState("");
  const [allowWorkflowEdits, setAllowWorkflowEdits] = useState(false);
  const [maxIterations, setMaxIterations] = useState("3");
  const [protectedDirs, setProtectedDirs] = useState(".github, .env, config");
  const [hasChanges, setHasChanges] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Load project data when selected project changes
  useEffect(() => {
    if (selectedProject) {
      setProjectName(selectedProject.name);
      setInstallCommand(selectedProject.installCommand || "npm install");
      setBuildCommand(selectedProject.buildCommand || "npm run build");
      setTestCommand(selectedProject.testCommand || "npm test");
      setVercelDeployHook(selectedProject.vercelDeployHook || "");
      setHasChanges(false);
    }
  }, [selectedProject]);

  const handleChange = () => {
    setHasChanges(true);
  };

  const handleSave = async () => {
    if (!selectedProjectId) return;
    
    try {
      setSaving(true);
      const response = await fetch(`/api/projects/${selectedProjectId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: projectName,
          installCommand,
          buildCommand,
          testCommand,
          vercelDeployHook: vercelDeployHook || null,
        }),
      });
      
      const result = await response.json();
      if (result.success) {
        setHasChanges(false);
        await refreshProjects();
      } else {
        alert(`Failed to save: ${result.error}`);
      }
    } catch (error) {
      console.error('Failed to save settings:', error);
      alert('Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = () => {
    if (selectedProject) {
      setProjectName(selectedProject.name);
      setInstallCommand(selectedProject.installCommand || "npm install");
      setBuildCommand(selectedProject.buildCommand || "npm run build");
      setTestCommand(selectedProject.testCommand || "npm test");
      setVercelDeployHook(selectedProject.vercelDeployHook || "");
      setHasChanges(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedProjectId) return;
    
    const confirmed = confirm(`Are you sure you want to delete "${projectName}"? This action cannot be undone.`);
    if (!confirmed) return;
    
    try {
      setDeleting(true);
      const response = await fetch(`/api/projects/${selectedProjectId}`, {
        method: 'DELETE',
      });
      
      const result = await response.json();
      if (result.success) {
        await refreshProjects();
      } else {
        alert(`Failed to delete: ${result.error}`);
      }
    } catch (error) {
      console.error('Failed to delete project:', error);
      alert('Failed to delete project');
    } finally {
      setDeleting(false);
    }
  };

  if (projectsLoading) {
    return (
      <div className="p-6 lg:p-8 flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (projects.length === 0 || !selectedProject) {
    return (
      <div className="p-6 lg:p-8">
        <Card className="border-dashed">
          <CardContent className="py-12 text-center">
            <Plug className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-semibold mb-2">No Project Selected</h3>
            <p className="text-muted-foreground mb-4">
              Create a project first to configure settings.
            </p>
            <Link href="/app/integrations">
              <Button>Set Up Integrations</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Settings</h1>
          <p className="text-muted-foreground">Configure your project preferences for {selectedProject.name}</p>
        </div>
        {hasChanges && (
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={handleDiscard} disabled={saving}>
              <RotateCcw className="w-4 h-4 mr-2" />
              Discard
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-2" />
              )}
              Save Changes
            </Button>
          </div>
        )}
      </div>

      <div className="space-y-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Card>
            <CardHeader>
              <CardTitle>Project Configuration</CardTitle>
              <CardDescription>Basic settings for your project</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="projectName">Project Name</Label>
                  <Input
                    id="projectName"
                    value={projectName}
                    onChange={(e) => {
                      setProjectName(e.target.value);
                      handleChange();
                    }}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="defaultBranch">Default Branch</Label>
                  <Select
                    value={defaultBranch}
                    onValueChange={(value) => {
                      setDefaultBranch(value);
                      handleChange();
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="main">main</SelectItem>
                      <SelectItem value="master">master</SelectItem>
                      <SelectItem value="develop">develop</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Separator />

              <div className="space-y-4">
                <h4 className="font-medium">Build Commands</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="installCommand">Install Command</Label>
                    <Input
                      id="installCommand"
                      value={installCommand}
                      onChange={(e) => {
                        setInstallCommand(e.target.value);
                        handleChange();
                      }}
                      className="font-mono"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="buildCommand">Build Command</Label>
                    <Input
                      id="buildCommand"
                      value={buildCommand}
                      onChange={(e) => {
                        setBuildCommand(e.target.value);
                        handleChange();
                      }}
                      className="font-mono"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="testCommand">Test Command</Label>
                    <Input
                      id="testCommand"
                      value={testCommand}
                      onChange={(e) => {
                        setTestCommand(e.target.value);
                        handleChange();
                      }}
                      className="font-mono"
                    />
                  </div>
                </div>
              </div>

              <Separator />

              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Rocket className="w-5 h-5 text-primary" />
                  <h4 className="font-medium">Deployment</h4>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="vercelDeployHook">Vercel Deploy Hook URL</Label>
                  <p className="text-sm text-muted-foreground">
                    Webhook URL from Vercel to trigger deployments after PR merge
                  </p>
                  <Input
                    id="vercelDeployHook"
                    value={vercelDeployHook}
                    onChange={(e) => {
                      setVercelDeployHook(e.target.value);
                      handleChange();
                    }}
                    placeholder="https://api.vercel.com/v1/integrations/deploy/..."
                    className="font-mono"
                  />
                  <p className="text-xs text-muted-foreground">
                    Find this in Vercel Dashboard → Project → Settings → Git → Deploy Hooks
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-yellow-500" />
                <CardTitle>Safety Controls</CardTitle>
              </div>
              <CardDescription>
                Configure limits and protections for automated changes
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Allow Workflow Edits</Label>
                  <p className="text-sm text-muted-foreground">
                    Permit AI to modify GitHub Actions and CI/CD workflows
                  </p>
                </div>
                <Switch
                  checked={allowWorkflowEdits}
                  onCheckedChange={(checked) => {
                    setAllowWorkflowEdits(checked);
                    handleChange();
                  }}
                />
              </div>

              <Separator />

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="maxIterations">Max Iterations per Build</Label>
                  <p className="text-sm text-muted-foreground">
                    Maximum number of retry attempts for a failed build
                  </p>
                  <Select
                    value={maxIterations}
                    onValueChange={(value) => {
                      setMaxIterations(value);
                      handleChange();
                    }}
                  >
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">1</SelectItem>
                      <SelectItem value="2">2</SelectItem>
                      <SelectItem value="3">3 (default)</SelectItem>
                      <SelectItem value="5">5</SelectItem>
                      <SelectItem value="10">10</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Separator />

              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <FolderLock className="w-5 h-5 text-muted-foreground" />
                  <Label>Protected Directories</Label>
                </div>
                <p className="text-sm text-muted-foreground">
                  Directories that AI cannot modify (comma-separated)
                </p>
                <Input
                  value={protectedDirs}
                  onChange={(e) => {
                    setProtectedDirs(e.target.value);
                    handleChange();
                  }}
                  placeholder=".github, .env, config, secrets"
                  className="font-mono"
                />
                <div className="flex flex-wrap gap-2">
                  {protectedDirs.split(",").map((dir) => (
                    <span
                      key={dir.trim()}
                      className="px-2 py-1 rounded bg-red-500/10 text-red-400 text-sm font-mono"
                    >
                      {dir.trim()}
                    </span>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <Card className="border-destructive/50">
            <CardHeader>
              <CardTitle className="text-destructive">Danger Zone</CardTitle>
              <CardDescription>
                Irreversible actions that affect your project
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-4 rounded-lg border border-destructive/20 bg-destructive/5">
                <div>
                  <h4 className="font-medium">Delete Project</h4>
                  <p className="text-sm text-muted-foreground">
                    Permanently delete this project and all associated data
                  </p>
                </div>
                <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
                  {deleting ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : null}
                  Delete Project
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
