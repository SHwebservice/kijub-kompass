import { describe, it, expect, vi, beforeEach } from 'vitest';
import { axeVerstoesse } from '../../test-a11y';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../../freizeiten/api';
import { sendePush } from '../../mitteilungen/senden';
import { FreizeitenListe } from './FreizeitenListe';
import { renderMitAuth } from '../../test-utils';
import { freizeit, inTagen } from '../../test-daten';
import * as heuteApi from '../../heute/api';
import * as checklisteApi from '../../checkliste/api';
import { leererStand } from '../../test-heute';

vi.mock('../../freizeiten/api');
vi.mock('../../heute/api');
vi.mock('../../checkliste/api');

const liste = [
  freizeit({ id: 'meine', name: 'Meine Sommerfreizeit', ferienzeitraum: 'sommer', ferienwoche: 1, ort_name: 'Mörscher Au' }),
  freizeit({ id: 'fremd', name: 'Fremde Freizeit', ferienzeitraum: 'sommer', ferienwoche: 2, start_datum: inTagen(40), ende_datum: inTagen(44) }),
  freizeit({ id: 'bald', name: 'Zu kurzfristig', start_datum: inTagen(3), ende_datum: inTagen(7) }),
  freizeit({ id: 'abgesagt', name: 'Abgesagte Freizeit', status: 'abgesagt', start_datum: inTagen(50), ende_datum: inTagen(54) }),
  freizeit({ id: 'alt', name: 'Alte Freizeit', start_datum: inTagen(-40), ende_datum: inTagen(-36) }),
  freizeit({ id: 'laeuft', name: 'Laufende Freizeit', start_datum: inTagen(-1), ende_datum: inTagen(2) }),
];

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(api.listeFreizeiten).mockResolvedValue(liste);
  vi.mocked(api.meineBewerbungen).mockResolvedValue([]);
  vi.mocked(api.holeVorlaufTage).mockResolvedValue(7);
  vi.mocked(api.bewerben).mockResolvedValue(undefined);
  vi.mocked(api.bewerbungZurueckziehen).mockResolvedValue(undefined);
  vi.mocked(api.meineZeitraumBewerbungen).mockResolvedValue([]);
  vi.mocked(heuteApi.ladeHeute).mockResolvedValue(leererStand());
  vi.mocked(checklisteApi.ladeCheckliste).mockResolvedValue([]);
});

const teamerMitZuordnung = { freizeiten: [{ freizeit_id: 'meine', rolle: 'teamer' as const }, { freizeit_id: 'alt', rolle: 'teamer' as const }] };

