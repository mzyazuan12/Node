"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { useCluster, startBuild, createIssue, resyncCluster } from "@/lib/hooks";
import {
  ArrowLeft,
  Bug,
  Lightbulb,
  Palette,
  MessageSquare,
  ThumbsUp,
  Clock,
  Github,
  Hammer,
  Archive,
  Edit3,
  ExternalLink,
  Image,
  CheckCircle2,
  Info,
  Loader2,
  RefreshCw,
  Play,
} from "lucide-react";

const typeIcons = {
  bug: Bug,
  feature: Lightbulb,
  ux: Palette,
};

const typeColors = {
  bug: "bg-red-500/10 text-red-400",
  feature: "bg-blue-500/10 text-blue-400",
  ux: "bg-purple-500/10 text-purple-400",
};

export default function ClusterDetailPage() {
  const params = useParams();
  const router = useRouter();
  const clusterId = params.id as string;

  const { data: cluster, loading, error, refetch } = useCluster(clusterId);
  const [isEditing, setIsEditing] = useState(false);
  const [summary, setSummary] = useState("");
  const [isBuilding, setIsBuilding] = useState(false);
  const [isCreatingIssue, setIsCreatingIssue] = useState(false);
  const [isResyncing, setIsResyncing] = useState(false);
  const [buildingCommentId, setBuildingCommentId] = useState<string | null>(null);

  // Update summary when cluster loads
  if (cluster && summary === "") {
    setSummary(cluster.summary);
  }

  const handleBuildPR = async () => {
    if (!cluster) return;

    setIsBuilding(true);
    try {
      const result = await startBuild(cluster.projectId, cluster.id);
      if (result.success && result.data) {
        // Navigate to the build page
        router.push(`/app/builds/${result.data.id}`);
      } else {
        alert(result.error || 'Failed to start build');
      }
    } catch (err) {
      console.error('Build error:', err);
      alert('Failed to start build');
    } finally {
      setIsBuilding(false);
    }
  };

  const handleCreateIssue = async () => {
    if (!cluster) return;

    setIsCreatingIssue(true);
    try {
      const result = await createIssue(cluster.id, cluster.projectId);
      if (result.success) {
        alert('GitHub issue created successfully!');
      } else {
        alert(result.error || 'Failed to create issue');
      }
    } catch (err) {
      console.error('Issue error:', err);
      alert('Failed to create issue');
    } finally {
      setIsCreatingIssue(false);
    }
  };

  const handleResync = async () => {
    if (!cluster) return;

    setIsResyncing(true);
    try {
      const result = await resyncCluster(cluster.id);
      if (result.success && result.data) {
        alert(`✓ Resync complete!\n\n• ${result.data.commentsUpdated} comments fetched\n• ${result.data.clustersRegenerated} cluster(s) updated`);
        // Refresh the cluster data
        refetch();
      } else {
        alert(result.error || 'Failed to resync');
      }
    } catch (err) {
      console.error('Resync error:', err);
      alert('Failed to resync cluster');
    } finally {
      setIsResyncing(false);
    }
  };

  const handleBuildFromComment = async (comment: { id: string; author: string; content: string; upvotes: number }) => {
    if (!cluster) return;

    setBuildingCommentId(comment.id);
    try {
      const result = await startBuild(cluster.projectId, cluster.id, {
        id: comment.id,
        author: comment.author,
        content: comment.content,
        upvotes: comment.upvotes,
      });
      if (result.success && result.data) {
        // Navigate to the build page
        router.push(`/app/builds/${result.data.id}`);
      } else {
        alert(result.error || 'Failed to start build');
      }
    } catch (err) {
      console.error('Build from comment error:', err);
      alert('Failed to start build');
    } finally {
      setBuildingCommentId(null);
    }
  };

  if (loading) {
    return (
      <div className="p-6 lg:p-8 flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !cluster) {
    return (
      <div className="p-6 lg:p-8">
        <Card className="p-8 text-center">
          <p className="text-red-400 mb-4">Failed to load cluster: {error || 'Not found'}</p>
          <Link href="/app/clusters">
            <Button>Back to Clusters</Button>
          </Link>
        </Card>
      </div>
    );
  }

  const TypeIcon = typeIcons[cluster.type] || Bug;
  const typeColor = typeColors[cluster.type] || typeColors.bug;

  return (
    <div className="p-6 lg:p-8">
      <div className="mb-6">
        <Link
          href="/app/clusters"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Clusters
        </Link>

        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div
              className={cn(
                "w-14 h-14 rounded-xl flex items-center justify-center flex-shrink-0",
                typeColor
              )}
            >
              <TypeIcon className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">{cluster.title}</h1>
              <div className="flex flex-wrap items-center gap-3 mt-2">
                <Badge variant={cluster.type as "bug" | "feature" | "ux"}>{cluster.type}</Badge>
                <span className="text-sm text-muted-foreground flex items-center gap-1">
                  <MessageSquare className="w-3.5 h-3.5" />
                  {cluster.posts} posts
                </span>
                <span className="text-sm text-muted-foreground flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {cluster.time}
                </span>
              </div>
            </div>
          </div>

          <div
            className={cn(
              "px-6 py-3 rounded-xl text-2xl font-bold",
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
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">AI Summary</CardTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsEditing(!isEditing)}
              >
                <Edit3 className="w-4 h-4 mr-2" />
                {isEditing ? "Save" : "Edit"}
              </Button>
            </CardHeader>
            <CardContent>
              {isEditing ? (
                <textarea
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  className="w-full h-32 p-3 rounded-lg bg-muted border-0 resize-none focus:ring-2 focus:ring-primary"
                />
              ) : (
                <p className="text-muted-foreground leading-relaxed">{summary}</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Evidence</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Tabs defaultValue="posts">
                <TabsList className="w-full justify-start rounded-none border-b bg-transparent p-0">
                  <TabsTrigger
                    value="posts"
                    className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent"
                  >
                    Posts ({cluster.feedbackItems?.filter(f => f.type === 'post').length || 0})
                  </TabsTrigger>
                  <TabsTrigger
                    value="comments"
                    className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent"
                  >
                    Top Comments ({cluster.topComments?.length || 0})
                  </TabsTrigger>
                  <TabsTrigger
                    value="screenshots"
                    className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent"
                  >
                    Screenshots
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="posts" className="p-4 space-y-4">
                  {cluster.feedbackItems?.filter(f => f.type === 'post').map((post, i) => (
                    <motion.div
                      key={post.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.1 }}
                      className="p-4 rounded-lg border bg-card"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <h4 className="font-medium">{post.title || 'Untitled'}</h4>
                          <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                            <span>{post.author}</span>
                            <span>•</span>
                            <span className="text-orange-400">r/{post.subreddit}</span>
                          </div>
                        </div>
                        {post.url && (
                          <a href={post.url} target="_blank" rel="noopener noreferrer">
                            <Button variant="ghost" size="icon">
                              <ExternalLink className="w-4 h-4" />
                            </Button>
                          </a>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground mt-3 line-clamp-2">
                        {post.body}
                      </p>
                      <div className="flex items-center gap-4 mt-3 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <ThumbsUp className="w-3.5 h-3.5" />
                          {post.upvotes}
                        </span>
                        <span className="flex items-center gap-1">
                          <MessageSquare className="w-3.5 h-3.5" />
                          {post.commentsCount}
                        </span>
                      </div>
                    </motion.div>
                  ))}
                  {(!cluster.feedbackItems || cluster.feedbackItems.filter(f => f.type === 'post').length === 0) && (
                    <div className="text-center py-8 text-muted-foreground">
                      No posts found
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="comments" className="p-4 space-y-4">
                  {cluster.topComments?.map((comment, i) => (
                    <motion.div
                      key={comment.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.1 }}
                      className="p-4 rounded-lg border bg-card"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">{comment.author}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-muted-foreground flex items-center gap-1">
                            <ThumbsUp className="w-3.5 h-3.5" />
                            {comment.upvotes}
                          </span>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleBuildFromComment(comment)}
                            disabled={buildingCommentId === comment.id}
                            className="h-7 text-xs"
                          >
                            {buildingCommentId === comment.id ? (
                              <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                            ) : (
                              <Hammer className="w-3 h-3 mr-1" />
                            )}
                            Build PRD
                          </Button>
                        </div>
                      </div>
                      <p className="text-sm text-muted-foreground mt-2">
                        {comment.content}
                      </p>
                    </motion.div>
                  ))}
                  {(!cluster.topComments || cluster.topComments.length === 0) && (
                    <div className="text-center py-8 text-muted-foreground">
                      No comments found
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="screenshots" className="p-4">
                  <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                    <Image className="w-12 h-12 mb-4 opacity-50" />
                    <p>No screenshots attached</p>
                    <Button variant="outline" size="sm" className="mt-4">
                      Add Screenshot
                    </Button>
                  </div>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Repro Steps</CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="space-y-3">
                  {cluster.reproSteps?.map((step, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-muted flex items-center justify-center text-sm font-medium flex-shrink-0">
                        {i + 1}
                      </span>
                      <span className="text-sm text-muted-foreground">{step}</span>
                    </li>
                  ))}
                  {(!cluster.reproSteps || cluster.reproSteps.length === 0) && (
                    <li className="text-sm text-muted-foreground">No repro steps provided</li>
                  )}
                </ol>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Acceptance Criteria</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  {cluster.acceptanceCriteria?.map((criteria, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                      <span className="text-sm text-muted-foreground">{criteria}</span>
                    </li>
                  ))}
                  {(!cluster.acceptanceCriteria || cluster.acceptanceCriteria.length === 0) && (
                    <li className="text-sm text-muted-foreground">No acceptance criteria defined</li>
                  )}
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button
                className="w-full"
                size="lg"
                onClick={handleBuildPR}
                disabled={isBuilding}
              >
                {isBuilding ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Hammer className="w-4 h-4 mr-2" />
                )}
                {isBuilding ? "Starting Build..." : "Build PR"}
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={handleCreateIssue}
                disabled={isCreatingIssue}
              >
                {isCreatingIssue ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Github className="w-4 h-4 mr-2" />
                )}
                Create GitHub Issue
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={handleResync}
                disabled={isResyncing}
              >
                {isResyncing ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4 mr-2" />
                )}
                Resync from Reddit
              </Button>
              <Separator />
              <Button variant="ghost" className="w-full text-muted-foreground">
                <Archive className="w-4 h-4 mr-2" />
                Archive Cluster
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Severity Breakdown</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {cluster.severityBreakdown && Object.entries(cluster.severityBreakdown).map(([key, value]) => (
                <div key={key}>
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="capitalize text-muted-foreground">
                      {key.replace(/([A-Z])/g, " $1")}
                    </span>
                    <span className="font-medium">{value}</span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${(value as number) * 10}%` }}
                      transition={{ duration: 0.5, delay: 0.2 }}
                      className={cn(
                        "h-full rounded-full",
                        (value as number) >= 7
                          ? "bg-severity-critical"
                          : (value as number) >= 5
                            ? "bg-severity-medium"
                            : "bg-severity-low"
                      )}
                    />
                  </div>
                </div>
              ))}

              <Separator className="my-4" />

              <div className="p-3 rounded-lg bg-muted/50">
                <div className="flex items-start gap-2">
                  <Info className="w-4 h-4 text-muted-foreground mt-0.5" />
                  <p className="text-xs text-muted-foreground">
                    Severity is calculated based on user impact, frequency of reports,
                    availability of workarounds, and overall sentiment analysis.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
