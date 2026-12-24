import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type FlowNodeTone = "neutral" | "teal" | "amber" | "primary";

export type FlowNode = {
  id: string;
  label: string;
  subtitle?: string | null;
  tone?: FlowNodeTone | null;
};

export type FlowRow = {
  nodes: FlowNode[];
};

export type FlowEdge = {
  from: string;
  to: string;
  label?: string | null;
  dashed?: boolean | null;
  tone?: FlowNodeTone | null;
};

export type FlowDiagramProps = {
  title?: string | null;
  rows: FlowRow[];
  edges?: FlowEdge[] | null;
};

type RectBox = {
  x: number;
  y: number;
  width: number;
  height: number;
  rowIndex: number;
};

type ComputedLine = {
  key: string;
  d: string;
  dashed: boolean;
  stroke: string;
  markerId: string;
  label?: string | null;
  labelX: number;
  labelY: number;
  isVerticalLabel?: boolean;
};

const NODE_TONE_CLASSES: Record<FlowNodeTone, string> = {
  neutral:
    "border-border bg-card text-card-foreground dark:bg-zinc-900",
  teal:
    "border-teal-500/50 bg-teal-50 text-teal-950 dark:border-teal-400/50 dark:bg-teal-950 dark:text-teal-50",
  amber:
    "border-amber-500/60 bg-amber-50 text-amber-950 dark:border-amber-400/60 dark:bg-amber-950 dark:text-amber-50",
  primary:
    "border-primary/40 bg-secondary text-foreground dark:border-primary/50 dark:bg-zinc-800",
};

const EDGE_STROKE: Record<FlowNodeTone, string> = {
  neutral: "var(--color-muted-foreground, #71717a)",
  teal: "#14b8a6",
  amber: "#f59e0b",
  primary: "var(--color-primary, #18181b)",
};

