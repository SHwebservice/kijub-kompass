import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLaden } from '../lib/laden';
import { offeneBewerbungen } from '../freizeiten/api';
import { Alert, Card, EmptyState, PageHeader, Spinner } from '../components/ui';
import { BewerbungEintrag, type Entscheidung } from './freizeiten/BewerbungEintrag';
import { BewerbungenZeitraum, BewerbungsFrist } from './BewerbungenZeitraum';

/**
 * Freizeitenkoordination: offene Bewerbungen für Freizeiten annehmen (mit Rolle: TeamerIn oder Leitung) oder ablehnen,
 * Bewerbungen für Ferienzeiten einer Freizeit zuordnen und die Bewerbungsfrist einstellen.
 */
export function Bewerbungen() {
  const liste = useLaden(() => offeneBewerbungen(), 'offene-bewerbungen');
  const [meldung, setMeldung] = useState<Entscheidung | null>(null);

  function entschieden(e: Entscheidung) {
    setMeldung(e);
    if (e.ton === 'success') liste.neuLaden();
  }

  return (
    <>
      <p><Link to="/freizeiten">← Freizeiten</Link></p>
      <PageHeader titel="Bewerbungen" />
      {liste.fehler && <Alert ton="error">{liste.fehler}</Alert>}
      {meldung && <Alert ton={meldung.ton}>{meldung.text}</Alert>}
      <div className="stack">
      <Card>
      <h2>Bewerbungen für Freizeiten</h2>
      {liste.laedt && <Spinner />}
      {!liste.laedt && liste.daten?.length === 0 && <EmptyState icon="📭" titel="Keine offenen Bewerbungen" />}
      <ul className="list" aria-label="Bewerbungen für Freizeiten">
        {(liste.daten ?? []).map((b) => <BewerbungEintrag key={b.id} b={b} onEntschieden={entschieden} />)}
      </ul>
      </Card>
      <BewerbungenZeitraum />
      <BewerbungsFrist />
      </div>
    </>
  );
}
