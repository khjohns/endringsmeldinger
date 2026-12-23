/**
 * Kommandoen for TEs krav om vederlagsjustering (BF-14), uten visningen. Kilden for hver
 * forventning står i testnavnet.
 */

import { describe, expect, it } from 'vitest';
import {
  byttVarselvalget,
  dokumenteneIUtkastet,
  fjernVarselvalget,
  fordelingenPaaPns,
  gjeldendeVarselvalg,
  likeDokumenterOppgittUlikt,
  manglerIKravet,
  manglerIVarslene,
  nyKravpost,
  startvalg,
  summene,
  tomtOppgjoer,
  tomtVarselvalg,
  varselskissen,
  varselvalgetGittFoer,
  varsleneFoerKravet,
  vederlagskravet,
  type Kravvalg,
  type Varselvalg,
} from '../vederlagskrav';
import type { Kjernevedlegg } from '../nysak';

function valg(): Kravvalg {
  const v: Kravvalg = { bygger: null, poster: [], saerskilt: null, forbehold: '', nye: 0 };
  const p1 = nyKravpost(v);
  Object.assign(p1, { beskrivelse: ' Omlegging ', form: 'tilbud', beloep: '210 000', pns: '31' });
  const p2 = nyKravpost(v);
  Object.assign(p2, {
    beskrivelse: 'Graving',
    form: 'regningsarbeid',
    overslag: '150 000',
    beloep: '999',
    pns: '21',
  });
  v.poster = [p1, p2];
  return v;
}

