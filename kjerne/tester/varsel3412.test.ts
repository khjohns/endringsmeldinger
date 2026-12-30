import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { datoenDetBleSendt } from '../utledning/dagene.ts';
import { datoeneVedVarselet } from '../utledning/varselsdatoene.ts';
import { varseletFoerBrevet } from '../utledning/varslene.ts';
import { standpunkteneTilVarslene, tidligereInnsigelser } from '../utledning/innsigelser.ts';
import {
  KLAR_OVER,
  PAABEROPELSE,
  VEDERLAG_DELVIS,
  laast,
  sak,
  svar,
  tilbud,
  type Data,
} from './brevsak.ts';
import { SOM_BREV } from './brevet.ts';
import { dokument } from './omleggingsforloep.ts';

const HJEMLER = ['34.1.3', '34.3.3', '34.4'] as const;
type Hjemmel = (typeof HJEMLER)[number];
const ARBEIDET = 'Graving ved kum 4';
const OGSAA = 'Dette er også et varsel om vederlagsjustering etter NS 8407 punkt\u00a034.1.2.';
const VEDERLAGSKRAV = { type: 'krav', spor: 'vederlag', innhold: tilbud(125000) };

function paaberopt(hovedkategori: 'svikt' | 'endring' = 'svikt') {
  const s = sak();
  s.send(
    'TE',
    hovedkategori === 'endring'
      ? PAABEROPELSE
      : {
          ...PAABEROPELSE,
          innhold: { hovedkategori, underkategori: 'medvirkning', ...KLAR_OVER },
        }
  );
  return s;
}

const sendVarsel = (...hjemler: (Hjemmel | '34.1.2')[]) => ({
  type: 'send_varsel',
  varsler: hjemler.map((hjemmel) =>
    hjemmel === '34.3.3' || hjemmel === '34.4'
      ? { hjemmel, arbeid: ARBEIDET }
      : hjemmel === '34.1.3'
        ? { hjemmel, gjelder: ARBEIDET, utgifter: 'produktivitet' }
        : { hjemmel }
  ),
});
const utsagn = (r: { data: Data }) => r.data.utsagn as { id: string }[];
const rettidigheten = (r: { data: Data }) =>
  (r.data.svar as { spor: string; standpunkter: Data[] }[])
    .filter((svar) => svar.spor === 'vederlag')
    .flatMap((svar) => svar.standpunkter)
    .find((p) => p.art === 'rettidighet' && p.hjemmel === '34.1.2')!;

function svarPaaKravet(s: ReturnType<typeof sak>, iTide: boolean, sammeDag = false) {
  return s.send(
    'BH',
    {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), { resultat: 'godkjent' }),
        svar(
          'vederlag',
          s.krav('vederlag'),
          { ...VEDERLAG_DELVIS[0], hovedkrav_varslet_i_tide: iTide },
          iTide ? VEDERLAG_DELVIS[1] : { resultat: 'avslaatt', godkjent_beloep: 0 }
        ),
      ],
    },
    sammeDag
  );
}

