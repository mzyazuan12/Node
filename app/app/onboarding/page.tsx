"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import {
  Github,
  Check,
  ChevronRight,
  ChevronLeft,
  Zap,
  FolderGit,
  Terminal,
  Radio,
  Sparkles,
  Search,
  Plus,
  X,
  Loader2,
} from "lucide-react";

const steps = [
  { id: 1, title: "Connect GitHub", icon: Github },
  { id: 2, title: "Pick Repository", icon: FolderGit },
  { id: 3, title: "Build Commands", icon: Terminal },
  { id: 4, title: "Reddit Sources", icon: Radio },
  { id: 5, title: "Finish", icon: Sparkles },
];

interface GitHubRepo {
  id: string;
  name: string;
  fullName: string;
  private: boolean;
  language?: string;
  stars: number;
  updatedAt: string;
}

interface IntegrationsStatus {
  github: {
    connected: boolean;
    username: string | null;
    connectedAt: string | null;
  };
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    }>
      <OnboardingContent />
    </Suspense>
  );
}

function OnboardingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [currentStep, setCurrentStep] = useState(1);
  const [githubConnected, setGithubConnected] = useState(false);
  const [githubUsername, setGithubUsername] = useState<string | null>(null);
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [reposLoading, setReposLoading] = useState(false);
  const [selectedRepo, setSelectedRepo] = useState<GitHubRepo | null>(null);
  const [repoSearch, setRepoSearch] = useState("");
  const [buildCommands, setBuildCommands] = useState({
    install: "npm install",
    build: "npm run build",
    test: "npm test",
  });
  const [subreddits, setSubreddits] = useState<string[]>([]);
  const [subredditInput, setSubredditInput] = useState("");
  const [keywords, setKeywords] = useState<string[]>([]);
  const [keywordInput, setKeywordInput] = useState("");
  const [threadUrls, setThreadUrls] = useState<string[]>([]);
  const [threadUrlInput, setThreadUrlInput] = useState("");
  const [creating, setCreating] = useState(false);
  const [statusLoading, setStatusLoading] = useState(true);

  const progress = (currentStep / steps.length) * 100;

  // Check GitHub connection status
  const checkStatus = useCallback(async () => {
    try {
      const response = await fetch('/api/integrations/status');
      const result = await response.json();
      if (result.success && result.data) {
        const status = result.data as IntegrationsStatus;
        setGithubConnected(status.github.connected);
        setGithubUsername(status.github.username);
        if (status.github.connected) {
          fetchRepos();
        }
      }
    } catch (error) {
      console.error('Failed to check status:', error);
    } finally {
      setStatusLoading(false);
    }
  }, []);

  // Fetch GitHub repos
  const fetchRepos = async () => {
    try {
      setReposLoading(true);
      const response = await fetch('/api/github/repos');
      const result = await response.json();
      if (result.success) {
        setRepos(result.data || []);
      }
    } catch (error) {
      console.error('Failed to fetch repos:', error);
    } finally {
      setReposLoading(false);
    }
  };

  // Check if returning from GitHub OAuth
  useEffect(() => {
    const githubStatus = searchParams.get('github');
    if (githubStatus === 'connected') {
      setGithubConnected(true);
      checkStatus();
    } else {
      checkStatus();
    }
  }, [searchParams, checkStatus]);

  const filteredRepos = repos.filter((repo) =>
    repo.name.toLowerCase().includes(repoSearch.toLowerCase())
  );

  const handleConnectGithub = async () => {
    try {
      const response = await fetch('/api/github/connect');
      const result = await response.json();
      if (result.success && result.data?.authUrl) {
        // Redirect to GitHub OAuth - will return to this page with ?github=connected
        window.location.href = result.data.authUrl;
      }
    } catch (error) {
      console.error('Failed to connect GitHub:', error);
    }
  };

  const addSubreddit = () => {
    if (subredditInput && !subreddits.includes(subredditInput)) {
      setSubreddits([...subreddits, subredditInput]);
      setSubredditInput("");
    }
  };

  const addKeyword = () => {
    if (keywordInput && !keywords.includes(keywordInput)) {
      setKeywords([...keywords, keywordInput]);
      setKeywordInput("");
    }
  };

  // Normalize and validate Reddit URL
  const normalizeRedditUrl = (url: string): string | null => {
    if (!url.includes('reddit.com')) return null;
    
    let normalized = url.trim().split('?')[0].replace(/\/+$/, '');
    normalized = normalized.replace(/^https?:\/\/(old\.|www\.|new\.)?reddit\.com/, 'https://reddit.com');
    
    // If URL already has /comments/, return as-is
    if (normalized.includes('/comments/')) return normalized;
    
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
    
    // Check if it's a valid Reddit URL pattern
    const hasSubredditPost = /\/r\/[^/]+\/[a-zA-Z0-9]+/.test(normalized);
    if (hasSubredditPost) return normalized;
    
    return null;
  };

  const addThreadUrl = () => {
    const normalized = normalizeRedditUrl(threadUrlInput);
    if (normalized && !threadUrls.includes(normalized)) {
      setThreadUrls([...threadUrls, normalized]);
      setThreadUrlInput("");
    }
  };

  const canProceed = () => {
    switch (currentStep) {
      case 1:
        return githubConnected;
      case 2:
        return selectedRepo !== null;
      case 3:
        return buildCommands.install && buildCommands.build;
      case 4:
        return true; // Reddit sources are optional for MVP
      case 5:
        return true;
      default:
        return false;
    }
  };

  const handleNext = async () => {
    if (currentStep === 5) {
      // Create the project
      try {
        setCreating(true);
        
        // Create project
        const projectRes = await fetch('/api/projects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: selectedRepo?.name || 'My Project',
            githubRepoUrl: selectedRepo ? `https://github.com/${selectedRepo.fullName}` : null,
            installCommand: buildCommands.install,
            buildCommand: buildCommands.build,
            testCommand: buildCommands.test,
          }),
        });
        
        const projectResult = await projectRes.json();
        
        if (projectResult.success && projectResult.data) {
          const projectId = projectResult.data.id;
          
          // Save Reddit sources if any
          if (subreddits.length > 0 || keywords.length > 0 || threadUrls.length > 0) {
            await fetch('/api/reddit/sources', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                projectId,
                subreddits,
                keywords,
                threadUrls,
              }),
            });
          }
          
          router.push("/app/dashboard");
        } else {
          alert('Failed to create project: ' + (projectResult.error || 'Unknown error'));
        }
      } catch (error) {
        console.error('Failed to create project:', error);
        alert('Failed to create project');
      } finally {
        setCreating(false);
      }
    } else {
      setCurrentStep((prev) => prev + 1);
    }
  };

  return (
    <div className="min-h-screen bg-background flex">
      <aside className="hidden lg:flex w-80 border-r bg-card/50 flex-col p-8">
        <div className="flex items-center gap-2 mb-12">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-red-600 flex items-center justify-center">
            <Zap className="w-6 h-6 text-white" />
          </div>
          <span className="font-bold text-xl">Node</span>
        </div>

        <div className="space-y-2">
          {steps.map((step, index) => {
            const isCompleted = currentStep > step.id;
            const isCurrent = currentStep === step.id;
            return (
              <div
                key={step.id}
                className={cn(
                  "flex items-center gap-4 p-3 rounded-lg transition-colors",
                  isCurrent && "bg-primary/10",
                  isCompleted && "text-muted-foreground"
                )}
              >
                <div
                  className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all",
                    isCompleted && "bg-primary border-primary",
                    isCurrent && "border-primary text-primary",
                    !isCompleted && !isCurrent && "border-muted-foreground/30"
                  )}
                >
                  {isCompleted ? (
                    <Check className="w-5 h-5 text-primary-foreground" />
                  ) : (
                    <step.icon className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Step {step.id}</p>
                  <p className={cn("font-medium", isCurrent && "text-foreground")}>
                    {step.title}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-auto">
          <Progress value={progress} className="h-2" />
          <p className="text-sm text-muted-foreground mt-2">
            {Math.round(progress)}% complete
          </p>
        </div>
      </aside>

      <main className="flex-1 flex flex-col">
        <div className="lg:hidden p-4 border-b">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500 to-red-600 flex items-center justify-center">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold">Node</span>
          </div>
          <Progress value={progress} className="h-2" />
          <p className="text-xs text-muted-foreground mt-2">
            Step {currentStep} of {steps.length}
          </p>
        </div>

        <div className="flex-1 flex items-center justify-center p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStep}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="w-full max-w-xl"
            >
              {currentStep === 1 && (
                <StepContent
                  title="Connect your GitHub account"
                  description="We'll use this to create pull requests on your behalf and access your repositories."
                >
                  {statusLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : !githubConnected ? (
                    <Button
                      size="lg"
                      variant="github"
                      className="w-full"
                      onClick={handleConnectGithub}
                    >
                      <Github className="w-5 h-5" />
                      Connect GitHub
                    </Button>
                  ) : (
                    <div className="flex items-center gap-3 p-4 rounded-lg bg-green-500/10 border border-green-500/20">
                      <div className="w-10 h-10 rounded-full bg-green-500 flex items-center justify-center">
                        <Check className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <p className="font-medium text-green-400">Connected</p>
                        <p className="text-sm text-muted-foreground">@{githubUsername || 'Unknown'}</p>
                      </div>
                    </div>
                  )}
                </StepContent>
              )}

              {currentStep === 2 && (
                <StepContent
                  title="Pick a repository"
                  description="Select the repository where you want to receive automated PRs."
                >
                  <div className="relative mb-4">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="Search repositories..."
                      value={repoSearch}
                      onChange={(e) => setRepoSearch(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {reposLoading ? (
                      <div className="flex items-center justify-center py-8">
                        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                      </div>
                    ) : filteredRepos.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        No repositories found
                      </div>
                    ) : (
                      filteredRepos.map((repo) => (
                        <motion.div
                          key={repo.id}
                          className={cn(
                            "p-4 rounded-lg border cursor-pointer transition-all",
                            selectedRepo?.id === repo.id
                              ? "border-primary bg-primary/5"
                              : "hover:border-muted-foreground/50"
                          )}
                          onClick={() => setSelectedRepo(repo)}
                          whileHover={{ scale: 1.01 }}
                          whileTap={{ scale: 0.99 }}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <FolderGit className="w-5 h-5 text-muted-foreground" />
                              <div>
                                <p className="font-medium">{repo.name}</p>
                                <p className="text-xs text-muted-foreground">
                                  {repo.language || 'Unknown'} • {repo.stars} ★ • Updated {repo.updatedAt}
                                </p>
                              </div>
                            </div>
                            {selectedRepo?.id === repo.id && (
                              <Check className="w-5 h-5 text-primary" />
                            )}
                          </div>
                        </motion.div>
                      ))
                    )}
                  </div>
                </StepContent>
              )}

              {currentStep === 3 && (
                <StepContent
                  title="Configure build commands"
                  description="We auto-detected these commands. Adjust if needed."
                >
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="install">Install command</Label>
                      <Input
                        id="install"
                        value={buildCommands.install}
                        onChange={(e) =>
                          setBuildCommands({ ...buildCommands, install: e.target.value })
                        }
                        className="font-mono"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="build">Build command</Label>
                      <Input
                        id="build"
                        value={buildCommands.build}
                        onChange={(e) =>
                          setBuildCommands({ ...buildCommands, build: e.target.value })
                        }
                        className="font-mono"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="test">Test command</Label>
                      <Input
                        id="test"
                        value={buildCommands.test}
                        onChange={(e) =>
                          setBuildCommands({ ...buildCommands, test: e.target.value })
                        }
                        className="font-mono"
                      />
                    </div>
                  </div>
                  <div className="mt-4 p-3 rounded-lg bg-muted/50 text-sm text-muted-foreground">
                    <Terminal className="w-4 h-4 inline mr-2" />
                    Detected from package.json
                  </div>
                </StepContent>
              )}

              {currentStep === 4 && (
                <StepContent
                  title="Add Reddit sources"
                  description="Paste Reddit thread URLs to ingest user feedback. You can also monitor subreddits."
                >
                  <div className="space-y-6">
                    {/* Thread URLs - Primary Method */}
                    <div className="space-y-3">
                      <Label>Thread URLs (recommended)</Label>
                      <p className="text-sm text-muted-foreground">
                        Paste any Reddit post URL to import feedback from that discussion.
                      </p>
                      <div className="flex gap-2">
                        <Input
                          placeholder="Paste any Reddit post URL..."
                          value={threadUrlInput}
                          onChange={(e) => setThreadUrlInput(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && addThreadUrl()}
                        />
                        <Button onClick={addThreadUrl} size="icon">
                          <Plus className="w-4 h-4" />
                        </Button>
                      </div>
                      <div className="space-y-2">
                        {threadUrls.map((url) => (
                          <div
                            key={url}
                            className="px-3 py-2 rounded-lg bg-reddit/10 border border-reddit/20 text-sm flex items-center gap-2"
                          >
                            <span className="truncate flex-1">{url}</span>
                            <button onClick={() => setThreadUrls(threadUrls.filter((u) => u !== url))}>
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-3">
                      <Label>Subreddits (optional, requires Reddit API)</Label>
                      <div className="flex gap-2">
                        <Input
                          placeholder="r/webdev"
                          value={subredditInput}
                          onChange={(e) => setSubredditInput(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && addSubreddit()}
                        />
                        <Button onClick={addSubreddit} size="icon" variant="secondary">
                          <Plus className="w-4 h-4" />
                        </Button>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {subreddits.map((sub) => (
                          <span
                            key={sub}
                            className="px-3 py-1 rounded-full bg-reddit/20 text-reddit text-sm flex items-center gap-2"
                          >
                            r/{sub}
                            <button onClick={() => setSubreddits(subreddits.filter((s) => s !== sub))}>
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-3">
                      <Label>Keywords (optional)</Label>
                      <div className="flex gap-2">
                        <Input
                          placeholder="bug, feature request, issue"
                          value={keywordInput}
                          onChange={(e) => setKeywordInput(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && addKeyword()}
                        />
                        <Button onClick={addKeyword} size="icon" variant="secondary">
                          <Plus className="w-4 h-4" />
                        </Button>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {keywords.map((kw) => (
                          <span
                            key={kw}
                            className="px-3 py-1 rounded-full bg-secondary text-secondary-foreground text-sm flex items-center gap-2"
                          >
                            {kw}
                            <button onClick={() => setKeywords(keywords.filter((k) => k !== kw))}>
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </StepContent>
              )}

              {currentStep === 5 && (
                <StepContent
                  title="You're all set!"
                  description="Node is now configured and ready to monitor feedback."
                >
                  <div className="space-y-4">
                    <div className="p-4 rounded-lg border bg-card">
                      <div className="flex items-center gap-3 mb-3">
                        <Github className="w-5 h-5" />
                        <span className="font-medium">Repository</span>
                      </div>
                      <p className="text-muted-foreground">
                        {selectedRepo?.fullName || selectedRepo?.name || "Not selected"}
                      </p>
                    </div>
                    <div className="p-4 rounded-lg border bg-card">
                      <div className="flex items-center gap-3 mb-3">
                        <Terminal className="w-5 h-5" />
                        <span className="font-medium">Build Commands</span>
                      </div>
                      <div className="text-sm text-muted-foreground font-mono space-y-1">
                        <p>Install: {buildCommands.install}</p>
                        <p>Build: {buildCommands.build}</p>
                        <p>Test: {buildCommands.test}</p>
                      </div>
                    </div>
                    {(subreddits.length > 0 || keywords.length > 0 || threadUrls.length > 0) && (
                      <div className="p-4 rounded-lg border bg-card">
                        <div className="flex items-center gap-3 mb-3">
                          <Radio className="w-5 h-5" />
                          <span className="font-medium">Reddit Sources</span>
                        </div>
                        <div className="text-muted-foreground space-y-1">
                          {threadUrls.length > 0 && (
                            <p>{threadUrls.length} thread{threadUrls.length > 1 ? 's' : ''} to ingest</p>
                          )}
                          {subreddits.length > 0 && (
                            <p>Subreddits: {subreddits.map((s) => `r/${s}`).join(", ")}</p>
                          )}
                          {keywords.length > 0 && (
                            <p>Keywords: {keywords.join(", ")}</p>
                          )}
                        </div>
                      </div>
                    )}
                    <motion.div
                      className="p-4 rounded-lg bg-gradient-to-r from-orange-500/10 to-red-500/10 border border-orange-500/20"
                      animate={{ scale: [1, 1.02, 1] }}
                      transition={{ repeat: Infinity, duration: 2 }}
                    >
                      <div className="flex items-center gap-3">
                        <Sparkles className="w-5 h-5 text-orange-400" />
                        <span className="text-orange-400 font-medium">
                          AI is ready to start clustering feedback
                        </span>
                      </div>
                    </motion.div>
                  </div>
                </StepContent>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="p-8 border-t flex justify-between">
          <Button
            variant="ghost"
            onClick={() => setCurrentStep((prev) => prev - 1)}
            disabled={currentStep === 1 || creating}
          >
            <ChevronLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <Button onClick={handleNext} disabled={!canProceed() || creating}>
            {creating ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Creating Project...
              </>
            ) : currentStep === 5 ? (
              "Create Project & Go to Dashboard"
            ) : (
              <>
                Continue
                <ChevronRight className="w-4 h-4 ml-2" />
              </>
            )}
          </Button>
        </div>
      </main>
    </div>
  );
}

function StepContent({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <h1 className="text-2xl font-bold mb-2">{title}</h1>
      <p className="text-muted-foreground mb-8">{description}</p>
      {children}
    </div>
  );
}
