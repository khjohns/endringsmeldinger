/** VS-U163 og VS-U169. Samme kravversjon i journal, brev, revisjon og godtakelse. */
import { expect, it } from 'vitest';
import { utledJournal } from '../sakstyper/register.ts';
import { innholdIFristen } from '../spor/frist/format.ts';
import { forserbareDager } from '../spor/frist/utledning.ts';
import { fristenISakslisten } from '../spor/frist/visning.ts';
import { rapporten } from '../utledning/rapport.ts';
import { senkningen } from '../utledning/visning.ts';
import { KJERNE } from '../versjon.ts';
import { type Data, FRISTKRAV, svar } from './brevsak.ts';
import { forhold, godta, svikt, tekst } from './omleggingsforloep.ts';

function medToFrister() {
  const s = svikt();
  forhold(s, { resultat: 'godkjent' });
  s.send('TE', {
    ...FRISTKRAV,
    innhold: {
      frister: [
        { navn: 'Overtakelse', dager: 14 },
        { navn: 'Fasade', dager: 5 },
      ],
    },
  });
  const k = s.u().spor.frist.gjeldendeKrav!;
  const [a, b] = innholdIFristen(k).frister.map((f) => f.id);
  const utkast = (tap: number, endring: Data = {}, klient = tap) =>
    svar(
      'frist',
      k.id,
      {
        frist_varsel_ok: false,
        vilkar_oppfylt: true,
        spesifisert_krav_ok: false,
        frister: [
          { dager: 14, hvis_tapt: tap, dager_maatte_forstaa: 8, ...endring },
          { dager: 5, gjelder_ikke: ['33.4', '33.6.1'] },
        ],
      },
      {
        frister: [
          { gjelder: a, resultat: 'delvis_godkjent', godkjent_dager: klient },
          { gjelder: b, resultat: 'godkjent', godkjent_dager: 5 },
        ],
      }
    );
  const brev = (endring?: Data, klient?: number) => ({
    type: 'brev',
    svar: [utkast(4, endring, klient)],
  });
  return { s, a, b, utkast, brev };
}

it('FM-02 og MM-U60. Svaret lagrer standpunktene og regelversjonen uten en egen beslutningslinje', () => {
  const { s, brev } = medToFrister();
  const rad = s.send('BH', brev());
  const [sendt] = rad.data.svar as Data[];
  expect(sendt).toMatchObject({
    regelversjon: KJERNE.regler.versjon,
    godkjenner_hele_kravet: false,
  });
  expect(sendt).not.toHaveProperty('beslutningsgrunnlag');
  expect(sendt).not.toHaveProperty('utregning');
  const kopi = structuredClone(s.journal);
  (kopi.at(-1)!.data.svar as Data[])[0]!.beslutningsgrunnlag = { linje: '4 dager', virkninger: [] };
  expect(utledJournal(kopi, KJERNE).forstaatt).toBe(false);
});

it('revisjonen senker bare tapstallet for overtakelsen og endrer ikke det første brevet (HF-U32)', () => {
  const { s, a, b, utkast, brev } = medToFrister();
  const foerste = s.send('BH', brev());
  const foer = structuredClone(foerste);
  const erstatter = s.u().spor.frist.gjeldendeSvar!.id;
  const ny = s.send('BH', { type: 'revisjon', erstatter, svar: utkast(3) });
  expect(foerste).toEqual(foer);
  expect(tekst(foerste)).toContain('4 dager');
  expect(tekst(ny)).toContain('3 dager');
  const u = utledJournal(structuredClone(s.journal), KJERNE);
  expect(u.forstaatt).toBe(true);
  expect(u.svar[erstatter]!.svar.utregning.frister).toMatchObject([
    { godkjent_dager: 4 },
    { godkjent_dager: 5 },
  ]);
  expect(u.svar[erstatter]!.svar.utregning.frister).toMatchObject([
    {
      alternativer: [
        { ved: 'tap', dager: 4 },
        { ved: 'begrensning', dager: 8 },
        { ved: 'ellers', dager: 14 },
      ],
    },
    { alternativer: [{ ved: 'ellers', dager: 5 }] },
  ]);
  expect(senkningen(u, 'frist')?.senket).toEqual([{ gjelder: a, ved: 'tap', foer: 4, naa: 3 }]);
  expect(fristenISakslisten(u).svar?.frister).toMatchObject([{ dager: 3 }, { dager: 5 }]);
  expect(tekst(godta(s, 'frist'))).toContain('3 dager');
  expect(s.u().spor.frist.enighet?.grunnlag.utfall.frister).toEqual([
    { gjelder: a, dager: 3 },
    { gjelder: b, dager: 5 },
  ]);
});

