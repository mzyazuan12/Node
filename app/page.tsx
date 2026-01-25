"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { InteractiveNodeBg } from "@/components/InteractiveNodeBg";
import {
  Github,
  Radio,
  Layers,
  GitPullRequest,
  ArrowRight,
  Zap,
  Shield,
  Clock,
  MessageSquare,
  Bug,
  Search,
  Sparkles,
  PenTool,
  TestTube,
  CheckCircle2,
  Hammer,
} from "lucide-react";

const fadeInUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5 }
};

const stagger = {
  animate: {
    transition: {
      staggerChildren: 0.1
    }
  }
};

const LOG_STEPS = [
  { time: "10:42:01", icon: Search, text: "Analyzing Reddit cluster...", color: "text-primary" },
  { time: "10:42:05", icon: Sparkles, text: "Generating implementation plan...", color: "text-primary" },
  { time: "10:42:12", icon: PenTool, text: "AI Coding: modifying components/ui/theme-provider.tsx", color: "text-primary" },
  { time: "10:42:18", icon: TestTube, text: "Running verification tests...", color: "text-yellow-400" },
  { time: "10:42:25", icon: CheckCircle2, text: "Tests passed. Opening pull request...", color: "text-green-400" },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      <InteractiveNodeBg />
      <nav className="fixed top-0 left-0 right-0 z-50 glass">
          <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2">
              <Image 
                src="/file.svg" 
                alt="Node" 
                width={120} 
                height={40} 
                priority
              />
            </Link>
          <div className="flex items-center gap-4">
            <Link href="/login">
              <Button variant="ghost" size="sm">Sign In</Button>
            </Link>
            <Link href="/signup">
              <Button size="sm">Get Started</Button>
            </Link>
          </div>
        </div>
      </nav>

      <main className="relative z-10">
        <section className="pt-32 pb-20 px-6">
          <div className="max-w-7xl mx-auto">
            <motion.div
              className="text-center max-w-4xl mx-auto"
              initial="initial"
              animate="animate"
              variants={stagger}
            >
              <motion.div variants={fadeInUp} className="mb-6">
                <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-orange-500/10 text-orange-400 text-sm font-medium border border-orange-500/20">
                  <Radio className="w-4 h-4" />
                  Now listening to Reddit
                </span>
              </motion.div>

              <motion.h1
                variants={fadeInUp}
                className="text-5xl md:text-7xl font-bold mb-6 leading-tight tracking-tight text-white"
              >
                {"Ship user feedback directly to your codebase".split(" ").map((word, i) => (
                  <motion.span
                    key={i}
                    animate={{ 
                      color: ["rgb(255, 255, 255)", "rgb(249, 115, 22)", "rgb(255, 255, 255)"] 
                    }}
                    transition={{
                      duration: 3,
                      repeat: Infinity,
                      delay: i * 0.2,
                      ease: "easeInOut"
                    }}
                    className="inline-block mr-[0.3em]"
                  >
                    {word}
                  </motion.span>
                ))}
              </motion.h1>

              <motion.p
                variants={fadeInUp}
                className="text-xl text-muted-foreground mb-10 max-w-2xl mx-auto"
              >
                AI-powered platform that monitors Reddit discussions, clusters user feedback,
                and automatically generates pull requests for your codebase.
              </motion.p>

              <motion.div
                variants={fadeInUp}
                className="flex flex-col sm:flex-row gap-4 justify-center"
              >
                <Link href="/signup">
                  <Button size="xl" className="w-full sm:w-auto group">
                    <Github className="w-5 h-5" />
                    Connect GitHub
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </Button>
                </Link>
                <Link href="/app/dashboard">
                  <Button size="xl" variant="outline" className="w-full sm:w-auto">
                    View Demo
                  </Button>
                </Link>
              </motion.div>
            </motion.div>

            <motion.div
              className="mt-20 grid grid-cols-1 md:grid-cols-3 gap-8"
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
            >
              <StepCard
                number={1}
                icon={<Radio className="w-8 h-8" />}
                title="Listen"
                description="Connect your subreddits and keywords. Our AI monitors discussions 24/7, catching every piece of feedback."
                color="orange"
              />
              <StepCard
                number={2}
                icon={<Layers className="w-8 h-8" />}
                title="Cluster"
                description="Similar feedback gets grouped automatically. Each cluster is scored by severity and assigned a type: Bug, Feature, or UX."
                color="blue"
              />
              <StepCard
                number={3}
                icon={<GitPullRequest className="w-8 h-8" />}
                title="PR"
                description="One click to generate a pull request. Our AI writes the code, tests, and opens a PR in your repository."
                color="green"
              />
            </motion.div>
          </div>
        </section>

        <section className="py-20 px-6 bg-gradient-to-b from-transparent to-card/50">
          <div className="max-w-7xl mx-auto">
            <motion.div
              className="text-center mb-16"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
            >
              <h2 className="text-3xl md:text-4xl font-bold mb-4">See it in action</h2>
              <p className="text-muted-foreground">From Reddit post to merged PR in minutes</p>
            </motion.div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* Cluster Card */}
              <motion.div
                className="xl:col-span-4 rounded-2xl border bg-card overflow-hidden glow-orange"
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
              >
                <div className="p-6">
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-reddit flex items-center justify-center shadow-lg shadow-reddit/20">
                        <MessageSquare className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <p className="font-bold">r/yourproduct</p>
                        <p className="text-xs text-muted-foreground">12 similar posts clustered</p>
                      </div>
                    </div>
                    <div className="px-3 py-1.5 rounded-lg bg-severity-high/20 text-severity-high font-bold text-lg">
                      7.2
                    </div>
                  </div>
                  <div className="space-y-4">
                    <div className="p-4 rounded-xl bg-muted/30 border border-white/5">
                      <p className="text-sm text-muted-foreground leading-relaxed italic">
                        &quot;The dark mode toggle doesn&apos;t persist after refresh. Super annoying to set it every time I open the app...&quot;
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <span className="px-3 py-1 rounded-full bg-red-500/10 text-red-400 text-xs font-medium border border-red-500/20">Bug</span>
                      <span className="px-3 py-1 rounded-full bg-orange-500/10 text-orange-400 text-xs font-medium border border-orange-500/20">High Severity</span>
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Terminal Logs */}
              <motion.div
                className="xl:col-span-4 rounded-2xl border bg-black/40 backdrop-blur-xl overflow-hidden self-stretch"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
              >
                <div className="p-4 border-b border-white/5 flex items-center gap-2">
                  <div className="flex gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-red-500/50" />
                    <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/50" />
                    <div className="w-2.5 h-2.5 rounded-full bg-green-500/50" />
                  </div>
                  <span className="text-xs font-mono text-muted-foreground ml-2">node-pipeline.log</span>
                </div>
                <div className="p-6 font-mono text-xs space-y-3">
                  {LOG_STEPS.map((step, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: -10 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true }}
                      transition={{ delay: i * 0.4 }}
                      className="flex items-start gap-3"
                    >
                      <span className="text-white/20 shrink-0">{step.time}</span>
                      <step.icon className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${step.color}`} />
                      <span className="text-white/80">{step.text}</span>
                    </motion.div>
                  ))}
                  <motion.div
                    initial={{ opacity: 0 }}
                    whileInView={{ opacity: 1 }}
                    viewport={{ once: true }}
                    transition={{ delay: 2.5 }}
                    className="flex items-center gap-2 pt-2"
                  >
                    <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                    <span className="text-green-400">Pipeline active</span>
                  </motion.div>
                </div>
              </motion.div>

              {/* PR Card */}
              <motion.div
                className="xl:col-span-4 rounded-2xl border bg-card overflow-hidden glow-green"
                initial={{ opacity: 0, x: 20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
              >
                <div className="p-6">
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-github flex items-center justify-center shadow-lg shadow-github/20">
                        <GitPullRequest className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <p className="font-bold">PR #127</p>
                        <p className="text-xs text-muted-foreground">fix: persist dark mode preference</p>
                      </div>
                    </div>
                  </div>
                  <div className="space-y-4">
                    <div className="font-mono text-[10px] md:text-xs bg-muted/50 rounded-xl p-4 overflow-x-auto border border-white/5">
                      <pre className="text-green-400 space-y-1">
                        <code>{`+ localStorage.setItem('theme', mode)
+ useEffect(() => {
+   const saved = localStorage.getItem('theme')
+   if (saved) setTheme(saved)
+ }, [])`}</code>
                      </pre>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex gap-2">
                        <span className="px-3 py-1 rounded-full bg-green-500/10 text-green-400 text-xs font-medium border border-green-500/20">+24 -3</span>
                        <span className="px-3 py-1 rounded-full bg-green-500/10 text-green-400 text-xs font-medium border border-green-500/20">Tests Passing</span>
                      </div>
                      <div className="w-8 h-8 rounded-full bg-green-500/20 flex items-center justify-center">
                        <CheckCircle2 className="w-4 h-4 text-green-400" />
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        <section className="py-20 px-6">
          <div className="max-w-7xl mx-auto">
            <motion.div
              className="text-center mb-16"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
            >
              <h2 className="text-3xl md:text-4xl font-bold mb-4">Built for developer teams</h2>
              <p className="text-muted-foreground">Ship faster without missing user feedback</p>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <FeatureCard
                icon={<Clock className="w-6 h-6" />}
                title="Save 10+ hours/week"
                description="Stop manually triaging Reddit posts. Let AI do the sorting while you focus on building."
              />
              <FeatureCard
                icon={<Shield className="w-6 h-6" />}
                title="Safe by default"
                description="Every PR goes through your normal review process. Protected directories and workflow limits keep you in control."
              />
              <FeatureCard
                icon={<Zap className="w-6 h-6" />}
                title="Real-time insights"
                description="See severity trends, most requested features, and critical bugs as they emerge in the community."
              />
            </div>
          </div>
        </section>

        <section className="py-20 px-6 bg-gradient-to-t from-transparent to-card/50">
          <div className="max-w-3xl mx-auto text-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
            >
              <h2 className="text-3xl md:text-4xl font-bold mb-6">
                Ready to ship user feedback?
              </h2>
              <p className="text-muted-foreground mb-8">
                Connect your GitHub repository and start turning Reddit discussions into merged PRs today.
              </p>
              <Link href="/signup">
                <Button size="xl" className="group">
                  <Github className="w-5 h-5" />
                  Get Started Free
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </Button>
              </Link>
            </motion.div>
          </div>
        </section>
      </main>

      <footer className="border-t py-12 px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2">
            <Image 
              src="/file.svg" 
              alt="Node" 
              width={100} 
              height={32} 
            />
          </div>
          <div className="flex items-center gap-6 text-sm text-muted-foreground">
            <Link href="#" className="hover:text-foreground transition-colors">Documentation</Link>
            <Link href="#" className="hover:text-foreground transition-colors">Pricing</Link>
            <Link href="#" className="hover:text-foreground transition-colors">Blog</Link>
            <Link href="#" className="hover:text-foreground transition-colors">Support</Link>
          </div>
          <p className="text-sm text-muted-foreground">
            &copy; 2026 Node. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}

function StepCard({
  number,
  icon,
  title,
  description,
  color
}: {
  number: number;
  icon: React.ReactNode;
  title: string;
  description: string;
  color: "orange" | "blue" | "green";
}) {
  const colorClasses = {
    orange: "from-orange-500 to-red-600 bg-orange-500/10 text-orange-400",
    blue: "from-blue-500 to-cyan-600 bg-blue-500/10 text-blue-400",
    green: "from-green-500 to-emerald-600 bg-green-500/10 text-green-400",
  };

  return (
    <motion.div
      className="relative group"
      whileHover={{ y: -4 }}
      transition={{ duration: 0.2 }}
    >
      <div className="absolute -inset-px bg-gradient-to-b from-white/10 to-transparent rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity" />
      <div className="relative rounded-2xl border bg-card p-8 h-full">
        <div className="flex items-center gap-4 mb-6">
          <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${colorClasses[color].split(" ")[0]} ${colorClasses[color].split(" ")[1]} flex items-center justify-center text-white`}>
            {icon}
          </div>
          <span className="text-6xl font-bold text-muted/20">{number}</span>
        </div>
        <h3 className="text-xl font-semibold mb-3">{title}</h3>
        <p className="text-muted-foreground leading-relaxed">{description}</p>
      </div>
    </motion.div>
  );
}

function FeatureCard({
  icon,
  title,
  description
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <motion.div
      className="rounded-xl border bg-card p-6"
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      whileHover={{ scale: 1.02 }}
      transition={{ duration: 0.2 }}
    >
      <div className="w-12 h-12 rounded-lg bg-primary/10 text-primary flex items-center justify-center mb-4">
        {icon}
      </div>
      <h3 className="text-lg font-semibold mb-2">{title}</h3>
      <p className="text-muted-foreground text-sm leading-relaxed">{description}</p>
    </motion.div>
  );
}
