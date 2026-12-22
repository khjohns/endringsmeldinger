/**
 * Byggherrens svar i brevene: svaret, forbeholdet, oppgjøret som fast sum, aksepten,
 * protesten, bestridelsen, den senere begrunnelsen og svaret når kravene er avgjort.
 * Forventningene har kilde i LV-U4 (punkt 4–12, og 5.2, 5.5b og 5.6 i svaret), GR-U14 (teksten
 * etter § 31.3 i en godkjenning som er en endringsordre) og B-13 05.10 (svaret når forholdet er
 * avslått eller prekludert), og vedtakene i navnet på hver gruppe.
 * Saken i minnet er `sak()` i `brevsak.ts`.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { innholdIFristen } from '../spor/frist/format.ts';
import { LINJEN_I_FRISTEN } from '../spor/frist/tekst.ts';
import { Uforstaatt } from '../format/skjema.ts';
import { punkteneMedBegrunnelse } from '../frosset/tekst.ts';
import { handlinger } from '../kommandoer/handlinger.ts';
import { lesJournal } from '../format/leser.ts';
import { utledJournal } from '../kommandoer/skriving.ts';
import { P1, medP1, medP1IkkeAkseptert } from './klient.ts';
import type { Part, Standpunktsvirkning } from '../typer.ts';
import { GJELDENDE_REGLER } from '../regler/regelsett.ts';
import {
  enighetensVirkning,
  kraveneErAvgjort,
  standpunktetErSubsidiaert,
  venterPaaSvar,
} from '../utledning/predikater.ts';
import { kanInngaaIEo } from '../spor/forhold/utledning.ts';
import { visning } from '../utledning/visning.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import {
  AVGJORT,
  beloepene,
  BEGRUNNELSE,
  BESKRIVELSE,
  type Data,
  FORBEHOLDET,
  FORBEHOLD_FOR,
  FRISTKRAV,
  FRIST_FULLT,
  HINDRET,
  INNLEDNING_FORHOLDET,
  INNLEDNING_FRIST,
  INNLEDNING_VEDERLAG,
  FOELGEN,
  LAGENE,
  KLAR_OVER,
  METODE_JA,
  MOT,
  PAABEROPELSE,
  SPESIFISERING_JA,
  VEDERLAG_DELVIS,
  iDelen,
  kr,
  laast,
  sak,
  sakMedKrav,
  svar,
  tekst,
  tilbud,
  utenFelt,
} from './brevsak.ts';

/** Vilkårene og delene i svaret på fristen (LV-U107, LV-U108). */
const HINDRET_I_BLANKETTEN =
  'Årsakssammenheng punkt\u00a033.1 Byggherren legger til grunn at forholdet har hindret fremdriften.';
const IKKE_HINDRET =
  'Årsakssammenheng punkt\u00a033.1 Byggherren legger ikke til grunn at fremdriften er hindret, eller at en hindring skyldes forholdet. Byggherren avslår derfor kravet om fristforlengelse.';
const DAGER_I_TIDE =
  'Kravet om antall dager punkt\u00a033.6.1 Byggherren gjør ikke gjeldende at kravet om antall dager kom for sent.';
const DAGER_FOR_SENT =
  'Kravet om antall dager punkt\u00a033.6.1 Byggherren gjør gjeldende at kravet om antall dager kom for sent. Byggherren mener derfor at totalentreprenøren bare har krav på den fristforlengelsen byggherren måtte forstå at totalentreprenøren hadde krav på.';
const FORHOLDET_UBESVART =
  '1 Forholdet\n\nByggherrens svar nedenfor gjelder bare dersom forholdet gir grunnlag for kravet.';
const VARSELET_FOR_SENT =
  '2 Varsel om fristforlengelse\n\nVarselet punkt\u00a033.4 Byggherren gjør gjeldende at varselet i totalentreprenørens brev av 28. september 2026 kom for sent. Byggherren mener derfor at kravet om fristforlengelse er tapt.';
const INNSIGELSEN_33_4 =
  'innsigelsen om for sent varsel etter punkt\u00a033.4 (del 2) ikke fører frem';
const FORBEHOLD_BH = 'Byggherrens forbehold';
/** Raden for fristen med dagene i hvert utfall: etiketten og verdien står sammen i visningsteksten. */
const fristen = (...linjene: string[]) => ['Sluttfristen\tKrevd 20 dager', ...linjene].join('\n\n');

