"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  Github,
  Loader2,
  Timer,
  Box,
  FileCode,
  TestTube,
  GitPullRequest,
  Play,
} from "lucide-react";

const buildSteps = [
  { id: 1, name: "Queued", icon: Timer, status: "completed" },
  { id: 2, name: "Sandbox Created", icon: Box, status: "completed" },
  { id: 3, name: "Plan Generated", icon: FileCode, status: "completed" },
  { id: 4, name: "Tests Generated", icon: TestTube, status: "completed" },
  { id: 5, name: "Changes Applied", icon: Play, status: "active" },
  { id: 6, name: "Verification", icon: CheckCircle2, status: "pending" },
  { id: 7, name: "PR Opened", icon: GitPullRequest, status: "pending" },
];

const mockLogs = [
  { time: "00:00", message: "Build job started", type: "info" },
  { time: "00:02", message: "Creating isolated sandbox environment...", type: "info" },
  { time: "00:15", message: "Sandbox created successfully", type: "success" },
  { time: "00:16", message: "Cloning repository: my-saas-app", type: "info" },
  { time: "00:28", message: "Repository cloned", type: "success" },
  { time: "00:29", message: "Installing dependencies...", type: "info" },
  { time: "01:12", message: "Dependencies installed", type: "success" },
  { time: "01:13", message: "Analyzing cluster feedback...", type: "info" },
  { time: "01:45", message: "Generating implementation plan...", type: "info" },
  { time: "02:01", message: "Plan generated: 3 files to modify", type: "success" },
  { time: "02:02", message: "Generating test cases...", type: "info" },
  { time: "02:34", message: "Created 4 test cases", type: "success" },
  { time: "02:35", message: "Applying changes to codebase...", type: "info" },
  { time: "02:36", message: "Modifying: src/hooks/useTheme.ts", type: "info" },
  { time: "02:48", message: "Modifying: src/components/ThemeToggle.tsx", type: "info" },
];

export default function BuildDetailPage() {
  const [logs, setLogs] = useState(mockLogs.slice(0, 5));
  const [isStreaming, setIsStreaming] = useState(true);

  useEffect(() => {
    if (isStreaming && logs.length < mockLogs.length) {
      const timer = setTimeout(() => {
        setLogs(mockLogs.slice(0, logs.length + 1));
      }, 800);
      return () => clearTimeout(timer);
    } else if (logs.length >= mockLogs.length) {
      setIsStreaming(false);
    }
  }, [logs, isStreaming]);

  return (
    <div className="p-6 lg:p-8">
      <div className="mb-6">
        <Link
          href="/app/builds"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Builds
        </Link>

        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold font-mono">build-1</h1>
            <div className="flex items-center gap-3 mt-2 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                Started 10 min ago
              </span>
              <span className="flex items-center gap-1">
                <Github className="w-3.5 h-3.5" />
                my-saas-app
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-4 py-2 rounded-lg bg-blue-500/10 text-blue-400 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              Building
            </div>
            <Button variant="outline">
              <ExternalLink className="w-4 h-4 mr-2" />
              View PR
            </Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                Live Logs
                {isStreaming && (
                  <span className="flex items-center gap-1 text-xs text-green-400 font-normal">
                    <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                    Streaming
                  </span>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="bg-muted/50 rounded-lg p-4 font-mono text-sm h-96 overflow-y-auto">
                {logs.map((log, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="flex items-start gap-3 py-1"
                  >
                    <span className="text-muted-foreground w-12 flex-shrink-0">
                      {log.time}
                    </span>
                    <span
                      className={cn(
                        log.type === "success"
                          ? "text-green-400"
                          : log.type === "error"
                          ? "text-red-400"
                          : "text-foreground"
                      )}
                    >
                      {log.type === "success" && "✓ "}
                      {log.type === "error" && "✗ "}
                      {log.message}
                    </span>
                  </motion.div>
                ))}
                {isStreaming && (
                  <div className="flex items-center gap-2 py-1 text-muted-foreground">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span className="animate-pulse">Processing...</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <div>
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Build Timeline</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {buildSteps.map((step, i) => {
                  const StepIcon = step.icon;
                  const isCompleted = step.status === "completed";
                  const isActive = step.status === "active";
                  const isPending = step.status === "pending";

                  return (
                    <div key={step.id} className="flex items-start gap-3">
                      <div className="relative">
                        <div
                          className={cn(
                            "w-8 h-8 rounded-full flex items-center justify-center",
                            isCompleted && "bg-green-500/20 text-green-400",
                            isActive && "bg-blue-500/20 text-blue-400",
                            isPending && "bg-muted text-muted-foreground"
                          )}
                        >
                          {isActive ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <StepIcon className="w-4 h-4" />
                          )}
                        </div>
                        {i < buildSteps.length - 1 && (
                          <div
                            className={cn(
                              "absolute left-1/2 top-8 w-0.5 h-6 -translate-x-1/2",
                              isCompleted ? "bg-green-500/50" : "bg-muted"
                            )}
                          />
                        )}
                      </div>
                      <div className="pt-1">
                        <p
                          className={cn(
                            "text-sm font-medium",
                            isPending && "text-muted-foreground"
                          )}
                        >
                          {step.name}
                        </p>
                        {isCompleted && (
                          <p className="text-xs text-green-400">Completed</p>
                        )}
                        {isActive && (
                          <p className="text-xs text-blue-400">In progress...</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle className="text-lg">Cluster</CardTitle>
            </CardHeader>
            <CardContent>
              <Link
                href="/app/clusters/1"
                className="block p-4 rounded-lg border hover:border-primary/50 transition-colors"
              >
                <h4 className="font-medium">Dark mode doesn&apos;t persist</h4>
                <p className="text-sm text-muted-foreground mt-1">
                  Severity: 7.2 • 12 posts
                </p>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
