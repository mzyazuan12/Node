"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useBuild, useBuildLogs } from "@/lib/hooks";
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
  XCircle,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";

const buildSteps = [
  { id: 1, name: "Queued", status: "queued", icon: Timer },
  { id: 2, name: "Sandbox Created", status: "sandboxing", icon: Box },
  { id: 3, name: "Plan Generated", status: "planning", icon: FileCode },
  { id: 4, name: "Code Generated", status: "coding", icon: Play },
  { id: 5, name: "Verification", status: "verifying", icon: TestTube },
  { id: 6, name: "Pushing", status: "pushing", icon: Github },
  { id: 7, name: "PR Opened", status: "pr_opened", icon: GitPullRequest },
];

const statusOrder = ['queued', 'sandboxing', 'planning', 'coding', 'verifying', 'pushing', 'pr_opened', 'pr-opened'];

function getStepStatus(stepStatus: string, currentStatus: string): 'completed' | 'active' | 'pending' | 'failed' {
  if (currentStatus === 'failed') {
    const currentIndex = statusOrder.indexOf(stepStatus);
    const failIndex = statusOrder.indexOf(currentStatus);
    if (currentIndex < failIndex) return 'completed';
    return 'failed';
  }

  const stepIndex = statusOrder.indexOf(stepStatus);
  const currentIndex = statusOrder.indexOf(currentStatus);

  if (currentStatus === 'pr_opened' || currentStatus === 'pr-opened') {
    return 'completed';
  }

  if (stepIndex < currentIndex) return 'completed';
  if (stepIndex === currentIndex) return 'active';
  return 'pending';
}

