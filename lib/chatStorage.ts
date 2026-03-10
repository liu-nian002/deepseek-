// =============================================
// Supabase 聊天记录存储层
// 替换 fsStorage.ts，所有操作通过 Supabase 完成
// =============================================

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Conversation } from "./types";

// ── 读取当前用户所有对话 ──────────────────────────
export async function loadChats(
  supabase: SupabaseClient
): Promise<Conversation[]> {
  try {
    const { data, error } = await supabase
      .from("chats")
      .select("*")
      .order("updated_at", { ascending: false });

    if (error) {
      console.error("[chatStorage] loadChats error:", error.message);
      return [];
    }

    const result = (data ?? []).map(rowToConversation).filter((c) => {
      if (!Array.isArray(c.messages)) {
        console.warn(`[chatStorage] 对话 ${c.id} messages 字段异常，已跳过`);
        return false;
      }
      return true;
    });
    console.log(`[chatStorage] 加载对话 ${result.length} 条`);
    return result;
  } catch (err) {
    console.error("[chatStorage] loadChats exception:", err);
    return [];
  }
}

// ── upsert 单条对话（新增或更新）────────────────────
export async function upsertChat(
  supabase: SupabaseClient,
  conversation: Conversation
): Promise<boolean> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return false;

    const { error } = await supabase.from("chats").upsert({
      id: conversation.id,
      user_id: user.id,
      title: conversation.title,
      model_id: conversation.modelId,
      system_prompt: conversation.systemPrompt ?? "",
      messages: conversation.messages,
      updated_at: new Date().toISOString(),
    });

    if (error) {
      console.error("[chatStorage] upsertChat error:", error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[chatStorage] upsertChat exception:", err);
    return false;
  }
}

// ── 删除单条对话 ──────────────────────────────────
export async function deleteChat(
  supabase: SupabaseClient,
  id: string
): Promise<boolean> {
  try {
    const { error } = await supabase.from("chats").delete().eq("id", id);
    if (error) {
      console.error("[chatStorage] deleteChat error:", error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[chatStorage] deleteChat exception:", err);
    return false;
  }
}

// ── 手动备份：把所有对话快照存入 chats_backup ────────
export async function manualBackup(
  supabase: SupabaseClient,
  conversations: Conversation[]
): Promise<boolean> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return false;

    const { error } = await supabase.from("chats_backup").insert({
      user_id: user.id,
      snapshot: conversations,
    });

    if (error) {
      console.error("[chatStorage] manualBackup error:", error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[chatStorage] manualBackup exception:", err);
    return false;
  }
}

// ── 列出所有备份（按时间倒序）────────────────────────
export async function listBackups(
  supabase: SupabaseClient
): Promise<{ id: string; created_at: string }[]> {
  try {
    const { data, error } = await supabase
      .from("chats_backup")
      .select("id, created_at")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[chatStorage] listBackups error:", error.message);
      return [];
    }
    return data ?? [];
  } catch (err) {
    console.error("[chatStorage] listBackups exception:", err);
    return [];
  }
}

// ── 从指定备份恢复 ────────────────────────────────
export async function restoreBackup(
  supabase: SupabaseClient,
  backupId: string
): Promise<Conversation[] | null> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    // 读备份快照
    const { data: backup, error: readErr } = await supabase
      .from("chats_backup")
      .select("snapshot")
      .eq("id", backupId)
      .single();

    if (readErr || !backup) {
      console.error("[chatStorage] restoreBackup read error:", readErr?.message);
      return null;
    }

    const conversations = backup.snapshot as Conversation[];

    // 先删除当前所有对话
    await supabase.from("chats").delete().eq("user_id", user.id);

    // 批量 upsert 备份内容
    const rows = conversations.map((c) => ({
      id: c.id,
      user_id: user.id,
      title: c.title,
      model_id: c.modelId,
      system_prompt: c.systemPrompt ?? "",
      messages: c.messages,
      updated_at: new Date().toISOString(),
    }));

    const { error: upsertErr } = await supabase.from("chats").upsert(rows);
    if (upsertErr) {
      console.error("[chatStorage] restoreBackup upsert error:", upsertErr.message);
      return null;
    }

    return conversations;
  } catch (err) {
    console.error("[chatStorage] restoreBackup exception:", err);
    return null;
  }
}

// ── 内部：数据库行转 Conversation 类型 ──────────────
function rowToConversation(row: Record<string, unknown>): Conversation {
  return {
    id: row.id as string,
    title: row.title as string,
    modelId: row.model_id as string,
    systemPrompt: (row.system_prompt as string) ?? "",
    messages: (row.messages as Conversation["messages"]) ?? [],
    createdAt: new Date(row.created_at as string).getTime(),
    updatedAt: new Date(row.updated_at as string).getTime(),
  };
}
