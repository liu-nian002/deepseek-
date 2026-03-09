"use client";

import { useState, useEffect } from "react";

const FONT_SIZES = [
  { label: "小",   value: "0.875rem" },
  { label: "默认", value: "1rem"     },
  { label: "中",   value: "1.125rem" },
  { label: "大",   value: "1.25rem"  },
  { label: "超大", value: "1.5rem"   },
] as const;

const STORAGE_KEY = "polychat_font_size";
const DEFAULT_SIZE = "1rem";

export default function FontSizeControl() {
  const [current, setCurrent] = useState(DEFAULT_SIZE);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY) || DEFAULT_SIZE;
    setCurrent(saved);
    document.documentElement.style.fontSize = saved;
    setMounted(true);
  }, []);

  function apply(value: string) {
    setCurrent(value);
    document.documentElement.style.fontSize = value;
    localStorage.setItem(STORAGE_KEY, value);
  }

  if (!mounted) return null;

  return (
    <div
      style={{
        display: "flex",
        gap: 4,
        width: "100%",
      }}
    >
      {FONT_SIZES.map((size) => {
        const active = current === size.value;
        return (
          <button
            key={size.value}
            onClick={() => apply(size.value)}
            title={size.value}
            style={{
              flex: 1,
              padding: "6px 0",
              background: active
                ? "rgba(0,212,255,0.12)"
                : "var(--settings-item-bg)",
              border: active
                ? "1px solid var(--accent-cyan)"
                : "1px solid var(--settings-item-border)",
              borderRadius: 6,
              color: active ? "var(--accent-cyan)" : "var(--text-secondary)",
              fontSize: 11,
              fontWeight: active ? 700 : 500,
              cursor: "pointer",
              fontFamily: "var(--font-sans)",
              transition: "all 0.15s",
              whiteSpace: "nowrap",
            }}
            onMouseEnter={(e) => {
              if (!active) {
                (e.currentTarget as HTMLButtonElement).style.borderColor =
                  "var(--border-accent)";
              }
            }}
            onMouseLeave={(e) => {
              if (!active) {
                (e.currentTarget as HTMLButtonElement).style.borderColor =
                  "var(--settings-item-border)";
              }
            }}
          >
            {size.label}
          </button>
        );
      })}
    </div>
  );
}
