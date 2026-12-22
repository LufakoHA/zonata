export interface DeploySettings {
  wsUrl: string;
  token: string;
  host: string;
  share: string;
}

export interface Resource {
  id: string;
  url: string;
  type?: string;
}

export interface Session {
  call<T = unknown>(message: { type: string } & Record<string, unknown>): Promise<T>;
  close(): void;
}

export interface DeployFs {
  existsSync(path: string): boolean;
  mkdirSync(path: string): unknown;
  copyFileSync(source: string, target: string): void;
}

export type WebSocketLike = new (url: string) => {
  addEventListener(type: string, listener: (event: { data?: unknown }) => void): void;
  send(data: string): void;
  close(): void;
};

export declare const RESOURCE_PATH: string;
export declare const BUNDLE_NAME: string;
export declare const TIMEOUT_MS: number;
export declare class DeployError extends Error {}
export declare function parseEnv(text: string): Record<string, string>;
export declare function readSettings(env: Record<string, string | undefined>): DeploySettings;
export declare function redact(text: unknown, settings?: Partial<DeploySettings>): string;
export declare function findResource(resources: Resource[]): Resource | undefined;
export declare function nextResourceUrl(current?: string): string;
export declare function findStoreResources(resources: Resource[]): Resource[];
export declare const WAY_BACK: string;
export declare function checkStore(
  session: Session,
  options: {
    switchStore: boolean;
    confirm?: ((question: string) => Promise<string>) | undefined;
    log: (line: string) => void;
  },
): Promise<Resource[]>;
export declare function openSession(
  settings: DeploySettings,
  options: { WebSocket: WebSocketLike; timeoutMs?: number },
): Promise<Session>;
export declare function assertTestInstance(session: Session): Promise<void>;
export declare function syncResource(
  session: Session,
): Promise<{ action: 'updated' | 'created'; url: string }>;
export declare function assertShare(settings: DeploySettings, fs: DeployFs): void;
export declare function copyBundle(
  settings: DeploySettings,
  source: string,
  fs: DeployFs,
): { createdWww: boolean };
export declare function deploy(options: {
  env: Record<string, string | undefined>;
  fs: DeployFs;
  build: () => unknown;
  source: string;
  WebSocket: WebSocketLike;
  log: (line: string) => void;
  timeoutMs?: number;
  /** `--switch`: einen Marketplace-Eintrag nach Rückfrage durch die manuelle Ressource ersetzen. */
  switchStore?: boolean;
  /** Rückfrage in der Konsole; fehlt sie (nicht interaktiv), wird nie umgestellt. */
  confirm?: ((question: string) => Promise<string>) | undefined;
}): Promise<{
  action: 'updated' | 'created';
  url: string;
  createdWww: boolean;
  removed: string[];
}>;
