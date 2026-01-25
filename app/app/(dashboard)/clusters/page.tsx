"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { useProjects } from "@/lib/contexts/project-context";
import { startBuild, createIssue } from "@/lib/hooks";
import {
  Search,
  SlidersHorizontal,
  Bug,
  Sparkles,
  Palette,
  MessageSquare,
  ThumbsUp,
  Clock,
  Github,
  Hammer,
  RefreshCw,
  Layers,
  Loader2,
} from "lucide-react";
import { Cluster } from "@/lib/types";

export default function ClustersPage() {
  const router = useRouter();
  const [clusters, setClusters] = useState<Cluster[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [sortBy, setSortBy] = useState("severity");
  const [severityRange, setSeverityRange] = useState([0, 10]);
  const [showFilters, setShowFilters] = useState(false);
  const [buildingClusterId, setBuildingClusterId] = useState<string | null>(null);
  const [creatingIssueId, setCreatingIssueId] = useState<string | null>(null);

  const { selectedProjectId } = useProjects();

  const handleBuildPR = async (cluster: Cluster) => {
    if (!selectedProjectId) return;

    setBuildingClusterId(cluster.id);
    try {
      const result = await startBuild(selectedProjectId, cluster.id);
      if (result.success && result.data) {
        router.push(`/app/builds/${result.data.id}`);
      } else {
        alert(result.error || 'Failed to start build');
      }
    } catch (err) {
      console.error('Build error:', err);
      alert('Failed to start build');
    } finally {
      setBuildingClusterId(null);
    }
  };

  const handleCreateIssue = async (cluster: Cluster) => {
    if (!selectedProjectId) return;

    setCreatingIssueId(cluster.id);
    try {
      const result = await createIssue(cluster.id, selectedProjectId);
      if (result.success) {
        alert('GitHub issue created successfully!');
        fetchClusters(); // Refresh to show issue link
      } else {
        alert(result.error || 'Failed to create issue');
      }
    } catch (err) {
      console.error('Issue error:', err);
      alert('Failed to create issue');
    } finally {
      setCreatingIssueId(null);
    }
  };

  const fetchClusters = useCallback(async () => {
    if (!selectedProjectId) {
      setClusters([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);

      // Build query params
      const params = new URLSearchParams();
      params.set('projectId', selectedProjectId);
      if (typeFilter !== 'all') params.set('type', typeFilter);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      params.set('sortBy', sortBy);
      params.set('sortOrder', 'desc');

      const response = await fetch(`/api/clusters?${params.toString()}`);
      const result = await response.json();

      if (result.success) {
        setClusters(result.data || []);
      } else {
        setClusters([]);
      }
    } catch (error) {
      console.error('Failed to fetch clusters:', error);
      setClusters([]);
    } finally {
      setLoading(false);
    }
  }, [selectedProjectId, typeFilter, statusFilter, sortBy]);

  useEffect(() => {
    fetchClusters();
  }, [fetchClusters]);

  // Client-side filtering for search and severity range
  const filteredClusters = clusters
    .filter((c) => {
      if (search && !c.title.toLowerCase().includes(search.toLowerCase())) return false;
      if (c.severity < severityRange[0] || c.severity > severityRange[1]) return false;
      return true;
    });

  return (
    <div className="p-6 lg:p-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold">Clusters</h1>
          <p className="text-muted-foreground">Grouped feedback from Reddit</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search clusters..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button
            variant="outline"
            size="icon"
            onClick={fetchClusters}
            disabled={loading}
          >
            <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
          </Button>
          <Button
            variant={showFilters ? "secondary" : "outline"}
            size="icon"
            onClick={() => setShowFilters(!showFilters)}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <Card className="mb-6">
              <CardContent className="p-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Status</label>
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All</SelectItem>
                        <SelectItem value="open">Open</SelectItem>
                        <SelectItem value="in-progress">In Progress</SelectItem>
                        <SelectItem value="resolved">Resolved</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Type</label>
                    <Select value={typeFilter} onValueChange={setTypeFilter}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All</SelectItem>
                        <SelectItem value="bug">Bug</SelectItem>
                        <SelectItem value="feature">Feature</SelectItem>
                        <SelectItem value="ux">UX</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Sort by</label>
                    <Select value={sortBy} onValueChange={setSortBy}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="severity">Severity</SelectItem>
                        <SelectItem value="created_at">Recency</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">
                      Severity: {severityRange[0]} - {severityRange[1]}
                    </label>
                    <Slider
                      value={severityRange}
                      onValueChange={setSeverityRange}
                      min={0}
                      max={10}
                      step={0.5}
                      className="mt-3"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="space-y-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="p-6">
              <div className="flex items-start gap-4">
                <Skeleton className="w-12 h-12 rounded-lg" />
                <div className="flex-1 space-y-3">
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-4 w-full" />
                  <div className="flex gap-2">
                    <Skeleton className="h-6 w-16" />
                    <Skeleton className="h-6 w-20" />
                  </div>
                </div>
                <Skeleton className="h-10 w-10 rounded-full" />
              </div>
            </Card>
          ))
        ) : filteredClusters.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="py-12 text-center">
              <Layers className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold mb-2">No clusters found</h3>
              <p className="text-muted-foreground mb-4">
                {clusters.length === 0
                  ? "Sync Reddit data to generate feedback clusters."
                  : "Try adjusting your filters."}
              </p>
              {clusters.length === 0 && (
                <Link href="/app/integrations">
                  <Button>
                    <Sparkles className="w-4 h-4 mr-2" />
                    Configure Sources
                  </Button>
                </Link>
              )}
            </CardContent>
          </Card>
        ) : (
          filteredClusters.map((cluster, i) => (
            <motion.div
              key={cluster.id}
              id={`cluster-${cluster.id}`}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
            >
              <Card className="relative overflow-hidden transition-all hover:border-muted-foreground/50">
                <CardContent className="p-6">
                  <div className="flex items-start gap-4">
                    <div
                      className={cn(
                        "w-12 h-12 rounded-lg flex items-center justify-center flex-shrink-0",
                        cluster.type === "bug"
                          ? "bg-red-500/10 text-red-400"
                          : cluster.type === "feature"
                            ? "bg-blue-500/10 text-blue-400"
                            : "bg-purple-500/10 text-purple-400"
                      )}
                    >
                      {cluster.type === "bug" ? (
                        <Bug className="w-6 h-6" />
                      ) : cluster.type === "feature" ? (
                        <Sparkles className="w-6 h-6" />
                      ) : (
                        <Palette className="w-6 h-6" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <Link href={`/app/clusters/${cluster.id}`}>
                            <h3 className="font-semibold hover:text-primary transition-colors">
                              {cluster.title}
                            </h3>
                          </Link>
                          <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                            {cluster.summary}
                          </p>
                        </div>
                        <div
                          className={cn(
                            "px-4 py-2 rounded-full text-lg font-bold flex-shrink-0",
                            cluster.severity >= 7
                              ? "bg-severity-critical/20 text-severity-critical"
                              : cluster.severity >= 5
                                ? "bg-severity-medium/20 text-severity-medium"
                                : "bg-severity-low/20 text-severity-low"
                          )}
                        >
                          {cluster.severity}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 mt-4">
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
                        <span className="text-sm text-muted-foreground flex items-center gap-1">
                          <MessageSquare className="w-3.5 h-3.5" />
                          {cluster.posts} posts
                        </span>
                        <span className="text-sm text-muted-foreground flex items-center gap-1">
                          <ThumbsUp className="w-3.5 h-3.5" />
                          {cluster.engagement}
                        </span>
                        <span className="text-sm text-muted-foreground flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {cluster.time}
                        </span>
                        <span className="text-sm text-orange-400">{cluster.subreddit}</span>
                      </div>

                      <div className="flex items-center gap-2 mt-4">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={(e) => {
                            e.preventDefault();
                            handleCreateIssue(cluster);
                          }}
                          disabled={creatingIssueId === cluster.id}
                        >
                          {creatingIssueId === cluster.id ? (
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          ) : (
                            <Github className="w-4 h-4 mr-2" />
                          )}
                          Create Issue
                        </Button>
                        <Button
                          size="sm"
                          onClick={(e) => {
                            e.preventDefault();
                            handleBuildPR(cluster);
                          }}
                          disabled={buildingClusterId === cluster.id}
                        >
                          {buildingClusterId === cluster.id ? (
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          ) : (
                            <Hammer className="w-4 h-4 mr-2" />
                          )}
                          Build PR
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
}
