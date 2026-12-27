/** Feilene reviewet av fase 2 fant i vederlaget (#3560), hver med forløpet som ga den. */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { kravposterI, vederlagskravetErAvslaatt } from '../spor/vederlag/format.ts';
import { datoeneVedVarselet } from '../utledning/varselsdatoene.ts';
import { innsigelseneFoer } from '../utledning/innsigelser.ts';
import type { Standpunkt } from '../typer.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import { type Data, laast, PAABEROPELSE, sak, vederlagskrav, vederlagssvar } from './brevsak.ts';

const REGNING = { beskrivelse: 'Graving', oppgjoersform: 'regningsarbeid' };
const JUSTERT = {
  beskrivelse: 'Betong',
  oppgjoersform: 'enhetspriser',
  justert: true,
  enhetspris: '100 kr per enhet',
};
const FAST = { beskrivelse: 'Rydding', oppgjoersform: 'tilbud', beloep: 50000 };
const SAERSKILT = { ...FAST, saerskilt: 'produktivitet' };

type Sak = ReturnType<typeof sak>;
const paaberopt = (): Sak => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  return s;
};
const dokument = (s: Sak, sendt: string, hjemmel: string, gjelder?: string) => {
  const rad = s.send('TE', {
    type: 'registrert_brev',
    innhold: [
      { avsender: 'TE', art: 'varsel', spor: 'vederlag', hjemmel, ...(gjelder ? { gjelder } : {}) },
    ],
    sendt,
    ...SOM_BREV,
    dokumentasjon: [randomUUID()],
  });
  const varsel = (rad.data.innhold as { varsel_id: string }[])[0]!.varsel_id;
  return { varsel, dokument: rad.event_id, dato: sendt };
};
const varsle = (s: Sak, ...varsler: Data[]): string[] =>
  (s.send('TE', { type: 'send_varsel', varsler }).data.utsagn as { id: string }[]).map((u) => u.id);
const postene = (s: Sak) => kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
const svarbrev = (s: Sak, poster: Record<string, Data>, hele: Data = {}) => {
  const foer = s.u().spor.vederlag.gjeldendeSvar;
  const svar = vederlagssvar(s, poster, hele);
  return foer ? { type: 'revisjon', erstatter: foer.id, svar } : { type: 'brev', svar: [svar] };
};
const svar = (s: Sak, poster: Record<string, Data>, hele: Data = {}) =>
  laast(s.send('BH', svarbrev(s, poster, hele))).join('\n');
const forSeg = (gjelder: string, vurderinger: Data) => ({
  type: 'brev',
  svar: [
    { spor: 'vederlag', gjelder, regelversjon: KJERNE.regler.versjon, vurderinger, resultat: {} },
  ],
});

describe('valget av varsel', () => {
  it('kreves når varselet bare står i et dokument (VS-U146 punkt 9 og 10)', () => {
    const s = paaberopt();
    const d = dokument(s, '2026-09-20', '34.4', 'Graving');
    const krav = (varsler?: Data[]) => vederlagskrav([{ ...REGNING, ...(varsler && { varsler }) }]);
    expect(s.avvist('TE', krav())).toBe('VARSELVALGET_MANGLER');
    expect(s.avvist('TE', krav([{ hjemmel: '34.4', kravet: true }]))).toBeNull();
    expect(s.avvist('TE', krav([{ hjemmel: '34.4', ...d }]))).toBeNull();
  });

  it('kan få en kunnskapsdato etter et bytte til et varsel i et dokument (VS-U146 punkt 11 og 17)', () => {
    const s = paaberopt();
    const d = dokument(s, '2026-09-20', '34.1.3', 'Forstyrrelser');
    s.send('TE', vederlagskrav([{ ...SAERSKILT, varsler: [{ hjemmel: '34.1.3', kravet: true }] }]));
    const fra = postene(s)[0]!.varsler![0]!.id;
    s.send('TE', { type: 'bytte_av_varsel', fra, til: [d] });
    s.send('TE', {
      type: 'kunnskapsdato',
      gjelder: postene(s)[0]!.varsler![0]!.id,
      klar_over_utgiftene: '2026-09-18',
    });
    expect(s.u().forstaatt).toBe(true);
  });
});