describe('vederlagskravet', () => {
  it('sender bare feltene oppgjørsformen har: beløp ved fast sum, overslag ved regningsarbeid (KA-U66, OV-U115 punkt 19)', () => {
    const k = vederlagskravet(valg(), [null, { art: 'kravet', hjemmel: '34.4' }]);
    expect(k.innhold.kravposter).toEqual([
      { beskrivelse: 'Omlegging', oppgjoersform: 'tilbud', beloep: 210000, pns: '31' },
      {
        beskrivelse: 'Graving',
        oppgjoersform: 'regningsarbeid',
        kostnadsoverslag: 150000,
        pns: '21',
      },
    ]);
  });

  it('sender forbeholdet i feltet «forbehold», ikke som utdypningen for hele kravet (LV-U74)', () => {
    const v = { ...valg(), forbehold: ' Forutsetter dagtid. ' };
    const k = vederlagskravet(v, [null, null]) as Record<string, unknown>;
    expect(k.forbehold).toBe('Forutsetter dagtid.');
    expect(k).not.toHaveProperty('utdypning');
    expect(vederlagskravet(valg(), [null, null]), 'kontrollsak').not.toHaveProperty('forbehold');
  });

  it('sender varselvalget bare for en post kravet ellers er varselet for (VS-U49, VS-U50)', () => {
    const v = valg();
    v.poster[1].varsel = { ...tomtVarselvalg(), art: 'saken', varsel: 'v1' };
    expect(
      (
        vederlagskravet(v, [null, { art: 'kravet', hjemmel: '34.4' }]).innhold.kravposter as {
          varsel?: unknown;
        }[]
      )[1].varsel
    ).toEqual({ art: 'gitt', varsel: 'v1' });
    const foer = { art: 'foer' as const, hjemmel: '34.4' as const, krav: 'd1', varsel: null };
    expect(
      (vederlagskravet(v, [null, foer]).innhold.kravposter as { varsel?: string }[])[1].varsel
    ).toBeUndefined();
  });

  describe('varslene uten kravpost etter samme bestemmelse (U-7 i BF-37, VS-U87 punkt 23)', () => {
    const varsel = (id: string) => ({ id, hjemmel: '34.4' as const, dokument: `d-${id}` });
    const kravet = (...ider: string[]) => ({
      art: 'kravet' as const,
      hjemmel: '34.4' as const,
      velges: ider.map(varsel),
    });
    const sendt = (v: Kravvalg, vs: ReturnType<typeof kravet>) =>
      (vederlagskravet(v, [null, vs]).innhold.kravposter as { varsel?: unknown }[])[1].varsel;

    it('ett varsel er forhåndsvalgt og sendes som varselet posten viser til (D-5)', () => {
      expect(sendt(valg(), kravet('v1'))).toEqual({ art: 'gitt', varsel: 'v1' });
    });

    it('med to varsler er ingen forhåndsvalgt, og valget mangler (VS-U87 punkt 23, sjette setning)', () => {
      const v = valg();
      expect(sendt(v, kravet('v1', 'v2'))).toBeUndefined();
      const mangler = manglerIKravet(v, [null, kravet('v1', 'v2')], 'k', () => 'P2');
      expect(mangler.map((m) => m.felt)).toEqual([`k-varsel-${v.poster[1].noekkel}`]);
      v.poster[1].varsel = { ...tomtVarselvalg(), art: 'saken', varsel: 'v2' };
      expect(sendt(v, kravet('v1', 'v2'))).toEqual({ art: 'gitt', varsel: 'v2' });
      expect(manglerIKravet(v, [null, kravet('v1', 'v2')], 'k', () => 'P2')).toEqual([]);
    });

    it('«Ingen av dem» sender at kravet er varselet for posten', () => {
      const v = valg();
      v.poster[1].varsel = { ...tomtVarselvalg(), art: 'ingen' };
      expect(sendt(v, kravet('v1'))).toEqual({ art: 'kravet' });
      expect(gjeldendeVarselvalg(v, v.poster[1], kravet('v1')).art).toBe('ingen');
    });

    it('et varsel valgt før som ikke lenger er blant varslene uten kravpost, gjelder ikke', () => {
      const v = valg();
      v.poster[1].varsel = { ...tomtVarselvalg(), art: 'saken', varsel: 'brukt' };
      expect(sendt(v, kravet('v1'))).toEqual({ art: 'gitt', varsel: 'v1' });
    });

    it('uten varsler uten kravpost sendes standardvalget ikke, som før (#2010, kontrollsak)', () => {
      expect(sendt(valg(), kravet())).toBeUndefined();
    });
  });

  it('«samme dokument» sender det samme dokumentet som den andre posten (VS-U52, oppdragsgiver 11.11)', () => {
    const v = valg();
    const p3 = nyKravpost(v);
    Object.assign(p3, { beskrivelse: 'Tetting', form: 'enhetspriser', justert: true });
    v.poster.push(p3);
    v.poster[1].varsel = {
      ...tomtVarselvalg(),
      art: 'dokument',
      type: 'brev',
      dato: '2026-09-28',
      vedlegg: [{ vedlegg_id: 'f1', filnavn: 'varsel.pdf', stoerrelse: 1 } as Kjernevedlegg],
    };
    p3.varsel = { ...tomtVarselvalg(), art: 'samme', som: v.poster[1].noekkel };
    const kravet = { art: 'kravet' as const, hjemmel: '34.4' as const };
    const [, a, b] = vederlagskravet(v, [null, kravet, { ...kravet, hjemmel: '34.3.3' }]).innhold
      .kravposter as { varsel?: unknown }[];
    expect(b.varsel).toEqual(a.varsel);
    expect(a.varsel).toEqual({
      art: 'gitt',
      varsel: { sendt: '2026-09-28', korrespondansetype: 'brev', dokumentasjon: ['f1'] },
    });
  });

  it('«samme dokument» sender også henvisningen til korrespondansen byggherren har lagt til, så kravpostene oppgir dokumentet likt (VS-U53, OV-U131, #2609)', () => {
    const v = valg();
    const p3 = nyKravpost(v);
    Object.assign(p3, { beskrivelse: 'Tetting', form: 'enhetspriser', justert: true });
    v.poster.push(p3);
    v.poster[1].varsel = {
      ...tomtVarselvalg(),
      art: 'dokument',
      type: 'brev',
      dato: '2026-09-28',
      vedlegg: [{ vedlegg_id: 'f1', filnavn: 'varsel.pdf', stoerrelse: 1 } as Kjernevedlegg],
      samme: 'bh-1',
    };
    p3.varsel = { ...tomtVarselvalg(), art: 'samme', som: v.poster[1].noekkel };
    const kravet = { art: 'kravet' as const, hjemmel: '34.4' as const };
    const [, a, b] = vederlagskravet(v, [null, kravet, { ...kravet, hjemmel: '34.3.3' }]).innhold
      .kravposter as { varsel?: { varsel?: object } }[];
    expect(a.varsel?.varsel).toMatchObject({ samme_korrespondanse: 'bh-1' });
    expect(b.varsel).toEqual(a.varsel);
  });

  it('summerer de faste beløpene for seg og anslagene for seg, også per PNS (U-3, U-5)', () => {
    const v = valg();
    v.saerskilt = { ...tomtOppgjoer(), form: 'tilbud', beloep: '40 000' };
    expect(summene(v)).toEqual({ faste: 250000, iKravpostene: 210000, anslag: 150000 });
    // OV-U106: posten etter en beregningsregel har anslaget som opplysning, ikke et krevd beløp.
    v.saerskilt = {
      ...tomtOppgjoer(),
      form: 'enhetspriser',
      beloep: '40 000',
      anslag: '30 000',
    };
    expect(summene(v)).toEqual({ faste: 210000, iKravpostene: 210000, anslag: 180000 });
    expect(fordelingenPaaPns(v)).toEqual([
      { pns: '21', faste: 0, anslag: 150000 },
      { pns: '31', faste: 210000, anslag: 0 },
    ]);
  });

  it('en trukket post sendes som trekk og ikke som kravpost (KA-U56)', () => {
    const v = valg();
    Object.assign(v.poster[0], { id: 'k1', betegnelse: 'P1', trukket: true });
    const k = vederlagskravet(v, [{ art: 'kravet', hjemmel: '34.4' }]);
    expect(k.innhold.trekker).toEqual(['k1']);
    expect((k.innhold.kravposter as unknown[]).length).toBe(1);
  });
});

