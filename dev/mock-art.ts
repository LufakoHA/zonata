import type { Plugin } from 'vite';

/**
 * Erfundene Cover für die Vorschau. Sie kommen wie bei Home Assistant als relative Adresse
 * (`/mock-art/4338ca-ec4899.svg`), denn die Karte lässt keine data:-Adressen zu.
 */
export const artPath = (from: string, to: string) =>
  `/mock-art/${from.replace('#', '')}-${to.replace('#', '')}.svg`;

const PATH = /^\/mock-art\/([0-9a-f]{6})-([0-9a-f]{6})\.svg$/;

function artSvg(from: string, to: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#${from}"/><stop offset="1" stop-color="#${to}"/></linearGradient></defs><path fill="url(#g)" d="M0 0h300v300H0z"/><circle cx="150" cy="150" r="80" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3"/><circle cx="150" cy="150" r="14" fill="#fff" fill-opacity=".8"/></svg>`;
}

/** Ein Bild, das sich nicht anzeigen lässt. Ohne 404, das stünde als Fehler in der Konsole. */
export const BROKEN_ART = '/mock-art/defekt.svg';

/** Liefert die Cover im Vorschauserver aus. */
export function mockArt(): Plugin {
  return {
    name: 'zonata-mock-art',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = request.url?.split('?')[0] ?? '';
        if (!path.startsWith('/mock-art/')) return next();
        const match = PATH.exec(path);
        const broken = path === BROKEN_ART;
        response.statusCode = match || broken ? 200 : 404;
        response.setHeader('Content-Type', match || broken ? 'image/svg+xml' : 'text/plain');
        response.end(match ? artSvg(match[1]!, match[2]!) : broken ? 'defekt' : 'nicht gefunden');
      });
    },
  };
}
