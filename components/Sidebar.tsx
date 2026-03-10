"use client";

import { useState } from "react";
import { Search, Trash2, Check, X, Pencil } from "lucide-react";
import { createClient } from "@/lib/supabaseClient";
import ModelSelector from "./ModelSelector";
import FontSizeControl from "./FontSizeControl";
import ThemeToggle from "./ThemeToggle";
import type { Conversation, UserApiKeys } from "@/lib/types";
import { groupConversationsByDate } from "@/lib/utils";

interface SidebarProps {
  conversations: Conversation[];
  activeId: string | null;
  selectedModelId: string;
  userApiKeys: UserApiKeys;
  systemPrompt: string;
  user: { email: string } | null;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onModelChange: (modelId: string) => void;
  onSystemPromptChange: (prompt: string) => void;
  onOpenKeyModal: () => void;
  onBackup: () => void;
  onRestoreBackup: () => void;
  chatFontSize: string;
  onChatFontSizeChange: (v: string) => void;
  onDeleteConversation: (id: string) => void;
  onRenameConversation: (id: string, title: string) => void;
}

type Tab = "chats" | "settings";

const API_KEY_CONFIGS = [
  { id: "gemini" as const, label: "Google Gemini" },
  { id: "deepseek" as const, label: "DeepSeek" },
];