describe('trekket av den særskilte vederlagsjusteringen (KA-U83)', () => {
  it('kravet trekker posten når TE har trukket den, og ellers ikke (kontrollsak)', () => {
    const v = { ...valg(), trekkerSaerskilt: true };
    expect(vederlagskravet(v, [null, null]).innhold).toMatchObject({
      trekker_saerskilt: ['produktivitet'],
    });
    expect(vederlagskravet(valg(), [null, null]).innhold).not.toHaveProperty('trekker_saerskilt');
  });

  it('tar TE med posten igjen, trekkes den ikke', () => {
    const v = {
      ...valg(),
      trekkerSaerskilt: true,
      saerskilt: { ...tomtOppgjoer(), form: 'tilbud' as const, beloep: '40 000' },
    };
    expect(vederlagskravet(v, [null, null]).innhold).not.toHaveProperty('trekker_saerskilt');
  });
});

describe('oppgjørsformen for den særskilte vederlagsjusteringen (OV-U106, OV-U107)', () => {
  const medPost = (post: Partial<ReturnType<typeof tomtOppgjoer>>) => ({
    ...valg(),
    saerskilt: { ...tomtOppgjoer(), ...post },
  });
  const posten = (v: Kravvalg) =>
    (vederlagskravet(v, [null, null]).innhold.saerskilt as { produktivitet: unknown })
      .produktivitet;

  it('sender bare feltet oppgjørsformen har: beløp ved fast sum, anslag ved enhetspriser, overslag ved regningsarbeid', () => {
    const tekstene = { beloep: '40 000', anslag: '30 000', overslag: '20 000' };
    expect(posten(medPost({ ...tekstene, form: 'tilbud' }))).toEqual({
      oppgjoersform: 'tilbud',
      beloep: 40000,
    });
    expect(posten(medPost({ ...tekstene, form: 'enhetspriser' }))).toEqual({
      oppgjoersform: 'enhetspriser',
      anslag: 30000,
    });
    expect(posten(medPost({ ...tekstene, form: 'regningsarbeid' }))).toEqual({
      oppgjoersform: 'regningsarbeid',
      kostnadsoverslag: 20000,
    });
  });

  it('oppgjørsformen er påkrevd, og beløpet bare ved fast sum (OV-U106, KA-U72)', () => {
    const felt = (v: Kravvalg) =>
      manglerIKravet(v, [null, null], 'k', () => 'P').map((m) => m.felt);
    expect(felt(medPost({}))).toEqual(['k-saerskilt-form']);
    expect(felt(medPost({ form: 'tilbud' }))).toEqual(['k-saerskilt-beloep']);
    expect(felt(medPost({ form: 'enhetspriser' }))).toEqual([]);
    expect(felt(medPost({ form: 'regningsarbeid', overslag: '0' }))).toEqual([
      'k-saerskilt-overslag',
    ]);
  });

  it('skjemaet åpner posten fra forrige versjon med oppgjørsformen den hadde, så en post etter en beregningsregel ikke blir et tilbud (funn 2 i #2667)', () => {
    const krav = {
      innhold: {
        kravposter: [],
        saerskilt: { produktivitet: { oppgjoersform: 'regningsarbeid', kostnadsoverslag: 20000 } },
      },
    };
    const u = { spor: { vederlag: { gjeldendeKrav: krav } } } as unknown as Parameters<
      typeof startvalg
    >[0];
    const v = startvalg(u);
    expect(v.saerskilt).toMatchObject({ form: 'regningsarbeid', beloep: '', anslag: '' });
    expect(v.saerskilt?.overslag.replace(/\s/g, '')).toBe('20000');
    expect(posten(v)).toEqual({ oppgjoersform: 'regningsarbeid', kostnadsoverslag: 20000 });
  });
});

