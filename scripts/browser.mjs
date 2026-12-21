import { chromium, webkit } from 'playwright-core';

/** `-- webkit` prüft mit der Technik von Safari (iPhone, iPad), sonst im installierten Chrome. */
export const ENGINE = process.argv.includes('webkit') ? 'webkit' : 'chrome';

export async function launch() {
  if (ENGINE === 'chrome') return chromium.launch({ channel: 'chrome' });
  try {
    return await webkit.launch();
  } catch (error) {
    if (!/Executable doesn't exist/.test(error.message)) throw error;
    console.error('WebKit fehlt. Einmal laden mit: npx playwright-core install webkit');
    return process.exit(1);
  }
}
