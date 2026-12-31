/**
 * FR-34 og K-21. VS-U146 nr. 12, 13 og 16 og endringene av VS-U88 nr. 8 og VS-U95.
 * V3 og V4, FM-43 og FM-55. VS-U154/163/167 erstatter den tidligere sperren for V3.
 */
import { expect, it } from 'vitest';
import { kravendringen } from '../utledning/kravendring.ts';
import { handlinger } from '../kommandoer/handlinger.ts';
import type { Foresporselshenvisning } from '../typer.ts';
import { FRIST_FULLT, FRISTKRAV, svar, type Data } from './brevsak.ts';
import { paaberopt, tekst, type Sak } from './omleggingsforloep.ts';

function spoer(s: Sak): Foresporselshenvisning {
  const rad = s.send('BH', {
    type: 'foresporsel',
    spor: 'frist',
    hjemmel: '33.6.2',
    gjelder: 'Den forsinkede pelingen.',
  });
  const [f] = rad.data.utsagn as { id: string }[];
  return { hendelse: rad.event_id, element: f!.id, dato: rad.tidsstempel.slice(0, 10) };
}

function medBegrunnelse() {
  const s = paaberopt();
  const f = spoer(s);
  const rad = s.send('TE', {
    type: 'foresporselssvar',
    svarer_paa: [f],
    utdypning: 'Vi mangler tegningene og vet ennå ikke når pelingen kan begynne.',
  });
  const [b] = rad.data.utsagn as { id: string }[];
  return { s, f, b: b!.id };
}

// Arbeidsvalg for kommandoen. Gjelder viser til utsagnet det svares på.
// Behold vurderingene fra svaret på kravet, uten å ta stilling til dager.
const forSeg = (gjelder: string, vurderinger: Data) => ({
  type: 'brev',
  svar: [svar('frist', gjelder, vurderinger, {}, null)],
});

const ingenDagerBesvart = (s: Sak) => {
  const u = s.u();
  expect(u.begrensninger).toEqual([]);
  expect(u.spor.frist.gjeldendeKrav).toBeNull();
  expect(u.spor.frist.gjeldendeSvar).toBeNull();
};

const fulltSvar = (s: Sak, v: Data) => ({
  type: 'brev',
  svar: [svar('frist', s.krav('frist'), { ...FRIST_FULLT[0], ...v }, FRIST_FULLT[1])],
});

it('kontrollpar. BH kan fremsette merknaden i svaret på et krav med dager uten at dagene tapes (F70)', () => {
  const { s, f } = medBegrunnelse();
  s.send('TE', FRISTKRAV);
  const rad = s.send('BH', fulltSvar(s, { foresporsler: [f], begrunnelse_ikke_svar: true }));
  expect(tekst(rad)).toContain('ikke er et svar');
  expect(s.u().spor.frist.gjeldendeSvar?.utregning.frister).toMatchObject([{ godkjent_dager: 20 }]);
});

it.each(['for sent', 'ikke et svar'])(
  'BH svarer på begrunnelsen før TE kan kreve dager (%s)',
  (grunn) => {
    const { s, f, b } = medBegrunnelse();
    const vurdering =
      grunn === 'for sent' ? { foresporsel_svar_ok: false } : { begrunnelse_ikke_svar: true };
    const innsigelse = forSeg(b, { foresporsler: [f], ...vurdering });
    const foer = structuredClone(s.journal);
    expect.soft(handlinger(s.u(), 'BH')).toContain('svare:' + b);
    expect(s.avvisning('BH', innsigelse)).toBeNull();
    const rad = s.send('BH', innsigelse);
    expect(s.journal.slice(0, foer.length)).toEqual(foer);
    expect(tekst(rad)).toContain('33.6.2');
    expect(tekst(rad)).toContain(grunn === 'for sent' ? 'for sent' : 'ikke er et svar');
    ingenDagerBesvart(s);
    const fryst = structuredClone(rad);
    s.send('TE', FRISTKRAV);
    expect(s.u().spor.frist.gjeldendeSvar).toBeNull();
    expect(handlinger(s.u(), 'BH')).not.toContain('revidere:' + b);
    const svarbrev = s.send('BH', fulltSvar(s, { foresporsler: [f], foresporsel_svar_ok: true }));
    if (grunn === 'for sent') expect(tekst(svarbrev)).toContain('gir opp innsigelsen');
    expect(s.u().spor.frist.gjeldendeSvar?.utregning.frister).toMatchObject([
      { godkjent_dager: 20 },
    ]);
    expect(s.journal.find((r) => r.event_id === rad.event_id)).toEqual(fryst);
  }
);

