/** Feilene reviewet av fase 2 fant i vederlaget (#3560), hver med forløpet som ga den. */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { enighetensVirkning } from '../utledning/predikater.ts';
import { kravposterI, vederlagskravetErAvslaatt } from '../spor/vederlag/format.ts';
import { datoeneVedVarselet } from '../utledning/varselsdatoene.ts';
import { tidligereSvar } from '../utledning/innsigelser.ts';
import type { Standpunkt } from '../typer.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import {
  type Data,
  laast,
  PAABEROPELSE,
  sak,
  sakMedKrav,
  svar as svaret,
  vederlagskrav,
  vederlagssvar,
} from './brevsak.ts';
import { rapporten } from '../utledning/rapport.ts';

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
  it('mot et senere varsel kan leses når kravet besvares uten innsigelse (VS-U164, VS-U178)', () => {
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
    expect(tidligereSvar(s.u())).toMatchObject([
      { standpunkt: { hjemmel: '34.1.2', iTide: false }, svar: { gjelder: b } },
      { standpunkt: { hjemmel: '34.1.2', iTide: true }, varsler: [{ varsel: a }] },
    ]);
  });

  it('mot det andre varselet for kravposten vises sammen med nytt standpunkt (VS-U178)', () => {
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
    expect(brev).toContain('Byggherren har ingen innsigelse mot varselet.');
    expect(brev).not.toContain('gir opp');
    expect(tidligereSvar(s.u())).toMatchObject([
      { varsler: [{ varsel: b }], standpunkt: { iTide: false } },
      { standpunkt: { iTide: true } },
    ]);
  });

  it('beholder egen dato når en annen kravpost er uten innsigelse (VS-U178)', () => {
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
    const dato = s.journal.at(-1)!.tidsstempel.slice(0, 10);
    const brev = svar(s, { P1: { ...med, mot_varslene: [a] }, P2: uten });
    expect(brev).not.toMatch(/første gang|gjorde først/);
    expect(brev).toContain('kom for sent');
    expect(tidligereSvar(s.u())).toMatchObject([
      { dato, standpunkt: { iTide: false } },
      { standpunkt: { iTide: false } },
      { standpunkt: { iTide: true } },
    ]);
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
    expect(tidligereSvar(s.u())).toMatchObject([
      { svar: { gjelder: krav }, varsler: [{ varsel: a }] },
    ]);
    s.send('TE', { type: 'bytte_av_varsel', fra: a, til: [{ varsel: b }] });
    expect(tidligereSvar(s.u())).toMatchObject([
      { svar: { gjelder: krav }, varsler: [{ varsel: a }] },
    ]);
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
    'felles vilkår og unntak når de to første beløpene er %i kr (VS-U165, #3631)',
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
      ).replaceAll('\u00a0', ' ');
      expect(brev).toMatch(/Del [^\n]*34\.1\.2[^\n]*ikke fører frem/);
      expect(brev).toContain(`Godkjent beløp ${tall} kr`);
      expect(brev).toContain(
        `* ${tall} kr hvis innsigelsene etter punkt 34.1.2 og 34.1.3 fører frem`
      );
      expect(brev).toMatch(/\* 50 000 kr hvis varselet etter punkt 34\.1\.3 kom i tide/);
    }
  );

  it('sier ikke at en ny innsigelse ble gjort før (VS-U178)', () => {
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
      expect(brev).not.toContain('først gjort gjeldende');
      expect(tidligereSvar(s.u())).toMatchObject([
        { varsler: [{ varsel: a }] },
        { varsler: [{ varsel: a }, { varsel: b }] },
      ]);
    }
  });

  it.each([
    [{ ...SAERSKILT }, '34.1.3', 'saerskilt_varslet_i_tide', fullt],
    [JUSTERT, '34.3.3', 'varslet_i_tide', { aksepterer: true, godtar_justering: true }],
  ] as const)(
    'TK-57: etter bytte i et kort brev meddeles ingen innsigelse, tilfelle %# (VS-U178)',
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
      expect(brev).toContain('P1');
      expect(brev).toContain('Byggherren har ingen innsigelse mot varselet.');
      expect(brev).not.toMatch(/Rigging|Venting|gir opp/i);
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

  it('svaret endrer standpunkt uten å vise til varselet i et kort brev (VS-U178)', () => {
    const s = paaberopt();
    const d = dokument(s, '2026-09-20', '34.1.2');
    s.send('TE', vederlagskrav([FAST]));
    svar(s, { P1: fullt }, { hovedkrav_varslet_i_tide: false });
    s.send('TE', { type: 'viser_til_varsel', til: [d] });
    const brev = svar(s, { P1: fullt }, { hovedkrav_varslet_i_tide: true });
    expect(brev).not.toMatch(/gir opp[^\n]*20\. september/);
  });
});

