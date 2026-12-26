import { describe, expect, it } from 'vitest';
import { type Data, PAABEROPELSE, sak, vederlagskrav, vederlagssvar } from './brevsak.ts';
import { KJERNE } from '../versjon.ts';
import { utledJournal } from '../sakstyper/register.ts';
import { kravposterI, utregningIVederlaget } from '../spor/vederlag/format.ts';
import { lagIVederlaget } from '../spor/vederlag/kommando.ts';

const regning = { beskrivelse: 'Rigging', oppgjoersform: 'regningsarbeid' };
const justert = { beskrivelse: 'Graving', oppgjoersform: 'enhetspriser', justert: true };
const fast = { beskrivelse: 'Betong', oppgjoersform: 'tilbud', beloep: 100000 };

function medKrav(...poster: Data[]) {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', vederlagskrav(poster));
  return s;
}
type Sak = ReturnType<typeof medKrav>;
function brev(s: Sak, poster: Record<string, Data>, hele: Data = {}) {
  const foer = s.u().spor.vederlag.gjeldendeSvar;
  const svar = vederlagssvar(s, poster, hele);
  return foer ? { type: 'revisjon', erstatter: foer.id, svar } : { type: 'brev', svar: [svar] };
}
const gjeldende = (s: Sak) => s.u().spor.vederlag.gjeldendeSvar!;
const ledd = (s: Sak) => utregningIVederlaget(gjeldende(s).utregning).poster.map((p) => p.lag);