describe('svaret (LV-U4 punkt 4 og 5, GR-U14)', () => {
  /** Forholdet er svikt (§ 34.1.2), vederlaget 125 000 kr (brev 3). */
  const sviktMedVederlag = () => {
    const s = sak();
    s.send('TE', {
      ...PAABEROPELSE,
      innhold: {
        hovedkategori: 'svikt',
        underkategori: 'medvirkning',
        ...KLAR_OVER,
      },
    });
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(125000) });
    return s;
  };
  const vederlagssvar = (iTide: boolean) => {
    const s = sviktMedVederlag();
    const rad = s.send('BH', {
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
    });
    return laast(rad).slice(2);
  };

  it('§ 34.1.2 «nei»: byggherren påberoper prinsipalt at varselet kom for sent, og beløpet står subsidiært (VS-U3, B-13)', () => {
    // LV-U34 og LV-U40: punktene i svaret. LV-U98: følgen står i setningen, og lagene står i
    // teksten. V2 i brevform C: varselet står i kravet, så brevet nevnes ikke. LV-U78: metoden står
    // i punktet for kravposten. LV-U97 punkt 1–5: beløpet står i tabellen, i laget etter
    // innsigelsen, også med én kravpost. LV-U80 og LV-U81: brevet svarer på to krav.
    expect(vederlagssvar(false)).toEqual([
      iDelen('vederlag', INNLEDNING_VEDERLAG),
      `2. Varselet om vederlagsjustering (punkt\u00a034.1.2)\n\nByggherren gjør gjeldende at varselet om vederlagsjustering i kravet kom for sent (punkt\u00a034.1.2), og ${FOELGEN['34.1.2']()}. ${LAGENE.derfor()}`,
      `3. P1 Ny fundamentering (punkt\u00a034.1.2)\n\n${METODE_JA}`,
      beloepene(4, ['Godkjent subsidiært'], ['P1 Ny fundamentering', kr('125 000'), kr('100 000')]),
      `5. Forbehold\n\n${FORBEHOLD_FOR.vederlag}`,
    ]);
  });

  it('§ 34.2.2 «nei» sammen med preklusjon etter § 34.1.2: oppgjørsformen står subsidiært, og brevet sier ikke noe om beløpet (KA-U60, KA-U72, arbeidsvalget i #479)', () => {
    const s = sviktMedVederlag();
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), { resultat: 'godkjent' }),
        svar(
          'vederlag',
          s.krav('vederlag'),
          medP1IkkeAkseptert(
            { ...VEDERLAG_DELVIS[0], hovedkrav_varslet_i_tide: false },
            'regningsarbeid'
          ),
          { resultat: 'avslaatt', godkjent_beloep: 0 }
        ),
      ],
    });
    // LV-U98: følgen står i setningen, og lagene står i teksten (V2 og V13 i brevform C). LV-U97
    // punkt 1 og 4: tabellen står også uten godkjent beløp, med oppgjørsformen i cellen (V10).
    expect(laast(rad).slice(2)).toEqual([
      iDelen('vederlag', INNLEDNING_VEDERLAG),
      `2. Varselet om vederlagsjustering (punkt\u00a034.1.2)\n\nByggherren gjør gjeldende at varselet om vederlagsjustering i kravet kom for sent (punkt\u00a034.1.2), og ${FOELGEN['34.1.2']()}. ${LAGENE.derfor()}`,
      `3. P1 Ny fundamentering (punkt\u00a034.1.2)\n\nByggherren aksepterer ikke tilbudet (punkt\u00a034.2.2 første ledd). Byggherren mener vederlaget skal gjøres opp som regningsarbeid (punkt\u00a034.4).`,
      beloepene(
        4,
        ['Godkjent subsidiært'],
        ['P1 Ny fundamentering', kr('125 000'), 'Regningsarbeid']
      ),
      `5. Forbehold\n\n${FORBEHOLD_FOR.vederlag}`,
    ]);
  });

  it('§ 34.2.2 «nei» med et beløp avvises, fordi svaret ikke tar stilling til beløpet når tilbudet ikke er akseptert (KA-U72)', () => {
    const s = sakMedKrav();
    const brevet = (p1: Record<string, unknown>) => ({
      type: 'brev',
      svar: [
        svar(
          'vederlag',
          s.krav('vederlag'),
          P1({ aksepterer: false, oensket_oppgjoersform: 'enhetspriser', ...p1 }),
          { resultat: 'delvis_godkjent', godkjent_beloep: 0 }
        ),
      ],
    });
    expect(s.avvist('BH', brevet({})), 'kontrollsak').toBeNull();
    expect(
      s.avvisning('BH', brevet({ vurdering: 'godkjent', godkjent_beloep: 125000 }))?.melding
    ).toBe(
      'Vurderingene kan ikke regnes ut: P1.vurdering: byggherren aksepterer ikke tilbudet, men tar stilling til beløpet; P1.godkjent_beloep: byggherren aksepterer ikke tilbudet, men tar stilling til beløpet.'
    );
    expect(s.avvisning('BH', brevet({ vurdering: 'avslaatt' }))?.melding).toBe(
      'Vurderingene kan ikke regnes ut: P1.vurdering: byggherren aksepterer ikke tilbudet, men tar stilling til beløpet.'
    );
  });

  it('et godkjent beløp som ikke er et tall, avvises som en ugyldig vurdering, ikke som en feil på serveren (#550)', () => {
    const s = sakMedKrav();
    const brev = (beloep: unknown) => ({
      type: 'brev',
      svar: [
        svar(
          'vederlag',
          s.krav('vederlag'),
          medP1({ ...VEDERLAG_DELVIS[0] }, { godkjent_beloep: beloep }),
          VEDERLAG_DELVIS[1]
        ),
      ],
    });
    expect(s.avvist('BH', brev(100000)), 'kontrollsak').toBeNull();
    expect(() => s.avvisning('BH', brev('abc'))).not.toThrow();
    expect(s.avvisning('BH', brev('abc'))).toEqual({
      regel: 'UGYLDIG_VURDERING',
      melding: 'Vurderingene kan ikke regnes ut: P1.godkjent_beloep: er ikke et tall.',
    });
  });

  it('et ugyldig beløp i det lagrede kravet gjør saken ikke forstått, og meldes ikke som byggherrens ugyldige vurdering (#766)', () => {
    const s = sakMedKrav();
    const brev = {
      type: 'brev',
      svar: [svar('vederlag', s.krav('vederlag'), VEDERLAG_DELVIS[0], VEDERLAG_DELVIS[1])],
    };
    expect(s.avvist('BH', brev), 'kontrollsak').toBeNull();
    const lagret = s.journal
      .flatMap((r) => ((r.data as { krav?: Data[] }).krav ?? []) as Data[])
      .find((k) => k.id === s.krav('vederlag'))!;
    const p1 = (lagret.kravposter as Data[])[0]!;
    expect(p1.beloep, 'forutsetning').toBe(125000);
    p1.beloep = 'abc';
    // Leseren tolker ikke kravet, så saken er ikke forstått før svaret regnes ut (MM-U2).
    expect(s.avvist('BH', brev)).toBe('SAK_IKKE_FORSTAATT');
  });

  it('§ 34.2.2 «nei»: byggherren aksepterer ikke tilbudet og oppgir metoden, som standpunkt og ikke som appens avgjørelse, og brevet sier ikke noe om beløpet (KA-U72, arbeidsvalget i #479)', () => {
    const s = sakMedKrav();
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'vederlag',
          s.krav('vederlag'),
          medP1IkkeAkseptert({ ...VEDERLAG_DELVIS[0] }, 'enhetspriser'),
          { resultat: 'delvis_godkjent', godkjent_beloep: 0 }
        ),
      ],
    });
    expect(laast(rad)).toEqual([
      INNLEDNING_VEDERLAG,
      `1. P1 Ny fundamentering (punkt\u00a034.1.1)\n\nByggherren aksepterer ikke tilbudet (NS 8407 punkt\u00a034.2.2 første ledd). Byggherren mener vederlaget skal gjøres opp etter enhetsprisene i kontrakten (punkt\u00a034.3).`,
      // LV-U97 punkt 4 og V10 i brevform C: uten beløp står oppgjørsformen byggherren mener, i cellen.
      beloepene(2, ['Godkjent'], ['P1 Ny fundamentering', kr('125 000'), 'Enhetspriser']),
      `3. Forbehold\n\n${FORBEHOLDET}`,
    ]);
    const b = (rad.data.svar as Data[])[0].beslutningsgrunnlag as Data;
    expect(b.sammenfall).toBe(false);
    expect(b.linje).toBe('Byggherrens standpunkt: tilbudet ikke akseptert (punkt\u00a034.2.2).');
  });

  it('§ 33.6.1 «nei»: dagene byggherren måtte forstå at TE hadde krav på, står prinsipalt, og de vurderte dagene subsidiært (VS-U4)', () => {
    const s = sakMedKrav();
    const kommando = {
      type: 'brev',
      svar: [
        svar(
          'frist',
          s.krav('frist'),
          { ...FRIST_FULLT[0], spesifisert_krav_ok: false, dager_maatte_forstaa: 5, dager: 15 },
          // B-13: resultatet regnes av de prinsipale dagene (VS-U4).
          { resultat: 'delvis_godkjent', godkjent_dager: 5 }
        ),
      ],
    };
    expect(s.avvist('BH', kommando)).toBeNull();
    const rad = s.send('BH', kommando);
    expect(laast(rad)).toEqual([
      FORHOLDET_UBESVART,
      `2 Vilkår for fristforlengelse\n\n${HINDRET_I_BLANKETTEN}`,
      DAGER_FOR_SENT,
      `3 Fristforlengelse\n\n${fristen('Godkjent fristforlengelse 5 dager', 'Godkjent fristforlengelse hvis kravet om antall dager kom i tide 15 dager')}`,
      `4 Forbehold\n\n${FORBEHOLD_BH}`,
    ]);
    const b = (rad.data.svar as Data[])[0].beslutningsgrunnlag as Data;
    expect(b.linje).toBe(
      'Byggherrens standpunkt: prinsipalt godkjent med 5 dager for frist Sluttfristen (punkt\u00a033.6.1), subsidiært godkjent med 15 dager for frist Sluttfristen.'
    );
  });

  it('linjen skriver «1 dag» for én dag, prinsipalt og subsidiært, som brevteksten (#1870)', () => {
    const s = sakMedKrav();
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'frist',
          s.krav('frist'),
          { ...FRIST_FULLT[0], spesifisert_krav_ok: false, dager_maatte_forstaa: 1, dager: 1 },
          { resultat: 'delvis_godkjent', godkjent_dager: 1 }
        ),
      ],
    });
    const b = (rad.data.svar as Data[])[0].beslutningsgrunnlag as Data;
    expect(b.linje).toBe(
      'Byggherrens standpunkt: prinsipalt godkjent med 1 dag for frist Sluttfristen (punkt\u00a033.6.1), subsidiært godkjent med 1 dag for frist Sluttfristen.'
    );
  });

  it('med to frister nevner linjen fristen dagene byggherren måtte forstå gjelder, og ikke en frist med 0 dager som brevteksten nevner (#1931, VS-U4)', () => {
    const s = sakMedKrav();
    s.send('TE', {
      ...utenFelt(FRISTKRAV, 'varsel'),
      innhold: {
        frister: [
          {
            id: innholdIFristen(s.u().spor.frist.gjeldendeKrav!).frister[0]!.id,
            navn: 'Sluttfristen',
            dager: 20,
          },
          { navn: 'Delfristen', dager: 10 },
        ],
      },
    });
    const [a, b] = innholdIFristen(s.u().spor.frist.gjeldendeKrav!).frister.map((f) => f.id);
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'frist',
          s.krav('frist'),
          {
            ...utenFelt(FRIST_FULLT[0], 'dager'),
            spesifisert_krav_ok: false,
            frister: [
              { dager: 15, dager_maatte_forstaa: 0 },
              { dager: 10, dager_maatte_forstaa: 5 },
            ],
          },
          {
            frister: [
              { gjelder: a, resultat: 'avslaatt', godkjent_dager: 0 },
              { gjelder: b, resultat: 'delvis_godkjent', godkjent_dager: 5 },
            ],
          }
        ),
      ],
    });
    expect(laast(rad).join('\n\n')).toContain(
      [
        'Frist\tKrevd\tGodkjent*\tHvis kravet om antall dager kom i tide',
        'Sluttfristen\t20 dager\t0 dager\t15 dager',
        'Delfristen\t10 dager\t5 dager\t10 dager',
      ].join('\n')
    );
    const b2 = (rad.data.svar as Data[])[0].beslutningsgrunnlag as Data;
    // Leddene for dagene nevner fristen (#1943).
    expect(b2.linje).toBe(
      'Byggherrens standpunkt: prinsipalt godkjent med 5 dager for frist Delfristen (punkt\u00a033.6.1), subsidiært godkjent med 15 dager for frist Sluttfristen, godkjent med 10 dager for frist Delfristen.'
    );
  });

  it('et fristsvar med dagene byggherren måtte forstå, uten kjent krav eller for en frist kravet ikke har, kan ikke leses i linjen (MM-U2, #1931)', () => {
    const svar = {
      spor: 'frist',
      standpunkter: [
        { id: 's', art: 'spesifisering', iTide: false, maatteForstaa: [{ frist: 'a', dager: 5 }] },
      ],
      utregning: {},
    } as unknown as Parameters<typeof LINJEN_I_FRISTEN.grunner>[0];
    expect(() => LINJEN_I_FRISTEN.grunner(svar, null, undefined)).toThrow(Uforstaatt);
    const s = sakMedKrav();
    const kravet = s.u().spor.frist.gjeldendeKrav!;
    expect(() => LINJEN_I_FRISTEN.grunner(svar, null, kravet)).toThrow(Uforstaatt);
    const a = innholdIFristen(kravet).frister[0]!.id;
    const kontroll = {
      ...svar,
      standpunkter: [{ ...svar.standpunkter[0]!, maatteForstaa: [{ frist: a, dager: 5 }] }],
    } as typeof svar;
    expect(LINJEN_I_FRISTEN.grunner(kontroll, null, kravet).spesifisering).toBe(
      'godkjent med 5 dager for frist Sluttfristen (punkt 33.6.1)'
    );
  });

  it('leddene for dagene nevner fristen også når kravet har én frist, og kan ikke leses uten kravet (#1943, MM-U2)', () => {
    const s = sakMedKrav();
    const kravet = s.u().spor.frist.gjeldendeKrav!;
    const a = innholdIFristen(kravet).frister[0]!.id;
    const svar = {
      spor: 'frist',
      standpunkter: [
        { id: 'd1', art: 'dager', gjelder: a, resultat: 'avslaatt', vurdert: 0 },
        { id: 'd2', art: 'dager', gjelder: a, resultat: 'delvis_godkjent', vurdert: 7 },
      ],
      utregning: {},
    } as unknown as Parameters<typeof LINJEN_I_FRISTEN.ledd>[0];
    const v = [
      { standpunkt: 'd1', art: 'dager', virkning: 0 },
      { standpunkt: 'd2', art: 'dager', virkning: 1 },
    ] satisfies Standpunktsvirkning[];
    expect(LINJEN_I_FRISTEN.ledd(svar, v, kravet).map((l) => l.tekst)).toEqual([
      'avslått for frist Sluttfristen',
      'godkjent med 7 dager for frist Sluttfristen',
    ]);
    expect(() => LINJEN_I_FRISTEN.ledd(svar, v, undefined)).toThrow(Uforstaatt);
  });

  it('§ 34.1.2 «nei» med hele beløpet godkjent subsidiært godtas uten begrunnelse (KA-U46 punkt 1)', () => {
    const s = sviktMedVederlag();
    const brevet = (utdypning: string | null) => ({
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), { resultat: 'godkjent' }, {}, null),
        svar(
          'vederlag',
          s.krav('vederlag'),
          {
            ...P1({ vurdering: 'godkjent', godkjent_beloep: 125000, aksepterer: true }),
            hovedkrav_varslet_i_tide: false,
          },
          { resultat: 'avslaatt', godkjent_beloep: 0 },
          utdypning
        ),
      ],
    });
    expect(s.avvist('BH', brevet(null))).toBeNull();
  });

  it('VS-U108: § 34.1.2 «ja» uten påberopelse før: standpunktet om at varselet kom i tide, står ikke i brevet (KA-U4, LV-U3)', () => {
    // LV-U78, LV-U80 og LV-U81.
    const punktene = vederlagssvar(true);
    expect(punktene.join('\n\n')).not.toContain('Byggherren gjør ikke gjeldende at varselet');
    expect(punktene).toEqual([
      iDelen('vederlag', INNLEDNING_VEDERLAG),
      `2. P1 Ny fundamentering (punkt\u00a034.1.2)\n\n${METODE_JA}`,
      beloepene(3, ['Godkjent'], ['P1 Ny fundamentering', kr('125 000'), kr('100 000')]),
      `4. Forbehold\n\n${FORBEHOLD_FOR.vederlag}`,
    ]);
  });

  it('§ 34.2.2 «nei» godtas uten begrunnelse for tilbudet (KA-U46 punkt 1, KA-U72)', () => {
    const s = sakMedKrav();
    const brevet = {
      type: 'brev',
      svar: [
        svar(
          'vederlag',
          s.krav('vederlag'),
          medP1IkkeAkseptert({}, 'enhetspriser'),
          // OV-U73, KA-U72: uten aksept har kravposten ikke et fast beløp.
          { resultat: 'delvis_godkjent', godkjent_beloep: 0 },
          null
        ),
      ],
    };
    expect(s.avvisning('BH', brevet)).toBeNull();
  });

  it('avslag på et krav under 0,50 kr godtas uten begrunnelse (KA-U46 punkt 1)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(0.4) });
    const brevet = {
      type: 'brev',
      svar: [
        svar(
          'vederlag',
          s.krav('vederlag'),
          P1({ vurdering: 'avslaatt', aksepterer: true }),
          { resultat: 'avslaatt', godkjent_beloep: 0 },
          null
        ),
      ],
    };
    expect(s.avvisning('BH', brevet)).toBeNull();
  });

  it('linjen ordner byggherrens standpunkter prinsipalt, subsidiært og videre subsidiært, som brevteksten (HF-U2, VS-U3, arbeidsvalget 15.10 i #492)', () => {
    const s = sakMedKrav();
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'frist',
          s.krav('frist'),
          {
            frist_varsel_ok: false,
            spesifisert_krav_ok: false,
            dager_maatte_forstaa: 5,
            vilkar_oppfylt: false,
            dager: 10,
          },
          { resultat: 'avslaatt', godkjent_dager: 0 }
        ),
      ],
    });
    const b = (rad.data.svar as Data[])[0].beslutningsgrunnlag as Data;
    expect(b.linje).toBe(
      'Byggherrens standpunkt: prinsipalt varselet etter punkt\u00a033.4 kom for sent, subsidiært avslått: fremdriften er ikke hindret, eller hindringen skyldes ikke forholdet (punkt\u00a033.1), videre subsidiært godkjent med 5 dager for frist Sluttfristen (punkt\u00a033.6.1), videre subsidiært godkjent med 10 dager for frist Sluttfristen.'
    );
  });

  // OV-U32: appen fryser laget hvert standpunkt står i som et nummer, og brevet setter én
  // etikett per lag etter den fryste verdien. Brevet og beslutningsgrunnlaget sier det samme
  // (#1047, B4-1b).
  it('§ 33.4 for sent, ingen hindring og dagene står i lag 1, 2 og 3, i brevet og i beslutningsgrunnlaget (OV-U32)', () => {
    const s = sakMedKrav();
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'frist',
          s.krav('frist'),
          { frist_varsel_ok: false, spesifisert_krav_ok: true, vilkar_oppfylt: false, dager: 10 },
          { resultat: 'avslaatt', godkjent_dager: 0 }
        ),
      ],
    });
    const b = (rad.data.svar as Data[])[0].beslutningsgrunnlag as Data;
    expect((b.virkninger as Data[]).map((v) => v.lag)).toEqual([1, 2, 3, 3]);
    expect(b.uten_virkning).toBeUndefined();
    expect(b.linje).toBe(
      'Byggherrens standpunkt: prinsipalt varselet etter punkt\u00a033.4 kom for sent, subsidiært avslått: fremdriften er ikke hindret, eller hindringen skyldes ikke forholdet (punkt\u00a033.1), videre subsidiært ingen innsigelse om at kravet ble spesifisert for sent (punkt\u00a033.6.1), godkjent med 10 dager for frist Sluttfristen.'
    );
    expect(laast(rad)).toEqual([
      FORHOLDET_UBESVART,
      VARSELET_FOR_SENT,
      `3 Vilkår for fristforlengelse\n\nDel 3 gjelder bare dersom ${INNSIGELSEN_33_4}.\n\n${IKKE_HINDRET}`,
      // KA-U84: vurderingen av spesifiseringen følger innsigelsene, i samme lag som dagene.
      `4 Fristforlengelse\n\nDel 4 gjelder bare dersom ${INNSIGELSEN_33_4} og forholdet har hindret fremdriften (del 3).\n\n${DAGER_I_TIDE}`,
      fristen(
        'Godkjent fristforlengelse hvis varselet etter punkt\u00a033.4 kom i tide og forholdet har hindret fremdriften 10 dager'
      ),
      `5 Forbehold\n\n${FORBEHOLD_BH}`,
    ]);
    const dagene = s.u().spor.frist.gjeldendeSvar!.standpunkter.find((p) => p.art === 'dager')!;
    expect(standpunktetErSubsidiaert(s.u(), 'frist', dagene.id), 'OV-U32').toBe(true);
  });

  it('KA-U84: bekreftet hindring får vilkåret fra varselet uten å åpne et eget lag for dagene', () => {
    const s = sakMedKrav();
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'frist',
          s.krav('frist'),
          { frist_varsel_ok: false, spesifisert_krav_ok: true, vilkar_oppfylt: true, dager: 10 },
          { resultat: 'avslaatt', godkjent_dager: 0 }
        ),
      ],
    });
    const b = (rad.data.svar as Data[])[0].beslutningsgrunnlag as Data;
    expect((b.virkninger as Data[]).map((v) => v.lag)).toEqual([1, 2, 2, 2]);
    expect(laast(rad)[2]).toBe(
      `3 Fristforlengelse\n\nDel 3 gjelder bare dersom ${INNSIGELSEN_33_4}.\n\n${HINDRET_I_BLANKETTEN}`
    );
    expect(laast(rad)).toContain(
      fristen('Godkjent fristforlengelse hvis varselet etter punkt\u00a033.4 kom i tide 10 dager')
    );
  });

  it('sammendraget nevner svarene, og standpunktene ordnes slik brevet ordner dem', () => {
    const s = sakMedKrav();
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), {
          resultat: 'godkjent',
          grunnlag_varslet_i_tide: false,
        }),
        svar(
          'frist',
          s.krav('frist'),
          { frist_varsel_ok: false, spesifisert_krav_ok: true, vilkar_oppfylt: false, dager: 10 },
          { resultat: 'avslaatt', godkjent_dager: 0 }
        ),
      ],
    });
    // A2: fristen er subsidiær fordi forholdet er prekludert i samme brev, og forutsetningen nevner
    // innsigelsen i svaret på forholdet (LV-U107). KA-U84 gjelder også vurderingen av
    // spesifiseringen. LV-U81: forbeholdet sist.
    const forholdet =
      'innsigelsen om for sent varsel etter punkt\u00a032.2 (del 1) ikke fører frem';
    const [sammendraget, ...delene] = laast(rad);
    expect(sammendraget).toContain(
      '4 Fristforlengelse\tSluttfristen 20 dager\t10 dager hvis varselet etter punkt\u00a032.2 kom i tide, varselet etter punkt\u00a033.4 kom i tide og forholdet har hindret fremdriften'
    );
    expect(delene).toEqual([
      '1 Forholdet\n\nVarselet punkt\u00a032.2 Byggherren gjør gjeldende at varselet i brev 1 av 2. oktober 2026 kom for sent.',
      'Svaret på forholdet gjelder bare dersom innsigelsen om for sent varsel etter punkt\u00a032.2 ikke fører frem.\n\nByggherrens svar Byggherren er enig i at pålegget innebærer en endring.\n\nByggherrens begrunnelse\n\nDel 2, 3 og 4 gjelder bare dersom innsigelsen om for sent varsel etter punkt\u00a032.2 i del 1 ikke fører frem.',
      VARSELET_FOR_SENT,
      `3 Vilkår for fristforlengelse\n\nDel 3 gjelder bare dersom ${forholdet} og ${INNSIGELSEN_33_4}.\n\n${IKKE_HINDRET}`,
      `4 Fristforlengelse\n\nDel 4 gjelder bare dersom ${forholdet}, ${INNSIGELSEN_33_4} og forholdet har hindret fremdriften (del 3).\n\n${DAGER_I_TIDE}`,
      fristen(
        'Godkjent fristforlengelse hvis varselet etter punkt\u00a032.2 kom i tide, varselet etter punkt\u00a033.4 kom i tide og forholdet har hindret fremdriften 10 dager'
      ),
      '5 Forbehold\n\nForbehold for svaret på kravet om fristforlengelse:',
    ]);
  });

  it('MM-U2, KA-U74: et lest fristsvar med dagene for en annen frist enn i kravet gjør saken ikke forstått', () => {
    const s = sakMedKrav();
    const frist = innholdIFristen(s.u().spor.frist.gjeldendeKrav!).frister[0]!.id;
    const rad = s.send('BH', {
      type: 'brev',
      svar: [svar('frist', s.krav('frist'), FRIST_FULLT[0], FRIST_FULLT[1])],
    });
    expect(s.u().forstaatt, 'kontrollsak: svaret gjelder fristen i kravet').toBe(true);
    rad.data.svar = JSON.parse(JSON.stringify(rad.data.svar).replaceAll(frist, randomUUID()));
    const u = s.u();
    expect(u.forstaatt).toBe(false);
    expect(u.begrensninger.map((b) => b.grunn)).toContain(
      'dagene i svaret er ikke de samme fristene som i kravet'
    );
  });

  it('et standpunkt appen regner som uten virkning, står som byggherren sa det', () => {
    const s = sakMedKrav();
    const rad = s.send('BH', {
      type: 'brev',
      svar: [svar('frist', s.krav('frist'), FRIST_FULLT[0], FRIST_FULLT[1])],
    });
    const b = (rad.data.svar as Data[])[0].beslutningsgrunnlag as Data;
    expect(
      b.uten_virkning,
      'forutsetning: appen regner tre standpunkter som uten virkning'
    ).toHaveLength(3);
    expect(laast(rad)).toEqual([
      FORHOLDET_UBESVART,
      `2 Fristforlengelse\n\n${HINDRET_I_BLANKETTEN}`,
      DAGER_I_TIDE,
      fristen('Godkjent fristforlengelse 20 dager'),
      `3 Forbehold\n\n${FORBEHOLD_BH}`,
    ]);
  });

  it('LV-U97: beløpet i et delvis godkjent vederlag står i tabellen med det krevde, uten merverdiavgift, også med én kravpost og ett lag', () => {
    const s = sakMedKrav();
    const rad = s.send('BH', {
      type: 'brev',
      svar: [svar('vederlag', s.krav('vederlag'), VEDERLAG_DELVIS[0], VEDERLAG_DELVIS[1])],
    });
    expect(laast(rad)).toEqual([
      INNLEDNING_VEDERLAG,
      `1. P1 Ny fundamentering (punkt\u00a034.1.1)\n\n${METODE_JA}`,
      // LV-U97 punkt 3: beløpet står ikke i en setning ved kravposten.
      beloepene(2, ['Godkjent'], ['P1 Ny fundamentering', kr('125 000'), kr('100 000')]),
      `3. Forbehold\n\n${FORBEHOLDET}`,
    ]);
  });

  it('avslaget der § 32.2 gjelder, er et avslag av kravet på endringsordre (§ 32.3 b)', () => {
    const s = sakMedKrav();
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), {
          resultat: 'avslaatt',
          grunnlag_varslet_i_tide: true,
        }),
      ],
    });
    // GR-U32 og LV-U41. Varselet i tide står ikke (VS-U108).
    expect(laast(rad)).toEqual([
      '1 Forholdet\n\nByggherren avslår kravet på endringsordre (NS 8407 punkt\u00a032.3 første ledd b).\n\nByggherrens begrunnelse',
    ]);
  });

  it('kontrollsak: avslaget der § 32.2 ikke gjelder, sier at byggherren bestrider å ha risikoen for forholdet (LV-U84 punkt 12)', () => {
    const s = sak();
    s.send('TE', {
      type: 'krav',
      spor: 'forhold',
      innhold: { hovedkategori: 'svikt', underkategori: 'grunnforhold', ...KLAR_OVER },
    });
    const rad = s.send('BH', {
      type: 'brev',
      svar: [svar('forhold', s.krav('forhold'), { resultat: 'avslaatt' })],
    });
    expect(laast(rad)).toEqual([
      '1 Forholdet\n\nByggherren bestrider å ha risikoen for forholdet (NS 8407 punkt\u00a023.1, jf. punkt\u00a034.1.2).\n\nByggherrens begrunnelse',
    ]);
  });

  it('frafallet lover endringsordre for allerede utført arbeid (§ 32.3 c, LV-U4 5.5b)', () => {
    const s = sakMedKrav();
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), {
          resultat: 'paalegg_frafalt',
          grunnlag_varslet_i_tide: true,
        }),
      ],
    });
    expect(laast(rad)[0]).toBe(
      '1 Forholdet\n\nByggherren frafaller pålegget mot å utstede endringsordre for allerede utført arbeid (NS 8407 punkt\u00a032.3 første ledd c).\n\nByggherrens begrunnelse'
    );
  });

  it('en revisjon viser til svaret den erstatter (HF-U1)', () => {
    const s = sakMedKrav();
    const dager = (n: number) =>
      svar(
        'frist',
        s.krav('frist'),
        { ...FRIST_FULLT[0], dager: n },
        { resultat: 'delvis_godkjent', godkjent_dager: n }
      );
    s.send('BH', { type: 'brev', svar: [dager(10)] });
    const rad = s.send('BH', {
      type: 'revisjon',
      erstatter: s.u().spor.frist.gjeldendeSvar!.id,
      svar: dager(15),
    });
    const teksten = laast(rad).join('\n\n');
    // LV-U73: setningene om byggherrens forrige svar står én gang, foran det nye svaret.
    expect(
      teksten.split(
        'Dette er byggherrens nye svar. Byggherrens forrige svar står i brev 4 av 5. oktober 2026.'
      )
    ).toHaveLength(2);
    expect(teksten).toContain(fristen('Godkjent fristforlengelse 15 dager'));
  });

  it('godkjenningen som er en endringsordre, krever endringen og siterer TEs beskrivelse (GR-U14)', () => {
    const s = sakMedKrav();
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), {
          resultat: 'godkjent',
          grunnlag_varslet_i_tide: true,
        }),
      ],
    });
    expect(laast(rad)).toEqual([
      `1 Forholdet\n\nSvaret er en endringsordre etter NS 8407 punkt\u00a032.3 første ledd a, jf. punkt\u00a031.3. Byggherren krever at endringen utføres slik pålegget er beskrevet i totalentreprenørens krav i brev 1 av 2. oktober 2026: «${BESKRIVELSE}».\n\nByggherrens begrunnelse`,
    ]);
  });

  it('brevet viser til kravversjonen svaret gjelder, også etter en ny kravversjon (GR-U14)', () => {
    const s = sakMedKrav();
    s.send('TE', { ...PAABEROPELSE, utdypning: 'Ny beskrivelse.' });
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), {
          resultat: 'godkjent',
          grunnlag_varslet_i_tide: true,
        }),
      ],
    });
    expect(laast(rad).at(-1) ?? '').toMatch(
      /beskrevet i totalentreprenørens krav i brev 4 av 5\. oktober 2026: «Ny beskrivelse\.»\.\n\nByggherrens begrunnelse$/
    );
  });

  it('et krav lagt til med kravskjemaet blir gjeldende krav, og byggherren svarer på det fra løsningen (OV-U80, OV-U98)', () => {
    const s = sak();
    const id = randomUUID();
    s.rad('TE', {
      krav: [
        { id, spor: 'forhold', hovedkategori: 'endring', underkategori: 'irregulaer_endring' },
      ],
      opplysninger: [{ id: randomUUID(), hva: 'sendt', dato: '2026-09-30' }],
      ...SOM_BREV,
    });
    const u = s.u();
    expect(u.forstaatt).toBe(true);
    expect(u.spor.forhold.gjeldendeKrav?.id, 'kravet er gjeldende krav (OV-U80)').toBe(id);
    const godkjent = {
      type: 'brev',
      svar: [svar('forhold', id, { resultat: 'godkjent', grunnlag_varslet_i_tide: true })],
    };
    expect(
      s.avvist('BH', godkjent),
      'samme virkning som et krav fra løsningen (OV-U80)'
    ).toBeNull();
  });

  it('et krav fra appen uten beskrivelse gir ingen godkjenning som endringsordre (GR-U14)', () => {
    const s = sak();
    // Et krav fra en annen skriver uten brevtekst, som en eldre TS-versjon.
    s.rad('TE', {
      krav: [
        {
          id: randomUUID(),
          spor: 'forhold',
          hovedkategori: 'endring',
          underkategori: 'irregulaer_endring',
        },
      ],
    });
    const godkjent = (iTide: boolean) => ({
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), {
          resultat: 'godkjent',
          grunnlag_varslet_i_tide: iTide,
        }),
      ],
    });
    expect(s.avvist('BH', godkjent(true))).toBe('PAALEGGET_IKKE_BESKREVET');
    // Kontrollsak: med påberopt preklusjon er svaret ikke en endringsordre.
    expect(s.avvist('BH', godkjent(false))).toBeNull();
  });
});