it('BH kan svare på begrunnelsen for seg igjen når fristkravet er trukket', () => {
  const { s, f, b } = medBegrunnelse();
  s.send('TE', FRISTKRAV);
  expect(handlinger(s.u(), 'BH')).not.toContain('svare:' + b);
  s.send('TE', { type: 'trekk', spor: 'frist' });
  const innsigelse = forSeg(b, { foresporsler: [f], foresporsel_svar_ok: false });
  expect.soft(handlinger(s.u(), 'BH')).toContain('svare:' + b);
  expect(s.avvisning('BH', innsigelse)).toBeNull();
  expect(tekst(s.send('BH', innsigelse))).toContain('33.6.2');
  ingenDagerBesvart(s);
});

it.each([
  { hjemmel: '33.6.1', bedt: false },
  { hjemmel: '33.6.1', bedt: true },
  { hjemmel: '33.6.2', bedt: true },
])(
  'etter trekk. BH svarer på varselet etter $hjemmel i brevet med 20 dager, etter forespørsel = $bedt',
  ({ hjemmel, bedt }) => {
    const s = paaberopt();
    // Varselet etter 33.4 står i et annet brev. Et svar på det er ikke et svar på V3 eller V4.
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    const v = s.u().spor.frist.varsler['33.4']!.id;
    const f = bedt ? spoer(s) : null;
    s.send(
      'TE',
      f ? { ...FRISTKRAV, innhold: { ...FRISTKRAV.innhold, svarer_paa: [f] } } : FRISTKRAV
    );
    const krav = s.krav('frist');
    expect(handlinger(s.u(), 'BH')).not.toContain('svare:' + krav);
    s.send('TE', { type: 'trekk', spor: 'frist' });
    const alene = forSeg(
      krav,
      hjemmel === '33.6.1'
        ? { spesifisert_krav_ok: false }
        : { foresporsler: [f], foresporsel_svar_ok: false }
    );
    const levert = handlinger(s.u(), 'BH');
    expect(levert).toContain('svare:' + v);
    expect(s.avvist('BH', forSeg(v, { varslet_i_tide: false }))).toBeNull();
    expect.soft(levert).toContain('svare:' + krav);
    expect(s.avvisning('BH', alene)).toBeNull();
    const rad = s.send('BH', alene);
    expect(tekst(rad)).toContain(hjemmel);
    expect(tekst(rad)).not.toContain('33.4');
    ingenDagerBesvart(s);
  }
);

it('bare en innsigelse kan sendes før kravet, og etter kravet må BH svare samlet (punkt 16, svar 47 B)', () => {
  const { s, f, b } = medBegrunnelse();
  const vurder = (ok: boolean) => forSeg(b, { foresporsler: [f], foresporsel_svar_ok: ok });
  const foer = structuredClone(s.journal);
  expect.soft(s.avvist('BH', vurder(true))).toBe('INGEN_INNSIGELSE');
  expect.soft(s.avvisning('BH', vurder(false))).toBeNull();
  expect(s.journal).toEqual(foer);
  s.send('TE', FRISTKRAV);
  const medKrav = structuredClone(s.journal);
  expect.soft(s.avvist('BH', vurder(false))).toBe('KRAVET_BYGGER_PAA_VARSELET');
  expect(s.journal).toEqual(medKrav);
  const begge = s.send('BH', {
    type: 'brev',
    svar: [
      svar(
        'frist',
        s.krav('frist'),
        { ...FRIST_FULLT[0], foresporsler: [f], foresporsel_svar_ok: false },
        { resultat: 'avslaatt', godkjent_dager: 0 }
      ),
    ],
  });
  expect(tekst(begge)).toContain('33.6.2');
  expect(s.u().begrensninger).toEqual([]);
});

it('GFK-U53. Et krav som så trekkes, stopper fortsatt godkjenningen av svaret på begrunnelsen', () => {
  const { s, f, b } = medBegrunnelse();
  const vurderinger = { foresporsler: [f], foresporsel_svar_ok: false };
  expect(s.avvisning('BH', forSeg(b, vurderinger))).toBeNull();
  const versjon = s.journal.length;
  const endring = () => kravendringen(s.u(), versjon, [{ spor: 'frist', gjelder: b, vurderinger }]);
  expect(endring()).toBeNull();
  s.send('TE', FRISTKRAV);
  const stopp = { spor: 'frist', varsel: true, hva: 'endret' };
  expect.soft(endring()).toEqual(stopp);
  s.send('TE', { type: 'trekk', spor: 'frist' });
  expect(endring()).toEqual(stopp);
});
