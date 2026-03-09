import type { ModelConfig } from "./types";

export const MODELS: ModelConfig[] = [
  {
    id: "deepseek-ai/DeepSeek-V3.2",
    label: "DeepSeek V3.2",
    provider: "deepseek",
    dotColor: "#7c6af7",
    streaming: true,
    contextWindow: "64K",
  },
  {
    id: "gemini-2.0-flash",
    label: "Gemini 2.0 Flash",
    provider: "google",
    dotColor: "#34a853",
    streaming: true,
    contextWindow: "1M",
  },
  {
    id: "gemini-1.5-pro",
    label: "Gemini 1.5 Pro",
    provider: "google",
    dotColor: "#fbbc05",
    streaming: true,
    contextWindow: "2M",
  },
];

export const DEFAULT_MODEL_ID = "deepseek-ai/DeepSeek-V3.2";

/** 根据 modelId 获取配置，找不到时返回默认模型 */
export function getModelConfig(modelId: string): ModelConfig {
  return MODELS.find((m) => m.id === modelId) ?? MODELS[0];
}
