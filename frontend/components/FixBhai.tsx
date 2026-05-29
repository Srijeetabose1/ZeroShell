"use client";
import { useState, useRef, useEffect } from "react";
import axios from "axios";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface Props {
  serverCredentials: {
    ssh_host: string;
    ssh_ip: string;
    ssh_username: string;
    ssh_password: string;
  };
}

export default function FixBhai({ serverCredentials }: Props) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async () => {
    if (!input.trim() || loading) return;
    const userMsg = input.trim();
    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: userMsg }]);
    setLoading(true);

    try {
      const res = await axios.post(`${API}/api/agent/chat`, {
        message: userMsg,
        ...serverCredentials,
        conversation_history: messages,
        execute_commands: false,
      });
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: res.data.reply },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Sorry, I couldn't connect to the backend. Make sure the server is running.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Floating button */}
      {!open && (
        <button
          onClick={() => {
            setOpen(true);
            if (messages.length === 0) {
              setMessages([
                {
                  role: "assistant",
                  content:
                    "Hey! I'm Fix Bhai 🔧\nI can help you with:\n🚀 Deployment issues\n🖥 Server management\n⚙️ Configuration help\n🔍 Troubleshooting\n\nWhat can I help you with?",
                },
              ]);
            }
          }}
          className="fixed bottom-6 right-6 w-14 h-14 bg-[#00D4FF] text-black font-bold text-xs font-mono flex items-center justify-center shadow-lg hover:bg-cyan-400 transition-colors z-50"
          style={{ borderRadius: 0 }}
          title="Fix Bhai - AI Assistant"
        >
          🔧
        </button>
      )}

      {/* Chat window */}
      {open && (
        <div
          className="fixed bottom-6 right-6 w-80 bg-[#111] border border-[#00D4FF] shadow-2xl z-50 flex flex-col"
          style={{ height: "420px" }}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-[#00D4FF]">
            <div>
              <span className="text-black font-bold text-xs font-mono tracking-widest">
                FIX BHAI 🔧
              </span>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="text-black font-bold text-lg leading-none hover:opacity-70"
            >
              ×
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] px-3 py-2 text-xs font-mono whitespace-pre-wrap ${
                    msg.role === "user"
                      ? "bg-[#00D4FF] text-black"
                      : "bg-[#1a1a1a] text-gray-200 border border-[#333]"
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-[#1a1a1a] border border-[#333] px-3 py-2 text-xs font-mono text-gray-400">
                  <span className="animate-pulse">Thinking...</span>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className="flex border-t border-[#222]">
            <input
              className="flex-1 bg-[#0a0a0a] text-white text-xs font-mono px-3 py-3 outline-none placeholder-gray-600"
              placeholder="Ask Fix Bhai..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && sendMessage()}
            />
            <button
              onClick={sendMessage}
              disabled={loading}
              className="px-3 bg-[#00D4FF] text-black font-bold text-xs hover:bg-cyan-400 transition-colors disabled:opacity-50"
            >
              ➤
            </button>
          </div>
        </div>
      )}
    </>
  );
}
