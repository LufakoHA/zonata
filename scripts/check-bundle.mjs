// Prüft das fertige Bundle: genau eine Datei, Größe, keine Netzaufrufe, keine Vorschaudaten.
// Aufruf: node scripts/check-bundle.mjs (läuft automatisch am Ende von "npm run build")
import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const MAX_GZIP_KB = 50;
const FORBIDDEN = {
  // Die Namensräume des W3C sind Kennungen und werden nie abgerufen.
  'Internetadresse oder Netzprotokoll': /\b(?:https?|wss?):\/\/(?!www\.w3\.org\/)/i,
  'protokollrelative Adresse': /(?:src|href)\s*=\s*["']?\/\/|url\(\s*["']?\/\//i,
  Netzaufruf: /\bfetch\s*\(|XMLHttpRequest|\bWebSocket\b|EventSource|sendBeacon/,
  'nachgeladener Code oder Stil': /\bimport\s*\(|@import\b|@font-face/,
  Vorschaudaten: /mock-hass|preview_only|media_player\.(?:wohnzimmer|kueche)/i,
};

const dist = new URL('../dist/', import.meta.url);
const files = readdirSync(dist);
const problems = files.length === 1 ? [] : [`Genau eine Datei erwartet: ${files.join(', ')}`];
const code = readFileSync(new URL('room-audio-card.js', dist), 'utf8');

for (const [name, pattern] of Object.entries(FORBIDDEN)) {
  const hit = pattern.exec(code);
  if (hit) problems.push(`${name}: …${code.slice(Math.max(0, hit.index - 30), hit.index + 60)}…`);
}
const size = gzipSync(code).length / 1024;
if (size > MAX_GZIP_KB) problems.push(`Zu groß: ${size.toFixed(1)} kB gzip`);

console.log(
  `Bundle: ${(code.length / 1024).toFixed(1)} kB, gzip ${size.toFixed(1)} kB (Grenze ${MAX_GZIP_KB} kB)`,
);
console.log(problems.join('\n') || 'Keine Netzaufrufe, keine Vorschaudaten.');
process.exit(problems.length ? 1 : 0);