it.each([
  { hvis_tapt: 9 },
  { dager_maatte_forstaa: 15 },
  { gjelder_ikke: ['33.6.2'] },
  { gjelder_ikke: ['33.4', '33.4'] },
  { gjelder_ikke: ['33.4'] },
  { gjelder_ikke: ['33.6.1'] },
  { hvis_tapt: -1 },
  { hvis_tapt: 1.5 },
])('avviser samme feil i kommando og journal uten å endre saken (%o)', (endring) => {
  const { s, brev } = medToFrister();
  const foer = structuredClone(s.journal);
  expect(s.avvist('BH', brev(endring))).toBe('UGYLDIG_VURDERING');
  expect(s.journal).toEqual(foer);
  s.send('BH', brev());
  const feil = structuredClone(s.journal);
  const [lagret] = feil.at(-1)!.data.svar as Data[];
  expect(lagret).not.toHaveProperty('utregning');
  Object.assign((lagret!.standpunkter as Data[]).find((p) => p.art === 'dager')!, endring);
  expect(utledJournal(feil, KJERNE).forstaatt).toBe(false);
  expect(s.u().forstaatt).toBe(true);
});

it('avviser klientens åtte dager ved tap og en journal som bytter om fristene', () => {
  const { s, brev } = medToFrister();
  expect(s.avvist('BH', brev({}, 8))).toBe('ANNET_RESULTAT');
  s.send('BH', brev());
  const feil = structuredClone(s.journal);
  const [lagret] = feil.at(-1)!.data.svar as Data[];
  const punkter = lagret!.standpunkter as Data[];
  punkter.push(...punkter.splice(-2).reverse());
  expect(utledJournal(feil, KJERNE).begrensninger).toMatchObject([
    { grunn: expect.stringContaining('samme fristene') },
  ]);
  expect(s.u().forstaatt).toBe(true);
});

it('RS-40: uten hindring avvises fire ved tap, mens null ikke gir noen forlengelse', () => {
  const { s, a, b } = medToFrister();
  const avslag = [a, b].map((gjelder) => ({ gjelder, resultat: 'avslaatt', godkjent_dager: 0 }));
  const v = {
    frist_varsel_ok: false,
    spesifisert_krav_ok: false,
    vilkar_oppfylt: false,
    frister: [
      { dager: 14, hvis_tapt: 4, dager_maatte_forstaa: 8 },
      { dager: 5, gjelder_ikke: ['33.4', '33.6.1'] },
    ],
  };
  const foer = structuredClone(s.journal);
  expect(
    s.avvisning('BH', {
      type: 'brev',
      svar: [svar('frist', s.krav('frist'), v, { frister: avslag })],
    })
  ).toMatchObject({
    regel: 'UGYLDIG_VURDERING',
    melding: expect.stringMatching(/hvis_tapt.*0.*hindret/),
  });
  expect(s.journal).toEqual(foer);
  v.frister[0]!.hvis_tapt = 0;
  const rad = s.send('BH', {
    type: 'brev',
    svar: [svar('frist', s.krav('frist'), v, { frister: avslag })],
  });
  expect(tekst(rad)).not.toMatch(/\b4 dager\b/);
  const u = utledJournal(structuredClone(s.journal), KJERNE);
  expect(u.forstaatt).toBe(true);
  expect(u.spor.frist.gjeldendeSvar!.utregning.frister).toMatchObject(avslag);
  godta(s, 'frist');
  expect(s.u().spor.frist.enighet?.grunnlag.utfall.frister).toEqual([
    { gjelder: a, dager: 0 },
    { gjelder: b, dager: 0 },
  ]);
});

it('forsering følger tapstallet og unntaket hver for seg, også etter godtakelse (FO-U10–12)', () => {
  const { s, a, b, brev } = medToFrister();
  s.send('BH', brev());
  expect(forserbareDager(s.u())).toEqual([{ gjelder: a, dager: 10 }]);
  forhold(s, { resultat: 'avslaatt' });
  expect(forserbareDager(s.u())).toEqual([
    { gjelder: a, dager: 14 },
    { gjelder: b, dager: 5 },
  ]);
  const u = s.u();
  const rapport = rapporten([{ sakId: s.journal[0]!.sak_id, lest: u.journal, u }], '2026-10-31');
  expect(rapport.koene[0]!.frist).toMatchObject({
    svar_betinget: 'avvist',
    svar: {
      frister: [
        { id: a, prinsipalt: { dager: 0 }, dagtall: [4, 8, 14], subsidiaert: { dager: 14 } },
        { id: b, prinsipalt: { dager: 0 }, subsidiaert: { dager: 5 } },
      ],
    },
  });
  expect(fristenISakslisten(u).svar?.frister).toMatchObject([{ dager: 4 }, { dager: 5 }]);
  godta(s, 'frist');
  expect(forserbareDager(s.u())).toEqual([
    { gjelder: a, dager: 4 },
    { gjelder: b, dager: 5 },
  ]);
});
