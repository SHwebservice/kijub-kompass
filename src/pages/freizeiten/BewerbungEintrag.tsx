import { useState } from 'react';
import { Link } from 'react-router-dom';
import { fehlerText } from '../../lib/fehler';
import { bewerbungAblehnen, bewerbungAnnehmen, type OffeneBewerbung } from '../../freizeiten/api';
import { sendePush } from '../../mitteilungen/senden';
import { formatDatum, zeitraumText } from '../../freizeiten/logik';
import { Badge, Button } from '../../components/ui';

export type Entscheidung = { ton: 'success' | 'error'; text: string };

/**
 * Eine offene Bewerbung mit Rollenwahl, „Annehmen“ und „Ablehnen“ – auf der Seite *Bewerbungen* und im Team-Reiter der Freizeit.
 * mitFreizeit: Name und Zeitraum der Freizeit zeigen (in der Freizeit selbst überflüssig).
 */
export function BewerbungEintrag({ b, mitFreizeit = true, onEntschieden }: {
  b: OffeneBewerbung; mitFreizeit?: boolean; onEntschieden: (ergebnis: Entscheidung) => void;
}) {
  const [rolle, setRolle] = useState<'teamer' | 'leitung'>('teamer');
  const [arbeitet, setArbeitet] = useState(false);
  const name = `${b.person.vorname} ${b.person.nachname}`;

  async function entscheiden(annehmen: boolean) {
    setArbeitet(true);
    try {
      await (annehmen ? bewerbungAnnehmen(b.id, rolle) : bewerbungAblehnen(b.id));
      if (annehmen) sendePush('bewerbung_angenommen', b.id);          // die Person erfährt, dass sie dabei ist (Absage bewusst ohne Mitteilung)
      onEntschieden({ ton: 'success', text: annehmen ? (rolle === 'leitung' ? `${name} ist jetzt Leitung.` : `${name} ist jetzt im Team.`) : `Die Bewerbung von ${name} wurde abgelehnt.` });
    } catch (e) {
      onEntschieden({ ton: 'error', text: fehlerText(e) });
    } finally { setArbeitet(false); }
  }

  return (
    <li className="list__item">
      <div className="list__main">
        <div className="list__title">{name}</div>
        <div className="list__meta">
          {mitFreizeit && <Link to={`/freizeiten/${b.freizeit.id}`}>{b.freizeit.name}</Link>}
          {mitFreizeit && <span>{zeitraumText(b.freizeit.start_datum, b.freizeit.ende_datum)}</span>}
          <Badge>{b.person.kategorie}</Badge>
          <span>eingegangen {formatDatum(b.created_at.slice(0, 10))}</span>
        </div>
        {b.notiz && <div className="list__meta" style={{ whiteSpace: 'pre-line' }}>„{b.notiz}"</div>}
      </div>
      <div className="row" style={{ gap: 'var(--space-2)' }}>
        <select aria-label={`Rolle für ${name}`} className="input" style={{ width: 'auto', minHeight: 36 }} value={rolle} disabled={arbeitet}
          onChange={(e) => setRolle(e.target.value as 'teamer' | 'leitung')}>
          <option value="teamer">TeamerIn</option>
          <option value="leitung">Leitung</option>
        </select>
        <Button klein variante="primary" laedt={arbeitet} onClick={() => void entscheiden(true)}>Annehmen</Button>
        <Button klein disabled={arbeitet} onClick={() => void entscheiden(false)}>Ablehnen</Button>
      </div>
    </li>
  );
}
