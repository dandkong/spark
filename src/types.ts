import type { InferUITools, UIMessage } from "ai";
import type { SpecDataPart, SPEC_DATA_PART } from "@json-render/core";
import type { LanguagePreference } from "@/i18n";

export type AppChatDataParts = {
  [SPEC_DATA_PART]: SpecDataPart;
};

export type AppChatMessage = UIMessage<
  unknown,
  AppChatDataParts,
  InferUITools<{}>
>;

export type ReasoningMode =
  | "auto"
  | "off"
  | "low"
  | "medium"
  | "high"
  | "xhigh"
  | "max";

export type UserPreferences = {
  activeAssistantId: string;
  chatMessageFontSize: number;
  language: LanguagePreference;
  generativeUI: boolean;
};

export type AssistantConfig = {
  id: string;
  name: string;
  systemPrompt: string;
  emoji?: string;
  providerId?: string;
  modelId?: string;
  reasoningMode?: ReasoningMode;
};

export type MCPTransportType = "http" | "sse";

export type MCPServerConfig = {
  id: string;
  name: string;
  enabled: boolean;
  transportType: MCPTransportType;
  url: string;
  headers: Record<string, string>;
  /** 工具黑名单：禁用列表，空/缺省 = 全部启用 */
  disabledTools?: string[];
};

export type ModelConfig = {
  id: string;
  name: string;
  attachment?: boolean;
  reasoning?: boolean;
  tool_call?: boolean;
  modalities?: {
    input?: string[];
    output?: string[];
  };
};

export type ModelProviderType =
  | "deepseek"
  | "openai"
  | "google"
  | "moonshotai"
  | "alibaba"
  | "anthropic"
  | "xai"
  | "openrouter"
  | "zhipuai"
  | "minimax"
  | "openai-compatible"
  | "openai-responses";

export type ModelProviderConfig = {
  id: string;
  name: string;
  type: ModelProviderType;
  builtin?: boolean;
  apiKey: string;
  baseURL?: string;
  models: ModelConfig[];
};
