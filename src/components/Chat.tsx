import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  Message,
  MessageContent,
  MessageResponse,
} from "@/components/ai-elements/message";
import {
  ModelSelector,
  ModelSelectorContent,
  ModelSelectorEmpty,
  ModelSelectorGroup,
  ModelSelectorInput,
  ModelSelectorItem,
  ModelSelectorList,
  ModelSelectorLogo,
  ModelSelectorName,
  ModelSelectorTrigger,
} from "@/components/ai-elements/model-selector";
import {
  Attachment,
  AttachmentHoverCard,
  AttachmentHoverCardContent,
  AttachmentHoverCardTrigger,
  AttachmentInfo,
  AttachmentPreview,
  AttachmentRemove,
  Attachments,
  getAttachmentLabel,
  getMediaCategory,
} from "@/components/ai-elements/attachments";
import type { PromptInputMessage } from "@/components/ai-elements/prompt-input";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import {
  PromptInput,
  PromptInputBody,
  PromptInputFooter,
  PromptInputHeader,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
  usePromptInputAttachments,
} from "@/components/ai-elements/prompt-input";
import {
  Reasoning,
  ReasoningContent,
  ReasoningTrigger,
} from "@/components/ai-elements/reasoning";
import {
  Tool,
  ToolContent,
  ToolHeader,
  ToolInput,
  ToolOutput,
} from "@/components/ai-elements/tool";
import { useChat } from "@ai-sdk/react";
import {
  DirectChatTransport,
  ToolLoopAgent,
  getToolName,
  isToolUIPart,
  type DynamicToolUIPart,
  type FileUIPart,
  type ToolUIPart,
} from "ai";
import {
  ArrowUpIcon,
  CheckIcon,
  BrainIcon,
  CopyIcon,
  EraserIcon,
  PaperclipIcon,
  PencilIcon,
  RefreshCwIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import { SPEC_DATA_PART_TYPE } from "@json-render/core";
import { useJsonRenderMessage, type DataPart } from "@json-render/react";
import { buildGenuiInstructions } from "@/lib/genui/catalog";
import { createJsonRenderTransport } from "@/lib/genui/transport";
import { GenUIRenderer } from "@/components/genui/GenUIRenderer";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { motion } from "framer-motion";
import { useStickToBottomContext } from "use-stick-to-bottom";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type {
  AppChatMessage,
  AssistantConfig,
  MCPServerConfig,
  ModelConfig,
  ModelProviderConfig,
  ReasoningMode,
} from "@/types";
import {
  createProviderLanguageModel,
  createProviderOptions,
  getProviderDisplayName,
  getProviderLogo,
  getSupportedReasoningModes,
} from "@/lib/model-providers";
import { getCachedMCPTools } from "@/lib/mcp";
import { useI18n } from "@/i18n";

function buildAssistantInstructions(systemPrompt: string, enableGenui: boolean) {
  const now = new Date();
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "local";
  const currentDate = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);

  const base = `${systemPrompt.trimEnd()}\n\n---\nRuntime context:\n- Current date: ${currentDate}, ${formatUtcOffset(now)}`;
  if (!enableGenui) {
    return base;
  }

  return `${base}\n\n---\n${buildGenuiInstructions()}`;
}

function formatUtcOffset(date: Date) {
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const absoluteMinutes = Math.abs(offsetMinutes);
  const hours = Math.floor(absoluteMinutes / 60).toString().padStart(2, "0");
  const minutes = (absoluteMinutes % 60).toString().padStart(2, "0");
  return `UTC${sign}${hours}:${minutes}`;
}

type ChatProps = {
  assistant: AssistantConfig;
  providers: ModelProviderConfig[];
  provider?: ModelProviderConfig;
  models: ModelConfig[];
  model: string;
  messages: AppChatMessage[];
  messageFontSize: number;
  genuiEnabled: boolean;
  reasoningMode: ReasoningMode;
  mcpServers: MCPServerConfig[];
  isActive: boolean;
  showInput: boolean;
  onReasoningModeChange: (
    assistantId: string,
    reasoningMode: ReasoningMode,
  ) => void;
  onMessagesChange: (assistantId: string, messages: AppChatMessage[]) => void;
  onModelChange: (assistantId: string, providerId: string, modelId: string) => void;
};

