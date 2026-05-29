"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

const TERMINAL_LINES = [
  "$ sudo systemctl start nginx",
  "$ docker-compose up -d",
  '$ pm2 start app.js --name "pro',
];

export default function LandingPage() {
  const router = useRouter();
  const [currentLine, setCurrentLine] = useState(0);
  const [displayedText, setDisplayedText] = useState("");
  const [charIndex, setCharIndex] = useState(0);
  const [status, setStatus] = useState("INITIALIZING AGENT...");

  // Typewriter effect
  useEffect(() => {
    const line = TERMINAL_LINES[currentLine];
    if (charIndex < line.length) {
      const t = setTimeout(() => {
        setDisplayedText((p) => p + line[charIndex]);
        setCharIndex((c) => c + 1);
      }, 60);
      return () => clearTimeout(t);
    } else {
      const t = setTimeout(() => {
        setCurrentLine((l) => (l + 1) % TERMINAL_LINES.length);
        setDisplayedText("");
        setCharIndex(0);
      }, 1500);
      return () => clearTimeout(t);
    }
  }, [charIndex, currentLine]);

  // Status cycling
  useEffect(() => {
    const statuses = [
      "INITIALIZING AGENT...",
      "CONNECTING TO SERVER...",
      "AGENT READY",
    ];
    let i = 0;
    const t = setInterval(() => {
      i = (i + 1) % statuses.length;
      setStatus(statuses[i]);
    }, 2000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="min-h-screen bg-[#f0f0f0] flex flex-col items-center justify-center relative overflow-hidden">
      {/* Geometric decorations */}
      <div
        className="absolute top-8 left-8 w-10 h-10 bg-[#FFD600]"
        style={{ transform: "rotate(45deg)" }}
      />
      <div className="absolute top-8 right-8 w-5 h-5 rounded-full bg-[#FF2D6B]" />
      <div className="absolute bottom-8 left-8 w-16 h-6 bg-[#00D4FF]" />

      {/* Logo icons */}
      <div className="flex gap-3 mb-6">
        <div className="w-14 h-14 bg-[#FF2D6B] flex items-center justify-center">
          <span className="font-mono text-white text-xl font-bold">$_</span>
        </div>
        <div className="w-14 h-14 bg-[#00D4FF] flex items-center justify-center">
          <span className="font-mono text-black text-xl font-bold">≡≡</span>
        </div>
        <div className="w-14 h-14 bg-[#FFD600] flex items-center justify-center">
          <span className="font-mono text-black text-xl font-bold">⚡</span>
        </div>
      </div>

      {/* Title */}
      <h1
        className="text-6xl font-black tracking-widest text-black mb-1"
        style={{ fontFamily: "'Space Mono', monospace", letterSpacing: "0.15em" }}
      >
        ZERO SHELL
      </h1>
      <p
        className="text-sm font-bold tracking-widest mb-2"
        style={{ color: "#00D4FF", fontFamily: "'Space Mono', monospace" }}
      >
        AGENTIC AI SERVER MANAGEMENT
      </p>
      <p
        className="text-sm text-gray-600 mb-8"
        style={{ fontFamily: "'Space Mono', monospace" }}
      >
        &quot;Deploy. Debug. Deliver – Manage Server with ZeroShell Agent&quot;
      </p>

      {/* Terminal window */}
      <div
        className="w-[500px] rounded-none mb-6"
        style={{
          background: "#0d1117",
          border: "none",
          boxShadow: "0 8px 32px rgba(0,0,0,0.4)",
        }}
      >
        {/* Terminal header */}
        <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-800">
          <div className="w-3 h-3 rounded-full bg-[#FF5F57]" />
          <div className="w-3 h-3 rounded-full bg-[#FFBD2E]" />
          <div className="w-3 h-3 rounded-full bg-[#28C840]" />
          <span
            className="ml-3 text-xs text-gray-400"
            style={{ fontFamily: "'Space Mono', monospace" }}
          >
            root@zeroshell:~#
          </span>
        </div>
        {/* Terminal body */}
        <div className="p-5 min-h-[120px]">
          {TERMINAL_LINES.slice(0, currentLine).map((line, i) => (
            <div
              key={i}
              className="text-sm mb-2"
              style={{ fontFamily: "'Space Mono', monospace", color: "#00D4FF" }}
            >
              {line}
            </div>
          ))}
          <div
            className="text-sm"
            style={{ fontFamily: "'Space Mono', monospace", color: "#00D4FF" }}
          >
            {displayedText}
            <span className="animate-pulse">█</span>
          </div>
        </div>
      </div>

      {/* Status */}
      <div className="flex items-center gap-3 mb-10">
        <div
          className="w-6 h-6 bg-[#FFD600] flex items-center justify-center"
          style={{ transform: "rotate(45deg)" }}
        >
          <span
            className="text-black text-xs font-bold"
            style={{ transform: "rotate(-45deg)" }}
          >
            ⚡
          </span>
        </div>
        <span
          className="text-sm font-bold text-black tracking-widest"
          style={{ fontFamily: "'Space Mono', monospace" }}
        >
          {status}
        </span>
      </div>

      {/* CTA Buttons */}
      <div className="flex gap-4">
        <Link
          href="/dashboard"
          className="px-8 py-3 bg-black text-white font-bold tracking-widest text-sm hover:bg-gray-900 transition-colors"
          style={{ fontFamily: "'Space Mono', monospace" }}
        >
          LAUNCH DASHBOARD →
        </Link>
        <Link
          href="/auth"
          className="px-8 py-3 bg-transparent text-black font-bold tracking-widest text-sm border-2 border-black hover:bg-black hover:text-white transition-colors"
          style={{ fontFamily: "'Space Mono', monospace" }}
        >
          LOGIN / REGISTER
        </Link>
      </div>
    </div>
  );
}
