import type { Conversation } from "./types";

const KEY_ACTIVE = "polychat_active_chats";
const KEY_BACKUP = "polychat_backup_chats";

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

function writeKey(key: string, conversations: Conversation[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(conversations));
  } catch {
    // localStorage 写满或不可用时静默失败
  }
}

export function loadActiveChats(): Conversation[] | null {
  return readKey(KEY_ACTIVE);
}

export function saveActiveChats(conversations: Conversation[]): void {
  writeKey(KEY_ACTIVE, conversations);
}

export function loadBackupChats(): Conversation[] | null {
  return readKey(KEY_BACKUP);
}

export function saveBackupChats(conversations: Conversation[]): void {
  try {
    const snapshot = JSON.parse(JSON.stringify(conversations)) as Conversation[];
    writeKey(KEY_BACKUP, snapshot);
  } catch {
    // 深拷贝失败时静默
  }
}

export function restoreFromBackup(): Conversation[] | null {
  const backup = readKey(KEY_BACKUP);
  if (!backup) return null;
  writeKey(KEY_ACTIVE, backup);
  return backup;
}