describe('oppgjørsformene (VS-U146 punkt 15)', () => {
  it.each([
    [regning, { aksepterer: true, varslet_i_tide: true }],
    [regning, { aksepterer: true, varslet_i_tide: false }],
    [regning, { aksepterer: false, varslet_i_tide: true }],
    [justert, { aksepterer: true, varslet_i_tide: false, godtar_justering: true }],
    [justert, { aksepterer: true, varslet_i_tide: false, godtar_justering: false }],
    [
      justert,
      {
        aksepterer: false,
        varslet_i_tide: false,
        oensket_oppgjoersform: 'regningsarbeid',
        hvis_kravets_form: true,
        godtar_justering: false,
      },
    ],
  ])('et nytt svar kan sendes etter standpunkt til $beskrivelse', (post, vurdering) => {
    const s = medKrav(post);
    s.send('BH', brev(s, { P1: vurdering }));
    expect(s.u().forstaatt).toBe(true);
    s.send('BH', brev(s, { P1: vurdering }));
    expect(s.u().forstaatt).toBe(true);
  });

  it('RS-22 og RS-23 gir bare oppgjørsformene i leddene', () => {
    const s = medKrav(regning, justert);
    s.send(
      'BH',
      brev(s, {
        P1: { aksepterer: true, varslet_i_tide: true, saerskilt_varslet_i_tide: false },
        P2: { aksepterer: true, varslet_i_tide: false, godtar_justering: true },
      })
    );
    expect(ledd(s)).toEqual([
      [
        { lag: 1, oppgjoer: { form: 'regningsarbeid', begrenset_av: ['34.1.3'] } },
        { lag: 2, oppgjoer: { form: 'regningsarbeid' } },
      ],
      [
        { lag: 1, oppgjoer: { form: 'enhetspriser', justert: true, begrenset_av: ['34.3.3'] } },
        { lag: 2, oppgjoer: { form: 'enhetspriser', justert: true } },
      ],
    ]);
  });

  it('RS-46 har avslaget på justeringen foran V6 og V7', () => {
    const s = medKrav(justert);
    s.send(
      'BH',
      brev(
        s,
        {
          P1: {
            aksepterer: true,
            varslet_i_tide: false,
            godtar_justering: false,
            saerskilt_varslet_i_tide: false,
          },
        },
        { hovedkrav_varslet_i_tide: false }
      )
    );
    expect(ledd(s)[0]?.map((l) => l.oppgjoer)).toEqual([
      { form: 'tapt' },
      { form: 'enhetspriser', begrenset_av: ['34.1.3'] },
      { form: 'enhetspriser', justert: true, begrenset_av: ['34.1.3', '34.3.3'] },
      { form: 'enhetspriser', justert: true, begrenset_av: ['34.3.3'] },
      { form: 'ikke_sagt' },
    ]);
  });

  it('merknaden etter punkt 34.4 hindrer ikke sammenfall (C9)', () => {
    const s = medKrav(regning);
    const rad = s.send(
      'BH',
      brev(s, { P1: { aksepterer: true, varslet_i_tide: false, mener_om_varselet: 'mangler' } })
    );
    expect(gjeldende(s).beslutningsgrunnlag.sammenfall).toBe(true);
    expect(ledd(s)[0]).toEqual([{ lag: 1, oppgjoer: { form: 'regningsarbeid' } }]);
    const lagret = (rad.data.svar as Data[])[0]!;
    expect(lagret).not.toHaveProperty('utregning');
    expect(lagret).not.toHaveProperty('beslutningsgrunnlag');
    expect(lagret.standpunkter).toContainEqual(
      expect.objectContaining({ art: 'merknad', mener: 'mangler' })
    );
    expect(lagret.standpunkter).not.toContainEqual(
      expect.objectContaining({ art: 'rettidighet', hjemmel: '34.4' })
    );
    const journal = structuredClone(s.journal);
    const gammel = (journal.at(-1)!.data.svar as Data[])[0]!;
    const formen = (gammel.standpunkter as Data[]).find((p) => p.art === 'oppgjoersform')!;
    expect(formen).toHaveProperty('kravets_form', 'regningsarbeid');
    expect(formen).not.toHaveProperty('hjemmel');
    expect(formen).toHaveProperty('godkjenner', 'regningsarbeid');
    expect(formen).not.toHaveProperty('aksepterer');
    delete formen.kravets_form;
    formen.hjemmel = '34.4';
    expect(utledJournal(journal, KJERNE).forstaatt).toBe(false);
    expect(utledJournal(s.journal, KJERNE).forstaatt).toBe(true);
  });

  it('V7 avvises mot fast sum og regningsarbeid, og godtas mot justerte enhetspriser', () => {
    const f = medKrav(fast);
    expect(
      f.avvist(
        'BH',
        brev(f, { P1: { aksepterer: true, vurdering: 'godkjent', varslet_i_tide: false } })
      )
    ).toBe('UGYLDIG_VURDERING');
    expect(f.avvist('BH', brev(f, { P1: { aksepterer: true, vurdering: 'godkjent' } }))).toBeNull();
    const r = medKrav(regning);
    expect(
      r.avvist(
        'BH',
        brev(r, { P1: { aksepterer: true, varslet_i_tide: false, godtar_justering: true } })
      )
    ).toBe('UGYLDIG_VURDERING');
    expect(r.avvist('BH', brev(r, { P1: { aksepterer: true, varslet_i_tide: false } }))).toBeNull();
    const j = medKrav(justert);
    expect(
      j.avvist(
        'BH',
        brev(j, { P1: { aksepterer: true, varslet_i_tide: false, godtar_justering: true } })
      )
    ).toBeNull();
  });

  it('taushet om varselet avvises også etter et tidligere svar', () => {
    const s = medKrav(regning);
    const svar = (v: Data) => brev(s, { P1: { aksepterer: true, ...v } });
    expect(s.avvist('BH', svar({}))).toBe('UGYLDIG_VURDERING');
    expect(s.vis('BH', svar({ varslet_i_tide: true }))!.join(' ')).not.toContain(
      'gir opp innsigelsen'
    );
    s.send('BH', svar({ varslet_i_tide: false }));
    expect(s.avvist('BH', svar({}))).toBe('UGYLDIG_VURDERING');
    expect(s.avvist('BH', svar({ varslet_i_tide: true }))).toBeNull();
  });

  it('bare én kravpost rammes av innsigelsen i virkningene, brevet, linjen og utkastet', () => {
    const s = medKrav(justert, fast);
    const kommando = brev(s, {
      P1: { aksepterer: true, varslet_i_tide: false, godtar_justering: true },
      P2: { aksepterer: true, vurdering: 'godkjent' },
    });
    const [p1, p2] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
    const [utkast] = kommando.svar as Data[];
    const lag = lagIVederlaget(utkast as never, s.u(), KJERNE.regler).standpunkter;
    expect(lag.find((l) => l.art === 'beloep' && l.gjelder === p2!.id)?.virkning).toBe(
      'upaavirket'
    );
    const teksten = s.vis('BH', kommando)!.join(' ');
    expect(teksten).toContain('juster');
    s.send('BH', kommando);
    const { standpunkter, beslutningsgrunnlag } = gjeldende(s);
    const innsigelse = standpunkter.find((x) => x.art === 'rettidighet' && x.hjemmel === '34.3.3')!;
    expect(innsigelse).toMatchObject({ gjelder: p1!.id });
    expect(
      beslutningsgrunnlag.virkninger.find((x) => x.standpunkt === innsigelse.id)?.virkning
    ).toBe(1);
    expect(JSON.stringify(beslutningsgrunnlag.linje)).toContain('P1');
    expect(JSON.stringify(beslutningsgrunnlag.linje)).toContain('P2');
  });
});

