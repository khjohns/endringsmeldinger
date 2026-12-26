/**
 * Flere varsler i ett brev, med arbeidet varselet gjelder (BF-37, punkt 5 i #1823). Kildene er
 * VS-U87 punkt 23, 27 og 28 og beslutningsdelen, og formen er arbeidsvalg 1 og 2 26.11 i #2408.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { lesJournal } from '../format/leser.ts';
import { KJERNE } from '../versjon.ts';
import { KLAR_OVER, laast, PAABEROPELSE, sak, svar, tilbud, type Data } from './brevsak.ts';
import { SOM_BREV, varselpunktet } from './brevet.ts';

const GRAVING = 'Graving ved kum 4';
const FJERNVARME = 'Omlegging av fjernvarmerøret';
const OGSAA_VARSEL_3412 =
  'Dette er også et varsel om vederlagsjustering etter NS 8407 punkt\u00a034.1.2.';
const varselteksten = (arbeid: string) =>
  `Totalentreprenøren varsler at arbeidet «${arbeid}» utføres som regningsarbeid etter NS 8407 punkt\u00a034.4.`;
/** Innledningen i svaret på varselet, med arbeidet. */
const svaretGjelder = (arbeid: string) =>
  `Byggherren svarer på varselet om regningsarbeid for arbeidet «${arbeid}» i brev 2 av 3. oktober 2026.`;
/** LV-U109. */
const IKKE_VARSLET =
  'Varsel før oppstart punkt\u00a034.4 Byggherren gjør gjeldende at totalentreprenøren ikke varslet før arbeidet ble igangsatt.';

const sendVarsler = (...varsler: Data[]) => ({ type: 'send_varsel', varsler });
const registrer = (...varsler: Data[]) => ({
  type: 'registrert_brev',
  ...SOM_BREV,
  innhold: varsler.map(varselpunktet),
  sendt: '2026-09-28',
  dokumentasjon: [randomUUID()],
});

/** Påberopelsen (svikt, så punkt 34.1.2 krever varsel) i brev 1. */
function paaberopt() {
  const s = sak();
  s.send('TE', {
    ...PAABEROPELSE,
    innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
  });
  return s;
}

const regningsarbeid = (h: Data = {}) => ({
  type: 'krav',
  spor: 'vederlag',
  innhold: {
    kravposter: [{ beskrivelse: 'Graving', oppgjoersform: 'regningsarbeid', ...h }],
  },
});