describe('«samme dokument» når posten det viser til, ikke lenger trenger varselet', () => {
  const v = valg();
  v.poster[0].varsel = {
    ...tomtVarselvalg(),
    art: 'dokument',
    type: 'e_post',
    dato: '2026-09-20',
    vedlegg: [{ vedlegg_id: 'f1', filnavn: 'varsel.pdf', stoerrelse: 1 } as Kjernevedlegg],
    beskrivelse: 'Varsel',
  };
  v.poster[1].varsel = { ...tomtVarselvalg(), art: 'samme', som: v.poster[0].noekkel };
  const mangler = (oppgisSelv?: () => boolean) =>
    manglerIKravet(v, [null, { art: 'kravet', hjemmel: '34.4' }], 'k', () => 'P2', null, {
      oppgisSelv,
    }).map((m) => m.felt);

  it('sier at dokumentet mangler, for feltene kontrolleres i den andre posten (VS-U53)', () => {
    expect(mangler()).toEqual([`k-varsel-${v.poster[1].noekkel}`]);
  });

  it('godtar dokumentet fra utkastet i demoruta (U-8 i BF-51)', () => {
    expect(mangler(() => false)).toEqual([]);
  });

  it('viser feltene som mangler i dokumentet, når ingen annen rad kontrollerer dem (U-8 i BF-51)', () => {
    const uten = structuredClone(v);
    uten.poster[0].varsel.dato = '';
    const felt = (oppgisSelv: boolean) =>
      manglerIKravet(uten, [null, { art: 'kravet', hjemmel: '34.4' }], 'k', () => 'P2', null, {
        oppgisSelv: () => oppgisSelv,
      }).map((m) => m.felt);
    expect(felt(false)).toEqual([`k-varsel-dato-${v.poster[1].noekkel}`]);
    expect(felt(true), 'kontrollert i den andre raden').toEqual([]);
  });
});

