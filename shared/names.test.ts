import { expect, it } from "vitest";
import { nameOf } from "./names";

it("starts with Jyoti, never repeats within the list, and then starts again", () => {
  expect(nameOf(1)).toEqual({ name: "Jyoti", language: "Hindi and Sanskrit" });
  const again = Array.from({ length: 200 }, (_, i) => i + 2).find((n) => nameOf(n).name === "Jyoti")!;
  const names = Array.from({ length: again - 1 }, (_, i) => nameOf(i + 1).name);
  expect(new Set(names).size).toBe(names.length);
  expect(names.length).toBeGreaterThan(30);
  expect(nameOf(again)).toEqual(nameOf(1));
});
