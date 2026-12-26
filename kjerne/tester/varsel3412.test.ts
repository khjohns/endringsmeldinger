import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { datoenDetBleSendt } from '../utledning/dagene.ts';
import { varseletFoerBrevet } from '../utledning/varslene.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { standpunkteneTilVarslene } from '../utledning/innsigelser.ts';
import { utledJournal } from '../kommandoer/skriving.ts';
import { KJERNE } from '../versjon.ts';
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
    hjemmel === '34.3.3' || hjemmel === '34.4' ? { hjemmel, arbeid: ARBEIDET } : { hjemmel }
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

/** Innsigelsen etter punkt 34.1.2 i svaret på et varsel som er i brevet svaret gjelder. */
const FOR_SENT_3412 =
  'Varselet punkt\u00a034.1.2 annet ledd Byggherren gjør gjeldende at varselet kom for sent og at kravet på vederlagsjustering derfor er tapt.';

describe('leseren prøver standpunktet etter punkt 34.1.2 mot det som er frosset i svaret (MM-U60 punkt 2, #3434)', () => {
  /** Grunnene til at saken ikke er forstått når beslutningsgrunnlaget i svaret på vederlaget er endret. */
  function lestMed(endre: (grunnlag: Data, standpunkt: string) => Data) {
    const s = paaberopt();
    s.send('TE', sendVarsel('34.4'));
    s.send('TE', VEDERLAGSKRAV);
    const rad = structuredClone(svarPaaKravet(s, false));
    const svaret = (rad.data.svar as Data[]).find((x) => x.spor === 'vederlag')!;
    svaret.beslutningsgrunnlag = endre(
      svaret.beslutningsgrunnlag as Data,
      rettidigheten(rad).id as string
    );
    return utledJournal([...s.journal.slice(0, -1), rad], KJERNE).begrensninger.map((b) => b.grunn);
  }

  it('et svar der innsigelsen mot det første varselet er frosset uten virkning, er ikke forstått (MM-U2)', () => {
    expect(
      lestMed((g) => g),
      'kontrollsak'
    ).toEqual([]);
    const grunnene = lestMed((g, id) => ({
      ...g,
      virkninger: (g.virkninger as Data[]).filter((v) => v.standpunkt !== id),
      uten_virkning: [...((g.uten_virkning ?? []) as string[]), id],
    }));
    expect(grunnene).toContainEqual(
      expect.stringContaining('påberopelsen etter § 34.1.2 viser til')
    );
  });
});

