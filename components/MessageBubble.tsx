"use client";

import { useState } from "react";
import { Copy, Check, RotateCcw } from "lucide-react";
import { getModelConfig } from "@/lib/models";
import { FILE_ATTACHMENT_SEPARATOR } from "@/lib/extractText";
import type { ChatMessage } from "@/lib/types";

interface MessageBubbleProps {
  message: ChatMessage;
  isStreaming?: boolean;
  chatFontSize?: string;
  isLast?: boolean;
  onContinue?: () => void;
}

function renderContent(content: string) {
  const lines = content.split("\n");
  return lines.map((line, i) => {
    if (line.startsWith("**") && line.endsWith("**")) {
      return (
        <div key={i} style={{ fontWeight: 700, color: "var(--msg-bold-color)", marginBottom: 4, marginTop: i > 0 ? 8 : 0 }}>
          {line.replace(/\*\*/g, "")}
        </div>
      );
    }
    if (line.startsWith("- ") || line.startsWith("• ")) {
      return (
        <div key={i} style={{ paddingLeft: 10, marginBottom: 2 }}>
          <span style={{ color: "var(--list-bullet-color)", marginRight: 6, fontSize: 12 }}>›</span>
          {renderInline(line.slice(2))}
        </div>
      );
    }
    if (!line.trim()) return <div key={i} style={{ height: 6 }} />;
    return <div key={i} style={{ marginBottom: 2 }}>{renderInline(line)}</div>;
  });
}

function renderInline(text: string) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={i} style={{ fontFamily: "var(--font-mono)", fontSize: 12, background: "var(--code-bg)", border: "1px solid var(--code-border)", borderRadius: 4, padding: "1px 5px", color: "var(--code-text)" }}>
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={i} style={{ fontWeight: 700, color: "var(--msg-bold-color)" }}>{part.slice(2, -2)}</strong>;
    }
    return <span key={i}>{part}</span>;
  });
}

function TypingDots() {
  return (
    <span style={{ display: "inline-flex", gap: 3, alignItems: "center", marginLeft: 4 }}>
      {[0, 1, 2].map((i) => (
        <span key={i} style={{ display: "inline-block", width: 5, height: 5, borderRadius: "50%", background: "var(--accent-cyan)", animation: `dotPulse 1.2s ease-in-out ${i * 0.2}s infinite` }} />
      ))}
    </span>
  );
}

// 附件预览组件
function AttachmentPreview({ fileText }: { fileText: string }) {
  const [expanded, setExpanded] = useState(false);
  const lines = fileText.split("\n").filter((l) => l.trim());
  const previewLines = lines.slice(0, 3);
  const hasMore = lines.length > 3;

  return (
    <div
      style={{
        marginTop: 8,
        padding: "8px 10px",
        background: "var(--sysprompt-bg)",
        border: "1px solid var(--border-accent)",
        borderRadius: 8,
        fontSize: 11,
      }}
    >
      {/* 附件标题行 */}
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: expanded ? 8 : 0 }}>
        <span style={{ fontSize: 13 }}>📄</span>
        <span style={{ fontWeight: 600, color: "var(--badge-text)", fontFamily: "var(--font-mono)", fontSize: 11 }}>
          附件 · 已提取文字内容
        </span>
        {hasMore && (
          <button
            onClick={() => setExpanded((v) => !v)}
            style={{
              marginLeft: "auto",
              fontSize: 10,
              color: "var(--accent-cyan)",
              background: "none",
              border: "none",
              cursor: "pointer",
              fontFamily: "var(--font-mono)",
              opacity: 0.8,
              padding: 0,
            }}
          >
            {expanded ? "收起 ▴" : "展开 ▾"}
          </button>
        )}
      </div>

      {/* 预览内容 */}
      {expanded ? (
        <div
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: 11,
            color: "var(--sysprompt-text)",
            lineHeight: 1.6,
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
            maxHeight: 240,
            overflowY: "auto",
          }}
        >
          {fileText}
        </div>
      ) : (
        <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--sysprompt-text)", lineHeight: 1.6 }}>
          {previewLines.map((line, i) => (
            <div key={i} style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {line}
            </div>
          ))}
          {hasMore && !expanded && (
            <div style={{ color: "var(--text-muted)", marginTop: 2 }}>… 共 {lines.length} 行</div>
          )}
        </div>
      )}
    </div>
  );
}

