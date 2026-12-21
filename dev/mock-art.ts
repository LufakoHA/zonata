import type { Plugin } from 'vite';

/**
 * Erfundene Cover für die Vorschau. Sie kommen wie bei Home Assistant als relative Adresse
 * (`/mock-art/4338ca-ec4899.svg`), denn die Karte lässt keine data:-Adressen zu.
 */
export const artPath = (from: string, to: string, size?: [number, number]) =>
  `/mock-art/${from.replace('#', '')}-${to.replace('#', '')}${size ? `-${size[0]}x${size[1]}` : ''}.svg`;

const PATH = /^\/mock-art\/([0-9a-f]{6})-([0-9a-f]{6})(?:-(\d{2,4})x(\d{2,4}))?\.svg$/;

/** Quadratisch 300 × 300 oder in der angegebenen Größe, etwa als Querformat wie manche Playlist-Bilder. */
function artSvg(from: string, to: string, width = 300, height = 300): string {
  const x = width / 2;
  const y = height / 2;
  const r = Math.min(width, height) * 0.27;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#${from}"/><stop offset="1" stop-color="#${to}"/></linearGradient></defs><path fill="url(#g)" d="M0 0h${width}v${height}H0z"/><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3"/><circle cx="${x}" cy="${y}" r="${r / 6}" fill="#fff" fill-opacity=".8"/></svg>`;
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
        response.end(
          match
            ? artSvg(match[1]!, match[2]!, Number(match[3] ?? 300), Number(match[4] ?? 300))
            : broken
              ? 'defekt'
              : 'nicht gefunden',
        );
      });
    },
  };
}
