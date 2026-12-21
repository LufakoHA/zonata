/** Teil von Home Assistant, der eigene Karten mit HA-Bausteinen versorgt. */
interface CardHelpers {
  createCardElement: (config: Record<string, unknown>) => HTMLElement;
}

/**
 * Sorgt dafür, dass `ha-form` vorhanden ist. Home Assistant lädt es erst mit dem ersten
 * eingebauten Editor; der Umweg über die Entitäten-Karte stößt das an.
 */
export async function loadHaForm(): Promise<void> {
  if (customElements.get('ha-form')) return;
  const load = (window as { loadCardHelpers?: () => Promise<CardHelpers> }).loadCardHelpers;
  if (!load) return;
  try {
    const helpers = await load();
    const card = helpers.createCardElement({ type: 'entities', entities: [] });
    await customElements.whenDefined('hui-entities-card');
    const type = (customElements.get('hui-entities-card') ?? card.constructor) as {
      getConfigElement?: () => Promise<HTMLElement>;
    };
    await type.getConfigElement?.();
  } catch {
    // Ohne ha-form zeigt der Editor einen Hinweis; das YAML bleibt bearbeitbar.
  }
}
