"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { Paperclip, X, Menu } from "lucide-react";
import Sidebar from "@/components/Sidebar";
import MessageBubble from "@/components/MessageBubble";
import ApiKeyModal from "@/components/ApiKeyModal";
import { getModelConfig, DEFAULT_MODEL_ID } from "@/lib/models";
import { generateId, createConversation, deriveTitle } from "@/lib/utils";
import { createClient } from "@/lib/supabaseClient";
import { useChatFontSize } from "@/lib/useChatFontSize";
import { useAutoScroll } from "@/lib/useAutoScroll";
import {
  loadChats,
  upsertChat,
  deleteChat,
  manualBackup,
  listBackups,
  restoreBackup,
} from "@/lib/chatStorage";
import {
  extractText,
  formatFileSize,
  getFileTypeLabel,
  FILE_ATTACHMENT_SEPARATOR,
} from "@/lib/extractText";
import type {
  Conversation,
  ChatMessage,
  UserApiKeys,
  StreamChunk,
} from "@/lib/types";

const DEFAULT_SYSTEM_PROMPT = "你是一个专业、简洁的 AI 助手。";
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB
const ACCEPTED_FILE_TYPES =
  "text/plain,.md,.csv,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf";

export default function HomePage() {
  const supabase = createClient();
  const { fontSize: chatFontSize, setFontSize: setChatFontSize } = useChatFontSize();
  const [user, setUser] = useState<{ email: string } | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedModelId, setSelectedModelId] = useState(DEFAULT_MODEL_ID);
  const [globalSystemPrompt, setGlobalSystemPrompt] = useState(DEFAULT_SYSTEM_PROMPT);
  const [userApiKeys, setUserApiKeys] = useState<UserApiKeys>({});
  const [inputValue, setInputValue] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [showSystemPrompt, setShowSystemPrompt] = useState(false);
  const [localSystemPrompt, setLocalSystemPrompt] = useState("");
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // ── 文件上传状态 ──────────────────────────────
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const activeConversation = conversations.find((c) => c.id === activeId) ?? null;
  const messages = activeConversation?.messages ?? [];

  // ── 客户端挂载后获取用户 + 从 Supabase 读取历史 ──────────────
  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user: u } }) => {
      if (u) setUser({ email: u.email ?? "" });
    });
    loadChats(supabase).then((chats) => {
      if (chats && chats.length > 0) {
        setConversations(chats);
        setActiveId(chats[0].id);
        setSelectedModelId(chats[0].modelId);
      }
      setHydrated(true);
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── 同步最新 conversations 到 ref（供 finally 读取完整内容）────
  const conversationsRef = useRef<Conversation[]>([]);
  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  // ── 实时 upsert：流式输出中跳过，避免保存截断内容 ────────────
  const prevConvsRef = useRef<Conversation[]>([]);
  useEffect(() => {
    if (!hydrated) return;
    if (isStreaming) return; // 流式输出中不保存，等 SSE 结束后手动保存
    const prev = prevConvsRef.current;
    const changed = conversations.filter((c) => {
      const old = prev.find((p) => p.id === c.id);
      return !old || old.updatedAt !== c.updatedAt || old.messages.length !== c.messages.length;
    });
    changed.forEach((c) => upsertChat(supabase, c));
    prevConvsRef.current = conversations;
  }, [conversations, hydrated, isStreaming]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── 智能滚动：只在底部时自动滚，用户上滑查看历史时不强制滚 ──
  const { containerRef: msgContainerRef, scrollToBottom } = useAutoScroll(
    messages.length > 0 ? messages[messages.length - 1]?.content : null
  );

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 160) + "px";
  }, [inputValue]);

  const handleNewConversation = useCallback(() => {
    const conv = createConversation(selectedModelId, globalSystemPrompt);
    setConversations((prev) => [conv, ...prev]);
    setActiveId(conv.id);
    setLocalSystemPrompt(globalSystemPrompt);
    setInputValue("");
    setAttachedFile(null);
  }, [selectedModelId, globalSystemPrompt]);

  useEffect(() => {
    if (hydrated && conversations.length === 0) {
      handleNewConversation();
    }
  }, [hydrated]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSelectConversation = useCallback(
    (id: string) => {
      setActiveId(id);
      const conv = conversations.find((c) => c.id === id);
      if (conv) setLocalSystemPrompt(conv.systemPrompt);
    },
    [conversations]
  );

  function updateConversationMessages(
    convId: string,
    updater: (msgs: ChatMessage[]) => ChatMessage[]
  ) {
    setConversations((prev) =>
      prev.map((c) =>
        c.id === convId
          ? { ...c, messages: updater(c.messages), updatedAt: Date.now() }
          : c
      )
    );
  }

  // ── 文件选择处理 ──────────────────────────────
  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_FILE_SIZE) {
      toast.error("文件太大，请选择小于 50MB 的文件");
      e.target.value = "";
      return;
    }

    setAttachedFile(file);
    // 重置 input 值，允许再次选同一文件
    e.target.value = "";
  }

  function handleFileClear() {
    setAttachedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  // ── 发送消息 ──────────────────────────────────
  function handleContinue() {
    handleSend("请继续生成");
  }

  async function handleSend(overrideContent?: string) {
    const rawInput = overrideContent !== undefined ? overrideContent.trim() : inputValue.trim();
    if (!rawInput && !attachedFile) return;
    if (isStreaming) return;
    if (!activeId) return;

    const activeConv = conversations.find((c) => c.id === activeId);
    if (!activeConv) return;

    const modelId = activeConv.modelId;
    const modelConfig = getModelConfig(modelId);
    const userApiKey =
      modelConfig.provider === "google" ? userApiKeys.gemini : userApiKeys.deepseek;

    // ── 提取文件文本（如有）──
    let finalContent = rawInput;
    if (attachedFile) {
      setIsExtracting(true);
      try {
        const extracted = await extractText(attachedFile);
        const prompt = rawInput || "请分析以下文件内容：";
        finalContent = prompt + FILE_ATTACHMENT_SEPARATOR + extracted;
      } catch (err) {
        const msg = err instanceof Error ? err.message : "文件提取失败";
        toast.error(`文件提取失败：${msg}`);
        setIsExtracting(false);
        return;
      } finally {
        setIsExtracting(false);
      }
    }

    const userMsg: ChatMessage = {
      id: generateId(),
      role: "user",
      content: finalContent,
      timestamp: Date.now(),
    };

    updateConversationMessages(activeId, (msgs) => {
      const updated = [...msgs, userMsg];
      if (msgs.length === 0) {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === activeId ? { ...c, title: deriveTitle([userMsg]) } : c
          )
        );
      }
      return updated;
    });

    if (overrideContent === undefined) setInputValue("");
    setAttachedFile(null);
    setIsStreaming(true);
    scrollToBottom(); // 发送新消息时强制滚到底部

    const historyForApi = [
      ...activeConv.messages.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
      { role: "user" as const, content: finalContent },
    ];

    const assistantMsgId = generateId();
    const assistantMsg: ChatMessage = {
      id: assistantMsgId,
      role: "assistant",
      content: "",
      modelId,
      timestamp: Date.now(),
    };

    updateConversationMessages(activeId, (msgs) => [...msgs, assistantMsg]);

    abortControllerRef.current = new AbortController();

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          modelId,
          messages: historyForApi,
          systemPrompt: localSystemPrompt || globalSystemPrompt || undefined,
          userApiKey: userApiKey || undefined,
        }),
        signal: abortControllerRef.current.signal,
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "请求失败" }));
        throw new Error(err.error ?? `HTTP ${res.status}`);
      }

      if (!res.body) throw new Error("响应体为空");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const raw = line.slice(6).trim();
          if (!raw) continue;

          let chunk: StreamChunk;
          try {
            chunk = JSON.parse(raw);
          } catch {
            continue;
          }

          if (chunk.type === "delta" && chunk.content) {
            updateConversationMessages(activeId, (msgs) =>
              msgs.map((m) =>
                m.id === assistantMsgId
                  ? { ...m, content: m.content + chunk.content }
                  : m
              )
            );
          }

          if (chunk.type === "done" && chunk.tokenCount) {
            updateConversationMessages(activeId, (msgs) =>
              msgs.map((m) =>
                m.id === assistantMsgId ? { ...m, tokenCount: chunk.tokenCount } : m
              )
            );
          }

          if (chunk.type === "error") {
            throw new Error(chunk.error ?? "流式输出错误");
          }
        }
      }
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        toast.info("已停止生成");
      } else {
        const msg = err instanceof Error ? err.message : "请求失败";
        toast.error(`错误: ${msg}`);
        updateConversationMessages(activeId, (msgs) =>
          msgs.filter((m) => !(m.id === assistantMsgId && !m.content))
        );
      }
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;

      // ── SSE 完全结束后，一次性 upsert 完整对话到 Supabase ──
      const conv = conversationsRef.current.find((c) => c.id === activeId);
      if (conv) {
        const lastMsg = conv.messages.at(-1);
        console.log(`[PolyChat] 完整回复长度: ${lastMsg?.content?.length ?? 0} 字符`);
        console.log(`[PolyChat] 保存前 messages 长度: ${conv.messages.length} 条`);
        upsertChat(supabase, conv);
      }
    }
  }

  function handleStop() {
    abortControllerRef.current?.abort();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  function handleModelChange(modelId: string) {
    setSelectedModelId(modelId);
    if (activeId) {
      setConversations((prev) =>
        prev.map((c) => (c.id === activeId ? { ...c, modelId } : c))
      );
    }
  }

  async function handleDeleteConversation(id: string) {
    console.log(`[PolyChat] 删除对话 chatId: ${id}`);
    try {
      const ok = await deleteChat(supabase, id);
      if (!ok) throw new Error("Supabase delete 返回失败");

      // 重新拉取最新列表
      const fresh = await loadChats(supabase);
      setConversations(fresh);

      // 如果删的是当前对话，切换到最新一条或新建
      if (activeId === id) {
        if (fresh.length > 0) {
          setActiveId(fresh[0].id);
          setLocalSystemPrompt(fresh[0].systemPrompt ?? "");
        } else {
          const conv = createConversation(selectedModelId, globalSystemPrompt);
          setActiveId(conv.id);
          setLocalSystemPrompt(globalSystemPrompt);
          setConversations([conv]);
        }
      }
      toast.success("已删除对话");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "未知错误";
      console.error(`[PolyChat] 删除失败: ${msg}`);
      toast.error(`删除失败：${msg}`);
    }
  }

  async function handleRenameConversation(id: string, title: string) {
    console.log(`[PolyChat] 重命名对话 chatId: ${id}, 新标题: ${title}`);
    try {
      const conv = conversations.find((c) => c.id === id);
      if (!conv) throw new Error("对话不存在");
      const updated = { ...conv, title, updatedAt: Date.now() };
      const ok = await upsertChat(supabase, updated);
      if (!ok) throw new Error("Supabase upsert 返回失败");

      // 本地立即更新，再拉取同步
      setConversations((prev) => prev.map((c) => c.id === id ? updated : c));
      toast.success("已重命名");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "未知错误";
      console.error(`[PolyChat] 重命名失败: ${msg}`);
      toast.error(`重命名失败：${msg}`);
    }
  }

  async function handleBackup() {
    const ok = await manualBackup(supabase, conversations);
    if (ok) {
      toast.success("已备份当前所有对话记录到云端");
    } else {
      toast.error("备份失败，请检查网络或登录状态");
    }
  }

  async function handleRestoreBackup() {
    const backups = await listBackups(supabase);
    if (backups.length === 0) {
      toast.error("暂无云端备份可恢复");
      return;
    }
    const list = backups.map((b, i) => `${i + 1}. ${new Date(b.created_at).toLocaleString()}`).join("\n");
    const input = window.prompt(
      `请输入要恢复的备份编号（最新在前）:\n\n${list}`,
      "1"
    );
    if (!input) return;
    const idx = parseInt(input.trim(), 10) - 1;
    if (isNaN(idx) || idx < 0 || idx >= backups.length) {
      toast.error("编号无效");
      return;
    }
    const ok = window.confirm(`确认从备份恢复？\n${new Date(backups[idx].created_at).toLocaleString()}\n\n当前记录将被覆盖。`);
    if (!ok) return;
    const restored = await restoreBackup(supabase, backups[idx].id);
    if (!restored || restored.length === 0) {
      toast.error("恢复失败或备份为空");
      return;
    }
    setConversations(restored);
    setActiveId(restored[0].id);
    toast.success(`已恢复 ${restored.length} 条对话记录`);
  }

  const currentModelId = activeConversation?.modelId ?? selectedModelId;
  const currentModel = getModelConfig(currentModelId);
  const lastMsg = messages[messages.length - 1];
  const streamingMsgId =
    isStreaming && lastMsg?.role === "assistant" ? lastMsg.id : null;

  const canSend = (inputValue.trim() || attachedFile !== null) && !isStreaming && !isExtracting;

  return (
    <div
      className="chat-root"
      style={{
        display: "flex",
        height: "100vh",
        background: "var(--bg-base)",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "fixed",
          left: 0,
          right: 0,
          height: 2,
          background: "linear-gradient(transparent, var(--scanline-color), transparent)",
          animation: "scanline 10s linear infinite",
          pointerEvents: "none",
          zIndex: 100,
        }}
      />

      {/* 手机端 overlay */}
      {sidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar：电脑端正常显示，手机端 drawer */}
      <div className={`sidebar-drawer${sidebarOpen ? " open" : ""}`}>
        <Sidebar
          conversations={conversations}
          activeId={activeId}
          selectedModelId={currentModelId}
          userApiKeys={userApiKeys}
          systemPrompt={globalSystemPrompt}
          user={user}
          onSelectConversation={(id) => { handleSelectConversation(id); setSidebarOpen(false); }}
          onNewConversation={() => { handleNewConversation(); setSidebarOpen(false); }}
          onModelChange={handleModelChange}
          onSystemPromptChange={setGlobalSystemPrompt}
          onOpenKeyModal={() => setShowKeyModal(true)}
          onBackup={handleBackup}
          onRestoreBackup={handleRestoreBackup}
          chatFontSize={chatFontSize}
          onChatFontSizeChange={setChatFontSize}
          onDeleteConversation={handleDeleteConversation}
          onRenameConversation={handleRenameConversation}
        />
      </div>

      <main
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          minWidth: 0,
          overflow: "hidden",
        }}
      >
        {/* Header */}
        <header
          style={{
            padding: "13px 24px",
            borderBottom: "1px solid var(--border-subtle)",
            display: "flex",
            alignItems: "center",
            gap: 12,
            background: "var(--bar-bg)",
            backdropFilter: "blur(8px)",
            flexShrink: 0,
          }}
        >
          {/* 汉堡按钮：仅手机端显示 */}
          <button
            onClick={() => setSidebarOpen(true)}
            className="md:hidden"
            style={{
              background: "none",
              border: "none",
              color: "var(--text-secondary)",
              cursor: "pointer",
              padding: 4,
              display: "flex",
              alignItems: "center",
              flexShrink: 0,
            }}
          >
            <Menu size={20} />
          </button>

          <div
            style={{
              flex: 1,
              fontSize: 14,
              fontWeight: 600,
              color: "var(--header-title-color)",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {activeConversation?.title ?? "新对话"}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              padding: "4px 10px",
              background: "var(--badge-bg)",
              border: "1px solid var(--badge-border)",
              borderRadius: 20,
              fontSize: 11,
              fontFamily: "var(--font-mono)",
              color: "var(--badge-text)",
              flexShrink: 0,
            }}
          >
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: "50%",
                background: isStreaming ? "var(--accent-cyan)" : currentModel.dotColor,
                animation: isStreaming ? "dotPulse 1s ease-in-out infinite" : "none",
                flexShrink: 0,
              }}
            />
            {currentModel.label}
          </div>

          {messages.findLast?.((m) => m.role === "assistant")?.tokenCount && (
            <div
              style={{
                padding: "4px 10px",
                background: "var(--token-badge-bg)",
                border: "1px solid var(--token-badge-border)",
                borderRadius: 20,
                fontSize: 11,
                fontFamily: "var(--font-mono)",
                color: "var(--token-badge-text)",
                flexShrink: 0,
              }}
            >
              {messages.findLast((m) => m.role === "assistant")!.tokenCount} tokens
            </div>
          )}
        </header>

        {/* Messages */}
        <div
          ref={msgContainerRef}
          style={{
            flex: 1,
            overflowY: "auto",
            padding: "24px 28px",
            display: "flex",
            flexDirection: "column",
            gap: 20,
          }}
        >
          {messages.length === 0 && (
            <WelcomeScreen modelLabel={currentModel.label} />
          )}
          {messages.map((msg, idx) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              isStreaming={msg.id === streamingMsgId}
              chatFontSize={chatFontSize}
              isLast={idx === messages.length - 1}
              onContinue={handleContinue}
            />
          ))}
        </div>

        {/* Input Area */}
        <div
          className="input-area"
          style={{
            padding: "12px 24px 20px",
            borderTop: "1px solid var(--border-subtle)",
            background: "var(--bar-bg)",
            backdropFilter: "blur(8px)",
            flexShrink: 0,
          }}
        >
          {/* System Prompt 展开区 */}
          {showSystemPrompt && (
            <div
              style={{
                background: "var(--sysprompt-bg)",
                border: "1px solid var(--sysprompt-border)",
                borderRadius: 8,
                padding: "10px 12px",
                marginBottom: 10,
                animation: "fadeSlideIn 0.15s ease-out",
              }}
            >
              <div
                style={{
                  fontSize: 9,
                  color: "var(--sysprompt-label)",
                  fontFamily: "var(--font-mono)",
                  letterSpacing: "1px",
                  textTransform: "uppercase",
                  marginBottom: 6,
                }}
              >
                本次对话 System Prompt
              </div>
              <textarea
                value={localSystemPrompt}
                onChange={(e) => setLocalSystemPrompt(e.target.value)}
                placeholder="留空则使用全局系统提示词..."
                rows={3}
                style={{
                  width: "100%",
                  background: "none",
                  border: "none",
                  color: "var(--sysprompt-text)",
                  fontSize: 12,
                  fontFamily: "var(--font-mono)",
                  lineHeight: 1.6,
                  resize: "none",
                  outline: "none",
                }}
              />
            </div>
          )}

          {/* 文件预览条 */}
          {attachedFile && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "7px 12px",
                marginBottom: 8,
                background: "var(--sysprompt-bg)",
                border: "1px solid var(--border-accent)",
                borderRadius: 8,
                animation: "fadeSlideIn 0.15s ease-out",
              }}
            >
              <span style={{ fontSize: 14 }}>📄</span>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: "var(--text-primary)",
                  flex: 1,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {attachedFile.name}
              </span>
              <span
                style={{
                  fontSize: 10,
                  color: "var(--text-muted)",
                  fontFamily: "var(--font-mono)",
                  flexShrink: 0,
                }}
              >
                {getFileTypeLabel(attachedFile.name)} · {formatFileSize(attachedFile.size)}
              </span>
              <button
                onClick={handleFileClear}
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: "var(--text-muted)",
                  display: "flex",
                  alignItems: "center",
                  padding: 2,
                  borderRadius: 4,
                  flexShrink: 0,
                  transition: "color 0.15s",
                }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.color = "var(--text-primary)";
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.color = "var(--text-muted)";
                }}
                title="移除文件"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* 隐藏的文件 input */}
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_FILE_TYPES}
            onChange={handleFileSelect}
            style={{ display: "none" }}
          />

          {/* 输入框 */}
          <div
            style={{
              display: "flex",
              gap: 8,
              alignItems: "flex-end",
              background: "var(--input-bg)",
              border: "1px solid var(--input-border)",
              borderRadius: 12,
              padding: "11px 11px 11px 16px",
              transition: "border-color 0.2s",
            }}
          >
            <textarea
              ref={textareaRef}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={attachedFile ? "添加说明（可选）…" : "发送消息… (Shift+Enter 换行)"}
              disabled={isStreaming || isExtracting}
              rows={1}
              style={{
                flex: 1,
                background: "none",
                border: "none",
                color: "var(--text-primary)",
                fontSize: 13.5,
                lineHeight: 1.6,
                resize: "none",
                outline: "none",
                fontFamily: "var(--font-sans)",
                minHeight: 24,
                maxHeight: 160,
                overflow: "auto",
              }}
            />

            {/* 附件按钮 */}
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isStreaming || isExtracting}
              title="附加文字文件"
              style={{
                width: 34,
                height: 34,
                background: attachedFile ? "var(--badge-bg)" : "none",
                border: attachedFile ? "1px solid var(--badge-border)" : "1px solid transparent",
                borderRadius: 8,
                cursor: isStreaming || isExtracting ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: attachedFile ? "var(--accent-cyan)" : "var(--text-muted)",
                flexShrink: 0,
                transition: "all 0.2s",
                opacity: isStreaming || isExtracting ? 0.4 : 1,
              }}
              onMouseEnter={(e) => {
                if (!isStreaming && !isExtracting && !attachedFile) {
                  (e.currentTarget as HTMLButtonElement).style.color = "var(--text-secondary)";
                }
              }}
              onMouseLeave={(e) => {
                if (!attachedFile) {
                  (e.currentTarget as HTMLButtonElement).style.color = "var(--text-muted)";
                }
              }}
            >
              <Paperclip size={15} strokeWidth={2} />
            </button>

            {/* 发送/停止按钮 */}
            {isStreaming ? (
              <button
                onClick={handleStop}
                style={{
                  width: 34,
                  height: 34,
                  background: "var(--stop-btn-bg)",
                  border: "1px solid var(--stop-btn-border)",
                  borderRadius: 8,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 14,
                  flexShrink: 0,
                  color: "var(--text-primary)",
                }}
                title="停止生成"
              >
                ⏹
              </button>
            ) : (
              <button
                onClick={handleSend}
                disabled={!canSend}
                style={{
                  width: 34,
                  height: 34,
                  background: canSend
                    ? "linear-gradient(135deg, var(--accent-cyan), var(--accent-purple))"
                    : "var(--settings-item-bg)",
                  border: "none",
                  borderRadius: 8,
                  cursor: canSend ? "pointer" : "not-allowed",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 16,
                  color: canSend ? "#ffffff" : "var(--text-muted)",
                  flexShrink: 0,
                  transition: "all 0.2s",
                }}
                title={isExtracting ? "提取文件中…" : "发送 (Enter)"}
              >
                {isExtracting ? "…" : "↑"}
              </button>
            )}
          </div>

          {/* Footer */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginTop: 7,
              padding: "0 4px",
            }}
          >
            <span
              style={{
                fontSize: 10,
                color: "var(--hint-text)",
                fontFamily: "var(--font-mono)",
              }}
            >
              {isExtracting ? "正在提取文件内容…" : "Enter 发送 · Shift+Enter 换行"}
            </span>
            <div style={{ display: "flex", gap: 6 }}>
              <FooterBtn
                onClick={() => setShowSystemPrompt((v) => !v)}
                active={showSystemPrompt}
              >
                {showSystemPrompt ? "▴" : "▾"} 系统提示
              </FooterBtn>
              <FooterBtn
                onClick={() => {
                  if (!activeId) return;
                  updateConversationMessages(activeId, () => []);
                  toast.success("对话已清空");
                }}
              >
                清空
              </FooterBtn>
            </div>
          </div>
        </div>
      </main>

      {showKeyModal && (
        <ApiKeyModal
          keys={userApiKeys}
          onSave={setUserApiKeys}
          onClose={() => setShowKeyModal(false)}
        />
      )}
    </div>
  );
}

