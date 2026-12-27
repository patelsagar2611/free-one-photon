// Words pinned to places in the 3D view. ui.ts supplies the words.
import { Vector3 } from "three";
import { $ } from "../dom";
import { cam, win } from "./gl";

const tags: Record<string, HTMLElement> = {};
const used = new Set<string>();
const v = new Vector3();

export function addLabel(id: string, text: string) {
  const s = document.createElement("span");
  s.className = "tag";
  s.textContent = text;
  s.hidden = true;
  $("tags").append(s);
  tags[id] = s;
}

export const rename = (id: string, text: string) => (tags[id].textContent = text);

/** Shows a label at a 3D position for this frame. Returns false if that spot is off screen. */
export function pin(id: string, x: number, y: number, z: number) {
  v.set(x, y, z).project(cam);
  if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return false;
  const s = tags[id];
  used.add(id);
  s.hidden = false;
  s.style.transform = `translate(${Math.min((v.x * 0.5 + 0.5) * win.w + 10, win.w - 140)}px,${(-v.y * 0.5 + 0.5) * win.h - 10}px)`;
  return true;
}

export const clearPins = () => used.clear();

/** Hides every label that wasn't pinned this frame. */
export function hideUnpinned() {
  for (const k in tags) if (!used.has(k) && !tags[k].hidden) tags[k].hidden = true;
}
