import { expect, it } from "vitest";
import { BRAND } from "@/lib/hallway";

it("exposes the brand through the facade", () => {
  expect(BRAND.name).toBe("Hallway");
});
