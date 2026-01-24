"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useBuilds } from "@/lib/hooks";
import {
  Clock,
  ExternalLink,
  Github,
  FileText,
  CheckCircle2,
  XCircle,
  Loader2,
  Timer,
  RefreshCw,
} from "lucide-react";

const statusConfig = {
  queued: {
    label: "Queued",
    icon: Timer,
    color: "text-muted-foreground",
    bg: "bg-muted",
    animate: false,
  },
  sandboxing: {
    label: "Sandboxing",
    icon: Loader2,
    color: "text-blue-400",
    bg: "bg-blue-500/10",
    animate: true,
  },
  planning: {
    label: "Planning",
    icon: Loader2,
    color: "text-purple-400",
    bg: "bg-purple-500/10",
    animate: true,
  },
  coding: {
    label: "Coding",
    icon: Loader2,
    color: "text-cyan-400",
    bg: "bg-cyan-500/10",
    animate: true,
  },
  verifying: {
    label: "Verifying",
    icon: Loader2,
    color: "text-yellow-400",
    bg: "bg-yellow-500/10",
    animate: true,
  },
  pushing: {
    label: "Pushing",
    icon: Loader2,
    color: "text-orange-400",
    bg: "bg-orange-500/10",
    animate: true,
  },
  building: {
    label: "Building",
    icon: Loader2,
    color: "text-blue-400",
    bg: "bg-blue-500/10",
    animate: true,
  },
  failed: {
    label: "Failed",
    icon: XCircle,
    color: "text-red-400",
    bg: "bg-red-500/10",
    animate: false,
  },
  "pr-opened": {
    label: "PR Opened",
    icon: CheckCircle2,
    color: "text-green-400",
    bg: "bg-green-500/10",
    animate: false,
  },
  pr_opened: {
    label: "PR Opened",
    icon: CheckCircle2,
    color: "text-green-400",
    bg: "bg-green-500/10",
    animate: false,
  },
  cancelled: {
    label: "Cancelled",
    icon: XCircle,
    color: "text-muted-foreground",
    bg: "bg-muted",
    animate: false,
  },
};

function getRelativeTime(dateStr?: string): string {
  if (!dateStr) return "-";
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`;
  return `${Math.floor(diffMins / 1440)}d ago`;
}

export default function BuildsPage() {
  const { data: builds, loading, error, refetch } = useBuilds();
  const [autoRefresh, setAutoRefresh] = useState(true);

  // Auto-refresh when there are active builds
  useEffect(() => {
    if (!autoRefresh) return;

    const hasActiveBuilds = builds?.some(b =>
      ['queued', 'sandboxing', 'planning', 'coding', 'verifying', 'pushing', 'building'].includes(b.status)
    );

    if (hasActiveBuilds) {
      const interval = setInterval(refetch, 3000);
      return () => clearInterval(interval);
    }
  }, [builds, autoRefresh, refetch]);

  if (loading) {
    return (
      <div className="p-6 lg:p-8 flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 lg:p-8">
        <Card className="p-8 text-center">
          <p className="text-red-400 mb-4">Failed to load builds: {error}</p>
          <Button onClick={() => refetch()}>Retry</Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Build Queue</h1>
          <p className="text-muted-foreground">Track your automated PR generation jobs</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          <RefreshCw className="w-4 h-4 mr-2" />
          Refresh
        </Button>
      </div>

      {builds.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-muted-foreground mb-4">No build jobs yet</p>
          <p className="text-sm text-muted-foreground">
            Go to a cluster and click &quot;Build PR&quot; to start a build
          </p>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-4 font-medium text-muted-foreground">Build ID</th>
                    <th className="text-left p-4 font-medium text-muted-foreground">Cluster</th>
                    <th className="text-left p-4 font-medium text-muted-foreground">Status</th>
                    <th className="text-left p-4 font-medium text-muted-foreground">Started</th>
                    <th className="text-left p-4 font-medium text-muted-foreground">Duration</th>
                    <th className="text-left p-4 font-medium text-muted-foreground">Repo</th>
                    <th className="text-left p-4 font-medium text-muted-foreground">PR</th>
                    <th className="text-left p-4 font-medium text-muted-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {builds.map((build, i) => {
                    const status = statusConfig[build.status as keyof typeof statusConfig] || statusConfig.queued;
                    const StatusIcon = status.icon;

                    return (
                      <motion.tr
                        key={build.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="border-b last:border-0 hover:bg-muted/50 transition-colors"
                      >
                        <td className="p-4">
                          <Link
                            href={`/app/builds/${build.id}`}
                            className="font-mono text-sm text-primary hover:underline"
                          >
                            {build.id.slice(0, 8)}...
                          </Link>
                        </td>
                        <td className="p-4">
                          <Link
                            href={`/app/clusters/${build.clusterId}`}
                            className="text-sm hover:text-primary transition-colors"
                          >
                            {build.clusterTitle}
                          </Link>
                        </td>
                        <td className="p-4">
                          <div
                            className={cn(
                              "inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm",
                              status.bg,
                              status.color
                            )}
                          >
                            <StatusIcon
                              className={cn(
                                "w-4 h-4",
                                status.animate && "animate-spin"
                              )}
                            />
                            {status.label}
                          </div>
                        </td>
                        <td className="p-4 text-sm text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {getRelativeTime(build.startedAt || build.createdAt)}
                          </div>
                        </td>
                        <td className="p-4 text-sm text-muted-foreground font-mono">
                          {build.duration || "-"}
                        </td>
                        <td className="p-4 text-sm">
                          <div className="flex items-center gap-1">
                            <Github className="w-3.5 h-3.5" />
                            {build.repo}
                          </div>
                        </td>
                        <td className="p-4">
                          {build.prNumber ? (
                            <a
                              href={build.prUrl || "#"}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-sm text-green-400 hover:underline"
                            >
                              #{build.prNumber}
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            <span className="text-sm text-muted-foreground">-</span>
                          )}
                        </td>
                        <td className="p-4">
                          <Link href={`/app/builds/${build.id}`}>
                            <Button variant="ghost" size="sm">
                              <FileText className="w-4 h-4 mr-1" />
                              Logs
                            </Button>
                          </Link>
                        </td>
                      </motion.tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
