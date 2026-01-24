"use client";

import { useState } from "react";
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
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  Github,
  Radio,
  CheckCircle2,
  Settings,
  ExternalLink,
  RefreshCw,
  Unplug,
  Plus,
} from "lucide-react";

const integrations = [
  {
    id: "github",
    name: "GitHub",
    description: "Connect your repositories for automated PR generation",
    icon: Github,
    connected: true,
    details: {
      account: "@johndoe",
      repos: ["my-saas-app", "landing-page"],
      connectedAt: "Jan 15, 2026",
    },
  },
  {
    id: "reddit",
    name: "Reddit",
    description: "Monitor subreddits for user feedback",
    icon: Radio,
    connected: true,
    details: {
      subreddits: ["r/webdev", "r/reactjs", "r/userexperience"],
      keywords: ["bug", "feature request", "issue"],
      connectedAt: "Jan 15, 2026",
    },
  },
];

export default function IntegrationsPage() {
  const [githubDialogOpen, setGithubDialogOpen] = useState(false);
  const [redditDialogOpen, setRedditDialogOpen] = useState(false);

  return (
    <div className="p-6 lg:p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Integrations</h1>
        <p className="text-muted-foreground">Connect and manage your external services</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {integrations.map((integration, i) => (
          <motion.div
            key={integration.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
          >
            <Card>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-4">
                    <div
                      className={cn(
                        "w-12 h-12 rounded-xl flex items-center justify-center",
                        integration.id === "github"
                          ? "bg-github text-white"
                          : "bg-reddit text-white"
                      )}
                    >
                      <integration.icon className="w-6 h-6" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">{integration.name}</CardTitle>
                      <CardDescription>{integration.description}</CardDescription>
                    </div>
                  </div>
                  {integration.connected && (
                    <div className="flex items-center gap-1 text-green-400 text-sm">
                      <CheckCircle2 className="w-4 h-4" />
                      Connected
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {integration.connected ? (
                  <div className="space-y-4">
                    {integration.id === "github" && (
                      <>
                        <div className="p-3 rounded-lg bg-muted/50">
                          <p className="text-sm text-muted-foreground mb-1">Account</p>
                          <p className="font-medium">{integration.details.account}</p>
                        </div>
                        <div className="p-3 rounded-lg bg-muted/50">
                          <p className="text-sm text-muted-foreground mb-2">Repositories</p>
                          <div className="flex flex-wrap gap-2">
                            {integration.details.repos?.map((repo) => (
                              <span
                                key={repo}
                                className="px-2 py-1 rounded bg-secondary text-sm"
                              >
                                {repo}
                              </span>
                            ))}
                          </div>
                        </div>
                      </>
                    )}
                    {integration.id === "reddit" && (
                      <>
                        <div className="p-3 rounded-lg bg-muted/50">
                          <p className="text-sm text-muted-foreground mb-2">Subreddits</p>
                          <div className="flex flex-wrap gap-2">
                            {integration.details.subreddits?.map((sub) => (
                              <span
                                key={sub}
                                className="px-2 py-1 rounded bg-reddit/20 text-reddit text-sm"
                              >
                                {sub}
                              </span>
                            ))}
                          </div>
                        </div>
                        <div className="p-3 rounded-lg bg-muted/50">
                          <p className="text-sm text-muted-foreground mb-2">Keywords</p>
                          <div className="flex flex-wrap gap-2">
                            {integration.details.keywords?.map((kw) => (
                              <span
                                key={kw}
                                className="px-2 py-1 rounded bg-secondary text-sm"
                              >
                                {kw}
                              </span>
                            ))}
                          </div>
                        </div>
                      </>
                    )}
                    <div className="flex items-center gap-2 pt-2">
                      <Dialog
                        open={
                          integration.id === "github"
                            ? githubDialogOpen
                            : redditDialogOpen
                        }
                        onOpenChange={
                          integration.id === "github"
                            ? setGithubDialogOpen
                            : setRedditDialogOpen
                        }
                      >
                        <DialogTrigger asChild>
                          <Button variant="outline" size="sm">
                            <Settings className="w-4 h-4 mr-2" />
                            Configure
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Configure {integration.name}</DialogTitle>
                            <DialogDescription>
                              Update your {integration.name} integration settings
                            </DialogDescription>
                          </DialogHeader>
                          {integration.id === "github" && (
                            <div className="space-y-4 py-4">
                              <div className="space-y-2">
                                <Label>Connected Account</Label>
                                <div className="flex items-center gap-2">
                                  <Input value="@johndoe" disabled />
                                  <Button variant="outline" size="icon">
                                    <RefreshCw className="w-4 h-4" />
                                  </Button>
                                </div>
                              </div>
                              <div className="space-y-2">
                                <Label>Add Repository</Label>
                                <div className="flex items-center gap-2">
                                  <Input placeholder="repository-name" />
                                  <Button size="icon">
                                    <Plus className="w-4 h-4" />
                                  </Button>
                                </div>
                              </div>
                            </div>
                          )}
                          {integration.id === "reddit" && (
                            <div className="space-y-4 py-4">
                              <div className="space-y-2">
                                <Label>Add Subreddit</Label>
                                <div className="flex items-center gap-2">
                                  <Input placeholder="r/subreddit" />
                                  <Button size="icon">
                                    <Plus className="w-4 h-4" />
                                  </Button>
                                </div>
                              </div>
                              <div className="space-y-2">
                                <Label>Add Keyword</Label>
                                <div className="flex items-center gap-2">
                                  <Input placeholder="keyword" />
                                  <Button size="icon" variant="secondary">
                                    <Plus className="w-4 h-4" />
                                  </Button>
                                </div>
                              </div>
                            </div>
                          )}
                          <DialogFooter>
                            <Button variant="outline" onClick={() => {
                              setGithubDialogOpen(false);
                              setRedditDialogOpen(false);
                            }}>
                              Cancel
                            </Button>
                            <Button onClick={() => {
                              setGithubDialogOpen(false);
                              setRedditDialogOpen(false);
                            }}>
                              Save Changes
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                      <Button variant="ghost" size="sm" className="text-destructive">
                        <Unplug className="w-4 h-4 mr-2" />
                        Disconnect
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Connected on {integration.details.connectedAt}
                    </p>
                  </div>
                ) : (
                  <Button className="w-full">
                    Connect {integration.name}
                  </Button>
                )}
              </CardContent>
            </Card>
          </motion.div>
        ))}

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
