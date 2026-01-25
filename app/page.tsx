"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { InteractiveNodeBg } from "@/components/InteractiveNodeBg";
import { SeeItInActionSection } from "@/components/SeeItInActionSection";
import {
  Github,
  ArrowRight,
  Zap,
  Shield,
  Clock,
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


          </div>
        </section>

        <SeeItInActionSection />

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
