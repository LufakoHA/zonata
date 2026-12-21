// Muster für private Angaben. Eigene Datei, damit die Tests sie ohne Git und Dateisystem prüfen.

// Ein Hostname endet auf eine lokale Domäne. Folgt danach noch eine Dateiendung wie bei
// „settings.local.json“ oder „.env.local.example“, ist es ein Dateiname und kein Hostname.
const LOCAL_DOMAINS = String.raw`(?:local|lan|fritz\.box|home\.arpa|internal|duckdns\.org|nabu\.casa)`;

export const patterns = {
  'private IP': /\b(?:10\.\d{1,3}|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}\b/i,
  Hostname: new RegExp(String.raw`\b[a-z0-9-]+\.${LOCAL_DOMAINS}\b(?!\.[a-z0-9])`, 'i'),
  Laufwerkspfad: /(?<![a-z0-9])[a-z]:[\\/](?![\\/])\w|\/(?:home|Users)\/\w/i,
  'E-Mail-Adresse':
    /\b[\w.+-]+@(?!users\.noreply\.github\.com|github\.com(?![\w.-])|anthropic\.com)[\w-]+\.[a-z]{2,}\b/i,
};

/** Liefert die Arten privater Angaben, die in einer Zeile vorkommen. */
export function findPrivate(line, list = patterns) {
  return Object.entries(list)
    .filter(([, pattern]) => pattern.test(line))
    .map(([name]) => name);
}
