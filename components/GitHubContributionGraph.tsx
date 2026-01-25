"use client";

import { motion } from "framer-motion";
import { Github } from "lucide-react";
import { useEffect, useState } from "react";

const generateContributions = () => {
  const weeks = 52;
  const days = 7;
  const contributions: number[][] = [];
  
  for (let w = 0; w < weeks; w++) {
    const week: number[] = [];
    for (let d = 0; d < days; d++) {
      const random = Math.random();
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
  const [contributions, setContributions] = useState<number[][]>([]);
  
  useEffect(() => {
    setContributions(generateContributions());
  }, []);

  if (contributions.length === 0) return (
    <div className="w-[723px] h-[178px] bg-[#0d1117] rounded-xl border border-white/10 shadow-2xl animate-pulse" />
  );
  
    return (
      <div className="relative">
        <div className="bg-[#0d1117] rounded-xl p-8 border border-white/10 shadow-2xl relative overflow-hidden group">
          <div className="absolute top-6 right-6 w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-lg z-20">
            <Github className="w-6 h-6 text-black" />
          </div>
          
          <div className="flex gap-[3px] overflow-x-auto pb-2 scrollbar-hide">
            {contributions.map((week, weekIndex) => (
              <div key={weekIndex} className="flex flex-col gap-[3px]">
                {week.map((level, dayIndex) => (
                  <motion.div
                    key={`${weekIndex}-${dayIndex}`}
                    className={`w-[10px] h-[10px] rounded-[2px] ${getColor(level)}`}
                    initial={{ opacity: 0, scale: 0 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{
                      delay: (weekIndex * 7 + dayIndex) * 0.0005,
                      duration: 0.2,
                    }}
                  />
                ))}
              </div>
            ))}
          </div>
          
          <div className="flex items-center justify-between mt-6 text-xs text-white/40">
            <span className="font-medium">Contribution activity</span>
            <div className="flex items-center gap-2">
              <span>Less</span>
              <div className="flex gap-[3px]">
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
