"use client";
import { useState } from "react";
import axios from "axios";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const TEST_TYPES = ["UNIT", "INTEGRATION", "API", "SECURITY", "PERFORMANCE", "E2E"];
const FRAMEWORKS = ["Auto-detect", "Jest", "Pytest", "Mocha", "Vitest", "JUnit"];

interface Section {
  title: string;
  description: string;
  code: string;
}

interface Props {
  repoUrl: string;
  onClose: () => void;
}

export default function TestCasesModal({ repoUrl, onClose }: Props) {
  const [url, setUrl] = useState(repoUrl || "");
  const [framework, setFramework] = useState("Auto-detect");
  const [selectedTypes, setSelectedTypes] = useState<string[]>(["INTEGRATION", "API", "SECURITY"]);
  const [customInstructions, setCustomInstructions] = useState("");
  const [loading, setLoading] = useState(false);
  const [sections, setSections] = useState<Section[]>([]);
  const [analyzing, setAnalyzing] = useState(false);

  const toggleType = (t: string) => {
    setSelectedTypes((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]
    );
  };

  const generate = async () => {
    if (!url) return;
    setLoading(true);
    setAnalyzing(true);
    setSections([]);
    try {
      const res = await axios.post(`${API}/api/testcases/generate`, {
        repo_url: url,
        framework,
        test_types: selectedTypes.map((t) => t.toLowerCase()),
        custom_instructions: customInstructions,
      });
      setSections(res.data.sections || []);
    } catch (err: any) {
      setSections([
        {
          title: "ERROR",
          description: "Failed to generate test cases",
          code: err.response?.data?.detail || err.message,
        },
      ]);
    } finally {
      setLoading(false);
      setAnalyzing(false);
    }
  };

  const downloadAll = () => {
    const content = sections
      .map((s) => `// === ${s.title} ===\n// ${s.description}\n\n${s.code}`)
      .join("\n\n\n");
    const blob = new Blob([content], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "zeroshell-tests.js";
    a.click();
  };

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
      <div className="bg-white w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-[#FF2D6B] flex items-center justify-center">
              <span className="text-white text-xs font-bold">🧪</span>
            </div>
            <div>
              <h2
                className="text-sm font-black tracking-widest text-black"
                style={{ fontFamily: "'Space Mono', monospace" }}
              >
                TEST CASE GENERATION
              </h2>
              <p className="text-[10px] text-gray-500 font-mono tracking-widest">
                COMPREHENSIVE API & FUNCTIONALITY TESTING
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {sections.length > 0 && (
              <button
                onClick={downloadAll}
                className="px-4 py-2 bg-[#FFD600] text-black text-xs font-bold font-mono tracking-widest hover:bg-yellow-400 transition-colors"
              >
                ↓ DOWNLOAD
              </button>
            )}
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-black text-xl font-bold"
            >
              ×
            </button>
          </div>
        </div>

        <div className="flex flex-1 overflow-hidden">
          {/* Left panel */}
          <div className="w-80 flex-shrink-0 border-r border-gray-200 p-5 overflow-y-auto">
            <div className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-gray-600 mb-1 font-mono tracking-widest">
                  GITHUB REPOSITORY URL
                </label>
                <input
                  className="w-full border-2 border-gray-300 p-2 text-xs font-mono outline-none focus:border-black text-black bg-white"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://github.com/user/repo.git"
                  autoComplete="off"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-600 mb-1 font-mono tracking-widest">
                  TESTING FRAMEWORK
                </label>
                <select
                  className="w-full border-2 border-gray-300 p-2 text-xs font-mono outline-none focus:border-black bg-white text-black"
                  value={framework}
                  onChange={(e) => setFramework(e.target.value)}
                >
                  {FRAMEWORKS.map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-600 mb-2 font-mono tracking-widest">
                  TEST TYPES
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {TEST_TYPES.map((t) => (
                    <button
                      key={t}
                      onClick={() => toggleType(t)}
                      className={`py-2 text-[10px] font-bold font-mono tracking-widest border-2 transition-colors ${
                        selectedTypes.includes(t)
                          ? "bg-[#00D4FF] text-black border-[#00D4FF]"
                          : "bg-white text-gray-500 border-gray-300 hover:border-gray-400"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-600 mb-1 font-mono tracking-widest">
                  CUSTOM INSTRUCTIONS{" "}
                  <span className="text-gray-400">(OPTIONAL)</span>
                </label>
                <textarea
                  className="w-full border-2 border-gray-300 p-2 text-xs font-mono outline-none focus:border-black resize-none text-black bg-white"
                  rows={4}
                  value={customInstructions}
                  onChange={(e) => setCustomInstructions(e.target.value)}
                  placeholder="e.g., Focus on testing the payment API endpoints, check rate limiting on user registration, test file upload security..."
                />
              </div>

              <button
                onClick={generate}
                disabled={loading || !url}
                className="w-full py-3 bg-[#FF2D6B] text-white text-xs font-bold font-mono tracking-widest hover:bg-pink-600 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <span className="animate-spin">⟳</span> GENERATING TEST CASES...
                  </>
                ) : (
                  "GENERATE TEST CASES"
                )}
              </button>
            </div>
          </div>

          {/* Right panel */}
          <div className="flex-1 overflow-y-auto p-5 bg-gray-50">
            {analyzing && (
              <div className="flex flex-col items-center justify-center h-full gap-4">
                <div
                  className="w-20 h-20 bg-[#FF2D6B] flex items-center justify-center animate-pulse"
                  style={{ transform: "rotate(45deg)" }}
                >
                  <span
                    className="text-white text-2xl"
                    style={{ transform: "rotate(-45deg)" }}
                  >
                    🧪
                  </span>
                </div>
                <div className="text-center">
                  <p
                    className="text-sm font-black tracking-widest text-black"
                    style={{ fontFamily: "'Space Mono', monospace" }}
                  >
                    ANALYZING REPOSITORY
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    Scanning code structure and generating comprehensive test cases...
                  </p>
                </div>
              </div>
            )}

            {!analyzing && sections.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full gap-3 text-gray-400">
                <div
                  className="w-16 h-16 bg-gray-200 flex items-center justify-center"
                  style={{ transform: "rotate(45deg)" }}
                >
                  <span style={{ transform: "rotate(-45deg)" }}>🧪</span>
                </div>
                <p className="text-xs font-mono text-center">
                  Enter a repository URL and click Generate to create test cases
                </p>
              </div>
            )}

            {sections.map((section, i) => (
              <div key={i} className="mb-6">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-sm">🌐</span>
                  <h3
                    className="text-sm font-black tracking-widest text-black"
                    style={{ fontFamily: "'Space Mono', monospace" }}
                  >
                    {section.title}
                  </h3>
                </div>
                <p className="text-xs text-gray-600 mb-3">{section.description}</p>
                <div className="bg-[#0d1117] rounded-none overflow-x-auto">
                  <pre className="p-4 text-xs font-mono text-[#00D4FF] whitespace-pre-wrap">
                    {section.code}
                  </pre>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