export default memo(function Chat({
  assistant,
  providers,
  provider,
  models,
  model,
  messages: initialMessages,
  messageFontSize,
  genuiEnabled,
  reasoningMode,
  mcpServers,
  isActive,
  showInput,
  onReasoningModeChange,
  onMessagesChange,
  onModelChange,
}: ChatProps) {
  const { t } = useI18n();
  const reasoningModeLabels = useMemo<Record<ReasoningMode, string>>(
    () => ({
      auto: t("chat.reasoning.auto"),
      off: t("chat.reasoning.off"),
      low: t("chat.reasoning.low"),
      medium: t("chat.reasoning.medium"),
      high: t("chat.reasoning.high"),
      xhigh: t("chat.reasoning.xhigh"),
      max: t("chat.reasoning.max"),
    }),
    [t],
  );
  const [modelSelectorOpen, setModelSelectorOpen] = useState(false);
  const [editingMessage, setEditingMessage] = useState<{
    id: string;
    role: AppChatMessage["role"];
    text: string;
  } | null>(null);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const hasConfiguredModel = Boolean(provider && model);
  const effectiveProvider: ModelProviderConfig =
    provider ?? {
      id: "openai",
      name: "OpenAI",
      type: "openai",
      builtin: true,
      apiKey: "",
      baseURL: "",
      models: [],
    };
  const effectiveModel = model || "placeholder";
  const supportedReasoningModes = useMemo(
    () => getSupportedReasoningModes(effectiveProvider),
    [effectiveProvider],
  );
  /** 全局偏好在当前供应商下的生效表达（偏好本身不动，只影响显示/高亮）。 */ // removed: UI 与发送层已被 handleModelChange 固化到同一档，无需再塌缩显示
  const getReasoningModeLabel = (mode: ReasoningMode) =>
    reasoningModeLabels[mode];
  const assistantInstructions = useMemo(
    () => buildAssistantInstructions(assistant.systemPrompt, genuiEnabled),
    [assistant.systemPrompt, genuiEnabled],
  );
  const providerOptions = useMemo(
    () => createProviderOptions(effectiveProvider, reasoningMode),
    [effectiveProvider, reasoningMode],
  );

  const agent = useMemo(
    () =>
      new ToolLoopAgent({
        model: createProviderLanguageModel(effectiveProvider, effectiveModel),
        instructions: assistantInstructions,
        providerOptions,
        prepareCall: async (options) => {
          // 发消息不触发连接：用已预热的缓存，有就注册，没有就跳过
          return {
            ...options,
            tools: getCachedMCPTools(mcpServers),
          };
        },
      }),
    [
      assistantInstructions,
      effectiveModel,
      effectiveProvider,
      mcpServers,
      providerOptions,
    ],
  );

  const transport = useMemo(
    () =>
      createJsonRenderTransport(
        new DirectChatTransport({ agent, sendReasoning: true }),
      ),
    [agent],
  );

  const {
    messages,
    sendMessage,
    status,
    stop,
    setMessages,
    regenerate,
    error,
    clearError,
  } = useChat<AppChatMessage>({
    id: `${assistant.id}:${effectiveProvider.id}:${effectiveModel}:${reasoningMode}`,
    messages: initialMessages,
    transport,
    // 节流 UI 更新：流式数据照常全量接收，但重渲染合并为每 50ms 最多一次，
    // 避免每个 chunk 都触发整棵消息树重渲染导致卡顿
    throttle: 50,
  });
  const [inputSentFeedback, setInputSentFeedback] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const inputFeedbackTimeoutRef = useRef<number | null>(null);
  const scrollToBottomRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!isActive || editingMessage || modelSelectorOpen) return;

    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });

    return () => cancelAnimationFrame(frame);
  }, [editingMessage, isActive, modelSelectorOpen]);

  useEffect(
    () => () => {
      if (inputFeedbackTimeoutRef.current) {
        window.clearTimeout(inputFeedbackTimeoutRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    onMessagesChange(assistant.id, messages);
  }, [assistant.id, messages, onMessagesChange]);

  useEffect(() => {
    if (!error) return;

    toast.error(t("chat.error.requestFailed"), {
      description: getChatErrorMessage(error, t),
    });
    clearError();
  }, [clearError, error, t]);

  const selectedModelData = useMemo(
    () => models.find((m) => m.id === model),
    [model, models],
  );
  const conversationTurns = useMemo(
    () => buildConversationTurns(messages),
    [messages],
  );

  const isWaitingForAssistant =
    status === "submitted" ||
    (status === "streaming" && messages.at(-1)?.role === "user");

  const handleClear = useCallback(() => {
    if (!isActive) return;

    if (status === "submitted" || status === "streaming") {
      stop();
    }
    setMessages([]);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  }, [isActive, setMessages, status, stop]);

  const handleCopyMessage = useCallback(async (message: AppChatMessage) => {
    const text = getMessageText(message);
    if (!text) return;

    try {
      await navigator.clipboard.writeText(text);
      setCopiedMessageId(message.id);
      window.setTimeout(() => {
        setCopiedMessageId((current) =>
          current === message.id ? null : current,
        );
      }, 2000);
    } catch {
      toast.error(t("chat.error.copyFailed"));
    }
  }, [t]);

  const handleDeleteMessage = useCallback(
    (messageId: string) => {
      setMessages((current) =>
        current.filter((message) => message.id !== messageId),
      );
    },
    [setMessages],
  );

  const handleSaveEditedMessage = useCallback(() => {
    if (!editingMessage) return;

    const editedText = editingMessage.text.trim();
    if (!editedText) {
      toast.error(t("chat.error.emptyMessage"));
      return;
    }

    let shouldRegenerate = false;

    setMessages((current) => {
      const messageIndex = current.findIndex(
        (message) => message.id === editingMessage.id,
      );
      if (messageIndex === -1) return current;

      const updatedMessage = updateMessageText(
        current[messageIndex],
        editedText,
      );
      const nextMessages = [
        ...current.slice(0, messageIndex),
        updatedMessage,
      ];

      shouldRegenerate = editingMessage.role === "user";
      return shouldRegenerate ? nextMessages : [...nextMessages, ...current.slice(messageIndex + 1)];
    });
    setEditingMessage(null);

    if (shouldRegenerate) {
      regenerate({ messageId: editingMessage.id });
    }
  }, [editingMessage, regenerate, setMessages, t]);

  const handleRegenerate = useCallback(
    (messageId: string) => {
      const messageIndex = messages.findIndex(
        (message) => message.id === messageId,
      );
      if (messageIndex === -1) return;

      const message = messages[messageIndex];
      const targetUserIndex =
        message.role === "user"
          ? messageIndex
          : findPreviousUserMessageIndex(messages, messageIndex);

      if (targetUserIndex === -1) {
        toast.error(t("chat.error.regenerateFailed"), {
          description: t("chat.error.noUserMessageForRegenerate"),
        });
        return;
      }

      const targetMessage = messages[targetUserIndex];
      setMessages(messages.slice(0, targetUserIndex + 1));
      regenerate({ messageId: targetMessage.id });
    },
    [messages, regenerate, setMessages, t],
  );

  const handleFocusInput = useCallback(() => {
    if (!isActive || editingMessage) return;

    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  }, [editingMessage, isActive]);

  useEffect(() => {
    if (!isActive) return;

    const handler = (e: KeyboardEvent) => {
      if (e.isComposing) return;

      const key = e.key.toLowerCase();
      const hasPrimaryModifier = e.ctrlKey || e.metaKey;
      const hasAnyModifier = hasPrimaryModifier || e.altKey || e.shiftKey;
      const target = e.target instanceof HTMLElement ? e.target : null;
      const isEditingText = isEditableTarget(target);

      if (key === "/" && !hasAnyModifier && !isEditingText) {
        e.preventDefault();
        handleFocusInput();
        return;
      }

      if (key === "escape" && !hasAnyModifier) {
        if (status === "submitted" || status === "streaming") {
          e.preventDefault();
          stop();
        }
        return;
      }

      if (!hasPrimaryModifier || e.altKey || e.shiftKey) return;

      if (key === "l") {
        e.preventDefault();
        handleClear();
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [handleClear, handleFocusInput, isActive, status, stop]);

  const handleSubmit = useCallback(
    (message: PromptInputMessage) => {
      const isGenerating =
        status === "submitted" ||
        status === "streaming";

      if (isGenerating) {
        return Promise.reject();
      }

      const text = message.text.trim();
      const hasFiles = message.files.length > 0;
      if (!text && !hasFiles) return;
      if (!hasConfiguredModel) {
        toast.error(t("chat.error.configureModel"));
        return Promise.reject();
      }
      sendMessage({
        text,
        files: message.files,
      });
      setInputSentFeedback(true);
      if (inputFeedbackTimeoutRef.current) {
        window.clearTimeout(inputFeedbackTimeoutRef.current);
      }
      inputFeedbackTimeoutRef.current = window.setTimeout(() => {
        setInputSentFeedback(false);
        inputFeedbackTimeoutRef.current = null;
      }, 180);
      requestAnimationFrame(() => {
        scrollToBottomRef.current?.();
      });
    },
    [hasConfiguredModel, sendMessage, status, t],
  );

  return (
    <div className="relative flex size-full flex-col overflow-hidden">

      {/* Conversation */}
      {messages.length > 0 && (
      <Conversation className="size-full">
        <ConversationContent className="px-8 pt-4 pb-48">
          {conversationTurns.map((turn) => {
            const assistantMessage = turn.assistant;
            const userIndex = messages.findIndex(
              (message) => message.id === turn.user.id,
            );
            const assistantIndex = assistantMessage
              ? messages.findIndex((message) => message.id === assistantMessage.id)
              : -1;
            const assistantIsGenerating = Boolean(
              assistantMessage &&
                assistantMessage.id === messages.at(-1)?.id &&
                status === "streaming",
            );
            const editingUserMessage =
              editingMessage?.id === turn.user.id ? editingMessage : null;

            return (
              <div key={turn.user.id} className="grid gap-2">
                <Message
                  from="user"
                  onBlur={(event) => {
                    if (!editingUserMessage) return;
                    const nextFocusedElement = event.relatedTarget;
                    if (
                      nextFocusedElement instanceof Node &&
                      event.currentTarget.contains(nextFocusedElement)
                    ) {
                      return;
                    }
                    setEditingMessage(null);
                  }}
                >
                  <MessageBody
                    isStreaming={false}
                    message={turn.user}
                    messageFontSize={messageFontSize}
                    editingText={editingUserMessage?.text ?? null}
                    onEditingTextChange={(text) =>
                      setEditingMessage((current) =>
                        current ? { ...current, text } : current,
                      )
                    }
                    onSaveEdit={handleSaveEditedMessage}
                  />
                  {editingUserMessage ? (
                    <InlineEditToolbar
                      align="end"
                      onCancel={() => setEditingMessage(null)}
                      onSave={handleSaveEditedMessage}
                    />
                  ) : (
                    <MessageToolbar
                      align="end"
                      canRegenerate={canRegenerateFromMessage(messages, userIndex)}
                      disabled={status === "submitted" || status === "streaming"}
                      canEdit
                      copied={copiedMessageId === turn.user.id}
                      onCopy={() => handleCopyMessage(turn.user)}
                      onDelete={() => handleDeleteMessage(turn.user.id)}
                      onEdit={() =>
                        setEditingMessage({
                          id: turn.user.id,
                          role: turn.user.role,
                          text: getMessageText(turn.user),
                        })
                      }
                      onRegenerate={() => handleRegenerate(turn.user.id)}
                    />
                  )}
                </Message>

                {assistantMessage && (
                  <Message from="assistant">
                    <MessageBody
                      isStreaming={assistantIsGenerating}
                      message={assistantMessage}
                      messageFontSize={messageFontSize}
                      onSubmitToChat={({ prompt, state }) => {
                        const parts: string[] = [];
                        if (prompt) parts.push(prompt);
                        if (state && Object.keys(state).length > 0) {
                          parts.push(
                            `\`\`\`json\n${JSON.stringify(state, null, 2)}\n\`\`\``,
                          );
                        }
                        if (parts.length > 0) {
                          void sendMessage({ text: parts.join("\n\n") });
                        }
                      }}
                    />
                    {!assistantIsGenerating && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.3, delay: 0.35, ease: "easeOut" }}
                      >
                        <MessageToolbar
                          align="start"
                          canRegenerate={canRegenerateFromMessage(
                            messages,
                            assistantIndex,
                          )}
                          disabled={
                            status === "submitted" || status === "streaming"
                          }
                          canEdit={false}
                          copied={copiedMessageId === assistantMessage.id}
                          onCopy={() => handleCopyMessage(assistantMessage)}
                          onDelete={() => handleDeleteMessage(assistantMessage.id)}
                          onEdit={() => undefined}
                          onRegenerate={() =>
                            handleRegenerate(assistantMessage.id)
                          }
                        />
                      </motion.div>
                    )}
                  </Message>
                )}
              </div>
            );
          })}
          {isWaitingForAssistant && <AssistantLoadingMessage />}
        </ConversationContent>
        <ConversationScrollController scrollToBottomRef={scrollToBottomRef} />
        <ConversationScrollButton className="bottom-48 z-30 shadow-md" />
      </Conversation>
      )}

      {/* Welcome + Input area */}
      {messages.length === 0 && (
        <div className="flex flex-1 items-center justify-center px-8 pb-40 text-xl text-foreground">
          <TypewriterText
            key={`${assistant.id}:${isActive ? "active" : "inactive"}`}
            text="⚡ Let's spark something new !"
          />
        </div>
      )}

      {/* Input area */}
      {showInput && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-background via-background/85 to-transparent px-8 pt-8">
          <motion.div
            className="pointer-events-auto w-full pb-4"
            animate={inputSentFeedback ? { scale: 0.995 } : { scale: 1 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
          >
            <PromptInput
              className="rounded-lg bg-background shadow-sm"
              onSubmit={handleSubmit}
              globalDrop
              multiple
            >
              <PromptInputHeader>
                <PromptInputAttachmentsDisplay />
              </PromptInputHeader>
              <PromptInputBody>
                <PromptInputTextarea
                  ref={inputRef}
                  className="h-28 max-h-48 field-sizing-fixed resize-none overflow-y-auto text-sm"
                  placeholder={t("chat.input.placeholder")}
                />
              </PromptInputBody>
              <PromptInputFooter>
                <PromptInputTools>
                  {providers.some((p) => p.models.length > 0) ? (
                    <ModelSelector
                      open={modelSelectorOpen}
                      onOpenChange={setModelSelectorOpen}
                    >
                      <ModelSelectorTrigger
                        render={
                          <Button type="button" variant="outline" size="sm" />
                        }
                      >
                        {provider && (
                          <ModelSelectorLogo
                            provider={getProviderLogo(provider)}
                            className="size-4"
                          />
                        )}
                        <ModelSelectorName>
                          {selectedModelData?.name ?? t("common.selectModel")}
                        </ModelSelectorName>
                      </ModelSelectorTrigger>
                      <ModelSelectorContent>
                        <ModelSelectorInput placeholder={t("common.searchModels")} />
                        <ModelSelectorList>
                          <ModelSelectorEmpty>
                            {t("common.modelNotFound")}
                          </ModelSelectorEmpty>
                          {providers.map((modelProvider) => (
                            <ModelSelectorGroup
                              key={modelProvider.id}
                              heading={getProviderDisplayName(modelProvider)}
                            >
                              {modelProvider.models.map((m) => (
                                <ModelSelectorItem
                                  key={`${modelProvider.id}:${m.id}`}
                                  value={`${modelProvider.id}:${m.id}`}
                                  onSelect={() => {
                                    onModelChange(
                                      assistant.id,
                                      modelProvider.id,
                                      m.id,
                                    );
                                    setModelSelectorOpen(false);
                                  }}
                                >
                                  <ModelSelectorLogo
                                    provider={getProviderLogo(modelProvider)}
                                  />
                                  <ModelSelectorName>{m.name}</ModelSelectorName>
                                  {provider?.id === modelProvider.id &&
                                  model === m.id ? (
                                    <CheckIcon className="ml-auto size-4" />
                                  ) : (
                                    <div className="ml-auto size-4" />
                                  )}
                                </ModelSelectorItem>
                              ))}
                            </ModelSelectorGroup>
                          ))}
                        </ModelSelectorList>
                      </ModelSelectorContent>
                    </ModelSelector>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        toast.error(t("chat.error.configureModel"));
                      }}
                    >
                      {t("chat.input.noModels")}
                    </Button>
                  )}
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={<Button type="button" variant="outline" size="sm" />}
                    >
                      <BrainIcon className="size-4" />
                      <span>{getReasoningModeLabel(reasoningMode)}</span>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-32">
                      {supportedReasoningModes.map((mode) => (
                        <DropdownMenuItem
                          key={mode}
                          onClick={() =>
                            onReasoningModeChange(assistant.id, mode)
                          }
                        >
                          <CheckIcon
                            className={cn(
                              "size-4",
                              reasoningMode === mode
                                ? "opacity-100"
                                : "opacity-0",
                            )}
                          />
                          {getReasoningModeLabel(mode)}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <PromptInputAttachmentButton />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleClear}
                  >
                    <EraserIcon className="size-4" />
                  </Button>
                </PromptInputTools>
                <PromptInputSubmit
                  className="rounded-full"
                  status={status}
                  onStop={stop}
                >
                  {status === "ready" ? (
                    <ArrowUpIcon className="size-4" />
                  ) : undefined}
                </PromptInputSubmit>
              </PromptInputFooter>
            </PromptInput>
          </motion.div>
        </div>
      )}
    </div>
  );
});

function MessageAttachments({ message }: { message: AppChatMessage }) {
  const files = message.parts.filter(
    (part): part is FileUIPart => part.type === "file",
  );

  if (files.length === 0) return null;

  return (
    <Attachments
      variant="inline"
      className={message.role === "user" ? "justify-end" : undefined}
    >
      {files.map((file, index) => {
        const attachment = { ...file, id: `${message.id}:file:${index}` };
        const mediaCategory = getMediaCategory(attachment);
        const label = getAttachmentLabel(attachment);

        return (
          <AttachmentHoverCard key={attachment.id}>
            <AttachmentHoverCardTrigger render={<Attachment data={attachment} />}>
              <AttachmentPreview />
              <AttachmentInfo />
            </AttachmentHoverCardTrigger>
            <AttachmentHoverCardContent>
              <div className="space-y-3">
                {mediaCategory === "image" && attachment.url && (
                  <div className="flex max-h-96 w-80 items-center justify-center overflow-hidden rounded-md border">
                    <img
                      alt={label}
                      className="max-h-full max-w-full object-contain"
                      height={384}
                      src={attachment.url}
                      width={320}
                    />
                  </div>
                )}
                <div className="space-y-1 px-0.5">
                  <h4 className="font-semibold text-sm leading-none">
                    {label}
                  </h4>
                  {attachment.mediaType && (
                    <p className="font-mono text-muted-foreground text-xs">
                      {attachment.mediaType}
                    </p>
                  )}
                </div>
              </div>
            </AttachmentHoverCardContent>
          </AttachmentHoverCard>
        );
      })}
    </Attachments>
  );
}

function PromptInputAttachmentButton() {
  const attachments = usePromptInputAttachments();

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={attachments.openFileDialog}

    >
      <PaperclipIcon className="size-4" />
    </Button>
  );
}

