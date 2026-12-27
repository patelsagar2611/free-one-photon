// What the shared photons are called: "light", in the world's languages. Each was checked in a dictionary, in December 2026.
// When the list ends it starts again, and that's fine.
const NAMES: [name: string, language: string][] = [
  ["Jyoti", "Hindi and Sanskrit"],
  ["Hikari", "Japanese"],
  ["Luz", "Spanish and Portuguese"],
  ["Nur", "Arabic"],
  ["Solas", "Irish"],
  ["Lesedi", "Sotho"],
  ["Lux", "Latin"],
  ["Valo", "Finnish"],
  ["Mwanga", "Swahili"],
  ["Lumière", "French"],
  ["Luys", "Armenian"],
  ["Endy", "Guarani"],
  ["Ljós", "Icelandic"],
  ["Prakash", "Gujarati, Marathi and Nepali"],
  ["Dawl", "Maltese"],
  ["Rama", "Māori"],
  ["Luce", "Italian"],
  ["Ifaa", "Oromo"],
  ["Fos", "Greek"],
  ["Lumo", "Esperanto"],
  ["Licht", "German and Dutch"],
  ["Qhana", "Aymara"],
  ["Gaisma", "Latvian"],
  ["Işıq", "Azerbaijani"],
  ["Argi", "Basque"],
  ["Svet", "Russian"],
  ["Limyè", "Haitian Creole"],
  ["Fény", "Hungarian"],
  ["Lys", "Danish and Norwegian"],
  ["Lumină", "Romanian"],
  ["Dritë", "Albanian"],
  ["Llum", "Catalan"],
  ["Ljus", "Swedish"],
  ["Šviesa", "Lithuanian"],
  ["Světlo", "Czech"],
];

export const HOW_MANY = NAMES.length;

/** A name by its place in the list. The server only ever keeps and sends that number. */
export function nameAt(i: number) {
  const [name, language] = NAMES[i] ?? NAMES[0];
  return { name, language };
}

/** The usual name for a photon, for when nobody chose one. */
export const usual = (photon: number) => (photon - 1) % HOW_MANY;

/**
 * Three to choose the next name from. last: the latest photon that had each name.
 * New names come first, in the order of the list, and after that the ones that were used longest ago.
 */
export const offer = (last: Map<number, number>) =>
  NAMES.map((_, i) => i)
    .sort((a, b) => (last.get(a) ?? 0) - (last.get(b) ?? 0) || a - b)
    .slice(0, 3);