export default function MessageBubble({ message, isStreaming, chatFontSize, isLast, onContinue }: MessageBubbleProps) {
  const isUser = message.role === "user";
  const [copied, setCopied] = useState(false);

  function handleCopy() {
    navigator.clipboard.writeText(message.content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }
  const modelConfig = message.modelId ? getModelConfig(message.modelId) : null;

  // 检测是否含附件
  const hasAttachment = isUser && message.content.includes(FILE_ATTACHMENT_SEPARATOR);
  const [userText, fileText] = hasAttachment
    ? message.content.split(FILE_ATTACHMENT_SEPARATOR)
    : [message.content, ""];

  return (
    <div
      style={{
        display: "flex",
        gap: 12,
        flexDirection: isUser ? "row-reverse" : "row",
        animation: "fadeSlideIn 0.2s ease-out",
      }}
    >
      {/* Avatar */}
      <div
        style={{
          width: 30,
          height: 30,
          borderRadius: 8,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: isUser ? 11 : 10,
          fontWeight: 700,
          flexShrink: 0,
          marginTop: 2,
          fontFamily: "var(--font-mono)",
          background: isUser ? "var(--avatar-user-bg)" : "var(--avatar-ai-bg)",
          border: `1px solid ${isUser ? "var(--avatar-user-border)" : "var(--avatar-ai-border)"}`,
          color: isUser ? "var(--avatar-user-text)" : "var(--avatar-ai-text)",
        }}
      >
        {isUser ? "YOU" : "AI"}
      </div>

      {/* Content */}
      <div style={{ maxWidth: "74%", position: "relative" }}>
        {/* 复制按钮：AI 消息右上角 hover 显示 */}
        {!isUser && !isStreaming && (
          <button
            onClick={handleCopy}
            title={copied ? "已复制" : "复制"}
            style={{
              position: "absolute",
              top: -6,
              right: -6,
              background: "var(--bg-surface)",
              border: "1px solid var(--border-subtle)",
              borderRadius: 6,
              padding: "3px 5px",
              cursor: "pointer",
              color: copied ? "var(--accent-cyan)" : "var(--text-muted)",
              display: "flex",
              alignItems: "center",
              transition: "color 0.2s, border-color 0.2s",
              zIndex: 1,
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--border-accent)";
              (e.currentTarget as HTMLButtonElement).style.color = "var(--accent-cyan)";
            }}
            onMouseLeave={(e) => {
              if (!copied) {
                (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--border-subtle)";
                (e.currentTarget as HTMLButtonElement).style.color = "var(--text-muted)";
              }
            }}
          >
            {copied ? <Check size={12} /> : <Copy size={12} />}
          </button>
        )}
        <div
          style={{
            padding: "11px 15px",
            borderRadius: 12,
            lineHeight: 1.65,
            fontSize: chatFontSize ?? "0.875rem",
            background: isUser ? "var(--bubble-user-bg)" : "var(--bubble-ai-bg)",
            border: `1px solid ${isUser ? "var(--bubble-user-border)" : isStreaming ? "var(--bubble-ai-border-streaming)" : "var(--bubble-ai-border)"}`,
            borderTopRightRadius: isUser ? 4 : 12,
            borderTopLeftRadius: isUser ? 12 : 4,
            color: isUser ? "var(--bubble-user-text)" : "var(--bubble-ai-text)",
          }}
        >
          {/* 用户文字部分（有附件时只显示 userText，无附件显示全部） */}
          {hasAttachment ? (
            <>
              {userText.trim() && (
                <div style={{ marginBottom: 4 }}>{renderContent(userText)}</div>
              )}
              <AttachmentPreview fileText={fileText} />
            </>
          ) : (
            <>
              {renderContent(message.content)}
              {isStreaming && <TypingDots />}
            </>
          )}
        </div>

        {/* Meta（仅 AI 消息显示） */}
        {!isUser && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              marginTop: 5,
              fontSize: 10,
              color: "var(--msg-meta-color)",
              fontFamily: "var(--font-mono)",
            }}
          >
            {modelConfig && (
              <>
                <span style={{ width: 5, height: 5, borderRadius: "50%", background: modelConfig.dotColor, display: "inline-block", flexShrink: 0 }} />
                <span>{modelConfig.label}</span>
                <span style={{ opacity: 0.4 }}>·</span>
              </>
            )}
            {isStreaming ? (
              <span style={{ color: "var(--accent-cyan)" }}>生成中…</span>
            ) : (
              message.tokenCount && <span>{message.tokenCount} tokens</span>
            )}
            {/* 继续生成：只在最后一条非流式 AI 消息显示 */}
            {isLast && !isStreaming && onContinue && (
              <button
                onClick={onContinue}
                title="继续生成"
                style={{
                  marginLeft: "auto",
                  display: "flex",
                  alignItems: "center",
                  gap: 3,
                  background: "none",
                  border: "1px solid var(--border-subtle)",
                  borderRadius: 5,
                  padding: "2px 7px",
                  cursor: "pointer",
                  color: "var(--text-muted)",
                  fontSize: 10,
                  fontFamily: "var(--font-mono)",
                  transition: "color 0.15s, border-color 0.15s",
                }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.color = "var(--accent-cyan)";
                  (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--border-accent)";
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.color = "var(--text-muted)";
                  (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--border-subtle)";
                }}
              >
                <RotateCcw size={10} />
                继续生成
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