describe('svaret på vederlag og frist når forholdet er avslått eller prekludert (A2, B-13 05.10)', () => {
  const vederlag = (s: ReturnType<typeof sak>) =>
    svar('vederlag', s.krav('vederlag'), VEDERLAG_DELVIS[0], VEDERLAG_DELVIS[1]);
  const forhold = (s: ReturnType<typeof sak>, resultat: string, iTide: boolean) =>
    svar('forhold', s.krav('forhold'), { resultat, grunnlag_varslet_i_tide: iTide });
  // LV-U34, LV-U40 og OV-U32: punktet i vederlagssvaret. LV-U78: metoden står i punktet for
  // kravposten. LV-U97 punkt 1–3: beløpet står i tabellen etter postene, med laget i overskriften.
  const delvis = (n: number, laget: string) => [
    `${n}. P1 Ny fundamentering (punkt\u00a034.1.1)\n\n${METODE_JA}`,
    beloepene(n + 1, [`Godkjent ${laget}`], ['P1 Ny fundamentering', kr('125 000'), kr('100 000')]),
  ];
  // LV-U98 punkt 3 og 4: svaret på kravet sier at det ikke er grunnlag for kravet, og at
  // standpunktene er subsidiære (V13 i brevform C, arbeidsvalget 07.12 i #2737).
  const iSammeBrev = (...setninger: string[]) =>
    iDelen('vederlag', `${INNLEDNING_VEDERLAG}\n\n${setninger.join(' ')}`);
  // LV-U79: lagslinjen nevner innsigelsen i det nærmeste laget foran.
  const subsidiaert = (innsigelsen: string) => `Subsidiært, hvis ${innsigelsen} ikke fører frem`;
  const prekludert =
    '1. Varselet etter punkt\u00a032.2\n\nPrinsipalt\n\nByggherren gjør gjeldende at totalentreprenørens varsel etter NS 8407 punkt\u00a032.2 i brev K201-KOE-017-01 av 2. oktober 2026 kom for sent.';

  it.each([
    [
      'avslått i samme brev',
      'avslaatt',
      true,
      [
        // LV-U82: avslaget får ikke «Prinsipalt» når bare vederlaget står subsidiært til det, fordi
        // svaret på kravet sier det selv (V13). Varselet i tide står ikke (VS-U108).
        '1. Forholdet\n\nByggherren avslår kravet på endringsordre (NS 8407 punkt\u00a032.3 første ledd b).',
        iSammeBrev(
          'Byggherren har avslått kravet på endringsordre i punkt\u00a01 ovenfor.',
          LAGENE.ikkeGrunnlag,
          LAGENE.etterForholdet()
        ),
        ...delvis(2, 'subsidiært'),
      ],
    ],
    [
      'prekludert og godkjent subsidiært i samme brev',
      'godkjent',
      false,
      [
        prekludert,
        `2. Forholdet\n\n${subsidiaert(MOT.varselet('32.2'))}\n\nByggherren er enig i at pålegget innebærer en endring.`,
        // LV-U98 punkt 3 gjelder avslaget, så preklusjonen står uten «ikke grunnlag».
        iSammeBrev(
          'Byggherren har i punkt\u00a01 ovenfor gjort gjeldende at totalentreprenørens varsel etter punkt\u00a032.2 kom for sent.',
          LAGENE.etterForholdet()
        ),
        ...delvis(3, 'subsidiært'),
      ],
    ],
    [
      'prekludert og avslått subsidiært i samme brev',
      'avslaatt',
      false,
      [
        prekludert,
        `2. Forholdet\n\n${subsidiaert(MOT.varselet('32.2'))}\n\nByggherren avslår kravet på endringsordre (punkt\u00a032.3 første ledd b).`,
        iSammeBrev(
          'Byggherren har i punkt\u00a01 ovenfor gjort gjeldende at totalentreprenørens varsel etter punkt\u00a032.2 kom for sent.',
          'Byggherren har avslått kravet på endringsordre i punkt\u00a02 ovenfor.',
          LAGENE.ikkeGrunnlag,
          LAGENE.etterForholdet(true)
        ),
        ...delvis(3, 'videre subsidiært'),
      ],
    ],
  ])('forholdet %s', (_n, resultat, iTide, forventet) => {
    const s = sakMedKrav();
    const rad = s.send('BH', { type: 'brev', svar: [forhold(s, resultat, iTide), vederlag(s)] });
    // LV-U80 og LV-U81: hvert svar begynner med en overskrift, og forbeholdet for vederlaget har
    // ledeteksten sin.
    expect(laast(rad)).toEqual([
      iDelen('forhold', INNLEDNING_FORHOLDET),
      ...forventet,
      `${forventet.length}. Forbehold\n\n${FORBEHOLD_FOR.vederlag}`,
    ]);
  });

  // Ordlyden er alternativ A i spørsmål 3 i #1433 (kommentaren 6837001621), som venter på svar.
  it.each([
    [
      'avslått i et tidligere brev',
      'avslaatt',
      true,
      [
        `1. Forholdet\n\nByggherren har avslått kravet på endringsordre i brev K201-KOE-017-04 av 5. oktober 2026. ${LAGENE.ikkeGrunnlag} ${LAGENE.etterForholdet()}`,
        ...delvis(2, 'subsidiært'),
      ],
    ],
    [
      'prekludert og godkjent subsidiært i et tidligere brev',
      'godkjent',
      false,
      [
        `1. Forholdet\n\nByggherren har i brev K201-KOE-017-04 av 5. oktober 2026 gjort gjeldende at totalentreprenørens varsel etter NS 8407 punkt\u00a032.2 kom for sent. ${LAGENE.etterForholdet()}`,
        ...delvis(2, 'subsidiært'),
      ],
    ],
    [
      'prekludert og avslått subsidiært i et tidligere brev',
      'avslaatt',
      false,
      [
        `1. Forholdet\n\nByggherren har i brev K201-KOE-017-04 av 5. oktober 2026 gjort gjeldende at totalentreprenørens varsel etter NS 8407 punkt\u00a032.2 kom for sent. Byggherren har avslått kravet på endringsordre i brev K201-KOE-017-04 av 5. oktober 2026. ${LAGENE.ikkeGrunnlag} ${LAGENE.etterForholdet(true)}`,
        ...delvis(2, 'videre subsidiært'),
      ],
    ],
  ])('forholdet %s', (_n, resultat, iTide, forventet) => {
    const s = sakMedKrav();
    s.send('BH', { type: 'brev', svar: [forhold(s, resultat, iTide)] });
    const rad = s.send('BH', { type: 'brev', svar: [vederlag(s)] });
    expect(laast(rad)).toEqual([INNLEDNING_VEDERLAG, ...forventet, '4. Forbehold']);
  });

  it('VS-U108: etter § 32.2-preklusjonen står standpunktet om at varselet etter § 33.4 kom i tide, ikke i svaret på fristkravet (LV-U5)', () => {
    const s = sakMedKrav();
    s.send('BH', { type: 'brev', svar: [forhold(s, 'godkjent', false)] });
    const rad = s.send('BH', {
      type: 'brev',
      svar: [svar('frist', s.krav('frist'), FRIST_FULLT[0], FRIST_FULLT[1])],
    });
    // OV-U32: forholdet fra det tidligere svaret står i del 1, og dagene i laget etter.
    // LV-U85 punkt 11: hindringen står i samme lag som dagene. LV-U89: spesifiseringen uten lag
    // står etter forholdet og foran hindringen.
    const punktene = laast(rad);
    expect(punktene.join('\n\n')).not.toMatch(/33\.4|ikke gjeldende at varselet/);
    expect(punktene).toEqual([
      '1 Forholdet\n\nTidligere svar I brev 4 av 5. oktober 2026 gjorde byggherren gjeldende at totalentreprenørens varsel etter punkt\u00a032.2 kom for sent. I brev 4 av 5. oktober 2026 svarte byggherren at pålegget innebærer en endring.',
      `2 Kravet om antall dager\n\n${DAGER_I_TIDE}`,
      `3 Fristforlengelse\n\nDel 3 gjelder bare dersom innsigelsen om for sent varsel etter punkt\u00a032.2 (del 1) ikke fører frem.\n\n${HINDRET_I_BLANKETTEN}`,
      fristen('Godkjent fristforlengelse hvis varselet etter punkt\u00a032.2 kom i tide 20 dager'),
      `4 Forbehold\n\n${FORBEHOLD_BH}`,
    ]);
  });

  it('i et samlet svar med vederlaget står spesifiseringen i tide foran hindringen, som har et lag (LV-U89, LV-U85 punkt 2)', () => {
    const s = sakMedKrav();
    s.send('BH', { type: 'brev', svar: [forhold(s, 'godkjent', false)] });
    const rad = s.send('BH', {
      type: 'brev',
      svar: [vederlag(s), svar('frist', s.krav('frist'), FRIST_FULLT[0], FRIST_FULLT[1])],
    });
    const temaene = tekst(rad).flatMap(
      (a) => /(Spesifiseringen|Hindringen)/.exec(a.overskrift ?? '')?.[0] ?? []
    );
    expect(temaene).toEqual(['Spesifiseringen', 'Hindringen']);
  });

  it.each([
    ['avslått', 'avslaatt', true, 'pålegget innebærer en endring (del 1)'],
    [
      'prekludert',
      'godkjent',
      false,
      'innsigelsen om for sent varsel etter punkt\u00a032.2 (del 1) ikke fører frem',
    ],
    [
      'prekludert og avslått',
      'avslaatt',
      false,
      'innsigelsen om for sent varsel etter punkt\u00a032.2 (del 1) ikke fører frem og pålegget innebærer en endring (del 1)',
    ],
    ['godkjent (kontrollsak)', 'godkjent', true, ''],
  ])(
    'LV-U85 punkt 11: med forholdet %s står hindringen i samme del som dagene, med forutsetningen foran (LV-U107)',
    (_n, resultat, iTide, forutsetningen) => {
      const s = sakMedKrav();
      s.send('BH', { type: 'brev', svar: [forhold(s, resultat, iTide)] });
      const rad = s.send('BH', {
        type: 'brev',
        svar: [svar('frist', s.krav('frist'), FRIST_FULLT[0], FRIST_FULLT[1])],
      });
      const punktene = laast(rad);
      expect(punktene).toContain(
        forutsetningen
          ? `3 Fristforlengelse\n\nDel 3 gjelder bare dersom ${forutsetningen}.\n\n${HINDRET_I_BLANKETTEN}`
          : `2 Fristforlengelse\n\n${HINDRET_I_BLANKETTEN}`
      );
      // MM-U9: virkningen regnet på nytt med samme regler er den samme som i brevet.
      expect(
        visning(s.u(), KJERNE.regler).spor.frist.etiketter.filter((e) =>
          e.startsWith('regel_endret')
        )
      ).toEqual([]);
      // OV-U42, LV-U89: spesifiseringen i tide står uten forutsetning foran hindringen som har en,
      // og ellers i temaenes rekkefølge. Varselet etter § 33.4 i tide står ikke (VS-U108).
      const temaene = punktene.flatMap(
        (p) => /(Årsakssammenheng|Kravet om antall dager) punkt|33\.4/.exec(p)?.[0] ?? []
      );
      expect(temaene).toEqual(
        forutsetningen
          ? ['Kravet om antall dager punkt', 'Årsakssammenheng punkt']
          : ['Årsakssammenheng punkt', 'Kravet om antall dager punkt']
      );
    }
  );

  it.each([
    ['avslått', 'avslaatt', true],
    ['prekludert', 'godkjent', false],
    ['godkjent (kontrollsak)', 'godkjent', true],
  ])(
    'med forholdet %s og spesifiseringen for sent gir aksepten dagene byggherren måtte forstå, også når hindringen står i laget (VS-U4, LV-U85 punkt 11)',
    (_n, resultat, iTide) => {
      const s = sakMedKrav();
      s.send('BH', { type: 'brev', svar: [forhold(s, resultat, iTide)] });
      s.send('BH', {
        type: 'brev',
        svar: [
          svar(
            'frist',
            s.krav('frist'),
            { ...FRIST_FULLT[0], spesifisert_krav_ok: false, dager_maatte_forstaa: 5, dager: 15 },
            { resultat: 'delvis_godkjent', godkjent_dager: 5 }
          ),
        ],
      });
      s.send('TE', {
        type: 'aksept',
        spor: 'frist',
        svar: s.u().spor.frist.gjeldendeSvar!.id,
        regelversjon: KJERNE.regler.versjon,
      });
      expect(s.u().spor.frist.enighet?.grunnlag.utfall.frister?.[0]?.dager).toBe(5);
    }
  );

  // Arbeidsvalget i #2145, etter LV-U41 og MM-U50 (LV-U71).
  const vederlaget = (s: ReturnType<typeof sak>) => vederlag(s);
  const svaretPaaFristen = (s: ReturnType<typeof sak>) =>
    svar('frist', s.krav('frist'), FRIST_FULLT[0], FRIST_FULLT[1]);
  it.each([
    ['vederlaget', 'avslått', vederlaget, 'avslaatt', true],
    ['vederlaget', 'prekludert', vederlaget, 'godkjent', false],
    ['fristen', 'avslått', svaretPaaFristen, 'avslaatt', true],
    ['fristen', 'prekludert', svaretPaaFristen, 'godkjent', false],
  ])(
    'svaret på %s har ikke noe felt for begrunnelsen av forholdet fra et tidligere brev (%s), og avviser en begrunnelse for det (#2145, LV-U41, MM-U50)',
    (navn, _grunn, svaret, resultat, iTide) => {
      const meldingen =
        navn === 'fristen'
          ? 'Brevet har ikke punktet utdypningen gjelder («forholdet»).'
          : 'Punktet «Forholdet» i brevet har ingen begrunnelse.';
      const s = sakMedKrav();
      s.send('BH', { type: 'brev', svar: [forhold(s, resultat, iTide)] });
      expect(
        s.avvisning('BH', {
          type: 'brev',
          svar: [{ ...svaret(s), utdypninger: { forholdet: BEGRUNNELSE } }],
        })?.melding
      ).toBe(meldingen);
      const rad = s.send('BH', { type: 'brev', svar: [svaret(s)] });
      expect(
        tekst(rad).map((a) => a.punkt),
        'punktet står i brevet'
      ).toContain('forholdet');
      const punktene = punkteneMedBegrunnelse(tekst(rad)).map((p) => p.punkt);
      expect(punktene, 'kontrollsak: de andre punktene har et felt').not.toEqual([]);
      expect(punktene).not.toContain('forholdet');
    }
  );

  it('kontrollsak: svarer byggherren på forholdet i samme brev, har brevet ikke punktet, og en begrunnelse for det avvises som et punkt brevet ikke har (#2145, LV-U71)', () => {
    const s = sakMedKrav();
    expect(
      s.avvisning('BH', {
        type: 'brev',
        svar: [
          forhold(s, 'avslaatt', true),
          { ...vederlag(s), utdypninger: { forholdet: BEGRUNNELSE } },
        ],
      })?.melding
    ).toBe('Brevet har ikke punktet utdypningen gjelder («forholdet»).');
  });

  it('kontrollsak: forholdet godkjent gir ingen prinsipal grunn fra forholdet', () => {
    const s = sakMedKrav();
    s.send('BH', { type: 'brev', svar: [forhold(s, 'godkjent', true)] });
    const rad = s.send('BH', { type: 'brev', svar: [vederlag(s)] });
    expect(laast(rad)).toEqual([
      INNLEDNING_VEDERLAG,
      `1. P1 Ny fundamentering (punkt\u00a034.1.1)\n\n${METODE_JA}`,
      beloepene(2, ['Godkjent'], ['P1 Ny fundamentering', kr('125 000'), kr('100 000')]),
      '3. Forbehold',
    ]);
  });

  it('teksten fryses som den var, og en senere revisjon av svaret på påberopelsen endrer den ikke (MM-U9)', () => {
    const s = sakMedKrav();
    s.send('BH', { type: 'brev', svar: [forhold(s, 'avslaatt', true)] });
    const rad = s.send('BH', { type: 'brev', svar: [vederlag(s)] });
    const foer = laast(rad);
    s.send('BH', {
      type: 'revisjon',
      erstatter: s.u().spor.forhold.gjeldendeSvar!.id,
      svar: forhold(s, 'godkjent', true),
    });
    const lest = lesJournal(s.journal, KJERNE.leserformat).find((h) => h.id === rad.event_id)!;
    expect(lest.art === 'dokument' && lest.dokument.brevtekst!.map((a) => a.laast)).toEqual(foer);
  });
});