describe('det første varselet etter punkt 34.1.2 (VS-U98)', () => {
  describe('setningen om varselet etter punkt 34.1.2 i brevet med varslene (VS-U98, VS-U102, #3210)', () => {
    const medSetningen = (rad: ReturnType<ReturnType<typeof sak>['send']>) =>
      laast(rad).join('\n\n').split(OGSAA).length - 1;
    const arbeider = (...hjemler: string[]) => ({
      type: 'send_varsel',
      varsler: hjemler.map((hjemmel, i) => ({
        hjemmel,
        ...(hjemmel === '34.4' || hjemmel === '34.3.3' ? { arbeid: `Arbeid ${i + 1}` } : {}),
      })),
    });

    it.each([
      ['et eget varsel', () => sendVarsel('34.1.2')],
      ['vederlagskravet', () => VEDERLAGSKRAV],
      ['et annet varsel som også varsler etter punkt 34.1.2', () => sendVarsel('34.4')],
    ])('står ikke når varselet er gitt i %s, og det varselet gjelder fortsatt', (_, foer) => {
      const s = paaberopt();
      s.send('TE', foer());
      const gitt = varseletFoerBrevet(s.u(), '34.1.2');
      const rad = s.send('TE', arbeider('34.4', '34.3.3'));
      expect(medSetningen(rad)).toBe(0);
      expect(varseletFoerBrevet(s.u(), '34.1.2')).toBe(gitt);
    });

    it.each([[['34.1.2', '34.4']], [['34.4', '34.1.2']]])(
      'står ikke når varselet er gitt uttrykkelig i samme brev (%s)',
      (hjemler) => {
        const s = paaberopt();
        const rad = s.send('TE', arbeider(...hjemler));
        expect(medSetningen(rad)).toBe(0);
        const uttrykkelig = utsagn(rad)[hjemler.indexOf('34.1.2')].id;
        expect(varseletFoerBrevet(s.u(), '34.1.2')).toBe(uttrykkelig);
      }
    );

    it('kravet nevner arbeidet bare ved varselet det hører til (VS-U100)', () => {
      const s = paaberopt();
      const varsel = utsagn(s.send('TE', sendVarsel('34.4')))[0].id;
      const rad = s.send('TE', {
        type: 'krav',
        spor: 'vederlag',
        innhold: {
          kravposter: [
            {
              beskrivelse: 'Graving',
              oppgjoersform: 'regningsarbeid',
              varsler: [{ hjemmel: '34.4', varsel }],
            },
          ],
        },
      });
      const tekst = laast(rad).join(' ');
      expect(tekst.split(`Varselet gjelder «${ARBEIDET}».`)).toHaveLength(2);
      expect(tekst).toContain(`(punkt\u00a034.4). Varselet gjelder «${ARBEIDET}».`);
      expect(tekst).toContain(
        'Totalentreprenøren varsler krav om justering av vederlaget (punkt\u00a034.1.2 annet ledd).'
      );
      expect(tekst).not.toContain(OGSAA);
    });
  });

  function medTidligereDokumentvarsel() {
    const s = paaberopt();
    const eget = utsagn(s.send('TE', sendVarsel('34.1.2')))[0].id;
    const foerst = dokument(s, '34.1.2', '2026-10-01');
    s.send('TE', { ...VEDERLAGSKRAV, innhold: tilbud(125000, { viser_til: [foerst] }) });
    return { s, eget, foerst };
  }

  it('datoen og brevet følger dokumentvarselet som ble sendt før det egne varselet (VS-U164)', () => {
    const { s, foerst } = medTidligereDokumentvarsel();
    const krav = s.u().spor.vederlag.gjeldendeKrav!;
    const datoene = datoeneVedVarselet(s.u(), '34.1.2', krav.id);
    expect(datoene.varselet).toEqual({
      id: foerst.varsel,
      dokument: foerst.dokument,
      dato: foerst.dato,
    });
    expect(datoene.kravet).toEqual({ id: krav.id, dokument: krav.dokument, dato: '2026-10-05' });
  });

  it('svaret gjelder det tidligere dokumentvarselet og avvises med det egne varselet (VS-U164)', () => {
    const { s, eget, foerst } = medTidligereDokumentvarsel();
    const rad = svarPaaKravet(s, true);
    expect(s.u().forstaatt).toBe(true);
    expect(rettidigheten(rad).gjelder).toBe(foerst.varsel);
    rettidigheten(rad).gjelder = eget;
    expect(s.u().forstaatt).toBe(false);
  });

  it('et eget varsel etter punkt 34.1.2 sendt senere erstatter ikke kravet som varsel (VS-U164)', () => {
    const s = paaberopt();
    s.send('TE', VEDERLAGSKRAV);
    const krav = s.krav('vederlag');
    s.send('TE', sendVarsel('34.1.2'));
    expect(varseletFoerBrevet(s.u(), '34.1.2')).toBe(krav);
    expect(rettidigheten(svarPaaKravet(s, false)).gjelder).toBe(krav);
    expect(s.u().forstaatt).toBe(true);
  });

  it('varselet kravet viser til går foran kravet selv samme dag (VS-U163 punkt 2, VS-U164)', () => {
    const s = paaberopt();
    const varsel = utsagn(s.send('TE', sendVarsel('34.1.2'), true))[0].id;
    s.send('TE', {
      ...VEDERLAGSKRAV,
      innhold: tilbud(125000, { viser_til: [{ varsel }, { kravet: true }] }),
    });
    expect(varseletFoerBrevet(s.u(), '34.1.2')).toBe(varsel);
    expect(rettidigheten(svarPaaKravet(s, false)).gjelder).toBe(varsel);
    expect(s.u().forstaatt).toBe(true);
  });

  it('av to varsler etter punkt 34.1.2 sendt samme dag gjelder svaret det første i journalen (VS-U163 punkt 2, VS-U164)', () => {
    const s = paaberopt();
    const foerste = s.send('TE', sendVarsel('34.1.2'), true);
    s.send('TE', sendVarsel('34.1.2'), true);
    s.send('TE', VEDERLAGSKRAV);
    expect(varseletFoerBrevet(s.u(), '34.1.2')).toBe(utsagn(foerste)[0].id);
    expect(rettidigheten(svarPaaKravet(s, false)).gjelder).toBe(utsagn(foerste)[0].id);
  });

  /**
   * Kravet trekkes etter innsigelsen, og sendes på nytt med `viserTil` det første kravet, uten noe varsel eller med
   * kravet selv som varselet.
   */
  const sendtPaaNytt = (sammeDag: boolean, viserTil: (foerste: string) => Data) => {
    const s = paaberopt();
    s.send('TE', VEDERLAGSKRAV, sammeDag);
    const foerste = s.krav('vederlag');
    svarPaaKravet(s, false, sammeDag);
    s.send('TE', { type: 'trekk', spor: 'vederlag' }, sammeDag);
    s.send('TE', { ...VEDERLAGSKRAV, innhold: tilbud(125000, viserTil(foerste)) });
    const utfall = tidligereInnsigelser(s.u(), 'vederlag').map((x) => x.utfall);
    return {
      foerste,
      nytt: s.krav('vederlag'),
      varselet: varseletFoerBrevet(s.u(), '34.1.2'),
      utfall,
    };
  };
  const dagene = [
    ['samme dag', true],
    ['en senere dag', false],
  ] as const;

  it.each(dagene)(
    'innsigelsen står når kravet sendes på nytt %s og viser til det første kravet (VS-U163 punkt 2, VS-U164, #3600)',
    (_, sammeDag) => {
      const { foerste, varselet, utfall } = sendtPaaNytt(sammeDag, (varsel) => ({
        viser_til: [{ varsel }],
      }));
      expect({ varselet, utfall }).toEqual({ varselet: foerste, utfall: ['staar'] });
    }
  );

  it.each(
    dagene.flatMap(([dagen, sammeDag]) => [
      { dagen, sammeDag, valget: 'ikke viser til et varsel', innhold: {} },
      {
        dagen,
        sammeDag,
        valget: 'sier at kravet er varselet',
        innhold: { viser_til: [{ kravet: true }] },
      },
    ])
  )(
    'kontrollsak: kravet er selv varselet når totalentreprenøren sender det på nytt $dagen og $valget (VS-U163 punkt 2, VS-U164)',
    ({ sammeDag, innhold }) => {
      const { nytt, varselet, utfall } = sendtPaaNytt(sammeDag, () => innhold);
      expect({ varselet, utfall }).toEqual({ varselet: nytt, utfall: ['ta_stilling'] });
    }
  );

  const svaretPaaKravetOmVarselet = (iTide: boolean) => {
    const s = paaberopt();
    const varsel = s.send('TE', sendVarsel('34.1.2'));
    const viserTil = [{ varsel: utsagn(varsel)[0].id }];
    s.send('TE', { ...VEDERLAGSKRAV, innhold: tilbud(125000, { viser_til: viserTil }) });
    s.send('TE', { ...VEDERLAGSKRAV, innhold: tilbud(130000, { viser_til: viserTil }) });
    const rad = svarPaaKravet(s, iTide);
    expect(rettidigheten(rad)).toMatchObject({ gjelder: utsagn(varsel)[0].id, i_tide: iTide });
    expect(s.u().forstaatt).toBe(true);
    return laast(rad).join(' ');
  };
  const omVarselet = 'varselet i brev 2 av 3. oktober 2026';

  it('svaret på kravet om at varselet kom for sent, viser til varselet', () => {
    expect(svaretPaaKravetOmVarselet(false)).toContain(omVarselet);
  });

  it('VS-U108: svaret på kravet om at varselet kom i tide, nevner ikke varselet når byggherren ikke har påberopt det for sent før', () => {
    expect(svaretPaaKravetOmVarselet(true)).not.toContain(`for arbeidet «${ARBEIDET}»`);
  });

  it('lesingen avviser en ny påberopelse som feilaktig viser til kravet', () => {
    const s = paaberopt();
    const varsel = s.send('TE', sendVarsel('34.1.2'));
    s.send('TE', {
      ...VEDERLAGSKRAV,
      innhold: tilbud(125000, { viser_til: [{ varsel: utsagn(varsel)[0].id }] }),
    });
    const krav = s.krav('vederlag');
    const rad = svarPaaKravet(s, true);
    expect(rettidigheten(rad).gjelder).toBe(utsagn(varsel)[0].id);
    rettidigheten(rad).gjelder = krav;
    expect(s.u().forstaatt).toBe(false);
  });

  it('lesingen avviser en ny påberopelse som viser til et eget varsel sendt senere', () => {
    const s = paaberopt();
    const foerste = s.send('TE', sendVarsel('34.1.2'));
    s.send('TE', {
      ...VEDERLAGSKRAV,
      innhold: tilbud(125000, { viser_til: [{ varsel: utsagn(foerste)[0].id }] }),
    });
    const eget = s.send('TE', sendVarsel('34.1.2'));
    const rad = svarPaaKravet(s, true);
    expect(rettidigheten(rad).gjelder).toBe(utsagn(foerste)[0].id);
    rettidigheten(rad).gjelder = utsagn(eget)[0].id;
    expect(s.u().forstaatt).toBe(false);
  });

  it('et historisk svar som viser til kravet, står med virkningene det hadde (MM-U50)', () => {
    const s = paaberopt();
    s.send('TE', sendVarsel('34.3.3'));
    s.send('TE', VEDERLAGSKRAV);
    const krav = s.krav('vederlag');
    const rad = svarPaaKravet(s, false);
    const lagret = (rad.data.svar as Data[]).find((s) => s.spor === 'vederlag')!;
    lagret.regelversjon = 151;
    rettidigheten(rad).gjelder = krav;
    const u = s.u();
    expect(u.forstaatt).toBe(true);
    expect(u.spor.vederlag.gjeldendeSvar?.standpunkter).toContainEqual(
      expect.objectContaining({ art: 'rettidighet', gjelder: krav, iTide: false })
    );
    const lest = u.svar[lagret.id as string];
    expect(lest).not.toHaveProperty('virkninger');
    expect(lest.svar.utregning.poster).toEqual(u.spor.vederlag.gjeldendeSvar!.utregning.poster);
    expect(lest.svar.utregning.poster).toMatchObject([
      {
        ledd: [
          { foererFram: ['34.1.2'], oppgjoer: { form: 'tapt' } },
          { foererIkkeFram: ['34.1.2'], beloep: 100000 },
        ],
      },
    ]);
  });

  it.each(HJEMLER)(
    'ved endring teller ikke varselet etter punkt %s etter punkt 34.1.2 (VS-U102)',
    (h) => {
      const s = paaberopt('endring');
      const rad = s.send('TE', sendVarsel(h));
      expect(varseletFoerBrevet(s.u(), '34.1.2')).toBeUndefined();
      expect(laast(rad).join(' ')).not.toContain(OGSAA);
    }
  );
});