describe('Freizeiten-Liste: Teamer mit Zuordnung', () => {
  it('zeigt zuerst nur die eigenen, kommenden Freizeiten mit Rolle', async () => {
    renderMitAuth(<FreizeitenListe />, teamerMitZuordnung);
    expect(await screen.findByText('Meine Sommerfreizeit')).toBeInTheDocument();
    expect(screen.queryByText('Fremde Freizeit')).not.toBeInTheDocument();
    expect(screen.queryByText('Alte Freizeit')).not.toBeInTheDocument();
    expect(screen.getByText('Team')).toBeInTheDocument();
    expect(screen.getByText('Mörscher Au')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Sommer' })).toBeInTheDocument();
  });

  it('jede Freizeit hat ihren Farbstreifen; eine gewählte Farbe geht vor', async () => {
    vi.mocked(api.listeFreizeiten).mockResolvedValue([{ ...liste[0]!, farbe: 'petrol' }, ...liste.slice(1)]);
    renderMitAuth(<FreizeitenListe />, teamerMitZuordnung);
    const eintrag = (await screen.findByText('Meine Sommerfreizeit')).closest('li')!;
    expect(eintrag).toHaveClass('fz-streifen');
    expect(eintrag.style.getPropertyValue('--fz-farbe')).toBe('#2C7DA0');
  });

  it('die Reiter: Meine, Alle kommenden, Vergangene', async () => {
    renderMitAuth(<FreizeitenListe />, teamerMitZuordnung);
    await screen.findByText('Meine Sommerfreizeit');
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Meine', 'Alle kommenden', 'Vergangene']);
    await userEvent.click(screen.getByRole('tab', { name: 'Vergangene' }));
    expect(screen.getByText('Alte Freizeit')).toBeInTheDocument();
    expect(screen.queryByText('Meine Sommerfreizeit')).not.toBeInTheDocument();
  });

  it('Alle kommenden: Bewerben nur, wo es erlaubt ist (nicht zu kurzfristig, nicht abgesagt, nicht schon im Team)', async () => {
    renderMitAuth(<FreizeitenListe />, teamerMitZuordnung);
    await userEvent.click(await screen.findByRole('tab', { name: 'Alle kommenden' }));
    const zeile = (name: string) => screen.getByText(name).closest('li')!;
    expect(within(zeile('Fremde Freizeit')).getByRole('button', { name: 'Bewerben' })).toBeInTheDocument();
    expect(within(zeile('Zu kurzfristig')).queryByRole('button', { name: 'Bewerben' })).not.toBeInTheDocument();
    expect(within(zeile('Abgesagte Freizeit')).queryByRole('button', { name: 'Bewerben' })).not.toBeInTheDocument();
    expect(within(zeile('Abgesagte Freizeit')).getByText('Abgesagt')).toBeInTheDocument();
    expect(within(zeile('Meine Sommerfreizeit')).queryByRole('button', { name: 'Bewerben' })).not.toBeInTheDocument();
    expect(within(zeile('Laufende Freizeit')).getByText('Läuft')).toBeInTheDocument();
    expect(within(zeile('Zu kurzfristig')).getByText(/Startet in 3 Tagen/)).toBeInTheDocument();
  });

  it('bewirbt sich mit Nachricht', async () => {
    renderMitAuth(<FreizeitenListe />, teamerMitZuordnung);
    await userEvent.click(await screen.findByRole('tab', { name: 'Alle kommenden' }));
    await userEvent.click(within(screen.getByText('Fremde Freizeit').closest('li')!).getByRole('button', { name: 'Bewerben' }));
    await userEvent.type(screen.getByLabelText(/Nachricht an die Koordination/), 'Gern in Woche 2');
    await userEvent.click(screen.getByRole('button', { name: 'Bewerbung senden' }));
    expect(api.bewerben).toHaveBeenCalledWith('fremd', 'ich', 'Gern in Woche 2');
    expect(sendePush).toHaveBeenCalledWith('bewerbung', 'fremd');                   // die Koordination erfährt von der Bewerbung
    expect(await screen.findByText(/Bewerbung für „Fremde Freizeit" ist eingegangen/)).toBeInTheDocument();
  });

  it('zeigt Fehler der Bewerbung verständlich', async () => {
    vi.mocked(api.bewerben).mockRejectedValue({ code: '23505', message: 'duplicate key' });      // misslungene Bewerbung: keine Mitteilung
    renderMitAuth(<FreizeitenListe />, teamerMitZuordnung);
    await userEvent.click(await screen.findByRole('tab', { name: 'Alle kommenden' }));
    await userEvent.click(within(screen.getByText('Fremde Freizeit').closest('li')!).getByRole('button', { name: 'Bewerben' }));
    await userEvent.click(screen.getByRole('button', { name: 'Bewerbung senden' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Das gibt es schon.');
  });

  it('offene Bewerbung: Badge und Zurückziehen mit Rückfrage; keine zweite Bewerbung möglich', async () => {
    vi.mocked(api.meineBewerbungen).mockResolvedValue([{ freizeit_id: 'fremd', status: 'offen' }]);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderMitAuth(<FreizeitenListe />, teamerMitZuordnung);
    await userEvent.click(await screen.findByRole('tab', { name: 'Alle kommenden' }));
    const z = screen.getByText('Fremde Freizeit').closest('li')!;
    expect(within(z).getByText('Beworben')).toBeInTheDocument();
    expect(within(z).queryByRole('button', { name: 'Bewerben' })).not.toBeInTheDocument();
    await userEvent.click(within(z).getByRole('button', { name: 'Zurückziehen' }));
    expect(api.bewerbungZurueckziehen).toHaveBeenCalledWith('fremd', 'ich');
    expect(await screen.findByText('Die Bewerbung wurde zurückgezogen.')).toBeInTheDocument();
  });

  it('abgelehnte Bewerbung wird angezeigt, ohne erneut bewerben zu können', async () => {
    vi.mocked(api.meineBewerbungen).mockResolvedValue([{ freizeit_id: 'fremd', status: 'abgelehnt' }]);
    renderMitAuth(<FreizeitenListe />, teamerMitZuordnung);
    await userEvent.click(await screen.findByRole('tab', { name: 'Alle kommenden' }));
    const z = screen.getByText('Fremde Freizeit').closest('li')!;
    expect(within(z).getByText('Bewerbung abgelehnt')).toBeInTheDocument();
    expect(within(z).queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('Freizeiten-Liste: andere Rollen', () => {
  it('TeamerIn ohne Zuordnung startet bei „Alle kommenden"', async () => {
    renderMitAuth(<FreizeitenListe />);
    expect(await screen.findByText('Fremde Freizeit')).toBeInTheDocument();
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Alle kommenden', 'Vergangene']);
  });

  it('Hauptamtliche ohne Zuordnung bewerben sich nicht und sehen nur „Meine"', async () => {
    renderMitAuth(<FreizeitenListe />, { ich: { kategorie: 'Hauptamtliche*r' } });
    expect(await screen.findByText('Du bist noch keiner Freizeit zugeordnet')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Bewerben' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Alle kommenden' })).not.toBeInTheDocument();
  });

  it('Leitung sieht die eigene Freizeit mit Rolle Leitung', async () => {
    renderMitAuth(<FreizeitenListe />, { ich: { kategorie: 'Hauptamtliche*r' }, freizeiten: [{ freizeit_id: 'meine', rolle: 'leitung' }] });
    await screen.findByText('Meine Sommerfreizeit');
    expect(screen.getByText('Leitung')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Neue Freizeit' })).not.toBeInTheDocument();
  });

  it('Koordination sieht alle Freizeiten, die Knöpfe „Bewerbungen" und „Neue Freizeit" und kann sich nicht bewerben', async () => {
    renderMitAuth(<FreizeitenListe />, { ich: { ist_koordination: true, kategorie: 'Hauptamtliche*r' } });
    await screen.findByRole('heading', { name: 'Saison-Überblick' });
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Saison', 'Alle kommenden', 'Vergangene']);
    await userEvent.click(screen.getByRole('tab', { name: 'Alle kommenden' }));
    expect(await screen.findByText('Fremde Freizeit')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Bewerbungen' })).toHaveAttribute('href', '/bewerbungen');
    expect(screen.getByRole('link', { name: 'Neue Freizeit' })).toHaveAttribute('href', '/freizeiten/neu');
    expect(screen.queryByRole('button', { name: 'Bewerben' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Vergangene' }));
    expect(screen.getByText('Alte Freizeit')).toBeInTheDocument();
  });

  it('Saison: aktuelle Freizeiten nach Ferienzeit, Warnung bei fehlender Leitung, Stand der Vorbereitung', async () => {
    vi.mocked(heuteApi.ladeHeute).mockResolvedValue({ ...leererStand(), team: [{ freizeit_id: 'laeuft', person_id: 'lea', rolle: 'leitung' }] });
    vi.mocked(checklisteApi.ladeCheckliste).mockResolvedValue([
      { freizeit_id: 'bald', art: 'vorlage', id: 'p1', titel: 'x', beschreibung: '', faellig: inTagen(-1), ziel: null, automatik: null, auto_erfuellt: false, status: 'offen', notiz: '', geaendert_von: null, geaendert_am: null },
    ] as never);
    renderMitAuth(<FreizeitenListe />, { ich: { ist_freizeitkoordination: true, kategorie: 'Hauptamtliche*r' } });
    const zahlen = await screen.findByRole('list', { name: 'Zusammenfassung' });
    expect(within(zahlen).getByText('2 Freizeiten')).toBeInTheDocument();
    expect(within(zahlen).getByText('1 läuft')).toBeInTheDocument();
    expect(within(zahlen).getByText('1 ohne Leitung')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Laufende Freizeit' })).toBeInTheDocument();
    expect(screen.getByText('Leitung 1 · Team 0')).toBeInTheDocument();
    expect(screen.getByText('Keine Leitung')).toBeInTheDocument();
    expect(screen.getByText('Vorbereitung 0/1 · 1 überfällig').closest('a')).toHaveAttribute('href', '/freizeiten/bald/vorbereitung');
    expect(screen.queryByRole('link', { name: 'Fremde Freizeit' })).not.toBeInTheDocument();           // liegt weit in der Zukunft
    expect(heuteApi.ladeHeute).toHaveBeenCalledWith(expect.objectContaining({ teamFreizeiten: ['laeuft', 'bald'] }));
    expect(heuteApi.ladeHeute).toHaveBeenCalledWith(expect.not.objectContaining({ besuch: true }));       // kein Besuch vermerkt
  });

  it('ohne aktuelle Saison startet die Freizeitenkoordination bei „Alle kommenden“; „Saison“ bleibt wählbar', async () => {
    vi.mocked(api.listeFreizeiten).mockResolvedValue(liste.filter((f) => !['meine', 'bald', 'laeuft'].includes(f.id)));
    renderMitAuth(<FreizeitenListe />, { ich: { ist_freizeitkoordination: true, kategorie: 'Hauptamtliche*r' } });
    expect(await screen.findByText('Fremde Freizeit')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Alle kommenden' })).toHaveAttribute('aria-selected', 'true');
    await userEvent.click(screen.getByRole('tab', { name: 'Saison' }));
    expect(await screen.findByText('Gerade keine Saison')).toBeInTheDocument();
  });

  it('TeamerInnen haben keinen Reiter „Saison“ und laden nichts dafür', async () => {
    renderMitAuth(<FreizeitenListe />, teamerMitZuordnung);
    await screen.findByText('Meine Sommerfreizeit');
    expect(screen.queryByRole('tab', { name: 'Saison' })).not.toBeInTheDocument();
    expect(heuteApi.ladeHeute).not.toHaveBeenCalled();
    expect(screen.queryByRole('link', { name: 'Bewerbungen' })).not.toBeInTheDocument();
  });

  it('zeigt Ladefehler', async () => {
    vi.mocked(api.listeFreizeiten).mockRejectedValue(new Error('x'));
    renderMitAuth(<FreizeitenListe />);
    expect(await screen.findByRole('alert')).toHaveTextContent('konnten nicht geladen werden');
  });
});

describe('Barrierefreiheit (axe)', () => {
  it('keine Verstöße gegen gängige Regeln', async () => {
    renderMitAuth(<FreizeitenListe />, teamerMitZuordnung);
    await screen.findByText('Meine Sommerfreizeit');
    expect(await axeVerstoesse(document.body)).toEqual([]);
  });
});

describe('Freizeiten-Liste: voll und Bewerbung für eine Ferienzeit (0030)', () => {
  const jahr = Number(inTagen(0).slice(0, 4));

  it('eine volle Freizeit hat kein „Bewerben“, sondern das Schild „Voll“', async () => {
    vi.mocked(api.listeFreizeiten).mockResolvedValue(liste.map((f) => (f.id === 'fremd' ? { ...f, bewerbung_offen: false } : f)));
    renderMitAuth(<FreizeitenListe />, teamerMitZuordnung);
    await userEvent.click(await screen.findByRole('tab', { name: 'Alle kommenden' }));
    const eintrag = screen.getByText('Fremde Freizeit').closest('li')!;
    expect(within(eintrag).getByText('Voll – keine Bewerbung mehr')).toBeInTheDocument();
    expect(within(eintrag).queryByRole('button', { name: 'Bewerben' })).not.toBeInTheDocument();
  });

  it('bewirbt sich für Sommer mit Wochen; die Koordination erfährt es; doppelt geht nicht', async () => {
    vi.mocked(api.zeitraumBewerben).mockResolvedValue('z-neu');
    vi.mocked(api.meineZeitraumBewerbungen).mockResolvedValueOnce([]).mockResolvedValue([
      { id: 'z-neu', person_id: 'ich', jahr, ferienzeitraum: 'sommer', wochen: [1, 3], notiz: null, status: 'offen', created_at: '2027-01-01T00:00:00Z' },
    ]);
    const u = userEvent.setup();
    renderMitAuth(<FreizeitenListe />, teamerMitZuordnung);
    await u.click(await screen.findByRole('tab', { name: 'Alle kommenden' }));
    await u.click(screen.getByText('Für eine Ferienzeit bewerben'));
    await u.selectOptions(screen.getByLabelText('Ferienzeit'), 'sommer');
    await u.click(screen.getByLabelText('Woche 3'));
    await u.click(screen.getByLabelText('Woche 1'));
    await u.click(screen.getByRole('button', { name: `Für Sommer ${jahr} · Woche 1, 3 bewerben` }));
    expect(api.zeitraumBewerben).toHaveBeenCalledWith('ich', jahr, 'sommer', [1, 3], '');
    expect(sendePush).toHaveBeenCalledWith('bewerbung_zeitraum', 'z-neu');
    expect(await screen.findByText(/ist eingegangen. Die Koordination ordnet dich einer Freizeit zu/)).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Meine Bewerbungen für Ferienzeiten' })).getByText(`Sommer ${jahr} · Woche 1, 3`)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: `Für Sommer ${jahr} · jede Woche bewerben` })).toBeDisabled();
  });

  it('Ostern und Herbst haben nur zwei Wochen; zurückziehen mit Rückfrage', async () => {
    vi.mocked(api.zeitraumZurueckziehen).mockResolvedValue(undefined);
    vi.mocked(api.meineZeitraumBewerbungen).mockResolvedValue([
      { id: 'z1', person_id: 'ich', jahr, ferienzeitraum: 'herbst', wochen: [], notiz: 'egal', status: 'offen', created_at: '2027-01-01T00:00:00Z' },
    ]);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const u = userEvent.setup();
    renderMitAuth(<FreizeitenListe />, teamerMitZuordnung);
    await u.click(await screen.findByRole('tab', { name: 'Alle kommenden' }));
    await u.selectOptions(await screen.findByLabelText('Ferienzeit'), 'ostern');
    expect(screen.queryByLabelText('Woche 3')).not.toBeInTheDocument();
    await u.click(screen.getByRole('button', { name: 'Zurückziehen' }));
    expect(api.zeitraumZurueckziehen).toHaveBeenCalledWith('z1');
  });

  it('die Freizeitenkoordination sieht den Bereich nicht', async () => {
    renderMitAuth(<FreizeitenListe />, { ich: { ist_freizeitkoordination: true, kategorie: 'Hauptamtliche*r' } });
    await userEvent.click(await screen.findByRole('tab', { name: 'Alle kommenden' }));
    await screen.findByText('Meine Sommerfreizeit');
    expect(screen.queryByText('Für eine Ferienzeit bewerben')).not.toBeInTheDocument();
  });
});