/**
 * GR-U26: svarer byggherren på vederlag eller frist uten å ha svart på gjeldende versjon av
 * forholdet, sier brevet det (arbeidsvalget S2 i #1239): i punktet «Forbehold», som står én gang,
 * sist i brevet (GR-U34, GR-U33, LV-U72, LV-U81). Forholdet avklart ved frafall gir ikke forbeholdet (GR-U23).
 */
describe('forbeholdet når forholdet ikke er besvart (GR-U26)', () => {
  type Sak = ReturnType<typeof sak>;
  /** GR-U34 og GR-U43: forbeholdet i punktet «Forbehold» i svaret på vederlaget. */
  const forbeholdet =
    'Standpunktene ovenfor gjelder under forutsetning av at forholdet gir grunnlag for kravet.';
  const innledning = (brev: string) =>
    `Byggherren svarer på totalentreprenørens krav om justering av vederlaget i ${brev}. Beløpene i brevet er eks. mva.`;
  /**
   * LV-U78: punktet for kravposten med metoden, nummer `n`, og LV-U97 punkt 1–3: tabellen med
   * beløpet i punktet etter.
   */
  const punktene = (n: number, beloep = '100 000') => [
    `${n}. P1 Ny fundamentering (punkt\u00a034.1.1)\n\n${METODE_JA}`,
    beloepene(n + 1, ['Godkjent'], ['P1 Ny fundamentering', kr('125 000'), kr(beloep)]),
  ];
  const vederlag = (s: Sak) =>
    svar('vederlag', s.krav('vederlag'), VEDERLAG_DELVIS[0], VEDERLAG_DELVIS[1]);
  const frist = (s: Sak) => svar('frist', s.krav('frist'), FRIST_FULLT[0], FRIST_FULLT[1]);
  const forhold = (s: Sak, resultat: string) =>
    svar('forhold', s.krav('forhold'), { resultat, grunnlag_varslet_i_tide: true });

  it('det første svaret på vederlaget har forbeholdet, med brevet påberopelsen står i', () => {
    const s = sakMedKrav();
    const rad = s.send('BH', { type: 'brev', svar: [vederlag(s)] });
    expect(laast(rad)).toEqual([
      INNLEDNING_VEDERLAG,
      ...punktene(1),
      `3. Forbehold\n\n${forbeholdet}`,
    ]);
  });

  it('GR-08: en revisjon av vederlagssvaret mens en ny påberopelsesversjon venter, har forbeholdet og ikke avslaget på den forrige', () => {
    const s = sakMedKrav();
    // Brev 5: forholdet avslått og vederlaget delvis godkjent.
    s.send('BH', { type: 'brev', svar: [forhold(s, 'avslaatt'), vederlag(s)] });
    s.send('TE', PAABEROPELSE); // Brev 6: forholdet i versjon 2.
    expect(s.u().spor.forhold.gjeldendeSvar, 'forutsetning: versjon 2 er ikke besvart').toBeNull();
    const rad = s.send('BH', {
      type: 'revisjon',
      erstatter: s.u().spor.vederlag.gjeldendeSvar!.id,
      svar: svar(
        'vederlag',
        s.krav('vederlag'),
        medP1({ ...VEDERLAG_DELVIS[0] }, { godkjent_beloep: 110000 }),
        { ...VEDERLAG_DELVIS[1], godkjent_beloep: 110000 }
      ),
    });
    const tekst = laast(rad);
    expect(tekst).toEqual([
      `${innledning('brev K201-KOE-017-02 av 3. oktober 2026')} Dette er byggherrens nye svar. Byggherrens forrige svar står i brev K201-KOE-017-04 av 5. oktober 2026.`,
      ...punktene(1, '110 000'),
      `3. Forbehold\n\n${forbeholdet}`,
    ]);
    expect(tekst.join('\n')).not.toMatch(/avsl/);
  });

  it('svar på vederlag og frist i samme brev har forbeholdet én gang, i punktet «Forbehold» sist i brevet (LV-U81, arbeidsvalget S2 i #1239)', () => {
    const s = sakMedKrav();
    const rad = s.send('BH', { type: 'brev', svar: [vederlag(s), frist(s)] });
    // LV-U80: hvert svar begynner med en overskrift, og punktene er nummerert gjennom brevet.
    // LV-U81: forbeholdet om forholdet først, så byggherrens forbehold for hvert svar i et eget
    // avsnitt med ledeteksten sin.
    expect(laast(rad)).toEqual([
      iDelen('vederlag', INNLEDNING_VEDERLAG),
      ...punktene(1),
      iDelen('frist', INNLEDNING_FRIST),
      HINDRET(3).replace('(punkt\u00a033.1)', '(NS 8407 punkt\u00a033.1)'),
      `4. Spesifiseringen av kravet (punkt\u00a033.6.1)\n\n${SPESIFISERING_JA}`,
      '5. Dagene for frist Sluttfristen\n\nFor frist Sluttfristen godkjenner byggherren 20 dager.',
      `6. Forbehold\n\n${forbeholdet}\n\n${FORBEHOLD_FOR.vederlag}`,
      FORBEHOLD_FOR.frist,
    ]);
  });

  it('kontrollsak: med forholdet godkjent i samme brev har svaret ikke forbeholdet', () => {
    const s = sakMedKrav();
    const rad = s.send('BH', { type: 'brev', svar: [forhold(s, 'godkjent'), vederlag(s)] });
    // LV-U80 og LV-U81: svaret har overskriften sin, og forbeholdet for vederlaget ledeteksten sin.
    expect(laast(rad).slice(2)).toEqual([
      iDelen('vederlag', INNLEDNING_VEDERLAG),
      ...punktene(2),
      `4. Forbehold\n\n${FORBEHOLD_FOR.vederlag}`,
    ]);
  });

  it('kontrollsak: med forholdet godkjent i et tidligere brev har svaret ikke forbeholdet', () => {
    const s = sakMedKrav();
    s.send('BH', { type: 'brev', svar: [forhold(s, 'godkjent')] });
    const rad = s.send('BH', { type: 'brev', svar: [vederlag(s)] });
    expect(laast(rad)).toEqual([INNLEDNING_VEDERLAG, ...punktene(1), '3. Forbehold']);
  });

  it('forløpet i #1239: svaret på vederlaget mens en ny påberopelsesversjon venter, har forbeholdet og ikke avslaget på den forrige', () => {
    const s = sakMedKrav();
    // Brev 5: forholdet avslått og vederlaget delvis godkjent.
    s.send('BH', { type: 'brev', svar: [forhold(s, 'avslaatt'), vederlag(s)] });
    s.send('TE', PAABEROPELSE); // Brev 6: forholdet i versjon 2.
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(125000) });
    expect(s.u().spor.forhold.gjeldendeSvar, 'forutsetning: versjon 2 er ikke besvart').toBeNull();
    const rad = s.send('BH', { type: 'brev', svar: [vederlag(s)] });
    expect(laast(rad)).toEqual([
      innledning('brev K201-KOE-017-06 av 7. oktober 2026'),
      ...punktene(1),
      `3. Forbehold\n\n${forbeholdet}`,
    ]);
  });

  it('etter et frafall er forholdet avklart mens en ny versjon venter, og svaret har ikke forbeholdet (GR-U23)', () => {
    const s = sakMedKrav();
    s.send('BH', { type: 'brev', svar: [forhold(s, 'paalegg_frafalt')] });
    s.send('TE', PAABEROPELSE);
    const u = s.u();
    expect(u.spor.forhold.gjeldendeSvar, 'forutsetning: versjon 2 er ikke besvart').toBeNull();
    expect(u.frafalt, 'forutsetning: grunnlaget er avklart ved frafallet (GR-U23)').toBe(true);
    const rad = s.send('BH', { type: 'brev', svar: [vederlag(s)] });
    expect(laast(rad)).toEqual([INNLEDNING_VEDERLAG, ...punktene(1), '3. Forbehold']);
  });

  it('en full godkjenning under forbeholdet gir enighet om beløpet, betinget av forholdet (GR-U26, HF-U7, GR-U7)', () => {
    const s = sakMedKrav();
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'vederlag',
          s.krav('vederlag'),
          {
            ...P1({ vurdering: 'godkjent', godkjent_beloep: 125000, aksepterer: true }),
          },
          { resultat: 'godkjent', godkjent_beloep: 125000 }
        ),
      ],
    });
    expect(laast(rad).at(-1)).toBe(`3. Forbehold\n\n${forbeholdet}`);
    const b = (rad.data.svar as Data[])[0].beslutningsgrunnlag as Data;
    expect(b.sammenfall, 'forbeholdet er ikke et vilkår etter HF-U7').toBe(true);
    expect(enighetensVirkning(s.u(), 'vederlag'), 'grunnlaget er ikke avklart (GR-U7)').toBe(
      'betinget'
    );
  });
});

