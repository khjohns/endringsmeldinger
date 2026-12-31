/**
 * #1724. Rigg og drift i forlenget byggetid er et beløp i vederlagskravet.
 * Hverdagene for fullmakten (GFK-U24) avgjør ikke hva partene krever eller avtaler
 * for posten (OV-U89 punkt 17, 20 og 22, FM-37).
 */
import { expect, it } from 'vitest';
import { hverdagerIForlengelsen } from '../regler/hverdager.ts';
import { forlengelseneISaken, fristenEtterForlengelsene } from '../spor/frist/utledning.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import {
  FRISTKRAV,
  FRIST_FULLT,
  PAABEROPELSE,
  fastSum,
  laast,
  sak,
  svar,
  vederlagskrav,
  vederlagssvar,
} from './brevsak.ts';

const rigg = {
  saerskilt: 'rigg_og_drift',
  beskrivelse: 'Brakker på riggplassen',
  beloep: 87000,
};

it('enigheten om 87 000 kr står når tre kalenderdager gir to hverdager for fullmakten', () => {
  const s = sak(undefined, undefined, undefined, undefined, [
    { fristId: 1, nummer: null, navn: 'Overtakelse' },
  ]);
  s.send('TE', PAABEROPELSE);
  const krav = s.send('TE', vederlagskrav([rigg]));
  const svaret = s.send('BH', {
    type: 'brev',
    svar: [
      svar('forhold', s.krav('forhold'), { resultat: 'godkjent', grunnlag_varslet_i_tide: true }),
      vederlagssvar(s, { P1: { vurdering: 'godkjent', saerskilt_varslet_i_tide: true } }),
    ],
  });
  const brevene = structuredClone([krav, svaret]);
  const avtalt = s.u().spor.vederlag.enighet;
  expect(avtalt?.grunnlag.utfall.beloep).toBe(87000);
  s.send('TE', { ...FRISTKRAV, innhold: { frister: [{ frist_id: 1, dager: 3 }] } });
  s.send('BH', {
    type: 'brev',
    svar: [
      svar(
        'frist',
        s.krav('frist'),
        { ...FRIST_FULLT[0], dager: 3 },
        { resultat: 'godkjent', godkjent_dager: 3 }
      ),
    ],
  });
  const u = s.u();
  const { tattMed } = forlengelseneISaken(u, new Set());
  expect(tattMed).toEqual([{ fristId: 1, dager: 3, grunnlag: 'avtalt' }]);
  expect(fristenEtterForlengelsene('2026-10-23', 1, tattMed)).toBe('2026-10-26');
  expect(hverdagerIForlengelsen('2026-10-23', tattMed[0]!.dager)).toBe(2);
  expect(u.spor.vederlag.enighet).toEqual(avtalt);
  expect(
    s.journal.filter((r) => r.event_id === krav.event_id || r.event_id === svaret.event_id)
  ).toEqual(brevene);
});

it('byggherren kan ikke svare på den trukne riggposten i neste kravversjon (#1171)', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', vederlagskrav([rigg]));
  const gammel = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.id;
  s.send('TE', vederlagskrav([fastSum('Støping', 60000)], { trekker: [gammel] }));
  const gyldig = vederlagssvar(s, { P2: { vurdering: 'godkjent', aksepterer: true } });
  const ekstra = { gjelder: gammel, vurdering: 'godkjent', saerskilt_varslet_i_tide: true };
  const vurderinger = gyldig.vurderinger as { kravposter: unknown[] };
  const foer = structuredClone(s.journal);
  expect(
    s.avvisning('BH', {
      type: 'brev',
      svar: [
        {
          ...gyldig,
          vurderinger: { ...vurderinger, kravposter: [...vurderinger.kravposter, ekstra] },
        },
      ],
    })
  ).toMatchObject({
    regel: 'UGYLDIG_VURDERING',
    melding: expect.stringContaining(`kravet har ikke kravposten «${gammel}»`),
  });
  expect(s.journal).toEqual(foer);
  s.send('BH', { type: 'brev', svar: [gyldig] });
});

// NS 8407 punkt 34.1.3 og OV-U89 skiller mellom de to typene utgifter,
// også når partene er uenige om plikten til særskilt varsel (VS-U167).
it('brevet plasserer rigg og drift i første ledd', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const brev = s.send('TE', vederlagskrav([rigg]));
  const tekst = laast(brev).join(' ');
  expect(tekst).toMatch(/34\.1\.3\s+første ledd/);
  expect(tekst).not.toMatch(/34\.1\.3\s+annet/);
});

it('brevet plasserer nedsatt produktivitet i annet ledd', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const brev = s.send(
    'TE',
    vederlagskrav([{ ...fastSum('Forstyrrelser', 87000), saerskilt: 'produktivitet' }])
  );
  expect(laast(brev).join(' ')).toMatch(/34\.1\.3\s+annet ledd/);
});

it('et eget varsel om rigg og drift viser til første ledd, ikke annet', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const brev = s.send('TE', {
    type: 'send_varsel',
    varsler: [{ hjemmel: '34.1.3', utgifter: 'rigg_og_drift', gjelder: 'Brakker på riggplassen' }],
  });
  const tekst = laast(brev).join(' ');
  expect(tekst).toMatch(/34\.1\.3\s+første/);
  expect(tekst).not.toMatch(/34\.1\.3\s+annet/);
});
