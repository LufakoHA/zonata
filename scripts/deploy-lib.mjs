// Bausteine für "npm run deploy:test". Ohne Seiteneffekte beim Import; Dateisystem, Build und
// WebSocket kommen von außen, damit die Tests sie nachstellen können (tests/deploy.test.ts).
// Adresse und Token der Test-Instanz erscheinen in keiner Meldung.
import { join } from 'node:path';
import { clearTimeout, setTimeout } from 'node:timers';

export const RESOURCE_PATH = '/local/zonata-card.js';
export const BUNDLE_NAME = 'zonata-card.js';
/** Die Test-Instanz ist langsam (1 Kern, 2 GB): großzügige Zeitgrenze je Schritt. */
export const TIMEOUT_MS = 60_000;

/** Fehler mit einer Meldung für den Nutzer. Sie enthält nie Adresse oder Token. */
export class DeployError extends Error {}

/** Liest `KEY=VALUE`-Zeilen. Kommentare und Leerzeilen zählen nicht, Anführungszeichen fallen weg. */
export function parseEnv(text) {
  const env = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const index = line.indexOf('=');
    if (index < 1) continue;
    const key = line.slice(0, index).trim();
    let value = line.slice(index + 1).trim();
    if (/^(["']).*\1$/.test(value)) value = value.slice(1, -1);
    env[key] = value;
  }
  return env;
}

/** Prüft `.env` und leitet WebSocket-Adresse und Samba-Pfad ab. */
export function readSettings(env) {
  const raw = env.HA_TEST_URL?.trim();
  if (!raw) throw new DeployError('HA_TEST_URL fehlt in .env (Vorlage: .env.example).');
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new DeployError('HA_TEST_URL in .env ist keine gültige Adresse.');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new DeployError('HA_TEST_URL in .env muss mit http:// oder https:// beginnen.');
  }
  if (url.username || url.password || url.search || url.hash || url.pathname !== '/') {
    throw new DeployError(
      'HA_TEST_URL in .env darf nur Protokoll, Host und Port enthalten, etwa http://host:8123.',
    );
  }
  const token = env.HA_TEST_TOKEN?.trim();
  if (!token) throw new DeployError('HA_TEST_TOKEN fehlt in .env (Vorlage: .env.example).');
  const ws = new URL('/api/websocket', url);
  ws.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = url.hostname.replace(/^\[|\]$/g, '');
  return {
    wsUrl: ws.href,
    token,
    host,
    /** Freigabe des Samba-Add-ons, z. B. \\host\config */
    share: `\\\\${host}\\config`,
  };
}

/** Ersetzt Token und Host in fremden Fehlermeldungen. */
export function redact(text, settings) {
  let result = String(text);
  for (const [secret, mask] of [
    [settings?.token, '***'],
    [settings?.host, '<Test-Instanz>'],
  ]) {
    if (secret) result = result.split(secret).join(mask);
  }
  return result;
}

/** Ressource der Karte, gleich mit welcher `?v=`-Angabe. */
export function findResource(resources) {
  return resources.find((resource) => new URL(resource.url, 'http://x').pathname === RESOURCE_PATH);
}

/**
 * Zonata-Einträge außer der manuellen Ressource: eine Installation über den Marketplace oder HACS
 * (etwa `/local/community/zonata/zonata-card.js?v=…` oder `/hacsfiles/zonata/zonata-card.js`).
 * Daneben lüde die Karte doppelt.
 */
export function findStoreResources(resources) {
  return resources.filter((resource) => {
    const path = new URL(resource.url, 'http://x').pathname;
    return path.endsWith(`/${BUNDLE_NAME}`) && path !== RESOURCE_PATH;
  });
}

/** Rückweg von der manuellen Installation zum Marketplace. */
export const WAY_BACK =
  'Rückweg zum Marketplace: Einstellungen > Marketplace > Zonata > Redownload, danach unter ' +
  `Dashboards > Ressourcen ${RESOURCE_PATH} und die Datei config/www/${BUNDLE_NAME} entfernen.`;

/** Nächste Adresse der Ressource: `?v=` um eins höher, sonst 1. */
export function nextResourceUrl(current) {
  const version = current ? Number(new URL(current, 'http://x').searchParams.get('v')) : 0;
  const next = Number.isInteger(version) && version > 0 ? version + 1 : 1;
  return `${RESOURCE_PATH}?v=${next}`;
}

/**
 * Meldet sich per WebSocket an. `call` schickt einen Befehl und liefert `result`; jeder Schritt
 * hat eine Zeitgrenze. Der Token steht nur in der Anmeldenachricht, nie in einer Adresse.
 */
export function openSession(settings, { WebSocket, timeoutMs = TIMEOUT_MS }) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(settings.wsUrl);
    const pending = new Map();
    let nextId = 1;
    let ready = false;
    const fail = (message) => {
      clearTimeout(timer);
      for (const entry of pending.values()) {
        clearTimeout(entry.timer);
        entry.reject(new DeployError(message));
      }
      pending.clear();
      if (!ready) reject(new DeployError(message));
      ready = true;
      socket.close();
    };
    const timer = setTimeout(
      () =>
        fail(`Test-Instanz antwortet nicht (Anmeldung nach ${timeoutMs / 1000} s abgebrochen).`),
      timeoutMs,
    );
    const session = {
      call(message) {
        const id = nextId++;
        return new Promise((done, failed) => {
          const entry = {
            resolve: done,
            reject: failed,
            timer: setTimeout(() => {
              pending.delete(id);
              failed(
                new DeployError(
                  `Test-Instanz antwortet nicht auf „${message.type}“ (${timeoutMs / 1000} s).`,
                ),
              );
            }, timeoutMs),
          };
          pending.set(id, entry);
          socket.send(JSON.stringify({ ...message, id }));
        });
      },
      close() {
        ready = true;
        socket.close();
      },
    };
    socket.addEventListener('error', () =>
      fail(
        'Keine Verbindung zur Test-Instanz. Läuft die VM, stimmen Host und Port in HA_TEST_URL ' +
          '(.env)? Es gilt die Adresse, unter der die Test-Instanz im Browser erscheint.',
      ),
    );
    socket.addEventListener('close', () => {
      if (!ready || pending.size) fail('Die Test-Instanz hat die Verbindung beendet.');
    });
    socket.addEventListener('message', (event) => {
      let data;
      try {
        data = JSON.parse(String(event.data));
      } catch {
        return;
      }
      if (data.type === 'auth_required') {
        socket.send(JSON.stringify({ type: 'auth', access_token: settings.token }));
      } else if (data.type === 'auth_ok') {
        clearTimeout(timer);
        ready = true;
        resolve(session);
      } else if (data.type === 'auth_invalid') {
        fail('Anmeldung abgelehnt: HA_TEST_TOKEN in .env ist ungültig oder abgelaufen.');
      } else if (data.type === 'result' && pending.has(data.id)) {
        const entry = pending.get(data.id);
        pending.delete(data.id);
        clearTimeout(entry.timer);
        if (data.success) entry.resolve(data.result);
        else {
          const reason = redact(data.error?.message ?? 'unbekannter Fehler', settings);
          entry.reject(new DeployError(`Home Assistant meldet: ${reason}`));
        }
      }
    });
  });
}

