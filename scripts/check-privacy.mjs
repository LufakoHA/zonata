// Sucht in allem, was Git veröffentlichen würde, nach privaten Angaben: private IPs, Hostnamen,
// E-Mail-Adressen, Laufwerkspfade, der Benutzername dieses Rechners und die Wörter aus der nur
// lokal liegenden Datei .private-words (ein Wort je Zeile). Was auf Bildern zu sehen ist, erkennt
// das Skript nicht: Bildschirmfotos immer ansehen.
// Mit „history“ (npm run check:history) prüft es zusätzlich jede Fassung jeder Datei in allen
// Commits aller Zweige: Das ist es, was ein Push veröffentlicht. `history main` prüft nur den
// Verlauf von main, etwa solange ein lokaler Sicherungszweig die alten Commits aufhebt.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { userInfo } from 'node:os';
import { fileURLToPath } from 'node:url';
import { findPrivate, patterns as basePatterns } from './privacy-patterns.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const wordFile = new URL('../.private-words', import.meta.url);
const PNG_CHUNKS = new Set('IHDR PLTE IDAT IEND tRNS sRGB gAMA pHYs sBIT'.split(' '));
const CI_USERS = new Set(['runner', 'root']);
/** Nur lokal: darf weder vorgemerkt sein noch in einem Commit stehen. */
const LOCAL_ONLY =
  /^(\.env|\.private-words|CLAUDE\.md|docs\/KONZEPT\.md|(referenz|screenshots)\/.*)$/;
const position = process.argv.indexOf('history');
const history = position >= 0;
const refs = history && process.argv[position + 1] ? [process.argv[position + 1]] : ['--all'];

const git = (...args) => {
  const options = typeof args.at(-1) === 'object' ? args.pop() : {};
  return execFileSync('git', ['-C', root, ...args], {
    maxBuffer: 64 * 1024 * 1024,
    stdio: 'pipe',
    ...options,
  });
};

const words = existsSync(wordFile)
  ? readFileSync(wordFile, 'utf8')
      .split(/\r?\n/)
      .map((word) => word.trim())
  : [];
const user = userInfo().username;
if (!CI_USERS.has(user)) words.push(user);

const patterns = { ...basePatterns };
const escaped = words.filter(Boolean).map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
if (escaped.length) patterns['privater Name'] = new RegExp(escaped.join('|'), 'i');

// Gemeldet werden Ort und Art, nicht der Fund selbst: Die Ausgabe kann in öffentlichen Logs stehen.
const hits = [];
const checkText = (where, text) =>
  text.split('\n').forEach((line, index) => {
    for (const name of findPrivate(line, patterns)) hits.push(`${where}:${index + 1}: ${name}`);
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
  if (LOCAL_ONLY.test(name)) hits.push(`${name}: nur lokal, gehört nicht ins Repo`);
  const data = git('show', `:${name}`);
  if (name.endsWith('.png')) checkPng(name, data);
  else if (data.includes(0)) hits.push(`${name}: unbekannte Binärdatei`);
  else checkText(name, data.toString('utf8'));
}

const hasCommits = git('for-each-ref', '--count=1').length > 0;
let blobs = 0;
if (history && hasCommits) {
  // Jede Datei, die je in einem Commit stand, mit ihrem damaligen Namen. Gleiche Inhalte nur einmal.
  const seen = new Map();
  const local = new Set();
  for (const line of git('rev-list', ...refs, '--objects')
    .toString()
    .split('\n')) {
    const [id, ...name] = line.split(' ');
    if (LOCAL_ONLY.test(name.join(' '))) local.add(name.join(' '));
    if (id && name.length && !seen.has(id)) seen.set(id, name.join(' '));
  }
  for (const name of local) hits.push(`Verlauf: ${name} ist nur lokal, steht aber in einem Commit`);
  const kinds = git('cat-file', '--batch-check=%(objectname) %(objecttype)', {
    input: [...seen.keys()].join('\n'),
  });
  for (const line of kinds.toString().trim().split('\n')) {
    const [id, type] = line.split(' ');
    const name = seen.get(id);
    checkText(`Verlauf: Dateiname ${name}`, name);
    if (type !== 'blob') continue;
    blobs += 1;
    const data = git('cat-file', 'blob', id);
    const where = `Verlauf ${id.slice(0, 7)} ${name}`;
    if (name.endsWith('.png')) checkPng(where, data);
    else if (data.includes(0)) hits.push(`${where}: unbekannte Binärdatei`);
    else checkText(where, data.toString('utf8'));
  }
}
const log = hasCommits
  ? git('log', ...(history ? refs : ['--all']), '--format=%h%n%an%n%ae%n%cn%n%ce%n%B%x00')
  : '';
for (const entry of log.toString().split('\0')) {
  const [commit, ...text] = entry.trim().split('\n');
  if (commit) checkText(`Commit ${commit}`, text.join('\n'));
}

const scope = blobs ? `, ${blobs} Fassungen im Verlauf` : '';
console.log(
  hits.join('\n') || `Keine privaten Angaben gefunden (${files.length} Dateien${scope}).`,
);
if (!existsSync(wordFile)) {
  console.log('Hinweis: .private-words fehlt, eigene Namen wurden nicht geprüft.');
}
process.exit(hits.length ? 1 : 0);
