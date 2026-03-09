"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import type { UserApiKeys } from "@/lib/types";

interface ApiKeyModalProps {
  keys: UserApiKeys;
  onSave: (keys: UserApiKeys) => void;
  onClose: () => void;
}

export default function ApiKeyModal({ keys, onSave, onClose }: ApiKeyModalProps) {
  const [geminiVal, setGeminiVal] = useState(keys.gemini ?? "");
  const [deepseekVal, setDeepseekVal] = useState(keys.deepseek ?? "");

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  function handleSave() {
    const next: UserApiKeys = {};
    if (geminiVal.trim()) next.gemini = geminiVal.trim();
    if (deepseekVal.trim()) next.deepseek = deepseekVal.trim();
    onSave(next);
    toast.success("API 密钥已更新（仅本次会话有效）");
    onClose();
  }

  function openLink(url: string) {
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "var(--overlay-bg)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 200,
        animation: "fadeSlideIn 0.2s ease-out",
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: "var(--modal-bg)",
          border: "1px solid var(--modal-border)",
          borderRadius: 16,
          padding: 28,
          width: 420,
          boxShadow: "var(--modal-shadow)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ marginBottom: 20 }}>
          <div
            style={{
              fontSize: 16,
              fontWeight: 700,
              color: "var(--text-primary)",
              marginBottom: 4,
            }}
          >
            配置 API 密钥
          </div>
          <div
            style={{
              fontSize: 11,
              color: "var(--modal-sub-text)",
              fontFamily: "var(--font-mono)",
              lineHeight: 1.6,
            }}
          >
            密钥通过 HTTPS 传至服务端，不写入浏览器存储。
          </div>
        </div>

        <div style={{ marginBottom: 16 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)" }}>
              Google Gemini
            </span>
            <span
              onClick={() => openLink("https://aistudio.google.com/apikey")}
              style={{ fontSize: 10, color: "var(--accent-cyan)", fontFamily: "var(--font-mono)", cursor: "pointer" }}
            >
              获取密钥
            </span>
          </div>
          <input
            type="password"
            value={geminiVal}
            onChange={(e) => setGeminiVal(e.target.value)}
            placeholder="AIza..."
            style={{
              width: "100%",
              background: "var(--modal-input-bg)",
              border: "1px solid var(--modal-input-border)",
              borderRadius: 8,
              padding: "10px 14px",
              color: "var(--text-primary)",
              fontSize: 13,
              fontFamily: "var(--font-mono)",
              outline: "none",
              letterSpacing: "1px",
            }}
            onFocus={(e) => { e.currentTarget.style.borderColor = "var(--modal-input-focus-border)"; }}
            onBlur={(e) => { e.currentTarget.style.borderColor = "var(--modal-input-border)"; }}
          />
        </div>

        <div style={{ marginBottom: 16 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)" }}>
              DeepSeek (硅基流动)
            </span>
            <span
              onClick={() => openLink("https://cloud.siliconflow.cn/account/ak")}
              style={{ fontSize: 10, color: "var(--accent-cyan)", fontFamily: "var(--font-mono)", cursor: "pointer" }}
            >
              获取密钥
            </span>
          </div>
          <input
            type="password"
            value={deepseekVal}
            onChange={(e) => setDeepseekVal(e.target.value)}
            placeholder="sk-..."
            style={{
              width: "100%",
              background: "var(--modal-input-bg)",
              border: "1px solid var(--modal-input-border)",
              borderRadius: 8,
              padding: "10px 14px",
              color: "var(--text-primary)",
              fontSize: 13,
              fontFamily: "var(--font-mono)",
              outline: "none",
              letterSpacing: "1px",
            }}
            onFocus={(e) => { e.currentTarget.style.borderColor = "var(--modal-input-focus-border)"; }}
            onBlur={(e) => { e.currentTarget.style.borderColor = "var(--modal-input-border)"; }}
          />
        </div>

        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 24 }}>
          <button
            onClick={onClose}
            style={{
              padding: "8px 18px",
              background: "var(--modal-btn-ghost-bg)",
              border: "1px solid var(--modal-btn-ghost-border)",
              borderRadius: 8,
              color: "var(--modal-btn-ghost-text)",
              fontSize: 12,
              fontWeight: 600,
              cursor: "pointer",
              fontFamily: "var(--font-sans)",
            }}
          >
            取消
          </button>
          <button
            onClick={handleSave}
            style={{
              padding: "8px 20px",
              background: "linear-gradient(135deg, var(--accent-cyan), var(--accent-purple))",
              border: "none",
              borderRadius: 8,
              color: "#ffffff",
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
              fontFamily: "var(--font-sans)",
            }}
          >
            保存
          </button>
        </div>
      </div>
    </div>
  );
}
