"use client";

import { motion } from "framer-motion";
import { Radio, LinkIcon, Plus, Play } from "lucide-react";

const mockThreadUrls = [
  "https://reddit.com/r/webdev/comments/abc123/best_practices_for_react",
  "https://reddit.com/r/reactjs/comments/def456/performance_optimization_tips",
  "https://reddit.com/r/javascript/comments/ghi789/modern_js_patterns",
];

const mockSubreddits = ["webdev", "reactjs", "javascript", "programming"];
const mockKeywords = ["bug", "feature request", "help", "discussion"];

export function RedditIntegrationPreview() {
  return (
    <div className="relative">
      <div className="bg-[#0a0a0a] rounded-xl border border-white/10 overflow-hidden shadow-2xl">
        <div className="p-5">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-12 h-12 rounded-xl bg-[#FF4500] text-white flex items-center justify-center">
              <Radio className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white">Reddit</h3>
              <p className="text-sm text-white/50">Monitor subreddits and threads</p>
            </div>
            <div className="ml-auto flex items-center gap-1 text-green-400 text-sm">
              <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
              Configured
            </div>
          </div>

          <div className="space-y-4">
            <div className="p-3 rounded-lg bg-white/5">
              <p className="text-xs text-white/40 mb-2">Thread URLs</p>
              <div className="space-y-2">
                {mockThreadUrls.map((url, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.1 }}
                    className="flex items-center gap-2 p-2 bg-black/40 rounded border border-white/5"
                  >
                    <LinkIcon className="w-3 h-3 text-white/30 flex-shrink-0" />
                    <span className="text-xs text-white/60 truncate flex-1">{url}</span>
                    <div className="w-5 h-5 rounded bg-white/5 flex items-center justify-center">
                      <Play className="w-2.5 h-2.5 text-white/40" />
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>

            <div className="p-3 rounded-lg bg-white/5">
              <p className="text-xs text-white/40 mb-2">Subreddits</p>
              <div className="flex flex-wrap gap-1.5">
                {mockSubreddits.map((sub, i) => (
                  <motion.span
                    key={sub}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.3 + i * 0.05 }}
                    className="px-2 py-0.5 rounded bg-[#FF4500]/20 text-[#FF4500] text-xs"
                  >
                    r/{sub}
                  </motion.span>
                ))}
              </div>
            </div>

            <div className="p-3 rounded-lg bg-white/5">
              <p className="text-xs text-white/40 mb-2">Keywords</p>
              <div className="flex flex-wrap gap-1.5">
                {mockKeywords.map((kw, i) => (
                  <motion.span
                    key={kw}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.5 + i * 0.05 }}
                    className="px-2 py-0.5 rounded bg-white/10 text-white/60 text-xs"
                  >
                    {kw}
                  </motion.span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div 
        className="absolute inset-0 pointer-events-none rounded-xl"
        style={{
          background: "radial-gradient(ellipse at center, transparent 30%, rgba(255,255,255,0.95) 100%)",
        }}
      />
    </div>
  );
}