function PromptInputAttachmentsDisplay() {
  const attachments = usePromptInputAttachments();

  if (attachments.files.length === 0) return null;

  return (
    <Attachments variant="inline">
      {attachments.files.map((attachment) => {
        const mediaCategory = getMediaCategory(attachment);
        const label = getAttachmentLabel(attachment);

        return (
          <AttachmentHoverCard key={attachment.id}>
            <AttachmentHoverCardTrigger
              render={
                <Attachment
                  data={attachment}
                  onRemove={() => attachments.remove(attachment.id)}
                />
              }
            >
              <AttachmentPreview />
              <AttachmentInfo />
              <AttachmentRemove />
            </AttachmentHoverCardTrigger>
            <AttachmentHoverCardContent>
              <div className="space-y-3">
                {mediaCategory === "image" && attachment.url && (
                  <div className="flex max-h-96 w-80 items-center justify-center overflow-hidden rounded-md border">
                    <img
                      alt={label}
                      className="max-h-full max-w-full object-contain"
                      height={384}
                      src={attachment.url}
                      width={320}
                    />
                  </div>
                )}
                <div className="space-y-1 px-0.5">
                  <h4 className="font-semibold text-sm leading-none">
                    {label}
                  </h4>
                  {attachment.mediaType && (
                    <p className="font-mono text-muted-foreground text-xs">
                      {attachment.mediaType}
                    </p>
                  )}
                </div>
              </div>
            </AttachmentHoverCardContent>
          </AttachmentHoverCard>
        );
      })}
    </Attachments>
  );
}

