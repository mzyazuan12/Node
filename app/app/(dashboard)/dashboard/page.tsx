"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Layers,
  GitPullRequest,
  Hammer,
  TrendingUp,
  ArrowUpRight,
  Bug,
  Sparkles,
  Palette,
  MessageSquare,
  Clock,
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

const severityData = [
  { date: "Mon", severity: 4.2 },
  { date: "Tue", severity: 5.8 },
  { date: "Wed", severity: 6.1 },
  { date: "Thu", severity: 7.3 },
  { date: "Fri", severity: 5.5 },
  { date: "Sat", severity: 4.8 },
  { date: "Sun", severity: 6.9 },
];

const typeData = [
  { name: "Bug", value: 45, color: "#EF4444" },
  { name: "Feature", value: 35, color: "#3B82F6" },
  { name: "UX", value: 20, color: "#A855F7" },
];

const latestClusters = [
  {
    id: "1",
    title: "Dark mode doesn't persist after refresh",
    type: "bug",
    severity: 7.2,
    posts: 12,
    time: "2h ago",
  },
  {
    id: "2",
    title: "Add keyboard shortcuts for common actions",
    type: "feature",
    severity: 5.8,
    posts: 8,
    time: "4h ago",
  },
  {
    id: "3",
    title: "Mobile navigation is confusing",
    type: "ux",
    severity: 6.5,
    posts: 15,
    time: "6h ago",
  },
  {
    id: "4",
    title: "Export to CSV not working properly",
    type: "bug",
    severity: 8.1,
    posts: 23,
    time: "8h ago",
  },
];

const statCards = [
  {
    title: "Top Cluster Today",
    value: "Dark mode bug",
    change: "+2.3 severity",
    icon: TrendingUp,
    color: "orange",
  },
  {
    title: "Open Clusters",
    value: "24",
    change: "+3 today",
    icon: Layers,
    color: "blue",
  },
  {
    title: "Builds in Progress",
    value: "3",
    change: "1 queued",
    icon: Hammer,
    color: "yellow",
  },
  {
    title: "PRs This Week",
    value: "8",
    change: "+2 merged",
    icon: GitPullRequest,
    color: "green",
  },
];

export default function DashboardPage() {
  return (
    <div className="p-6 lg:p-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">Overview of your Reddit feedback pipeline</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card, i) => (
          <motion.div
            key={card.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
          >
            <Card className="relative overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {card.title}
                </CardTitle>
                <card.icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{card.value}</div>
                <p className="text-xs text-muted-foreground mt-1">{card.change}</p>
              </CardContent>
              <div
                className={`absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r ${
                  card.color === "orange"
                    ? "from-orange-500 to-red-500"
                    : card.color === "blue"
                    ? "from-blue-500 to-cyan-500"
                    : card.color === "yellow"
                    ? "from-yellow-500 to-orange-500"
                    : "from-green-500 to-emerald-500"
                }`}
              />
            </Card>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg">Severity Over Time</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={severityData}>
                  <defs>
                    <linearGradient id="severityGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#FF4500" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#FF4500" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#888", fontSize: 12 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#888", fontSize: 12 }}
                    domain={[0, 10]}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#1a1a1a",
                      border: "1px solid #333",
                      borderRadius: "8px",
                    }}
                    labelStyle={{ color: "#888" }}
                  />
                  <Area
                    type="monotone"
                    dataKey="severity"
                    stroke="#FF4500"
                    strokeWidth={2}
                    fill="url(#severityGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Clusters by Type</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={typeData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={70}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {typeData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#1a1a1a",
                      border: "1px solid #333",
                      borderRadius: "8px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex justify-center gap-6 mt-4">
              {typeData.map((item) => (
                <div key={item.name} className="flex items-center gap-2">
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-sm text-muted-foreground">{item.name}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Latest Clusters</CardTitle>
          <Link href="/app/clusters">
            <Button variant="ghost" size="sm">
              View all
              <ArrowUpRight className="w-4 h-4 ml-1" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {latestClusters.map((cluster, i) => (
              <motion.div
                key={cluster.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.1 }}
              >
                <Link href={`/app/clusters/${cluster.id}`}>
                  <div className="flex items-center justify-between p-4 rounded-lg border bg-card hover:bg-muted/50 transition-colors">
                    <div className="flex items-center gap-4">
                      <div
                        className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                          cluster.type === "bug"
                            ? "bg-red-500/10 text-red-400"
                            : cluster.type === "feature"
                            ? "bg-blue-500/10 text-blue-400"
                            : "bg-purple-500/10 text-purple-400"
                        }`}
                      >
                        {cluster.type === "bug" ? (
                          <Bug className="w-5 h-5" />
                        ) : cluster.type === "feature" ? (
                          <Sparkles className="w-5 h-5" />
                        ) : (
                          <Palette className="w-5 h-5" />
                        )}
                      </div>
                      <div>
                        <p className="font-medium">{cluster.title}</p>
                        <div className="flex items-center gap-3 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <MessageSquare className="w-3 h-3" />
                            {cluster.posts} posts
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {cluster.time}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge
                        variant={
                          cluster.type === "bug"
                            ? "bug"
                            : cluster.type === "feature"
                            ? "feature"
                            : "ux"
                        }
                      >
                        {cluster.type}
                      </Badge>
                      <div
                        className={`px-3 py-1 rounded-full text-sm font-medium ${
                          cluster.severity >= 7
                            ? "bg-severity-critical/20 text-severity-critical"
                            : cluster.severity >= 5
                            ? "bg-severity-medium/20 text-severity-medium"
                            : "bg-severity-low/20 text-severity-low"
                        }`}
                      >
                        {cluster.severity}
                      </div>
                    </div>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
