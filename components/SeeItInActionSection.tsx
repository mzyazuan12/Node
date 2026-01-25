"use client";

/**
 * Scroll-hijacking "See it in action" section
 * Locks vertical scroll when in view and uses wheel to animate progress
 */

import { useRef, useState, useEffect, useCallback } from "react";
import { motion, useMotionValue, useTransform, animate, MotionValue } from "framer-motion";
import {
  ArrowUp,
  ArrowDown,
  MessageCircle,
  Share,
  Bookmark,
  MoreHorizontal,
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
  Github,
  type LucideIcon,
} from "lucide-react";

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
  const [showNodeText, setShowNodeText] = useState(false);

  const progress = useMotionValue(0);

  const titleOpacity = useTransform(progress, [0, 0.05, 0.1], [1, 1, 0]);
  const titleScale = useTransform(progress, [0, 0.15], [1, 5]);

  const screenOpacity = useTransform(progress, [0.08, 0.15], [0, 1]);
  const screenScale = useTransform(progress, [0.08, 0.2], [0.5, 1]);

  const orangeGradientProgress = useTransform(progress, [0.1, 0.3], [0, 100]);
  
  const redditOpacity = useTransform(progress, [0.2, 0.28], [0, 1]);
  const redditY = useTransform(progress, [0.2, 0.28], [100, 0]);

  const pipelineOpacity = useTransform(progress, [0.3, 0.35], [0, 1]);
  const pipelineProgress = useTransform(progress, [0.35, 0.5], [0, 100]);

  const logsOpacity = useTransform(progress, [0.4, 0.45], [0, 1]);
  
  const bgWhiteProgress = useTransform(progress, [0.75, 0.85], [0, 1]);
  const dashboardOpacity = useTransform(progress, [0.78, 0.88], [0, 1]);
  const dashboardScale = useTransform(progress, [0.78, 0.9], [0.8, 1]);

  const nodeTextY = useTransform(progress, [0.9, 0.98], [400, 0]);
  const nodeTextOpacity = useTransform(progress, [0.9, 0.95], [0, 1]);

  useEffect(() => {
    const unsubscribe = progress.on("change", (latest) => {
      if (latest > 0.45 && latest < 0.75) {
        const logProgress = (latest - 0.45) / 0.3;
        const newIndex = Math.min(Math.floor(logProgress * MOCK_LOGS.length * 1.2), MOCK_LOGS.length);
        setLogIndex(newIndex);
      } else if (latest >= 0.75) {
        setLogIndex(MOCK_LOGS.length);
      } else {
        setLogIndex(0);
      }

      setShowDashboard(latest > 0.78);
      setShowNodeText(latest > 0.88);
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
                  className="absolute inset-0 bg-white overflow-hidden z-30"
                >
                  <DashboardShowcase />
                </motion.div>
              )}
            </div>
          </div>
        </motion.div>

        {showNodeText && (
          <motion.div
            className="absolute bottom-0 left-0 right-0 z-10 pointer-events-none"
            style={{ y: nodeTextY, opacity: nodeTextOpacity }}
          >
            <h2
              className="text-[22vw] font-black text-center leading-none tracking-tighter pb-4"
              style={{ fontFamily: "'JetBrains Mono', 'SF Mono', 'Fira Code', monospace" }}
            >
              <span className="bg-gradient-to-b from-gray-900 via-gray-700 to-gray-500 bg-clip-text text-transparent">
                Node
              </span>
            </h2>
          </motion.div>
        )}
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

function DashboardShowcase() {
  return (
    <div className="bg-[#f8f9fa] h-full overflow-hidden flex flex-col">
      <div className="border-b border-gray-200 px-6 py-4 flex items-center justify-between bg-white shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-black rounded-lg flex items-center justify-center">
            <span className="text-white font-bold text-sm">N</span>
          </div>
          <span className="font-bold text-gray-900">Node Dashboard</span>
        </div>
        <div className="flex items-center gap-6">
          <div className="hidden md:flex items-center gap-2 text-xs text-gray-400">
            <Search className="w-4 h-4" />
            <span>Search feedback...</span>
          </div>
          <div className="w-8 h-8 rounded-full bg-gray-200" />
        </div>
      </div>

      <div className="p-6 flex-1 overflow-auto space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Active Monitors", value: "24", icon: Search, color: "orange" },
            { label: "AI Generations", value: "1,284", icon: Sparkles, color: "blue" },
            { label: "PRs Created", value: "412", icon: GitPullRequest, color: "green" },
            { label: "Time Saved", value: "128h", icon: Clock, color: "purple" },
          ].map((stat) => (
            <div key={stat.label} className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-gray-500">{stat.label}</span>
                <stat.icon className="w-4 h-4 text-gray-300" />
              </div>
              <p className="text-xl font-bold text-gray-900">{stat.value}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-gray-100 p-6 shadow-sm">
            <h3 className="font-bold text-gray-900 mb-4">Ecosystem Sync</h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center text-white">
                    <Github className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="font-bold text-sm text-gray-900">GitHub Enterprise</p>
                    <p className="text-xs text-green-600">Active • 12 Repositories</p>
                  </div>
                </div>
                <div className="px-3 py-1 bg-white border border-gray-200 rounded text-[10px] font-bold">MANAGE</div>
              </div>
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-white border border-gray-200 rounded-lg flex items-center justify-center">
                    <svg className="w-6 h-6" viewBox="0 0 76 65" fill="black"><path d="M37.5274 0L75.0548 65H0L37.5274 0Z"/></svg>
                  </div>
                  <div>
                    <p className="font-bold text-sm text-gray-900">Vercel Deployment</p>
                    <p className="text-xs text-green-600">Active • 4 Projects</p>
                  </div>
                </div>
                <div className="px-3 py-1 bg-white border border-gray-200 rounded text-[10px] font-bold">MANAGE</div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-100 p-6 shadow-sm">
            <h3 className="font-bold text-gray-900 mb-4">Recent Pipelines</h3>
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-4">
                  <div className="w-2 h-2 rounded-full bg-green-500" />
                  <div className="flex-1">
                    <div className="flex justify-between items-center">
                      <p className="text-sm font-bold text-gray-900">Fix persistence in dark mode</p>
                      <span className="text-[10px] text-gray-400">{i}h ago</span>
                    </div>
                    <div className="flex gap-2 mt-1">
                      <span className="text-[10px] bg-orange-50 text-orange-600 px-2 rounded">REDDIT</span>
                      <span className="text-[10px] bg-blue-50 text-blue-600 px-2 rounded">MERGED</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
