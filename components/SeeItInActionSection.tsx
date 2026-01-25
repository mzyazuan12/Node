"use client";

import { useRef, useState } from "react";
import { motion, useScroll, useTransform, useMotionValueEvent, MotionValue } from "framer-motion";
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
  LucideIcon,
} from "lucide-react";

interface LogEntry {
  time: string;
  icon: LucideIcon;
  text: string;
  color: string;
  highlight?: boolean;
}

const MOCK_LOGS: LogEntry[] = [
  { time: "10:42:01", icon: Search, text: "Analyzing Reddit cluster...", color: "text-primary" },
  { time: "10:42:05", icon: Sparkles, text: "Generating implementation plan...", color: "text-primary" },
  { time: "10:42:12", icon: PenTool, text: "AI Coding: modifying components/ui/theme-provider.tsx", color: "text-primary" },
  { time: "10:42:18", icon: TestTube, text: "Running verification tests...", color: "text-yellow-400" },
  { time: "10:42:25", icon: CheckCircle2, text: "Tests passed", color: "text-green-400" },
  { time: "10:42:28", icon: GitPullRequest, text: "Opening pull request...", color: "text-primary" },
  { time: "10:42:32", icon: CheckCircle2, text: "PR #127 created successfully", color: "text-green-400" },
  { time: "10:42:35", icon: CheckCircle2, text: "PR ready to merge", color: "text-green-400", highlight: true },
  { time: "10:42:40", icon: Rocket, text: "Deploying to production...", color: "text-blue-400" },
  { time: "10:42:55", icon: CheckCircle2, text: "Deployment complete!", color: "text-green-400", highlight: true },
];