it('C8 avviser samme varsel to ganger og godtar én henvisning', () => {
  const s = medKrav(justert);
  const varsel = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.varsler![0]!.id;
  const svar = (varsler: string[]) =>
    brev(s, {
      P1: {
        aksepterer: true,
        varslet_i_tide: false,
        godtar_justering: true,
        mot_varslene: varsler,
      },
    });
  expect(s.avvist('BH', svar([varsel, varsel]))).toBe('UGYLDIG_VURDERING');
  expect(s.avvist('BH', svar([varsel]))).toBeNull();
});

it('VS-U164 lar byggherren beskrive med ord hva som står igjen', () => {
  const s = medKrav(regning);
  const svar = (v: Data) =>
    brev(
      s,
      { P1: { aksepterer: true, varslet_i_tide: true, ...v } },
      { hovedkrav_varslet_i_tide: false }
    );
  expect(s.avvist('BH', svar({ hvis_for_sent: 100 }))).toBe('UGYLDIG_VURDERING');
  const kommando = svar({ staar_igjen: 'Arbeidet etter 1. oktober' });
  expect(s.vis('BH', kommando)!.join(' ')).toContain('Arbeidet etter 1. oktober');
  s.send('BH', kommando);
  expect(ledd(s)[0]?.[0]).toEqual({
    lag: 1,
    oppgjoer: { form: 'regningsarbeid', staar_igjen: 'Arbeidet etter 1. oktober' },
  });
});

it('RS-31 og RS-45 har justeringen subsidiært til den andre formen og avslaget foran V7', () => {
  const s = medKrav(justert);
  const svar = (v: Data) =>
    brev(s, {
      P1: {
        aksepterer: false,
        varslet_i_tide: false,
        oensket_oppgjoersform: 'regningsarbeid',
        ...v,
      },
    });
  expect(s.avvist('BH', svar({}))).toBe('UGYLDIG_VURDERING');
  s.send('BH', svar({ hvis_kravets_form: true, godtar_justering: true }));
  expect(ledd(s)[0]?.map((l) => l.oppgjoer)).toEqual([
    { form: 'regningsarbeid' },
    { form: 'enhetspriser', justert: true, begrenset_av: ['34.3.3'] },
    { form: 'enhetspriser', justert: true },
  ]);
  s.send('BH', svar({ hvis_kravets_form: true, godtar_justering: false }));
  expect(ledd(s)[0]?.map((l) => l.oppgjoer)).toEqual([
    { form: 'regningsarbeid' },
    { form: 'enhetspriser' },
    { form: 'enhetspriser', justert: true, begrenset_av: ['34.3.3'] },
    { form: 'ikke_sagt' },
  ]);
});
