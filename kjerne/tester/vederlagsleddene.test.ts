import { describe, expect, it } from 'vitest';
import { type Data, PAABEROPELSE, sak, vederlagskrav, vederlagssvar } from './brevsak.ts';
import { utledJournal } from '../sakstyper/register.ts';
import { KJERNE } from '../versjon.ts';
import { beloepeneILagene } from '../spor/vederlag/format.ts';

const medKrav = (saerskilt: boolean, svikt = false) => {
  const s = sak();
  s.send(
    'TE',
    svikt
      ? {
          ...PAABEROPELSE,
          innhold: {
            hovedkategori: 'svikt',
            underkategori: 'medvirkning',
            klar_over_forholdet: '2026-09-01',
          },
        }
      : PAABEROPELSE
  );
  s.send(
    'TE',
    vederlagskrav([
      {
        beskrivelse: 'Arbeid',
        oppgjoersform: 'tilbud',
        beloep: 100000,
        ...(saerskilt ? { saerskilt: 'produktivitet' } : {}),
      },
    ])
  );
  return s;
};
const svar = (s: ReturnType<typeof medKrav>, post: Data, hele: Data = {}) => ({
  type: 'brev',
  svar: [vederlagssvar(s, { P1: { aksepterer: true, vurdering: 'godkjent', ...post } }, hele)],
});

describe('innsigelser mot vederlagskravet (VS-U146, VS-U167)', () => {
  it.each(['nei', 0])('avviser %s i ja/nei-feltet etter punkt 34.1.2', (verdi) => {
    const s = medKrav(false, true);
    expect(s.avvist('BH', svar(s, {}, { hovedkrav_varslet_i_tide: verdi }))).toBe(
      'UGYLDIG_VURDERING'
    );
    expect(s.avvist('BH', svar(s, {}, { hovedkrav_varslet_i_tide: true }))).toBeNull();
  });
  it.each(['nei', 0])('avviser %s i ja/nei-feltet etter punkt 34.1.3', (verdi) => {
    const s = medKrav(true);
    expect(s.avvist('BH', svar(s, { saerskilt_varslet_i_tide: verdi }))).toBe('UGYLDIG_VURDERING');
    expect(s.avvist('BH', svar(s, { saerskilt_varslet_i_tide: true }))).toBeNull();
  });
  it('tar imot innsigelsen etter punkt 34.1.3 på en vanlig kravpost', () => {
    const s = medKrav(false);
    const innsigelse = { saerskilt_varslet_i_tide: false };
    expect(s.avvist('BH', svar(s, { ...innsigelse, begrenset_beloep: 110000 }))).toBe(
      'UGYLDIG_VURDERING'
    );
    s.send('BH', svar(s, { ...innsigelse, begrenset_beloep: 40000 }));
    const gjeldende = s.u().spor.vederlag.gjeldendeSvar!;
    expect([...beloepeneILagene(gjeldende.utregning).values()]).toEqual([[40000, 100000]]);
  });
});

describe('beløp i leddene (VS-U165)', () => {
  it('godkjenner beløpene i stigende rekkefølge og ved godtakelse', () => {
    const s = medKrav(true, true);
    const hele = { hovedkrav_varslet_i_tide: false };
    const post = { saerskilt_varslet_i_tide: false, begrenset_beloep: 60000 };
    expect(s.avvist('BH', svar(s, { ...post, hvis_for_sent: 70000 }, hele))).toBe(
      'UGYLDIG_VURDERING'
    );
    s.send('BH', svar(s, { ...post, hvis_for_sent: 40000 }, hele));
    const gjeldende = s.u().spor.vederlag.gjeldendeSvar!;
    expect([...beloepeneILagene(gjeldende.utregning).values()]).toEqual([[40000, 60000, 100000]]);
    s.send('TE', {
      type: 'aksept',
      spor: 'vederlag',
      svar: gjeldende.id,
      regelversjon: KJERNE.regler.versjon,
    });
    expect(s.u().spor.vederlag.enighet!.grunnlag.utfall.beloep).toBe(40000);
  });
  it('tar imot innsigelsen etter punkt 34.1.2 også ved endring', () => {
    const s = medKrav(false);
    s.send('BH', svar(s, { hvis_for_sent: 40000 }, { hovedkrav_varslet_i_tide: false }));
    expect([...beloepeneILagene(s.u().spor.vederlag.gjeldendeSvar!.utregning).values()]).toEqual([
      [40000, 100000],
    ]);
  });
});

it('en innsigelse etter punkt 34.1.2 gjelder minst én kravpost', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send(
    'TE',
    vederlagskrav([
      { beskrivelse: 'Betong', oppgjoersform: 'tilbud', beloep: 120000 },
      { beskrivelse: 'Armering', oppgjoersform: 'tilbud', beloep: 80000 },
    ])
  );
  const svar = (verdi: Data) => ({
    type: 'brev',
    svar: [
      vederlagssvar(
        s,
        {
          P1: { aksepterer: true, vurdering: 'godkjent', hvis_for_sent: 'gjelder_ikke' },
          P2: { aksepterer: true, vurdering: 'godkjent', ...verdi },
        },
        { hovedkrav_varslet_i_tide: false }
      ),
    ],
  });
  expect(s.avvist('BH', svar({ hvis_for_sent: 'gjelder_ikke' }))).toBe('UGYLDIG_VURDERING');
  s.send('BH', svar({}));
  expect([...beloepeneILagene(s.u().spor.vederlag.gjeldendeSvar!.utregning).values()]).toEqual([
    [120000],
    [0, 80000],
  ]);
});