function MessageBody({
  editingText,
  isStreaming,
  message,
  messageFontSize,
  onEditingTextChange,
  onSaveEdit,
  onSubmitToChat,
}: {
  editingText?: string | null;
  isStreaming: boolean;
  message: AppChatMessage;
  messageFontSize: number;
  onEditingTextChange?: (text: string) => void;
  onSaveEdit?: () => void;
  onSubmitToChat?: (payload: {
    prompt?: string | null;
    state?: Record<string, unknown>;
  }) => void;
}) {
  const { spec, hasSpec } = useJsonRenderMessage(
    message.parts as unknown as DataPart[],
  );
  const firstSpecPartIndex =
    message.role === "assistant" && hasSpec
      ? message.parts.findIndex((part) => part.type === SPEC_DATA_PART_TYPE)
      : -1;
  const isEmptyAssistantMessage =
    message.role === "assistant" && message.parts.length === 0;

  if (editingText !== undefined && editingText !== null) {
    return (
      <InlineMessageEditor
        message={message}
        messageFontSize={messageFontSize}
        value={editingText}
        onChange={onEditingTextChange}
        onSave={onSaveEdit}
      />
    );
  }

  return (
    <MessageContent
      className={cn(
        "text-[length:var(--chat-message-font-size)]",
        message.role === "assistant" && "w-full",
      )}
      style={
        {
          "--chat-message-font-size": `${messageFontSize}px`,
        } as CSSProperties
      }
    >
      <MessageAttachments message={message} />
      {isEmptyAssistantMessage && <LoadingDots />}
      {message.parts.map((part, index) => {
        if (part.type === "reasoning") {
          const isReasoningStreaming = isStreaming && part.state !== "done";

          return (
            <Reasoning
              key={index}
              isStreaming={isReasoningStreaming}
              defaultOpen={false}
            >
              <ReasoningTrigger />
              <ReasoningContent>{part.text}</ReasoningContent>
            </Reasoning>
          );
        }
        if (part.type === "text") {
          if (message.role === "user") {
            return (
              <div key={index} className="whitespace-pre-wrap break-words">
                {part.text}
              </div>
            );
          }
          return <MessageResponse key={index}>{part.text}</MessageResponse>;
        }
        if (isToolUIPart(part)) {
          return <ToolCallView key={index} part={part} />;
        }
        if (
          part.type === SPEC_DATA_PART_TYPE &&
          index === firstSpecPartIndex &&
          hasSpec &&
          spec
        ) {
          return (
            <GenUIRenderer
              key="genui-spec"
              spec={spec}
              loading={isStreaming}
              onSubmitToChat={onSubmitToChat}
            />
          );
        }
        return null;
      })}
      {message.role === "assistant" &&
        hasSpec &&
        spec &&
        firstSpecPartIndex === -1 && (
          <GenUIRenderer
            key="genui-spec-fallback"
            spec={spec}
            loading={isStreaming}
            onSubmitToChat={onSubmitToChat}
          />
        )}
    </MessageContent>
  );
}

