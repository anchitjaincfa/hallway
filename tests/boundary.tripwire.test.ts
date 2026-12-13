import { describe, expect, it } from "vitest";
import { ESLint } from "eslint";

// Tripwire for the UI → facade boundary. A boundary rule that silently resolves nothing passes
// green forever, so we prove both directions: a planted violation FAILS with the specific rule
// id, and the clean equivalent PASSES.
const eslint = new ESLint({ cwd: process.cwd() });

async function ruleIds(code: string, filePath: string) {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.map((m) => m.ruleId);
}

describe("UI boundary rule", () => {
  it.each([
    ["app/__tripwire__/page.tsx", 'import { fold } from "@/lib/engine/fold";\nexport const x = fold;\n'],
    ["components/Tripwire.tsx", 'import { seedEvents } from "@/lib/seed";\nexport const x = seedEvents;\n'],
    ["app/__tripwire__/page.tsx", 'import { store } from "../../lib/store";\nexport const x = store;\n'],
  ])("fails a planted engine import in %s", async (filePath, code) => {
    expect(await ruleIds(code, filePath)).toContain("no-restricted-imports");
  }, 60_000);

  it("passes the facade import", async () => {
    const ids = await ruleIds('import * as hallway from "@/lib/hallway";\nexport const x = hallway;\n', "app/__tripwire__/page.tsx");
    expect(ids).not.toContain("no-restricted-imports");
  }, 60_000);

  it("does not restrict the facade itself", async () => {
    const ids = await ruleIds('import { fold } from "@/lib/engine/fold";\nexport const x = fold;\n', "lib/hallway.ts");
    expect(ids).not.toContain("no-restricted-imports");
  }, 60_000);
});