describe('varslene gitt før i utkastet til kravet (U-8 i BF-51)', () => {
  const REGNING = { art: 'kravet', hjemmel: '34.4' } as const;
  const fil: Kjernevedlegg = {
    vedlegg_id: 'v-1',
    filnavn: 'referat.pdf',
    innhold_sha256: 'a'.repeat(64),
    stoerrelse: 7,
  };
  const oppgitt = (): Varselvalg => ({
    ...tomtVarselvalg(),
    art: 'dokument',
    type: 'moetereferat',
    dato: '2026-09-20',
    vedlegg: [fil],
    beskrivelse: 'Byggemøte 12',
  });
  function utkastet() {
    const v: Kravvalg = { bygger: null, poster: [], saerskilt: null, forbehold: '', nye: 0 };
    const p = nyKravpost(v);
    Object.assign(p, { beskrivelse: 'Graving', form: 'regningsarbeid' });
    v.poster = [p];
    v.varsler = { '34.1.2': oppgitt() };
    return { v, p };
  }
  const samme = (som: string): Varselvalg => ({ ...tomtVarselvalg(), art: 'samme', som });
  const manglende = (v: Kravvalg) => manglerIVarslene(v, ['34.1.2'], 'x').map((m) => m.felt);

  it('sier hva som mangler i varselet, og når dokumentet det viser til, er borte (MM-U32)', () => {
    const { v } = utkastet();
    expect(manglende(v)).toEqual([]);
    v.varsler!['34.1.2']!.dato = '';
    expect(manglende(v)).toEqual(['x-varsel-dato-34.1.2']);
    v.varsler!['34.1.2'] = samme('ny-1');
    expect(manglende(v)).toEqual(['x-varsel-34.1.2']);
  });

  it('dokumentet beholdes når valget angres, uten at det sendes, og kommer tilbake', () => {
    const { v } = utkastet();
    byttVarselvalget(v, '34.1.2', tomtVarselvalg());
    expect(varsleneFoerKravet(v, ['34.1.2'])).toEqual([]);
    expect(varselvalgetGittFoer(v, '34.1.2')).toEqual(oppgitt());
  });

  it('dokumentet kan velges for et annet varsel når varselet det ble oppgitt for, er angret', () => {
    const { v, p } = utkastet();
    byttVarselvalget(v, '34.1.2', tomtVarselvalg());
    expect(dokumenteneIUtkastet(v, p.noekkel)).toEqual([{ som: '34.1.2', dokument: oppgitt() }]);
    p.varsel = samme('34.1.2');
    expect(gjeldendeVarselvalg(v, p, REGNING)).toEqual(oppgitt());
  });

  it('et dokument oppgitt for flere varsler, står én gang blant dokumentene som kan velges (D-11)', () => {
    const { v, p } = utkastet();
    p.varsel = oppgitt();
    expect(dokumenteneIUtkastet(v, 'ny-9')).toHaveLength(1);
    v.varsler!['34.1.2']!.dato = '';
    expect(dokumenteneIUtkastet(v, 'ny-9').map((x) => x.som)).toEqual([p.noekkel]);
  });

  it('dokumentet beholdes når kravposten som hadde det, fjernes, og det som mangler i det, står ved varselet som bruker det', () => {
    const { v, p } = utkastet();
    p.varsel = v.varsler!['34.1.2']!;
    v.varsler!['34.1.2'] = samme(p.noekkel);
    fjernVarselvalget(v, p.noekkel);
    v.poster = [];
    expect(varsleneFoerKravet(v, ['34.1.2'])).toHaveLength(1);
    v.beholdt![p.noekkel]!.dokument!.dato = '';
    expect(manglende(v)).toEqual(['x-varsel-dato-34.1.2']);
  });

  describe('samme fil oppgitt på to rader (VS-U51, D-11)', () => {
    const feilene = (endring: Partial<Varselvalg>) => {
      const { v, p } = utkastet();
      p.varsel = { ...oppgitt(), vedlegg: [{ ...fil, vedlegg_id: 'v-2' }], ...endring };
      return likeDokumenterOppgittUlikt(v, ['34.1.2', p.noekkel], 'x', () => 'P1');
    };

    it('gir feil ved dokumentet på begge radene når datoen er ulik', () => {
      const feil = feilene({ dato: '2026-09-21' });
      expect(feil.map((m) => m.felt)).toEqual([
        'x-varsel-dokument-34.1.2',
        'x-varsel-dokument-ny-1',
      ]);
      expect(feil[0]!.ved).toContain('også oppgitt for varselet for P1');
      expect(feil[1]!.ved).toContain('også oppgitt for varselet om vederlagsjustering');
    });

    it.each<[string, Partial<Varselvalg>]>([
      ['opplysningene er like', {}],
      ['filene er ulike', { dato: '2026-09-21', vedlegg: [{ ...fil, innhold_sha256: 'b' }] }],
      ['den ene raden ikke er ferdig', { dato: '' }],
    ])('gir ingen feil når %s', (_, endring) => {
      expect(feilene(endring)).toEqual([]);
    });
  });

  describe('skissen kjernen leser varslene av (VS-U98)', () => {
    const skissen = (v: Kravvalg) =>
      varselskissen({
        ...vederlagskravet(v, [REGNING]),
        varsler: varsleneFoerKravet(v, ['34.1.2']),
      });

    it('har dokumentet som er fylt ut, også når kravposten ikke er ferdig', () => {
      const { v, p } = utkastet();
      p.beskrivelse = '';
      v.varsler = undefined;
      p.varsel = oppgitt();
      expect(skissen(v)?.innhold.kravposter).toEqual([
        {
          beskrivelse: 'x',
          oppgjoersform: 'regningsarbeid',
          varsel: {
            art: 'gitt',
            varsel: {
              sendt: '2026-09-20',
              korrespondansetype: 'moetereferat',
              beskrivelse: 'x',
              dokumentasjon: ['v-1'],
            },
          },
        },
      ]);
    });

    it('utelater et dokument uten dato, og er tom uten andre dokumenter', () => {
      const { v, p } = utkastet();
      p.varsel = { ...oppgitt(), dato: '' };
      const skisse = skissen(v)!;
      expect(skisse.varsler).toHaveLength(1);
      expect(skisse.innhold.kravposter![0]).not.toHaveProperty('varsel');
      v.varsler = undefined;
      expect(skissen(v)).toBeNull();
    });
  });
});
