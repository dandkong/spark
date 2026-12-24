import { pipeJsonRender, type StreamChunk } from "@json-render/core";
import type { ChatTransport, UIMessage, UIMessageChunk } from "ai";

function tapSpecDiagnostics(
  stream: ReadableStream<UIMessageChunk>,
): ReadableStream<UIMessageChunk> {
  const [diagBranch, mainBranch] = stream.tee();

  void (async () => {
    const reader = diagBranch.getReader();
    let inFence = false;
    let lineBuf = "";
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = value as unknown as { type?: string; delta?: string };
        if (chunk.type !== "text-delta" || typeof chunk.delta !== "string") {
          continue;
        }
        lineBuf += chunk.delta;
        const lines = lineBuf.split("\n");
        lineBuf = lines.pop() ?? "";
        for (const raw of lines) {
          const line = raw.trim();
          if (!inFence && line.startsWith("```spec")) {
            inFence = true;
            continue;
          }
          if (inFence && line.startsWith("```")) {
            inFence = false;
            continue;
          }
          if (inFence && line.length > 0) {
            try {
              JSON.parse(line);
            } catch {
              console.warn("[GenUI] invalid spec JSONL line:", line);
            }
          }
        }
      }
      if (inFence) {
        console.warn("[GenUI] stream ended with unclosed ```spec fence");
      }
    } catch {
      // Diagnostic tap must never disrupt the main stream
    } finally {
      reader.releaseLock();
    }
  })();

  return mainBranch;
}

/**
 * Wraps a client-side ChatTransport (e.g. DirectChatTransport) and pipes its
 * UIMessageChunk stream through `pipeJsonRender` so ```spec fences are
 * extracted into structured `data-spec` parts in real time.
 */
export function createJsonRenderTransport<
  OUT_MESSAGE extends UIMessage,
  BASE_MESSAGE extends UIMessage = UIMessage,
>(
  baseTransport: ChatTransport<BASE_MESSAGE>,
): ChatTransport<OUT_MESSAGE> {
  return {
    async sendMessages(options) {
      const stream = await baseTransport.sendMessages(
        options as unknown as Parameters<typeof baseTransport.sendMessages>[0],
      );
      return pipeJsonRender(
        tapSpecDiagnostics(stream) as unknown as ReadableStream<StreamChunk>,
      ) as unknown as ReadableStream<UIMessageChunk>;
    },
    async reconnectToStream(options) {
      const stream = await baseTransport.reconnectToStream(
        options as unknown as Parameters<
          typeof baseTransport.reconnectToStream
        >[0],
      );
      if (!stream) return null;
      return pipeJsonRender(
        tapSpecDiagnostics(stream) as unknown as ReadableStream<StreamChunk>,
      ) as unknown as ReadableStream<UIMessageChunk>;
    },
  };
}
