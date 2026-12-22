import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  deploy,
  DeployError,
  findStoreResources,
  nextResourceUrl,
  parseEnv,
  readSettings,
  redact,
  type DeployFs,
  type Resource,
  WAY_BACK,
} from '../scripts/deploy-lib.mjs';

/** Beispielwerte; keine echte Adresse und kein echter Token. */
const TOKEN = 'beispiel-token-123';
const ENV = { HA_TEST_URL: 'http://ha-test.example:8123', HA_TEST_TOKEN: TOKEN };
const SHARE = '\\\\ha-test.example\\config';
const WWW = join(SHARE, 'www');

interface Server {
  token: string;
  components: string[];
  resources: Resource[];
  /** Befehle, auf die die Instanz nicht antwortet. */
  silent: string[];
  /** Antworten mit Fehler, etwa im YAML-Modus. */
  failing: Record<string, string>;
  refuse: boolean;
  sent: Record<string, unknown>[];
}

function fakeServer(overrides: Partial<Server> = {}): Server {
  return {
    token: TOKEN,
    components: ['frontend', 'demo'],
    resources: [],
    silent: [],
    failing: {},
    refuse: false,
    sent: [],
    ...overrides,
  };
}

/** Spielt das WebSocket-Protokoll von Home Assistant nach. */
function fakeSocket(server: Server) {
  return class {
    readonly url: string;
    private readonly listeners = new Map<string, ((event: { data?: unknown }) => void)[]>();
    closed = false;

    constructor(url: string) {
      this.url = url;
      setTimeout(() => {
        if (server.refuse) this.emit('error', {});
        else this.emit('message', { data: JSON.stringify({ type: 'auth_required' }) });
      });
    }

    addEventListener(type: string, listener: (event: { data?: unknown }) => void) {
      this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
    }

    private emit(type: string, event: { data?: unknown }) {
      for (const listener of this.listeners.get(type) ?? []) listener(event);
    }

    private reply(message: Record<string, unknown>) {
      setTimeout(() => this.emit('message', { data: JSON.stringify(message) }));
    }

    send(data: string) {
      const message = JSON.parse(data) as Record<string, unknown> & { id: number; type: string };
      server.sent.push(message);
      if (message.type === 'auth') {
        this.reply({ type: message['access_token'] === server.token ? 'auth_ok' : 'auth_invalid' });
        return;
      }
      if (server.silent.includes(message.type)) return;
      const error = server.failing[message.type];
      if (error) {
        this.reply({ id: message.id, type: 'result', success: false, error: { message: error } });
        return;
      }
      let result: unknown = null;
      if (message.type === 'get_config') result = { components: server.components };
      if (message.type === 'lovelace/resources') result = server.resources;
      if (message.type === 'lovelace/resources/update') {
        const resource = server.resources.find((entry) => entry.id === message['resource_id']);
        if (resource) resource.url = String(message['url']);
      }
      if (message.type === 'lovelace/resources/delete') {
        server.resources = server.resources.filter((entry) => entry.id !== message['resource_id']);
      }
      if (message.type === 'lovelace/resources/create') {
        server.resources.push({ id: 'neu', url: String(message['url']), type: 'module' });
      }
      this.reply({ id: message.id, type: 'result', success: true, result });
    }

    close() {
      this.closed = true;
    }
  };
}

function fakeFs(paths: string[] = [SHARE, WWW]) {
  const existing = new Set(paths);
  const copied: [string, string][] = [];
  const fs: DeployFs = {
    existsSync: (path) => existing.has(path),
    mkdirSync: (path) => existing.add(path),
    copyFileSync: (source, target) => {
      copied.push([source, target]);
    },
  };
  return { fs, copied, existing };
}