describe('datoene ved spørsmålet om varselet etter punkt 34.1.2 (VS-U164)', () => {
  const datoen = (s: Sak) => datoeneVedVarselet(s.u(), '34.1.2').varselet;
  const svikt = {
    ...PAABEROPELSE,
    innhold: {
      hovedkategori: 'svikt',
      underkategori: 'medvirkning',
      klar_over_forholdet: '2026-09-01',
    },
  };

  it.each(['kravet', 'et kort brev'])(
    'gir dokumentet %s viser til, også etter en retting',
    (hvor) => {
      const s = sak();
      s.send('TE', svikt);
      const d = dokument(s, '2026-09-20', '34.1.2');
      s.send('TE', vederlagskrav([FAST], hvor === 'kravet' ? { viser_til: [d] } : {}));
      if (hvor !== 'kravet') s.send('TE', { type: 'viser_til_varsel', til: [d] });
      expect(datoen(s)).toEqual({ id: d.varsel, dokument: d.dokument, dato: '2026-09-20' });
      s.send('TE', { type: 'retting_av_varseldato', varsel: d.varsel, til: '2026-09-18' });
      expect(datoen(s)?.dato).toBe('2026-09-18');
    }
  );

  it('gir det første varselet når saken har flere, også ved en endring', () => {
    const s = paaberopt();
    const [a] = varsle(s, { hjemmel: '34.1.2' });
    varsle(s, { hjemmel: '34.1.2' });
    s.send('TE', vederlagskrav([FAST]));
    expect(datoen(s)?.id).toBe(a);
  });

  it('gir ikke kravet som varsel ved en endring (OV-U15)', () => {
    const s = paaberopt();
    s.send('TE', vederlagskrav([FAST]));
    expect(datoen(s)).toBeNull();
  });
});

describe('innsigelsen gjelder sitt eget varsel', () => {
  it('mot et senere varsel står når kravet besvares uten innsigelse (VS-U164, VS-U146 punkt 12)', () => {
    const s = paaberopt();
    const [a] = varsle(s, { hjemmel: '34.1.2' });
    s.send('TE', vederlagskrav([FAST]));
    const [b] = varsle(s, { hjemmel: '34.1.2' });
    s.send('BH', forSeg(b!, { varslet_i_tide: false }));
    svar(
      s,
      { P1: { aksepterer: true, vurdering: 'delvis', godkjent_beloep: 20000 } },
      { hovedkrav_varslet_i_tide: true }
    );
    expect(a).toBeDefined();
    expect(innsigelseneFoer(s.u(), 'vederlag', b)).toMatchObject([
      { gjelder: b, hjemmel: '34.1.2' },
    ]);
  });

  it('mot det andre varselet for kravposten er frafalt når svaret er uten den (VS-U146 punkt 12)', () => {
    const s = paaberopt();
    const [a, b] = varsle(
      s,
      { hjemmel: '34.3.3', arbeid: 'Betong' },
      { hjemmel: '34.3.3', arbeid: 'Armering' }
    );
    s.send(
      'TE',
      vederlagskrav([
        { ...JUSTERT, varsler: [a, b].map((varsel) => ({ hjemmel: '34.3.3', varsel })) },
      ])
    );
    const uten = { aksepterer: true, varslet_i_tide: true, godtar_justering: true };
    svar(s, { P1: { ...uten, varslet_i_tide: false, mot_varslene: [b] } });
    const brev = svar(s, { P1: uten });
    expect(brev).toMatch(/gir opp innsigelsen i brev 4 [^\n]* om «Armering»/);
    expect(brev).not.toMatch(/gir opp[^\n]*«Betong»/);
  });

  it('har datoen fra det første svaret, også når en annen kravpost er uten innsigelse (VS-U146 punkt 13)', () => {
    const s = paaberopt();
    const [a] = varsle(s, { hjemmel: '34.3.3', arbeid: 'Betong' });
    const varsler = [{ hjemmel: '34.3.3', varsel: a }];
    s.send(
      'TE',
      vederlagskrav([
        { ...JUSTERT, varsler },
        { ...JUSTERT, beskrivelse: 'Mur', varsler },
      ])
    );
    const uten = { aksepterer: true, varslet_i_tide: true, godtar_justering: true };
    const med = { ...uten, varslet_i_tide: false };
    svar(s, { P1: med, P2: uten });
    const foerste = s.journal.at(-1)!.tidsstempel.slice(8, 10);
    const brev = svar(s, { P1: { ...med, mot_varslene: [a] }, P2: uten });
    expect(brev).toMatch(
      new RegExp(`(første gang|først)[^\\n]*${Number(foerste)}\\. oktober 2026`)
    );
  });

  it('gjelder det nye varselet etter et bytte, også når kravposten ikke trenger det (VS-U167)', () => {
    const s = paaberopt();
    const [a, b] = varsle(
      s,
      { hjemmel: '34.1.3', gjelder: 'Venting' },
      { hjemmel: '34.1.3', gjelder: 'Rigging' }
    );
    s.send('TE', vederlagskrav([{ ...FAST, varsler: [{ hjemmel: '34.1.3', varsel: a }] }]));
    const uten = { aksepterer: true, vurdering: 'delvis', godkjent_beloep: 20000 };
    svar(s, { P1: { ...uten, saerskilt_varslet_i_tide: false, begrenset_beloep: 0 } });
    const krav = s.u().spor.vederlag.gjeldendeKrav!.id;
    expect(innsigelseneFoer(s.u(), 'vederlag', krav)).toHaveLength(1);
    s.send('TE', { type: 'bytte_av_varsel', fra: a, til: [{ varsel: b }] });
    expect(innsigelseneFoer(s.u(), 'vederlag', krav)).toEqual([]);
  });
});

