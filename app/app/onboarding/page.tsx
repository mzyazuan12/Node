"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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
} from "lucide-react";

const steps = [
  { id: 1, title: "Connect GitHub", icon: Github },
  { id: 2, title: "Pick Repository", icon: FolderGit },
  { id: 3, title: "Build Commands", icon: Terminal },
  { id: 4, title: "Reddit Sources", icon: Radio },
  { id: 5, title: "Finish", icon: Sparkles },
];

const mockRepos = [
  { id: "1", name: "my-saas-app", stars: 234, language: "TypeScript", updated: "2 days ago" },
  { id: "2", name: "landing-page", stars: 45, language: "JavaScript", updated: "1 week ago" },
  { id: "3", name: "api-backend", stars: 89, language: "Python", updated: "3 days ago" },
  { id: "4", name: "mobile-app", stars: 156, language: "TypeScript", updated: "5 hours ago" },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(1);
  const [githubConnected, setGithubConnected] = useState(false);
  const [selectedRepo, setSelectedRepo] = useState<string | null>(null);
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

  const progress = (currentStep / steps.length) * 100;

  const filteredRepos = mockRepos.filter((repo) =>
    repo.name.toLowerCase().includes(repoSearch.toLowerCase())
  );

  const handleConnectGithub = () => {
    setTimeout(() => setGithubConnected(true), 1000);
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

  const canProceed = () => {
    switch (currentStep) {
      case 1:
        return githubConnected;
      case 2:
        return selectedRepo !== null;
      case 3:
        return buildCommands.install && buildCommands.build;
      case 4:
        return subreddits.length > 0;
      case 5:
        return true;
      default:
        return false;
    }
  };

  const handleNext = () => {
    if (currentStep === 5) {
      router.push("/app/dashboard");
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
                  {!githubConnected ? (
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
                        <p className="text-sm text-muted-foreground">@johndoe</p>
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
                    {filteredRepos.map((repo) => (
                      <motion.div
                        key={repo.id}
                        className={cn(
                          "p-4 rounded-lg border cursor-pointer transition-all",
                          selectedRepo === repo.id
                            ? "border-primary bg-primary/5"
                            : "hover:border-muted-foreground/50"
                        )}
                        onClick={() => setSelectedRepo(repo.id)}
                        whileHover={{ scale: 1.01 }}
                        whileTap={{ scale: 0.99 }}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <FolderGit className="w-5 h-5 text-muted-foreground" />
                            <div>
                              <p className="font-medium">{repo.name}</p>
                              <p className="text-xs text-muted-foreground">
                                {repo.language} • Updated {repo.updated}
                              </p>
                            </div>
                          </div>
                          {selectedRepo === repo.id && (
                            <Check className="w-5 h-5 text-primary" />
                          )}
                        </div>
                      </motion.div>
                    ))}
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
                  description="Choose subreddits and keywords to monitor for feedback."
                >
                  <div className="space-y-6">
                    <div className="space-y-3">
                      <Label>Subreddits</Label>
                      <div className="flex gap-2">
                        <Input
                          placeholder="r/webdev"
                          value={subredditInput}
                          onChange={(e) => setSubredditInput(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && addSubreddit()}
                        />
                        <Button onClick={addSubreddit} size="icon">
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
                        {mockRepos.find((r) => r.id === selectedRepo)?.name || "my-saas-app"}
                      </p>
                    </div>
                    <div className="p-4 rounded-lg border bg-card">
                      <div className="flex items-center gap-3 mb-3">
                        <Radio className="w-5 h-5" />
                        <span className="font-medium">Monitoring</span>
                      </div>
                      <p className="text-muted-foreground">
                        {subreddits.length > 0
                          ? subreddits.map((s) => `r/${s}`).join(", ")
                          : "r/webdev, r/reactjs"}
                      </p>
                    </div>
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
            disabled={currentStep === 1}
          >
            <ChevronLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <Button onClick={handleNext} disabled={!canProceed()}>
            {currentStep === 5 ? "Go to Dashboard" : "Continue"}
            <ChevronRight className="w-4 h-4 ml-2" />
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