function InlineMessageEditor({
  message,
  messageFontSize,
  value,
  onChange,
  onSave,
}: {
  message: AppChatMessage;
  messageFontSize: number;
  value: string;
  onChange?: (value: string) => void;
  onSave?: () => void;
}) {
  return (
    <MessageContent
      className="w-fit max-w-full text-[length:var(--chat-message-font-size)]"
      style={
        {
          "--chat-message-font-size": `${messageFontSize}px`,
        } as CSSProperties
      }
    >
      <MessageAttachments message={message} />
      <Textarea
        autoFocus
        className="min-h-0 resize-none overflow-hidden border-0 bg-transparent p-0 font-[inherit] text-[length:var(--chat-message-font-size)] shadow-none focus-visible:ring-0 md:text-[length:var(--chat-message-font-size)]"
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        onFocus={(event) => {
          const textarea = event.currentTarget;
          const cursorPosition = textarea.value.length;
          textarea.setSelectionRange(cursorPosition, cursorPosition);
        }}
        onKeyDown={(event) => {
          if (
            event.key !== "Enter" ||
            event.shiftKey ||
            event.nativeEvent.isComposing
          ) {
            return;
          }

          event.preventDefault();
          onSave?.();
        }}
      />
    </MessageContent>
  );
}

function ToolCallView({ part }: { part: ToolUIPart | DynamicToolUIPart }) {
  return (
    <Tool>
      {part.type === "dynamic-tool" ? (
        <ToolHeader
          type="dynamic-tool"
          state={part.state}
          toolName={part.toolName}
          title={part.title}
        />
      ) : (
        <ToolHeader type={part.type} state={part.state} title={getToolName(part)} />
      )}
      <ToolContent>
        {part.input !== undefined && <ToolInput input={part.input} />}
        <ToolOutput
          output={"output" in part ? part.output : undefined}
          errorText={"errorText" in part ? part.errorText : undefined}
        />
      </ToolContent>
    </Tool>
  );
}

