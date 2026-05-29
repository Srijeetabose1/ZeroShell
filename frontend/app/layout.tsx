import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ZeroShell — Deploy. Debug. Deliver.",
  description: "Agentic AI Server Management powered by Gemini",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