/**
 * LV-U31 og LV-U32: godkjenner byggherren oppgjør som fast sum, betegner brevet ikke tilbudet
 * som akseptert, heller ikke når hele beløpet er godkjent. Etiketten for laget står i testene
 * av § 34.1.2 over (OV-U33).
 */
describe('oppgjør som fast sum (LV-U31, LV-U32)', () => {
  const godkjentFor = (beloep: number) => {
    const s = sakMedKrav();
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), {
          resultat: 'godkjent',
          grunnlag_varslet_i_tide: true,
        }),
        svar(
          'vederlag',
          s.krav('vederlag'),
          {
            ...P1({
              vurdering: beloep === 125000 ? 'godkjent' : 'delvis',
              godkjent_beloep: beloep,
              aksepterer: true,
            }),
          },
          { resultat: beloep === 125000 ? 'godkjent' : 'delvis_godkjent', godkjent_beloep: beloep }
        ),
      ],
    });
    return {
      tekst: laast(rad).slice(2, 6),
      b: (rad.data.svar as Data[])[1].beslutningsgrunnlag as Data,
    };
  };

  it('LV-U31 med lavere beløp: brevet sier at byggherren godkjenner oppgjør som fast sum, og beløpet står i tabellen (LV-U97)', () => {
    const { tekst, b } = godkjentFor(100000);
    expect(tekst).toEqual([
      iDelen('vederlag', INNLEDNING_VEDERLAG),
      `2. P1 Ny fundamentering (punkt\u00a034.1.1)\n\n${METODE_JA}`,
      beloepene(3, ['Godkjent'], ['P1 Ny fundamentering', kr('125 000'), kr('100 000')]),
      `4. Forbehold\n\n${FORBEHOLD_FOR.vederlag}`,
    ]);
    expect(tekst.join('\n')).not.toMatch(/akseptert|aksepterer/);
    expect(b.sammenfall).toBe(false);
  });

  it('LV-U32 med hele beløpet: samme setning, og standpunktene faller sammen (GR-U7)', () => {
    const { tekst, b } = godkjentFor(125000);
    expect(tekst).toEqual([
      iDelen('vederlag', INNLEDNING_VEDERLAG),
      `2. P1 Ny fundamentering (punkt\u00a034.1.1)\n\n${METODE_JA}`,
      beloepene(3, ['Godkjent'], ['P1 Ny fundamentering', kr('125 000'), kr('125 000')]),
      `4. Forbehold\n\n${FORBEHOLD_FOR.vederlag}`,
    ]);
    expect(b.sammenfall).toBe(true);
  });
});

