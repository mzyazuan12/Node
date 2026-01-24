"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  Clock,
  ExternalLink,
  Github,
  FileText,
  CheckCircle2,
  XCircle,
  Loader2,
  Timer,
} from "lucide-react";

const mockBuilds = [
  {
    id: "build-1",
    cluster: "Dark mode doesn't persist",
    clusterId: "1",
    status: "pr-opened",
    repo: "my-saas-app",
    prNumber: 127,
    prUrl: "https://github.com/user/my-saas-app/pull/127",
    startedAt: "10 min ago",
    duration: "3m 24s",
  },
  {
    id: "build-2",
    cluster: "Export to CSV not working",
    clusterId: "4",
    status: "building",
    repo: "my-saas-app",
    prNumber: null,
    prUrl: null,
    startedAt: "2 min ago",
    duration: "2m 12s",
  },
  {
    id: "build-3",
    cluster: "Add keyboard shortcuts",
    clusterId: "2",
    status: "queued",
    repo: "my-saas-app",
    prNumber: null,
    prUrl: null,
    startedAt: "Just now",
    duration: "-",
  },
  {
    id: "build-4",
    cluster: "Mobile navigation issues",
    clusterId: "3",
    status: "failed",
    repo: "my-saas-app",
    prNumber: null,
    prUrl: null,
    startedAt: "1h ago",
    duration: "5m 02s",
  },
  {
    id: "build-5",
    cluster: "Accessibility color contrast",
    clusterId: "6",
    status: "pr-opened",
    repo: "my-saas-app",
    prNumber: 125,
    prUrl: "https://github.com/user/my-saas-app/pull/125",
    startedAt: "3h ago",
    duration: "4m 15s",
  },
];

const statusConfig = {
  queued: {
    label: "Queued",
    icon: Timer,
    color: "text-muted-foreground",
    bg: "bg-muted",
    animate: false,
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
};

export default function BuildsPage() {
  return (
    <div className="p-6 lg:p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Build Queue</h1>
        <p className="text-muted-foreground">Track your automated PR generation jobs</p>
      </div>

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
                {mockBuilds.map((build, i) => {
                  const status = statusConfig[build.status as keyof typeof statusConfig];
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
                          {build.id}
                        </Link>
                      </td>
                      <td className="p-4">
                        <Link
                          href={`/app/clusters/${build.clusterId}`}
                          className="text-sm hover:text-primary transition-colors"
                        >
                          {build.cluster}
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
                          {build.startedAt}
                        </div>
                      </td>
                      <td className="p-4 text-sm text-muted-foreground font-mono">
                        {build.duration}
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
    </div>
  );
}
