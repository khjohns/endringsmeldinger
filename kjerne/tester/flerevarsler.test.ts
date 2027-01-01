/**
 * Flere varsler i ett brev, med arbeidet varselet gjelder (BF-37, punkt 5 i #1823). Kildene er
 * VS-U87 punkt 23, 27 og 28 og beslutningsdelen, og formen er arbeidsvalg 1 og 2 26.11 i #2408.
 */

import { describe, expect, it } from 'vitest';
import { handlingsnoekler } from '../kommandoer/avvisning.ts';
import { tilbudte } from '../kommandoer/handlinger.ts';
import { forhaandsvistBrev, vurder } from '../kommandoer/skriving.ts';
import { lesJournal } from '../format/leser.ts';
import { varseletFoerBrevet } from '../utledning/varslene.ts';
import { brevtraaden, varsleneISporet } from '../utledning/visning.ts';
import { KJERNE } from '../versjon.ts';
import { KLAR_OVER, laast, PAABEROPELSE, sak, svar, tekst, tilbud, type Data } from './brevsak.ts';

const GRAVING = 'Graving ved kum 4';
const FJERNVARME = 'Omlegging av fjernvarmerøret';
const varselteksten = (arbeid: string) =>
  `Totalentreprenøren varsler at arbeidet «${arbeid}» utføres som regningsarbeid etter NS 8407 punkt\u00a034.4.`;
/** Innledningen i svaret på varselet, med arbeidet. */
const svaretGjelder = (arbeid: string) =>
  `Byggherren svarer på varselet om regningsarbeid for arbeidet «${arbeid}» i brev 2 av 3. oktober 2026.`;
/** LV-U109. */
const IKKE_VARSLET =
  'Varsel før oppstart punkt\u00a034.4 Byggherren gjør gjeldende at totalentreprenøren ikke varslet før arbeidet ble igangsatt.';

