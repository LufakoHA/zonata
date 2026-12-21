// Rollt die Karte in die eigene Test-Instanz aus: prüft, baut, kopiert dist/zonata-card.js in die
// Samba-Freigabe \\<Host aus HA_TEST_URL>\config\www und zählt ?v= der Lovelace-Ressource hoch
// (legt sie an, falls sie fehlt). Adresse und Token stehen nur in der ignorierten .env und werden
// nie ausgegeben. Aufruf: npm run deploy:test (siehe docs/FUNKTIONEN.md, „Test-Instanz“).
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { deploy, DeployError, parseEnv, readSettings, redact } from './deploy-lib.mjs';

const root = new URL('../', import.meta.url);
const envFile = fileURLToPath(new URL('.env', root));

if (!fs.existsSync(envFile)) {
  console.error(
    '.env fehlt. Vorlage .env.example nach .env kopieren und HA_TEST_URL sowie HA_TEST_TOKEN eintragen.',
  );
  process.exit(1);
}

const env = parseEnv(fs.readFileSync(envFile, 'utf8'));
let settings;
try {
  settings = readSettings(env);
} catch {
  // Die genaue Meldung kommt gleich aus deploy().
}

/** Volle Prüfung beim Bauen (Typen, Bundle), wie bei npm run build. Fester Befehl, keine Eingaben. */
function build() {
  const result = spawnSync('npm run build', {
    cwd: fileURLToPath(root),
    shell: true,
    stdio: 'inherit',
  });
  if (result.status !== 0) throw new DeployError('Bauen fehlgeschlagen, nichts ausgerollt.');
}

try {
  await deploy({
    env,
    fs,
    build,
    source: fileURLToPath(new URL('dist/zonata-card.js', root)),
    WebSocket: globalThis.WebSocket,
    log: (line) => console.log(line),
  });
} catch (error) {
  const message =
    error instanceof DeployError
      ? error.message
      : `Unerwarteter Fehler: ${redact(error?.message ?? error, settings)}`;
  console.error(message);
  process.exit(1);
}
