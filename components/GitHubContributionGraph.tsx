"use client";

import { motion } from "framer-motion";
import { Github } from "lucide-react";
import { useMemo } from "react";

const seededRandom = (seed: number) => {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
};

const generateContributions = () => {
  const weeks = 52;
  const days = 7;
  const contributions: number[][] = [];
  
  for (let w = 0; w < weeks; w++) {
    const week: number[] = [];
    for (let d = 0; d < days; d++) {
      const seed = w * 7 + d + 1;
      const random = seededRandom(seed);
      if (random > 0.7) week.push(4);
      else if (random > 0.5) week.push(3);
      else if (random > 0.3) week.push(2);
      else if (random > 0.15) week.push(1);
      else week.push(0);
    }
    contributions.push(week);
  }
  return contributions;
};

const getColor = (level: number) => {
  const colors = [
    "bg-[#161b22]",
    "bg-[#0e4429]",
    "bg-[#006d32]",
    "bg-[#26a641]",
    "bg-[#39d353]",
  ];
  return colors[level] || colors[0];
};

export function GitHubContributionGraph() {
  const contributions = generateContributions();
  
  return (
      <div className="relative mt-16 ml-6">
      <div className="absolute -top-4 -left-4 w-12 h-12 rounded-full bg-white flex items-center justify-center shadow-lg z-10">
        <Github className="w-6 h-6 text-black" />
      </div>
      
      <div className="bg-[#0d1117] rounded-xl p-6 pt-10 pl-10 border border-white/10 shadow-2xl">
        <div className="flex gap-[3px]">
          {contributions.map((week, weekIndex) => (
            <div key={weekIndex} className="flex flex-col gap-[3px]">
              {week.map((level, dayIndex) => (
                <motion.div
                  key={`${weekIndex}-${dayIndex}`}
                  className={`w-[10px] h-[10px] rounded-[2px] ${getColor(level)}`}
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{
                    delay: (weekIndex * 7 + dayIndex) * 0.001,
                    duration: 0.2,
                  }}
                />
              ))}
            </div>
          ))}
        </div>
        
        <div className="flex items-center justify-between mt-4 text-xs text-white/40">
          <span>Learn how we count contributions</span>
          <div className="flex items-center gap-1">
            <span>Less</span>
            <div className="flex gap-[2px]">
              {[0, 1, 2, 3, 4].map((level) => (
                <div key={level} className={`w-[10px] h-[10px] rounded-[2px] ${getColor(level)}`} />
              ))}
            </div>
            <span>More</span>
          </div>
        </div>
      </div>
    </div>
  );
}
