// Sucht in allem, was Git veröffentlichen würde, nach privaten Angaben: private IPs, Hostnamen,
// E-Mail-Adressen, Laufwerkspfade, der Benutzername dieses Rechners und die Wörter aus der nur
// lokal liegenden Datei .private-words (ein Wort je Zeile). Was auf Bildern zu sehen ist, erkennt
// das Skript nicht: Bildschirmfotos immer ansehen.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { userInfo } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const wordFile = new URL('../.private-words', import.meta.url);
const PNG_CHUNKS = new Set('IHDR PLTE IDAT IEND tRNS sRGB gAMA pHYs sBIT'.split(' '));
const CI_USERS = new Set(['runner', 'root']);

const git = (...args) =>
  execFileSync('git', ['-C', root, ...args], { maxBuffer: 64 * 1024 * 1024, stdio: 'pipe' });

const words = existsSync(wordFile)
  ? readFileSync(wordFile, 'utf8')
      .split(/\r?\n/)
      .map((word) => word.trim())
  : [];
const user = userInfo().username;
if (!CI_USERS.has(user)) words.push(user);

const patterns = {
  'private IP': /\b(?:10\.\d{1,3}|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}\b/i,
  Hostname: /\b[a-z0-9-]+\.(?:local|lan|fritz\.box|home\.arpa|internal|duckdns\.org|nabu\.casa)\b/i,
  Laufwerkspfad: /(?<![a-z0-9])[a-z]:[\\/](?![\\/])\w|\/(?:home|Users)\/\w/i,
  'E-Mail-Adresse': /\b[\w.+-]+@(?!users\.noreply\.github\.com|anthropic\.com)[\w-]+\.[a-z]{2,}\b/i,
};
const escaped = words.filter(Boolean).map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
if (escaped.length) patterns['privater Name'] = new RegExp(escaped.join('|'), 'i');

// Gemeldet werden Ort und Art, nicht der Fund selbst: Die Ausgabe kann in öffentlichen Logs stehen.
const hits = [];
const checkText = (where, text) =>
  text.split('\n').forEach((line, index) => {
    for (const [name, pattern] of Object.entries(patterns)) {
      if (pattern.test(line)) hits.push(`${where}:${index + 1}: ${name}`);
    }
  });

function checkPng(where, data) {
  let position = 8;
  while (position + 12 <= data.length) {
    const kind = data.toString('latin1', position + 4, position + 8);
    if (!PNG_CHUNKS.has(kind)) hits.push(`${where}: Metadaten ${kind}`);
    position += data.readUInt32BE(position) + 12;
    if (kind === 'IEND') break;
  }
  if (position !== data.length) hits.push(`${where}: Daten hinter dem Bildende`);
}

// Gelesen wird der vorgemerkte Stand, also genau das, was im nächsten Commit landet.
const files = git('ls-files', '-z').toString().split('\0').filter(Boolean);
for (const name of files) {
  checkText(`Dateiname ${name}`, name);
  const data = git('show', `:${name}`);
  if (name.endsWith('.png')) checkPng(name, data);
  else if (data.includes(0)) hits.push(`${name}: unbekannte Binärdatei`);
  else checkText(name, data.toString('utf8'));
}

const hasCommits = git('for-each-ref', '--count=1').length > 0;
const log = hasCommits ? git('log', '--all', '--format=%h%n%an%n%ae%n%cn%n%ce%n%B%x00') : '';
for (const entry of log.toString().split('\0')) {
  const [commit, ...text] = entry.trim().split('\n');
  if (commit) checkText(`Commit ${commit}`, text.join('\n'));
}

console.log(hits.join('\n') || `Keine privaten Angaben gefunden (${files.length} Dateien).`);
if (!existsSync(wordFile)) {
  console.log('Hinweis: .private-words fehlt, eigene Namen wurden nicht geprüft.');
}
process.exit(hits.length ? 1 : 0);
