"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { Sun, Moon, Monitor } from "lucide-react";

const MODES = [
  { value: "light", icon: Sun,     label: "浅色" },
  { value: "dark",  icon: Moon,    label: "深色" },
  { value: "system",icon: Monitor, label: "系统" },
] as const;

export default function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);
  if (!mounted) return null;

  const current = MODES.find((m) => m.value === theme) ?? MODES[0];
  const Icon = current.icon;

  function cycle() {
    const idx = MODES.findIndex((m) => m.value === theme);
    const next = MODES[(idx + 1) % MODES.length];
    setTheme(next.value);
  }

  return (
    <button
      onClick={cycle}
      title={`当前：${current.label}，点击切换`}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        padding: "6px 10px",
        background: "var(--settings-item-bg)",
        border: "1px solid var(--border-subtle)",
        borderRadius: 8,
        color: "var(--text-secondary)",
        cursor: "pointer",
        fontSize: 11,
        fontFamily: "var(--font-sans)",
        fontWeight: 600,
        transition: "all 0.2s",
        whiteSpace: "nowrap",
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--border-accent)";
        (e.currentTarget as HTMLButtonElement).style.color = "var(--accent-cyan)";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--border-subtle)";
        (e.currentTarget as HTMLButtonElement).style.color = "var(--text-secondary)";
      }}
    >
      <Icon size={13} strokeWidth={2} />
      {current.label}
    </button>
  );
}
