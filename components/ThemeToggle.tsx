"use client";

import { useTheme } from "next-themes";
import { Sun, Moon, Monitor } from "lucide-react";
import { useEffect, useState } from "react";

type ThemeOption = "light" | "dark" | "system";

const OPTIONS: { value: ThemeOption; Icon: typeof Sun; label: string }[] = [
  { value: "light", Icon: Sun, label: "浅色" },
  { value: "dark", Icon: Moon, label: "深色" },
  { value: "system", Icon: Monitor, label: "跟随系统" },
];

export default function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  // 防止 SSR 与客户端不一致：挂载前不渲染
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return <div style={{ width: 80, height: 26 }} />;

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 2,
        background: "var(--settings-item-bg)",
        border: "1px solid var(--border-subtle)",
        borderRadius: 8,
        padding: "3px 4px",
      }}
      title="切换主题"
    >
      {OPTIONS.map(({ value, Icon, label }) => {
        const isActive = theme === value;
        return (
          <button
            key={value}
            onClick={() => setTheme(value)}
            title={label}
            style={{
              width: 24,
              height: 22,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 5,
              border: "none",
              cursor: "pointer",
              background: isActive ? "var(--accent-cyan)" : "transparent",
              color: isActive ? "#fff" : "var(--text-muted)",
              transition: "all 0.18s ease",
              flexShrink: 0,
            }}
          >
            <Icon size={13} strokeWidth={2} />
          </button>
        );
      })}
    </div>
  );
}