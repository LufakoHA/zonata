import {
  COLORS,
  MAX_HEIGHT,
  MAX_QUICK,
  MAX_SLEEP_MINUTES,
  MIN_HEIGHT,
  SOUND_CONTROLS,
  STYLES,
} from '../config';
import type { TextKey, Translate } from '../localize';
import type { CardKind } from '../types';
import { colorField, customColorField, type FormData } from './model';

/** Eintrag eines `ha-form`-Schemas, soweit der Editor ihn nutzt. */
export interface FormField {
  name: string;
  /** Auswahl ohne Löschen-Knopf: Es gilt immer genau ein Wert. */
  required?: boolean;
  type?: 'grid';
  schema?: FormField[];
  selector?: Record<string, unknown>;
}

export type Group =
  'link' | 'rooms' | 'areas' | 'favorites' | 'sound' | 'sleep' | 'appearance' | 'colors';
/** Gruppen im Editor je Karte. Die erste steht offen. */
export const EDITOR_GROUPS: Record<CardKind, readonly Group[]> = {
  main: ['rooms', 'areas', 'favorites', 'sound', 'sleep', 'appearance', 'colors', 'link'],
  rooms: ['link', 'rooms', 'appearance', 'colors'],
  favorites: ['link', 'favorites', 'appearance', 'colors'],
};

const SLEEP_CHOICES = [5, 10, 15, 20, 30, 45, 60, 90, 120];
const toggle = (name: string): FormField => ({ name, selector: { boolean: {} } });
const pixels = (name: string, min: number): FormField => ({
  name,
  selector: { number: { min, max: MAX_HEIGHT, step: 1, mode: 'box', unit_of_measurement: 'px' } },
});

/** Auswahl eines weiteren Players. `players` stehen schon in der Liste. */
export const addPlayerSchema = (players: readonly string[]): FormField[] => [
  {
    name: 'add_player',
    selector: { entity: { filter: [{ domain: 'media_player' }], exclude_entities: [...players] } },
  },
];

/** Felder einer Gruppe. Räume und Favoriten zeichnet der Editor selbst. */
export function groupSchema(
  group: Group,
  data: FormData,
  t: Translate,
  kind: CardKind = 'main',
): FormField[] {
  const choice = (
    name: string,
    prefix: string,
    values: readonly string[],
    more: Record<string, unknown>,
  ) => ({
    name,
    ...(more.multiple ? {} : { required: true }),
    selector: {
      select: {
        options: values.map((value) => ({ value, label: t(`${prefix}${value}` as TextKey) })),
        ...more,
      },
    },
  });
  const title = { name: 'title', selector: { text: {} } };
  const count = {
    name: 'quick_access_count',
    selector: { number: { min: 1, max: MAX_QUICK, step: 1, mode: 'box' } },
  };
  if (kind !== 'main' && group === 'appearance') {
    return [
      choice('style', 'ed_kind_', STYLES[kind], { mode: 'dropdown' }),
      ...(kind === 'favorites' ? [title] : []),
      ...(kind === 'rooms' ? [toggle('show_group')] : []),
      ...(data['style'] === 'list'
        ? [title, toggle('collapsed'), toggle('show_pause_all'), toggle('show_model')]
        : []),
      toggle('marquee'),
    ];
  }
  if (kind === 'rooms' && group === 'rooms') return [];
  if (kind === 'favorites' && group === 'favorites') {
    return [toggle('show_favorite_images'), toggle('show_names'), count];
  }
  switch (group) {
    case 'link':
      return [{ name: 'link', selector: { text: {} } }];
    case 'rooms':
      return [title];
    case 'areas':
      return [
        toggle('show_rooms'),
        toggle('show_favorites'),
        toggle('show_group'),
        // Nur sinnvoll, solange der Knopf an ist: behält ihn neben einer verbundenen Raum-Karte.
        ...(data['show_group'] ? [toggle('keep_group')] : []),
        toggle('show_sound'),
        toggle('show_sleep_timer'),
      ];
    case 'favorites':
      return [
        toggle('show_favorite_images'),
        toggle('show_names'),
        choice('quick_show', 'ed_quick_show_', ['auto', 'on', 'off'], { mode: 'dropdown' }),
        choice('quick_access_style', 'ed_style_', ['grid', 'row', 'off'], { mode: 'dropdown' }),
        count,
      ];
    case 'sound':
      return [choice('sound_controls', 'eq_', SOUND_CONTROLS, { multiple: true, mode: 'list' })];
    case 'sleep': {
      const chosen = (data['sleep_timer_minutes'] as string[]).map(Number);
      const values = [...new Set([...SLEEP_CHOICES, ...chosen])]
        .filter((minutes) => minutes <= MAX_SLEEP_MINUTES)
        .sort((a, b) => a - b);
      return [
        {
          name: 'sleep_timer_minutes',
          selector: {
            select: {
              multiple: true,
              mode: 'list',
              options: values.map((minutes) => ({
                value: String(minutes),
                label: t('sleep_minutes', { minutes }),
              })),
            },
          },
        },
      ];
    }
    case 'appearance':
      return [
        choice('layout', 'ed_layout_', ['auto', 'full', 'medium', 'mini'], { mode: 'dropdown' }),
        ...(data['layout'] === 'auto' ? [pixels('layout_breakpoint', 200)] : []),
        choice('height_mode', 'ed_height_', ['auto', 'fixed', 'max'], { mode: 'dropdown' }),
        ...(data['height_mode'] === 'auto' ? [] : [pixels('height_px', MIN_HEIGHT)]),
        toggle('show_model'),
        toggle('marquee'),
      ];
    case 'colors':
      return COLORS.map((name) => ({
        name: '',
        type: 'grid' as const,
        schema: [
          toggle(customColorField(name)),
          ...(data[customColorField(name)]
            ? [{ name: colorField(name), selector: { color_rgb: {} } }]
            : []),
        ],
      }));
  }
}