describe('brevet sier det samme som svaret', () => {
  it('om det som står igjen når byggherren krever tilbud (VS-U164)', () => {
    const brevet = (staarIgjen: string) => {
      const s = paaberopt();
      s.send('TE', vederlagskrav([REGNING]));
      return svar(
        s,
        {
          P1: {
            aksepterer: false,
            krever_tilbud: true,
            varslet_i_tide: true,
            staar_igjen: staarIgjen,
          },
        },
        { hovedkrav_varslet_i_tide: false }
      );
    };
    expect(brevet('Arbeidet med fundamentene')).toContain('Arbeidet med fundamentene');
    expect(brevet('Arbeidet med taket')).toContain('Arbeidet med taket');
  });

  it('om avslaget foran en felles innsigelse etter punkt 34.3.3 (VS-U158)', () => {
    const s = paaberopt();
    const [a] = varsle(s, { hjemmel: '34.3.3', arbeid: 'Betong' });
    const varsler = [{ hjemmel: '34.3.3', varsel: a }];
    s.send(
      'TE',
      vederlagskrav([
        { ...JUSTERT, varsler },
        { ...JUSTERT, beskrivelse: 'Mur', varsler },
      ])
    );
    const post = { aksepterer: true, varslet_i_tide: false, godtar_justering: false };
    const brev = svar(s, { P1: post, P2: post });
    expect(brev.indexOf('avslår')).toBeLessThan(brev.indexOf('kom for sent'));
  });

  it('om hvilket av to varsler i kravet som er byttet (VS-U146 punkt 8 og 11)', () => {
    const s = paaberopt();
    const d = dokument(s, '2026-09-20', '34.3.3', 'Stein');
    s.send(
      'TE',
      vederlagskrav([
        {
          ...JUSTERT,
          varsler: ['Betong', 'Armering'].map((gjelder) => ({
            hjemmel: '34.3.3',
            kravet: true,
            gjelder,
          })),
        },
      ])
    );
    const [betong, armering] = postene(s)[0]!.varsler!.map((v) => v.id);
    const bytt = (fra: string) => s.vis('TE', { type: 'bytte_av_varsel', fra, til: [d] })!;
    expect(bytt(betong!)).not.toEqual(bytt(armering!));
  });

  it('om datoen for varselet etter punkt 34.1.2 når den er rettet (VS-U146 punkt 11)', () => {
    const s = paaberopt();
    const d = dokument(s, '2026-09-20', '34.1.2');
    s.send('TE', vederlagskrav([FAST], { viser_til: [d] }));
    s.send('TE', { type: 'retting_av_varseldato', varsel: d.varsel, til: '2026-09-18' });
    const brev = svar(
      s,
      { P1: { aksepterer: true, vurdering: 'godkjent' } },
      { hovedkrav_varslet_i_tide: false }
    );
    expect(brev).toContain('18. september 2026');
    expect(brev).not.toContain('20. september 2026');
  });
});

