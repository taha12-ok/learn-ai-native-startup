// Why: this is the smallest true AI Worker. A model call in a loop, one tool,
// two caps the code enforces, and a trace of every call.

import { costUsd } from "./price.ts";
import { lookupCategories, runTool } from "./tool.ts";
import type { Message, ModelCall, ToolDefinition } from "./types.ts";

export const DEFAULT_LIMITS = { maxTurns: 5, maxCostUsd: 0.05 };

export type StopReason = "answer" | "turn_cap" | "cost_cap";

export type TraceStep = {
  call: number;
  at: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  stopReason: string;
  toolName?: string;
  toolInput?: Record<string, unknown>;
};

export type LoopResult = {
  stopReason: StopReason;
  answer: string;
  trace: TraceStep[];
  totalCostUsd: number;
  toolCalls: number;
};

export async function runLoop(options: {
  callModel: ModelCall;
  task: string;
  limits?: { maxTurns: number; maxCostUsd: number };
}): Promise<LoopResult> {
  const limits = options.limits ?? DEFAULT_LIMITS;
  const tools: ToolDefinition[] = [lookupCategories];

  const messages: Message[] = [{ role: "user", content: options.task }];
  const trace: TraceStep[] = [];
  let totalCostUsd = 0;
  let toolCalls = 0;
  let answer = "";

  for (let turn = 1; turn <= limits.maxTurns; turn++) {
    const response = await options.callModel(messages, tools);
    const callCost = costUsd(response.usage);
    totalCostUsd = Math.round((totalCostUsd + callCost) * 1_000_000) / 1_000_000;

    const toolRequest = response.content.find((block) => block.type === "tool_use");
    answer = response.content
      .filter((block) => block.type === "text")
      .map((block) => (block as { text: string }).text)
      .join(" ")
      .trim();

    trace.push({
      call: turn,
      at: new Date().toISOString(),
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
      costUsd: callCost,
      stopReason: response.stop_reason,
      ...(toolRequest && toolRequest.type === "tool_use"
        ? { toolName: toolRequest.name, toolInput: toolRequest.input }
        : {}),
    });

    // Why: a stop reason other than a tool request means the model answered.
    if (response.stop_reason !== "tool_use" || !toolRequest) {
      return { stopReason: "answer", answer, trace, totalCostUsd, toolCalls };
    }

    // Why: run the tool the model asked for, then send the result back to it.
    const toolResult = runTool(toolRequest.name, toolRequest.input);
    toolCalls += 1;
    messages.push({ role: "assistant", content: response.content });
    messages.push({
      role: "user",
      content: [
        { type: "tool_result", tool_use_id: toolRequest.id, content: toolResult },
      ],
    });

    // Why: a confused loop can keep asking. The dollar cap stops it mid-run.
    if (totalCostUsd >= limits.maxCostUsd) {
      return { stopReason: "cost_cap", answer, trace, totalCostUsd, toolCalls };
    }
  }

  // Why: the turn cap is the last stop. The run ends with no answer, and says so.
  return { stopReason: "turn_cap", answer, trace, totalCostUsd, toolCalls };
}