const sendVarsler = (...varsler: Data[]) => ({ type: 'send_varsel', varsler });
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
      `2 Varsler\n\n${varselteksten(GRAVING)}`,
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
    s.send('TE', regningsarbeid({ varsler: [{ hjemmel: '34.4', varsel: graving }] }));
    const [post] = s.u().spor.vederlag.gjeldendeKrav!.innhold.kravposter as Data[];
    expect(post.varsler).toEqual([expect.objectContaining({ id: graving, hjemmel: '34.4' })]);
    // VS-U87 punkt 27: arbeidet skiller varslene i samme brev.
    expect(laast(s.journal.at(-1)!).join(' ')).toContain(
      `Totalentreprenøren varslet i brev 2 av 3. oktober 2026 at arbeidet i P1 utføres som regningsarbeid (punkt\u00a034.4). Varselet gjelder «${GRAVING}».`
    );
  });

  it('varsler etter ulike bestemmelser i vederlaget står i samme brev, med varselet om særskilt justering og datoen (VS-U87 punkt 27, VS-U86 punkt 12)', () => {
    const s = paaberopt();
    const rad = s.send(
      'TE',
      sendVarsler(
        { hjemmel: '34.1.2' },
        {
          hjemmel: '34.1.3',
          gjelder: GRAVING,
          utgifter: 'produktivitet',
          klar_over_utgiftene: '2026-09-28',
        },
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
      `2 Varsel før regningsarbeidet settes i gang\n\n${varselteksten(GRAVING)}`,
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

  it.each(['34.1.2', '34.1.3'])(
    'varselet etter punkt %s har ingen beskrivelse av arbeidet',
    (hjemmel) => {
      const s = paaberopt();
      expect(s.avvisning('TE', sendVarsler({ hjemmel, arbeid: GRAVING }))?.melding).toContain(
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

describe('varslene i brevet og sporene (VS-U127, VS-U146 punkt 8 og M5)', () => {
  const vederlag = {
    spor: 'vederlag',
    hjemmel: '34.1.2',
    setning:
      'Totalentreprenøren varsler krav om justering av vederlaget etter NS 8407 punkt\u00a034.1.2.',
  } as const;
  const frist = {
    spor: 'frist',
    hjemmel: '33.4',
    setning: 'Totalentreprenøren varsler krav om fristforlengelse etter NS 8407 punkt\u00a033.4.',
  } as const;

  it.each([
    { a: vederlag, b: frist },
    { a: frist, b: vederlag },
  ])(
    'ett brev med varsler i begge spor, først $a.hjemmel, får ett svar per varsel (#3638)',
    ({ a, b }) => {
      const s = paaberopt();
      const foer = s.journal.length;
      const rad = s.send('TE', sendVarsler({ hjemmel: a.hjemmel }, { hjemmel: b.hjemmel }));
      expect(s.journal.slice(foer)).toEqual([rad]);
      expect(rad).toMatchObject({
        event_type: 'dokument_registrert',
        sak_id: s.journal[0].sak_id,
        aktor_rolle: 'TE',
        data: { brevnummer: 2 },
      });
      const utsagn = rad.data.utsagn as Data[];
      expect(utsagn).toEqual(
        [a, b].map(({ hjemmel }) => ({ art: 'varsel', hjemmel, id: expect.any(String) }))
      );
      expect(utsagn[0].id).not.toBe(utsagn[1].id);
      // BL-18: én felles overskrift, med hvert avsnitt knyttet til sitt utsagn.
      expect(
        tekst(rad)
          .slice(1)
          .map(({ gjelder, laast }) => [gjelder, laast])
      ).toEqual([
        [utsagn[0].id, `2 Varsler\n\n${a.setning}`],
        [utsagn[1].id, b.setning],
      ]);
      const u = s.u();
      expect(u.forstaatt).toBe(true);
      expect(brevtraaden(u).get(rad.event_id)).toMatchObject([
        { spor: 'vederlag', art: 'varsel' },
        { spor: 'frist', art: 'varsel' },
      ]);
      for (const [i, { spor, hjemmel }] of [a, b].entries()) {
        const id = utsagn[i].id as string;
        expect(varseletFoerBrevet(u, hjemmel)).toBe(id);
        expect(varsleneISporet(u, spor)).toEqual([
          { id, hjemmel, dokument: rad.event_id, sendt: '2026-10-03' },
        ]);
        expect(tilbudte(s.u(), 'BH')).toContainEqual(
          expect.objectContaining({ type: 'svare', spor, gjelder: id })
        );
        const svaret = s.send('BH', {
          type: 'brev',
          svar: [svar(spor, id, { varslet_i_tide: false }, {}, null)],
        });
        expect(s.u().spor[spor].svarPaaVarsler).toMatchObject([
          { gjelder: id, dokument: svaret.event_id },
        ]);
      }
    }
  );

  it('en kunnskapsdato etter brevdatoen stopper også fristvarselet (VS-U127, VS-U146)', () => {
    const s = paaberopt();
    const foer = structuredClone(s.journal);
    const brev = sendVarsler(
      { hjemmel: '33.4' },
      {
        hjemmel: '34.1.3',
        gjelder: GRAVING,
        utgifter: 'produktivitet',
        klar_over_utgiftene: '2026-10-02',
      }
    );
    const rad = s.visRad('TE', brev);
    expect(rad).not.toBeNull();
    const vist = forhaandsvistBrev(rad!);
    brev.varsler[1].klar_over_utgiftene = '2026-10-04';
    const utfall = vurder({ ...brev, ...vist }, s.kontekst('TE'), s.journal, KJERNE, new Map());
    expect(utfall).toMatchObject({ godtatt: false, avvisning: { regel: 'DATO_ETTER_BREVET' } });
    expect(utfall).not.toHaveProperty('hendelser');
    expect(s.journal).toEqual(foer);
  });

  it('ett ugyldig varsel avviser hele brevet uten hendelser (VS-U127)', () => {
    const s = paaberopt();
    const foer = structuredClone(s.journal);
    const brev = sendVarsler({ hjemmel: '34.1.2' }, { hjemmel: '33.4' });
    const rad = s.visRad('TE', brev);
    expect(rad).not.toBeNull();
    const vist = forhaandsvistBrev(rad!);
    brev.varsler[1].arbeid = GRAVING;
    const utfall = vurder({ ...brev, ...vist }, s.kontekst('TE'), s.journal, KJERNE, new Map());
    expect(utfall).toMatchObject({
      godtatt: false,
      avvisning: { regel: 'UGYLDIG_FORM', melding: expect.stringContaining('$.varsler[1].arbeid') },
    });
    expect(utfall).not.toHaveProperty('hendelser');
    expect(s.journal).toEqual(foer);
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

  it('etter vederlagskravet godtas varselet etter punkt 34.1.2 også sammen med et annet (VS-U164)', () => {
    const s = paaberopt();
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(125000) });
    const sammen = sendVarsler({ hjemmel: '34.4', arbeid: GRAVING }, { hjemmel: '34.1.2' });
    expect(s.avvist('TE', sammen)).toBeNull();
    expect(
      s.avvist('TE', sendVarsler({ hjemmel: '34.4', arbeid: GRAVING })),
      'kontrollsak'
    ).toBeNull();
  });

  it('hvert varsel i brevet er en egen handling (D-2, VS-U164)', () => {
    const s = paaberopt();
    const brev = {
      type: 'send_varsel' as const,
      varsler: [{ hjemmel: '34.1.2' as const }, { hjemmel: '34.4' as const, arbeid: GRAVING }],
    };
    expect(handlingsnoekler(brev, s.u())).toEqual([
      { type: 'sende_varsel', spor: 'vederlag' },
      { type: 'sende_varsel', spor: 'vederlag', hjemmel: '34.4' },
    ]);
    expect(s.avvist('TE', brev)).toBeNull();
    expect(
      s.avvisning('TE', sendVarsler({ hjemmel: '34.1.2' }, { hjemmel: '34.4', arbeid: ' ' }))
        ?.melding
    ).toContain('$.varsler[1].arbeid: mangler');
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

  it('et eget svar uten innsigelse avvises også i et brev med et annet svar (VS-U146 punkt 16)', () => {
    const s = paaberopt();
    const rad = s.send(
      'TE',
      sendVarsler(
        { hjemmel: '34.1.3', gjelder: GRAVING, utgifter: 'produktivitet' },
        { hjemmel: '34.4', arbeid: GRAVING }
      )
    );
    const [saerskilt, graving] = (rad.data.utsagn as Data[]).map((u) => u.id as string);
    const brevet = {
      type: 'brev',
      svar: [
        svar('vederlag', saerskilt!, { varslet_i_tide: true }, {}, null),
        svar('vederlag', graving!, { varslet_i_tide: false }, {}, null),
      ],
    };
    expect(s.avvist('BH', brevet)).toBe('INGEN_INNSIGELSE');
    expect(s.avvist('BH', { ...brevet, svar: [brevet.svar[1]] })).toBeNull();
  });

  it('VS-U110, kontrollsak: et brev der hvert svar på et varsel bare sier «i tide», avvises', () => {
    const s = paaberopt();
    const rad = s.send(
      'TE',
      sendVarsler(
        { hjemmel: '34.1.2' },
        { hjemmel: '34.1.3', gjelder: GRAVING, utgifter: 'produktivitet' }
      )
    );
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

  it('to svar på samme varsel i ett brev avvises', () => {
    const { s, graving } = toVarsler();
    const paa = () => svar('vederlag', graving, { varslet_i_tide: false }, {}, null);
    expect(s.avvisning('BH', { type: 'brev', svar: [paa(), paa()] })).toEqual({
      regel: 'UGYLDIG_FORM',
      melding: '$.svar: to svar i samme spor gjelder det samme',
    });
  });

  it('bare_varselet er et ukjent felt også ved to frie varsler i samme spor (FM-43)', () => {
    const { s, graving, fjernvarme } = toVarsler();
    const a = svar('vederlag', graving, { varslet_i_tide: false }, {}, null);
    const b = svar('vederlag', fjernvarme, { varslet_i_tide: false }, {}, null);
    expect(s.avvisning('BH', { type: 'brev', svar: [a, b] })).toBeNull();
    expect(s.avvisning('BH', { type: 'brev', svar: [{ ...a, bare_varselet: true }, b] })).toEqual({
      regel: 'UGYLDIG_FORM',
      melding: '$.svar[0].bare_varselet: ukjent felt',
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
    s.send('TE', regningsarbeid({ varsler: [{ hjemmel: '34.4', varsel: graving }] }));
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
      melding:
        'Flere svar om vederlagsjustering i samme brev må gjelde hvert sitt varsel. Varslene kan ikke være med i et krav.',
    });
  });
});
