/** #3631. VS-U146 punkt 12, 13 og 16, VS-U164, VS-U166, VS-U167 og OV-U150 punkt 2. */
import { expect, it } from 'vitest';
import { tidligereSvar } from '../utledning/innsigelser.ts';
import { type Data, svar, vederlagssvar, vederlagskrav, sak, PAABEROPELSE } from './brevsak.ts';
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
    expect(tidligereSvar(s.u())).toMatchObject([
      ...(foer ? [{ dokument: foer.event_id }] : []),
      { dokument: nytt.event_id, varsler: [{ varsel: id }] },
    ]);
    expect(tekst(nytt)).not.toContain('gir opp');
    if (tidligere === 'varsel') expect(tekst(nytt)).not.toContain('brev 4 av 5. oktober 2026');
    if (!foer) expect(tekst(nytt)).not.toContain('jf. innsigelsen');
  }
);

it.each([1, 2])(
  '34.1.2 etter innsigelse mot varsel nummer %i kreves uttrykkelig valg også når hele beløpet godkjennes',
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
    expect(tidligereSvar(s.u())).toMatchObject([
      { dokument: foer.event_id, svar: { gjelder: nr === 1 ? a : b } },
    ]);
    expect(s.avvist('BH', { type: 'brev', svar: [vederlagssvar(s, { P1: FULLT })] })).toBe(
      'UGYLDIG_VURDERING'
    );
    const nytt = svarVederlag(s, { P1: FULLT }, { hovedkrav_varslet_i_tide: true });
    expect(tekst(nytt)).toContain('Byggherren har ingen innsigelse mot varselet.');
    svarVederlag(s, { P1: FULLT }, { hovedkrav_varslet_i_tide: false });
    expect(tidligereSvar(s.u()).at(-1)).toMatchObject({
      dato: '2026-10-08',
      varsler: [{ varsel: a }, { varsel: b }],
    });
  }
);

it.each([false, true])(
  '32.2 etter innsigelse mot B meddeles nytt standpunkt for A og B, også etter endret svar om A (%s)',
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
    expect(tidligereSvar(s.u()).at(-1)).toMatchObject({ dokument: foer.event_id });
    const nytt = forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
    expect(tekst(nytt)).toContain('Byggherren har ingen innsigelse mot varselet.');
    expect(s.u().forholdAvklart).toBe(true);
    s.send('TE', { ...p, varsler: [b] });
    expect(tidligereSvar(s.u()).at(-1)).toMatchObject({
      dokument: nytt.event_id,
      standpunkt: { iTide: true },
    });
  }
);

it('34.1.2 svar på første kravversjon følger den selv når den neste viser til et tidligere varsel', () => {
  const s = svikt();
  s.send('TE', vederlagskrav([FAST]));
  const id = s.krav('vederlag');
  const foer = svarVederlag(s, { P1: DELVIS }, { hovedkrav_varslet_i_tide: false });
  const d = dokument(s, '34.1.2', '2026-10-01');
  s.send('TE', vederlagskrav([{ ...FAST, betegnelse: 'P1', beloep: 150000 }], { viser_til: [d] }));
  expect(tidligereSvar(s.u())).toMatchObject([
    { dokument: foer.event_id, svar: { gjelder: id }, varsler: [{ varsel: id }] },
  ]);
});
