import { expect, it } from "vitest";
import { HOW_MANY, nameAt, offer, usual } from "./names";

it("starts with Jyoti, and never has the same name twice in the list", () => {
  expect(nameAt(usual(1))).toEqual({ name: "Jyoti", language: "Hindi and Sanskrit" });
  expect(usual(HOW_MANY + 1)).toBe(0);
  expect(new Set(Array.from({ length: HOW_MANY }, (_, i) => nameAt(i).name)).size).toBe(HOW_MANY);
  expect(nameAt(9999).name).toBe("Jyoti");
});

it("offers new names first, and later the ones from longest ago", () => {
  expect(offer(new Map([[0, 1]]))).toEqual([1, 2, 3]);
  expect(offer(new Map([[0, 1], [2, 2]]))).toEqual([1, 3, 4]);
  // always picking the last of the three still goes through every name before one comes back
  const last = new Map<number, number>([[0, 1]]), order = [0];
  for (let photon = 2; photon <= HOW_MANY; photon++) {
    const pick = offer(last)[Math.min(2, HOW_MANY - photon)];
    last.set(pick, photon);
    order.push(pick);
  }
  expect(new Set(order).size).toBe(HOW_MANY);
  expect(offer(last)).toEqual(order.slice(0, 3));
});
