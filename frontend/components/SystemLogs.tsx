"use client";
import { useEffect, useRef } from "react";

interface LogEntry {
  message: string;
  type: "INSTALL" | "COMPLETE" | "ERROR" | "WARN" | "INFO";
  timestamp: string;
}

interface Props {
  logs: LogEntry[];
  onClear: () => void;
}

const LOG_STYLES: Record<string, string> = {
  INSTALL: "log-install",
  COMPLETE: "log-complete",
  ERROR: "log-error",
  WARN: "log-warn",
  INFO: "log-info",
};

const LOG_COLORS: Record<string, string> = {
  INSTALL: "#FFD600",
  COMPLETE: "#00ff88",
  ERROR: "#FF2D6B",
  WARN: "#ff8c00",
  INFO: "#00D4FF",
};

export default function SystemLogs({ logs, onClear }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  return (
    <div className="bg-[#111] border border-[#222]">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-[#222]">
        <h3
          className="text-sm font-black tracking-widest text-white"
          style={{ fontFamily: "'Space Mono', monospace" }}
        >
          SYSTEM LOGS
        </h3>
        <button
          onClick={onClear}
          className="px-4 py-1 bg-[#FF2D6B] text-white text-xs font-bold font-mono tracking-widest hover:bg-pink-600 transition-colors"
        >
          CLEAR
        </button>
      </div>

      {/* Log entries */}
      <div className="max-h-64 overflow-y-auto">
        {logs.length === 0 ? (
          <div className="px-5 py-8 text-center text-gray-600 text-xs font-mono">
            No logs yet. Deploy an application to see logs here.
          </div>
        ) : (
          logs.map((log, i) => (
            <div
              key={i}
              className={`flex items-center justify-between px-5 py-3 border-b border-[#1a1a1a] ${LOG_STYLES[log.type] || "log-info"}`}
            >
              <span
                className="text-xs font-mono flex-1"
                style={{ color: LOG_COLORS[log.type] || "#fff" }}
              >
                <span className="font-bold mr-2">[{log.type}]</span>
                {log.message}
              </span>
              <span className="text-[10px] text-gray-500 font-mono ml-4 flex-shrink-0">
                {log.timestamp}
              </span>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
