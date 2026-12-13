import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

// Browser-only architecture (PLAN §3): no server route handlers, server actions, middleware/proxy
// or pages/api. Implemented as a pure function over (path, content) so the tripwire can plant
// violations without touching the tree.
export function architectureViolations(files: { path: string; content: string }[]): string[] {
  const out: string[] = [];
  for (const f of files) {
    const p = f.path.replace(/\\/g, "/");
    if (/(^|\/)route\.(t|j)sx?$/.test(p)) out.push(`route handler: ${p}`);
    if (/^(src\/)?(middleware|proxy)\.(t|j)sx?$/.test(p)) out.push(`middleware/proxy: ${p}`);
    if (/^(src\/)?pages\/api\//.test(p)) out.push(`pages/api: ${p}`);
    if (/^\s*["']use server["']/m.test(f.content)) out.push(`server action: ${p}`);
  }
  return out;
}

const SKIP = new Set(["node_modules", ".next", ".git", "test-results", "playwright-report", "tests"]);

function walk(dir: string, root: string, acc: { path: string; content: string }[]) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, root, acc);
    else if (/\.(t|j)sx?$|\.mjs$/.test(name)) acc.push({ path: relative(root, full), content: readFileSync(full, "utf8") });
  }
  return acc;
}

describe("browser-only architecture", () => {
  it("tripwire: each planted violation is caught", () => {
    expect(architectureViolations([{ path: "app/api/x/route.ts", content: "" }])).toHaveLength(1);
    expect(architectureViolations([{ path: "proxy.ts", content: "" }])).toHaveLength(1);
    expect(architectureViolations([{ path: "middleware.ts", content: "" }])).toHaveLength(1);
    expect(architectureViolations([{ path: "pages/api/x.ts", content: "" }])).toHaveLength(1);
    expect(architectureViolations([{ path: "components/a.tsx", content: '"use server";\nexport async function a() {}' }])).toHaveLength(1);
    expect(architectureViolations([{ path: "app/page.tsx", content: '"use client";\nexport default 1' }])).toEqual([]);
  });

  it("the real tree has no server code", () => {
    const files = walk(process.cwd(), process.cwd(), []);
    expect(files.length).toBeGreaterThan(3); // an empty walk would pass vacuously
    expect(architectureViolations(files)).toEqual([]);
  });
});
