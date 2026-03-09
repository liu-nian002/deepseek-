import { NextRequest } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import OpenAI from "openai";
import { getModelConfig } from "@/lib/models";
import type { ChatRequest, StreamChunk } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// =============================================
// POST /api/chat
// 统一流式代理：根据 modelId 分发到 Gemini 或 DeepSeek
// 密钥优先级：userApiKey（UI传入）> 服务端 .env
// =============================================

export async function POST(req: NextRequest) {
  let body: ChatRequest;

  try {
    body = await req.json();
  } catch {
    return errorResponse("请求体解析失败", 400);
  }

  const { modelId, messages, systemPrompt, userApiKey } = body;

  if (!modelId || !messages?.length) {
    return errorResponse("缺少必要参数: modelId, messages", 400);
  }

  const model = getModelConfig(modelId);

  if (model.provider === "google") {
    return handleGemini({ modelId, messages, systemPrompt, userApiKey });
  }

  if (model.provider === "deepseek") {
    return handleDeepSeek({ modelId, messages, systemPrompt, userApiKey });
  }

  return errorResponse(`不支持的 provider: ${model.provider}`, 400);
}

// ─────────────────────────────────────────────
// Gemini 流式处理
// ─────────────────────────────────────────────
async function handleGemini({
  modelId,
  messages,
  systemPrompt,
  userApiKey,
}: ChatRequest) {
  const apiKey = userApiKey || process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return errorResponse("Gemini API Key 未配置", 401);
  }

  const genAI = new GoogleGenerativeAI(apiKey);

  // Gemini 支持直接在 generationConfig 中传 systemInstruction
  const geminiModel = genAI.getGenerativeModel({
    model: modelId,
    ...(systemPrompt ? { systemInstruction: systemPrompt } : {}),
  });

  // 转换消息格式：Gemini 用 "model" 代替 "assistant"
  const geminiHistory = messages.slice(0, -1).map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  const lastMessage = messages[messages.length - 1];

  const chat = geminiModel.startChat({ history: geminiHistory });

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      try {
        const result = await chat.sendMessageStream(lastMessage.content);

        for await (const chunk of result.stream) {
          const text = chunk.text();
          if (text) {
            const data = encodeChunk({ type: "delta", content: text });
            controller.enqueue(encoder.encode(data));
          }
        }

        // 尝试获取 token 统计
        const response = await result.response;
        const tokenCount = response.usageMetadata?.totalTokenCount;

        controller.enqueue(
          encoder.encode(encodeChunk({ type: "done", tokenCount }))
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : "Gemini 请求失败";
        controller.enqueue(
          encoder.encode(encodeChunk({ type: "error", error: message }))
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}

// ─────────────────────────────────────────────
// DeepSeek 流式处理（通过硅基流动 OpenAI 兼容接口）
// ─────────────────────────────────────────────
async function handleDeepSeek({
  modelId,
  messages,
  systemPrompt,
  userApiKey,
}: ChatRequest) {
  const apiKey = userApiKey || process.env.DEEPSEEK_API_KEY;

  if (!apiKey) {
    return errorResponse("DeepSeek API Key 未配置", 401);
  }

  const client = new OpenAI({
    apiKey,
    baseURL: process.env.SILICONFLOW_BASE_URL || "https://api.siliconflow.cn/v1",
  });

  // 构建消息列表，可选注入 system prompt
  const openaiMessages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    ...(systemPrompt
      ? [{ role: "system" as const, content: systemPrompt }]
      : []),
    ...messages.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
  ];

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      try {
        const completionStream = await client.chat.completions.create({
          model: modelId,
          messages: openaiMessages,
          stream: true,
        });

        let totalTokens: number | undefined;

        for await (const chunk of completionStream) {
          const delta = chunk.choices[0]?.delta?.content;
          if (delta) {
            controller.enqueue(
              encoder.encode(encodeChunk({ type: "delta", content: delta }))
            );
          }

          // 最后一个 chunk 可能携带 usage
          if (chunk.usage?.total_tokens) {
            totalTokens = chunk.usage.total_tokens;
          }
        }

        controller.enqueue(
          encoder.encode(encodeChunk({ type: "done", tokenCount: totalTokens }))
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : "DeepSeek 请求失败";
        controller.enqueue(
          encoder.encode(encodeChunk({ type: "error", error: message }))
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}

// ─────────────────────────────────────────────
// 辅助函数
// ─────────────────────────────────────────────

/** 将 chunk 编码为 SSE data 行 */
function encodeChunk(chunk: StreamChunk): string {
  return `data: ${JSON.stringify(chunk)}\n\n`;
}

function errorResponse(message: string, status: number) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
