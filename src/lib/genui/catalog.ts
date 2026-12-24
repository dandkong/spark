import { defineCatalog } from "@json-render/core";
import { schema } from "@json-render/react/schema";
import { shadcnComponentDefinitions } from "@json-render/shadcn/catalog";
import { z } from "zod";

const flowToneSchema = z.enum(["neutral", "teal", "amber", "primary"]);

export const genuiCatalog = defineCatalog(schema, {
  components: {
    // Selected shadcn components for Q&A (flat waterfall layout, data display, follow-up)
    Card: shadcnComponentDefinitions.Card,
    Stack: shadcnComponentDefinitions.Stack,
    Grid: shadcnComponentDefinitions.Grid,
    Separator: shadcnComponentDefinitions.Separator,
    Tabs: shadcnComponentDefinitions.Tabs,
    Table: shadcnComponentDefinitions.Table,
    Heading: shadcnComponentDefinitions.Heading,
    Text: shadcnComponentDefinitions.Text,
    Badge: shadcnComponentDefinitions.Badge,
    Alert: shadcnComponentDefinitions.Alert,
    Button: shadcnComponentDefinitions.Button,
    Link: shadcnComponentDefinitions.Link,

    // Custom Q&A expressive components
    FlowDiagram: {
      props: z.object({
        title: z.string().nullable(),
        rows: z.array(
          z.object({
            nodes: z.array(
              z.object({
                id: z.string(),
                label: z.string(),
                subtitle: z.string().nullable(),
                tone: flowToneSchema.nullable(),
              }),
            ),
          }),
        ),
        edges: z
          .array(
            z.object({
              from: z.string(),
              to: z.string(),
              label: z.string().nullable(),
              dashed: z.boolean().nullable(),
              tone: flowToneSchema.nullable(),
            }),
          )
          .nullable(),
      }),
      description:
        "Layered architecture or workflow diagram with branching, merging, semantic node tones (neutral, teal, amber, primary), and optional dashed loopback edges",
      example: {
        title: "Agent Search Flow",
        rows: [
          { nodes: [{ id: "intent", label: "Understand Intent", tone: "neutral" }] },
          {
            nodes: [
              { id: "a", label: "Query A", tone: "teal" },
              { id: "b", label: "Query B", tone: "teal" },
            ],
          },
          { nodes: [{ id: "check", label: "Check Gaps", tone: "amber" }] },
          { nodes: [{ id: "answer", label: "Synthesize Answer", tone: "primary" }] },
        ],
        edges: [
          { from: "intent", to: "a" },
          { from: "intent", to: "b" },
          { from: "a", to: "check" },
          { from: "b", to: "check" },
          { from: "check", to: "a", label: "Refine", dashed: true, tone: "amber" },
          { from: "check", to: "answer", label: "Sufficient" },
        ],
      },
    },

    Steps: {
      props: z.object({
        steps: z.array(
          z.object({
            title: z.string(),
            description: z.string().nullable(),
            status: z.enum(["done", "current", "warning", "pending"]).nullable(),
          }),
        ),
      }),
      description:
        "Vertical step-by-step timeline for procedures, troubleshooting paths, or sequential stages",
      example: {
        steps: [
          { title: "Parse query", description: "Extract entities", status: "done" },
          { title: "Run checks", description: "Verify constraints", status: "current" },
        ],
      },
    },

    Metric: {
      props: z.object({
        label: z.string(),
        value: z.string(),
        detail: z.string().nullable(),
        trend: z.enum(["up", "down", "neutral"]).nullable(),
      }),
      description:
        "Compact KPI / metric card with label, value, optional trend indicator, and detail caption",
      example: {
        label: "Latency P95",
        value: "142 ms",
        detail: "-18% vs baseline",
        trend: "down",
      },
    },

    CodeBlock: {
      props: z.object({
        code: z.string(),
        language: z.string(),
        title: z.string().nullable(),
        showLineNumbers: z.boolean().nullable(),
      }),
      description:
        "Syntax-highlighted code block with copy button, useful inside Tabs or Cards for code comparisons",
      example: {
        title: "example.ts",
        language: "typescript",
        code: "console.log('hello');",
        showLineNumbers: false,
      },
    },
  },
  actions: {
    submitToChat: {
      params: z.object({
        prompt: z.string().nullable(),
        includeState: z.boolean().nullable(),
      }),
      description:
        "Send a follow-up message (and optionally the current UI state) back to the chat assistant",
    },
  },
});

export function buildGenuiInstructions(): string {
  return genuiCatalog.prompt({
    mode: "inline",
  });
}
