/** #3631. VS-U146 punkt 12, 13 og 16, VS-U164, VS-U166, VS-U167 og OV-U150 punkt 2. */
import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import type { Journalrad, Spor } from '../typer.ts';
import { utledJournal } from '../sakstyper/register.ts';
import { KJERNE } from '../versjon.ts';
import { innsigelseneFoer, tidligereInnsigelser } from '../utledning/innsigelser.ts';
import { SOM_BREV } from './brevet.ts';
import { type Data, svar, vederlagskrav, sak, PAABEROPELSE } from './brevsak.ts';
import {
  type Sak,
  dokument,
  svikt,
  paaberopt,
  DELVIS,
  FAST,
  FULLT,
  svarVederlag,
  tekst,
  forhold,
} from './omleggingsforloep.ts';

function foerstGitt(s: Sak) {
  const u = utledJournal(s.journal, KJERNE);
  expect(u.begrensninger).toEqual([]);
  return u.spor.vederlag.gjeldendeSvar!.standpunkter.flatMap((p) =>
    p.art === 'rettidighet' && !p.iTide ? (p.foerstGitt ?? []) : []
  );
}

function svarPaaVarselet(s: Sak, id: string) {
  return s.send('BH', {
    type: 'brev',
    svar: [svar('vederlag', id, { varslet_i_tide: false }, {}, null)],
  });
}

it.each([
  { eget: false, tidligere: 'varsel' },
  { eget: true, tidligere: 'varsel' },
  { eget: false, tidligere: 'krav' },
  { eget: true, tidligere: 'krav' },
  { eget: false, tidligere: 'ingen' },
])(
  '34.1.2 mot et trukket krav som selv varslet (uttrykkelig valg $eget, tidligere svar på $tidligere)',
  ({ eget, tidligere }) => {
    const s = svikt();
    s.send('TE', vederlagskrav([FAST], eget ? { viser_til: [{ kravet: true }] } : {}));
    const id = s.krav('vederlag');
    const med = { hovedkrav_varslet_i_tide: false };
    const kravsvar = tidligere === 'krav' ? svarVederlag(s, { P1: DELVIS }, med) : null;
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    const foer = tidligere === 'varsel' ? svarPaaVarselet(s, id) : kravsvar;
    s.send('TE', vederlagskrav([FAST], { viser_til: [{ varsel: id }] }));
    const nytt = svarVederlag(s, { P2: DELVIS }, med);
    expect(foerstGitt(s)).toMatchObject([{ hendelse: (foer ?? nytt).event_id }]);
    expect(tekst(nytt)).not.toContain('gir opp');
    if (tidligere === 'varsel') expect(tekst(nytt)).toContain('brev 4 av 5. oktober 2026');
    if (!foer) expect(tekst(nytt)).not.toContain('jf. innsigelsen');
  }
);

function staar(s: Sak, spor: Spor, brev: Journalrad) {
  expect(innsigelseneFoer(s.u(), spor)).toMatchObject([{ dokument: brev.event_id }]);
  expect(tidligereInnsigelser(s.u(), spor)).toContainEqual(
    expect.objectContaining({ utfall: 'staar', iTideBetyr: 'gir_opp', dokument: brev.event_id })
  );
}

it.each([1, 2])(
  '34.1.2 mot varsel nummer %i frafalles når byggherren godkjenner hele beløpet uten innsigelse',
  (nr) => {
    const s = paaberopt();
    const varsle = () =>
      (
        s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] }).data
          .utsagn as Data[]
      )[0]!.id as string;
    const a = varsle();
    const b = varsle();
    const foer = svarPaaVarselet(s, nr === 1 ? a : b);
    s.send('TE', vederlagskrav([FAST]));
    staar(s, 'vederlag', foer);
    const nytt = svarVederlag(s, { P1: FULLT });
    expect(tidligereInnsigelser(s.u(), 'vederlag')).toEqual([]);
    svarVederlag(s, { P1: FULLT }, { hovedkrav_varslet_i_tide: false });
    expect(foerstGitt(s)).toMatchObject([
      { varsel: a, dato: '2026-10-08' },
      { varsel: b, dato: '2026-10-08' },
    ]);
    expect(tekst(nytt)).toContain('gir opp innsigelsen i brev 4 av 5. oktober 2026');
  }
);