function FooterBtn({
  children,
  onClick,
  active,
}: {
  children: React.ReactNode;
  onClick: () => void;
  active?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        fontSize: 11,
        color: active ? "var(--footer-btn-active-text)" : "var(--footer-btn-text)",
        cursor: "pointer",
        padding: "2px 8px",
        borderRadius: 4,
        background: active ? "var(--footer-btn-active-bg)" : "none",
        border: "none",
        fontFamily: "var(--font-sans)",
        transition: "all 0.15s",
      }}
    >
      {children}
    </button>
  );
}

function WelcomeScreen({ modelLabel }: { modelLabel: string }) {
  return (
    <div
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 14,
        padding: 48,
        textAlign: "center",
        minHeight: "60vh",
      }}
    >
      <div
        style={{
          width: 60,
          height: 60,
          background: "var(--welcome-icon-bg)",
          border: "1px solid var(--welcome-icon-border)",
          borderRadius: 16,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 26,
          marginBottom: 6,
          animation: "glowPulse 3s ease-in-out infinite",
          color: "var(--accent-cyan)",
        }}
      >
        ◎
      </div>
      <div
        style={{
          fontSize: 20,
          fontWeight: 700,
          background: "linear-gradient(90deg, var(--accent-cyan), var(--accent-purple))",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
        }}
      >
        PolyChat
      </div>
      <div
        style={{
          fontSize: 13,
          color: "var(--welcome-text)",
          maxWidth: 340,
          lineHeight: 1.65,
          fontFamily: "var(--font-mono)",
        }}
      >
        当前模型：{modelLabel}
        <br />
        输入消息开始对话
      </div>
    </div>
  );
}