describe('aksepten (LV-U4 punkt 6)', () => {
  it('aksepten viser til svaret og brevet det står i', () => {
    const s = sakMedKrav();
    s.send('BH', {
      type: 'brev',
      svar: [svar('vederlag', s.krav('vederlag'), VEDERLAG_DELVIS[0], VEDERLAG_DELVIS[1])],
    });
    const rad = s.send('TE', {
      type: 'aksept',
      spor: 'vederlag',
      svar: s.u().spor.vederlag.gjeldendeSvar!.id,
      regelversjon: KJERNE.regler.versjon,
    });
    expect(laast(rad)).toEqual([
      'Totalentreprenøren godtar byggherrens svar på kravet om justering av vederlaget i brev K201-KOE-017-04 av 5. oktober 2026.',
    ]);
  });

  it('aksepten av svaret på forholdet viser til påberopelsen av forholdet, ikke «grunnlaget» (LV-U41, #2029)', () => {
    const s = sakMedKrav();
    s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), {
          resultat: 'avslaatt',
          grunnlag_varslet_i_tide: true,
        }),
      ],
    });
    const rad = s.send('TE', {
      type: 'aksept',
      spor: 'forhold',
      svar: s.u().spor.forhold.gjeldendeSvar!.id,
      regelversjon: KJERNE.regler.versjon,
    });
    expect(laast(rad)).toEqual([
      'Totalentreprenøren godtar byggherrens svar på påberopelsen av irregulær endring i brev K201-KOE-017-04 av 5. oktober 2026.',
    ]);
  });

  it('når svaret er subsidiært fordi forholdet er avslått, sier aksepten at TE ikke er enig i det (GR-U7)', () => {
    const s = sakMedKrav();
    s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), {
          resultat: 'avslaatt',
          grunnlag_varslet_i_tide: true,
        }),
        svar(
          'frist',
          s.krav('frist'),
          { ...FRIST_FULLT[0], dager: 10 },
          { resultat: 'delvis_godkjent', godkjent_dager: 10 }
        ),
      ],
    });
    const rad = s.send('TE', {
      type: 'aksept',
      spor: 'frist',
      svar: s.u().spor.frist.gjeldendeSvar!.id,
      regelversjon: KJERNE.regler.versjon,
    });
    expect(laast(rad)).toEqual([
      'Totalentreprenøren godtar byggherrens svar på kravet om fristforlengelse i brev K201-KOE-017-04 av 5. oktober 2026. Totalentreprenøren er enig i antallet dager, men ikke i byggherrens standpunkt til forholdet.',
    ]);
  });
  it('godkjenner byggherren forholdet etter et subsidiært svar, leser aksepten saken når den sendes (GR-U1, arbeidsvalget om LV-U4 punkt 6)', () => {
    const s = sakMedKrav();
    s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), {
          resultat: 'avslaatt',
          grunnlag_varslet_i_tide: true,
        }),
        svar('vederlag', s.krav('vederlag'), VEDERLAG_DELVIS[0], VEDERLAG_DELVIS[1]),
      ],
    });
    const vederlagssvar = s.u().spor.vederlag.gjeldendeSvar!.id;
    s.send('BH', {
      type: 'revisjon',
      erstatter: s.u().spor.forhold.gjeldendeSvar!.id,
      svar: svar('forhold', s.krav('forhold'), {
        resultat: 'godkjent',
        grunnlag_varslet_i_tide: true,
      }),
    });
    const rad = s.send('TE', {
      type: 'aksept',
      spor: 'vederlag',
      svar: vederlagssvar,
      regelversjon: KJERNE.regler.versjon,
    });
    expect(laast(rad)).toEqual([
      'Totalentreprenøren godtar byggherrens svar på kravet om justering av vederlaget i brev K201-KOE-017-04 av 5. oktober 2026.',
    ]);
  });
});

