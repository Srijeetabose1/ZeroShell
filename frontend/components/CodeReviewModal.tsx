"use client";
import { useState } from "react";
import axios from "axios";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

interface Issue {
  severity: "HIGH" | "MEDIUM" | "LOW";
  file: string;
  description: string;
  suggestion: string;
}

interface ReviewResult {
  summary: string;
  score: number;
  issues: Issue[];
}

interface Props {
  repoUrl: string;
  onClose: () => void;
}

const SEVERITY_COLORS: Record<string, string> = {
  HIGH: "#FF2D6B",
  MEDIUM: "#FFD600",
  LOW: "#00D4FF",
};

export default function CodeReviewModal({ repoUrl, onClose }: Props) {
  const [url, setUrl] = useState(repoUrl || "");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ReviewResult | null>(null);
  const [error, setError] = useState("");

  const generate = async () => {
    if (!url) return;
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const res = await axios.post(`${API}/api/codereview/generate`, {
        repo_url: url,
        focus_areas: ["security", "performance", "code quality", "best practices"],
      });
      setResult(res.data);
    } catch (err: any) {
      setError(err.response?.data?.detail || "Failed to generate code review");
    } finally {
      setLoading(false);
    }
  };

  const scoreColor =
    result?.score && result.score >= 80
      ? "#00ff88"
      : result?.score && result.score >= 60
      ? "#FFD600"
      : "#FF2D6B";

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
      <div className="bg-white w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-[#FFD600] flex items-center justify-center">
              <span className="text-black text-xs font-bold">⚡</span>
            </div>
            <div>
              <h2
                className="text-sm font-black tracking-widest text-black"
                style={{ fontFamily: "'Space Mono', monospace" }}
              >
                CODE REVIEW
              </h2>
              <p className="text-[10px] text-gray-500 font-mono tracking-widest">
                AI-POWERED CODE ANALYSIS
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-black text-xl font-bold"
          >
            ×
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {/* Input */}
          <div className="flex gap-3 mb-6">
            <input
              className="flex-1 border-2 border-gray-300 p-3 text-xs font-mono outline-none focus:border-black text-black bg-white"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://github.com/user/repo.git"
              autoComplete="off"
            />
            <button
              onClick={generate}
              disabled={loading || !url}
              className="px-6 py-3 bg-[#FFD600] text-black text-xs font-bold font-mono tracking-widest hover:bg-yellow-400 transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              {loading ? "⟳ ANALYZING..." : "REVIEW CODE"}
            </button>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 p-4 text-red-600 text-xs font-mono mb-4">
              {error}
            </div>
          )}

          {loading && (
            <div className="flex flex-col items-center justify-center py-16 gap-4">
              <div
                className="w-16 h-16 bg-[#FFD600] flex items-center justify-center animate-pulse"
                style={{ transform: "rotate(45deg)" }}
              >
                <span
                  className="text-black text-xl"
                  style={{ transform: "rotate(-45deg)" }}
                >
                  ⚡
                </span>
              </div>
              <p
                className="text-sm font-black tracking-widest text-black"
                style={{ fontFamily: "'Space Mono', monospace" }}
              >
                ANALYZING CODE...
              </p>
              <p className="text-xs text-gray-500">
                Gemini is reviewing your repository for issues and improvements...
              </p>
            </div>
          )}

          {result && (
            <div className="space-y-5">
              {/* Score + Summary */}
              <div className="flex gap-4">
                <div
                  className="w-20 h-20 flex-shrink-0 flex flex-col items-center justify-center border-4"
                  style={{ borderColor: scoreColor }}
                >
                  <span
                    className="text-2xl font-black"
                    style={{ color: scoreColor, fontFamily: "'Space Mono', monospace" }}
                  >
                    {result.score}
                  </span>
                  <span className="text-[9px] text-gray-500 font-mono">/100</span>
                </div>
                <div className="flex-1 bg-gray-50 border border-gray-200 p-4">
                  <h3
                    className="text-xs font-black tracking-widest text-black mb-2"
                    style={{ fontFamily: "'Space Mono', monospace" }}
                  >
                    SUMMARY
                  </h3>
                  <p className="text-xs text-gray-700 leading-relaxed">{result.summary}</p>
                </div>
              </div>

              {/* Issues */}
              <div>
                <h3
                  className="text-xs font-black tracking-widest text-black mb-3"
                  style={{ fontFamily: "'Space Mono', monospace" }}
                >
                  ISSUES FOUND ({result.issues?.length || 0})
                </h3>
                <div className="space-y-3">
                  {(result.issues || []).map((issue, i) => (
                    <div
                      key={i}
                      className="border-l-4 pl-4 py-3 bg-gray-50"
                      style={{ borderColor: SEVERITY_COLORS[issue.severity] || "#ccc" }}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <span
                          className="text-[10px] font-bold font-mono px-2 py-0.5"
                          style={{
                            background: SEVERITY_COLORS[issue.severity] || "#ccc",
                            color: issue.severity === "MEDIUM" ? "#000" : "#fff",
                          }}
                        >
                          {issue.severity}
                        </span>
                        <span className="text-[10px] text-gray-500 font-mono">{issue.file}</span>
                      </div>
                      <p className="text-xs text-gray-800 mb-1">{issue.description}</p>
                      <p className="text-[11px] text-gray-500 italic">
                        💡 {issue.suggestion}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