describe('eget varsel etter punkt 34.1.2 (VS-U99, VS-U101)', () => {
  it.each(HJEMLER)(
    'et eget varsel kan sendes etter varselet etter punkt %s før kravet (VS-U99)',
    (h) => {
      const s = paaberopt();
      s.send('TE', sendVarsel(h));
      const rad = s.send('TE', sendVarsel('34.1.2'));
      expect(varseletFoerBrevet(s.u(), '34.1.2')).toBe(utsagn(rad)[0].id);
    }
  );

  it.each(HJEMLER)(
    'etter kravet godtas et eget varsel også når punkt %s er varslet (VS-U164)',
    (h) => {
      const s = paaberopt();
      s.send('TE', sendVarsel(h));
      s.send('TE', VEDERLAGSKRAV);
      expect(s.avvist('TE', sendVarsel('34.1.2'))).toBeNull();
    }
  );

  it.each(HJEMLER)(
    'ett brev kan varsle etter punkt %s og 34.1.2, og varslene har samme dato (VS-U101)',
    (h) => {
      const s = paaberopt();
      const rad = s.send('TE', sendVarsel(h, '34.1.2'));
      const u = s.u();
      const vederlag = u.spor.vederlag;
      const varslene = [
        h === '34.1.3' ? vederlag.varsler[h]! : vederlag.kravpostvarsler[0],
        vederlag.varsler['34.1.2']!,
      ];
      expect(varslene.map((v) => v.hjemmel)).toEqual([h, '34.1.2']);
      expect(varslene.map((v) => v.dokument)).toEqual(Array(2).fill(rad.event_id));
      expect(varslene.map((v) => datoenDetBleSendt(u, v))).toEqual(Array(2).fill('2026-10-03'));
      expect(varseletFoerBrevet(u, '34.1.2')).toBe(varslene[1].id);
    }
  );
});