describe('godtakelsen av et svar med innsigelse og krav om tilbud (OV-U115 punkt 5a og 25)', () => {
  const tilbud = { aksepterer: false, krever_tilbud: true, varslet_i_tide: true };
  const forSent = { hovedkrav_varslet_i_tide: false };
  const venterteksten = 'Kravposten venter på spesifisert tilbud og er ikke avgjort.';

  it.each([
    ['er tapt etter punkt 34.1.2', forSent, {}, false],
    ['har noe som står igjen', forSent, { staar_igjen: 'Taket' }, true],
    ['ikke rammes av innsigelsen', forSent, { hvis_for_sent: 'gjelder_ikke' }, true],
    ['bare har merknaden etter punkt 34.4', {}, { varslet_i_tide: false }, true],
  ])('kravposten som %s', (_, hele, post, venter) => {
    const s = paaberopt();
    s.send('TE', vederlagskrav([REGNING, FAST]));
    const brev = svar(
      s,
      { P1: { ...tilbud, ...post }, P2: { aksepterer: true, vurdering: 'godkjent' } },
      hele
    );
    const godtakelsen = s.send('TE', {
      type: 'aksept',
      spor: 'vederlag',
      svar: s.u().spor.vederlag.gjeldendeSvar!.id,
      regelversjon: KJERNE.regler.versjon,
    });
    const u = s.u();
    const { enigheter } = rapporten(
      [{ sakId: s.journal[0]!.sak_id, lest: u.journal, u }],
      '2026-10-30'
    ).koene[0]!.vederlag;
    const utfall = (godtakelsen.data.utsagn as { utfall: { poster: Data[] } }[])[0]!.utfall;
    expect(brev.includes(venterteksten)).toBe(venter);
    expect(laast(godtakelsen).join('\n').includes(venterteksten)).toBe(venter);
    expect(utfall.poster[0]!.godtatt).toEqual(venter ? { venter_paa: 'tilbud' } : { form: 'tapt' });
    expect(enighetensVirkning(u, 'vederlag') === null).toBe(venter);
    expect(enigheter[0]!.venter_paa_tilbud).toEqual(venter ? ['P1'] : undefined);
  });
});

