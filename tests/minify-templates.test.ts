import { describe, expect, it } from 'vitest';
import { minifyCss, minifyTemplates } from '../scripts/minify-templates';

describe('Vorlagen kürzen', () => {
  it('kürzt CSS, ohne Rechnungen und Selektoren zu verändern', () => {
    const css = `
      /* Hinweis */
      .a > :not(.b, .c) .d:hover {
        width: calc(100% - (2 * var(--_x)) + 4px);
        content: attr(data-text) / '';
      }

      @container zonata (min-width: 300px) {
        .e { color: red; }
      }`;
    expect(minifyCss(css).trim()).toBe(
      ".a > :not(.b,.c) .d:hover{width:calc(100% - (2 * var(--_x)) + 4px);content:attr(data-text) / ''}" +
        '@container zonata (min-width:300px){.e{color:red}}',
    );
  });

  it('kürzt nur feste Teile von Vorlagen, auch in verschachtelten Ausdrücken', () => {
    const code = [
      'const text = `bleibt',
      '  so`;',
      'const view = html`<p',
      '    class=${a}>',
      '    Hallo  Welt ${list.map((x) => html`<i>',
      '      ${x}</i>`)}',
      '  </p>`;',
    ].join('\n');
    expect(minifyTemplates(code)).toBe(
      [
        'const text = `bleibt',
        '  so`;',
        'const view = html`<p class=${a}> Hallo  Welt ${list.map((x) => html`<i> ${x}</i>`)} </p>`;',
      ].join('\n'),
    );
  });
});
