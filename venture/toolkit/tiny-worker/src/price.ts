// Why: a run must show what it cost, and the dollar cap needs a number.
// These are example prices per million tokens. Check the provider's price page
// and write the date you checked in NOTES.md.

export const PRICE_PER_MILLION_USD = { input: 3, output: 15 };

export function costUsd(usage: {
  input_tokens: number;
  output_tokens: number;
}): number {
  const dollars =
    (usage.input_tokens * PRICE_PER_MILLION_USD.input +
      usage.output_tokens * PRICE_PER_MILLION_USD.output) /
    1_000_000;
  // Why: round to a micro-dollar, so the trace and the cap compare cleanly.
  return Math.round(dollars * 1_000_000) / 1_000_000;
}