async function run(
  server: Server,
  options: {
    paths?: string[];
    env?: Record<string, string>;
    build?: () => void;
    switchStore?: boolean;
    confirm?: (question: string) => Promise<string>;
  } = {},
) {
  const files = fakeFs(options.paths);
  const lines: string[] = [];
  const build = vi.fn(options.build ?? (() => {}));
  let error: unknown;
  let result: Awaited<ReturnType<typeof deploy>> | undefined;
  try {
    result = await deploy({
      env: options.env ?? ENV,
      fs: files.fs,
      build,
      source: 'dist/zonata-card.js',
      WebSocket: fakeSocket(server),
      log: (line) => lines.push(line),
      timeoutMs: 200,
      switchStore: options.switchStore ?? false,
      confirm: options.confirm,
    });
  } catch (caught) {
    error = caught;
  }
  const output = [...lines, error instanceof Error ? error.message : ''].join('\n');
  return { ...files, lines, build, error, result, output };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('Einstellungen aus .env', () => {
  it('liest Werte, überspringt Kommentare und Anführungszeichen', () => {
    expect(
      parseEnv('# Kommentar\n\nHA_TEST_URL="http://ha-test.example:8123"\r\nHA_TEST_TOKEN=abc\n'),
    ).toEqual({ HA_TEST_URL: 'http://ha-test.example:8123', HA_TEST_TOKEN: 'abc' });
  });

  it('leitet WebSocket und Freigabe aus der Adresse ab', () => {
    expect(readSettings(ENV)).toEqual({
      wsUrl: 'ws://ha-test.example:8123/api/websocket',
      token: TOKEN,
      host: 'ha-test.example',
      share: SHARE,
    });
    expect(readSettings({ ...ENV, HA_TEST_URL: 'https://ha-test.example' }).wsUrl).toBe(
      'wss://ha-test.example/api/websocket',
    );
  });

  it.each([
    [{}, 'HA_TEST_URL fehlt'],
    [{ HA_TEST_URL: 'kein Link', HA_TEST_TOKEN: 'x' }, 'keine gültige Adresse'],
    [{ HA_TEST_URL: 'ftp://ha-test.example', HA_TEST_TOKEN: 'x' }, 'http:// oder https://'],
    [{ HA_TEST_URL: 'http://ha-test.example/?token=x', HA_TEST_TOKEN: 'x' }, 'nur Protokoll'],
    [{ HA_TEST_URL: 'http://ha-test.example:8123' }, 'HA_TEST_TOKEN fehlt'],
  ])('bricht verständlich ab: %o', (env, message) => {
    expect(() => readSettings(env)).toThrow(DeployError);
    expect(() => readSettings(env)).toThrow(message);
  });
});

describe('Version der Ressource', () => {
  it('zählt ?v= hoch und beginnt sonst bei 1', () => {
    expect(nextResourceUrl('/local/zonata-card.js?v=7')).toBe('/local/zonata-card.js?v=8');
    expect(nextResourceUrl('/local/zonata-card.js')).toBe('/local/zonata-card.js?v=1');
    expect(nextResourceUrl('/local/zonata-card.js?v=abc')).toBe('/local/zonata-card.js?v=1');
    expect(nextResourceUrl()).toBe('/local/zonata-card.js?v=1');
  });

  it('ersetzt Token und Host in fremden Meldungen', () => {
    const settings = readSettings(ENV);
    expect(redact(`Fehler bei ha-test.example mit ${TOKEN}`, settings)).toBe(
      'Fehler bei <Test-Instanz> mit ***',
    );
  });
});

describe('Ausrollen in die Test-Instanz', () => {
  it('baut, kopiert nach config/www und zählt die vorhandene Ressource hoch', async () => {
    const server = fakeServer({
      resources: [
        { id: 'a', url: '/local/andere-karte.js?v=3' },
        { id: 'b', url: '/local/zonata-card.js?v=4' },
      ],
    });
    const done = await run(server);
    expect(done.error).toBeUndefined();
    expect(done.build).toHaveBeenCalledOnce();
    expect(done.copied).toEqual([['dist/zonata-card.js', join(WWW, 'zonata-card.js')]]);
    expect(server.resources[1]!.url).toBe('/local/zonata-card.js?v=5');
    expect(server.resources[0]!.url).toBe('/local/andere-karte.js?v=3');
    expect(done.result).toEqual({
      action: 'updated',
      url: '/local/zonata-card.js?v=5',
      createdWww: false,
      removed: [],
    });
  });

  it('legt die Ressource an, wenn sie fehlt', async () => {
    const server = fakeServer();
    const done = await run(server);
    expect(server.resources).toEqual([
      { id: 'neu', url: '/local/zonata-card.js?v=1', type: 'module' },
    ]);
    expect(done.lines).toContain('Ressource angelegt: /local/zonata-card.js?v=1');
  });

  it('legt www an und weist auf den nötigen Neustart hin', async () => {
    const done = await run(fakeServer(), { paths: [SHARE] });
    expect(done.existing.has(WWW)).toBe(true);
    expect(done.result?.createdWww).toBe(true);
    expect(done.output).toContain('neu starten');
  });

  it('sendet den Token nur in der Anmeldung und gibt ihn nie aus', async () => {
    const server = fakeServer();
    const done = await run(server);
    const withToken = server.sent.filter((message) => JSON.stringify(message).includes(TOKEN));
    expect(withToken).toEqual([{ type: 'auth', access_token: TOKEN }]);
    expect(done.output).not.toContain(TOKEN);
    expect(done.output).not.toContain('ha-test.example');
  });

  it('bricht ab, wenn die Freigabe nicht verbunden ist, ohne zu bauen oder zu ändern', async () => {
    const server = fakeServer({ resources: [{ id: 'b', url: '/local/zonata-card.js?v=4' }] });
    const done = await run(server, { paths: [] });
    expect(done.error).toBeInstanceOf(DeployError);
    expect(done.output).toContain('Samba-Freigabe „config“ der Test-Instanz ist nicht erreichbar');
    expect(done.build).not.toHaveBeenCalled();
    expect(done.copied).toEqual([]);
    expect(server.resources[0]!.url).toBe('/local/zonata-card.js?v=4');
  });

  it('verändert nichts auf einer Instanz mit Sonos-Integration (nicht die Test-Instanz)', async () => {
    const server = fakeServer({ components: ['frontend', 'sonos'] });
    const done = await run(server);
    expect(done.output).toContain('nicht die Test-Instanz');
    expect(done.build).not.toHaveBeenCalled();
    expect(done.copied).toEqual([]);
    expect(server.sent.map((message) => message['type'])).toEqual(['auth', 'get_config']);
  });

  it('meldet einen ungültigen Token, ohne ihn zu nennen', async () => {
    const done = await run(fakeServer({ token: 'anderer' }));
    expect(done.output).toContain('HA_TEST_TOKEN in .env ist ungültig');
    expect(done.output).not.toContain(TOKEN);
    expect(done.copied).toEqual([]);
  });

  it('meldet eine nicht erreichbare Instanz', async () => {
    const done = await run(fakeServer({ refuse: true }));
    expect(done.output).toContain('Keine Verbindung zur Test-Instanz');
    expect(done.output).not.toContain('ha-test.example');
  });

  it('bricht nach der Zeitgrenze ab, wenn die Instanz nicht antwortet', async () => {
    const done = await run(fakeServer({ silent: ['lovelace/resources'] }));
    expect(done.output).toContain('antwortet nicht auf „lovelace/resources“');
  });

  it('gibt die Meldung von Home Assistant weiter, etwa im YAML-Modus', async () => {
    const done = await run(
      fakeServer({ failing: { 'lovelace/resources/create': `Not supported (${TOKEN})` } }),
    );
    expect(done.output).toContain('Home Assistant meldet: Not supported (***)');
  });

  it('rollt nichts aus, wenn das Bauen scheitert', async () => {
    const server = fakeServer();
    const done = await run(server, {
      build: () => {
        throw new DeployError('Bauen fehlgeschlagen, nichts ausgerollt.');
      },
    });
    expect(done.output).toContain('Bauen fehlgeschlagen');
    expect(done.copied).toEqual([]);
    expect(server.resources).toEqual([]);
  });

  it('nennt eine fehlende Adresse, bevor irgendetwas verbunden wird', async () => {
    const server = fakeServer();
    const done = await run(server, { env: { HA_TEST_TOKEN: TOKEN } });
    expect(done.output).toContain('HA_TEST_URL fehlt');
    expect(server.sent).toEqual([]);
  });
});

describe('Schutz vor doppeltem Laden neben dem Marketplace', () => {
  const STORE = '/hacsfiles/zonata/zonata-card.js?hacstag=1234';
  const store = () => [
    { id: 'andere', url: '/local/andere-karte.js?v=3' },
    { id: 'markt', url: STORE },
  ];

  it('erkennt nur Zonata-Einträge außerhalb von /local/', () => {
    expect(
      findStoreResources([
        { id: '1', url: '/local/zonata-card.js?v=2' },
        { id: '2', url: STORE },
        { id: '3', url: '/hacsfiles/andere/andere-card.js' },
        // So legt der Marketplace von Home Assistant 2026.12 die Ressource an.
        { id: '4', url: '/local/community/zonata/zonata-card.js?v=1506340787-v1.0.1' },
      ]).map((resource) => resource.id),
    ).toEqual(['2', '4']);
  });

  it('nur Marketplace: bricht ab, ohne zu bauen, zu kopieren oder Ressourcen zu ändern', async () => {
    const server = fakeServer({ resources: store() });
    const done = await run(server);
    expect(done.error).toBeInstanceOf(DeployError);
    expect(done.output).toContain('über den Marketplace installiert');
    expect(done.output).toContain('--switch');
    expect(done.build).not.toHaveBeenCalled();
    expect(done.copied).toEqual([]);
    expect(server.resources).toEqual(store());
    expect(server.sent.map((message) => message.type)).not.toContain('lovelace/resources/delete');
  });

  it('nur manuell: zählt wie bisher hoch und erinnert an den Rückweg', async () => {
    const server = fakeServer({ resources: [{ id: 'b', url: '/local/zonata-card.js?v=4' }] });
    const done = await run(server);
    expect(done.error).toBeUndefined();
    expect(server.resources[0]!.url).toBe('/local/zonata-card.js?v=5');
    expect(done.lines.at(-1)).toBe(WAY_BACK);
    expect(WAY_BACK).toContain('Redownload');
  });

  it('keine Ressource: legt /local/zonata-card.js an', async () => {
    const server = fakeServer();
    const done = await run(server, { switchStore: true });
    expect(done.error).toBeUndefined();
    expect(done.output).toContain('nichts umzustellen');
    expect(server.resources.map((resource) => resource.url)).toEqual(['/local/zonata-card.js?v=1']);
  });

  it('--switch ohne Konsole: stellt nie um', async () => {
    const server = fakeServer({ resources: store() });
    const done = await run(server, { switchStore: true });
    expect(done.output).toContain('nur mit Rückfrage in einer Konsole');
    expect(done.build).not.toHaveBeenCalled();
    expect(server.resources).toEqual(store());
  });

  it('--switch mit anderer Antwort als „ja“: ändert nichts', async () => {
    const server = fakeServer({ resources: store() });
    const confirm = vi.fn(() => Promise.resolve('j'));
    const done = await run(server, { switchStore: true, confirm });
    expect(confirm).toHaveBeenCalledOnce();
    expect(done.output).toContain('Abbruch auf Wunsch');
    expect(done.copied).toEqual([]);
    expect(server.resources).toEqual(store());
  });

  it('--switch mit „ja“: zeigt den Eintrag, ersetzt ihn durch die manuelle Ressource', async () => {
    const server = fakeServer({ resources: store() });
    const done = await run(server, { switchStore: true, confirm: () => Promise.resolve(' Ja ') });
    expect(done.error).toBeUndefined();
    expect(done.output).toContain(`Marketplace-Eintrag: ${STORE}`);
    expect(done.copied).toHaveLength(1);
    expect(server.resources.map((resource) => resource.url)).toEqual([
      '/local/andere-karte.js?v=3',
      '/local/zonata-card.js?v=1',
    ]);
    expect(done.result?.removed).toEqual([STORE]);
    expect(done.lines.at(-1)).toBe(WAY_BACK);
  });
});