describe('flere varsler i ett brev fra løsningen (BF-37, VS-U87 punkt 27 og beslutningsdelen)', () => {
  it('F-1: to varsler etter punkt 34.4 for to arbeider er ett brev med to utsagn, hvert med arbeidet, og ett avsnitt per varsel i delen «Varsler» (BL-18, U-6, D-1, D-3, VS-U102)', () => {
    const s = paaberopt();
    const rad = s.send(
      'TE',
      sendVarsler({ hjemmel: '34.4', arbeid: GRAVING }, { hjemmel: '34.4', arbeid: FJERNVARME })
    );
    expect((rad.data.utsagn as Data[]).map((u) => [u.hjemmel, u.arbeid])).toEqual([
      ['34.4', GRAVING],
      ['34.4', FJERNVARME],
    ]);
    expect(laast(rad).slice(1)).toEqual([
      `2 Varsler\n\n${varselteksten(GRAVING)} ${OGSAA_VARSEL_3412}`,
      varselteksten(FJERNVARME),
    ]);
    expect(s.u().spor.vederlag.kravpostvarsler.map((v) => v.dokument)).toEqual([
      rad.event_id,
      rad.event_id,
    ]);
    expect(s.u().forstaatt).toBe(true);
  });

  it('F-1: en kravpost viser til ett av varslene i brevet, og kravet sendes ikke uten valget når saken har et varsel ingen kravpost viser til (VS-U87 punkt 23)', () => {
    const s = paaberopt();
    const rad = s.send(
      'TE',
      sendVarsler({ hjemmel: '34.4', arbeid: GRAVING }, { hjemmel: '34.4', arbeid: FJERNVARME })
    );
    const [graving] = (rad.data.utsagn as Data[]).map((u) => u.id as string);
    expect(s.avvist('TE', regningsarbeid())).not.toBeNull();
    s.send('TE', regningsarbeid({ varsel: { art: 'gitt', varsel: graving } }));
    const [post] = s.u().spor.vederlag.gjeldendeKrav!.innhold.kravposter as Data[];
    expect(post.varsel).toEqual({ art: 'gitt', varsel: graving });
    // VS-U87 punkt 27: arbeidet skiller varslene i samme brev.
    expect(laast(s.journal.at(-1)!).join(' ')).toContain(
      `Totalentreprenøren varslet i brev 2 av 3. oktober 2026 at arbeidet i P1 utføres som regningsarbeid (punkt\u00a034.4). Varselet gjelder arbeidet «${GRAVING}».`
    );
  });

  it('varsler etter ulike bestemmelser i vederlaget står i samme brev, med varselet om særskilt justering og datoen (VS-U87 punkt 27, VS-U86 punkt 12)', () => {
    const s = paaberopt();
    const rad = s.send(
      'TE',
      sendVarsler(
        { hjemmel: '34.1.2' },
        { hjemmel: '34.1.3', klar_over_utgiftene: '2026-09-28' },
        { hjemmel: '34.3.3', arbeid: GRAVING }
      )
    );
    expect(laast(rad).slice(1)).toEqual([
      '2 Varsler\n\nTotalentreprenøren varsler krav om justering av vederlaget etter NS 8407 punkt\u00a034.1.2.',
      expect.stringMatching(/^Totalentreprenøren varsler særskilt krav .* punkt.34\.1\.3 annet og/),
      expect.stringMatching(/^Totalentreprenøren varsler krav om justering av enhetsprisene/),
    ]);
    expect(laast(rad)[2]).toContain(
      'Totalentreprenøren oppgir å ha blitt klar over at utgiftene ville påløpe 28. september 2026.'
    );
    const v = s.u().spor.vederlag;
    expect([v.varsler['34.1.2']?.dokument, v.varsler['34.1.3']?.dokument]).toEqual([
      rad.event_id,
      rad.event_id,
    ]);
  });

  it('svaret på ett av to varsler i samme brev nevner arbeidet, så det sier hvilket varsel det gjelder (VS-U87 punkt 27, D-6, LV-U4 punkt 7)', () => {
    const s = paaberopt();
    const rad = s.send(
      'TE',
      sendVarsler({ hjemmel: '34.4', arbeid: GRAVING }, { hjemmel: '34.4', arbeid: FJERNVARME })
    );
    const fjernvarme = (rad.data.utsagn as Data[])[1]!.id as string;
    const svaret = s.send('BH', {
      type: 'brev',
      svar: [svar('vederlag', fjernvarme, { varslet_i_tide: false }, {}, null)],
    });
    const tekst = laast(svaret).join('\n\n');
    expect(tekst).toContain(svaretGjelder(FJERNVARME));
    expect(tekst).not.toContain(GRAVING);
  });

  it('ett varsel fra løsningen står i en del med navnet på varselet, med arbeidet (BL-18, VS-U15, VS-U87 punkt 27, VS-U102)', () => {
    const s = paaberopt();
    const rad = s.send('TE', sendVarsler({ hjemmel: '34.4', arbeid: GRAVING }));
    expect(laast(rad).slice(1)).toEqual([
      `2 Varsel før regningsarbeidet settes i gang\n\n${varselteksten(GRAVING)} ${OGSAA_VARSEL_3412}`,
    ]);
  });
});

