"use client";

/**
 * CLEAN VERSION - REWRITTEN TO FIX RUNTIME ERRORS
 */

import Image from "next/image";
import { motion } from "framer-motion";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { InteractiveNodeBg } from "@/components/InteractiveNodeBg";
import { SeeItInActionSection, NodeTextReveal } from "@/components/SeeItInActionSection";
import { GitHubContributionGraph } from "@/components/GitHubContributionGraph";
import { RedditIntegrationPreview } from "@/components/RedditIntegrationPreview";
import {
  Github,
  ArrowRight,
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

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-black relative overflow-hidden selection:bg-orange-500/30">
      <InteractiveNodeBg />
      
      <nav className="fixed top-0 left-0 right-0 z-50 glass border-b border-white/5">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <Image 
              src="/file.svg" 
              alt="Node" 
              width={100} 
              height={32} 
              priority
            />
          </Link>
          <div className="flex items-center gap-4">
            <Link href="/login">
              <Button variant="ghost" size="sm" className="text-white/70 hover:text-white">Sign In</Button>
            </Link>
            <Link href="/signup">
              <Button size="sm" className="bg-white text-black hover:bg-white/90">Get Started</Button>
            </Link>
          </div>
        </div>
      </nav>

      <div className="relative z-20 bg-black">
        <main className="relative z-10">
<section className="pt-40 pb-32 px-6 relative overflow-hidden">
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="absolute w-[800px] h-[600px] bg-orange-500/10 blur-[150px] rounded-full animate-pulse" style={{ animationDuration: '4s' }} />
                <div className="absolute w-[600px] h-[400px] bg-orange-400/15 blur-[100px] rounded-full" />
              </div>
              <div className="max-w-7xl mx-auto relative z-10">
              <motion.div
                className="text-center max-w-4xl mx-auto"
                initial="initial"
                animate="animate"
                variants={stagger}
              >
                <motion.h1
                  variants={fadeInUp}
                  className="text-6xl md:text-8xl font-bold mb-8 leading-[1.1] tracking-tighter text-white"
                >
                  {"Ship user feedback directly to your codebase".split(" ").map((word, i) => (
                    <motion.span
                      key={i}
                      animate={{ 
                        color: ["rgb(255, 255, 255)", "rgb(249, 115, 22)", "rgb(255, 255, 255)"] 
                      }}
                      transition={{
                        duration: 4,
                        repeat: Infinity,
                        delay: i * 0.15,
                        ease: "easeInOut"
                      }}
                      className="inline-block mr-[0.2em]"
                    >
                      {word}
                    </motion.span>
                  ))}
                </motion.h1>

                <motion.p
                  variants={fadeInUp}
                  className="text-xl text-white/50 mb-12 max-w-2xl mx-auto font-medium"
                >
                  AI-powered platform that monitors Reddit discussions, clusters user feedback,
                  and automatically generates pull requests for your codebase.
                </motion.p>

                <motion.div
                  variants={fadeInUp}
                  className="flex flex-col sm:flex-row gap-4 justify-center"
                >
                  <Link href="/signup">
                    <Button size="xl" className="bg-orange-500 hover:bg-orange-600 text-white border-none px-8">
                      <Github className="w-5 h-5 mr-2" />
                      Connect GitHub
                      <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
                    </Button>
                  </Link>
                  <Link href="/app/dashboard">
                    <Button size="xl" variant="outline" className="border-white/10 text-white hover:bg-white/5 px-8">
                      View Demo
                    </Button>
                  </Link>
                </motion.div>
              </motion.div>
            </div>
          </section>

          {/* This section handles its own scroll container */}
          <SeeItInActionSection />

<section className="py-32 px-6 bg-black text-white">
              <div className="max-w-7xl mx-auto">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-24 items-center">
                  <motion.div
                    initial={{ opacity: 0, x: -30 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.6 }}
                    className="lg:pl-0 lg:pr-4"
                  >
                    <p className="text-sm uppercase tracking-widest text-white/40 mb-4 font-medium">GitHub Integration</p>
                    <h2 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tighter text-white leading-[1.1] mb-6">
                      <span className="text-2xl md:text-3xl block text-white/60 mb-2 tracking-normal">Automatically contribute to</span>
                      your GitHub with a single{" "}
                      <span className="animate-shimmer-orange">click</span>
                      <span className="text-xl md:text-2xl block text-white/50 mt-3 tracking-normal">No manual commits required</span>
                    </h2>
                    <p className="text-lg text-white/50 max-w-md">
                      Watch your contribution graph light up as feedback transforms into pull requests automatically.
                    </p>
                  </motion.div>
                  
                  <motion.div
                    initial={{ opacity: 0, x: 30 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.6, delay: 0.2 }}
                    className="flex justify-center lg:justify-end lg:pr-0 lg:pl-6"
                  >
                    <GitHubContributionGraph />
                  </motion.div>
                </div>
              </div>
            </section>

            <section className="relative">
              <div className="grid grid-cols-1 lg:grid-cols-2">
                <div className="bg-black py-32 px-6 lg:px-12 relative overflow-hidden order-2 lg:order-1">
                  <div 
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background: "radial-gradient(ellipse at center, transparent 60%, rgba(0,0,0,0.6) 100%)",
                    }}
                  />
                  <motion.div
                    initial={{ opacity: 0, x: -30 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.6 }}
                    className="relative z-10 flex justify-center lg:justify-start lg:pl-8"
                  >
                    <RedditIntegrationPreview />
                  </motion.div>
                </div>
                
                <div className="bg-white py-32 px-6 lg:px-12 order-1 lg:order-2">
                    <motion.div
                      initial={{ opacity: 0, x: 30 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.6, delay: 0.2 }}
                      className="max-w-2xl lg:ml-auto lg:mr-0 lg:pr-0"
                    >
                      <div className="flex items-center gap-4 mb-6">
                        <div className="w-14 h-14 rounded-xl bg-[#FF4500] flex items-center justify-center">
                          <svg className="w-8 h-8 text-white" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M12 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm5.01 4.744c.688 0 1.25.561 1.25 1.249a1.25 1.25 0 0 1-2.498.056l-2.597-.547-.8 3.747c1.824.07 3.48.632 4.674 1.488.308-.309.73-.491 1.207-.491.968 0 1.754.786 1.754 1.754 0 .716-.435 1.333-1.01 1.614a3.111 3.111 0 0 1 .042.52c0 2.694-3.13 4.87-7.004 4.87-3.874 0-7.004-2.176-7.004-4.87 0-.183.015-.366.043-.534A1.748 1.748 0 0 1 4.028 12c0-.968.786-1.754 1.754-1.754.463 0 .898.196 1.207.49 1.207-.883 2.878-1.43 4.744-1.487l.885-4.182a.342.342 0 0 1 .14-.197.35.35 0 0 1 .238-.042l2.906.617a1.214 1.214 0 0 1 1.108-.701zM9.25 12C8.561 12 8 12.562 8 13.25c0 .687.561 1.248 1.25 1.248.687 0 1.248-.561 1.248-1.249 0-.688-.561-1.249-1.249-1.249zm5.5 0c-.687 0-1.248.561-1.248 1.25 0 .687.561 1.248 1.249 1.248.688 0 1.249-.561 1.249-1.249 0-.687-.562-1.249-1.25-1.249zm-5.466 3.99a.327.327 0 0 0-.231.094.33.33 0 0 0 0 .463c.842.842 2.484.913 2.961.913.477 0 2.105-.056 2.961-.913a.361.361 0 0 0 .029-.463.33.33 0 0 0-.464 0c-.547.533-1.684.73-2.512.73-.828 0-1.979-.196-2.512-.73a.326.326 0 0 0-.232-.095z"/>
                          </svg>
                        </div>
                        <p className="text-base uppercase tracking-widest text-black/40 font-medium">Reddit Monitoring</p>
                      </div>
                      <h2 className="text-5xl md:text-6xl lg:text-7xl font-bold tracking-tighter text-black leading-[1.1] mb-8">
                        <span className="text-3xl md:text-4xl block text-black/50 mb-3 tracking-normal">Fetches up-to-date</span>
                        community{" "}
                        <span className="animate-shimmer-orange">feedback</span>
                        <span className="text-2xl md:text-3xl block text-black/40 mt-4 tracking-normal">Real-time Reddit monitoring</span>
                      </h2>
                      <p className="text-xl text-black/50 max-w-lg">
                        Configure subreddits, keywords, and thread URLs. We handle the rest—ingesting, clustering, and prioritizing feedback.
                      </p>
                    </motion.div>
                </div>
              </div>
            </section>

          <section className="py-40 px-6 bg-black relative overflow-hidden">
            <div className="absolute inset-0 bg-orange-500/5 blur-[120px] rounded-full -translate-y-1/2" />
            <div className="max-w-3xl mx-auto text-center relative z-10">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
              >
                <h2 className="text-4xl md:text-6xl font-bold mb-8 tracking-tighter text-white">
                  Ready to ship user feedback?
                </h2>
                <p className="text-xl text-white/50 mb-12">
                  Connect your GitHub repository and start turning Reddit discussions into merged PRs today.
                </p>
                <Link href="/signup">
                  <Button size="xl" className="bg-white text-black hover:bg-white/90 px-10 h-16 text-lg font-bold">
                    <Github className="w-6 h-6 mr-2" />
                    Get Started Free
                    <ArrowRight className="w-5 h-5 ml-2" />
                  </Button>
                </Link>
              </motion.div>
            </div>
          </section>
        </main>

        <footer className="border-t border-white/5 py-20 px-6 bg-black relative z-30">
            <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-10">
              <div className="flex items-center gap-2">
              </div>
              <div className="flex items-center gap-8 text-sm text-white/40 font-medium">
                <Link href="#" className="hover:text-white transition-colors">Documentation</Link>
                <Link href="#" className="hover:text-white transition-colors">Pricing</Link>
                <Link href="#" className="hover:text-white transition-colors">Blog</Link>
                <Link href="#" className="hover:text-white transition-colors">Support</Link>
              </div>
              <p className="text-sm text-white/20">
                &copy; 2026 Node. All rights reserved.
              </p>
            </div>
        </footer>
      </div>

      <div className="fixed bottom-0 left-0 right-0 z-0 h-[400px] pointer-events-none flex items-center justify-center">
        <NodeTextReveal />
      </div>
      <div className="h-[400px] relative z-0" />
    </div>
  );
}
