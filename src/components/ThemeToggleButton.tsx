"use client";

import { Moon, Sun } from "lucide-react";
import { useBoardStore } from "@/store/useBoardStore";

export function ThemeToggleButton({ compact = false }: { compact?: boolean }) {
  const theme = useBoardStore((s) => s.theme);
  const toggleTheme = useBoardStore((s) => s.toggleTheme);

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={`Switch to ${theme === "dark" ? "light (paper)" : "dark (obsidian)"} mode`}
      aria-label="Toggle color theme"
      className={`inline-flex items-center justify-center gap-1.5 border border-[var(--line)] hover:border-[var(--ink)] text-[var(--ink)] bg-[var(--surface)] transition-colors cursor-pointer font-mono text-[11px] font-semibold ${
        compact ? "w-8 h-8" : "px-2.5 h-8"
      }`}
    >
      <Sun className="w-3.5 h-3.5 hidden dark:block text-[#f8cf3e]" />
      <Moon className="w-3.5 h-3.5 block dark:hidden text-[#161512]" />
      {!compact && (
        <>
          <span className="hidden dark:inline uppercase">Light</span>
          <span className="inline dark:hidden uppercase">Dark</span>
        </>
      )}
    </button>
  );
}
