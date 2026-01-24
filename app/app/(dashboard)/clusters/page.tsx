"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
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
  Bot,
  X,
} from "lucide-react";

const mockClusters = [
  {
    id: "1",
    title: "Dark mode doesn't persist after refresh",
    summary: "Users report that dark mode setting resets every time they refresh the page or revisit the app.",
    type: "bug",
    severity: 7.2,
    posts: 12,
    comments: 47,
    engagement: 234,
    time: "2h ago",
    subreddit: "r/webdev",
  },
  {
    id: "2",
    title: "Add keyboard shortcuts for common actions",
    summary: "Power users requesting Vim-style or custom keyboard shortcuts for navigation and actions.",
    type: "feature",
    severity: 5.8,
    posts: 8,
    comments: 23,
    engagement: 156,
    time: "4h ago",
    subreddit: "r/reactjs",
  },
  {
    id: "3",
    title: "Mobile navigation is confusing",
    summary: "Multiple users finding the hamburger menu hard to discover and the nav structure unintuitive.",
    type: "ux",
    severity: 6.5,
    posts: 15,
    comments: 89,
    engagement: 312,
    time: "6h ago",
    subreddit: "r/userexperience",
  },
  {
    id: "4",
    title: "Export to CSV not working properly",
    summary: "CSV exports are missing columns and encoding special characters incorrectly.",
    type: "bug",
    severity: 8.1,
    posts: 23,
    comments: 67,
    engagement: 445,
    time: "8h ago",
    subreddit: "r/webdev",
  },
  {
    id: "5",
    title: "Add integration with Notion",
    summary: "Users want to sync data bidirectionally with Notion for project management workflows.",
    type: "feature",
    severity: 4.3,
    posts: 6,
    comments: 18,
    engagement: 89,
    time: "12h ago",
    subreddit: "r/notion",
  },
  {
    id: "6",
    title: "Accessibility issues with color contrast",
    summary: "Several elements fail WCAG AA standards, particularly in the dashboard charts.",
    type: "ux",
    severity: 7.8,
    posts: 9,
    comments: 34,
    engagement: 167,
    time: "1d ago",
    subreddit: "r/accessibility",
  },
];

export default function ClustersPage() {
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [sortBy, setSortBy] = useState("severity");
  const [severityRange, setSeverityRange] = useState([0, 10]);
  const [showFilters, setShowFilters] = useState(false);
  const [scoringBot, setScoringBot] = useState<{ id: string; x: number; y: number } | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 1500);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!loading && mockClusters.length > 0) {
      const interval = setInterval(() => {
        const randomCluster = mockClusters[Math.floor(Math.random() * mockClusters.length)];
        const cardElement = document.getElementById(`cluster-${randomCluster.id}`);
        if (cardElement) {
          const rect = cardElement.getBoundingClientRect();
          setScoringBot({
            id: randomCluster.id,
            x: rect.right - 80,
            y: rect.top + rect.height / 2 - 20,
          });
          setTimeout(() => setScoringBot(null), 2000);
        }
      }, 5000);
      return () => clearInterval(interval);
    }
  }, [loading]);

  const filteredClusters = mockClusters
    .filter((c) => {
      if (search && !c.title.toLowerCase().includes(search.toLowerCase())) return false;
      if (typeFilter !== "all" && c.type !== typeFilter) return false;
      if (c.severity < severityRange[0] || c.severity > severityRange[1]) return false;
      return true;
    })
    .sort((a, b) => {
      if (sortBy === "severity") return b.severity - a.severity;
      if (sortBy === "recency") return 0;
      if (sortBy === "engagement") return b.engagement - a.engagement;
      return 0;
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
                        <SelectItem value="recency">Recency</SelectItem>
                        <SelectItem value="engagement">Engagement</SelectItem>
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
        {loading
          ? Array.from({ length: 4 }).map((_, i) => (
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
          : filteredClusters.map((cluster, i) => (
              <motion.div
                key={cluster.id}
                id={`cluster-${cluster.id}`}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <Card
                  className={cn(
                    "relative overflow-hidden transition-all hover:border-muted-foreground/50",
                    scoringBot?.id === cluster.id && "ring-2 ring-primary"
                  )}
                >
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
                          <Button size="sm" variant="outline">
                            <Github className="w-4 h-4 mr-2" />
                            Create Issue
                          </Button>
                          <Button size="sm">
                            <Hammer className="w-4 h-4 mr-2" />
                            Build PR
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
      </div>

      <AnimatePresence>
        {scoringBot && (
          <motion.div
            initial={{ opacity: 0, scale: 0.5, x: scoringBot.x - 100, y: scoringBot.y }}
            animate={{ opacity: 1, scale: 1, x: scoringBot.x, y: scoringBot.y }}
            exit={{ opacity: 0, scale: 0.5 }}
            className="fixed z-50 pointer-events-none"
          >
            <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-primary text-primary-foreground shadow-lg">
              <Bot className="w-5 h-5" />
              <span className="font-medium">Scoring...</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
