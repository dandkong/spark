import { defineRegistry } from "@json-render/react";
import { shadcnComponents } from "@json-render/shadcn";
import type { BundledLanguage } from "shiki";
import {
  CodeBlock as AICodeBlock,
  CodeBlockActions,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@/components/ai-elements/code-block";
import { FlowDiagram } from "@/components/genui/FlowDiagram";
import { Metric } from "@/components/genui/Metric";
import { Steps } from "@/components/genui/Steps";
import { genuiCatalog } from "./catalog";

export const { registry: genuiRegistry } = defineRegistry(genuiCatalog, {
  components: {
    Card: (ctx) =>
      shadcnComponents.Card({
        ...ctx,
        props: {
          ...ctx.props,
          maxWidth: "full",
          centered: false,
          className: ["w-full", ctx.props.className].filter(Boolean).join(" "),
        },
      }),
    Stack: (ctx) => {
      const isHorizontal = ctx.props.direction === "horizontal";
      return shadcnComponents.Stack({
        ...ctx,
        props: {
          ...ctx.props,
          align: ctx.props.align ?? (isHorizontal ? "center" : "stretch"),
          className: isHorizontal
            ? ctx.props.className
            : ["w-full", ctx.props.className].filter(Boolean).join(" "),
        },
      });
    },
    Grid: (ctx) =>
      shadcnComponents.Grid({
        ...ctx,
        props: {
          ...ctx.props,
          className: ["w-full", ctx.props.className].filter(Boolean).join(" "),
        },
      }),
    Separator: shadcnComponents.Separator,
    Tabs: (ctx) => (
      <div className="w-full min-w-0">
        {shadcnComponents.Tabs(ctx)}
      </div>
    ),
    Table: (ctx) => (
      <div className="w-full min-w-0 [&>div]:w-full">
        {shadcnComponents.Table(ctx)}
      </div>
    ),
    Heading: shadcnComponents.Heading,
    Text: shadcnComponents.Text,
    Badge: (ctx) => (
      <div className="inline-flex w-fit self-start">
        {shadcnComponents.Badge(ctx)}
      </div>
    ),
    Alert: (ctx) => (
      <div className="w-full min-w-0">
        {shadcnComponents.Alert(ctx)}
      </div>
    ),
    Button: (ctx) => (
      <div className="inline-flex w-fit self-start">
        {shadcnComponents.Button(ctx)}
      </div>
    ),
    Link: (ctx) => (
      <div className="inline-flex w-fit self-start">
        {shadcnComponents.Link(ctx)}
      </div>
    ),

    FlowDiagram: ({ props }) => (
      <FlowDiagram title={props.title} rows={props.rows} edges={props.edges} />
    ),
    Steps: ({ props }) => <Steps steps={props.steps} />,
    Metric: ({ props }) => (
      <Metric
        label={props.label}
        value={props.value}
        detail={props.detail}
        trend={props.trend}
      />
    ),
    CodeBlock: ({ props }) => (
      <AICodeBlock
        code={props.code}
        language={(props.language || "text") as BundledLanguage}
        showLineNumbers={props.showLineNumbers ?? false}
      >
        <CodeBlockHeader>
          <CodeBlockTitle>{props.title ?? props.language}</CodeBlockTitle>
          <CodeBlockActions>
            <CodeBlockCopyButton />
          </CodeBlockActions>
        </CodeBlockHeader>
      </AICodeBlock>
    ),
  },
  actions: {
    // Handled dynamically at runtime via JSONUIProvider `handlers` prop
    submitToChat: async () => {},
  },
});