describe('innsigelsen etter et bytte av varsel (VS-U178)', () => {
  it('viser bare til varslene i det nye grunnlaget etter punkt 34.1.2', () => {
    const s = paaberopt();
    const d = dokument(s, '2026-09-10', '34.1.2');
    const post = { P1: { aksepterer: true, vurdering: 'godkjent' } };
    const forSent = { hovedkrav_varslet_i_tide: false };
    s.send('TE', vederlagskrav([FAST]));
    const krav = s.u().spor.vederlag.gjeldendeKrav!;
    expect(svar(s, post, forSent)).not.toContain('gjaldt varselet');
    const tidligere = s.journal.at(-1)!.event_id;
    s.send('TE', { type: 'viser_til_varsel', til: [d] });
    const nytt = svar(s, post, forSent);
    expect(nytt).toContain('10. september 2026');
    expect(nytt).not.toMatch(/gjaldt varselet|gjorde først|jf\. innsigelsen/);
    expect(tidligereSvar(s.u())).toMatchObject([
      { dokument: tidligere, varsler: [{ varsel: krav.id, dokument: krav.dokument }] },
      {
        dokument: s.journal.at(-1)!.event_id,
        varsler: [
          { varsel: krav.id, dokument: krav.dokument },
          { dokument: d.dokument, sendt: d.dato },
        ],
      },
    ]);
  });

  it.each([
    [REGNING, '34.4', { aksepterer: true }, 'varslet_i_tide'],
    [
      { ...SAERSKILT },
      '34.1.3',
      { aksepterer: true, vurdering: 'godkjent', begrenset_beloep: 0 },
      'saerskilt_varslet_i_tide',
    ],
  ])(
    'bytte fra Venting til Rigging og nytt standpunkt for Rigging (#3462): %#',
    (post, hjemmel, vurdering, felt) => {
      const s = paaberopt();
      const hva = hjemmel === '34.4' ? 'arbeid' : 'gjelder';
      const [a] = varsle(s, { hjemmel, [hva]: 'Venting' });
      const d = dokument(s, '2026-09-20', hjemmel, 'Rigging');
      s.send('TE', vederlagskrav([{ ...post, varsler: [{ hjemmel, varsel: a }] }]));
      expect(svar(s, { P1: { ...vurdering, [felt]: false } })).not.toContain('gjaldt varselet');
      s.send('TE', { type: 'bytte_av_varsel', fra: a, til: [d] });
      expect(svar(s, { P1: { ...vurdering, [felt]: false } })).not.toContain(
        'gjaldt varselet om «Venting»'
      );
      const b = s.journal.at(-1)!.event_id;
      const innsigelsen = () =>
        s
          .u()
          .spor.vederlag.gjeldendeSvar!.standpunkter.find(
            (x) => x.art === 'rettidighet' && x.hjemmel === hjemmel
          );
      expect(tidligereSvar(s.u())).toMatchObject([
        { dato: '2026-10-06', varsler: [{ varsel: a }] },
        { dokument: b, dato: '2026-10-08', varsler: [{ varsel: d.varsel }] },
      ]);
      const uten = svar(s, { P1: { ...vurdering, begrenset_beloep: undefined, [felt]: true } });
      expect(uten).toContain('Byggherren har ingen innsigelse mot varselet.');
      expect(uten).not.toContain('gir opp');
      expect(innsigelsen()).toMatchObject({ iTide: true });
      s.send('TE', { type: 'bytte_av_varsel', fra: d.varsel, til: [{ varsel: a }] });
      svar(s, { P1: { ...vurdering, [felt]: false } });
      expect(tidligereSvar(s.u()).map(({ varsler }) => varsler.map((v) => v.varsel))).toEqual([
        [a],
        [d.varsel],
        [d.varsel],
        [a],
      ]);
    }
  );
});

it.each([true, false])(
  'brevet som avslår forholdet, sier at byggherren først frafalt pålegget (revisjon: %s)',
  (revisjon) => {
    const s = sakMedKrav();
    const forholdet = (resultat: string) => {
      const krav = s.u().spor.forhold.gjeldendeKrav!;
      const v = { resultat, grunnlag_varslet_i_tide: true };
      return svaret(
        'forhold',
        krav.id,
        v,
        regnUtSvar('forhold', v, { krav, paaberopelse: krav }, KJERNE.regler)
      );
    };
    s.send('BH', { type: 'brev', svar: [forholdet('paalegg_frafalt')] });
    const frafallet = s.u().spor.forhold.gjeldendeSvar!.id;
    if (!revisjon) s.send('TE', PAABEROPELSE);
    const avslag = forholdet('avslaatt');
    const brev = laast(
      s.send(
        'BH',
        revisjon
          ? { type: 'revisjon', erstatter: frafallet, svar: avslag }
          : { type: 'brev', svar: [avslag] }
      )
    ).join('\n');
    expect(brev).toMatch(/I brev 4 [^\n]* frafalt byggherren pålegget/);
  }
);
