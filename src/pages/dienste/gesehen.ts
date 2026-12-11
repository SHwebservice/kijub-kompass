import { useCallback, useEffect, useState } from 'react';
import { holeDiensteGesehen, merkeDiensteGesehen } from '../../treffs/api';

export interface DiensteGesehen {
  /** Zeitpunkt, bis zu dem die eigenen Einteilungen gesehen sind (null = noch nicht geladen oder erster Besuch). */
  seit: string | null;
  /** „Gesehen“: merkt sich jetzt; danach gilt nichts mehr als neu. */
  gesehen: () => Promise<void>;
}

/**
 * „Neu für dich seit deinem letzten Besuch“ bei den eigenen Diensten. Eine Einteilung gilt als neu, bis die Person „Gesehen“ antippt –
 * sie verschwindet also nicht schon beim nächsten Öffnen, wenn man sie gar nicht bemerkt hat. Beim allerersten Besuch (noch kein Stand)
 * wird einmal ein Ausgangspunkt gemerkt, damit nicht alle bisherigen Dienste als neu erscheinen.
 */
export function useDiensteGesehen(personId: string | undefined): DiensteGesehen {
  const [seit, setSeit] = useState<string | null>(null);
  useEffect(() => {
    if (!personId) return;
    let aktuell = true;
    void (async () => {
      try {
        const stand = (await holeDiensteGesehen(personId)) ?? null;
        if (stand === null) await merkeDiensteGesehen(personId);         // erster Besuch: Ausgangspunkt
        else if (aktuell) setSeit(stand);
      } catch { /* ohne Stand gibt es eben keine Markierung */ }
    })();
    return () => { aktuell = false; };
  }, [personId]);

  const gesehen = useCallback(async () => {
    if (!personId) return;
    await merkeDiensteGesehen(personId);
    setSeit(new Date().toISOString());
  }, [personId]);

  return { seit, gesehen };
}