describe('arbeidet varselet gjelder (VS-U87 punkt 27, arbeidsvalg 1 26.11 i #2408)', () => {
  it.each(['34.3.3', '34.4'])(
    'F-2: et varsel etter punkt %s fra løsningen sendes ikke uten arbeidet, og kontrollsaken med arbeidet godtas',
    (hjemmel) => {
      const s = paaberopt();
      expect(s.avvisning('TE', sendVarsler({ hjemmel }))?.melding).toContain(
        '$.varsler[0].arbeid: mangler'
      );
      expect(s.avvist('TE', sendVarsler({ hjemmel, arbeid: GRAVING }))).toBeNull();
    }
  );

  it('arbeidet kan ikke være blankt i et varsel fra løsningen (VS-U87 punkt 27)', () => {
    expect(
      paaberopt().avvisning('TE', sendVarsler({ hjemmel: '34.4', arbeid: '  ' }))?.melding
    ).toContain('$.varsler[0].arbeid: mangler');
  });

  it('F-5: ved registrering er arbeidet valgfritt, og datoen gjelder alle varslene (D-4)', () => {
    const s = paaberopt();
    const rad = s.send(
      'TE',
      registrer({ hjemmel: '34.4' }, { hjemmel: '34.3.3', arbeid: GRAVING })
    );
    expect((rad.data.utsagn as Data[]).map((u) => u.arbeid ?? null)).toEqual([null, GRAVING]);
    expect(rad.data.opplysninger).toMatchObject([{ hva: 'sendt', dato: '2026-09-28' }]);
  });

  it.each(['34.1.2', '34.1.3'])(
    'varselet etter punkt %s har ingen beskrivelse av arbeidet, sendt eller registrert',
    (hjemmel) => {
      const s = paaberopt();
      for (const k of [sendVarsler, registrer])
        expect(s.avvisning('TE', k({ hjemmel, arbeid: GRAVING }))?.melding).toContain(
          `$.varsler[0].arbeid: varselet etter punkt ${hjemmel} har ingen beskrivelse av arbeidet`
        );
    }
  );

  it('et lagret varsel etter punkt 34.1.2 med arbeidet er ikke forstått (MM-U2)', () => {
    const s = paaberopt();
    const rad = s.send('TE', sendVarsler({ hjemmel: '34.1.2' }));
    const endret = structuredClone(rad);
    (endret.data.utsagn as Data[])[0]!.arbeid = GRAVING;
    const lest = lesJournal([...s.journal.slice(0, -1), endret], KJERNE.leserformat).at(-1)!;
    expect(lest.art).toBe('ukjent');
  });
});

describe('varslene i brevet og sporene (beslutningsdelen i VS-U87, D-1–D-4 i BF-37)', () => {
  it('et brev fra løsningen har ikke varsler i både vederlaget og fristforlengelsen, men et registrert brev har begge (D-1, D-4)', () => {
    const s = paaberopt();
    expect(
      s.avvisning('TE', sendVarsler({ hjemmel: '34.1.2' }, { hjemmel: '33.4' }))?.melding
    ).toContain('varslene i et brev fra løsningen står i ett spor');
    const rad = s.send('TE', registrer({ hjemmel: '34.1.2' }, { hjemmel: '33.4' }));
    const u = s.u();
    expect([
      u.spor.vederlag.varsler['34.1.2']?.dokument,
      u.spor.frist.varsler['33.4']?.dokument,
    ]).toEqual([rad.event_id, rad.event_id]);
  });

  it('et brev sendt utenfor løsningen med varselet etter punkt 32.2 og varsler i vederlaget og fristforlengelsen legges til én gang med alle varslene (svaret A 26.11 i #1823)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const rad = s.send(
      'TE',
      registrer({ hjemmel: '32.2' }, { hjemmel: '34.1.2' }, { hjemmel: '33.4' })
    );
    const u = s.u();
    expect([
      u.spor.forhold.varsler['32.2']?.dokument,
      u.spor.vederlag.varsler['34.1.2']?.dokument,
      u.spor.frist.varsler['33.4']?.dokument,
    ]).toEqual([rad.event_id, rad.event_id, rad.event_id]);
    expect(u.forstaatt).toBe(true);
  });

  it('et lagret brev med ett varsel og punktet for varselet er ikke forstått, for kjernen skriver det uten punkt (MM-U2, U-6)', () => {
    const s = paaberopt();
    const rad = s.send('TE', sendVarsler({ hjemmel: '34.4', arbeid: GRAVING }));
    const endret = structuredClone(rad);
    (endret.data.brevtekst as Data[])[0]!.punkt = 'varsel';
    const lest = lesJournal([...s.journal.slice(0, -1), endret], KJERNE.leserformat).at(-1)!;
    expect(lest.art).toBe('ukjent');
  });

  it('to varsler etter samme bestemmelse er bare mulig etter punkt 34.3.3 og 34.4 (D-2)', () => {
    const s = paaberopt();
    expect(
      s.avvisning('TE', sendVarsler({ hjemmel: '34.1.2' }, { hjemmel: '34.1.2' }))?.melding
    ).toContain('$.varsler[1].hjemmel: brevet har alt et varsel etter punkt 34.1.2');
    expect(
      s.avvist(
        'TE',
        sendVarsler(
          { hjemmel: '34.3.3', arbeid: GRAVING },
          { hjemmel: '34.3.3', arbeid: FJERNVARME }
        )
      )
    ).toBeNull();
  });

  it('et varsel som ikke kan sendes alene, kan heller ikke sendes i brevet: etter vederlagskravet avvises varselet etter punkt 34.1.2 også sammen med et annet (D-2, OV-U89 punkt 3)', () => {
    const s = paaberopt();
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(125000) });
    const sammen = sendVarsler({ hjemmel: '34.4', arbeid: GRAVING }, { hjemmel: '34.1.2' });
    expect(s.avvist('TE', sammen)).toBe('VEDERLAGSKRAV_SENDT');
    expect(
      s.avvist('TE', sendVarsler({ hjemmel: '34.4', arbeid: GRAVING })),
      'kontrollsak'
    ).toBeNull();
  });

  it('et brev uten varsler sendes ikke (D-2)', () => {
    expect(paaberopt().avvist('TE', sendVarsler())).toBe('UGYLDIG_FORM');
  });
});

