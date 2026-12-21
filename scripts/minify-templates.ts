import ts from 'typescript';
import type { Plugin } from 'vite';

/** Kürzt CSS: Kommentare und Leerraum. Rechenzeichen in `calc()` behalten ihre Leerzeichen. */
export const minifyCss = (text: string): string =>
  text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/ ?([{};,]) ?/g, '$1')
    .replace(/: /g, ':')
    .replace(/;}/g, '}');

/** Kürzt HTML: Ein Umbruch mit Einrückung wirkt im Browser wie ein Leerzeichen. */
export const minifyHtml = (text: string): string => text.replace(/\s*\n\s*/g, ' ');

/**
 * Der Bündler lässt den Inhalt von Vorlagen stehen, wie er im Quelltext steht. Dieser Schritt
 * kürzt nur die festen Teile von css`…` und html`…`, eingesetzte Ausdrücke bleiben unberührt.
 */
export function minifyTemplates(code: string): string {
  const source = ts.createSourceFile('file.ts', code, ts.ScriptTarget.Latest, true);
  const edits: { start: number; end: number; text: string }[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isTaggedTemplateExpression(node)) {
      const tag = node.tag.getText(source);
      const minify = tag === 'css' ? minifyCss : /^(html|svg)$/.test(tag) ? minifyHtml : undefined;
      const { template } = node;
      const parts = ts.isNoSubstitutionTemplateLiteral(template)
        ? [template]
        : [template.head, ...template.templateSpans.map((span) => span.literal)];
      for (const part of minify ? parts : []) {
        // Anfang ist ` oder }, das Ende ist ` oder ${.
        const start = part.getStart(source) + 1;
        const end = part.end - (/\$\{$/.test(part.getText(source)) ? 2 : 1);
        edits.push({ start, end, text: minify!(code.slice(start, end)) });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return edits
    .sort((a, b) => b.start - a.start)
    .reduce((text, edit) => text.slice(0, edit.start) + edit.text + text.slice(edit.end), code);
}

export const minifyTemplatesPlugin = (): Plugin => ({
  name: 'minify-templates',
  // Auch für die Browserprüfungen (Modus „check“), damit sie den ausgelieferten Stand prüfen.
  apply: (_config, { command, mode }) => command === 'build' || mode === 'check',
  enforce: 'pre',
  transform(code, id) {
    if (!/[\\/]src[\\/].*\.ts$/.test(id) || !/\b(?:css|html|svg)`/.test(code)) return null;
    return { code: minifyTemplates(code), map: null };
  },
});