it.each([false, true])(
  '32.2 mot B frafalles ved godkjenning av A og B, også etter frafall mot A (tidligere frafall %s)',
  (fraA) => {
    const s = sak();
    const p = {
      ...PAABEROPELSE,
      innhold: {
        hovedkategori: 'svikt',
        underkategori: 'medvirkning',
        klar_over_forholdet: '2026-10-01',
      },
    };
    const med = { resultat: 'avslaatt', grunnlag_varslet_i_tide: false };
    s.send('TE', { ...p, varsler: ['paaberopelsen'] });
    const a = { varsel: s.krav('forhold') };
    if (fraA) forhold(s, med);
    forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: true });
    s.send('TE', { ...p, varsler: ['paaberopelsen'] });
    const b = { varsel: s.krav('forhold') };
    const foer = forhold(s, med);
    s.send('TE', { ...p, varsler: [a, b] });
    staar(s, 'forhold', foer);
    const nytt = forhold(s, { resultat: 'godkjent' });
    expect(tekst(nytt)).toContain(
      fraA
        ? 'gir opp innsigelsen i brev 5 av 6. oktober 2026'
        : 'gir opp innsigelsen i brev 4 av 5. oktober 2026'
    );
    expect(s.u().forholdAvklart).toBe(true);
    s.send('TE', { ...p, varsler: [b] });
    expect(tidligereInnsigelser(s.u(), 'forhold')).toEqual([]);
  }
);

function medDokument() {
  const s = paaberopt();
  const varsel = s.u().spor.forhold.gjeldendeKrav!.varsler![0]!.id;
  const d = {
    type: 'registrert_brev',
    innhold: [{ avsender: 'BH', art: 'svar', spor: 'forhold' }],
    sendt: '2026-10-02',
    ...SOM_BREV,
    dokumentasjon: [randomUUID()],
  };
  const foerste = s.send('BH', d);
  const rett = (fjern: boolean) =>
    s.send(
      'BH',
      fjern
        ? { type: 'ikke_i_saken', retter: foerste.event_id }
        : { ...d, sendt: '2026-10-03', retter: foerste.event_id }
    );
  const viserTil = (rad: Journalrad) => ({
    type: 'brev',
    svar: [
      {
        ...svar('forhold', s.krav('forhold'), {
          resultat: 'avslaatt',
          grunnlag_varslet_i_tide: false,
        }),
        foerst_gitt: [
          {
            hjemmel: '32.2',
            varsel,
            hendelse: rad.event_id,
            element: (rad.data.innhold as Data[])[0]!.id,
          },
        ],
      },
    ],
  });
  return { s, foerste, rett, viserTil };
}
it.each([true, false])(
  '32.2 kan bare vise til dokumentet som gjaldt da svaret ble sendt (fjernet %s)',
  (fjern) => {
    const { s, foerste, rett, viserTil } = medDokument();
    const ny = rett(fjern);
    expect(s.avvist('BH', viserTil(foerste))).toBe('UGYLDIG_INNSIGELSESHENVISNING');
    if (!fjern) expect(tekst(s.send('BH', viserTil(ny)))).toContain('brev av 3. oktober 2026');
  }
);
it.each([true, false])(
  '32.2 beholder første dato ved senere retting av dokumentet (fjernet %s)',
  (fjern) => {
    const { s, foerste, rett, viserTil } = medDokument();
    const brev = s.send('BH', viserTil(foerste));
    rett(fjern);
    const u = utledJournal(s.journal, KJERNE);
    expect(u.begrensninger).toEqual([]);
    expect(tekst(brev)).toContain('brev av 2. oktober 2026');
    expect(u.spor.forhold.gjeldendeSvar!.standpunkter).toContainEqual(
      expect.objectContaining({
        foerstGitt: [expect.objectContaining({ dato: '2026-10-02', hendelse: foerste.event_id })],
      })
    );
  }
);

it('34.1.2 svar på første kravversjon følger den selv når den neste viser til et tidligere varsel', () => {
  const s = svikt();
  s.send('TE', vederlagskrav([FAST]));
  const id = s.krav('vederlag');
  const foer = svarVederlag(s, { P1: DELVIS }, { hovedkrav_varslet_i_tide: false });
  const d = dokument(s, '34.1.2', '2026-10-01');
  s.send('TE', vederlagskrav([{ ...FAST, betegnelse: 'P1', beloep: 150000 }], { viser_til: [d] }));
  expect(innsigelseneFoer(s.u(), 'vederlag', id)).toMatchObject([
    { gjelder: id, dokument: foer.event_id },
  ]);
  expect(innsigelseneFoer(s.u(), 'vederlag')).toMatchObject([
    { gjelder: d.varsel, dokument: foer.event_id },
  ]);
});