export function SeeItInActionSection() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [logIndex, setLogIndex] = useState(0);
  const [showDashboard, setShowDashboard] = useState(false);
  const [showNodeText, setShowNodeText] = useState(false);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"],
  });

  const titleOpacity = useTransform(scrollYProgress, [0, 0.08, 0.12], [1, 1, 0]);
  const titleScale = useTransform(scrollYProgress, [0.02, 0.14], [1, 3]);

  const screenOpacity = useTransform(scrollYProgress, [0.10, 0.18], [0, 1]);
  const screenScale = useTransform(scrollYProgress, [0.10, 0.22], [0.7, 1]);

  const orangeGradientProgress = useTransform(scrollYProgress, [0.15, 0.28], [0, 100]);

  const redditOpacity = useTransform(scrollYProgress, [0.22, 0.30], [0, 1]);
  const redditY = useTransform(scrollYProgress, [0.22, 0.30], [50, 0]);

  const pipelineOpacity = useTransform(scrollYProgress, [0.32, 0.38], [0, 1]);
  const pipelineProgress = useTransform(scrollYProgress, [0.35, 0.50], [0, 100]);

  const logsOpacity = useTransform(scrollYProgress, [0.42, 0.48], [0, 1]);

  const bgWhiteProgress = useTransform(scrollYProgress, [0.75, 0.85], [0, 1]);

  const dashboardOpacity = useTransform(scrollYProgress, [0.78, 0.86], [0, 1]);
  const dashboardScale = useTransform(scrollYProgress, [0.78, 0.90], [0.9, 1]);

  const nodeTextY = useTransform(scrollYProgress, [0.92, 1], [300, 0]);
  const nodeTextOpacity = useTransform(scrollYProgress, [0.92, 0.99], [0, 1]);

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    if (latest > 0.48 && latest < 0.75) {
      const logProgress = (latest - 0.48) / 0.27;
      const newIndex = Math.min(Math.floor(logProgress * MOCK_LOGS.length), MOCK_LOGS.length);
      setLogIndex(newIndex);
    } else if (latest >= 0.75) {
      setLogIndex(MOCK_LOGS.length);
    } else {
      setLogIndex(0);
    }

    setShowDashboard(latest > 0.78);
    setShowNodeText(latest > 0.92);
  });

  return (
    <section ref={containerRef} className="relative h-[500vh] z-20">
      <div className="sticky top-0 h-screen overflow-hidden">
        <motion.div
          className="absolute inset-0 bg-black z-0"
          style={{ opacity: useTransform(bgWhiteProgress, [0, 1], [1, 0]) }}
        />
        <motion.div
          className="absolute inset-0 bg-white z-0"
          style={{ opacity: bgWhiteProgress }}
        />

        <motion.div
          className="absolute inset-0 flex items-center justify-center z-20 pointer-events-none"
          style={{ opacity: titleOpacity, scale: titleScale }}
        >
          <h2 className="text-5xl md:text-7xl font-bold text-white whitespace-nowrap">
            See it in action
          </h2>
        </motion.div>

        <motion.div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90vw] max-w-5xl z-10"
          style={{ opacity: screenOpacity, scale: screenScale }}
        >
          <div className="relative rounded-2xl border-4 border-white/10 bg-black overflow-hidden shadow-2xl shadow-black/50">
            <motion.div
              className="absolute inset-0 pointer-events-none z-10"
              style={{
                background: useTransform(
                  orangeGradientProgress,
                  [0, 50, 100],
                  [
                    "linear-gradient(90deg, rgba(249,115,22,0.4) 0%, transparent 30%)",
                    "linear-gradient(90deg, rgba(249,115,22,0.2) 0%, rgba(249,115,22,0.1) 50%, transparent 100%)",
                    "linear-gradient(90deg, transparent 0%, transparent 100%)",
                  ]
                ),
              }}
            />

            <div className="p-3 border-b border-white/10 flex items-center gap-3 bg-black/50">
              <div className="flex gap-1.5">
                <div className="w-3 h-3 rounded-full bg-red-500" />
                <div className="w-3 h-3 rounded-full bg-yellow-500" />
                <div className="w-3 h-3 rounded-full bg-green-500" />
              </div>
              <div className="flex-1 text-center">
                <span className="text-xs text-white/40 font-mono">node-demo.app</span>
              </div>
            </div>

            <div className="h-[65vh] bg-black p-4 md:p-6 relative overflow-hidden">
              <motion.div 
                style={{ opacity: redditOpacity, y: redditY }} 
                className="max-w-2xl mx-auto relative z-10"
              >
                <RedditPost />
              </motion.div>

              <motion.div
                style={{ opacity: pipelineOpacity }}
                className="absolute left-1/2 top-[220px] md:top-[240px] -translate-x-1/2 z-20"
              >
                <PipelineConnector progress={pipelineProgress} />
              </motion.div>

              <motion.div
                style={{ opacity: logsOpacity }}
                className="absolute left-1/2 top-[340px] md:top-[360px] -translate-x-1/2 w-[calc(100%-2rem)] md:w-full max-w-xl px-2 md:px-0 z-20"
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
            className="absolute bottom-0 left-0 right-0 z-40 pointer-events-none"
            style={{ y: nodeTextY, opacity: nodeTextOpacity }}
          >
            <h2
              className="text-[18vw] md:text-[15vw] font-black text-center leading-none tracking-tighter pb-8"
              style={{ fontFamily: "'JetBrains Mono', 'SF Mono', 'Fira Code', monospace" }}
            >
              <span className="bg-gradient-to-b from-gray-900 to-gray-600 bg-clip-text text-transparent">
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
    <div className="bg-[#1a1a1b] rounded-md border border-[#343536] overflow-hidden shadow-xl">
      <div className="flex">
        <div className="w-10 bg-[#161617] flex flex-col items-center py-2 gap-1">
          <button className="text-[#818384] hover:text-orange-500 transition-colors">
            <ArrowUp className="w-5 h-5" />
          </button>
          <span className="text-xs font-bold text-[#d7dadc]">247</span>
          <button className="text-[#818384] hover:text-blue-500 transition-colors">
            <ArrowDown className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 p-3">
          <div className="flex items-center gap-2 text-xs text-[#818384] mb-2 flex-wrap">
            <div className="w-5 h-5 rounded-full bg-orange-500 flex items-center justify-center">
              <span className="text-white text-[10px] font-bold">r/</span>
            </div>
            <span className="font-bold text-[#d7dadc] hover:underline cursor-pointer">r/yourproduct</span>
            <span>•</span>
            <span className="hidden sm:inline">Posted by u/frustrated_user</span>
            <span className="sm:hidden">u/frustrated_user</span>
            <span>•</span>
            <span>3h</span>
          </div>

          <h3 className="text-base md:text-lg font-medium text-[#d7dadc] mb-2 leading-tight">
            Dark mode toggle doesn&apos;t persist after refresh - super annoying!
          </h3>

          <p className="text-sm text-[#d7dadc]/80 leading-relaxed mb-3 hidden sm:block">
            Every single time I open the app, I have to toggle dark mode again. It&apos;s driving me crazy.
            Is anyone else experiencing this? Please fix this! 😤
          </p>

          <div className="flex items-center gap-2 md:gap-4 text-xs text-[#818384]">
            <button className="flex items-center gap-1 hover:bg-[#343536] px-2 py-1.5 rounded transition-colors">
              <MessageCircle className="w-4 h-4" />
              <span className="hidden sm:inline">42 Comments</span>
              <span className="sm:hidden">42</span>
            </button>
            <button className="flex items-center gap-1 hover:bg-[#343536] px-2 py-1.5 rounded transition-colors">
              <Share className="w-4 h-4" />
              <span className="hidden sm:inline">Share</span>
            </button>
            <button className="flex items-center gap-1 hover:bg-[#343536] px-2 py-1.5 rounded transition-colors hidden sm:flex">
              <Bookmark className="w-4 h-4" />
              <span>Save</span>
            </button>
            <button className="flex items-center gap-1 hover:bg-[#343536] px-2 py-1.5 rounded transition-colors">
              <MoreHorizontal className="w-4 h-4" />
            </button>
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
        className="w-[2px] h-16 md:h-20 rounded-full overflow-hidden relative"
        style={{
          background: "linear-gradient(180deg, rgba(249,115,22,0.6) 0%, rgba(249,115,22,0.1) 100%)",
        }}
      >
        <motion.div
          className="absolute top-0 left-0 w-full bg-gradient-to-b from-orange-500 via-orange-400 to-orange-500/30"
          style={{
            height: useTransform(progress, [0, 100], ["0%", "100%"]),
            boxShadow: "0 0 10px rgba(249,115,22,0.5)",
          }}
        />
      </motion.div>
      <motion.div
        className="w-3 h-3 rounded-full bg-orange-500 shadow-lg my-1"
        style={{ 
          boxShadow: "0 0 15px rgba(249,115,22,0.6), 0 0 30px rgba(249,115,22,0.3)",
        }}
        animate={{ scale: [1, 1.3, 1], opacity: [0.8, 1, 0.8] }}
        transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="w-[2px] h-10 md:h-14 rounded-full overflow-hidden relative"
        style={{
          background: "linear-gradient(180deg, rgba(249,115,22,0.6) 0%, rgba(249,115,22,0.1) 100%)",
        }}
      >
        <motion.div
          className="absolute top-0 left-0 w-full bg-gradient-to-b from-orange-500/60 to-transparent"
          style={{
            height: useTransform(progress, [40, 100], ["0%", "100%"]),
          }}
        />
      </motion.div>
    </div>
  );
}

