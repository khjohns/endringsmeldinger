/**
 * Strukturen i byggherrens svar (#2337): ett punkt per post (LV-U78), lagene i teksten i svaret på
 * kravet om vederlagsjustering (LV-U98 punkt 4, OV-U117), én del per
 * krav med tittelen som nevner alle kravene (LV-U80), høyst ett punkt «Forbehold», sist i brevet
 * (LV-U81), og «Prinsipalt» på avslaget av forholdet (LV-U82). Saken i minnet er `sak()` i
 * `brevsak.ts`, og tilfellene er brevene i sammenstillingen i #2337.
 */

import { describe, expect, it } from 'vitest';
import { lesJournal } from '../format/leser.ts';
import { tekstenIDelen, FORBEHOLDET as PUNKTET_FORBEHOLD } from '../frosset/tekst.ts';
import type { Avsnitt, Journalrad } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import {
  type Data,
  DELEN,
  FORBEHOLD_FOR,
  FORBEHOLDET,
  FRISTKRAV,
  FRIST_FULLT,
  fastSum,
  LAGENE,
  justert,
  MOT,
  PAABEROPELSE,
  sak,
  svar,
  tekst,
  vederlagskrav,
  vederlagssvar as svaretPaaVederlaget,
} from './brevsak.ts';

type Saken = ReturnType<typeof sak>;

const FORBEHOLD_V = 'Byggherrens forbehold for hele svaret på vederlagskravet.';
const FORBEHOLD_F = 'Byggherrens forbehold for hele svaret på fristkravet.';
const vederlagssvar = (s: Saken, kravposter: Record<string, Data>, resten: Data = {}) =>
  svaretPaaVederlaget(s, kravposter, resten, FORBEHOLD_V);

const lest = (t: string) => t.replaceAll(' ', ' ');
const overskriftene = (rad: Journalrad) =>
  tekst(rad).flatMap((a) => (a.overskrift ? [lest(a.overskrift)] : []));
/** Lagslinjene i punktet med overskriften som begynner med `punkt`. */
const lagslinjeneI = (rad: Journalrad, punkt: string) => {
  const oppbygning = tekst(rad).find((a) => a.overskrift?.startsWith(punkt))?.oppbygning;
  return oppbygning?.art === 'avsnitt'
    ? (oppbygning.deler ?? [])
        .filter((d) => d.art === 'lagslinje')
        .map((d) => lest(tekstenIDelen(d)))
    : [];
};
const avsnittet = (rad: Journalrad, punkt: string) =>
  lest(tekst(rad).find((a) => a.overskrift?.startsWith(punkt))!.laast);

/** Tilfellet i #2337 (brev 01): forholdet avslått i samme brev, P1 og P2 med ulike vilkår. */
function toKravposterEtterAvslag() {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', vederlagskrav([justert('Spunt'), justert('Masseutskifting')]));
  return s.send('BH', {
    type: 'brev',
    svar: [
      svar('forhold', s.krav('forhold'), { resultat: 'avslaatt', grunnlag_varslet_i_tide: true }),
      vederlagssvar(s, {
        P1: { aksepterer: true, varslet_i_tide: false, godtar_justering: true },
        P2: {
          aksepterer: false,
          oensket_oppgjoersform: 'regningsarbeid',
          varslet_i_tide: true,
          godtar_justering: false,
        },
      }),
    ],
  });
}

