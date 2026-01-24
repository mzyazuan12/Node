"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import {
  ArrowLeft,
  Bug,
  MessageSquare,
  ThumbsUp,
  Clock,
  Github,
  Hammer,
  Archive,
  Edit3,
  ExternalLink,
  Image,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Info,
} from "lucide-react";

const clusterData = {
  id: "1",
  title: "Dark mode doesn't persist after refresh",
  type: "bug",
  severity: 7.2,
  status: "open",
  summary:
    "Users across multiple subreddits are reporting that the dark mode preference resets every time they refresh the page or revisit the application. This is causing frustration, especially for users who work in low-light environments.",
  posts: [
    {
      id: "p1",
      title: "Dark mode resets every time I refresh - super annoying",
      author: "u/devuser123",
      subreddit: "r/webdev",
      upvotes: 89,
      comments: 23,
      time: "2h ago",
      content:
        "Every single time I open this app, I have to toggle dark mode on again. It's 2024, this should be basic functionality. Anyone else experiencing this?",
    },
    {
      id: "p2",
      title: "Theme preference not saved",
      author: "u/nightcoder",
      subreddit: "r/reactjs",
      upvotes: 45,
      comments: 12,
      time: "5h ago",
      content:
        "The theme setting doesn't persist. Checked localStorage and nothing is being saved. This is a regression from the last update.",
    },
    {
      id: "p3",
      title: "Dark mode bug still not fixed?",
      author: "u/accessibility_matters",
      subreddit: "r/webdev",
      upvotes: 67,
      comments: 8,
      time: "1d ago",
      content:
        "Reported this weeks ago. The dark mode preference still doesn't save. This is an accessibility issue for people with light sensitivity.",
    },
  ],
  topComments: [
    {
      id: "c1",
      author: "u/senior_dev",
      content:
        "This is likely a localStorage issue. They're probably not setting the key properly or it's getting cleared on navigation.",
      upvotes: 34,
    },
    {
      id: "c2",
      author: "u/ux_expert",
      content:
        "This should be a P0 bug. Users having to reconfigure preferences every session is terrible UX.",
      upvotes: 28,
    },
    {
      id: "c3",
      author: "u/frontend_ninja",
      content:
        "I looked at their code - they're using useState without useEffect to restore the saved preference. Easy fix.",
      upvotes: 45,
    },
  ],
  reproSteps: [
    "Open the application",
    "Toggle dark mode ON using the theme switch",
    "Refresh the page (Cmd/Ctrl + R)",
    "Observe: Theme resets to light mode",
  ],
  acceptanceCriteria: [
    "Dark mode preference persists after page refresh",
    "Preference survives browser close/reopen",
    "Theme is applied before first paint (no flash)",
    "Works across all browsers (Chrome, Firefox, Safari)",
  ],
  severityBreakdown: {
    impact: 8.0,
    frequency: 7.5,
    workaround: 6.0,
    userSentiment: 7.5,
  },
};

export default function ClusterDetailPage() {
  const [isEditing, setIsEditing] = useState(false);
  const [summary, setSummary] = useState(clusterData.summary);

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
                clusterData.type === "bug"
                  ? "bg-red-500/10 text-red-400"
                  : clusterData.type === "feature"
                  ? "bg-blue-500/10 text-blue-400"
                  : "bg-purple-500/10 text-purple-400"
              )}
            >
              <Bug className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">{clusterData.title}</h1>
              <div className="flex flex-wrap items-center gap-3 mt-2">
                <Badge variant="bug">{clusterData.type}</Badge>
                <span className="text-sm text-muted-foreground flex items-center gap-1">
                  <MessageSquare className="w-3.5 h-3.5" />
                  {clusterData.posts.length} posts
                </span>
                <span className="text-sm text-muted-foreground flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  2h ago
                </span>
              </div>
            </div>
          </div>

          <div
            className={cn(
              "px-6 py-3 rounded-xl text-2xl font-bold",
              clusterData.severity >= 7
                ? "bg-severity-critical/20 text-severity-critical"
                : clusterData.severity >= 5
                ? "bg-severity-medium/20 text-severity-medium"
                : "bg-severity-low/20 text-severity-low"
            )}
          >
            {clusterData.severity}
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
                    Posts ({clusterData.posts.length})
                  </TabsTrigger>
                  <TabsTrigger
                    value="comments"
                    className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent"
                  >
                    Top Comments ({clusterData.topComments.length})
                  </TabsTrigger>
                  <TabsTrigger
                    value="screenshots"
                    className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent"
                  >
                    Screenshots
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="posts" className="p-4 space-y-4">
                  {clusterData.posts.map((post, i) => (
                    <motion.div
                      key={post.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.1 }}
                      className="p-4 rounded-lg border bg-card"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <h4 className="font-medium">{post.title}</h4>
                          <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                            <span>{post.author}</span>
                            <span>•</span>
                            <span className="text-orange-400">{post.subreddit}</span>
                            <span>•</span>
                            <span>{post.time}</span>
                          </div>
                        </div>
                        <Button variant="ghost" size="icon">
                          <ExternalLink className="w-4 h-4" />
                        </Button>
                      </div>
                      <p className="text-sm text-muted-foreground mt-3 line-clamp-2">
                        {post.content}
                      </p>
                      <div className="flex items-center gap-4 mt-3 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <ThumbsUp className="w-3.5 h-3.5" />
                          {post.upvotes}
                        </span>
                        <span className="flex items-center gap-1">
                          <MessageSquare className="w-3.5 h-3.5" />
                          {post.comments}
                        </span>
                      </div>
                    </motion.div>
                  ))}
                </TabsContent>

                <TabsContent value="comments" className="p-4 space-y-4">
                  {clusterData.topComments.map((comment, i) => (
                    <motion.div
                      key={comment.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.1 }}
                      className="p-4 rounded-lg border bg-card"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">{comment.author}</span>
                        <span className="text-sm text-muted-foreground flex items-center gap-1">
                          <ThumbsUp className="w-3.5 h-3.5" />
                          {comment.upvotes}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground mt-2">
                        {comment.content}
                      </p>
                    </motion.div>
                  ))}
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
                  {clusterData.reproSteps.map((step, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-muted flex items-center justify-center text-sm font-medium flex-shrink-0">
                        {i + 1}
                      </span>
                      <span className="text-sm text-muted-foreground">{step}</span>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Acceptance Criteria</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  {clusterData.acceptanceCriteria.map((criteria, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                      <span className="text-sm text-muted-foreground">{criteria}</span>
                    </li>
                  ))}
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
              <Button className="w-full" size="lg">
                <Hammer className="w-4 h-4 mr-2" />
                Start Build Job
              </Button>
              <Button variant="outline" className="w-full">
                <Github className="w-4 h-4 mr-2" />
                Create GitHub Issue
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
              {Object.entries(clusterData.severityBreakdown).map(([key, value]) => (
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
                      animate={{ width: `${value * 10}%` }}
                      transition={{ duration: 0.5, delay: 0.2 }}
                      className={cn(
                        "h-full rounded-full",
                        value >= 7
                          ? "bg-severity-critical"
                          : value >= 5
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
