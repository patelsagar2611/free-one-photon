/** Finds an element in index.html by its id. */
export const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;

/** True when the visitor has asked their device for less motion. */
export const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