describe('protest og senere begrunnelse sendes som innlegg (MM-U48, KA-U46)', () => {
  const medSvaret = () => {
    const s = sakMedKrav();
    const svaret = s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), {
          resultat: 'godkjent',
          grunnlag_varslet_i_tide: false,
        }),
      ],
    });
    const svarId = (svaret.data.svar as Data[])[0].id as string;
    return {
      s,
      brevet: svaret.event_id,
      svarId,
      rettidighet: ((svaret.data.svar as Data[])[0].standpunkter as Data[])[0].id as string,
    };
  };

  /** Svarene som et brev lagt til, sendt `sendt`, uten tekst fra løsningen (OV-U80). */
  const lagtTilSomBrev = (svarene: Data[], sendt: string) => ({
    type: 'brev',
    svar: svarene.map((x) => utenFelt(utenFelt(x, 'utdypning'), 'utdypninger')),
    sendt,
    ...SOM_BREV,
    dokumentasjon: [randomUUID()],
  });

  it('OV-U32, OV-U103: et vederlagssvar lagt til leser svaret på forholdet i samme brev, også når det står utenfor rekken', () => {
    const lest = (senere: boolean) => {
      const s = sakMedKrav();
      if (senere)
        s.send('BH', {
          type: 'brev',
          svar: [
            svar('forhold', s.krav('forhold'), {
              resultat: 'avslaatt',
              grunnlag_varslet_i_tide: true,
            }),
          ],
        });
      const rad = s.send('BH', lagTilSomBrev(s, '2026-10-04'));
      const [forhold, vederlag] = (rad.data.svar as Data[]).map((x) => x.id as string);
      const u = s.u();
      return { u, forhold, vederlag };
    };
    const lagTilSomBrev = (s: ReturnType<typeof sak>, sendt: string) =>
      lagtTilSomBrev(
        [
          svar('forhold', s.krav('forhold'), {
            resultat: 'avslaatt',
            grunnlag_varslet_i_tide: true,
          }),
          svar('vederlag', s.krav('vederlag'), VEDERLAG_DELVIS[0], VEDERLAG_DELVIS[1]),
        ],
        sendt
      );
    const utenfor = lest(true);
    expect(utenfor.u.spor.forhold.svarUtenforRekken.map((x) => x.id)).toEqual([utenfor.forhold]);
    expect(utenfor.u.svar[utenfor.vederlag].forholdssvaret).toBe(utenfor.forhold);
    const kontroll = lest(false);
    expect(
      kontroll.u.svar[kontroll.vederlag].forholdssvaret,
      'kontrollsak: uten det senere svaret'
    ).toBe(kontroll.forhold);
  });

  it('OV-U104, OV-U102: et krav utenfor rekken sendt samme dag som det egne varselet etter § 33.4, står i sendtSammeDag med det', () => {
    const merket = (kravet: string) => {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      const varsel = randomUUID();
      s.rad('TE', {
        utsagn: [{ id: varsel, art: 'varsel', hjemmel: '33.4' }],
        opplysninger: [{ id: randomUUID(), hva: 'sendt', dato: '2026-09-20' }],
        ...SOM_BREV,
      });
      // Samme frist som i kravet fra løsningen (KA-U79), så bare datoen skiller dem.
      const { frister } = (s.send('TE', utenFelt(FRISTKRAV, 'varsel')).data.krav as Data[])[0];
      const krav = randomUUID();
      s.rad('TE', {
        krav: [{ id: krav, spor: 'frist', frister }],
        opplysninger: [{ id: randomUUID(), hva: 'sendt', dato: kravet }],
        ...SOM_BREV,
      });
      const u = s.u();
      expect(u.forstaatt).toBe(true);
      expect(u.spor.frist.kravUtenforRekken.map((k) => k.id)).toEqual([krav]);
      return { u, krav, varsel };
    };
    const samme = merket('2026-09-20');
    expect(samme.u.sendtSammeDag).toContainEqual({ element: samme.krav, med: samme.varsel });
    const foer = merket('2026-09-19');
    expect(foer.u.sendtSammeDag, 'kontrollsak: sendt dagen før varselet').toEqual([]);
  });

  it('protest, bestridelse og senere begrunnelse er ukjente kommandoer for begge parter, og ingen hendelse skrives: de sendes som innlegg (MM-U48, KA-U46)', () => {
    const { s, brevet, svarId, rettidighet } = medSvaret();
    const foer = s.journal.length;
    for (const part of ['TE', 'BH'] as const)
      for (const k of [
        { type: 'protest', gjelder: rettidighet },
        { type: 'bestridelse', gjelder: brevet, hva: 'sendt' },
        { type: 'begrunnelse', gjelder: svarId, utdypning: BEGRUNNELSE },
      ])
        expect(s.avvisning(part, k), `${part}: ${k.type}`).toEqual({
          regel: 'UGYLDIG_FORM',
          melding: `Ukjent kommando: ${k.type}`,
        });
    expect(s.journal).toHaveLength(foer);
    expect(
      s.avvist('TE', {
        type: 'innlegg',
        gjelder: brevet,
        tittel: 'Protest',
        utdypning: BEGRUNNELSE,
      }),
      'kontrollsak'
    ).toBeNull();
  });

  it('den egne innsigelsen etter punkt 5 og påberopt passivitet er ukjente kommandoer for begge parter, og ingen hendelse skrives (VS-U89, VS-U94)', () => {
    const { s, svarId } = medSvaret();
    const foer = s.journal.length;
    for (const part of ['TE', 'BH'] as const)
      for (const k of [
        { type: 'innsigelse', gjelder: part === 'TE' ? svarId : s.krav('forhold') },
        { type: 'passivitet', gjelder: s.krav('forhold') },
      ])
        expect(s.avvisning(part, k), `${part}: ${k.type}`).toEqual({
          regel: 'UGYLDIG_FORM',
          melding: `Ukjent kommando: ${k.type}`,
        });
    expect(s.journal).toHaveLength(foer);
  });

  it('«ingen krav» avvises fra totalentreprenøren med IKKE_I_FOERSTE_VERSJON og fra byggherren med FEIL_PART, tilbys ingen av partene, og ingen hendelse skrives (OV-U7, OV-U99 punkt 2)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const foer = s.journal.length;
    for (const spor of ['vederlag', 'frist'] as const) {
      expect(s.avvisning('TE', { type: 'ingen_krav', spor })).toEqual({
        regel: 'IKKE_I_FOERSTE_VERSJON',
        melding:
          '«Ingen krav» er ikke med i første versjon. Brevet kan registreres som dokumentasjon.',
      });
      expect(s.avvist('BH', { type: 'ingen_krav', spor })).toBe('FEIL_PART');
    }
    expect(s.journal).toHaveLength(foer);
    for (const part of ['TE', 'BH'] as const) {
      const tilbudt = handlinger(s.u(), part);
      expect(tilbudt, `kontrollsak: ${part} tilbys noe`).not.toEqual([]);
      expect(tilbudt.filter((h) => h.startsWith('ingen_krav:'))).toEqual([]);
    }
  });

  it('protest og senere begrunnelse tilbys ingen av partene, også med et svar med en påberopelse (MM-U48, KA-U46)', () => {
    const { s, brevet, svarId } = medSvaret();
    const u = s.u();
    expect(u.elementer[brevet]?.art, 'forutsetning: brevet med svaret').toBe('dokument');
    expect(u.elementer[svarId]?.art, 'forutsetning: svaret').toBe('svar');
    for (const part of ['TE', 'BH'] as const) {
      const tilbudt = handlinger(u, part);
      expect(tilbudt, `kontrollsak: ${part} tilbys noe`).not.toEqual([]);
      expect(tilbudt.filter((h) => /^(protest|innsigelse|passivitet|begrunne):/.test(h))).toEqual(
        []
      );
    }
  });

  it('en lagret protest, bestridelse eller senere begrunnelse gjør saken ikke forstått: utsagnene er tatt ut av formatet (MM-U48, KA-U46, MM-U2)', () => {
    const { s, brevet, rettidighet, svarId } = medSvaret();
    const lest = (art: string, gjelder: string, ekstra: Data = {}) =>
      utledJournal(
        [
          ...s.journal,
          {
            ...s.journal.at(-1)!,
            event_id: randomUUID(),
            versjon: s.journal.at(-1)!.versjon + 1,
            data: { utsagn: [{ id: randomUUID(), art, gjelder, ...ekstra }] },
          },
        ],
        KJERNE
      ).forstaatt;
    expect(lest('innlegg', brevet), 'kontrollsak').toBe(true);
    expect(lest('protest', rettidighet)).toBe(false);
    expect(lest('begrunnelse', svarId)).toBe(false);
    expect(lest('bestridelse', brevet, { hva: 'sendt' })).toBe(false);
  });

  it('en lagret egen innsigelse etter punkt 5 eller påberopt passivitet gjør saken ikke forstått, også med grunnen at noe ikke er et svar etter punkt 33.6.2 (VS-U89, MM-U2, VS-U94)', () => {
    const { s, svarId, brevet } = medSvaret();
    const lest = (part: Part, data: Data) =>
      utledJournal(
        [
          ...s.journal,
          {
            ...s.journal.at(-1)!,
            event_id: randomUUID(),
            versjon: s.journal.at(-1)!.versjon + 1,
            aktor_rolle: part,
            data: { utsagn: [{ id: randomUUID(), ...data }] },
          },
        ],
        KJERNE
      ).forstaatt;
    expect(lest('TE', { art: 'innlegg', gjelder: brevet }), 'kontrollsak').toBe(true);
    expect(lest('TE', { art: 'innsigelse', gjelder: svarId })).toBe(false);
    expect(lest('BH', { art: 'innsigelse', gjelder: s.krav('forhold') })).toBe(false);
    expect(lest('BH', { art: 'innsigelse', gjelder: s.krav('forhold'), grunn: 'ikke_svar' })).toBe(
      false
    );
    expect(lest('TE', { art: 'passivitet', gjelder: s.krav('forhold') })).toBe(false);
  });
});

describe('merking og avklaring (KA-U45)', () => {
  /** Et registrert svar fra byggherren på forholdet, sendt 3.10 (brev 3). */
  const medRegistrertSvar = (opplysninger: Data[] = []) => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const rad = s.rad('BH', {
      svar: [
        {
          id: randomUUID(),
          spor: 'forhold',
          gjelder: s.krav('forhold'),
          standpunkter: [
            {
              id: randomUUID(),
              art: 'rettidighet',
              gjelder: s.krav('forhold'),
              hjemmel: '32.2',
              i_tide: true,
            },
            { id: randomUUID(), art: 'forhold', resultat: 'godkjent' },
          ],
        },
      ],
      opplysninger: [{ id: randomUUID(), hva: 'sendt', dato: '2026-10-03' }, ...opplysninger],
      ...SOM_BREV,
    });
    const opplysning = (hva: string) =>
      (rad.data.opplysninger as Data[]).find((o) => o.hva === hva)!.id as string;
    return { s, rad, opplysning };
  };

  it('merkingen av et registrert brev og avklaringen er ukjente kommandoer, og ingen hendelse skrives (KA-U45)', () => {
    const { s, rad } = medRegistrertSvar();
    const foer = s.journal.length;
    for (const k of [
      { type: 'merking', gjelder: rad.event_id, spor: ['forhold', 'frist'] },
      { type: 'avklaring', gjelder: rad.event_id },
    ])
      expect(s.avvisning('BH', k)).toEqual({
        regel: 'UGYLDIG_FORM',
        melding: `Ukjent kommando: ${k.type}`,
      });
    expect(s.journal).toHaveLength(foer);
  });
});

/**
 * MM-U34 punkt 12: «kravene er avgjort» er en opplysning i visningen, og ingen regel sperrer
 * etter den. Sperren gjelder fra endringsordren er sendt (punkt 19), og saker der TE har
 * godtatt avslaget på forholdet eller trukket det, følger GR-U27.
 */
