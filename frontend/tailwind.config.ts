import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        mono: ["'Space Mono'", "'Courier New'", "monospace"],
        sans: ["'Space Grotesk'", "system-ui", "sans-serif"],
      },
      colors: {
        brand: {
          cyan: "#00D4FF",
          pink: "#FF2D6B",
          yellow: "#FFD600",
          dark: "#0A0A0A",
          card: "#111111",
          border: "#222222",
        },
      },
      animation: {
        blink: "blink 1s step-end infinite",
        "spin-slow": "spin 3s linear infinite",
        "pulse-dot": "pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite",
      },
      keyframes: {
        blink: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0" },
        },
      },
    },
  },
  plugins: [],
};
export default config;