describe('strukturen i byggherrens svar (#2337, LV-U78–LV-U82)', () => {
  it('LV-U78, LV-U80: ett punkt per kravpost med beskrivelsen i overskriften, én del per krav og tittelen med begge kravene', () => {
    const rad = toKravposterEtterAvslag();
    expect(rad.data.brevtittel).toBe(
      'Svar på forholdet og krav om vederlagsjustering i sak KOE-17'
    );
    expect(overskriftene(rad)).toEqual([
      DELEN.forhold,
      '1. Forholdet',
      DELEN.vederlag,
      '2. Vederlagsjustering for P1 Spunt (punkt 34.1.1)',
      '3. Vederlagsjustering for P2 Masseutskifting (punkt 34.1.1)',
      // LV-U97 punkt 1: tabellen over beløpene står etter postene, foran forbeholdet.
      '4. Beløpene',
      '5. Forbehold',
    ]);
  });

  it('LV-U98 punkt 4, OV-U117: lagene står i teksten, og setningen etter innsigelsen for én kravpost nevner bare den posten', () => {
    const rad = toKravposterEtterAvslag();
    // V13 i brevform C: ingen lagslinjer i svaret på kravet om vederlagsjustering.
    expect(lagslinjeneI(rad, '2.')).toEqual([]);
    expect(lagslinjeneI(rad, '3.')).toEqual([]);
    expect(avsnittet(rad, '2.')).toContain(`. ${lest(LAGENE.derfor({ videre: true, til: 'P1' }))}`);
    expect(avsnittet(rad, '3.')).toContain(`. ${lest(LAGENE.derfor({ videre: true, til: 'P2' }))}`);
    expect(avsnittet(rad, '2.')).not.toContain('P2');
    // VS-U108: standpunktet om at varselet for P2 kom i tide, står ikke i brevet.
    expect(avsnittet(rad, '3.')).not.toContain('Byggherren gjør ikke gjeldende');
    expect(tekst(rad).some((a) => /ovenfor/.test(a.laast.split('\n\n')[0]!))).toBe(false);
  });

  it('LV-U82: avslaget av forholdet i samme brev får «Prinsipalt» når svaret på fristen står subsidiært til det, men ikke når bare svaret på vederlaget gjør det', () => {
    // V13 i brevform C: svaret på kravet om vederlagsjustering sier selv at standpunktene er
    // subsidiære, så avslaget trenger ingen etikett for det.
    expect(lagslinjeneI(toKravposterEtterAvslag(), '1.')).toEqual([]);
    const f = sak();
    f.send('TE', PAABEROPELSE);
    f.send('TE', FRISTKRAV);
    const medFristen = f.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', f.krav('forhold'), { resultat: 'avslaatt', grunnlag_varslet_i_tide: true }),
        svar('frist', f.krav('frist'), FRIST_FULLT[0], FRIST_FULLT[1]),
      ],
    });
    expect(lagslinjeneI(medFristen, '1.')).toEqual(['Prinsipalt']);
    // Kontrollsak: avslaget alene, uten noe standpunkt subsidiært til det, har ingen etikett.
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const alene = s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), { resultat: 'avslaatt', grunnlag_varslet_i_tide: true }),
      ],
    });
    expect(lagslinjeneI(alene, '1.')).toEqual([]);
  });

  it('LV-U78: varselet etter punkt 34.1.3 står i punktet for den særskilte justeringen, og beløpet etter begrensningen står i tabellen (LV-U97 punkt 2 og 3)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send(
      'TE',
      vederlagskrav([fastSum('Ny fundamentering', 125000)], {
        saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep: 40000 } },
      })
    );
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        vederlagssvar(
          s,
          { P1: { aksepterer: true, vurdering: 'delvis', godkjent_beloep: 100000 } },
          {
            produktivitet_varslet_i_tide: false,
            produktivitet_aksepterer: true,
            produktivitet_vurdering: 'delvis',
            produktivitet_godkjent_beloep: 20000,
            produktivitet_begrenset_beloep: 10000,
          }
        ),
      ],
    });
    // LV-U98 punkt 4: setningen om laget står etter følgen, i samme avsnitt (V13 i brevform C).
    // LV-U97 punkt 3: beløpet etter begrensningen står ikke i en setning.
    const punktet = avsnittet(rad, '2. Særskilt vederlagsjustering').split('\n\n');
    expect(punktet[1]).toMatch(
      /kom for sent \(NS 8407 punkt 34\.1\.3 tredje ledd\), .* Byggherrens standpunkter til den særskilte vederlagsjusteringen nedenfor er derfor subsidiære\.$/
    );
    expect(punktet[1]).not.toContain('10 000');
    expect(punktet[2]).toMatch(/^Byggherren godkjenner oppgjør som fast sum/);
    // LV-U97 punkt 2: beløpet etter begrensningen og beløpet for posten står i hvert sitt lag.
    expect(avsnittet(rad, '3. Beløpene')).toContain(
      'Særskilt vederlagsjustering\t40 000 kr\t10 000 kr\t20 000 kr'
    );
  });

  /** Svar på vederlaget og fristen i samme brev mens forholdet er ubesvart. */
  function toSvarUtenSvarPaaForholdet() {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', vederlagskrav([fastSum('Ny fundamentering', 125000)]));
    s.send('TE', FRISTKRAV);
    return s.send('BH', {
      type: 'brev',
      svar: [
        vederlagssvar(s, {
          P1: { aksepterer: true, vurdering: 'delvis', godkjent_beloep: 100000 },
        }),
        svar(
          'frist',
          s.krav('frist'),
          { frist_varsel_ok: false, spesifisert_krav_ok: true, vilkar_oppfylt: true, dager: 10 },
          { resultat: 'avslaatt', godkjent_dager: 0 },
          FORBEHOLD_F
        ),
      ],
    });
  }

  it('LV-U81: brevet har ett punkt «Forbehold», sist, med forbeholdet om forholdet én gang og så byggherrens forbehold for hvert svar med navnet på kravet', () => {
    const rad = toSvarUtenSvarPaaForholdet();
    const avsnitt = tekst(rad);
    const forbehold = avsnitt.filter((a) => a.punkt === PUNKTET_FORBEHOLD);
    expect(forbehold).toHaveLength(2);
    expect(avsnitt.slice(-2)).toEqual(forbehold);
    expect(forbehold.map((a) => lest(a.laast))).toEqual([
      `${overskriftene(rad).at(-1)}\n\n${lest(FORBEHOLDET)}\n\n${FORBEHOLD_FOR.vederlag}`,
      FORBEHOLD_FOR.frist,
    ]);
    expect(forbehold.map((a) => a.utdypning)).toEqual([FORBEHOLD_V, FORBEHOLD_F]);
    expect(overskriftene(rad).filter((o) => o.endsWith('Forbehold'))).toHaveLength(1);
  });

  it('LV-U81: leseren godtar forbeholdet for et svar sist i brevet, men ikke et annet punkt i svaret etter det (LV-U70, MM-U2)', () => {
    const rad = toSvarUtenSvarPaaForholdet();
    const lesMed = (brevtekst: Avsnitt[]) =>
      lesJournal([{ ...rad, data: { ...rad.data, brevtekst } }], KJERNE.leserformat)[0]!;
    const avsnitt = tekst(rad);
    expect(lesMed(avsnitt).art).toBe('dokument');
    const vederlag = avsnitt.at(-2)!.gjelder;
    const etter = [...avsnitt]
      .reverse()
      .find((a) => a.gjelder === vederlag && a.punkt !== PUNKTET_FORBEHOLD)!;
    // Punktet flyttes rett etter forbeholdet for samme svar, sist i brevet.
    const uten = avsnitt.filter((a) => a !== etter);
    const etterForbeholdet =
      uten.findIndex((a) => a.gjelder === vederlag && a.punkt === PUNKTET_FORBEHOLD) + 1;
    expect(etterForbeholdet, 'forutsetning').toBeGreaterThan(0);
    expect(
      lesMed([...uten.slice(0, etterForbeholdet), etter, ...uten.slice(etterForbeholdet)])
    ).toMatchObject({
      art: 'ukjent',
      grunn: expect.stringContaining('et avsnitt i brevteksten gjelder ikke ett element i brevet'),
    });
  });

  it('«12 A» i #2337: avslaget av forholdet fra et tidligere brev står som punktet «Forholdet» én gang, i den første delen, og den neste delen nevner det i lagslinjen', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), { resultat: 'avslaatt', grunnlag_varslet_i_tide: true }),
      ],
    });
    s.send('TE', vederlagskrav([fastSum('Ny fundamentering', 125000)]));
    s.send('TE', FRISTKRAV);
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        vederlagssvar(s, {
          P1: { aksepterer: true, vurdering: 'delvis', godkjent_beloep: 100000 },
        }),
        svar(
          'frist',
          s.krav('frist'),
          { frist_varsel_ok: true, spesifisert_krav_ok: true, vilkar_oppfylt: true, dager: 10 },
          { resultat: 'delvis_godkjent', godkjent_dager: 10 },
          FORBEHOLD_F
        ),
      ],
    });
    expect(overskriftene(rad).filter((o) => o.endsWith('Forholdet'))).toEqual(['1. Forholdet']);
    expect(overskriftene(rad).indexOf('1. Forholdet')).toBe(
      overskriftene(rad).indexOf(DELEN.vederlag) + 1
    );
    const dagene = lagslinjeneI(rad, overskriftene(rad).find((o) => o.includes('Dagene'))!);
    expect(dagene).toEqual([`Subsidiært, hvis ${MOT.forholdet} ikke fører frem`]);
  });
});