function InlineEditToolbar({
  align,
  onCancel,
  onSave,
}: {
  align: "start" | "end";
  onCancel: () => void;
  onSave: () => void;
}) {
  return (
    <div
      className={
        align === "end"
          ? "flex justify-end gap-1 text-muted-foreground"
          : "flex justify-start gap-1 text-muted-foreground"
      }
    >
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={onCancel}
      >
        <XIcon className="size-3.5" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={onSave}
      >
        <CheckIcon className="size-3.5" />
      </Button>
    </div>
  );
}

function MessageToolbar({
  align,
  canEdit,
  canRegenerate,
  copied,
  disabled,
  onCopy,
  onEdit,
  onDelete,
  onRegenerate,
}: {
  align: "start" | "end";
  canEdit: boolean;
  canRegenerate: boolean;
  copied: boolean;
  disabled: boolean;
  onCopy: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onRegenerate: () => void;
}) {
  return (
    <div
      className={
        align === "end"
          ? "flex justify-end gap-1 text-muted-foreground"
          : "flex justify-start gap-1 text-muted-foreground"
      }
    >
      <Button variant="ghost" size="icon-sm" onClick={onCopy}>
        {copied ? (
          <CheckIcon className="size-3.5" />
        ) : (
          <CopyIcon className="size-3.5" />
        )}
      </Button>
      {canEdit && (
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onEdit}
          disabled={disabled}
        >
          <PencilIcon className="size-3.5" />
        </Button>
      )}
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={onDelete}
        disabled={disabled}
      >
        <Trash2Icon className="size-3.5" />
      </Button>
      {canRegenerate && (
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onRegenerate}
          disabled={disabled}
        >
          <RefreshCwIcon className="size-3.5" />
        </Button>
      )}
    </div>
  );
}