function BuildLogsTerminal({ logs, totalLogs }: { logs: LogEntry[]; totalLogs: number }) {
  return (
    <div className="bg-[#0d0d0d] backdrop-blur-xl rounded-lg border border-white/10 overflow-hidden shadow-2xl">
      <div className="p-2.5 border-b border-white/5 flex items-center gap-2 bg-[#161616]">
        <div className="flex gap-1.5">
          <div className="w-2.5 h-2.5 rounded-full bg-red-500/60" />
          <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/60" />
          <div className="w-2.5 h-2.5 rounded-full bg-green-500/60" />
        </div>
        <span className="text-[10px] md:text-xs font-mono text-white/30 ml-2">node-pipeline.log</span>
      </div>

      <div className="p-3 md:p-4 font-mono text-[10px] md:text-xs space-y-1.5 md:space-y-2 max-h-48 md:max-h-56 overflow-y-auto">
        {logs.map((log, i) => {
          const Icon = log.icon;
          return (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3 }}
              className={`flex items-start gap-2 md:gap-3 ${log.highlight ? "bg-green-500/10 -mx-2 px-2 py-1 rounded" : ""}`}
            >
              <span className="text-white/20 shrink-0 w-14 md:w-16">{log.time}</span>
              <Icon className={`w-3 h-3 md:w-3.5 md:h-3.5 shrink-0 mt-0.5 ${log.color}`} />
              <span className={`${log.highlight ? "text-green-400 font-medium" : "text-white/70"} break-words`}>
                {log.text}
              </span>
            </motion.div>
          );
        })}
        {logs.length > 0 && logs.length < totalLogs && (
          <div className="flex items-center gap-2 pt-2">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-green-400/80 animate-pulse">Processing...</span>
          </div>
        )}
        {logs.length === totalLogs && logs.length > 0 && (
          <div className="flex items-center gap-2 pt-2 border-t border-white/5 mt-2">
            <span className="w-2 h-2 rounded-full bg-green-500" />
            <span className="text-green-400 font-medium">Pipeline complete</span>
          </div>
        )}
        {logs.length === 0 && (
          <div className="text-white/30 py-4 text-center">Waiting for pipeline...</div>
        )}
      </div>
    </div>
  );
}