describe('korrespondanse som kjernen ikke leser som varsel (VS-U98, VS-U103)', () => {
  it.each(['30.2', '34.2.2'])(
    'et brev om punkt %s regnes ikke som varselet etter punkt 34.1.2',
    (h) => {
      const s = paaberopt();
      s.send('TE', {
        type: 'registrert_brev',
        innhold: [{ avsender: 'TE', art: 'annet' }],
        ...SOM_BREV,
        beskrivelse: `Varsel etter punkt ${h} annet ledd`,
        sendt: '2026-10-02',
        dokumentasjon: [randomUUID()],
      });
      expect(varseletFoerBrevet(s.u(), '34.1.2')).toBeUndefined();
      s.send('TE', VEDERLAGSKRAV);
      expect(varseletFoerBrevet(s.u(), '34.1.2')).toBe(s.krav('vederlag'));
    }
  );
});

describe('standpunkt etter punkt 34.1.2 i svaret på varselet (VS-U100)', () => {
  const svarPaa = (gjelder: string, h: Hjemmel, iTide: unknown) => ({
    type: 'brev',
    svar: [
      {
        ...svar(
          'vederlag',
          gjelder,
          {
            ...(iTide === undefined ? {} : { hovedkrav_varslet_i_tide: iTide }),
            varslet_i_tide: false,
            ...(h === '34.3.3' ? { godtar_justering: true } : {}),
          },
          {},
          null
        ),
      },
    ],
  });

  it.each(['svikt', 'endring'] as const)(
    'standpunktet avvises ved %s når varselet ikke kan besvares etter punkt 34.1.2',
    (h) => {
      const s = paaberopt(h);
      if (h === 'svikt') s.send('TE', sendVarsel('34.1.2'));
      const gjelder = utsagn(s.send('TE', sendVarsel('34.1.3')))[0].id;
      expect(s.avvisning('BH', svarPaa(gjelder, '34.1.3', false))).toMatchObject({
        regel: 'UGYLDIG_VURDERING',
        melding: expect.stringContaining('hovedkrav_varslet_i_tide'),
      });
      expect(s.avvist('BH', svarPaa(gjelder, '34.1.3', undefined))).toBeNull();
    }
  );

  it('standpunktet etter punkt 34.1.2 må være en boolsk verdi', () => {
    const s = paaberopt();
    const gjelder = utsagn(s.send('TE', sendVarsel('34.1.2')))[0].id;
    const kommando = {
      type: 'brev',
      svar: [svar('vederlag', gjelder, { varslet_i_tide: 'nei' }, {}, null)],
    };
    expect(s.avvisning('BH', kommando)).toMatchObject({
      regel: 'UGYLDIG_VURDERING',
      melding: expect.stringContaining('er verken true eller false'),
    });
  });

  it('et lagret svar på punkt 34.4 må ha standpunktet til selve varselet (VS-U96 punkt 31, VS-U100)', () => {
    const s = paaberopt();
    const gjelder = utsagn(s.send('TE', sendVarsel('34.4')))[0].id;
    const rad = s.send('BH', svarPaa(gjelder, '34.4', undefined));
    expect(s.u().forstaatt).toBe(true);
    const lagret = (rad.data.svar as Data[])[0];
    expect(lagret).not.toHaveProperty('beslutningsgrunnlag');
    expect(lagret).toMatchObject({
      gjelder,
      standpunkter: [{ art: 'rettidighet', hjemmel: '34.4', gjelder, i_tide: false }],
    });
    expect(s.u().spor.vederlag.svarPaaVarsler).toMatchObject([
      {
        id: lagret.id,
        gjelder,
        standpunkter: [{ art: 'rettidighet', hjemmel: '34.4', gjelder, iTide: false }],
      },
    ]);
    lagret.standpunkter = [];
    const u = s.u();
    expect(u.forstaatt).toBe(false);
    expect(u.begrensninger).toContainEqual({
      hendelse: rad.event_id,
      grunn: '$.svar[0]: har ingen standpunkter',
    });
  });

  it('et lagret svar på punkt 34.4 med standpunktet til en annen bestemmelse er ikke forstått (VS-U146 punkt 8, MM-U2)', () => {
    const s = paaberopt();
    const gjelder = utsagn(s.send('TE', sendVarsel('34.4')))[0].id;
    const rad = s.send('BH', svarPaa(gjelder, '34.4', undefined));
    expect(s.u().forstaatt, 'kontrollsak').toBe(true);
    const lagret = (rad.data.svar as Data[])[0];
    (lagret.standpunkter as Data[])[0].hjemmel = '34.1.2';
    expect(s.u().begrensninger).toEqual([
      {
        hendelse: rad.event_id,
        grunn: 'standpunktene i svaret på varselet gjelder ikke varselet',
      },
    ]);
  });

  it('etter svaret på hele kravet avvises punkt 34.1.2 i et svar på kravpostvarselet', () => {
    const s = paaberopt();
    const gjelder = utsagn(s.send('TE', sendVarsel('34.4')))[0].id;
    s.send('TE', VEDERLAGSKRAV);
    svarPaaKravet(s, true);
    expect(s.avvisning('BH', svarPaa(gjelder, '34.4', false))).toMatchObject({
      regel: 'UGYLDIG_VURDERING',
      melding: expect.stringContaining('hovedkrav_varslet_i_tide'),
    });
    expect(s.avvist('BH', svarPaa(gjelder, '34.4', undefined))).toBeNull();
  });

  it('svaret på hele kravet viser til innsigelsen fra varselet og kan gi den opp', () => {
    const s = paaberopt();
    const gjelder = utsagn(s.send('TE', sendVarsel('34.1.2')))[0].id;
    const foer = s.send('BH', {
      type: 'brev',
      svar: [svar('vederlag', gjelder, { varslet_i_tide: false }, {}, null)],
    });
    s.send('TE', {
      ...VEDERLAGSKRAV,
      innhold: tilbud(125000, { viser_til: [{ varsel: gjelder }] }),
    });
    const rad = svarPaaKravet(s, true);
    expect(laast(rad).join(' ')).toContain(
      'Byggherren gir opp innsigelsen i brev 3 av 4. oktober 2026 mot varselet i brev 2'
    );
    expect(standpunkteneTilVarslene(s.u())).toContainEqual(
      expect.objectContaining({ hjemmel: '34.1.2', gjelder, iTide: true })
    );
    expect(s.u().spor.vederlag.svarPaaVarsler[0].dokument).toBe(foer.event_id);
  });
});