describe('når kravene er avgjort, er det en opplysning og ingen sperre (MM-U34 punkt 12, KA-U11, OV-U3)', () => {
  const godkjentForhold = { resultat: 'godkjent', grunnlag_varslet_i_tide: true };
  const heltVederlag = [
    P1({ vurdering: 'godkjent', godkjent_beloep: 125000, aksepterer: true }),
    { resultat: 'godkjent', godkjent_beloep: 125000 },
  ] as const;

  /** Forholdet godkjent og vederlaget godkjent fullt (enighet ved sammenfall); fristen ikke sendt. */
  const utenFrist = () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(125000) });
    s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), godkjentForhold),
        svar('vederlag', s.krav('vederlag'), heltVederlag[0], heltVederlag[1]),
      ],
    });
    return s;
  };

  const vederlagskrav = {
    type: 'krav',
    spor: 'vederlag',
    innhold: tilbud(90000),
  };
  const revisjonAvVederlaget = (s: ReturnType<typeof sak>) => ({
    type: 'revisjon',
    erstatter: s.u().spor.vederlag.gjeldendeSvar!.id,
    svar: svar('vederlag', s.krav('vederlag'), heltVederlag[0], heltVederlag[1]),
  });
  /** Fristkravet uten varselet sendt utenfor appen, så TE kan oppgi varseldatoen senere (OV-U5). */
  const fristkravUtenVarsel = {
    type: 'krav',
    spor: 'frist',
    innhold: { frister: [{ navn: 'Sluttfristen', dager: 20 }] },
    utdypning: 'Pelingen tar fire uker lenger.',
  };
  const varseldato = () => ({
    type: 'varsel',
    ...SOM_BREV,
    varsler: [{ hjemmel: '33.4' }],
    sendt: '2026-09-28',
    dokumentasjon: [randomUUID()],
  });

  it('et spor uten krav hindrer ikke: med ett sendt krav avgjort er kravene avgjort, og visningen sier det med OV-U10 (OV-U3)', () => {
    const u = utenFrist().u();
    expect(kraveneErAvgjort(u)).toBe(true);
    expect(visning(u, GJELDENDE_REGLER).status).toEqual({
      kode: 'alle_krav_avgjort',
      tekst: AVGJORT,
    });
    expect(
      kanInngaaIEo(u),
      'et spor TE fortsatt kan sende, hindrer ikke endringsordren (MM-U34 punkt\u00a020)'
    ).toBe(true);
  });

  it('uten et sendt vederlags- eller fristkrav er kravene ikke avgjort, også når forholdet er godkjent (OV-U3)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', {
      type: 'brev',
      svar: [svar('forhold', s.krav('forhold'), godkjentForhold)],
    });
    const u = s.u();
    expect(u.forholdAvklart, 'forutsetning: grunnlaget er avklart').toBe(true);
    expect(kraveneErAvgjort(u)).toBe(false);
    // MM-U22: saken har ingen samlet status før kravene er avgjort.
    expect(visning(u, GJELDENDE_REGLER).status).toBeNull();
  });

  it('når kravene er avgjort, godtas trekk av vederlagskravet, ny kravversjon, byggherrens revisjon og det særskilte varselet fra appen, og datoen for det kan registreres (MM-U34 punkt 9, 11 og 12, OV-U5, OV-U8 (opphevet av OV-U89))', () => {
    const s = utenFrist();
    expect(kraveneErAvgjort(s.u()), 'forutsetning: kravene er avgjort').toBe(true);
    expect(s.avvist('TE', { type: 'trekk', spor: 'vederlag' })).toBeNull();
    expect(s.avvist('TE', vederlagskrav)).toBeNull();
    expect(s.avvist('BH', revisjonAvVederlaget(s))).toBeNull();
    expect(s.avvist('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.3' }] })).toBeNull();
    // Kontrollsak: godkjenningen av forholdet er en endringsordre, så trekket av forholdet
    // avvises av sperren i KA-U13, ikke fordi kravene er avgjort (EO-U12).
    expect(s.avvist('TE', { type: 'trekk', spor: 'forhold' })).toBe('FORHOLD_ER_ENDRINGSORDRE');
    expect(
      s.avvist('TE', {
        type: 'varsel',
        ...SOM_BREV,
        varsler: [{ hjemmel: '34.1.3' }],
        sendt: '2026-09-28',
        dokumentasjon: [randomUUID()],
      })
    ).toBeNull();
  });

  it('når kravene er avgjort, kan TE sende en ny kravversjon og byggherren revidere svaret, og saken er forstått (MM-U34 punkt 9, 11 og 12)', () => {
    const medKravversjon = utenFrist();
    medKravversjon.send('TE', vederlagskrav);
    const etterKrav = medKravversjon.u();
    expect(etterKrav.forstaatt, JSON.stringify(etterKrav.begrensninger)).toBe(true);
    expect(venterPaaSvar(etterKrav, 'vederlag'), 'den nye kravversjonen venter på svar').toBe(true);
    const medRevisjon = utenFrist();
    medRevisjon.send('BH', revisjonAvVederlaget(medRevisjon));
    const etterRevisjon = medRevisjon.u();
    expect(etterRevisjon.forstaatt, JSON.stringify(etterRevisjon.begrensninger)).toBe(true);
    expect(etterRevisjon.spor.vederlag.svar).toHaveLength(2);
  });

  it('i et spor uten krav godtas varselet, varseldatoen og det første kravet når kravene er avgjort (OV-U3, OV-U5)', () => {
    const s = utenFrist();
    expect(s.avvist('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] })).toBeNull();
    expect(s.avvist('TE', varseldato())).toBeNull();
    expect(s.avvist('TE', FRISTKRAV)).toBeNull();
  });

  it('TEs opplysning om varseldato godtas i et spor som var avgjort (OV-U3, OV-U5)', () => {
    const s = utenFrist();
    s.send('TE', fristkravUtenVarsel);
    s.send('BH', {
      type: 'brev',
      svar: [svar('frist', s.krav('frist'), FRIST_FULLT[0], FRIST_FULLT[1])],
    });
    const u = s.u();
    expect(kraveneErAvgjort(u), 'forutsetning: kravene er avgjort').toBe(true);
    expect(s.avvist('TE', varseldato())).toBeNull();
    s.send('TE', varseldato());
    const etter = s.u();
    expect(etter.spor.frist.varsler['33.4'], 'varselet har virkning (OV-U5)').toBeDefined();
    expect(etter.utenVirkning).toEqual([]);
    expect(kraveneErAvgjort(etter), 'varselet endrer ikke at kravene er avgjort').toBe(true);
  });

  it('det første kravet i sporet gjør at kravene ikke lenger er avgjort, og det som var avgjort, kan fortsatt endres (MM-U34 punkt 12, OV-U3)', () => {
    const s = utenFrist();
    s.send('TE', FRISTKRAV);
    const u = s.u();
    expect(kraveneErAvgjort(u)).toBe(false);
    expect(visning(u, GJELDENDE_REGLER).status).toBeNull();
    expect(s.avvist('TE', { type: 'trekk', spor: 'vederlag' })).toBeNull();
    expect(s.avvist('TE', vederlagskrav)).toBeNull();
    expect(s.avvist('BH', revisjonAvVederlaget(s))).toBeNull();
    expect(s.avvist('TE', { type: 'trekk', spor: 'frist' })).toBeNull();

    s.send('BH', {
      type: 'brev',
      svar: [svar('frist', s.krav('frist'), FRIST_FULLT[0], FRIST_FULLT[1])],
    });
    const etter = s.u();
    expect(kraveneErAvgjort(etter), 'det nye kravet er avgjort ved sammenfall').toBe(true);
    expect(kanInngaaIEo(etter)).toBe(true);
  });

  it('en rad som trekker et krav som var avgjort, gjør saken fortsatt forstått, og kravet er trukket (MM-U43 punkt 7, MM-U34 punkt 12)', () => {
    const s = utenFrist();
    s.send('TE', FRISTKRAV);
    const vederlagskravId = s.krav('vederlag');
    s.rad('TE', utsagn(randomUUID(), 'trekk', vederlagskravId));
    const u = s.u();
    expect(u.forstaatt, JSON.stringify(u.begrensninger)).toBe(true);
    expect(u.spor.vederlag.trukket).toBe(true);
  });

  it('en rad som trekker det nye første kravet, strider ikke (OV-U3)', () => {
    const s = utenFrist();
    s.send('TE', FRISTKRAV);
    s.rad('TE', utsagn(randomUUID(), 'trekk', s.krav('frist')));
    const u = s.u();
    expect(u.forstaatt).toBe(true);
    expect(u.spor.frist.trukket).toBe(true);
  });

  it('med et brev lagt til som dokumentasjon sier visningen også at saken har dokumentasjon som ikke er sendt herfra (OV-U10, OV-U86)', () => {
    const s = utenFrist();
    s.send('TE', {
      type: 'registrert_brev',
      sendt: '2026-09-30',
      ...SOM_BREV,
      beskrivelse: 'Referat fra byggemøte',
      dokumentasjon: [randomUUID()],
    });
    const u = s.u();
    expect(u.forstaatt, 'forutsetning: saken er forstått').toBe(true);
    expect(visning(u, GJELDENDE_REGLER).status).toEqual({
      kode: 'alle_krav_avgjort',
      tekst: `${AVGJORT}. Saken har dokumentasjon som er registrert, men ikke sendt herfra.`,
    });
  });

  const utsagn = (id: string, art: string, gjelder: string) => ({
    utsagn: [{ id, art, gjelder }],
  });

  /** Kravene avgjort: forholdet og vederlaget godkjent, fristkravet trukket (KA-U11). */
  const avgjort = () => {
    const s = utenFrist();
    s.send('TE', FRISTKRAV);
    s.send('TE', { type: 'trekk', spor: 'frist' });
    const foer = s.u();
    expect(kraveneErAvgjort(foer), 'forutsetning: kravene er avgjort').toBe(true);
    return { s, foer };
  };
  it('et innlegg etter at kravene er avgjort, endrer ikke sporene (MM-U47 punkt 4–5, KA-U11)', () => {
    const { s, foer } = avgjort();
    const brevet = foer.spor.vederlag.gjeldendeSvar!.dokument;
    s.send('BH', {
      type: 'innlegg',
      gjelder: brevet,
      tittel: 'Begrunnelse',
      utdypning: BEGRUNNELSE,
    });
    const u = s.u();
    expect(u.forstaatt).toBe(true);
    expect(u.utenVirkning).toEqual([]);
    expect(u.spor).toEqual(foer.spor);
  });

  /** Saken lukket etter GR-U27: TE har godtatt avslaget på forholdet. */
  const lukket = () => {
    const s = sakMedKrav();
    s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), {
          resultat: 'avslaatt',
          grunnlag_varslet_i_tide: true,
        }),
      ],
    });
    s.send('TE', {
      type: 'aksept',
      spor: 'forhold',
      svar: s.u().spor.forhold.gjeldendeSvar!.id,
      regelversjon: KJERNE.regler.versjon,
    });
    const foer = s.u();
    expect(foer.forholdAvvist, 'forutsetning: saken er lukket etter GR-U27').toBe(true);
    return { s, foer };
  };

  it('et innlegg etter at saken er lukket etter GR-U27, endrer ikke sporene (MM-U47 punkt 10, GR-U27)', () => {
    const { s, foer } = lukket();
    const brevet = foer.spor.forhold.gjeldendeSvar!.dokument;
    s.send('BH', {
      type: 'innlegg',
      gjelder: brevet,
      tittel: 'Begrunnelse',
      utdypning: BEGRUNNELSE,
    });
    const u = s.u();
    expect(u.forstaatt, JSON.stringify(u.begrensninger)).toBe(true);
    expect(u.utenVirkning).toEqual([]);
    expect(u.spor).toEqual(foer.spor);
  });
});
