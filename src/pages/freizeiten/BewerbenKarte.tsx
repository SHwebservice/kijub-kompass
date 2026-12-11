import { useState } from 'react';
import { useAuth } from '../../lib/auth-kontext';
import { useLaden } from '../../lib/laden';
import { fehlerText } from '../../lib/fehler';
import { sendePush } from '../../mitteilungen/senden';
import { bewerben, bewerbungZurueckziehen, holeVorlaufTage, meineBewerbungen, type FreizeitDetailDaten } from '../../freizeiten/api';
import { darfBeworbenWerden, heuteIso, phase } from '../../freizeiten/logik';
import { Alert, Button, Card } from '../../components/ui';

/**
 * In der Freizeit selbst: Bewerbende, die (noch) nicht im Team sind, bewerben sich hier direkt oder sehen den Stand ihrer Bewerbung.
 * Erscheint nur, wenn es etwas zu zeigen gibt (nicht bei vergangenen oder abgesagten Freizeiten ohne eigene Bewerbung).
 */
export function BewerbenKarte({ freizeit: f }: { freizeit: FreizeitDetailDaten }) {
  const { ich } = useAuth();
  const bewerbungen = useLaden(meineBewerbungen, 'meine-bewerbungen');
  const vorlauf = useLaden(holeVorlaufTage, 'vorlauf');
  const [offen, setOffen] = useState(false);
  const [notiz, setNotiz] = useState('');
  const [arbeitet, setArbeitet] = useState(false);
  const [meldung, setMeldung] = useState<{ ton: 'success' | 'error'; text: string } | null>(null);

  if (!ich || bewerbungen.laedt || vorlauf.laedt) return null;
  const status = (bewerbungen.daten ?? []).find((b) => b.freizeit_id === f.id)?.status;
  const heute = heuteIso();
  const moeglich = darfBeworbenWerden(f, heute, vorlauf.daten ?? 7);
  const kommend = f.status === 'geplant' && phase(f, heute) === 'kommend';

  async function absenden() {
    if (!ich) return;
    setArbeitet(true); setMeldung(null);
    try {
      await bewerben(f.id, ich.id, notiz);
      sendePush('bewerbung', f.id);
      setMeldung({ ton: 'success', text: 'Deine Bewerbung ist eingegangen. Die Freizeitenkoordination meldet sich.' });
      setOffen(false); setNotiz('');
      bewerbungen.neuLaden();
    } catch (e) {
      setMeldung({ ton: 'error', text: fehlerText(e, 'Die Bewerbung konnte nicht gesendet werden.') });
    } finally { setArbeitet(false); }
  }

  async function zurueckziehen() {
    if (!ich || !window.confirm(`Bewerbung für „${f.name}" zurückziehen?`)) return;
    setArbeitet(true); setMeldung(null);
    try {
      await bewerbungZurueckziehen(f.id, ich.id);
      setMeldung({ ton: 'success', text: 'Die Bewerbung wurde zurückgezogen.' });
      bewerbungen.neuLaden();
    } catch (e) { setMeldung({ ton: 'error', text: fehlerText(e) }); } finally { setArbeitet(false); }
  }

  if (!status && !kommend && !meldung) return null;

  return (
    <Card>
      <h2>Bewerbung</h2>
      {(bewerbungen.fehler ?? vorlauf.fehler) && <Alert ton="error">{bewerbungen.fehler ?? vorlauf.fehler}</Alert>}
      {meldung && <Alert ton={meldung.ton}>{meldung.text}</Alert>}

      {status === 'offen' && (
        <div className="row">
          <p style={{ flex: 1 }}>Du hast dich beworben. Die Bewerbung wartet auf eine Entscheidung.</p>
          <Button klein laedt={arbeitet} onClick={() => void zurueckziehen()}>Zurückziehen</Button>
        </div>
      )}
      {status === 'abgelehnt' && <p>Deine Bewerbung für diese Freizeit wurde leider abgelehnt.</p>}
      {status === 'angenommen' && <p>Deine Bewerbung wurde angenommen.</p>}

      {!status && moeglich && !offen && (
        <div className="row">
          <p style={{ flex: 1 }}>Du möchtest bei dieser Freizeit mitmachen?</p>
          <Button variante="primary" onClick={() => { setOffen(true); setMeldung(null); }}>Bewerben</Button>
        </div>
      )}
      {!status && moeglich && offen && (
        <>
          <div className="field">
            <label className="field__label" htmlFor="bewerbung-notiz-detail">Nachricht an die Koordination (optional)</label>
            <textarea id="bewerbung-notiz-detail" className="input" rows={3} maxLength={2000} value={notiz} onChange={(e) => setNotiz(e.target.value)}
              placeholder="z. B. Verfügbarkeit, Erfahrung" style={{ padding: 'var(--space-3)' }} />
          </div>
          <div className="row">
            <Button variante="primary" laedt={arbeitet} onClick={() => void absenden()}>Bewerbung senden</Button>
            <Button onClick={() => { setOffen(false); setNotiz(''); }}>Abbrechen</Button>
          </div>
        </>
      )}
      {!status && !moeglich && kommend && (
        <p className="field__hint">{f.bewerbung_offen === false
          ? 'Diese Freizeit ist voll – Bewerbungen sind nicht mehr möglich.'
          : 'Für diese Freizeit ist die Bewerbungsfrist abgelaufen.'}</p>
      )}
    </Card>
  );
}