describe('det første varselet etter punkt 34.1.2 (VS-U98)', () => {
  it.each(HJEMLER)(
    'et sendt varsel etter punkt %s er kandidat, og brevet sier det (VS-U102)',
    (h) => {
      const s = paaberopt();
      const rad = s.send('TE', sendVarsel(h));
      expect(varseletFoerBrevet(s.u(), '34.1.2')).toBe(utsagn(rad)[0].id);
      expect(laast(rad).join(' ')).toContain(OGSAA);
      expect(s.u().spor.vederlag.varsler['34.1.2']).toBeUndefined();
    }
  );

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

    it('står én gang med flere varsler, ved varselet som regnes som det første', () => {
      const s = paaberopt();
      const rad = s.send('TE', arbeider('34.4', '34.4', '34.3.3'));
      expect(medSetningen(rad)).toBe(1);
      expect(laast(rad).find((x) => x.includes(OGSAA))).toContain('Arbeid 1');
      expect(varseletFoerBrevet(s.u(), '34.1.2')).toBe(utsagn(rad)[0].id);
    });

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
              varsel: { art: 'gitt', varsel },
            },
          ],
        },
      });
      const tekst = laast(rad).join(' ');
      expect(tekst.split(`Varselet gjelder arbeidet «${ARBEIDET}».`)).toHaveLength(2);
      expect(tekst).toContain(`(punkt\u00a034.4). Varselet gjelder arbeidet «${ARBEIDET}».`);
      expect(tekst).toMatch(/i brev 2 av 3\. oktober 2026 .*34\.1\.2/);
    });
  });

  it('det første varselet i journalen vinner ved lik dato', () => {
    const s = paaberopt();
    const foerste = s.send('TE', sendVarsel('34.4'));
    s.send('TE', sendVarsel('34.3.3'), true);
    expect(varseletFoerBrevet(s.u(), '34.1.2')).toBe(utsagn(foerste)[0].id);
  });

  const svaretPaaKravetOmVarselet = (iTide: boolean) => {
    const s = paaberopt();
    const varsel = s.send('TE', sendVarsel('34.4'));
    s.send('TE', VEDERLAGSKRAV);
    s.send('TE', { ...VEDERLAGSKRAV, innhold: tilbud(130000) });
    const rad = svarPaaKravet(s, iTide);
    expect(rettidigheten(rad)).toMatchObject({ gjelder: utsagn(varsel)[0].id, i_tide: iTide });
    expect(s.u().forstaatt).toBe(true);
    return laast(rad).join(' ');
  };
  const omVarselet = `varselet i brev 2 av 3. oktober 2026 (varselet om regningsarbeid for arbeidet «${ARBEIDET}»)`;

  it('svaret på kravet om at varselet kom for sent, viser til varselet', () => {
    expect(svaretPaaKravetOmVarselet(false)).toContain(omVarselet);
  });

  it('VS-U108: svaret på kravet om at varselet kom i tide, nevner ikke varselet når byggherren ikke har påberopt det for sent før', () => {
    expect(svaretPaaKravetOmVarselet(true)).not.toContain(`for arbeidet «${ARBEIDET}»`);
  });

  it('lesingen avviser en ny påberopelse som feilaktig viser til kravet', () => {
    const s = paaberopt();
    const varsel = s.send('TE', sendVarsel('34.3.3'));
    s.send('TE', VEDERLAGSKRAV);
    const krav = s.krav('vederlag');
    const rad = svarPaaKravet(s, true);
    expect(rettidigheten(rad).gjelder).toBe(utsagn(varsel)[0].id);
    rettidigheten(rad).gjelder = krav;
    expect(s.u().forstaatt).toBe(false);
  });

  it('lesingen avviser en ny påberopelse som viser til et eget varsel sendt senere', () => {
    const s = paaberopt();
    const foerste = s.send('TE', sendVarsel('34.4'));
    const eget = s.send('TE', sendVarsel('34.1.2'));
    s.send('TE', VEDERLAGSKRAV);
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
    const grunnlag = lagret.beslutningsgrunnlag as Data;
    grunnlag.regelversjon = 151;
    rettidigheten(rad).gjelder = krav;
    const u = s.u();
    expect(u.forstaatt).toBe(true);
    expect(u.spor.vederlag.gjeldendeSvar?.standpunkter).toContainEqual(
      expect.objectContaining({ art: 'rettidighet', gjelder: krav, iTide: false })
    );
    expect(u.svar[lagret.id as string].virkninger).toEqual(
      u.spor.vederlag.gjeldendeSvar?.beslutningsgrunnlag.virkninger
    );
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
      const rad = s.send('TE', sendVarsel(h));
      s.send('TE', sendVarsel('34.1.2'));
      expect(varseletFoerBrevet(s.u(), '34.1.2')).toBe(utsagn(rad)[0].id);
    }
  );

  it.each(HJEMLER)(
    'etter kravet avvises et eget varsel også når punkt %s er varslet (VS-U99)',
    (h) => {
      const s = paaberopt();
      s.send('TE', sendVarsel(h));
      s.send('TE', VEDERLAGSKRAV);
      expect(s.avvist('TE', sendVarsel('34.1.2'))).toBe('VEDERLAGSKRAV_SENDT');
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
            hovedkrav_varslet_i_tide: iTide,
            varslet_i_tide: false,
            ...(h === '34.3.3' ? { godtar_justering: true } : {}),
          },
          {},
          null
        ),
      },
    ],
  });

  it.each(HJEMLER)(
    'svaret på det første varselet etter punkt %s lagrer begge standpunktene',
    (h) => {
      const s = paaberopt();
      const gjelder = utsagn(s.send('TE', sendVarsel(h)))[0].id;
      const rad = s.send('BH', svarPaa(gjelder, h, false));
      const u = s.u();
      const lagret = u.spor.vederlag.svarPaaVarsler[0];
      expect(u.forstaatt).toBe(true);
      expect(lagret.standpunkter).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ art: 'rettidighet', hjemmel: '34.1.2', gjelder, iTide: false }),
          expect.objectContaining({ art: 'rettidighet', hjemmel: h, gjelder, iTide: false }),
        ])
      );
      expect(lagret.beslutningsgrunnlag.virkninger[0]).toMatchObject({
        standpunkt: lagret.standpunkter[0].id,
        virkning: 1,
      });
      expect(laast(rad).join('\n')).toContain(FOR_SENT_3412);
      expect(u.spor.vederlag.gjeldendeSvar).toBeNull();
    }
  );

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

  it('linjen i varselsvaret nevner standpunktet etter punkt 34.1.2 én gang (VS-U100)', () => {
    for (const iTide of [false, true]) {
      const s = paaberopt();
      const gjelder = utsagn(s.send('TE', sendVarsel('34.1.3')))[0].id;
      s.send('BH', svarPaa(gjelder, '34.1.3', iTide));
      const { linje } = s.u().spor.vederlag.svarPaaVarsler[0].beslutningsgrunnlag;
      const tekst = `varselet etter punkt\u00a034.1.2 kom ${iTide ? 'i tide' : 'for sent'}`;
      expect(linje.split(tekst)).toHaveLength(2);
    }
  });

  it.each(HJEMLER)(
    'et nytt svar fra løsningen på punkt %s må gjenta eller gi opp den stående innsigelsen etter punkt 34.1.2 (VS-U104)',
    (h) => {
      const s = paaberopt();
      const gjelder = utsagn(s.send('TE', sendVarsel(h)))[0].id;
      s.send('BH', svarPaa(gjelder, h, false));
      const nyttSvar = (iTide: boolean | undefined) => ({
        type: 'revisjon',
        erstatter: s.u().spor.vederlag.svarPaaVarsler.at(-1)!.id,
        svar: svarPaa(gjelder, h, iTide).svar[0],
      });
      expect(s.avvisning('BH', nyttSvar(undefined))).toMatchObject({
        regel: 'UGYLDIG_VURDERING',
        melding: expect.stringContaining('varselet.hovedkrav_varslet_i_tide: mangler'),
      });
      s.send('BH', nyttSvar(false));
      expect(standpunkteneTilVarslene(s.u())).toContainEqual(
        expect.objectContaining({ gjelder, hjemmel: '34.1.2', iTide: false })
      );
      s.send('BH', nyttSvar(true));
      expect(standpunkteneTilVarslene(s.u())).toContainEqual(
        expect.objectContaining({ gjelder, hjemmel: '34.1.2', iTide: true })
      );
    }
  );

  it('standpunktet etter punkt 34.1.2 må være en boolsk verdi', () => {
    const s = paaberopt();
    const gjelder = utsagn(s.send('TE', sendVarsel('34.1.3')))[0].id;
    expect(s.avvisning('BH', svarPaa(gjelder, '34.1.3', 'nei'))).toMatchObject({
      regel: 'UGYLDIG_VURDERING',
      melding: expect.stringContaining('er verken true eller false'),
    });
  });

  it('et lagret svar på punkt 34.4 må ha standpunktet til selve varselet (VS-U96 punkt 31, VS-U100)', () => {
    const s = paaberopt();
    const gjelder = utsagn(s.send('TE', sendVarsel('34.4')))[0].id;
    const rad = s.send('BH', svarPaa(gjelder, '34.4', false));
    expect(s.u().forstaatt).toBe(true);
    const lagret = (rad.data.svar as Data[])[0];
    const [hovedvarselet] = lagret.standpunkter as Data[];
    lagret.standpunkter = [hovedvarselet];
    const grunnlag = lagret.beslutningsgrunnlag as Data;
    grunnlag.virkninger = (grunnlag.virkninger as Data[]).filter(
      (v) => v.standpunkt === hovedvarselet.id
    );
    delete grunnlag.uten_virkning;
    const u = s.u();
    expect(u.forstaatt).toBe(false);
    expect(u.begrensninger).toContainEqual({
      hendelse: rad.event_id,
      grunn: 'svaret på varselet etter punkt 34.4 har ikke standpunktet til varselet',
    });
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

  it('svaret bare på kravpostvarselet kan påberope punkt 34.1.2 mot hele kravet', () => {
    const s = paaberopt();
    s.send('TE', {
      ...VEDERLAGSKRAV,
      innhold: { kravposter: [{ beskrivelse: ARBEIDET, oppgjoersform: 'regningsarbeid' }] },
    });
    const krav = s.u().spor.vederlag.gjeldendeKrav!;
    const [post] = kravposterI(krav);
    const kommando = {
      type: 'brev',
      svar: [
        {
          ...svar(
            'vederlag',
            krav.id,
            {
              hovedkrav_varslet_i_tide: false,
              kravposter: [{ gjelder: post.id, varslet_i_tide: false }],
            },
            {},
            null
          ),
          bare_varselet: true,
        },
      ],
    };
    const rad = s.send('BH', kommando);
    const u = s.u();
    expect(rettidigheten(rad)).toMatchObject({ gjelder: krav.id, i_tide: false });
    expect(u.spor.vederlag.svarPaaVarsler[0].standpunkter).toContainEqual(
      expect.objectContaining({ hjemmel: '34.4', gjelder: post.id })
    );
    expect(standpunkteneTilVarslene(u)).toContainEqual(
      expect.objectContaining({ hjemmel: '34.1.2', gjelder: krav.id, iTide: false })
    );
    expect(u.spor.vederlag.gjeldendeSvar).toBeNull();
    expect(laast(rad).join(' ')).toContain(FOR_SENT_3412);
  });

  it('når kravet selv er varselet, avvises et nytt svar bare på varselet som tier om den stående innsigelsen etter punkt 34.1.2 (VS-U104)', () => {
    const s = paaberopt();
    s.send('TE', {
      ...VEDERLAGSKRAV,
      innhold: { kravposter: [{ beskrivelse: ARBEIDET, oppgjoersform: 'regningsarbeid' }] },
    });
    const krav = s.u().spor.vederlag.gjeldendeKrav!;
    const [post] = kravposterI(krav);
    const svarBarePaaVarselet = (iTide?: boolean) => ({
      ...svar(
        'vederlag',
        krav.id,
        {
          ...(iTide === undefined ? {} : { hovedkrav_varslet_i_tide: iTide }),
          kravposter: [{ gjelder: post.id, varslet_i_tide: false }],
        },
        {},
        null
      ),
      bare_varselet: true,
    });
    s.send('BH', { type: 'brev', svar: [svarBarePaaVarselet(false)] });
    expect(
      s.avvisning('BH', {
        type: 'revisjon',
        erstatter: s.u().spor.vederlag.svarPaaVarsler[0].id,
        svar: svarBarePaaVarselet(),
      })
    ).toMatchObject({
      regel: 'UGYLDIG_VURDERING',
      melding: expect.stringContaining('varselet.hovedkrav_varslet_i_tide: mangler'),
    });
  });

  it('svaret på hele kravet viser til innsigelsen fra varselet og kan gi den opp', () => {
    const s = paaberopt();
    const gjelder = utsagn(s.send('TE', sendVarsel('34.4')))[0].id;
    const foer = s.send('BH', svarPaa(gjelder, '34.4', false));
    s.send('TE', VEDERLAGSKRAV);
    const rad = svarPaaKravet(s, true);
    expect(laast(rad).join(' ')).toContain(
      'Byggherren gir opp innsigelsen i brev 3 av 4. oktober 2026 og gjør ikke gjeldende at varselet i brev 2'
    );
    expect(standpunkteneTilVarslene(s.u())).toContainEqual(
      expect.objectContaining({ hjemmel: '34.1.2', gjelder, iTide: true })
    );
    expect(s.u().spor.vederlag.svarPaaVarsler[0].dokument).toBe(foer.event_id);
  });
});