it.each(['mangler', 'for_sent', 'for_sent_og_mangler'])(
  'tar imot innsigelsen %s etter punkt 34.1.2',
  (mener) => {
    const s = medKrav(false);
    expect(
      s.avvist('BH', svar(s, {}, { hovedkrav_varslet_i_tide: false, mener_om_varselet: 'nei' }))
    ).toBe('UGYLDIG_VURDERING');
    s.send('BH', svar(s, {}, { hovedkrav_varslet_i_tide: false, mener_om_varselet: mener }));
    expect(s.u().spor.vederlag.gjeldendeSvar!.standpunkter[0]).toMatchObject({ mener });
  }
);

it.each([true, false])('LD-2, med unntak for betongen %s', (unntak) => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send(
    'TE',
    vederlagskrav([
      {
        beskrivelse: 'Betong',
        oppgjoersform: 'tilbud',
        beloep: 120000,
        saerskilt: 'produktivitet',
      },
      {
        beskrivelse: 'Armering',
        oppgjoersform: 'tilbud',
        beloep: 80000,
        saerskilt: 'produktivitet',
      },
    ])
  );
  s.send('BH', {
    type: 'brev',
    svar: [
      vederlagssvar(
        s,
        {
          P1: {
            aksepterer: true,
            vurdering: 'godkjent',
            saerskilt_varslet_i_tide: false,
            begrenset_beloep: 40000,
            ...(unntak ? { hvis_for_sent: 'gjelder_ikke' } : {}),
          },
          P2: { aksepterer: true, vurdering: 'godkjent', saerskilt_varslet_i_tide: true },
        },
        { hovedkrav_varslet_i_tide: false }
      ),
    ],
  });
  const gjeldende = s.u().spor.vederlag.gjeldendeSvar!;
  const [betong, armering] = [...beloepeneILagene(gjeldende.utregning).values()];
  expect(betong).toEqual(unntak ? [40000, 120000] : [0, 40000, 120000]);
  expect(armering).toEqual([0, 80000]);
  expect([
    betong![0]! + armering![0]!,
    betong!.at(-2)! + armering![1]!,
    betong!.at(-1)! + armering![1]!,
  ]).toEqual([unntak ? 40000 : 0, 120000, 200000]);
  s.send('TE', {
    type: 'aksept',
    spor: 'vederlag',
    svar: gjeldende.id,
    regelversjon: KJERNE.regler.versjon,
  });
  expect(s.u().spor.vederlag.enighet!.grunnlag.utfall.beloep).toBe(unntak ? 40000 : 0);
});

it('RS-12 avviser 60 / 40 og godtar 40 / 60', () => {
  const s = medKrav(true);
  const vurdering = { vurdering: 'delvis', saerskilt_varslet_i_tide: false };
  expect(
    s.avvist('BH', svar(s, { ...vurdering, godkjent_beloep: 40000, begrenset_beloep: 60000 }))
  ).toBe('UGYLDIG_VURDERING');
  expect(
    s.avvist('BH', svar(s, { ...vurdering, godkjent_beloep: 60000, begrenset_beloep: 40000 }))
  ).toBeNull();
});

it('et nytt fullt svar leses uten innsigelsen i det forrige (VS-U146 punkt 12)', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', vederlagskrav([{ beskrivelse: 'Arbeid', oppgjoersform: 'regningsarbeid' }]));
  const svar = (verdi: Data) => vederlagssvar(s, { P1: { aksepterer: true, ...verdi } });
  expect(s.avvist('BH', { type: 'brev', svar: [svar({ varslet_i_tide: true })] })).toBeNull();
  s.send('BH', { type: 'brev', svar: [svar({ varslet_i_tide: false })] });
  const gjeldende = s.u().spor.vederlag.gjeldendeSvar!;
  s.send('BH', { type: 'revisjon', erstatter: gjeldende.id, svar: svar({}) });
  expect(s.u().spor.vederlag.gjeldendeSvar!.beslutningsgrunnlag.innsigelser_lest_med).toEqual([]);
});

it('lagrer standpunktene, og regner ut leddene når journalen leses', () => {
  const s = medKrav(false);
  const rad = s.send('BH', svar(s, { hvis_for_sent: 40000 }, { hovedkrav_varslet_i_tide: false }));
  const lagret = (rad.data.svar as Data[])[0]!;
  expect(lagret).toHaveProperty('regelversjon');
  expect(lagret).not.toHaveProperty('utregning');
  expect(lagret).not.toHaveProperty('beslutningsgrunnlag');
  const journal = structuredClone(s.journal);
  const ny = (journal.at(-1)!.data.svar as Data[])[0]!;
  const bel = (ny.standpunkter as Data[]).find((p) => p.art === 'beloep')!;
  bel.hvis_for_sent = 110000;
  expect(utledJournal(journal, KJERNE).forstaatt).toBe(false);
  expect(s.u().forstaatt).toBe(true);
});
