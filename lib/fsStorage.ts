// =============================================
// 客户端文件存储层
// 通过 fetch 调用 /api/storage 服务端接口
// 服务端用 fs.promises 读写本地文件
// =============================================

import type { Conversation } from "./types";

const API = "/api/storage";

/** 检查响应是否是 Vercel 环境提示 */
function isVercel(data: Record<string, unknown>): boolean {
  return data?.vercel === true;
}

/** 从 data/chats.json 加载对话列表 */
export async function loadChatsFromFile(): Promise<Conversation[] | null> {
  try {
    const res = await fetch(API, { cache: "no-store" });
    const data = await res.json();

    if (isVercel(data)) {
      console.warn("[fsStorage] Vercel 环境，fs 存档不可用");
      return null;
    }

    return Array.isArray(data.chats) ? (data.chats as Conversation[]) : [];
  } catch (err) {
    console.error("[fsStorage] loadChatsFromFile failed:", err);
    return null;
  }
}

/** 先备份再覆盖写入 data/chats.json */
export async function saveChatsToFile(conversations: Conversation[]): Promise<boolean> {
  try {
    const res = await fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chats: conversations }),
    });
    const data = await res.json();

    if (isVercel(data)) return false;
    return data.ok === true;
  } catch (err) {
    console.error("[fsStorage] saveChatsToFile failed:", err);
    return false;
  }
}

/** 手动备份：仅复制当前 chats.json 到 backups/，不写新数据 */
export async function manualBackup(): Promise<{ ok: boolean; filename?: string }> {
  try {
    const res = await fetch(API, { method: "PUT" });
    const data = await res.json();

    if (isVercel(data)) return { ok: false };
    return { ok: data.ok === true, filename: data.filename };
  } catch (err) {
    console.error("[fsStorage] manualBackup failed:", err);
    return { ok: false };
  }
}

/** 列出 backups/ 里所有备份文件，按时间倒序 */
export async function listBackups(): Promise<string[]> {
  try {
    const res = await fetch(`${API}/backups`, { cache: "no-store" });
    const data = await res.json();

    if (isVercel(data)) return [];
    return Array.isArray(data.files) ? data.files : [];
  } catch (err) {
    console.error("[fsStorage] listBackups failed:", err);
    return [];
  }
}

/** 从指定备份文件恢复，覆盖写入 data/chats.json，返回恢复后的对话列表 */
export async function restoreFromFile(filename: string): Promise<Conversation[] | null> {
  try {
    const res = await fetch(API, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ filename }),
    });
    const data = await res.json();

    if (isVercel(data) || !data.ok) return null;
    return Array.isArray(data.chats) ? (data.chats as Conversation[]) : [];
  } catch (err) {
    console.error("[fsStorage] restoreFromFile failed:", err);
    return null;
  }
}