/**
 * Schutz vor einer falschen Adresse in `.env`: Auf der Test-Instanz ist die Sonos-Integration
 * nie eingerichtet. Ist sie es, ist das nicht die Test-Instanz, und es wird nichts verändert.
 */
export async function assertTestInstance(session) {
  const config = await session.call({ type: 'get_config' });
  if (config?.components?.includes('sonos')) {
    throw new DeployError(
      'Abbruch: Auf dieser Instanz ist die Sonos-Integration eingerichtet. Das ist nicht die ' +
        'Test-Instanz, es wurde nichts verändert. HA_TEST_URL in .env prüfen.',
    );
  }
}

/** Zählt `?v=` der Ressource hoch oder legt sie an. */
export async function syncResource(session) {
  const resources = await session.call({ type: 'lovelace/resources' });
  const resource = findResource(Array.isArray(resources) ? resources : []);
  const url = nextResourceUrl(resource?.url);
  if (resource) {
    await session.call({
      type: 'lovelace/resources/update',
      resource_id: resource.id,
      res_type: 'module',
      url,
    });
    return { action: 'updated', url };
  }
  await session.call({ type: 'lovelace/resources/create', res_type: 'module', url });
  return { action: 'created', url };
}

/** Prüft die Freigabe vor dem Build, damit nichts halb ausgerollt wird. */
export function assertShare(settings, fs) {
  if (!fs.existsSync(settings.share)) {
    throw new DeployError(
      'Die Samba-Freigabe „config“ der Test-Instanz ist nicht erreichbar. Samba-Add-on starten, ' +
        'die Freigabe einmal im Explorer öffnen und anmelden (Host wie in HA_TEST_URL), dann erneut ' +
        'versuchen.',
    );
  }
}