function DashboardShowcase() {
  return (
    <div className="bg-gray-50 h-full overflow-auto">
      <div className="border-b border-gray-200 px-4 md:px-6 py-3 md:py-4 flex items-center justify-between bg-white sticky top-0 z-10">
        <div className="flex items-center gap-2 md:gap-3">
          <div className="w-7 h-7 md:w-8 md:h-8 bg-black rounded-lg flex items-center justify-center">
            <span className="text-white font-bold text-xs md:text-sm">N</span>
          </div>
          <span className="font-semibold text-gray-900 text-sm md:text-base">Node Dashboard</span>
        </div>
        <div className="flex items-center gap-2 text-xs md:text-sm text-gray-600">
          <div className="w-2 h-2 rounded-full bg-green-500" />
          <span className="hidden sm:inline">Connected</span>
        </div>
      </div>

      <div className="p-4 md:p-6 space-y-4 md:space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
          {[
            { label: "Open Clusters", value: "12", icon: Layers, color: "blue" },
            { label: "Builds Today", value: "8", icon: Hammer, color: "yellow" },
            { label: "PRs Merged", value: "24", icon: GitPullRequest, color: "green" },
            { label: "Avg Response", value: "4.2m", icon: Clock, color: "purple" },
          ].map((stat) => (
            <div key={stat.label} className="bg-white rounded-lg md:rounded-xl p-3 md:p-4 border border-gray-200 shadow-sm">
              <div className="flex items-center justify-between mb-1 md:mb-2">
                <span className="text-[10px] md:text-sm text-gray-500 truncate">{stat.label}</span>
                <stat.icon className="w-3 h-3 md:w-4 md:h-4 text-gray-400 shrink-0" />
              </div>
              <p className="text-lg md:text-2xl font-bold text-gray-900">{stat.value}</p>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-lg md:rounded-xl border border-gray-200 p-3 md:p-4">
          <h3 className="font-semibold text-gray-900 mb-3 md:mb-4 text-sm md:text-base">Integrations</h3>
          <div className="flex flex-col sm:flex-row gap-3 md:gap-4">
            <div className="flex items-center gap-3 px-3 md:px-4 py-2.5 md:py-3 bg-gray-50 rounded-lg border border-gray-200 flex-1">
              <svg className="w-5 h-5 md:w-6 md:h-6 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
              </svg>
              <div>
                <p className="font-medium text-gray-900 text-xs md:text-sm">GitHub</p>
                <p className="text-[10px] md:text-xs text-green-600">Connected</p>
              </div>
            </div>
            <div className="flex items-center gap-3 px-3 md:px-4 py-2.5 md:py-3 bg-gray-50 rounded-lg border border-gray-200 flex-1">
              <svg className="w-5 h-5 md:w-6 md:h-6 shrink-0" viewBox="0 0 76 65" fill="currentColor">
                <path d="M37.5274 0L75.0548 65H0L37.5274 0Z" />
              </svg>
              <div>
                <p className="font-medium text-gray-900 text-xs md:text-sm">Vercel</p>
                <p className="text-[10px] md:text-xs text-green-600">Connected</p>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg md:rounded-xl border border-gray-200 p-3 md:p-4">
          <h3 className="font-semibold text-gray-900 mb-3 md:mb-4 text-sm md:text-base">Recent Activity</h3>
          <div className="space-y-2 md:space-y-3">
            {[
              { text: "PR #127 merged - dark mode persistence fix", icon: GitPullRequest, color: "text-green-600" },
              { text: "Build completed for cluster #45", icon: Hammer, color: "text-blue-600" },
              { text: "New cluster detected: API rate limiting", icon: Bug, color: "text-red-600" },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-2 md:gap-3 text-xs md:text-sm">
                <item.icon className={`w-3.5 h-3.5 md:w-4 md:h-4 shrink-0 ${item.color}`} />
                <span className="text-gray-700 truncate">{item.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
