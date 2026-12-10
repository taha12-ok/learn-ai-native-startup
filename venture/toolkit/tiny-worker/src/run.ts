// Why: one real run proves the loop works against the live model, and shows
// what it cost. The key comes from .env, which Git ignores.

import { writeFileSync } from "node:fs";
import { runLoop } from "./loop.ts";
import type {
  Message,
  ModelCall,
  ModelResponse,
  ToolDefinition,
} from "./types.ts";

const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-5";
const TASK =
  "Suggest a category for the bank line 'METRO FLOUR SUPPLY 4,250.00 DR' " +
  "for the business 'Sample Bakery', and say why.";

const apiKey = process.env.ANTHROPIC_API_KEY;
if (!apiKey) {
  console.error("No ANTHROPIC_API_KEY. Copy .env.example to .env and add your key.");
  process.exit(1);
}

const callModel: ModelCall = async (
  messages: Message[],
  tools: ToolDefinition[],
) => {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 512,
      tools,
      messages,
    }),
  });

  if (!response.ok) {
    throw new Error(`Model call failed: ${response.status} ${await response.text()}`);
  }
  return (await response.json()) as ModelResponse;
};

const result = await runLoop({ callModel, task: TASK });

writeFileSync("trace.json", JSON.stringify(result, null, 2) + "\n");

console.log(`Model: ${MODEL}`);
console.log(`Stop reason: ${result.stopReason}`);
console.log(`Calls: ${result.trace.length}, tool calls: ${result.toolCalls}`);
console.log(`Cost: $${result.totalCostUsd}`);
console.log(`Answer: ${result.answer || "(none)"}`);
