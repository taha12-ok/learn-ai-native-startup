// Why: a trial of the rule on main. It fails on purpose, and must never be merged.
import { expect, it } from "vitest";

it("fails on purpose, to see that main can't take it", () => expect("broken").toBe("fixed"));
