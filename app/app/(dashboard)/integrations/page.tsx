"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useProjects } from "@/lib/contexts/project-context";
import {
  Github,
  CheckCircle2,
  Settings,
  Plus,
  Loader2,
  Link as LinkIcon,
  Play,
  X,
} from "lucide-react";

interface IntegrationsStatus {
  github: {
    connected: boolean;
    username: string | null;
    connectedAt: string | null;
  };
  reddit: {
    configured: boolean;
    sourcesCount: number;
  };
}

interface RedditSource {
  id: string;
  projectId: string;
  subreddits: string[];
  keywords: string[];
  threadUrls: string[];
  lastSyncedAt: string | null;
}

interface GitHubRepo {
  id: string;
  name: string;
  fullName: string;
  private: boolean;
  language?: string;
  stars: number;
  updatedAt: string;
}

export default function IntegrationsPage() {
  const [status, setStatus] = useState<IntegrationsStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [githubDialogOpen, setGithubDialogOpen] = useState(false);
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [reposLoading, setReposLoading] = useState(false);
  const [redditSources, setRedditSources] = useState<RedditSource | null>(null);
  const [newThreadUrl, setNewThreadUrl] = useState("");
  const [newSubreddit, setNewSubreddit] = useState("");
  const [newKeyword, setNewKeyword] = useState("");
  const [saving, setSaving] = useState(false);
  const [ingesting, setIngesting] = useState(false);
  const [ingestingUrl, setIngestingUrl] = useState<string | null>(null);

  const { selectedProjectId, refreshProjects } = useProjects();

  // Fetch integration status
  const fetchStatus = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/integrations/status');
      const result = await response.json();
      if (result.success) {
        setStatus(result.data);
      }
    } catch (error) {
      console.error('Failed to fetch integration status:', error);
    } finally {
      setLoading(false);
    }
  };

  // Fetch GitHub repos
  const fetchRepos = async () => {
    if (!status?.github.connected) return;
    try {
      setReposLoading(true);
      const response = await fetch('/api/github/repos');
      const result = await response.json();
      if (result.success) {
        setRepos(result.data);
      }
    } catch (error) {
      console.error('Failed to fetch repos:', error);
    } finally {
      setReposLoading(false);
    }
  };

  // Fetch Reddit sources for current project
  const fetchRedditSources = async () => {
    if (!selectedProjectId) return;
    try {
      const response = await fetch(`/api/reddit/sources?projectId=${selectedProjectId}`);
      const result = await response.json();
      if (result.success) {
        setRedditSources(result.data);
      }
    } catch (error) {
      console.error('Failed to fetch Reddit sources:', error);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  useEffect(() => {
    if (status?.github.connected) {
      fetchRepos();
    }
  }, [status?.github.connected]);

  useEffect(() => {
    if (selectedProjectId) {
      fetchRedditSources();
    }
  }, [selectedProjectId]);

  // Create project from GitHub repo
  const createProjectFromRepo = async (repo: GitHubRepo) => {
    try {
      setSaving(true);
      const response = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: repo.name,
          githubRepoUrl: `https://github.com/${repo.fullName}`,
        }),
      });
      const result = await response.json();
      if (result.success) {
        await refreshProjects();
        setGithubDialogOpen(false);
      }
    } catch (error) {
      console.error('Failed to create project:', error);
    } finally {
      setSaving(false);
    }
  };

  // Save Reddit sources
  const saveRedditSources = async (sources: Partial<RedditSource>) => {
    if (!selectedProjectId) return;
    try {
      setSaving(true);
      const response = await fetch('/api/reddit/sources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: selectedProjectId,
          subreddits: sources.subreddits || redditSources?.subreddits || [],
          keywords: sources.keywords || redditSources?.keywords || [],
          threadUrls: sources.threadUrls || redditSources?.threadUrls || [],
        }),
      });
      const result = await response.json();
      if (result.success) {
        setRedditSources(result.data);
      }
    } catch (error) {
      console.error('Failed to save Reddit sources:', error);
    } finally {
      setSaving(false);
    }
  };

  // Normalize Reddit URL - auto-add /comments/ if needed
  const normalizeUrl = (url: string): string => {
    let normalized = url.trim().split('?')[0].replace(/\/+$/, '');
    normalized = normalized.replace(/^https?:\/\/(old\.|www\.|new\.)?reddit\.com/, 'https://reddit.com');
    
    // If URL already has /comments/, return as-is
    if (normalized.includes('/comments/')) {
      return normalized;
    }
    
    // Handle share links: /r/subreddit/s/postId
    const shareMatch = normalized.match(/\/r\/([^/]+)\/s\/([a-zA-Z0-9]+)/);
    if (shareMatch) {
      const [, subreddit, postId] = shareMatch;
      return `https://reddit.com/r/${subreddit}/comments/${postId}`;
    }
    
    // Handle direct post URLs: /r/subreddit/postId
    const directMatch = normalized.match(/\/r\/([^/]+)\/([a-zA-Z0-9]{5,10})$/);
    if (directMatch) {
      const [, subreddit, postId] = directMatch;
      return `https://reddit.com/r/${subreddit}/comments/${postId}`;
    }
    
    return normalized;
  };

  // Validate Reddit URL
  const isValidUrl = (url: string): boolean => {
    if (!url.includes('reddit.com')) return false;
    const hasComments = url.includes('/comments/');
    const hasSubredditPost = /\/r\/[^/]+\/[a-zA-Z0-9]+/.test(url);
    const hasShareLink = /\/r\/[^/]+\/s\/[a-zA-Z0-9]+/.test(url);
    return hasComments || hasSubredditPost || hasShareLink;
  };

  // Add thread URL
  const addThreadUrl = async () => {
    if (!newThreadUrl.trim() || !isValidUrl(newThreadUrl.trim())) {
      if (newThreadUrl.trim() && !isValidUrl(newThreadUrl.trim())) {
        alert('Please enter a valid Reddit post URL (e.g., https://reddit.com/r/subreddit/comments/abc123 or https://reddit.com/r/subreddit/abc123)');
      }
      return;
    }
    // Normalize the URL before saving
    const normalizedUrl = normalizeUrl(newThreadUrl.trim());
    const urls = [...(redditSources?.threadUrls || []), normalizedUrl];
    await saveRedditSources({ threadUrls: urls });
    setNewThreadUrl("");
  };

  // Remove thread URL
  const removeThreadUrl = async (url: string) => {
    const urls = (redditSources?.threadUrls || []).filter(u => u !== url);
    await saveRedditSources({ threadUrls: urls });
  };

  // Ingest a specific thread URL (resync mode removes deleted comments)
  const ingestThreadUrl = async (url: string) => {
    if (!selectedProjectId) return;
    try {
      setIngesting(true);
      setIngestingUrl(url);
      const response = await fetch('/api/reddit/ingest-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: selectedProjectId,
          url: url,
          maxComments: 500,
          runClustering: true,
          resync: true, // Enable resync to remove deleted comments
        }),
      });
      const result = await response.json();
      if (result.success) {
        const { postsIngested, commentsIngested, clustersGenerated, postTitle, postAuthor } = result.data;
        let message = `✓ Successfully ingested!\n\n`;
        if (postTitle) {
          message += `📝 "${postTitle}"\n`;
          message += `👤 by u/${postAuthor || 'unknown'}\n\n`;
        }
        message += `📊 Results:\n`;
        message += `• ${postsIngested} post\n`;
        message += `• ${commentsIngested} comment${commentsIngested !== 1 ? 's' : ''}\n`;
        if (clustersGenerated > 0) {
          message += `• ${clustersGenerated} feedback cluster${clustersGenerated !== 1 ? 's' : ''} generated`;
        }
        alert(message);
        // Refresh sources to update UI
        await fetchRedditSources();
      } else {
        alert(`Failed to ingest: ${result.error}`);
      }
    } catch (error) {
      console.error('Failed to ingest thread:', error);
      alert('Failed to ingest thread. Check console for details.');
    } finally {
      setIngesting(false);
      setIngestingUrl(null);
    }
  };

  // Add subreddit
  const addSubreddit = async () => {
    if (!newSubreddit.trim()) return;
    const sub = newSubreddit.replace(/^r\//, '').trim();
    const subs = [...(redditSources?.subreddits || []), sub];
    await saveRedditSources({ subreddits: subs });
    setNewSubreddit("");
  };

  // Remove subreddit
  const removeSubreddit = async (sub: string) => {
    const subs = (redditSources?.subreddits || []).filter(s => s !== sub);
    await saveRedditSources({ subreddits: subs });
  };

  // Add keyword
  const addKeyword = async () => {
    if (!newKeyword.trim()) return;
    const kws = [...(redditSources?.keywords || []), newKeyword.trim()];
    await saveRedditSources({ keywords: kws });
    setNewKeyword("");
  };

  // Remove keyword
  const removeKeyword = async (kw: string) => {
    const kws = (redditSources?.keywords || []).filter(k => k !== kw);
    await saveRedditSources({ keywords: kws });
  };

  // Connect GitHub
  const connectGitHub = async () => {
    try {
      const response = await fetch('/api/github/connect');
      const result = await response.json();
      if (result.success && result.data?.authUrl) {
        window.location.href = result.data.authUrl;
      } else {
        console.error('Failed to get GitHub auth URL:', result.error);
        alert('Failed to connect to GitHub. Please try again.');
      }
    } catch (error) {
      console.error('Failed to start GitHub OAuth:', error);
      alert('Failed to connect to GitHub. Please try again.');
    }
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return 'Unknown';
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  if (loading) {
    return (
      <div className="p-6 lg:p-8 flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Integrations</h1>
        <p className="text-muted-foreground">Connect and manage your external services</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* GitHub Integration */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0 }}
        >
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-[#24292e] text-white flex items-center justify-center">
                    <Github className="w-6 h-6" />
                  </div>
                  <div>
                    <CardTitle className="text-lg">GitHub</CardTitle>
                    <CardDescription>Connect your repositories for automated PR generation</CardDescription>
                  </div>
                </div>
                {status?.github.connected && (
                  <div className="flex items-center gap-1 text-green-400 text-sm">
                    <CheckCircle2 className="w-4 h-4" />
                    Connected
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {status?.github.connected ? (
                <div className="space-y-4">
                  <div className="p-3 rounded-lg bg-muted/50">
                    <p className="text-sm text-muted-foreground mb-1">Account</p>
                    <p className="font-medium">@{status.github.username}</p>
                  </div>

                  <div className="flex items-center gap-2 pt-2">
                    <Dialog open={githubDialogOpen} onOpenChange={setGithubDialogOpen}>
                      <DialogTrigger asChild>
                        <Button variant="outline" size="sm" onClick={fetchRepos}>
                          <Settings className="w-4 h-4 mr-2" />
                          Configure
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-lg">
                        <DialogHeader>
                          <DialogTitle>Configure GitHub</DialogTitle>
                          <DialogDescription>
                            Select a repository to create a project
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4 py-4 max-h-[400px] overflow-y-auto">
                          {reposLoading ? (
                            <div className="flex items-center justify-center py-8">
                              <Loader2 className="w-6 h-6 animate-spin" />
                            </div>
                          ) : repos.length === 0 ? (
                            <p className="text-center text-muted-foreground py-8">
                              No repositories found
                            </p>
                          ) : (
                            repos.map(repo => (
                              <div
                                key={repo.id}
                                className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors"
                              >
                                <div>
                                  <p className="font-medium">{repo.name}</p>
                                  <p className="text-sm text-muted-foreground">
                                    {repo.language || 'Unknown'} • {repo.stars} ★ • {repo.updatedAt}
                                  </p>
                                </div>
                                <Button
                                  size="sm"
                                  onClick={() => createProjectFromRepo(repo)}
                                  disabled={saving}
                                >
                                  {saving ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : (
                                    <Plus className="w-4 h-4 mr-1" />
                                  )}
                                  Add
                                </Button>
                              </div>
                            ))
                          )}
                        </div>
                      </DialogContent>
                    </Dialog>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Connected on {formatDate(status.github.connectedAt)}
                  </p>
                </div>
              ) : (
                <Button className="w-full" onClick={connectGitHub}>
                  <Github className="w-4 h-4 mr-2" />
                  Connect GitHub
                </Button>
              )}
            </CardContent>
          </Card>
        </motion.div>

        {/* Reddit Integration */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-[#FF4500] text-white flex items-center justify-center">
                      <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm5.01 4.744c.688 0 1.25.561 1.25 1.249a1.25 1.25 0 0 1-2.498.056l-2.597-.547-.8 3.747c1.824.07 3.48.632 4.674 1.488.308-.309.73-.491 1.207-.491.968 0 1.754.786 1.754 1.754 0 .716-.435 1.333-1.01 1.614a3.111 3.111 0 0 1 .042.52c0 2.694-3.13 4.87-7.004 4.87-3.874 0-7.004-2.176-7.004-4.87 0-.183.015-.366.043-.534A1.748 1.748 0 0 1 4.028 12c0-.968.786-1.754 1.754-1.754.463 0 .898.196 1.207.49 1.207-.883 2.878-1.43 4.744-1.487l.885-4.182a.342.342 0 0 1 .14-.197.35.35 0 0 1 .238-.042l2.906.617a1.214 1.214 0 0 1 1.108-.701zM9.25 12C8.561 12 8 12.562 8 13.25c0 .687.561 1.248 1.25 1.248.687 0 1.248-.561 1.248-1.249 0-.688-.561-1.249-1.249-1.249zm5.5 0c-.687 0-1.248.561-1.248 1.25 0 .687.561 1.248 1.249 1.248.688 0 1.249-.561 1.249-1.249 0-.687-.562-1.249-1.25-1.249zm-5.466 3.99a.327.327 0 0 0-.231.094.33.33 0 0 0 0 .463c.842.842 2.484.913 2.961.913.477 0 2.105-.056 2.961-.913a.361.361 0 0 0 .029-.463.33.33 0 0 0-.464 0c-.547.533-1.684.73-2.512.73-.828 0-1.979-.196-2.512-.73a.326.326 0 0 0-.232-.095z"/>
                      </svg>
                    </div>
                  <div>
                    <CardTitle className="text-lg">Reddit</CardTitle>
                    <CardDescription>Monitor subreddits and threads for user feedback</CardDescription>
                  </div>
                </div>
                {(redditSources?.threadUrls?.length || 0) > 0 && (
                  <div className="flex items-center gap-1 text-green-400 text-sm">
                    <CheckCircle2 className="w-4 h-4" />
                    Configured
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {!selectedProjectId ? (
                <div className="text-center py-4 text-muted-foreground">
                  <p>Select a project first to configure Reddit sources</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Thread URLs Section */}
                  <div className="p-3 rounded-lg bg-muted/50">
                    <p className="text-sm text-muted-foreground mb-2">Thread URLs</p>
                    <div className="space-y-2 mb-3">
                      {(redditSources?.threadUrls || []).length === 0 ? (
                        <p className="text-sm text-muted-foreground italic">No threads added yet</p>
                      ) : (
                        (redditSources?.threadUrls || []).map((url, i) => (
                          <div key={i} className="flex items-center gap-2 p-2 bg-background rounded border">
                            <LinkIcon className="w-3 h-3 text-muted-foreground flex-shrink-0" />
                            <span className="text-sm truncate flex-1">{url}</span>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-6 w-6"
                              onClick={() => ingestThreadUrl(url)}
                              disabled={ingesting}
                            >
                              {ingestingUrl === url ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Play className="w-3 h-3" />
                              )}
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-6 w-6 text-destructive"
                              onClick={() => removeThreadUrl(url)}
                              disabled={saving}
                            >
                              <X className="w-3 h-3" />
                            </Button>
                          </div>
                        ))
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        placeholder="Paste any Reddit post URL..."
                        value={newThreadUrl}
                        onChange={(e) => setNewThreadUrl(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && addThreadUrl()}
                      />
                      <Button size="icon" onClick={addThreadUrl} disabled={saving || !newThreadUrl.trim()}>
                        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                      </Button>
                    </div>
                  </div>

                  {/* Subreddits Section */}
                  <div className="p-3 rounded-lg bg-muted/50">
                    <p className="text-sm text-muted-foreground mb-2">Subreddits (requires Reddit API)</p>
                    <div className="flex flex-wrap gap-2 mb-3">
                      {(redditSources?.subreddits || []).length === 0 ? (
                        <span className="text-sm text-muted-foreground italic">None</span>
                      ) : (
                        (redditSources?.subreddits || []).map((sub) => (
                          <span
                            key={sub}
                            className="px-2 py-1 rounded bg-[#FF4500]/20 text-[#FF4500] text-sm flex items-center gap-1"
                          >
                            r/{sub}
                            <button onClick={() => removeSubreddit(sub)} className="hover:text-white">
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        placeholder="webdev"
                        value={newSubreddit}
                        onChange={(e) => setNewSubreddit(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && addSubreddit()}
                      />
                      <Button size="icon" onClick={addSubreddit} disabled={saving || !newSubreddit.trim()}>
                        <Plus className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Keywords Section */}
                  <div className="p-3 rounded-lg bg-muted/50">
                    <p className="text-sm text-muted-foreground mb-2">Keywords</p>
                    <div className="flex flex-wrap gap-2 mb-3">
                      {(redditSources?.keywords || []).length === 0 ? (
                        <span className="text-sm text-muted-foreground italic">None</span>
                      ) : (
                        (redditSources?.keywords || []).map((kw) => (
                          <span
                            key={kw}
                            className="px-2 py-1 rounded bg-secondary text-sm flex items-center gap-1"
                          >
                            {kw}
                            <button onClick={() => removeKeyword(kw)} className="hover:text-white">
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        placeholder="bug, feature request"
                        value={newKeyword}
                        onChange={(e) => setNewKeyword(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && addKeyword()}
                      />
                      <Button size="icon" variant="secondary" onClick={addKeyword} disabled={saving || !newKeyword.trim()}>
                        <Plus className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  {redditSources?.lastSyncedAt && (
                    <p className="text-xs text-muted-foreground">
                      Last synced: {formatDate(redditSources.lastSyncedAt)}
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>

        {/* Coming Soon Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center mb-4">
                <Plus className="w-6 h-6 text-muted-foreground" />
              </div>
              <h3 className="font-medium mb-1">More integrations coming soon</h3>
              <p className="text-sm text-muted-foreground text-center">
                Discord, Jira, Linear, and more
              </p>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
