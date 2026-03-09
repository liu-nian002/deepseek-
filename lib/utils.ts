import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { ChatMessage, Conversation } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** 生成唯一 ID */
export function generateId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

/** 从对话的第一条用户消息中截取标题 */
export function deriveTitle(messages: ChatMessage[]): string {
  const first = messages.find((m) => m.role === "user");
  if (!first) return "新对话";
  return first.content.slice(0, 28) + (first.content.length > 28 ? "…" : "");
}

/** 创建空白对话 */
export function createConversation(modelId: string, systemPrompt: string): Conversation {
  return {
    id: generateId(),
    title: "新对话",
    modelId,
    messages: [],
    systemPrompt,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

/** 按日期分组对话列表 */
export function groupConversationsByDate(
  conversations: Conversation[]
): { label: string; items: Conversation[] }[] {
  const now = Date.now();
  const DAY = 86_400_000;

  const today: Conversation[] = [];
  const yesterday: Conversation[] = [];
  const older: Conversation[] = [];

  for (const c of conversations) {
    const diff = now - c.updatedAt;
    if (diff < DAY) today.push(c);
    else if (diff < 2 * DAY) yesterday.push(c);
    else older.push(c);
  }

  const groups: { label: string; items: Conversation[] }[] = [];
  if (today.length) groups.push({ label: "今天", items: today });
  if (yesterday.length) groups.push({ label: "昨天", items: yesterday });
  if (older.length) groups.push({ label: "更早", items: older });

  return groups;
}