type ConversationTurn = {
  user: AppChatMessage;
  assistant?: AppChatMessage;
};

function buildConversationTurns(messages: AppChatMessage[]): ConversationTurn[] {
  const turns: ConversationTurn[] = [];
  let currentTurn: ConversationTurn | undefined;

  for (const message of messages) {
    if (message.role === "user") {
      currentTurn = { user: message };
      turns.push(currentTurn);
    } else if (message.role === "assistant" && currentTurn) {
      currentTurn.assistant = message;
    }
  }

  return turns;
}

function canRegenerateFromMessage(
  messages: AppChatMessage[],
  messageIndex: number,
) {
  const message = messages[messageIndex];
  if (!message) return false;
  if (message.role === "user") return true;
  return findPreviousUserMessageIndex(messages, messageIndex) !== -1;
}

function findPreviousUserMessageIndex(
  messages: AppChatMessage[],
  beforeIndex: number,
) {
  for (let index = beforeIndex - 1; index >= 0; index--) {
    if (messages[index].role === "user") return index;
  }

  return -1;
}

function getMessageText(message: AppChatMessage) {
  return message.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("\n\n");
}

function isEditableTarget(target: HTMLElement | null) {
  if (!target) return false;

  return Boolean(
    target.closest("input, textarea, select, [contenteditable='true']"),
  );
}

