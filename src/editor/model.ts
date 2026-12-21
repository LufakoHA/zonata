import {
  cardKind,
  COLORS,
  LAYOUT_BREAKPOINT,
  parseConfig,
  SLEEP_MINUTES,
  SOUND_CONTROLS,
  STYLES,
} from '../config';
import type { CardConfig, ColorName, SoundControl } from '../types';

/** Felder, wie `ha-form` sie bekommt und zurückgibt. */
export type FormData = Record<string, unknown>;
type Rgb = [number, number, number];

/** Schalter im Editor. */
export const TOGGLES = [
  'show_rooms',
  'show_favorites',
  'show_group',
  'show_sound',
  'show_sleep_timer',
  'show_model',
  'show_favorite_images',
  'marquee',
  'show_pause_all',
  'collapsed',
  'show_names',
] as const;
type Toggle = (typeof TOGGLES)[number];
/** Ohne Angabe ist alles an, außer „Alle Räume pausieren“. Eine Raum-Karte gruppiert nur verbunden. */
const onByDefault = (config: CardConfig, key: Toggle) => {
  if (key === 'show_group' && cardKind(config) === 'rooms') return config.link !== undefined;
  return key !== 'show_pause_all' && key !== 'show_names';
};
/** Höhe beim Umstellen von „automatisch“ auf Pixel. */
const START_HEIGHT = 560;

export const colorField = (name: ColorName) => `color:${name}`;
export const customColorField = (name: ColorName) => `custom:${name}`;

const toRgb = (hex: string): Rgb =>
  [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)) as Rgb;
const toHex = (rgb: unknown) =>
  Array.isArray(rgb) && rgb.length === 3
    ? `#${rgb.map((part) => Number(part).toString(16).padStart(2, '0')).join('')}`
    : undefined;

