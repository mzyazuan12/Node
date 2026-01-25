"use client";

/**
 * Scroll-hijacking "See it in action" section
 * Locks vertical scroll when in view and uses wheel to animate progress
 */

import { useRef, useState, useEffect, useCallback } from "react";
import { motion, useMotionValue, useTransform, MotionValue } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ArrowUp,
  ArrowDown,
  MessageCircle,
  Share,
  Bookmark,
  Search,
  Sparkles,
  PenTool,
  TestTube,
  CheckCircle2,
  GitPullRequest,
  Rocket,
  Layers,
  Hammer,
  Clock,
  Bug,
  TrendingUp,
  ArrowUpRight,
  Palette,
  RefreshCw,
  type LucideIcon,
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

interface LogEntry {
  time: string;
  icon: LucideIcon;
  text: string;
  color: string;
  highlight?: boolean;
}

const MOCK_LOGS: LogEntry[] = [
  { time: "10:42:01", icon: Search, text: "Analyzing Reddit cluster...", color: "text-orange-500" },
  { time: "10:42:05", icon: Sparkles, text: "Generating implementation plan...", color: "text-orange-500" },
  { time: "10:42:12", icon: PenTool, text: "AI Coding: modifying components/ui/theme-provider.tsx", color: "text-orange-500" },
  { time: "10:42:18", icon: TestTube, text: "Running verification tests...", color: "text-yellow-400" },
  { time: "10:42:25", icon: CheckCircle2, text: "Tests passed", color: "text-green-400" },
  { time: "10:42:28", icon: GitPullRequest, text: "Opening pull request...", color: "text-orange-500" },
  { time: "10:42:32", icon: CheckCircle2, text: "PR #127 created successfully", color: "text-green-400" },
  { time: "10:42:35", icon: CheckCircle2, text: "PR ready to merge", color: "text-green-400", highlight: true },
  { time: "10:42:40", icon: Rocket, text: "Deploying to production...", color: "text-blue-400" },
  { time: "10:42:55", icon: CheckCircle2, text: "Deployment complete!", color: "text-green-400", highlight: true },
];