describe('byggherrens svar på flere varsler i ett brev (#2451, svaret 27.11, VS-U96 punkt 33)', () => {
  function toVarsler() {
    const s = paaberopt();
    const rad = s.send(
      'TE',
      sendVarsler({ hjemmel: '34.4', arbeid: GRAVING }, { hjemmel: '34.4', arbeid: FJERNVARME })
    );
    const [graving, fjernvarme] = (rad.data.utsagn as Data[]).map((u) => u.id as string);
    return { s, graving: graving!, fjernvarme: fjernvarme! };
  }

  it('to svar i vederlaget i ett brev, hvert på et ulikt varsel som står alene, er ett brev med ett svar per varsel', () => {
    const { s, graving, fjernvarme } = toVarsler();
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        svar('vederlag', graving, { varslet_i_tide: false }, {}, null),
        svar('vederlag', fjernvarme, { varslet_i_tide: false }, {}, null),
      ],
    });
    expect((rad.data.svar as Data[]).map((x) => x.gjelder)).toEqual([graving, fjernvarme]);
    const svarene = s.u().spor.vederlag.svarPaaVarsler;
    expect(svarene.map((x) => [x.gjelder, x.dokument])).toEqual([
      [graving, rad.event_id],
      [fjernvarme, rad.event_id],
    ]);
    // D-6, LV-U4 punkt 7: hvert svar sier hvilket varsel det gjelder, med arbeidet.
    const tekst = laast(rad);
    expect(tekst.filter((t) => t.includes('Byggherren svarer på varselet'))).toEqual([
      expect.stringContaining(svaretGjelder(GRAVING)),
      expect.stringContaining(svaretGjelder(FJERNVARME)),
    ]);
    expect(tekst.filter((t) => t.includes(IKKE_VARSLET))).toHaveLength(2);
  });

  it('VS-U110: med en innsigelse mot det ene varselet kan brevet sendes, og «i tide» for det andre står ikke i brevet', () => {
    const s = paaberopt();
    const rad = s.send(
      'TE',
      sendVarsler({ hjemmel: '34.1.3' }, { hjemmel: '34.4', arbeid: GRAVING })
    );
    const [saerskilt, graving] = (rad.data.utsagn as Data[]).map((u) => u.id as string);
    const brevet = {
      type: 'brev',
      svar: [
        svar('vederlag', saerskilt!, { varslet_i_tide: true }, {}, null),
        svar('vederlag', graving!, { varslet_i_tide: false }, {}, null),
      ],
    };
    expect(s.avvist('BH', brevet)).toBeNull();
    const tekst = laast(s.send('BH', brevet)).join('\n');
    expect(tekst).toContain(IKKE_VARSLET);
    expect(tekst).not.toContain('Særskilt varsel');
    expect(tekst).not.toContain('gjør ikke gjeldende');
  });

  it('VS-U110, kontrollsak: et brev der hvert svar på et varsel bare sier «i tide», avvises', () => {
    const s = paaberopt();
    const rad = s.send('TE', sendVarsler({ hjemmel: '34.1.2' }, { hjemmel: '34.1.3' }));
    const [hoved, saerskilt] = (rad.data.utsagn as Data[]).map((u) => u.id as string);
    expect(
      s.avvist('BH', {
        type: 'brev',
        svar: [
          svar('vederlag', hoved!, { varslet_i_tide: true }, {}, null),
          svar('vederlag', saerskilt!, { varslet_i_tide: true }, {}, null),
        ],
      })
    ).toBe('INGEN_INNSIGELSE');
  });

  it('forbeholdet på hvert av to svar på varsler etter samme bestemmelse sier hvilket arbeid det gjelder (VS-U87 punkt 27, LV-U81)', () => {
    const { s, graving, fjernvarme } = toVarsler();
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        svar('vederlag', graving, { varslet_i_tide: false }, {}, 'Forbehold A.'),
        svar('vederlag', fjernvarme, { varslet_i_tide: false }, {}, 'Forbehold B.'),
      ],
    });
    expect(laast(rad).filter((t) => t.includes('Forbehold for svaret på'))).toEqual([
      expect.stringContaining(
        `Forbehold for svaret på varselet om regningsarbeid for arbeidet «${GRAVING}»:`
      ),
      `Forbehold for svaret på varselet om regningsarbeid for arbeidet «${FJERNVARME}»:`,
    ]);
  });

  it('et nytt svar på det ene varselet erstatter bare det forrige svaret på det varselet (VS-U96 punkt 33)', () => {
    const { s, graving, fjernvarme } = toVarsler();
    s.send('BH', {
      type: 'brev',
      svar: [
        svar('vederlag', graving, { varslet_i_tide: false }, {}, null),
        svar('vederlag', fjernvarme, { varslet_i_tide: false }, {}, null),
      ],
    });
    const [foerGraving, foerFjernvarme] = s.u().spor.vederlag.svarPaaVarsler;
    s.send('BH', {
      type: 'revisjon',
      erstatter: foerFjernvarme!.id,
      svar: svar('vederlag', fjernvarme, { varslet_i_tide: true }, {}, null),
    });
    const etter = s.u().spor.vederlag.svarPaaVarsler;
    expect(etter.map((x) => [x.gjelder, x.erstatter])).toEqual([
      [graving, null],
      [fjernvarme, null],
      [fjernvarme, foerFjernvarme!.id],
    ]);
    expect(etter[0]!.id).toBe(foerGraving!.id);
  });

  it('to svar på samme varsel i ett brev avvises, og et svar bare på varselet i et krav ved siden av et annet svar i sporet også', () => {
    const { s, graving, fjernvarme } = toVarsler();
    const paa = (gjelder: string, bare?: true) => ({
      ...svar('vederlag', gjelder, { varslet_i_tide: false }, {}, null),
      ...(bare ? { bare_varselet: bare } : {}),
    });
    for (const [svarene, melding] of [
      [[paa(graving), paa(graving)], '$.svar: to svar i samme spor gjelder det samme'],
      [
        [paa(graving, true), paa(fjernvarme)],
        '$.svar: et svar bare på varselet i et krav står ikke ved et annet svar i sporet',
      ],
    ] as const)
      expect(s.avvisning('BH', { type: 'brev', svar: svarene })).toEqual({
        regel: 'UGYLDIG_FORM',
        melding,
      });
  });

  it('et svar på kravet og et svar på et varsel i samme spor i ett brev avvises, og kontrollsaken med to varsler godtas', () => {
    const { s, graving, fjernvarme } = toVarsler();
    const paaVarslene = {
      type: 'brev',
      svar: [
        svar('vederlag', graving, { varslet_i_tide: false }, {}, null),
        svar('vederlag', fjernvarme, { varslet_i_tide: false }, {}, null),
      ],
    };
    expect(s.avvist('BH', paaVarslene)).toBeNull();
    s.send('TE', regningsarbeid({ varsel: { art: 'gitt', varsel: graving } }));
    const krav = s.u().spor.vederlag.gjeldendeKrav!;
    expect(
      s.avvisning('BH', {
        type: 'brev',
        svar: [
          svar('vederlag', krav.id, {}, {}, null),
          svar('vederlag', fjernvarme, { varslet_i_tide: false }, {}, null),
        ],
      })
    ).toEqual({
      regel: 'FEIL_KRAVREFERANSE',
      melding: 'To svar i samme spor i ett brev må gjelde hvert sitt varsel som står alene.',
    });
  });
});