export default function Sidebar({
  conversations,
  activeId,
  selectedModelId,
  userApiKeys,
  systemPrompt,
  user,
  onSelectConversation,
  onNewConversation,
  onModelChange,
  onSystemPromptChange,
  onOpenKeyModal,
  onBackup,
  onRestoreBackup,
  chatFontSize,
  onChatFontSizeChange,
  onDeleteConversation,
  onRenameConversation,
}: SidebarProps) {
  const supabase = createClient();
  const [tab, setTab] = useState<Tab>("chats");

  const [searchQuery, setSearchQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");

  function getPreviewText(conv: typeof conversations[0]): string {
    if (!conv.messages || conv.messages.length === 0) return "暂无消息";
    const last = conv.messages[conv.messages.length - 1];
    const raw = last.content || "";
    const sepIdx = raw.indexOf("\n\n[附件文件内容]:");
    const text = sepIdx > -1 ? raw.slice(0, sepIdx) : raw;
    return text.replace(/\n/g, " ").trim().slice(0, 30) || "暂无消息";
  }

  function getRelativeTime(ts?: number): string {
    if (!ts) return "";
    const diff = Date.now() - ts;
    const s = Math.floor(diff / 1000);
    if (s < 60) return "刚刚";
    const m = Math.floor(s / 60);
    if (m < 60) return `${m}分钟前`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}小时前`;
    if (h < 48) return "昨天";
    const d = Math.floor(h / 24);
    if (d < 7) return `${d}天前`;
    const date = new Date(ts);
    return `${date.getMonth() + 1}/${date.getDate()}`;
  }

  function startEdit(id: string, title: string) {
    setEditingId(id);
    setEditingTitle(title);
  }

  function commitEdit(id: string) {
    const t = editingTitle.trim();
    if (t) onRenameConversation(id, t);
    setEditingId(null);
  }

  const filteredConversations = searchQuery.trim()
    ? conversations.filter((c) =>
        c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        getPreviewText(c).toLowerCase().includes(searchQuery.toLowerCase())
      )
    : conversations;

  const groups = groupConversationsByDate(filteredConversations);

  return (
    <aside
      style={{
        width: 260,
        minWidth: 260,
        background: "var(--bg-sidebar)",
        borderRight: "1px solid rgba(0,212,255,0.08)",
        display: "flex",
        flexDirection: "column",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* 右边缘光线 */}
      <div
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          width: 1,
          height: "100%",
          background:
            "var(--sidebar-glow)",
          pointerEvents: "none",
        }}
      />

      {/* Logo + 模型选择 */}
      <div
        style={{
          padding: "20px 16px 16px",
          borderBottom: "1px solid var(--tab-border-bottom)",
        }}
      >
        {/* Logo */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
          <div
            style={{
              width: 32,
              height: 32,
              background: "linear-gradient(135deg, #00d4ff, #7c6af7)",
              borderRadius: 8,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 13,
              fontWeight: 700,
              color: "#080810",
              animation: "glowPulse 3s ease-in-out infinite",
              flexShrink: 0,
            }}
          >
            PC
          </div>
          <div>
            <div
              style={{
                fontSize: 15,
                fontWeight: 700,
                letterSpacing: "0.5px",
                background: "linear-gradient(90deg, #00d4ff, #a78bfa)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              PolyChat
            </div>
            <div
              style={{
                fontSize: 9,
                color: "var(--logo-sub-text)",
                fontFamily: "var(--font-mono)",
                letterSpacing: "1.5px",
                textTransform: "uppercase",
              }}
            >
              v0.1.0-alpha
            </div>
          </div>
          <ThemeToggle />
        </div>

        {/* 模型选择器 */}
        <ModelSelector value={selectedModelId} onChange={onModelChange} />
      </div>

      {/* Tabs */}
      <div
        style={{
          display: "flex",
          borderBottom: "1px solid var(--tab-border-bottom)",
          padding: "0 8px",
        }}
      >
        {(["chats", "settings"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              flex: 1,
              padding: "10px 0",
              background: "none",
              border: "none",
              borderBottom: `2px solid ${tab === t ? "var(--accent-cyan)" : "transparent"}`,
              color: tab === t ? "var(--accent-cyan)" : "var(--tab-inactive)",
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: "0.5px",
              cursor: "pointer",
              fontFamily: "var(--font-sans)",
              transition: "all 0.2s",
            }}
          >
            {t === "chats" ? "对话" : "设置"}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div style={{ flex: 1, overflowY: "auto", padding: 8 }}>
        {tab === "chats" ? (
          <>
            {/* 搜索框 */}
            <div
              style={{
                position: "relative",
                marginBottom: 8,
              }}
            >
              <Search
                size={13}
                style={{
                  position: "absolute",
                  left: 9,
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "var(--text-muted)",
                  pointerEvents: "none",
                }}
              />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索对话…"
                style={{
                  width: "100%",
                  padding: "7px 10px 7px 28px",
                  background: "var(--settings-item-bg)",
                  border: "1px solid var(--settings-item-border)",
                  borderRadius: 8,
                  color: "var(--text-primary)",
                  fontSize: 11.5,
                  fontFamily: "var(--font-sans)",
                  outline: "none",
                  transition: "border-color 0.2s",
                  boxSizing: "border-box",
                }}
                onFocus={(e) => { e.currentTarget.style.borderColor = "var(--border-accent)"; }}
                onBlur={(e) => { e.currentTarget.style.borderColor = "var(--settings-item-border)"; }}
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  style={{
                    position: "absolute",
                    right: 7,
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "none",
                    border: "none",
                    color: "var(--text-muted)",
                    cursor: "pointer",
                    padding: 0,
                    display: "flex",
                  }}
                >
                  <X size={12} />
                </button>
              )}
            </div>

            {/* 新建对话 */}
            <button
              onClick={onNewConversation}
              style={{
                width: "100%",
                padding: "9px 12px",
                background: "var(--new-chat-bg)",
                border: "1px dashed var(--new-chat-border)",
                borderRadius: 8,
                color: "var(--accent-cyan)",
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                marginBottom: 8,
                transition: "all 0.2s",
                fontFamily: "var(--font-sans)",
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLButtonElement).style.background = "var(--new-chat-hover-bg)";
                (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--new-chat-hover-border)";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLButtonElement).style.background = "var(--new-chat-bg)";
                (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--new-chat-border)";
              }}
            >
              ＋ 新建对话
            </button>

            {/* 对话列表 */}
            {groups.length === 0 && (
              <div
                style={{
                  textAlign: "center",
                  padding: "32px 16px",
                  fontSize: 12,
                  color: "var(--empty-text)",
                  fontFamily: "var(--font-mono)",
                }}
              >
                {searchQuery ? "无匹配对话" : "暂无对话记录"}
                <br />
                {!searchQuery && "点击上方开始"}
              </div>
            )}

            {groups.map(({ label, items }) => (
              <div key={label}>
                <div
                  style={{
                    fontSize: 10,
                    color: "var(--group-label-text)",
                    letterSpacing: "1.5px",
                    textTransform: "uppercase",
                    fontFamily: "var(--font-mono)",
                    padding: "8px 8px 4px",
                  }}
                >
                  {label}
                </div>
                {items.map((conv) => (
                  <div
                    key={conv.id}
                    style={{ position: "relative" }}
                    onMouseEnter={() => setHoveredId(conv.id)}
                    onMouseLeave={() => setHoveredId(null)}
                  >
                    <button
                      onClick={() => { if (editingId !== conv.id) onSelectConversation(conv.id); }}
                      style={{
                        width: "100%",
                        padding: "8px 10px",
                        paddingRight: hoveredId === conv.id ? 60 : 10,
                        borderRadius: 8,
                        cursor: "pointer",
                        marginBottom: 2,
                        border: `1px solid ${activeId === conv.id ? "var(--sidebar-item-active-border)" : "transparent"}`,
                        background: activeId === conv.id
                          ? "var(--sidebar-item-active-bg)"
                          : hoveredId === conv.id ? "var(--sidebar-item-hover)" : "transparent",
                        textAlign: "left",
                        transition: "all 0.15s",
                        fontFamily: "var(--font-sans)",
                      }}
                    >
                      {/* 标题行：可重命名 */}
                      <div style={{ display: "flex", alignItems: "center", gap: 4, marginBottom: 3 }}>
                        {editingId === conv.id ? (
                          <input
                            autoFocus
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") { e.preventDefault(); commitEdit(conv.id); }
                              if (e.key === "Escape") { e.preventDefault(); setEditingId(null); }
                              e.stopPropagation();
                            }}
                            onBlur={() => commitEdit(conv.id)}
                            onClick={(e) => e.stopPropagation()}
                            style={{
                              flex: 1,
                              background: "var(--input-bg)",
                              border: "1px solid var(--accent-cyan)",
                              borderRadius: 4,
                              color: "var(--text-primary)",
                              fontSize: 12,
                              fontFamily: "var(--font-sans)",
                              padding: "1px 5px",
                              outline: "none",
                            }}
                          />
                        ) : (
                          <div
                            style={{
                              flex: 1,
                              fontSize: 12.5,
                              fontWeight: 500,
                              color: activeId === conv.id ? "var(--sidebar-item-active-text)" : "var(--sidebar-item-text)",
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {conv.title}
                          </div>
                        )}
                        <span
                          style={{
                            fontSize: 9.5,
                            color: "var(--text-muted)",
                            fontFamily: "var(--font-mono)",
                            flexShrink: 0,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {getRelativeTime(conv.updatedAt)}
                        </span>
                      </div>

                      {/* 预览文字 */}
                      <div
                        style={{
                          fontSize: 10.5,
                          color: "var(--text-muted)",
                          fontFamily: "var(--font-sans)",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          lineHeight: 1.4,
                        }}
                      >
                        {getPreviewText(conv)}
                      </div>
                    </button>

                    {/* Hover 时显示：编辑 + 删除按钮 */}
                    {hoveredId === conv.id && editingId !== conv.id && (
                      <div
                        style={{
                          position: "absolute",
                          right: 4,
                          top: "50%",
                          transform: "translateY(-50%)",
                          display: "flex",
                          gap: 2,
                          marginBottom: 2,
                        }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {/* 重命名按钮 */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            startEdit(conv.id, conv.title);
                          }}
                          title="重命名"
                          style={{
                            background: "var(--bg-surface)",
                            border: "1px solid var(--border-subtle)",
                            borderRadius: 4,
                            color: "var(--text-muted)",
                            cursor: "pointer",
                            padding: "3px 4px",
                            display: "flex",
                            alignItems: "center",
                            transition: "color 0.15s",
                          }}
                          onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.color = "var(--accent-cyan)"; }}
                          onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.color = "var(--text-muted)"; }}
                        >
                          <Pencil size={11} />
                        </button>
                        {/* 删除按钮 */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (window.confirm(`确定删除对话「${conv.title}」？
此操作不可恢复。`)) {
                              onDeleteConversation(conv.id);
                            }
                          }}
                          title="删除对话"
                          style={{
                            background: "var(--bg-surface)",
                            border: "1px solid var(--border-subtle)",
                            borderRadius: 4,
                            color: "var(--text-muted)",
                            cursor: "pointer",
                            padding: "3px 4px",
                            display: "flex",
                            alignItems: "center",
                            transition: "color 0.15s",
                          }}
                          onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.color = "#f87171"; }}
                          onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.color = "var(--text-muted)"; }}
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </>
        ) : (
          /* Settings Tab */
          <div style={{ padding: "4px 0" }}>

            {/* ── 账户区块 ── */}
            <div style={{ marginBottom: 20 }}>
              <SectionLabel>账户</SectionLabel>
              {user ? (
                <div
                  style={{
                    background: "var(--settings-item-bg)",
                    border: "1px solid var(--settings-item-border)",
                    borderRadius: 8,
                    padding: "9px 12px",
                  }}
                >
                  <div
                    style={{
                      fontSize: 11,
                      color: "rgba(255,255,255,0.5)",
                      fontFamily: "var(--font-mono)",
                      marginBottom: 8,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {user.email}
                  </div>
                  <button
                    onClick={async () => {
                      await supabase.auth.signOut();
                      window.location.href = "/login";
                    }}
                    style={{
                      width: "100%",
                      padding: "6px 0",
                      background: "rgba(239,68,68,0.08)",
                      border: "1px solid rgba(239,68,68,0.15)",
                      borderRadius: 6,
                      color: "#f87171",
                      fontSize: 11,
                      fontWeight: 600,
                      cursor: "pointer",
                      fontFamily: "var(--font-sans)",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) => {
                      (e.currentTarget as HTMLButtonElement).style.background = "rgba(239,68,68,0.15)";
                    }}
                    onMouseLeave={(e) => {
                      (e.currentTarget as HTMLButtonElement).style.background = "rgba(239,68,68,0.08)";
                    }}
                  >
                    登出
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => { window.location.href = "/login"; }}
                  style={{
                    width: "100%",
                    padding: "9px 12px",
                    background: "linear-gradient(135deg, rgba(0,212,255,0.1), rgba(124,106,247,0.1))",
                    border: "1px solid rgba(0,212,255,0.2)",
                    borderRadius: 8,
                    color: "var(--accent-cyan)",
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                    fontFamily: "var(--font-sans)",
                    transition: "all 0.2s",
                    textAlign: "center",
                  }}
                >
                  登录 / 注册
                </button>
              )}
            </div>

            {/* API Keys */}
            <div style={{ marginBottom: 20 }}>
              <SectionLabel>API 密钥</SectionLabel>
              {API_KEY_CONFIGS.map((cfg) => {
                const isSet = Boolean(userApiKeys[cfg.id]);
                return (
                  <div
                    key={cfg.id}
                    style={{
                      background: "var(--settings-item-bg)",
                      border: "1px solid var(--settings-item-border)",
                      borderRadius: 8,
                      padding: "9px 12px",
                      marginBottom: 6,
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        flex: 1,
                        color: "var(--sidebar-item-text)",
                      }}
                    >
                      {cfg.label}
                    </span>
                    <span
                      style={{
                        fontSize: 10,
                        fontFamily: "var(--font-mono)",
                        padding: "2px 8px",
                        borderRadius: 4,
                        ...(isSet
                          ? {
                              background: "rgba(52,168,83,0.12)",
                              color: "#34a853",
                              border: "1px solid rgba(52,168,83,0.2)",
                            }
                          : {
                              background: "var(--sidebar-item-hover)",
                              color: "var(--status-unset-text)",
                              border: "1px solid var(--status-unset-border)",
                            }),
                      }}
                    >
                      {isSet ? "已配置" : "未设置"}
                    </span>
                    <button
                      onClick={onOpenKeyModal}
                      style={{
                        fontSize: 11,
                        color: "var(--accent-cyan)",
                        cursor: "pointer",
                        background: "none",
                        border: "none",
                        fontFamily: "var(--font-sans)",
                        fontWeight: 600,
                        opacity: 0.7,
                        transition: "opacity 0.2s",
                      }}
                      onMouseEnter={(e) => {
                        (e.currentTarget as HTMLButtonElement).style.opacity = "1";
                      }}
                      onMouseLeave={(e) => {
                        (e.currentTarget as HTMLButtonElement).style.opacity = "0.7";
                      }}
                    >
                      {isSet ? "更改" : "设置"}
                    </button>
                  </div>
                );
              })}
              <p
                style={{
                  fontSize: 10,
                  color: "var(--text-muted)",
                  fontFamily: "var(--font-mono)",
                  lineHeight: 1.7,
                  marginTop: 4,
                }}
              >
                密钥仅本次会话有效，不持久化存储
              </p>
            </div>

            {/* 消息字体大小 */}
            <div style={{ marginBottom: 20 }}>
              <SectionLabel>消息字体大小</SectionLabel>
              <div style={{ display: "flex", gap: 4, width: "100%" }}>
                {([
                  { label: "小",   value: "0.875rem" },
                  { label: "默认", value: "1rem"     },
                  { label: "中",   value: "1.125rem" },
                  { label: "大",   value: "1.25rem"  },
                  { label: "超大", value: "1.5rem"   },
                ] as const).map((s) => {
                  const active = chatFontSize === s.value;
                  return (
                    <button
                      key={s.value}
                      onClick={() => onChatFontSizeChange(s.value)}
                      style={{
                        flex: 1,
                        padding: "6px 0",
                        background: active ? "rgba(0,212,255,0.12)" : "var(--settings-item-bg)",
                        border: active ? "1px solid var(--accent-cyan)" : "1px solid var(--settings-item-border)",
                        borderRadius: 6,
                        color: active ? "var(--accent-cyan)" : "var(--text-secondary)",
                        fontSize: 11,
                        fontWeight: active ? 700 : 500,
                        cursor: "pointer",
                        fontFamily: "var(--font-sans)",
                        transition: "all 0.15s",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* System Prompt */}
            <div style={{ marginBottom: 20 }}>
              <SectionLabel>全局系统提示词</SectionLabel>
              <textarea
                value={systemPrompt}
                onChange={(e) => onSystemPromptChange(e.target.value)}
                placeholder="输入全局系统提示词，对所有新对话生效..."
                rows={5}
                style={{
                  width: "100%",
                  background: "var(--settings-item-bg)",
                  border: "1px solid var(--status-unset-border)",
                  borderRadius: 8,
                  padding: 10,
                  color: "var(--sidebar-item-text)",
                  fontSize: 11.5,
                  fontFamily: "var(--font-mono)",
                  lineHeight: 1.65,
                  resize: "vertical",
                  outline: "none",
                  transition: "border-color 0.2s",
                  minHeight: 90,
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = "var(--input-focus-border)";
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = "var(--settings-textarea-border)";
                }}
              />
            </div>

            {/* 本地存档 */}
            <div>
              <SectionLabel>本地存档</SectionLabel>
              <button
                onClick={onBackup}
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  background: "var(--settings-item-bg)",
                  border: "1px solid var(--settings-item-border)",
                  borderRadius: 8,
                  color: "var(--sidebar-item-text)",
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                  textAlign: "left",
                  marginBottom: 6,
                  fontFamily: "var(--font-sans)",
                  transition: "all 0.2s",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--border-accent)";
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.borderColor = "rgba(255,255,255,0.06)";
                }}
              >
                <span style={{ fontSize: 14 }}>💾</span>
                备份当前所有记录
              </button>
              <button
                onClick={onRestoreBackup}
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  background: "var(--settings-item-bg)",
                  border: "1px solid var(--settings-item-border)",
                  borderRadius: 8,
                  color: "var(--sidebar-item-text)",
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                  textAlign: "left",
                  fontFamily: "var(--font-sans)",
                  transition: "all 0.2s",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--border-accent)";
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.borderColor = "rgba(255,255,255,0.06)";
                }}
              >
                <span style={{ fontSize: 14 }}>♻️</span>
                从备份恢复
              </button>
              <p
                style={{
                  fontSize: 10,
                  color: "var(--text-muted)",
                  fontFamily: "var(--font-mono)",
                  lineHeight: 1.7,
                  marginTop: 6,
                }}
              >
                存档保存于浏览器 localStorage
              </p>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        fontSize: 10,
        color: "var(--text-muted)",
        letterSpacing: "1.5px",
        textTransform: "uppercase",
        fontFamily: "var(--font-mono)",
        marginBottom: 8,
        display: "flex",
        alignItems: "center",
        gap: 8,
      }}
    >
      {children}
      <div
        style={{
          flex: 1,
          height: 1,
          background: "var(--section-divider)",
        }}
      />
    </div>
  );
}
