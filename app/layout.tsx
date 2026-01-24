import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope"
});

export const metadata: Metadata = {
  title: "Node - Turn Reddit Feedback into Shipped PRs",
  description: "AI-powered platform that listens to Reddit, clusters feedback, and automatically generates pull requests for your codebase.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className={`${manrope.variable} font-sans`}>{children}</body>
    </html>
  );
}