describe('utfallet', () => {
  it.each([
    [{ hovedkrav_varslet_i_tide: false }, {}, true],
    [{ hovedkrav_varslet_i_tide: false }, { hvis_for_sent: 'gjelder_ikke' }, false],
    [{}, {}, false],
  ])(
    '%j og %j avslår kravposten som ellers skal bli 0 kr: %s (EO-U73 ledd 1)',
    (hele, post, avslaatt) => {
      const s = paaberopt();
      s.send('TE', vederlagskrav([FAST, { ...FAST, beskrivelse: 'Mur' }]));
      const krav = s.u().spor.vederlag.gjeldendeKrav!;
      const foerste = {
        gjelder: postene(s)[0]!.id,
        aksepterer: true,
        vurdering: 'delvis',
        godkjent_beloep: 0,
        blir_null: true,
        ...post,
      };
      const andre = { gjelder: postene(s)[1]!.id, aksepterer: true, vurdering: 'avslaatt' };
      const iTide = { hovedkrav_varslet_i_tide: true, ...hele };
      const utregning = regnUtSvar(
        'vederlag',
        { ...iTide, kravposter: [foerste, andre] },
        { krav, paaberopelse: s.u().spor.forhold.gjeldendeKrav },
        KJERNE.regler
      );
      const standpunkter = [
        {
          id: 'a',
          art: 'rettidighet',
          gjelder: 'v',
          hjemmel: '34.1.2',
          iTide: iTide.hovedkrav_varslet_i_tide,
        },
        {
          id: 'b',
          art: 'beloep',
          gjelder: foerste.gjelder,
          resultat: 'delvis_godkjent',
          blirNull: true,
          ...('hvis_for_sent' in post ? { hvisForSent: 'gjelder_ikke' } : {}),
        },
      ] as Standpunkt[];
      expect(vederlagskravetErAvslaatt({ standpunkter, utregning }, foerste.gjelder)).toBe(
        avslaatt
      );
      expect(utregning.resultat).toBe(avslaatt ? 'avslaatt' : 'delvis_godkjent');
    }
  );
});

