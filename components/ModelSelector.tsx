"use client";

import { useState, useRef, useEffect } from "react";
import { MODELS } from "@/lib/models";
import type { ModelConfig } from "@/lib/types";

interface ModelSelectorProps {
  value: string;
  onChange: (modelId: string) => void;
}

export default function ModelSelector({ value, onChange }: ModelSelectorProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const current: ModelConfig = MODELS.find((m) => m.id === value) ?? MODELS[0];

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const groups = MODELS.reduce<Record<string, ModelConfig[]>>((acc, m) => {
    (acc[m.provider] ??= []).push(m);
    return acc;
  }, {});

  const providerLabels: Record<string, string> = {
    google: "Google Gemini",
    deepseek: "DeepSeek (硅基流动)",
  };

  return (
    <div ref={ref} style={{ position: "relative" }}>
      {/* Trigger */}
      <button
        onClick={() => setOpen((o) => !o)}
        style={{
          width: "100%",
          background: "var(--model-selector-bg)",
          border: "1px solid var(--model-selector-border)",
          borderRadius: 10,
          padding: "10px 12px",
          cursor: "pointer",
          textAlign: "left",
          transition: "all 0.2s",
        }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLButtonElement).style.filter = "brightness(1.15)";
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLButtonElement).style.filter = "none";
        }}
      >
        <div
          style={{
            fontSize: 10,
            color: "var(--text-muted)",
            letterSpacing: "1px",
            textTransform: "uppercase",
            fontFamily: "var(--font-mono)",
            marginBottom: 4,
          }}
        >
          当前模型
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: "50%",
              background: current.dotColor,
              flexShrink: 0,
              boxShadow: `0 0 6px ${current.dotColor}`,
            }}
          />
          <span
            style={{
              fontSize: 13,
              fontWeight: 600,
              color: "var(--text-primary)",
              flex: 1,
            }}
          >
            {current.label}
          </span>
          <span
            style={{
              color: "var(--text-muted)",
              fontSize: 11,
              transition: "transform 0.2s",
              transform: open ? "rotate(180deg)" : "none",
            }}
          >
            ▾
          </span>
        </div>
      </button>

      {/* Dropdown */}
      {open && (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 6px)",
            left: 0,
            right: 0,
            background: "var(--dropdown-bg)",
            border: "1px solid var(--dropdown-border)",
            borderRadius: 10,
            overflow: "hidden",
            zIndex: 50,
            animation: "fadeSlideIn 0.15s ease-out",
            boxShadow: "var(--dropdown-shadow)",
          }}
        >
          {Object.entries(groups).map(([provider, models], gIdx) => (
            <div key={provider}>
              <div
                style={{
                  padding: "8px 12px 4px",
                  fontSize: 9,
                  color: "var(--model-provider-text)",
                  letterSpacing: "1.5px",
                  textTransform: "uppercase",
                  fontFamily: "var(--font-mono)",
                  borderTop: gIdx > 0 ? "1px solid var(--border-subtle)" : "none",
                }}
              >
                {providerLabels[provider] ?? provider}
              </div>

              {models.map((m) => (
                <button
                  key={m.id}
                  onClick={() => {
                    onChange(m.id);
                    setOpen(false);
                  }}
                  style={{
                    width: "100%",
                    padding: "9px 12px",
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    background: m.id === value ? "var(--dropdown-item-active)" : "transparent",
                    border: "none",
                    cursor: "pointer",
                    textAlign: "left",
                    transition: "background 0.15s",
                    borderBottom: "1px solid var(--border-subtle)",
                  }}
                  onMouseEnter={(e) => {
                    if (m.id !== value)
                      (e.currentTarget as HTMLButtonElement).style.background =
                        "var(--dropdown-item-hover)";
                  }}
                  onMouseLeave={(e) => {
                    if (m.id !== value)
                      (e.currentTarget as HTMLButtonElement).style.background = "transparent";
                  }}
                >
                  <span
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: "50%",
                      background: m.dotColor,
                      flexShrink: 0,
                    }}
                  />
                  <span style={{ flex: 1 }}>
                    <span
                      style={{
                        display: "block",
                        fontSize: 12.5,
                        fontWeight: 600,
                        color: m.id === value
                          ? "var(--model-option-name-active)"
                          : "var(--model-option-name-inactive)",
                        fontFamily: "var(--font-sans)",
                      }}
                    >
                      {m.label}
                    </span>
                    <span
                      style={{
                        display: "block",
                        fontSize: 10,
                        color: "var(--model-ctx-text)",
                        fontFamily: "var(--font-mono)",
                        marginTop: 1,
                      }}
                    >
                      ctx {m.contextWindow}
                    </span>
                  </span>
                  {m.id === value && (
                    <span style={{ color: "var(--model-check-color)", fontSize: 12 }}>✓</span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}