import type { Conversation } from "./types";

const KEY_ACTIVE = "polychat_active_chats";
const KEY_BACKUP = "polychat_backup_chats";

/** 从 localStorage 读取对话列表，失败返回 null */
function readKey(key: string): Conversation[] | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed as Conversation[];
  } catch {
    return null;
  }
}

/** 把对话列表写入指定 key，失败静默 */
function writeKey(key: string, conversations: Conversation[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(conversations));
  } catch {
    // localStorage 写满或不可用时静默失败
  }
}

/** 读取主记录 */
export function loadActiveChats(): Conversation[] | null {
  return readKey(KEY_ACTIVE);
}

/** 实时保存主记录 */
export function saveActiveChats(conversations: Conversation[]): void {
  writeKey(KEY_ACTIVE, conversations);
}

/** 读取备份记录 */
export function loadBackupChats(): Conversation[] | null {
  return readKey(KEY_BACKUP);
}

/** 把当前主记录深拷贝一份写入备份 key */
export function saveBackupChats(conversations: Conversation[]): void {
  try {
    // JSON 序列化再反序列化 = 深拷贝，确保备份时刻的快照独立
    const snapshot = JSON.parse(JSON.stringify(conversations)) as Conversation[];
    writeKey(KEY_BACKUP, snapshot);
  } catch {
    // 深拷贝失败时静默
  }
}

/** 把备份内容覆盖写回主记录，返回恢复的数据；备份不存在返回 null */
export function restoreFromBackup(): Conversation[] | null {
  const backup = readKey(KEY_BACKUP);
  if (!backup) return null;
  writeKey(KEY_ACTIVE, backup);
  return backup;
}