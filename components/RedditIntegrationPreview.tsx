"use client";

import { motion } from "framer-motion";
import { LinkIcon, Play } from "lucide-react";

const mockThreadUrls = [
  "https://reddit.com/r/webdev/comments/abc123/best_practices_for_react",
  "https://reddit.com/r/reactjs/comments/def456/performance_optimization_tips",
  "https://reddit.com/r/javascript/comments/ghi789/modern_js_patterns",
];

const mockSubreddits = ["webdev", "reactjs", "javascript", "programming"];
const mockKeywords = ["bug", "feature request", "help", "discussion"];

export function RedditIntegrationPreview() {
  return (
    <div className="relative group">
<div className="bg-[#0a0a0a] rounded-xl border border-white/10 overflow-hidden shadow-2xl transition-all duration-300 group-hover:brightness-125 group-hover:border-white/20">
            <div className="p-5">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-14 h-14 rounded-xl bg-[#FF4500] text-white flex items-center justify-center">
                <svg className="w-7 h-7" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm5.01 4.744c.688 0 1.25.561 1.25 1.249a1.25 1.25 0 0 1-2.498.056l-2.597-.547-.8 3.747c1.824.07 3.48.632 4.674 1.488.308-.309.73-.491 1.207-.491.968 0 1.754.786 1.754 1.754 0 .716-.435 1.333-1.01 1.614a3.111 3.111 0 0 1 .042.52c0 2.694-3.13 4.87-7.004 4.87-3.874 0-7.004-2.176-7.004-4.87 0-.183.015-.366.043-.534A1.748 1.748 0 0 1 4.028 12c0-.968.786-1.754 1.754-1.754.463 0 .898.196 1.207.49 1.207-.883 2.878-1.43 4.744-1.487l.885-4.182a.342.342 0 0 1 .14-.197.35.35 0 0 1 .238-.042l2.906.617a1.214 1.214 0 0 1 1.108-.701zM9.25 12C8.561 12 8 12.562 8 13.25c0 .687.561 1.248 1.25 1.248.687 0 1.248-.561 1.248-1.249 0-.688-.561-1.249-1.249-1.249zm5.5 0c-.687 0-1.248.561-1.248 1.25 0 .687.561 1.248 1.249 1.248.688 0 1.249-.561 1.249-1.249 0-.687-.562-1.249-1.25-1.249zm-5.466 3.99a.327.327 0 0 0-.231.094.33.33 0 0 0 0 .463c.842.842 2.484.913 2.961.913.477 0 2.105-.056 2.961-.913a.361.361 0 0 0 .029-.463.33.33 0 0 0-.464 0c-.547.533-1.684.73-2.512.73-.828 0-1.979-.196-2.512-.73a.326.326 0 0 0-.232-.095z"/>
                </svg>
            </div>
            <div>
              <h3 className="text-xl font-semibold text-white">Reddit</h3>
              <p className="text-sm text-white/50">Monitor subreddits and threads</p>
            </div>
            <div className="ml-auto flex items-center gap-1 text-green-400 text-sm">
              <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
              Configured
            </div>
          </div>

<div className="space-y-5">
              <div className="p-4 rounded-lg bg-white/5">
              <p className="text-sm text-white/40 mb-3">Thread URLs</p>
              <div className="space-y-3">
                {mockThreadUrls.map((url, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.1 }}
                      className="flex items-center gap-3 p-3 bg-black/40 rounded-lg border border-white/5"
                    >
                      <LinkIcon className="w-4 h-4 text-white/30 flex-shrink-0" />
                      <span className="text-sm text-white/60 truncate flex-1">{url}</span>
                      <div className="w-6 h-6 rounded bg-white/5 flex items-center justify-center">
                        <Play className="w-3 h-3 text-white/40" />
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-lg bg-white/5">
              <p className="text-sm text-white/40 mb-3">Subreddits</p>
              <div className="flex flex-wrap gap-2">
                {mockSubreddits.map((sub, i) => (
                  <motion.span
                    key={sub}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.3 + i * 0.05 }}
                    className="px-3 py-1 rounded bg-[#FF4500]/20 text-[#FF4500] text-sm"
                  >
                    r/{sub}
                  </motion.span>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-lg bg-white/5">
              <p className="text-sm text-white/40 mb-3">Keywords</p>
              <div className="flex flex-wrap gap-2">
                {mockKeywords.map((kw, i) => (
                  <motion.span
                    key={kw}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.5 + i * 0.05 }}
                    className="px-3 py-1 rounded bg-white/10 text-white/60 text-sm"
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
          background: "radial-gradient(ellipse at center, transparent 50%, rgba(0,0,0,0.8) 100%)",
        }}
      />
    </div>
  );
}
