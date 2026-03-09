// =============================================
// 全局类型定义
// =============================================

export type Provider = "google" | "deepseek";

export interface ModelConfig {
  id: string;
  label: string;
  provider: Provider;
  /** 显示用的点颜色 */
  dotColor: string;
  /** 是否支持流式输出（目前两者都支持） */
  streaming: boolean;
  /** 最大 context tokens（仅供展示） */
  contextWindow: string;
}

export type MessageRole = "user" | "assistant" | "system";

export interface ChatMessage {
  role: MessageRole;
  content: string;
  /** 仅 assistant 消息有 */
  modelId?: string;
  /** 消耗的 token 数（如果 API 返回） */
  tokenCount?: number;
  /** 消息唯一 ID */
  id: string;
  /** 时间戳 */
  timestamp: number;
}

export interface Conversation {
  id: string;
  title: string;
  modelId: string;
  messages: ChatMessage[];
  systemPrompt: string;
  createdAt: number;
  updatedAt: number;
}

/** 用户在 UI 中配置的 API 密钥（session 级别，不持久化） */
export interface UserApiKeys {
  gemini?: string;
  deepseek?: string;
}

/** 发送给 /api/chat 的请求体 */
export interface ChatRequest {
  modelId: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  systemPrompt?: string;
  /** 用户临时传入的密钥（可选，覆盖服务端 .env） */
  userApiKey?: string;
}

/** SSE 流中每个数据块的结构 */
export interface StreamChunk {
  type: "delta" | "done" | "error";
  content?: string;
  error?: string;
  /** done 时携带 token 统计（如果有） */
  tokenCount?: number;
}
