"use client";

import { useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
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
  Wrench,
  Search,
  PenTool,
  Sparkles,
  Bug,
  Zap,
  Brain,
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

// Detect which tool/action is being used from log message
function detectToolFromMessage(message: string): { tool: string; icon: typeof Wrench } | null {
  const patterns = [
    { pattern: /Diagnosed \d+ errors/i, tool: 'Diagnosing', icon: Bug },
    { pattern: /Root cause:/i, tool: 'Analyzing', icon: Search },
    { pattern: /Attempting fix/i, tool: 'Fixing', icon: Wrench },
    { pattern: /strategy:/i, tool: 'Planning Strategy', icon: Brain },
    { pattern: /Generating.*plan/i, tool: 'AI Planning', icon: Sparkles },
    { pattern: /Generating.*code/i, tool: 'AI Coding', icon: PenTool },
    { pattern: /Modified:/i, tool: 'Writing Files', icon: PenTool },
    { pattern: /Running (lint|typecheck|test|build)/i, tool: 'Verifying', icon: TestTube },
    { pattern: /Progress:/i, tool: 'Analyzing Progress', icon: Zap },
    { pattern: /Rolling back/i, tool: 'Rollback', icon: RefreshCw },
    { pattern: /Cloning/i, tool: 'Git Clone', icon: Github },
    { pattern: /Installing/i, tool: 'Installing', icon: Box },
    { pattern: /Pushing/i, tool: 'Git Push', icon: Github },
    { pattern: /Opening pull request/i, tool: 'Creating PR', icon: GitPullRequest },
  ];

  for (const { pattern, tool, icon } of patterns) {
    if (pattern.test(message)) {
      return { tool, icon };
    }
  }
  return null;
}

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

// Shimmer/glow animation component
function ShimmerText({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("relative inline-flex", className)}>
      <span className="relative z-10">{children}</span>
      <motion.span
        className="absolute inset-0 bg-gradient-to-r from-transparent via-primary/30 to-transparent"
        animate={{
          x: ['-100%', '100%'],
        }}
        transition={{
          duration: 1.5,
          repeat: Infinity,
          ease: "linear",
        }}
        style={{ 
          maskImage: 'linear-gradient(to right, transparent, black, transparent)',
          WebkitMaskImage: 'linear-gradient(to right, transparent, black, transparent)',
        }}
      />
    </span>
  );
}

// Tool indicator with shimmer effect
function ToolIndicator({ tool, icon: Icon }: { tool: string; icon: typeof Wrench }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-medium"
    >
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
      >
        <Icon className="w-3.5 h-3.5" />
      </motion.div>
      <ShimmerText>{tool}</ShimmerText>
    </motion.div>
  );
}

// Processing indicator with shimmer
function ProcessingIndicator() {
  return (
    <div className="flex items-center gap-2 py-2">
      <div className="relative flex items-center gap-1">
        {[0, 1, 2].map((i) => (
          <motion.div
            key={i}
            className="w-1.5 h-1.5 rounded-full bg-primary"
            animate={{
              scale: [1, 1.5, 1],
              opacity: [0.5, 1, 0.5],
            }}
            transition={{
              duration: 1,
              repeat: Infinity,
              delay: i * 0.2,
            }}
          />
        ))}
      </div>
      <span className="relative overflow-hidden">
        <ShimmerText className="text-muted-foreground text-sm">
          Processing...
        </ShimmerText>
      </span>
    </div>
  );
}

export default function BuildDetailPage() {
  const params = useParams();
  const buildId = params.id as string;
  const logsEndRef = useRef<HTMLDivElement>(null);

  const { data: build, loading: buildLoading, error: buildError, silentRefetch: refetchBuild } = useBuild(buildId);
  const { logs, hasMore } = useBuildLogs(buildId, true);

  // Detect current tool from last few logs
  const currentTool = useMemo(() => {
    if (!hasMore || logs.length === 0) return null;
    
    // Check last 3 logs for tool indicators
    for (let i = logs.length - 1; i >= Math.max(0, logs.length - 3); i--) {
      const tool = detectToolFromMessage(logs[i].message);
      if (tool) return tool;
    }
    return null;
  }, [logs, hasMore]);

  // Auto-scroll to bottom when new logs arrive
  useEffect(() => {
    if (logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs]);

  // Auto-refresh build status silently (doesn't show loading spinner)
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
              <Button variant="outline" onClick={() => window.location.reload()}>
                <RefreshCw className="w-4 h-4 mr-2" />
                Refresh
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
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg flex items-center gap-2">
                Live Logs
                {hasMore && (
                  <span className="flex items-center gap-1 text-xs text-green-400 font-normal">
                    <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                    Streaming
                  </span>
                )}
              </CardTitle>
              
              {/* Current Tool Indicator */}
              <AnimatePresence mode="wait">
                {currentTool && hasMore && (
                  <ToolIndicator key={currentTool.tool} tool={currentTool.tool} icon={currentTool.icon} />
                )}
              </AnimatePresence>
            </CardHeader>
            <CardContent>
              <div className="bg-muted/50 rounded-lg p-4 font-mono text-sm h-96 overflow-y-auto">
                {logs.length === 0 ? (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Waiting for logs...
                  </div>
                ) : (
                  logs.map((log, i) => {
                    const toolInfo = detectToolFromMessage(log.message);
                    const isToolLog = toolInfo !== null;
                    
                    return (
                      <motion.div
                        key={log.id || i}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        className={cn(
                          "flex items-start gap-3 py-1.5 px-2 rounded -mx-2",
                          isToolLog && log.level === 'info' && "bg-primary/5"
                        )}
                      >
                        <span className="text-muted-foreground w-20 flex-shrink-0 text-xs">
                          {log.timestamp}
                        </span>
                        
                        {/* Tool/Action Icon */}
                        {isToolLog && (
                          <motion.span 
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            className="flex-shrink-0 w-4 h-4 text-primary/70"
                          >
                            <toolInfo.icon className="w-4 h-4" />
                          </motion.span>
                        )}
                        
                        <span
                          className={cn(
                            "flex-1",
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
                    );
                  })
                )}
                
                {/* Processing indicator with shimmer */}
                {hasMore && <ProcessingIndicator />}
                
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
                        <motion.div
                          className={cn(
                            "w-8 h-8 rounded-full flex items-center justify-center relative",
                            isStepCompleted && "bg-green-500/20 text-green-400",
                            isStepActive && "bg-blue-500/20 text-blue-400",
                            isStepPending && "bg-muted text-muted-foreground",
                            isStepFailed && "bg-red-500/20 text-red-400"
                          )}
                        >
                          {/* Glow effect for active step */}
                          {isStepActive && (
                            <motion.div
                              className="absolute inset-0 rounded-full bg-blue-500/20"
                              animate={{
                                scale: [1, 1.5, 1],
                                opacity: [0.5, 0, 0.5],
                              }}
                              transition={{
                                duration: 2,
                                repeat: Infinity,
                              }}
                            />
                          )}
                          
                          {isStepActive ? (
                            <Loader2 className="w-4 h-4 animate-spin relative z-10" />
                          ) : isStepFailed ? (
                            <XCircle className="w-4 h-4" />
                          ) : (
                            <StepIcon className="w-4 h-4" />
                          )}
                        </motion.div>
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
                          <ShimmerText className="text-xs text-blue-400">
                            In progress...
                          </ShimmerText>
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
