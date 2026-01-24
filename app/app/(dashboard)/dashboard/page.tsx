"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useProjects } from "@/lib/contexts/project-context";
import {
  Layers,
  GitPullRequest,
  Hammer,
  TrendingUp,
  ArrowUpRight,
  Bug,
  Sparkles,
  Palette,
  MessageSquare,
  Clock,
  RefreshCw,
  Loader2,
  Plug,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Cluster } from "@/lib/types";

interface ClusterStats {
  total: number;
  open: number;
  inProgress: number;
  resolved: number;
  byType: { bug: number; feature: number; ux: number };
}

export default function DashboardPage() {
  const [clusters, setClusters] = useState<Cluster[]>([]);
  const [stats, setStats] = useState<ClusterStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { selectedProjectId, selectedProject, projects, loading: projectsLoading } = useProjects();

  // Fetch clusters and stats
  const fetchData = async () => {
    if (!selectedProjectId) {
      setLoading(false);
      setClusters([]);
      setStats(null);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/clusters?projectId=${selectedProjectId}&pageSize=10`);
      const result = await response.json();

      if (result.success) {
        setClusters(result.data || []);

        // Calculate stats from clusters
        const clusterData = result.data || [];
        setStats({
          total: clusterData.length,
          open: clusterData.filter((c: Cluster) => c.status === 'open').length,
          inProgress: clusterData.filter((c: Cluster) => c.status === 'in-progress').length,
          resolved: clusterData.filter((c: Cluster) => c.status === 'resolved').length,
          byType: {
            bug: clusterData.filter((c: Cluster) => c.type === 'bug').length,
            feature: clusterData.filter((c: Cluster) => c.type === 'feature').length,
            ux: clusterData.filter((c: Cluster) => c.type === 'ux').length,
          },
        });
      } else {
        // Handle API error gracefully - show empty state instead of error
        setClusters([]);
        setStats({
          total: 0,
          open: 0,
          inProgress: 0,
          resolved: 0,
          byType: { bug: 0, feature: 0, ux: 0 },
        });
      }
    } catch (err) {
      console.error('Failed to fetch data:', err);
      // Show empty state on error
      setClusters([]);
      setStats({
        total: 0,
        open: 0,
        inProgress: 0,
        resolved: 0,
        byType: { bug: 0, feature: 0, ux: 0 },
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!projectsLoading) {
      fetchData();
    }
  }, [selectedProjectId, projectsLoading]);

  // Show project creation prompt if no projects
  if (!projectsLoading && projects.length === 0) {
    return (
      <div className="p-6 lg:p-8 space-y-8">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-muted-foreground">Overview of your Reddit feedback pipeline</p>
        </div>

        <Card className="border-dashed">
          <CardContent className="py-12 text-center">
            <Plug className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-semibold mb-2">No Projects Yet</h3>
            <p className="text-muted-foreground mb-4">
              Connect your GitHub account and select a repository to get started.
            </p>
            <Link href="/app/integrations">
              <Button>
                <Sparkles className="w-4 h-4 mr-2" />
                Set Up Integrations
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Generate chart data from clusters
  const severityData = clusters.length > 0
    ? clusters.slice(0, 7).map((c, i) => ({
      date: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i % 7],
      severity: c.severity,
    }))
    : [
      { date: "Mon", severity: 0 },
      { date: "Tue", severity: 0 },
      { date: "Wed", severity: 0 },
      { date: "Thu", severity: 0 },
      { date: "Fri", severity: 0 },
      { date: "Sat", severity: 0 },
      { date: "Sun", severity: 0 },
    ];

  const typeData = stats
    ? [
      { name: "Bug", value: stats.byType.bug || 0, color: "#EF4444" },
      { name: "Feature", value: stats.byType.feature || 0, color: "#3B82F6" },
      { name: "UX", value: stats.byType.ux || 0, color: "#A855F7" },
    ]
    : [
      { name: "Bug", value: 0, color: "#EF4444" },
      { name: "Feature", value: 0, color: "#3B82F6" },
      { name: "UX", value: 0, color: "#A855F7" },
    ];

  const statCards = [
    {
      title: "Top Cluster",
      value: clusters[0]?.title.substring(0, 20) + (clusters[0]?.title.length > 20 ? '...' : '') || "No clusters yet",
      change: clusters[0] ? `Severity: ${clusters[0].severity}` : "Sync to get started",
      icon: TrendingUp,
      color: "orange",
    },
    {
      title: "Open Clusters",
      value: String(stats?.open || 0),
      change: stats ? `${stats.total} total` : "0 total",
      icon: Layers,
      color: "blue",
    },
    {
      title: "Builds in Progress",
      value: "0",
      change: "Start a build",
      icon: Hammer,
      color: "yellow",
    },
    {
      title: "PRs This Week",
      value: "0",
      change: "Create from cluster",
      icon: GitPullRequest,
      color: "green",
    },
  ];

  return (
    <div className="p-6 lg:p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-muted-foreground">
            {selectedProject ? `Project: ${selectedProject.name}` : 'Overview of your Reddit feedback pipeline'}
          </p>
        </div>
        <Button
          variant="outline"
          onClick={fetchData}
          disabled={loading || syncing || !selectedProjectId}
        >
          {loading ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <RefreshCw className="w-4 h-4 mr-2" />
          )}
          Refresh
        </Button>
      </div>

      {error && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400">
          {error}
        </div>
      )}

      {clusters.length === 0 && !loading && selectedProjectId && (
        <Card className="border-dashed">
          <CardContent className="py-8 text-center">
            <Layers className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-semibold mb-2">No clusters yet</h3>
            <p className="text-muted-foreground mb-4">
              Add Reddit thread URLs in the Integrations page to ingest feedback.
            </p>
            <Link href="/app/integrations">
              <Button>
                <Sparkles className="w-4 h-4 mr-2" />
                Configure Sources
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card, i) => (
          <motion.div
            key={card.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
          >
            <Card className="relative overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {card.title}
                </CardTitle>
                <card.icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold truncate">{card.value}</div>
                <p className="text-xs text-muted-foreground mt-1">{card.change}</p>
              </CardContent>
              <div
                className={`absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r ${card.color === "orange"
                  ? "from-orange-500 to-red-500"
                  : card.color === "blue"
                    ? "from-blue-500 to-cyan-500"
                    : card.color === "yellow"
                      ? "from-yellow-500 to-orange-500"
                      : "from-green-500 to-emerald-500"
                  }`}
              />
            </Card>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg">Severity Overview</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={severityData}>
                  <defs>
                    <linearGradient id="severityGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#FF4500" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#FF4500" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#888", fontSize: 12 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#888", fontSize: 12 }}
                    domain={[0, 10]}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#1a1a1a",
                      border: "1px solid #333",
                      borderRadius: "8px",
                    }}
                    labelStyle={{ color: "#888" }}
                  />
                  <Area
                    type="monotone"
                    dataKey="severity"
                    stroke="#FF4500"
                    strokeWidth={2}
                    fill="url(#severityGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Clusters by Type</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={typeData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={70}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {typeData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#1a1a1a",
                      border: "1px solid #333",
                      borderRadius: "8px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex justify-center gap-6 mt-4">
              {typeData.map((item) => (
                <div key={item.name} className="flex items-center gap-2">
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-sm text-muted-foreground">
                    {item.name} ({item.value})
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Latest Clusters</CardTitle>
          <Link href="/app/clusters">
            <Button variant="ghost" size="sm">
              View all
              <ArrowUpRight className="w-4 h-4 ml-1" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : clusters.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No clusters found. Add Reddit threads in Integrations to generate clusters.
            </div>
          ) : (
            <div className="space-y-4">
              {clusters.slice(0, 4).map((cluster, i) => (
                <motion.div
                  key={cluster.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.1 }}
                >
                  <Link href={`/app/clusters/${cluster.id}`}>
                    <div className="flex items-center justify-between p-4 rounded-lg border bg-card hover:bg-muted/50 transition-colors">
                      <div className="flex items-center gap-4">
                        <div
                          className={`w-10 h-10 rounded-lg flex items-center justify-center ${cluster.type === "bug"
                            ? "bg-red-500/10 text-red-400"
                            : cluster.type === "feature"
                              ? "bg-blue-500/10 text-blue-400"
                              : "bg-purple-500/10 text-purple-400"
                            }`}
                        >
                          {cluster.type === "bug" ? (
                            <Bug className="w-5 h-5" />
                          ) : cluster.type === "feature" ? (
                            <Sparkles className="w-5 h-5" />
                          ) : (
                            <Palette className="w-5 h-5" />
                          )}
                        </div>
                        <div>
                          <p className="font-medium">{cluster.title}</p>
                          <div className="flex items-center gap-3 text-sm text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <MessageSquare className="w-3 h-3" />
                              {cluster.posts} posts
                            </span>
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {cluster.time}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge
                          variant={
                            cluster.type === "bug"
                              ? "bug"
                              : cluster.type === "feature"
                                ? "feature"
                                : "ux"
                          }
                        >
                          {cluster.type}
                        </Badge>
                        <div
                          className={`px-3 py-1 rounded-full text-sm font-medium ${cluster.severity >= 7
                            ? "bg-severity-critical/20 text-severity-critical"
                            : cluster.severity >= 5
                              ? "bg-severity-medium/20 text-severity-medium"
                              : "bg-severity-low/20 text-severity-low"
                            }`}
                        >
                          {cluster.severity}
                        </div>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
