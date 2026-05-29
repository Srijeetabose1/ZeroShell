"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [form, setForm] = useState({ email: "", password: "", name: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { email: form.email, password: form.password }
          : { email: form.email, password: form.password, name: form.name };
      const res = await axios.post(`${API}${endpoint}`, payload);
      localStorage.setItem("zs_token", res.data.token);
      localStorage.setItem("zs_user", JSON.stringify(res.data.user));
      router.push("/dashboard");
    } catch (err: any) {
      setError(err.response?.data?.detail || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0A0A] flex items-center justify-center">
      {/* Decorations */}
      <div
        className="absolute top-8 left-8 w-8 h-8 bg-[#FFD600]"
        style={{ transform: "rotate(45deg)" }}
      />
      <div className="absolute bottom-8 right-8 w-4 h-4 rounded-full bg-[#FF2D6B]" />

      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex justify-center gap-2 mb-4">
            <div className="w-10 h-10 bg-[#FF2D6B] flex items-center justify-center">
              <span className="font-mono text-white text-sm font-bold">$_</span>
            </div>
            <div className="w-10 h-10 bg-[#00D4FF] flex items-center justify-center">
              <span className="font-mono text-black text-sm font-bold">≡</span>
            </div>
          </div>
          <h1
            className="text-3xl font-black text-white tracking-widest"
            style={{ fontFamily: "'Space Mono', monospace" }}
          >
            ZERO SHELL
          </h1>
          <p className="text-[#00D4FF] text-xs tracking-widest mt-1 font-mono">
            DEVOPS AI AGENT
          </p>
        </div>

        {/* Card */}
        <div className="bg-[#111] border border-[#222] p-8">
          {/* Tabs */}
          <div className="flex mb-6 border-b border-[#222]">
            {(["login", "register"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`flex-1 py-3 text-xs font-bold tracking-widest font-mono uppercase transition-colors ${
                  mode === m
                    ? "text-[#00D4FF] border-b-2 border-[#00D4FF]"
                    : "text-gray-500 hover:text-gray-300"
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label className="block text-xs font-bold text-gray-400 mb-1 font-mono tracking-widest">
                  NAME
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="zs-input"
                  placeholder="Your name"
                  required
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-bold text-gray-400 mb-1 font-mono tracking-widest">
                EMAIL
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="zs-input"
                placeholder="you@example.com"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-400 mb-1 font-mono tracking-widest">
                PASSWORD
              </label>
              <input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="zs-input"
                placeholder="••••••••"
                required
              />
            </div>

            {error && (
              <div className="bg-[#FF2D6B]/10 border border-[#FF2D6B]/30 p-3 text-[#FF2D6B] text-xs font-mono">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-[#00D4FF] text-black font-bold text-sm tracking-widest font-mono hover:bg-[#00b8d9] transition-colors disabled:opacity-50"
            >
              {loading ? "CONNECTING..." : mode === "login" ? "LOGIN →" : "REGISTER →"}
            </button>
          </form>

          <p className="text-center text-gray-600 text-xs mt-4 font-mono">
            <button
              onClick={() => router.push("/dashboard")}
              className="text-gray-500 hover:text-gray-300 underline"
            >
              Skip — use without account
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