describe('leddene og varslene i brevet', () => {
  const fullt = { aksepterer: true, vurdering: 'godkjent' };

  it.each([0, 300])(
    'siste ledd nevner alle innsigelsene foran når de to første er %i kr (VS-U165)',
    (tall) => {
      const s = paaberopt();
      s.send('TE', vederlagskrav([FAST]));
      const brev = svar(
        s,
        {
          P1: {
            ...fullt,
            saerskilt_varslet_i_tide: false,
            begrenset_beloep: tall,
            hvis_for_sent: tall,
          },
        },
        { hovedkrav_varslet_i_tide: false }
      );
      expect(brev).toMatch(/ingen av innsigelsene [^\n]*34.1.2 og 34.1.3 fører frem 50/);
    }
  );

  it('sier ikke at en ny innsigelse ble gjort før (VS-U146 punkt 13)', () => {
    for (const [post, hjemmel, felt] of [
      [JUSTERT, '34.3.3', { godtar_justering: true }],
      [REGNING, '34.4', {}],
    ] as const) {
      const s = paaberopt();
      const [a, b] = varsle(s, { hjemmel, arbeid: 'Betong' }, { hjemmel, arbeid: 'Armering' });
      s.send(
        'TE',
        vederlagskrav([{ ...post, varsler: [a, b].map((varsel) => ({ hjemmel, varsel })) }])
      );
      const forSent = { aksepterer: true, varslet_i_tide: false, ...felt };
      svar(s, { P1: { ...forSent, mot_varslene: [a] } });
      const brev = svar(s, { P1: forSent });
      expect(brev).not.toContain('jf. innsigelsen');
      expect(brev).toMatch(
        /Innsigelsen mot varselet om «Betong»[^\n]*først gjort gjeldende i brev 4/
      );
      expect(brev).not.toMatch(/Innsigelsen mot varselet om «Armering»/);
    }
  });

  it.each([
    [{ ...SAERSKILT }, '34.1.3', 'saerskilt_varslet_i_tide', fullt],
    [JUSTERT, '34.3.3', 'varslet_i_tide', { aksepterer: true, godtar_justering: true }],
  ] as const)(
    'sier at innsigelsen ikke gjelder varselet etter et bytte: %# (VS-U146 punkt 12)',
    (post, hjemmel, felt, svaret) => {
      const s = paaberopt();
      const hva = hjemmel === '34.1.3' ? 'gjelder' : 'arbeid';
      const [a, b] = varsle(s, { hjemmel, [hva]: 'Venting' }, { hjemmel, [hva]: 'Rigging' });
      s.send('TE', vederlagskrav([{ ...post, varsler: [{ hjemmel, varsel: a }] }]));
      svar(s, {
        P1: { ...svaret, [felt]: false, ...(hjemmel === '34.1.3' && { begrenset_beloep: 0 }) },
      });
      s.send('TE', { type: 'bytte_av_varsel', fra: a, til: [{ varsel: b }] });
      const brev = svar(s, { P1: { ...svaret, [felt]: true } });
      expect(brev).not.toContain('gir opp');
      expect(brev).toContain('gjelder ikke varselet P1 viser til nå');
    }
  );

  it.each([
    [JUSTERT, '34.3.3'],
    [REGNING, '34.4'],
  ])('kravet sier hva varselet i det gjelder (VS-U146 punkt 8): %#', (post, hjemmel) => {
    const s = paaberopt();
    const krav = vederlagskrav([
      { ...post, varsler: [{ hjemmel, kravet: true, gjelder: 'Fjellet' }] },
    ]);
    expect(s.vis('TE', krav)!.join('\n')).toContain('Varselet gjelder «Fjellet».');
  });

  it('kravet viser til varselet etter punkt 34.1.2 også ved en endring (VS-U164)', () => {
    const s = paaberopt();
    const d = dokument(s, '2026-09-20', '34.1.2');
    const brevet = (rest: Data) => s.vis('TE', vederlagskrav([FAST], rest))!.join('\n');
    expect(brevet({ viser_til: [d] })).toContain('20. september 2026');
    expect(brevet({})).not.toContain('34.1.2');
  });

  it('avslaget på justeringen står én gang og uten vilkår når byggherren krever tilbud (LV-U107)', () => {
    const s = paaberopt();
    s.send('TE', vederlagskrav([JUSTERT]));
    const brev = svar(s, {
      P1: {
        aksepterer: false,
        oensket_oppgjoersform: 'enhetspriser',
        krever_tilbud: true,
        varslet_i_tide: true,
        godtar_justering: false,
      },
    });
    expect(brev.match(/bestrider at enhetsprisene skal justeres/g)).toHaveLength(1);
    expect(brev).not.toContain('gjelder bare hvis avslaget på justeringen');
  });

  it('svaret nevner varselet innsigelsen lagres mot når et kort brev viser til et eldre (VS-U164)', () => {
    const s = paaberopt();
    const ny = dokument(s, '2026-09-22', '34.1.2');
    const eldre = dokument(s, '2026-09-10', '34.1.2');
    s.send('TE', vederlagskrav([FAST], { viser_til: [ny] }));
    s.send('TE', { type: 'viser_til_varsel', til: [eldre] });
    const brev = svar(s, { P1: fullt }, { hovedkrav_varslet_i_tide: false });
    expect(brev).toContain('10. september 2026');
    expect(brev).toContain('22. september 2026');
  });

  it('svaret gir opp innsigelsen mot kravet, og ikke mot varselet et kort brev viser til (VS-U146 punkt 12)', () => {
    const s = paaberopt();
    const d = dokument(s, '2026-09-20', '34.1.2');
    s.send('TE', vederlagskrav([FAST]));
    svar(s, { P1: fullt }, { hovedkrav_varslet_i_tide: false });
    s.send('TE', { type: 'viser_til_varsel', til: [d] });
    const brev = svar(s, { P1: fullt }, { hovedkrav_varslet_i_tide: true });
    expect(brev).not.toMatch(/gir opp[^\n]*20\. september/);
  });
});