export default function BuildDetailPage() {
  const params = useParams();
  const buildId = params.id as string;
  const logsEndRef = useRef<HTMLDivElement>(null);

  const { data: build, loading: buildLoading, error: buildError, refetch: refetchBuild } = useBuild(buildId);
  const { logs, loading: logsLoading, hasMore } = useBuildLogs(buildId, true);

  // Auto-scroll to bottom when new logs arrive
  useEffect(() => {
    if (logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs]);

  // Auto-refresh build status (less frequently than logs)
  useEffect(() => {
    if (!build) return;

    const inProgressStatuses = ['queued', 'sandboxing', 'planning', 'coding', 'verifying', 'pushing', 'building'];
    if (inProgressStatuses.includes(build.status)) {
      const interval = setInterval(refetchBuild, 5000);
      return () => clearInterval(interval);
    }
  }, [build, refetchBuild]);

  if (buildLoading) {
    return (
      <div className="p-6 lg:p-8 flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (buildError || !build) {
    return (
      <div className="p-6 lg:p-8">
        <Card className="p-8 text-center">
          <p className="text-red-400 mb-4">Failed to load build: {buildError || 'Not found'}</p>
          <Link href="/app/builds">
            <Button>Back to Builds</Button>
          </Link>
        </Card>
      </div>
    );
  }

  const isInProgress = ['queued', 'sandboxing', 'planning', 'coding', 'verifying', 'pushing', 'building'].includes(build.status);
  const isCompleted = build.status === 'pr_opened' || build.status === 'pr-opened';
  const isFailed = build.status === 'failed';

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
            <h1 className="text-2xl font-bold font-mono">{build.id.slice(0, 12)}...</h1>
            <div className="flex items-center gap-3 mt-2 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {build.duration || 'In progress...'}
              </span>
              <span className="flex items-center gap-1">
                <Github className="w-3.5 h-3.5" />
                {build.repo}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className={cn(
              "px-4 py-2 rounded-lg flex items-center gap-2",
              isInProgress && "bg-blue-500/10 text-blue-400",
              isCompleted && "bg-green-500/10 text-green-400",
              isFailed && "bg-red-500/10 text-red-400",
            )}>
              {isInProgress && <Loader2 className="w-4 h-4 animate-spin" />}
              {isCompleted && <CheckCircle2 className="w-4 h-4" />}
              {isFailed && <XCircle className="w-4 h-4" />}
              {isInProgress ? 'Building' : isCompleted ? 'Completed' : 'Failed'}
            </div>
            {build.prUrl && (
              <a href={build.prUrl} target="_blank" rel="noopener noreferrer">
                <Button variant="outline">
                  <ExternalLink className="w-4 h-4 mr-2" />
                  View PR #{build.prNumber}
                </Button>
              </a>
            )}
            {isFailed && (
              <Button variant="outline" onClick={() => refetchBuild()}>
                <RefreshCw className="w-4 h-4 mr-2" />
                Retry
              </Button>
            )}
          </div>
        </div>
      </div>

      {isFailed && build.errorMessage && (
        <Card className="mb-6 border-red-500/30 bg-red-500/5">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="font-medium text-red-400">Build Failed</h3>
                <p className="text-sm text-red-300/80 mt-1">{build.errorMessage}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                Live Logs
                {hasMore && (
                  <span className="flex items-center gap-1 text-xs text-green-400 font-normal">
                    <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                    Streaming
                  </span>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="bg-muted/50 rounded-lg p-4 font-mono text-sm h-96 overflow-y-auto">
                {logs.length === 0 ? (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Waiting for logs...
                  </div>
                ) : (
                  logs.map((log, i) => (
                    <motion.div
                      key={log.id || i}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="flex items-start gap-3 py-1"
                    >
                      <span className="text-muted-foreground w-12 flex-shrink-0">
                        {log.timestamp}
                      </span>
                      <span
                        className={cn(
                          log.level === "success" && "text-green-400",
                          log.level === "error" && "text-red-400",
                          log.level === "warning" && "text-yellow-400",
                          log.level === "info" && "text-foreground"
                        )}
                      >
                        {log.level === "success" && "✓ "}
                        {log.level === "error" && "✗ "}
                        {log.level === "warning" && "⚠ "}
                        {log.message}
                      </span>
                    </motion.div>
                  ))
                )}
                {hasMore && (
                  <div className="flex items-center gap-2 py-1 text-muted-foreground">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span className="animate-pulse">Processing...</span>
                  </div>
                )}
                <div ref={logsEndRef} />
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
                  const stepState = getStepStatus(step.status, build.status);
                  const isStepCompleted = stepState === 'completed';
                  const isStepActive = stepState === 'active';
                  const isStepPending = stepState === 'pending';
                  const isStepFailed = stepState === 'failed';

                  return (
                    <div key={step.id} className="flex items-start gap-3">
                      <div className="relative">
                        <div
                          className={cn(
                            "w-8 h-8 rounded-full flex items-center justify-center",
                            isStepCompleted && "bg-green-500/20 text-green-400",
                            isStepActive && "bg-blue-500/20 text-blue-400",
                            isStepPending && "bg-muted text-muted-foreground",
                            isStepFailed && "bg-red-500/20 text-red-400"
                          )}
                        >
                          {isStepActive ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : isStepFailed ? (
                            <XCircle className="w-4 h-4" />
                          ) : (
                            <StepIcon className="w-4 h-4" />
                          )}
                        </div>
                        {i < buildSteps.length - 1 && (
                          <div
                            className={cn(
                              "absolute left-1/2 top-8 w-0.5 h-6 -translate-x-1/2",
                              isStepCompleted ? "bg-green-500/50" : "bg-muted"
                            )}
                          />
                        )}
                      </div>
                      <div className="pt-1">
                        <p
                          className={cn(
                            "text-sm font-medium",
                            isStepPending && "text-muted-foreground"
                          )}
                        >
                          {step.name}
                        </p>
                        {isStepCompleted && (
                          <p className="text-xs text-green-400">Completed</p>
                        )}
                        {isStepActive && (
                          <p className="text-xs text-blue-400">In progress...</p>
                        )}
                        {isStepFailed && (
                          <p className="text-xs text-red-400">Failed</p>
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
                href={`/app/clusters/${build.clusterId}`}
                className="block p-4 rounded-lg border hover:border-primary/50 transition-colors"
              >
                <h4 className="font-medium">{build.clusterTitle}</h4>
                <p className="text-sm text-muted-foreground mt-1">
                  View cluster details
                </p>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
