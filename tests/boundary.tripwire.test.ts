import { describe, expect, it } from "vitest";
import { ESLint } from "eslint";

// Tripwire for the UI → facade boundary. A boundary rule that silently resolves nothing passes
// green forever, so we prove both directions: a planted violation FAILS with the specific rule
// id, and the clean equivalent PASSES with no errors at all.
const eslint = new ESLint({ cwd: process.cwd() });

async function lint(code: string, filePath: string) {
  const [result] = await eslint.lintText(code, { filePath });
  return result;
}

describe("UI boundary rule", () => {
  it.each([
    ["app/__tripwire__/page.tsx", 'import { fold } from "@/lib/engine/fold";\nexport const x = fold;\n', "no-restricted-imports"],
    ["app/__tripwire__/page.tsx", 'import { fold } from "@/lib/engine";\nexport const x = fold;\n', "no-restricted-imports"],
    ["components/Tripwire.tsx", 'import { seedEvents } from "@/lib/seed";\nexport const x = seedEvents;\n', "no-restricted-imports"],
    ["app/__tripwire__/page.tsx", 'import { store } from "../../lib/store";\nexport const x = store;\n', "no-restricted-imports"],
    ["hooks/useTripwire.ts", 'import { fold } from "@/lib/engine/fold";\nexport const x = fold;\n', "no-restricted-imports"],
    ["components/Tripwire.tsx", 'export * from "@/lib/store";\n', "no-restricted-imports"],
    ["app/__tripwire__/page.tsx", 'export async function f() { return import("@/lib/engine/fold"); }\n', "no-restricted-syntax"],
    ["components/Tripwire.tsx", 'export const f = () => import("../lib/seed");\n', "no-restricted-syntax"],
    ["components/Tripwire.tsx", 'export const f = (x: string) => import(`@/lib/engine/${x}`);\n', "no-restricted-syntax"],
    ["lib/ui/Tripwire.tsx", 'import { fold } from "@/lib/engine/fold";\nexport const x = fold;\n', "no-restricted-imports"],
  ])("fails a planted violation in %s (%#)", async (filePath, code, ruleId) => {
    const result = await lint(code, filePath);
    expect(result.fatalErrorCount).toBe(0);
    expect(result.messages.map((m) => m.ruleId)).toContain(ruleId);
  }, 60_000);

  it.each([
    ["app/__tripwire__/page.tsx", 'import * as hallway from "@/lib/hallway";\nexport const x = hallway;\n'],
    ["components/Tripwire.tsx", 'export const f = () => import("@/lib/hallway");\n'],
    ["lib/hallway.ts", 'import { fold } from "@/lib/engine/fold";\nexport const x = fold;\n'],
    ["components/Tripwire.tsx", 'import { useHallway } from "@/lib/useHallway";\nexport const x = useHallway;\n'],
  ])("passes a clean import in %s (%#)", async (filePath, code) => {
    const result = await lint(code, filePath);
    expect(result.fatalErrorCount).toBe(0);
    expect(result.messages.filter((m) => m.severity === 2)).toEqual([]);
  }, 60_000);
});
