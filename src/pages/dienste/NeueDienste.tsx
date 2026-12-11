import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatKurz } from '../../freizeiten/logik';
import { dienstZeit } from '../../treffs/dienstplan';
import type { MeinDienst } from '../../treffs/api';
import { Button } from '../../components/ui';

interface Props {
  /** Die neuen Einteilungen (bereits gefiltert), nach Datum */
  dienste: MeinDienst[];
  /** Treff-Namen mit anzeigen (auf „Meine Dienste“, über mehrere Treffs) */
  mitTreff?: boolean;
  /** Tag im Dienstplan öffnen; ohne Angabe führt ein Link zum Dienstplan des Treffs */
  tagOeffnen?: (datum: string) => void;
  gesehen: () => Promise<void>;
}

/**
 * Hinweis „Neu für dich seit deinem letzten Besuch“: die neuen eigenen Einteilungen als antippbare Tage und „Gesehen“.
 * Er bleibt stehen, bis „Gesehen“ angetippt wird.
 */
export function NeueDienste({ dienste, mitTreff = false, tagOeffnen, gesehen }: Props) {
  const [arbeitet, setArbeitet] = useState(false);
  if (dienste.length === 0) return null;
  const text = (d: MeinDienst) => `${formatKurz(d.datum)}${dienstZeit(d) ? ` ${dienstZeit(d)}` : ''}${d.ist_sonder ? ` (Sonderdienst${d.bezeichnung ? ` ${d.bezeichnung}` : ''})` : ''}${mitTreff ? ` · ${d.treff_name}` : ''}`;

  return (
    <section className="neue-dienste" aria-label="Neue Einteilungen">
      <p className="neue-dienste__titel">
        <span aria-hidden="true">🔔 </span>
        <strong>{dienste.length === 1 ? 'Neu für dich' : `${dienste.length} neue Einteilungen für dich`}</strong> seit deinem letzten Besuch:
      </p>
      <ul className="neue-dienste__liste">
        {dienste.map((d) => (
          <li key={d.id}>
            {tagOeffnen
              ? <button type="button" className="neue-dienste__tag" onClick={() => tagOeffnen(d.datum)}>{text(d)}</button>
              : <Link className="neue-dienste__tag" to={`/treffs/${d.treff_id}/dienstplan?datum=${d.datum}`}>{text(d)}</Link>}
          </li>
        ))}
      </ul>
      <Button klein laedt={arbeitet} onClick={() => { setArbeitet(true); void gesehen().finally(() => setArbeitet(false)); }}>Gesehen</Button>
    </section>
  );
}