export function SeeItInActionSection() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isLocked, setIsLocked] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [logIndex, setLogIndex] = useState(0);
  const [showDashboard, setShowDashboard] = useState(false);

  const progress = useMotionValue(0);

  const titleOpacity = useTransform(progress, [0, 0.15, 0.25], [1, 1, 0]);
  const titleScale = useTransform(progress, [0, 0.3], [1, 5]);

  const screenOpacity = useTransform(progress, [0.2, 0.3], [0, 1]);
  const screenScale = useTransform(progress, [0.2, 0.35], [0.5, 1]);

  const orangeGradientProgress = useTransform(progress, [0.25, 0.45], [0, 100]);
  
  const redditOpacity = useTransform(progress, [0.35, 0.42], [0, 1]);
  const redditY = useTransform(progress, [0.35, 0.42], [100, 0]);

  const pipelineOpacity = useTransform(progress, [0.45, 0.5], [0, 1]);
  const pipelineProgress = useTransform(progress, [0.5, 0.65], [0, 100]);

  const logsOpacity = useTransform(progress, [0.55, 0.6], [0, 1]);
  
  const bgWhiteProgress = useTransform(progress, [0.85, 0.92], [0, 1]);
  const dashboardOpacity = useTransform(progress, [0.88, 0.95], [0, 1]);
  const dashboardScale = useTransform(progress, [0.88, 0.98], [0.8, 1]);

  useEffect(() => {
    const unsubscribe = progress.on("change", (latest) => {
      if (latest > 0.6 && latest < 0.85) {
        const logProgress = (latest - 0.6) / 0.25;
        const newIndex = Math.min(Math.floor(logProgress * MOCK_LOGS.length * 1.2), MOCK_LOGS.length);
        setLogIndex(newIndex);
      } else if (latest >= 0.85) {
        setLogIndex(MOCK_LOGS.length);
      } else {
        setLogIndex(0);
      }

      setShowDashboard(latest > 0.88);
      setIsComplete(latest >= 1);
    });

    return unsubscribe;
  }, [progress]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry.isIntersecting && entry.intersectionRatio > 0.5) {
          if (!isComplete) {
            setIsLocked(true);
          }
        } else if (!entry.isIntersecting) {
          if (progress.get() === 0) {
            setIsLocked(false);
          }
        }
      },
      { threshold: [0, 0.5, 1] }
    );

    observer.observe(container);
    return () => observer.disconnect();
  }, [isComplete, progress]);

  const handleWheel = useCallback((e: WheelEvent) => {
    if (!isLocked) return;

    e.preventDefault();

    const delta = e.deltaY;
    const sensitivity = 0.0008;
    const newProgress = Math.max(0, Math.min(1, progress.get() + delta * sensitivity));

    if (newProgress <= 0 && delta < 0) {
      setIsLocked(false);
      progress.set(0);
      return;
    }

    if (newProgress >= 1 && delta > 0) {
      setIsLocked(false);
      setIsComplete(true);
      progress.set(1);
      return;
    }

    progress.set(newProgress);
  }, [isLocked, progress]);

  useEffect(() => {
    if (isLocked) {
      document.body.style.overflow = "hidden";
      window.addEventListener("wheel", handleWheel, { passive: false });
    } else {
      document.body.style.overflow = "";
    }

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("wheel", handleWheel);
    };
  }, [isLocked, handleWheel]);

  useEffect(() => {
    const handleScroll = () => {
      const container = containerRef.current;
      if (!container || isLocked) return;

      const rect = container.getBoundingClientRect();
      
      if (isComplete && rect.top >= 0) {
        setIsComplete(false);
        progress.set(1);
        setIsLocked(true);
      }
      
      if (!isComplete && rect.top <= window.innerHeight * 0.5 && rect.bottom > 0) {
        if (progress.get() === 0) {
          setIsLocked(true);
        }
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [isComplete, isLocked, progress]);

  return (
    <section ref={containerRef} className="relative z-30 bg-black">
      <div className="h-screen w-full overflow-hidden flex items-center justify-center relative">
        <motion.div 
          className="absolute inset-0 bg-black z-0"
          style={{ 
            opacity: useTransform(bgWhiteProgress, [0, 1], [1, 0]) 
          }}
        />
        <motion.div 
          className="absolute inset-0 bg-white z-0"
          style={{ opacity: bgWhiteProgress }}
        />

        <motion.div
          className="absolute inset-0 flex items-center justify-center z-50 pointer-events-none"
          style={{ opacity: titleOpacity, scale: titleScale }}
        >
          <h2 className="text-6xl md:text-8xl font-bold text-white tracking-tighter">
            See it in action
          </h2>
        </motion.div>

        <motion.div
          className="relative w-full max-w-5xl px-4 z-20"
          style={{ 
            opacity: screenOpacity, 
            scale: screenScale
          }}
        >
          <div className="relative rounded-2xl border-4 border-white/10 bg-black overflow-hidden shadow-[0_0_50px_rgba(0,0,0,0.5)]">
            <motion.div
              className="absolute inset-0 pointer-events-none z-10"
              style={{
                background: useTransform(
                  orangeGradientProgress,
                  [0, 50, 100],
                  [
                    "linear-gradient(90deg, rgba(249,115,22,0.4) 0%, transparent 20%)",
                    "linear-gradient(90deg, rgba(249,115,22,0.2) 0%, rgba(249,115,22,0.1) 50%, transparent 100%)",
                    "linear-gradient(90deg, transparent 0%, transparent 100%)",
                  ]
                ),
              }}
            />

            <div className="p-3 border-b border-white/10 flex items-center gap-3 bg-[#0a0a0a]">
              <div className="flex gap-1.5">
                <div className="w-3 h-3 rounded-full bg-[#ff5f57]" />
                <div className="w-3 h-3 rounded-full bg-[#febc2e]" />
                <div className="w-3 h-3 rounded-full bg-[#28c840]" />
              </div>
              <div className="flex-1 text-center">
                <div className="inline-block px-4 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] text-white/40 font-mono">
                  node-platform.io
                </div>
              </div>
            </div>

            <div className="h-[70vh] bg-black p-4 md:p-8 relative overflow-hidden">
              <motion.div 
                style={{ opacity: redditOpacity, y: redditY }} 
                className="max-w-2xl mx-auto relative z-10"
              >
                <RedditPost />
              </motion.div>

              <motion.div
                style={{ opacity: pipelineOpacity }}
                className="absolute left-1/2 top-[240px] md:top-[280px] -translate-x-1/2 z-20"
              >
                <PipelineConnector progress={pipelineProgress} />
              </motion.div>

              <motion.div
                style={{ opacity: logsOpacity }}
                className="absolute left-1/2 top-[380px] md:top-[420px] -translate-x-1/2 w-full max-w-xl px-4 z-20"
              >
                <BuildLogsTerminal logs={MOCK_LOGS.slice(0, logIndex)} totalLogs={MOCK_LOGS.length} />
              </motion.div>

              {showDashboard && (
                <motion.div
                  style={{ opacity: dashboardOpacity, scale: dashboardScale }}
                  className="absolute inset-0 bg-black overflow-hidden z-30"
                >
                  <DashboardShowcase />
                </motion.div>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

function RedditPost() {
  return (
    <div className="bg-[#1a1a1b] rounded-md border border-[#343536] overflow-hidden shadow-2xl">
      <div className="flex">
        <div className="w-10 bg-[#161617] flex flex-col items-center py-3 gap-1 shrink-0">
          <ArrowUp className="w-5 h-5 text-[#818384]" />
          <span className="text-[11px] font-bold text-[#d7dadc]">2.4k</span>
          <ArrowDown className="w-5 h-5 text-[#818384]" />
        </div>

        <div className="flex-1 p-3">
          <div className="flex items-center gap-2 text-[10px] text-[#818384] mb-2">
            <div className="w-5 h-5 rounded-full bg-[#ff4500] flex items-center justify-center">
              <span className="text-white text-[8px] font-bold">r/</span>
            </div>
            <span className="font-bold text-[#d7dadc]">r/nextjs</span>
            <span>•</span>
            <span>Posted by u/dev_guru</span>
            <span>•</span>
            <span>2h ago</span>
          </div>

          <h3 className="text-base md:text-lg font-medium text-[#d7dadc] mb-2 leading-tight">
            The dark mode theme doesn&apos;t persist on hard refresh. Is there a clean fix for this?
          </h3>

          <p className="text-sm text-[#d7dadc]/70 leading-relaxed mb-4 line-clamp-2 md:line-clamp-none">
            I&apos;ve tried everything with local storage but it still flashes white for a second. 
            This is really annoying for users on high-end monitors. Has anyone automated a fix?
          </p>

          <div className="flex items-center gap-4 text-[11px] text-[#818384] font-bold">
            <div className="flex items-center gap-1.5 px-2 py-1 hover:bg-white/5 rounded cursor-pointer">
              <MessageCircle className="w-4 h-4" />
              <span>156 Comments</span>
            </div>
            <div className="flex items-center gap-1.5 px-2 py-1 hover:bg-white/5 rounded cursor-pointer">
              <Share className="w-4 h-4" />
              <span>Share</span>
            </div>
            <div className="flex items-center gap-1.5 px-2 py-1 hover:bg-white/5 rounded cursor-pointer hidden sm:flex">
              <Bookmark className="w-4 h-4" />
              <span>Save</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function PipelineConnector({ progress }: { progress: MotionValue<number> }) {
  return (
    <div className="flex flex-col items-center">
      <motion.div
        className="w-[2px] h-20 md:h-24 rounded-full overflow-hidden relative bg-white/5"
      >
        <motion.div
          className="absolute top-0 left-0 w-full bg-gradient-to-b from-orange-500 via-orange-400 to-transparent"
          style={{
            height: useTransform(progress, [0, 100], ["0%", "100%"]),
            boxShadow: "0 0 15px rgba(249,115,22,0.8)",
          }}
        />
      </motion.div>
      <motion.div
        className="w-4 h-4 rounded-full bg-orange-500 shadow-[0_0_20px_rgba(249,115,22,0.6)] my-1"
        animate={{ scale: [1, 1.2, 1], opacity: [0.7, 1, 0.7] }}
        transition={{ duration: 1.5, repeat: Infinity }}
      />
    </div>
  );
}

function BuildLogsTerminal({ logs, totalLogs }: { logs: LogEntry[]; totalLogs: number }) {
  const terminalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <div className="bg-[#0d0d0d] rounded-xl border border-white/10 overflow-hidden shadow-2xl flex flex-col max-h-[40vh]">
      <div className="px-4 py-2 border-b border-white/5 flex items-center gap-2 bg-[#161616] shrink-0">
        <div className="flex gap-1.5">
          <div className="w-2.5 h-2.5 rounded-full bg-red-500/50" />
          <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/50" />
          <div className="w-2.5 h-2.5 rounded-full bg-green-500/50" />
        </div>
        <span className="text-[10px] font-mono text-white/30 ml-2">node-worker.log</span>
      </div>

      <div 
        ref={terminalRef}
        className="p-4 font-mono text-[11px] space-y-2 overflow-y-auto scroll-smooth"
      >
        {logs.map((log, i) => {
          const Icon = log.icon;
          return (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -5 }}
              animate={{ opacity: 1, x: 0 }}
              className={`flex items-start gap-3 ${log.highlight ? "bg-green-500/10 -mx-2 px-2 py-1 rounded" : ""}`}
            >
              <span className="text-white/20 shrink-0 w-16">{log.time}</span>
              <Icon className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${log.color}`} />
              <span className={`${log.highlight ? "text-green-400 font-bold" : "text-white/80"} break-words`}>
                {log.text}
              </span>
            </motion.div>
          );
        })}
        {logs.length > 0 && logs.length < totalLogs && (
          <div className="flex items-center gap-2 pt-2">
            <span className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-ping" />
            <span className="text-orange-500/80 text-[10px] animate-pulse">Running automation pipeline...</span>
          </div>
        )}
      </div>
    </div>
  );
}

const MOCK_CLUSTERS = [
  { id: "1", title: "Dark mode not persisting on refresh", type: "bug" as const, severity: 8, posts: 24, time: "2h ago" },
  { id: "2", title: "Add keyboard shortcuts for navigation", type: "feature" as const, severity: 6, posts: 18, time: "4h ago" },
  { id: "3", title: "Mobile layout issues on smaller screens", type: "ux" as const, severity: 7, posts: 12, time: "6h ago" },
  { id: "4", title: "Performance issues with large datasets", type: "bug" as const, severity: 9, posts: 31, time: "8h ago" },
];

const MOCK_SEVERITY_DATA = [
  { date: "Mon", severity: 5 },
  { date: "Tue", severity: 7 },
  { date: "Wed", severity: 6 },
  { date: "Thu", severity: 8 },
  { date: "Fri", severity: 4 },
  { date: "Sat", severity: 6 },
  { date: "Sun", severity: 7 },
];

const MOCK_TYPE_DATA = [
  { name: "Bug", value: 12, color: "#EF4444" },
  { name: "Feature", value: 8, color: "#3B82F6" },
  { name: "UX", value: 5, color: "#A855F7" },
];

function DashboardShowcase() {
  const statCards = [
    { title: "Top Cluster", value: "Dark mode...", change: "Severity: 8", icon: TrendingUp, color: "orange" },
    { title: "Open Clusters", value: "25", change: "4 critical", icon: Layers, color: "blue" },
    { title: "Builds in Progress", value: "3", change: "+2 today", icon: Hammer, color: "yellow" },
    { title: "PRs This Week", value: "12", change: "+28% vs last week", icon: GitPullRequest, color: "green" },
  ];

  return (
    <div className="bg-black h-full overflow-hidden flex flex-col text-white">
      <div className="border-b border-white/10 px-6 py-4 flex items-center justify-between bg-black shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center">
            <span className="text-white font-bold text-sm">N</span>
          </div>
          <span className="font-bold text-white">Node Dashboard</span>
        </div>
        <div className="flex items-center gap-4">
          <button className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-white/10 text-white/60 text-sm">
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>
      </div>

      <div className="p-4 md:p-6 flex-1 overflow-auto space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {statCards.map((card) => (
            <Card key={card.title} className="relative overflow-hidden bg-[#111] border-white/10">
              <CardHeader className="flex flex-row items-center justify-between pb-2 pt-3 px-3">
                <CardTitle className="text-[10px] font-medium text-white/50">
                  {card.title}
                </CardTitle>
                <card.icon className="h-3 w-3 text-white/30" />
              </CardHeader>
              <CardContent className="px-3 pb-3">
                <div className="text-lg font-bold text-white truncate">{card.value}</div>
                <p className="text-[10px] text-white/40 mt-0.5">{card.change}</p>
              </CardContent>
              <div
                className={`absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r ${
                  card.color === "orange" ? "from-orange-500 to-red-500"
                  : card.color === "blue" ? "from-blue-500 to-cyan-500"
                  : card.color === "yellow" ? "from-yellow-500 to-orange-500"
                  : "from-green-500 to-emerald-500"
                }`}
              />
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="md:col-span-2 bg-[#111] border-white/10">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-white">Severity Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-32">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={MOCK_SEVERITY_DATA}>
                    <defs>
                      <linearGradient id="showcaseSeverityGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#FF4500" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#FF4500" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: "#666", fontSize: 10 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: "#666", fontSize: 10 }} domain={[0, 10]} />
                    <Area type="monotone" dataKey="severity" stroke="#FF4500" strokeWidth={2} fill="url(#showcaseSeverityGradient)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-[#111] border-white/10">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-white">By Type</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-24">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={MOCK_TYPE_DATA} cx="50%" cy="50%" innerRadius={25} outerRadius={40} paddingAngle={5} dataKey="value">
                      {MOCK_TYPE_DATA.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex justify-center gap-4 mt-1">
                {MOCK_TYPE_DATA.map((item) => (
                  <div key={item.name} className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                    <span className="text-[10px] text-white/50">{item.name}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="bg-[#111] border-white/10">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm text-white">Latest Clusters</CardTitle>
            <button className="text-[10px] text-white/40 flex items-center gap-1">
              View all <ArrowUpRight className="w-3 h-3" />
            </button>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {MOCK_CLUSTERS.map((cluster) => (
                <div key={cluster.id} className="flex items-center justify-between p-3 rounded-lg border border-white/5 bg-white/[0.02] hover:bg-white/[0.05] transition-colors">
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                      cluster.type === "bug" ? "bg-red-500/10 text-red-400"
                      : cluster.type === "feature" ? "bg-blue-500/10 text-blue-400"
                      : "bg-purple-500/10 text-purple-400"
                    }`}>
                      {cluster.type === "bug" ? <Bug className="w-4 h-4" />
                       : cluster.type === "feature" ? <Sparkles className="w-4 h-4" />
                       : <Palette className="w-4 h-4" />}
                    </div>
                    <div>
                      <p className="text-xs font-medium text-white">{cluster.title}</p>
                      <div className="flex items-center gap-2 text-[10px] text-white/40">
                        <span className="flex items-center gap-1"><MessageCircle className="w-2.5 h-2.5" />{cluster.posts}</span>
                        <span className="flex items-center gap-1"><Clock className="w-2.5 h-2.5" />{cluster.time}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={cluster.type === "bug" ? "bug" : cluster.type === "feature" ? "feature" : "ux"} className="text-[9px] px-1.5 py-0">
                      {cluster.type}
                    </Badge>
                    <div className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                      cluster.severity >= 7 ? "bg-red-500/20 text-red-400"
                      : cluster.severity >= 5 ? "bg-yellow-500/20 text-yellow-400"
                      : "bg-green-500/20 text-green-400"
                    }`}>
                      {cluster.severity}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