/** Konfiguration als Formularwerte. `themeColors` füllt Farben vor, die noch nicht eigen sind. */
export function toForm(
  config: CardConfig,
  themeColors: Partial<Record<ColorName, string>> = {},
): FormData {
  const data: FormData = {
    title: config.title ?? '',
    link: config.link ?? '',
    style: config.style ?? STYLES[cardKind(config)][0],
    sound_controls: config.sound_controls ?? [...SOUND_CONTROLS],
    sleep_timer_minutes: (config.sleep_timer_minutes ?? SLEEP_MINUTES).map(String),
    layout: config.layout ?? 'auto',
    layout_breakpoint: config.layout_breakpoint ?? LAYOUT_BREAKPOINT,
    height_mode: typeof config.height === 'number' ? 'fixed' : config.max_height ? 'max' : 'auto',
    height_px: typeof config.height === 'number' ? config.height : config.max_height,
    quick_show:
      config.show_quick_access === undefined ? 'auto' : config.show_quick_access ? 'on' : 'off',
    quick_access_style: config.quick_access_style ?? 'grid',
    quick_access_count: config.quick_access_count,
  };
  for (const key of TOGGLES) data[key] = config[key] ?? onByDefault(config, key);
  // Hauptkarte: show_group: true behält den Knopf auch neben einer verbundenen Raum-Karte.
  data['keep_group'] = config.show_group === true;
  for (const name of COLORS) {
    const color = config.colors?.[name];
    data[customColorField(name)] = color !== undefined;
    data[colorField(name)] = toRgb(color ?? themeColors[name] ?? '#808080');
  }
  return data;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Überträgt geänderte Felder in die Konfiguration. Nur was sich ändert, wird angefasst: Alles
 * andere bleibt, wie es im YAML steht, auch unbekannte Schlüssel. Standardwerte entfallen.
 * Liefert `undefined`, solange eine Eingabe unvollständig ist, etwa „5“ auf dem Weg zu „560“.
 */
export function applyForm(
  config: CardConfig,
  value: FormData,
  themeColors: Partial<Record<ColorName, string>> = {},
): CardConfig | undefined {
  const before = toForm(config, themeColors);
  const next: CardConfig = { ...config };
  const set = <K extends keyof CardConfig>(
    key: K,
    entry: CardConfig[K] | undefined,
    standard?: unknown,
  ) => {
    if (entry === undefined || same(entry, standard)) delete next[key];
    else next[key] = entry as CardConfig[K];
  };
  const colors = { ...config.colors };

  for (const [key, entry] of Object.entries(value)) {
    if (same(entry, before[key])) continue;
    if (key.startsWith('custom:')) {
      const name = key.slice('custom:'.length) as ColorName;
      const start = toHex(value[colorField(name)] ?? before[colorField(name)]);
      if (entry && start) colors[name] = start;
      else delete colors[name];
      set('colors', Object.keys(colors).length ? colors : undefined);
    } else if (key.startsWith('color:')) {
      const name = key.slice('color:'.length) as ColorName;
      const color = toHex(entry);
      if (color && value[customColorField(name)]) set('colors', { ...colors, [name]: color });
    } else if ((TOGGLES as readonly string[]).includes(key)) {
      set(key as Toggle, Boolean(entry), onByDefault(config, key as Toggle));
    } else {
      switch (key) {
        case 'title':
          set('title', String(entry ?? ''), '');
          break;
        case 'link':
          set('link', String(entry ?? '').trim(), '');
          break;
        case 'style':
          set('style', entry as string, STYLES[cardKind(config)][0]);
          break;
        case 'sound_controls': {
          const chosen = (entry as SoundControl[]) ?? [];
          set(
            'sound_controls',
            SOUND_CONTROLS.filter((control) => chosen.includes(control)),
            SOUND_CONTROLS,
          );
          break;
        }
        case 'sleep_timer_minutes': {
          const minutes = [...new Set((entry as string[]).map(Number))].sort((a, b) => a - b);
          set('sleep_timer_minutes', minutes.length ? minutes : undefined, SLEEP_MINUTES);
          break;
        }
        case 'layout':
          set('layout', entry as CardConfig['layout'], 'auto');
          break;
        case 'layout_breakpoint':
          set('layout_breakpoint', entry as number | undefined, LAYOUT_BREAKPOINT);
          break;
        case 'height_mode':
        case 'height_px': {
          const mode = 'height_mode' in value ? value['height_mode'] : before['height_mode'];
          const pixels = (value['height_px'] ?? before['height_px'] ?? START_HEIGHT) as number;
          set('height', mode === 'fixed' ? pixels : undefined);
          set('max_height', mode === 'max' ? pixels : undefined);
          break;
        }
        case 'quick_show':
          set('show_quick_access', entry === 'on' ? true : entry === 'off' ? false : undefined);
          break;
        case 'quick_access_style':
          set('quick_access_style', entry as CardConfig['quick_access_style'], 'grid');
          break;
        case 'quick_access_count':
          set('quick_access_count', (entry as number | null) ?? undefined);
          break;
        case 'keep_group':
          if (cardKind(config) === 'main' && next.show_group !== false)
            set('show_group', entry ? true : undefined);
          break;
      }
    }
  }
  try {
    parseConfig(next);
    return next;
  } catch {
    return undefined;
  }
}

/** Räume in neuer Reihenfolge oder Zahl. Ohne Eintrag zeigt die Karte alle Sonos-Lautsprecher. */
export function setPlayers(config: CardConfig, ids: readonly string[]): CardConfig {
  const { entities, ...rest } = config;
  if (!ids.length) return rest;
  // Der Schlüssel behält seinen Platz im YAML.
  return entities ? { ...config, entities: [...ids] } : { ...rest, entities: [...ids] };
}

/** Eigener Name eines Raums, gespeichert an der Entitäts-ID. Leer: der Name aus Home Assistant. */
export function setName(config: CardConfig, id: string, text: string): CardConfig {
  const names = { ...config.names };
  const name = text.trim();
  if (name) names[id] = name;
  else delete names[id];
  if (Object.keys(names).length) return { ...config, names };
  const { names: before, ...rest } = config;
  return before ? rest : config;
}

export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const result = [...items];
  result.splice(to, 0, ...result.splice(from, 1));
  return result;
}

/** Favoriten des Schnellzugriffs: anhaken hängt hinten an, abwählen entfernt. */
export function toggleFavorite(chosen: readonly string[], id: string): string[] {
  return chosen.includes(id) ? chosen.filter((entry) => entry !== id) : [...chosen, id];
}

export function moveFavorite(chosen: readonly string[], id: string, step: -1 | 1): string[] {
  const from = chosen.indexOf(id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= chosen.length) return [...chosen];
  return moveItem(chosen, from, to);
}
