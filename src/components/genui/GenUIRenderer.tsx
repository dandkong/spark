import { useEffect, useMemo, useRef } from "react";
import { setByPath } from "@json-render/core";
import {
  JSONUIProvider,
  Renderer,
  type ComponentRenderer,
  type Spec,
} from "@json-render/react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { genuiCatalog } from "@/lib/genui/catalog";
import { genuiRegistry } from "@/lib/genui/registry";

declare global {
  interface Window {
    __sparkGenuiLogs?: Array<{
      timestamp: string;
      spec: Spec;
      missingRefs: string[];
      unknownTypes: string[];
    }>;
  }
}

const FallbackComponent: ComponentRenderer = ({ element }) => (
  <div className="rounded-md border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
    Unsupported component: <code>{element.type}</code>
  </div>
);

export type GenUIRendererProps = {
  spec: Spec;
  loading?: boolean;
  onSubmitToChat?: (payload: {
    prompt?: string | null;
    state?: Record<string, unknown>;
  }) => void;
};

export function GenUIRenderer({
  spec,
  loading,
  onSubmitToChat,
}: GenUIRendererProps) {
  const latestStateRef = useRef<Record<string, unknown>>(spec.state ?? {});

  useEffect(() => {
    if (spec.state) {
      latestStateRef.current = {
        ...latestStateRef.current,
        ...spec.state,
      };
    }
  }, [spec.state]);

  useEffect(() => {
    if (loading || typeof window === "undefined") return;
    const elements = spec.elements ?? {};
    const allowed = new Set<string>(genuiCatalog.componentNames);
    const missingRefs: string[] = [];
    const unknownTypes: string[] = [];

    for (const [id, el] of Object.entries(elements)) {
      const typed = el as { type?: string; children?: string[] };
      if (typed.type && !allowed.has(typed.type)) {
        unknownTypes.push(`${id}:${typed.type}`);
      }
      for (const cid of typed.children ?? []) {
        if (!elements[cid]) missingRefs.push(`${id}->${cid}`);
      }
    }

    if (missingRefs.length > 0 || unknownTypes.length > 0) {
      console.warn("[GenUI] spec anomaly:", { missingRefs, unknownTypes, spec });
    }

    const logs = (window.__sparkGenuiLogs ??= []);
    const last = logs[logs.length - 1];
    if (last && last.spec === spec) return;
    logs.push({
      timestamp: new Date().toISOString(),
      spec,
      missingRefs,
      unknownTypes,
    });
    if (logs.length > 20) logs.shift();
  }, [loading, spec]);

  const handlers = useMemo(
    () => ({
      submitToChat: async (params: Record<string, unknown>) => {
        if (!onSubmitToChat) return;
        const prompt =
          typeof params.prompt === "string" ? params.prompt : undefined;
        const includeState = params.includeState !== false;
        const currentState = includeState
          ? { ...latestStateRef.current }
          : undefined;
        onSubmitToChat({ prompt, state: currentState });
      },
      openLink: async (params: Record<string, unknown>) => {
        const url = typeof params.url === "string" ? params.url : undefined;
        if (url && /^https?:\/\//i.test(url)) {
          await openUrl(url);
        }
      },
    }),
    [onSubmitToChat],
  );

  return (
    <div className="my-2 w-full min-w-0 [&_[data-slot=tabs]]:w-full [&_[data-slot=tabs-content]]:w-full">
      <JSONUIProvider
        registry={genuiRegistry}
        initialState={spec.state}
        onStateChange={(changes) => {
          const next = { ...latestStateRef.current };
          for (const change of changes) {
            setByPath(next, change.path, change.value);
          }
          latestStateRef.current = next;
        }}
        handlers={handlers}
      >
        <Renderer
          spec={spec}
          registry={genuiRegistry}
          fallback={FallbackComponent}
          loading={loading}
        />
      </JSONUIProvider>
    </div>
  );
}
