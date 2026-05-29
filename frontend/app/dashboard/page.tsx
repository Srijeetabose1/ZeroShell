"use client";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { io, Socket } from "socket.io-client";
import SystemLogs from "@/components/SystemLogs";
import FixBhai from "@/components/FixBhai";
import CodeReviewModal from "@/components/CodeReviewModal";
import TestCasesModal from "@/components/TestCasesModal";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:8000";

interface LogEntry {
  message: string;
  type: "INSTALL" | "COMPLETE" | "ERROR" | "WARN" | "INFO";
  timestamp: string;
}

interface EnvVar {
  key: string;
  value: string;
}

const AVAILABLE_SERVERS = [
  { label: "Available Server", ip: "10.50.60.104", host: "server", username: "server" },
];

export default function Dashboard() {
  const router = useRouter();

  // Server connection state
  const [serverMode, setServerMode] = useState<"available" | "custom">("available");
  const [customHost, setCustomHost] = useState("");
  const [customIp, setCustomIp] = useState("");
  const [customUsername, setCustomUsername] = useState("");
  const [customPassword, setCustomPassword] = useState("");
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);

  // Deployment state
  const [projectName, setProjectName] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [port, setPort] = useState("3000");
  const [proxyName, setProxyName] = useState("");
  const [productionReady, setProductionReady] = useState(false);
  const [envVars, setEnvVars] = useState<EnvVar[]>([{ key: "", value: "" }]);
  const [additionalInstructions, setAdditionalInstructions] = useState("");
  const [deploying, setDeploying] = useState(false);

  // Logs
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const socketRef = useRef<Socket | null>(null);

  // Modals
  const [showCodeReview, setShowCodeReview] = useState(false);
  const [showTestCases, setShowTestCases] = useState(false);

  // Socket.IO connection
  useEffect(() => {
    const socket = io(SOCKET_URL, { transports: ["websocket", "polling"] });
    socketRef.current = socket;

    socket.on("deploy_log", (data: LogEntry) => {
      setLogs((prev) => [...prev, { ...data, timestamp: new Date().toLocaleTimeString() }]);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const getServerCredentials = () => {
    if (serverMode === "available") {
      return {
        ssh_host: AVAILABLE_SERVERS[0].host,
        ssh_ip: AVAILABLE_SERVERS[0].ip,
        ssh_username: AVAILABLE_SERVERS[0].username,
        ssh_password: customPassword,
      };
    }
    return {
      ssh_host: customHost,
      ssh_ip: customIp,
      ssh_username: customUsername,
      ssh_password: customPassword,
    };
  };

  const handleConnect = async () => {
    setConnecting(true);
    try {
      const creds = getServerCredentials();
      const res = await axios.post(`${API}/api/agent/connect-test`, {
        ssh_host: creds.ssh_host,
        ssh_ip: creds.ssh_ip,
        ssh_username: creds.ssh_username,
        ssh_password: creds.ssh_password,
      });
      setConnected(res.data.connected);
      if (!res.data.connected) {
        addLog(`Connection failed: ${res.data.message}`, "ERROR");
      } else {
        addLog("Server connected successfully.", "INFO");
        // Join socket room
        socketRef.current?.emit("join_room", { room: `deploy_${projectName}_${creds.ssh_ip}` });
      }
    } catch {
      setConnected(false);
      addLog("Could not reach backend. Is the server running?", "ERROR");
    } finally {
      setConnecting(false);
    }
  };

  const addLog = (message: string, type: LogEntry["type"] = "INFO") => {
    setLogs((prev) => [
      ...prev,
      { message, type, timestamp: new Date().toLocaleTimeString() },
    ]);
  };

  const handleDeploy = async () => {
    if (!projectName || !repoUrl) {
      addLog("Project name and repository URL are required.", "ERROR");
      return;
    }
    setDeploying(true);
    setLogs([]);

    const creds = getServerCredentials();
    const envVarsObj: Record<string, string> = {};
    envVars.forEach((e) => {
      if (e.key.trim()) envVarsObj[e.key.trim()] = e.value.trim();
    });

    // Join socket room for this deployment
    socketRef.current?.emit("join_room", {
      room: `deploy_${projectName}_${creds.ssh_ip}`,
    });

    try {
      await axios.post(`${API}/api/deploy/start`, {
        ...creds,
        project_name: projectName,
        repo_url: repoUrl,
        port: parseInt(port) || 3000,
        proxy_name: proxyName || projectName,
        production_ready: productionReady,
        env_vars: envVarsObj,
        additional_instructions: additionalInstructions,
      });
      addLog("Deployment initiated. Streaming logs...", "INFO");
    } catch (err: any) {
      addLog(`Failed to start deployment: ${err.response?.data?.detail || err.message}`, "ERROR");
      setDeploying(false);
    }
  };

  // Stop deploying when COMPLETE or ERROR log arrives
  useEffect(() => {
    const last = logs[logs.length - 1];
    if (!last) return;
    if (last.type === "COMPLETE") setDeploying(false);
    if (last.type === "ERROR" && last.message.includes("Deployment error")) setDeploying(false);
  }, [logs]);

  const addEnvVar = () => setEnvVars((prev) => [...prev, { key: "", value: "" }]);
  const removeEnvVar = (i: number) => setEnvVars((prev) => prev.filter((_, idx) => idx !== i));
  const updateEnvVar = (i: number, field: "key" | "value", val: string) => {
    setEnvVars((prev) => prev.map((e, idx) => (idx === i ? { ...e, [field]: val } : e)));
  };

  const handleLogout = () => {
    localStorage.removeItem("zs_token");
    localStorage.removeItem("zs_user");
    router.push("/auth");
  };

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-white">
      {/* Navbar */}
      <nav className="border-b border-[#222] px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-[#FF2D6B] flex items-center justify-center">
            <span className="font-mono text-white text-xs font-bold">$_</span>
          </div>
          <div>
            <span
              className="text-white font-black text-lg tracking-widest"
              style={{ fontFamily: "'Space Mono', monospace" }}
            >
              ZERO SHELL
            </span>
            <div className="text-[10px] text-gray-500 font-mono tracking-widest">
              DEVOPS AI AGENT
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowCodeReview(true)}
            className="px-4 py-2 bg-[#FFD600] text-black text-xs font-bold font-mono tracking-widest hover:bg-yellow-400 transition-colors flex items-center gap-2"
          >
            ⚡ CODE REVIEW
          </button>
          <button
            onClick={() => setShowTestCases(true)}
            className="px-4 py-2 bg-[#00D4FF] text-black text-xs font-bold font-mono tracking-widest hover:bg-cyan-400 transition-colors flex items-center gap-2"
          >
            🧪 TEST CASES
          </button>
          <button
            onClick={handleLogout}
            className="px-4 py-2 bg-[#FF2D6B] text-white text-xs font-bold font-mono tracking-widest hover:bg-pink-600 transition-colors"
          >
            ⇥ LOGOUT
          </button>
        </div>
      </nav>

      {/* Main content */}
      <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Server Connection */}
        <div className="bg-[#111] border border-[#222] p-6">
          <div className="flex items-center justify-between mb-5">
            <h2
              className="text-sm font-black tracking-widest text-white"
              style={{ fontFamily: "'Space Mono', monospace" }}
            >
              SERVER CONNECTION
            </h2>
            <div
              className={`w-3 h-3 rounded-full ${connected ? "bg-[#00D4FF]" : "bg-gray-600"}`}
              title={connected ? "Connected" : "Disconnected"}
            />
          </div>

          {/* Server Selection */}
          <div className="mb-4">
            <label className="block text-[10px] font-bold text-gray-400 mb-2 font-mono tracking-widest">
              SERVER SELECTION
            </label>
            <div className="space-y-2">
              {/* Available server dropdown */}
              <div
                className={`border-2 p-3 cursor-pointer transition-colors ${
                  serverMode === "available"
                    ? "border-[#00D4FF] bg-[#00D4FF]/5"
                    : "border-[#333] hover:border-[#444]"
                }`}
                onClick={() => setServerMode("available")}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-white">Available Server</span>
                  <span className="text-[10px] text-gray-400 font-mono">
                    {AVAILABLE_SERVERS[0].ip} ({AVAILABLE_SERVERS[0].host})
                  </span>
                </div>
              </div>
              {/* Custom server */}
              <div
                className={`border-2 p-3 cursor-pointer transition-colors ${
                  serverMode === "custom"
                    ? "border-[#FFD600] bg-[#FFD600]/5"
                    : "border-[#333] hover:border-[#444]"
                }`}
                onClick={() => setServerMode("custom")}
              >
                <span className="text-xs font-mono text-gray-400">
                  Custom Server — Enter your own server credentials
                </span>
              </div>
            </div>
          </div>

          {/* Host / IP */}
          <div className="mb-3">
            <label className="block text-[10px] font-bold text-gray-400 mb-1 font-mono tracking-widest">
              HOST ⓘ
            </label>
            <input
              className="zs-input"
              value={serverMode === "available" ? AVAILABLE_SERVERS[0].ip : customIp}
              onChange={(e) => {
                if (serverMode === "custom") {
                  setCustomIp(e.target.value);
                  setCustomHost(e.target.value);
                }
              }}
              readOnly={serverMode === "available"}
              placeholder="IP address or hostname"
              autoComplete="off"
            />
          </div>

          {/* Username / Password */}
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div>
              <label className="block text-[10px] font-bold text-gray-400 mb-1 font-mono tracking-widest">
                USERNAME ⓘ
              </label>
              <input
                className="zs-input"
                value={serverMode === "available" ? AVAILABLE_SERVERS[0].username : customUsername}
                onChange={(e) =>
                  serverMode === "custom" ? setCustomUsername(e.target.value) : undefined
                }
                readOnly={serverMode === "available"}
                placeholder="username"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-gray-400 mb-1 font-mono tracking-widest">
                PASSWORD ⓘ
              </label>
              <input
                type="password"
                className="zs-input"
                value={customPassword}
                onChange={(e) => setCustomPassword(e.target.value)}
                placeholder="••••••"
              />
            </div>
          </div>

          <button
            onClick={handleConnect}
            disabled={connecting}
            className={`w-full py-3 text-sm font-bold font-mono tracking-widest transition-colors ${
              connected
                ? "bg-[#00D4FF] text-black"
                : "bg-[#00D4FF] text-black hover:bg-cyan-400"
            } disabled:opacity-50`}
          >
            {connecting ? "CONNECTING..." : connected ? "CONNECTED" : "CONNECT"}
          </button>
        </div>

        {/* Right: Deployment Control */}
        <div className="bg-[#111] border border-[#222] p-6">
          <div className="flex items-center justify-between mb-5">
            <h2
              className="text-sm font-black tracking-widest text-white"
              style={{ fontFamily: "'Space Mono', monospace" }}
            >
              DEPLOYMENT CONTROL
            </h2>
            <div className="w-3 h-3 bg-[#00D4FF]" />
          </div>

          <div className="space-y-3">
            {/* Project Name */}
            <div>
              <label className="block text-[10px] font-bold text-gray-400 mb-1 font-mono tracking-widest">
                PROJECT NAME ⓘ
              </label>
              <input
                className="zs-input"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="my-test-node-app"
                autoComplete="off"
              />
            </div>

            {/* Repo URL */}
            <div>
              <label className="block text-[10px] font-bold text-gray-400 mb-1 font-mono tracking-widest">
                REPOSITORY URL ⓘ
              </label>
              <input
                className="zs-input"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                placeholder="https://github.com/user/repo.git"
                autoComplete="off"
              />
            </div>

            {/* Port / Proxy Name */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-gray-400 mb-1 font-mono tracking-widest">
                  PORT ⓘ
                </label>
                <input
                  className="zs-input"
                  value={port}
                  onChange={(e) => setPort(e.target.value)}
                  placeholder="3000"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-gray-400 mb-1 font-mono tracking-widest">
                  PROXY NAME ⓘ
                </label>
                <input
                  className="zs-input"
                  value={proxyName}
                  onChange={(e) => setProxyName(e.target.value)}
                  placeholder="myapp"
                />
              </div>
            </div>

            {/* Production Ready */}
            <div>
              <label className="block text-[10px] font-bold text-gray-400 mb-2 font-mono tracking-widest">
                PRODUCTION READY ⓘ
              </label>
              <div className="flex gap-2">
                <button
                  onClick={() => setProductionReady(true)}
                  className={`px-5 py-2 text-xs font-bold font-mono tracking-widest border-2 transition-colors ${
                    productionReady
                      ? "bg-[#00ff88] text-black border-[#00ff88]"
                      : "bg-transparent text-gray-400 border-[#333] hover:border-[#555]"
                  }`}
                >
                  TRUE
                </button>
                <button
                  onClick={() => setProductionReady(false)}
                  className={`px-5 py-2 text-xs font-bold font-mono tracking-widest border-2 transition-colors ${
                    !productionReady
                      ? "bg-[#FF2D6B] text-white border-[#FF2D6B]"
                      : "bg-transparent text-gray-400 border-[#333] hover:border-[#555]"
                  }`}
                >
                  FALSE
                </button>
              </div>
            </div>

            {/* Environment Variables */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-[10px] font-bold text-gray-400 font-mono tracking-widest">
                  ENVIRONMENT VARIABLES ⓘ
                </label>
                <button
                  onClick={addEnvVar}
                  className="px-3 py-1 bg-[#222] text-[#00D4FF] text-[10px] font-mono font-bold border border-[#00D4FF] hover:bg-[#00D4FF]/10 transition-colors"
                >
                  + ADD
                </button>
              </div>
              <div className="space-y-2">
                {envVars.map((ev, i) => (
                  <div key={i} className="flex gap-2">
                    <input
                      className="zs-input flex-1"
                      value={ev.key}
                      onChange={(e) => updateEnvVar(i, "key", e.target.value)}
                      placeholder="KEY"
                    />
                    <input
                      className="zs-input flex-1"
                      value={ev.value}
                      onChange={(e) => updateEnvVar(i, "value", e.target.value)}
                      placeholder="VALUE"
                    />
                    <button
                      onClick={() => removeEnvVar(i)}
                      className="w-8 h-10 bg-[#FF2D6B] text-white font-bold text-sm hover:bg-pink-600 transition-colors flex-shrink-0"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Additional Instructions */}
            <div>
              <label className="block text-[10px] font-bold text-gray-400 mb-1 font-mono tracking-widest">
                ADDITIONAL INSTRUCTIONS ⓘ
              </label>
              <textarea
                className="zs-input resize-none"
                rows={3}
                value={additionalInstructions}
                onChange={(e) => setAdditionalInstructions(e.target.value)}
                placeholder="e.g. This is a standard Node.js Express app. Start with node index.js"
              />
            </div>

            {/* Deploy Button */}
            <button
              onClick={handleDeploy}
              disabled={deploying}
              className="w-full py-3 bg-[#00D4FF] text-black text-sm font-bold font-mono tracking-widest hover:bg-cyan-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {deploying ? "⟳ DEPLOYING..." : "DEPLOY APPLICATION"}
            </button>
          </div>
        </div>
      </div>

      {/* System Logs */}
      <div className="px-6 pb-6">
        <SystemLogs logs={logs} onClear={() => setLogs([])} />
      </div>

      {/* Fix Bhai Chat Widget */}
      <FixBhai serverCredentials={getServerCredentials()} />

      {/* Modals */}
      {showCodeReview && (
        <CodeReviewModal
          repoUrl={repoUrl}
          onClose={() => setShowCodeReview(false)}
        />
      )}
      {showTestCases && (
        <TestCasesModal
          repoUrl={repoUrl}
          onClose={() => setShowTestCases(false)}
        />
      )}
    </div>
  );
}