/** Kopiert das Bundle nach `config/www`. Legt `www` an, falls es fehlt. */
export function copyBundle(settings, source, fs) {
  const www = join(settings.share, 'www');
  const createdWww = !fs.existsSync(www);
  if (createdWww) fs.mkdirSync(www);
  fs.copyFileSync(source, join(www, BUNDLE_NAME));
  return { createdWww };
}

/**
 * Prüft vor jeder Änderung, ob Zonata über den Marketplace installiert ist. Ohne `switchStore`
 * bricht es dann ab. Mit `switchStore` fragt es über `confirm` nach; ohne Konsole (`confirm`
 * fehlt) wird nie umgestellt. Liefert die Einträge, die nach dem Kopieren entfernt werden.
 */
export async function checkStore(session, { switchStore, confirm, log }) {
  const resources = await session.call({ type: 'lovelace/resources' });
  const store = findStoreResources(Array.isArray(resources) ? resources : []);
  if (!store.length) {
    if (switchStore) log('Kein Marketplace-Eintrag für Zonata, nichts umzustellen.');
    return [];
  }
  const urls = store.map((resource) => resource.url).join(', ');
  if (!switchStore) {
    throw new DeployError(
      `Abbruch: Zonata ist auf der Test-Instanz über den Marketplace installiert (${urls}). ` +
        'Daneben lüde die Karte doppelt. Es wurde nichts verändert. Zum Umstellen auf die ' +
        'manuelle Ressource: npm.cmd run deploy:test -- --switch',
    );
  }
  if (!confirm) {
    throw new DeployError(
      'Abbruch: Umstellen geht nur mit Rückfrage in einer Konsole. Es wurde nichts verändert.',
    );
  }
  log(`Marketplace-Eintrag: ${urls}`);
  const answer = await confirm(
    `Diesen Eintrag löschen und stattdessen ${RESOURCE_PATH} anlegen? Zum Bestätigen „ja“ eingeben: `,
  );
  if (String(answer).trim().toLowerCase() !== 'ja') {
    throw new DeployError('Abbruch auf Wunsch. Es wurde nichts verändert.');
  }
  return store;
}

/**
 * Ablauf: Einstellungen prüfen, anmelden und Test-Instanz bestätigen, Marketplace-Eintrag prüfen,
 * Freigabe prüfen, bauen, kopieren, Marketplace-Eintrag (nur nach „ja“) entfernen, Ressource
 * hochzählen. Bricht beim ersten Fehler ab.
 */
export async function deploy({
  env,
  fs,
  build,
  source,
  WebSocket,
  log,
  timeoutMs = TIMEOUT_MS,
  switchStore = false,
  confirm,
}) {
  const settings = readSettings(env);
  log('Anmelden an der Test-Instanz …');
  const session = await openSession(settings, { WebSocket, timeoutMs });
  try {
    await assertTestInstance(session);
    assertShare(settings, fs);
    const store = await checkStore(session, { switchStore, confirm, log });
    log('Bauen …');
    await build();
    const { createdWww } = copyBundle(settings, source, fs);
    log(`${BUNDLE_NAME} nach config/www kopiert.`);
    for (const resource of store) {
      await session.call({ type: 'lovelace/resources/delete', resource_id: resource.id });
      log(`Marketplace-Eintrag entfernt: ${resource.url}`);
    }
    const { action, url } = await syncResource(session);
    log(action === 'created' ? `Ressource angelegt: ${url}` : `Ressource aktualisiert: ${url}`);
    if (createdWww) {
      log(
        'Hinweis: Der Ordner www war neu. Home Assistant einmal neu starten, damit /local/ ' +
          'ausgeliefert wird.',
      );
    }
    log('Fertig. Im Browser die Seite neu laden (Strg+F5).');
    log(WAY_BACK);
    return { action, url, createdWww, removed: store.map((resource) => resource.url) };
  } finally {
    session.close();
  }
}
