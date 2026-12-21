/**
 * Liest die Auswahl aus der Adresse. Steht ein Name mehrfach darin, gilt der letzte: Nach einer
 * Auswahl enthält die Adresse schon alle Werte, und wer „&width=390“ anhängt, meint 390.
 */
export function readSettings(search: string): Map<string, string> {
  return new Map(new URLSearchParams(search));
}
