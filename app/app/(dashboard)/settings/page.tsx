"use client";

import { useState } from "react";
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
} from "lucide-react";

export default function SettingsPage() {
  const [projectName, setProjectName] = useState("my-saas-app");
  const [defaultBranch, setDefaultBranch] = useState("main");
  const [buildCommand, setBuildCommand] = useState("npm run build");
  const [testCommand, setTestCommand] = useState("npm test");
  const [allowWorkflowEdits, setAllowWorkflowEdits] = useState(false);
  const [maxIterations, setMaxIterations] = useState("3");
  const [protectedDirs, setProtectedDirs] = useState(".github, .env, config");
  const [hasChanges, setHasChanges] = useState(false);

  const handleChange = () => {
    setHasChanges(true);
  };

  return (
    <div className="p-6 lg:p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Settings</h1>
          <p className="text-muted-foreground">Configure your project preferences</p>
        </div>
        {hasChanges && (
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setHasChanges(false)}>
              <RotateCcw className="w-4 h-4 mr-2" />
              Discard
            </Button>
            <Button onClick={() => setHasChanges(false)}>
              <Save className="w-4 h-4 mr-2" />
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
                <h4 className="font-medium">Build Commands Override</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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
                <Button variant="destructive">Delete Project</Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