export function FlowDiagram({ title, rows, edges }: FlowDiagramProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const [svgState, setSvgState] = useState<{
    width: number;
    height: number;
    lines: ComputedLine[];
  }>({ width: 0, height: 0, lines: [] });

  const rowIndexMap = new Map<string, number>();
  rows.forEach((row, rIdx) => {
    row.nodes.forEach((n) => rowIndexMap.set(n.id, rIdx));
  });

  const recompute = () => {
    const container = containerRef.current;
    if (!container) return;
    const cRect = container.getBoundingClientRect();
    const boxes = new Map<string, RectBox>();

    nodeRefs.current.forEach((el, id) => {
      const r = el.getBoundingClientRect();
      boxes.set(id, {
        x: r.left - cRect.left,
        y: r.top - cRect.top,
        width: r.width,
        height: r.height,
        rowIndex: rowIndexMap.get(id) ?? 0,
      });
    });

    const lines: ComputedLine[] = [];
    const safeEdges = edges ?? [];
    let loopChannelCount = 0;

    let maxBoxRight = 0;
    boxes.forEach((b) => {
      if (b.x + b.width > maxBoxRight) maxBoxRight = b.x + b.width;
    });

    safeEdges.forEach((edge, idx) => {
      const fromBox = boxes.get(edge.from);
      const toBox = boxes.get(edge.to);
      if (!fromBox || !toBox) return;

      const tone: FlowNodeTone = edge.tone ?? (edge.dashed ? "amber" : "neutral");
      const stroke = EDGE_STROKE[tone];
      const markerId = `flow-arrow-${tone}`;
      const dashed = Boolean(edge.dashed);

      if (fromBox.rowIndex === toBox.rowIndex) {
        // Same-row horizontal connection (left-to-right or right-to-left)
        const goingRight = fromBox.x < toBox.x;
        const x1 = goingRight ? fromBox.x + fromBox.width : fromBox.x;
        const y1 = fromBox.y + fromBox.height / 2;
        const x2 = goingRight ? toBox.x - 2 : toBox.x + toBox.width + 2;
        const y2 = toBox.y + toBox.height / 2;
        const d = `M ${x1} ${y1} L ${x2} ${y2}`;

        lines.push({
          key: `${edge.from}-${edge.to}-${idx}`,
          d,
          dashed,
          stroke,
          markerId,
          label: edge.label,
          labelX: (x1 + x2) / 2,
          labelY: y1 - 10,
        });
      } else if (fromBox.rowIndex < toBox.rowIndex) {
        // Forward downward edge
        const x1 = fromBox.x + fromBox.width / 2;
        const y1 = fromBox.y + fromBox.height;
        const x2 = toBox.x + toBox.width / 2;
        const y2 = toBox.y - 2;

        let d: string;
        let labelX = (x1 + x2) / 2;
        let labelY = (y1 + y2) / 2;

        if (Math.abs(x1 - x2) < 2) {
          d = `M ${x1} ${y1} L ${x2} ${y2}`;
        } else {
          const midY = y1 + (y2 - y1) * 0.5;
          d = `M ${x1} ${y1} L ${x1} ${midY} L ${x2} ${midY} L ${x2} ${y2}`;
          labelX = x2;
          labelY = midY + (y2 - midY) * 0.5;
        }

        lines.push({
          key: `${edge.from}-${edge.to}-${idx}`,
          d,
          dashed,
          stroke,
          markerId,
          label: edge.label,
          labelX,
          labelY,
        });
      } else {
        // Loopback upward / same-row edge routed on the right gutter
        const channelX = Math.min(
          cRect.width - 14,
          maxBoxRight + 22 + loopChannelCount * 18,
        );
        loopChannelCount++;

        const x1 = fromBox.x + fromBox.width;
        const y1 = fromBox.y + fromBox.height / 2;
        const x2 = toBox.x + toBox.width + 3;
        const y2 = toBox.y + toBox.height / 2;

        const d = `M ${x1} ${y1} L ${channelX} ${y1} L ${channelX} ${y2} L ${x2} ${y2}`;

        lines.push({
          key: `${edge.from}-${edge.to}-${idx}`,
          d,
          dashed: edge.dashed ?? true,
          stroke,
          markerId,
          label: edge.label,
          labelX: channelX,
          labelY: (y1 + y2) / 2,
          isVerticalLabel: true,
        });
      }
    });

    setSvgState({
      width: cRect.width,
      height: cRect.height,
      lines,
    });
  };

  useLayoutEffect(() => {
    recompute();
  }, [rows, edges]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver(() => recompute());
    observer.observe(container);
    return () => observer.disconnect();
  }, [rows, edges]);

  const hasLoopback = (edges ?? []).some((e) => {
    const fromR = rowIndexMap.get(e.from) ?? 0;
    const toR = rowIndexMap.get(e.to) ?? 0;
    return fromR >= toR;
  });

  return (
    <div className="w-full rounded-xl border border-border bg-card/60 p-4 shadow-xs">
      {title && (
        <div className="mb-3 text-xs font-medium tracking-wide text-muted-foreground">
          {title}
        </div>
      )}
      <div
        ref={containerRef}
        className={cn(
          "relative flex flex-col gap-8 py-1",
          hasLoopback && "pr-12",
        )}
      >
        {svgState.width > 0 && svgState.height > 0 && (
          <svg
            className="pointer-events-none absolute inset-0 overflow-visible"
            width={svgState.width}
            height={svgState.height}
          >
            <defs>
              {(Object.keys(EDGE_STROKE) as FlowNodeTone[]).map((tone) => (
                <marker
                  key={tone}
                  id={`flow-arrow-${tone}`}
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill={EDGE_STROKE[tone]} />
                </marker>
              ))}
            </defs>
            {svgState.lines.map((line) => (
              <g key={line.key}>
                <path
                  d={line.d}
                  fill="none"
                  stroke={line.stroke}
                  strokeWidth={1.6}
                  strokeDasharray={line.dashed ? "5 4" : undefined}
                  markerEnd={`url(#${line.markerId})`}
                />
                {line.label && (
                  <g
                    transform={`translate(${line.labelX}, ${line.labelY})`}
                  >
                    {line.isVerticalLabel ? (
                      <text
                        x={0}
                        y={0}
                        fill={line.stroke}
                        fontSize={11}
                        fontWeight={500}
                        textAnchor="middle"
                        dominantBaseline="central"
                        transform="rotate(-90)"
                        className="select-none"
                        style={{
                          paintOrder: "stroke",
                          stroke: "var(--color-card, #ffffff)",
                          strokeWidth: 4,
                          strokeLinejoin: "round",
                        }}
                      >
                        {line.label}
                      </text>
                    ) : (
                      <text
                        x={0}
                        y={0}
                        fill={line.stroke}
                        fontSize={11}
                        fontWeight={500}
                        textAnchor="middle"
                        dominantBaseline="central"
                        className="select-none"
                        style={{
                          paintOrder: "stroke",
                          stroke: "var(--color-card, #ffffff)",
                          strokeWidth: 5,
                          strokeLinejoin: "round",
                        }}
                      >
                        {line.label}
                      </text>
                    )}
                  </g>
                )}
              </g>
            ))}
          </svg>
        )}

        {rows.map((row, rIdx) => (
          <div
            key={rIdx}
            className="relative z-10 flex flex-wrap items-stretch justify-center gap-3"
          >
            {row.nodes.map((node) => {
              const tone = node.tone ?? "neutral";
              return (
                <div
                  key={node.id}
                  ref={(el) => {
                    if (el) {
                      nodeRefs.current.set(node.id, el);
                    } else {
                      nodeRefs.current.delete(node.id);
                    }
                  }}
                  className={cn(
                    "min-w-[120px] flex-1 max-w-[260px] rounded-lg border px-3.5 py-2.5 text-center shadow-2xs transition-colors",
                    NODE_TONE_CLASSES[tone],
                  )}
                >
                  <div className="text-sm font-medium leading-snug">
                    {node.label}
                  </div>
                  {node.subtitle && (
                    <div className="mt-0.5 text-xs opacity-75">
                      {node.subtitle}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
