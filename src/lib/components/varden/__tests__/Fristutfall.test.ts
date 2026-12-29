import { afterEach, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/svelte';
import { FRISTKRAV, PAABEROPELSE, sak, svar } from '#kjerne/tester/brevsak.ts';
import { forhold, godta, type Sak } from '#kjerne/tester/omleggingsforloep.ts';
import { betegnelse, sakslinjen } from '#kjerne/utledning/visning.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { rapportsvaret } from '#lib/kontroll/rapportsvaret.ts';
import { rapportvisning } from '../rapporten';
import { brevene } from '../lesing';
import { krevd } from '../saksliste';
import { lagSakslinje } from './sakslinje';
import { tidslinjelinjene } from '../tidslinjelinjene';
import TilknyttedeKrav from '../TilknyttedeKrav.svelte';
import Fristoversikt from '../Fristoversikt.svelte';

afterEach(cleanup);

const krav = (dager: number) => ({ ...FRISTKRAV, innhold: { frister: [{ frist_id: 1, dager }] } });
const vilkaar = 'Svaret gjelder bare dersom forholdet gir grunnlag for kravet.';

function medSvar(dager: 7 | 14) {
  const s = sak(
    undefined,
    undefined,
    undefined,
    undefined,
    [{ fristId: 1, nummer: '2', navn: 'Overtakelse' }],
    9
  );
  s.send('TE', PAABEROPELSE);
  s.send('TE', krav(14));
  const frist = svar(
    'frist',
    s.krav('frist'),
    {
      frist_varsel_ok: true,
      spesifisert_krav_ok: true,
      vilkar_oppfylt: true,
      frister: [{ dager }],
    },
    { resultat: dager === 14 ? 'godkjent' : 'delvis_godkjent', godkjent_dager: dager }
  );
  const forhold = svar('forhold', s.krav('forhold'), {
    resultat: 'paalegg_frafalt',
    grunnlag_varslet_i_tide: false,
  });
  s.send('BH', { type: 'brev', svar: dager === 14 ? [forhold, frist] : [frist] });
  return s;
}

function godkjennForholdet(s: Sak) {
  forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
}

const rent = (t: string) => t.replace(/\s+/g, ' ').trim();

function rapport(s: Sak) {
  const foerste = s.journal[0]!;
  const r = rapportvisning(
    rapportsvaret(
      [
        {
          sakId: foerste.sak_id,
          opprettet: foerste.tidsstempel,
          sakskode: { kode: 'koe', loepenummer: 17 },
          journal: s.journal,
        },
      ],
      new Date('2026-10-31'),
      KJERNE
    )
  );
  const rad = r.grupper.flatMap((g) => g.rader)[0]!;
  return (kolonne: 'svarFrist' | 'enighetFrist' | 'krevdFrist') =>
    r
      .celle(rad, kolonne, 'alle')
      .flatMap((v) => [v.tekst, ...v.linjer.map((l) => l.tekst)].map(rent));
}

function liste(s: Sak) {
  return krevd(lagSakslinje(sakslinjen(s.u())), 'frist', false);
}

function oversikt(s: Sak, side: 'frist' | 'forhold') {
  const u = s.u();
  const betegnelser = {
    forhold: betegnelse(u, 'forhold'),
    frist: betegnelse(u, 'frist'),
    vederlag: betegnelse(u, 'vederlag'),
  };
  const visning =
    side === 'frist'
      ? render(Fristoversikt, { u, betegnelser, onles: () => {}, vist: null })
      : render(TilknyttedeKrav, { u, betegnelser, brev: brevene(u) });
  const navn = side === 'frist' ? 'Kravet og svaret' : 'Tilknyttede krav';
  const tekst = rent(visning.getByRole('region', { name: navn }).textContent ?? '');
  visning.unmount();
  return tekst;
}

it('7 av 14 dager har vilkår i rapport og oversikt til forholdet godkjennes (#3496, VS-U169)', () => {
  const s = medSvar(7);
  expect(rapport(s)('svarFrist')).toEqual(['7 dager', vilkaar]);
  expect(rapport(s)('enighetFrist')).toEqual([]);
  expect(oversikt(s, 'forhold')).toContain('7 dager ' + vilkaar);
  expect(
    tidslinjelinjene(s.u(), 'frist')
      .filter((l) => l.merke === 'sendt')
      .map((l) => l.hva)
  ).toEqual([
    'Påberopelse av forholdet',
    'Krav om fristforlengelse',
    'Svar på kravet om fristforlengelse',
  ]);
  expect(oversikt(s, 'frist')).toContain('forholdet gir grunnlag for kravet');
  expect(liste(s)).toMatchObject({ tekst: '14 dager', dempet: false });
  godkjennForholdet(s);
  expect(rapport(s)('svarFrist')).toEqual(['7 dager']);
  expect(oversikt(s, 'forhold')).not.toContain(vilkaar);
  expect(oversikt(s, 'frist')).toContain('Byggherren har senere svart på forholdet');
});

it('C1 beholder vilkåret og viser bortfallet også etter revisjonen (GR-U34, MM-U45, GFK-U54)', () => {
  const s = medSvar(14);
  const betinget = ['Avslått', 'Subsidiært 14 dager', vilkaar];
  expect(rapport(s)('svarFrist')).toEqual(betinget);
  expect(rapport(s)('enighetFrist')).toContain('Betinget til forholdet er avklart');
  expect(liste(s)).toMatchObject({ tekst: '14 dager', dempet: false });
  godta(s, 'forhold');
  function faltBort() {
    expect(rapport(s)('svarFrist')).toEqual(betinget);
    expect(rapport(s)('enighetFrist')).toContain('Uten virkning');
    expect(liste(s)).toMatchObject({
      tekst: '14 dager',
      dempet: true,
      merknad: expect.stringMatching(/falt bort/i),
    });
    expect(oversikt(s, 'forhold')).toMatch(
      /32\.2.*ikke fører frem|forholdet gir grunnlag for kravet/
    );
    expect(oversikt(s, 'frist')).toMatch(/32\.2.*ikke fører frem|varselet.*kom i tide/);
  }
  faltBort();
  godkjennForholdet(s);
  faltBort();
  expect(
    tidslinjelinjene(s.u(), 'frist')
      .filter((l) => l.merke === 'sendt')
      .map((l) => [l.naar, l.hva])
  ).toEqual([
    ['2026-10-09', 'Påberopelse av forholdet'],
    ['2026-10-10', 'Krav om fristforlengelse'],
    ['2026-10-11', 'Svar på forholdet og kravet om fristforlengelse'],
    ['2026-10-12', 'Godtar svaret på forholdet'],
    ['2026-10-13', 'Svar på forholdet'],
  ]);
  s.send('TE', krav(7));
  expect(liste(s)).toMatchObject({ tekst: '7 dager', dempet: false, merknad: null });
  expect(rapport(s)('enighetFrist')).toEqual([]);
  expect(oversikt(s, 'forhold')).not.toContain('14 dager');
});