function updateMessageText(message: AppChatMessage, text: string): AppChatMessage {
  let updatedFirstTextPart = false;

  const parts = message.parts.map((part) => {
    if (part.type !== "text") return part;
    if (updatedFirstTextPart) return { ...part, text: "" };

    updatedFirstTextPart = true;
    return { ...part, text };
  });

  return { ...message, parts } as AppChatMessage;
}

function getChatErrorMessage(
  error: unknown,
  t: ReturnType<typeof useI18n>["t"],
) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return t("chat.error.checkModelConfig");
}

function ConversationScrollController({
  scrollToBottomRef,
}: {
  scrollToBottomRef: RefObject<(() => void) | null>;
}) {
  const { scrollToBottom } = useStickToBottomContext();

  useEffect(() => {
    scrollToBottomRef.current = () => scrollToBottom();

    return () => {
      scrollToBottomRef.current = null;
    };
  }, [scrollToBottom, scrollToBottomRef]);

  return null;
}

function AssistantLoadingMessage() {
  return (
    <Message from="assistant">
      <MessageContent className="py-2">
        <LoadingDots />
      </MessageContent>
    </Message>
  );
}

function LoadingDots() {
  return (
    <div className="flex items-center gap-1.5 py-1 text-muted-foreground">
      {[0, 1, 2].map((index) => (
        <motion.span
          key={index}
          className="size-2 rounded-full bg-current"
          animate={{ y: [0, -4, 0], opacity: [0.5, 1, 0.5] }}
          transition={{
            duration: 0.8,
            repeat: Infinity,
            delay: index * 0.12,
            ease: "easeInOut",
          }}
        />
      ))}
    </div>
  );
}

function TypewriterText({ text }: { text: string }) {
  return (
    <span className="inline-flex overflow-hidden text-xl text-foreground">
      {text.split("").map((char, i) => (
        <motion.span
          key={i}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.3,
            delay: i * 0.03,
            ease: "easeOut",
          }}
          className="inline-block whitespace-pre"
        >
          {char}
        </motion.span>
      ))}
    </span>
  );
}
