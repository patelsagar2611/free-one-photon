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

/** The name of the shared photon with this number, counting from 1. */
export function nameOf(number: number) {
  const [name, language] = NAMES[(number - 1) % NAMES.length];
  return { name, language };
}
