/**
 * Strukturen i byggherrens svar (#2337): hver post for seg (LV-U78), forutsetningene for
 * standpunktene i svaret på kravet om vederlagsjustering (LV-U107, OV-U117), én del per krav med tittelen som nevner alle kravene (LV-U80), høyst ett punkt «Forbehold», sist i brevet
 * (LV-U81), og «Prinsipalt» på avslaget av forholdet (LV-U82). Saken i minnet er `sak()` i
 * `brevsak.ts`, og tilfellene er brevene i sammenstillingen i #2337.
 */

import { describe, expect, it } from 'vitest';
import { lesJournal } from '../format/leser.ts';
import { FORBEHOLDET as PUNKTET_FORBEHOLD } from '../format/brevet.ts';
import type { Avsnitt, Journalrad } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import {
  type Data,
  fastSum,
  justert,
  PAABEROPELSE,
  sak,
  sakMedKrav,
  svar,
  tekst,
  vederlagskrav,
  vederlagssvar as svaretPaaVederlaget,
} from './brevsak.ts';
import { GJELDENDE_REGLER } from '../regler/regelsett.ts';
import { svarpunkteneIVederlaget } from '../spor/vederlag/tekst.ts';
import { lagretSamletSvar } from './lagretordinaert.ts';

type Saken = ReturnType<typeof sak>;

const FORBEHOLD_V = 'Byggherrens forbehold for hele svaret på vederlagskravet.';
const vederlagssvar = (s: Saken, kravposter: Record<string, Data>, resten: Data = {}) =>
  svaretPaaVederlaget(s, kravposter, resten, FORBEHOLD_V);

const lest = (t: string) => t.replaceAll(' ', ' ');
const overskriftene = (rad: Journalrad) =>
  tekst(rad).flatMap((a) => (a.overskrift ? [lest(a.overskrift)] : []));
/** Rutene i brevet i blankettform, fra ruten for `post` til neste kravpost. */
const rutenFor = (rad: Journalrad, post: 'P1' | 'P2') =>
  avsnittet(rad, '2 Vederlagsjustering')
    .split(/\n\n(?=P\d\t)/)
    .find((r) => r.startsWith(`${post}\t`))!;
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
  it('LV-U78, LV-U80: én del per krav, én rute per kravpost med beskrivelsen, og tittelen med begge kravene', () => {
    const rad = toKravposterEtterAvslag();
    expect(rad.data.brevtittel).toBe('Svar på krav om vederlagsjustering i sak KOE-17');
    expect(overskriftene(rad)).toEqual([
      'Sammendrag',
      '1 Forholdet',
      '2 Vederlagsjustering',
      '3 Forbehold',
    ]);
    expect(rutenFor(rad, 'P1').split('\n\n')[0]).toBe(
      'P1\tSpunt\tJusterte enhetspriser\tEtter enhetspriser'
    );
    expect(rutenFor(rad, 'P2').split('\n\n')[0]).toBe(
      'P2\tMasseutskifting\tJusterte enhetspriser\tEtter enhetspriser'
    );
  });

  it('LV-U107, OV-U117: setningen etter innsigelsen for én kravpost nevner bare den posten og innsigelsen mot den', () => {
    const rad = toKravposterEtterAvslag();
    expect(avsnittet(rad, '1 Forholdet')).toContain(
      'Del 2 gjelder bare dersom avslaget i del 1 ikke fører frem.'
    );
    const [p1, p2] = [rutenFor(rad, 'P1'), rutenFor(rad, 'P2')];
    expect(p1).toContain(
      '\n\nSvaret nedenfor for P1 gjelder bare dersom varselet etter punkt 34.3.3 kom i tide.\n\nJustering av enhetsprisene'
    );
    expect(p2).toContain(
      '\n\nSvaret nedenfor for P2 gjelder bare dersom oppgjør etter enhetspriser legges til grunn.\n\nJustering av enhetsprisene'
    );
    expect(p1).not.toContain('P2');
    // VS-U108: standpunktet om at varselet for P2 kom i tide, står ikke i brevet.
    expect(p2).not.toMatch(/varsel/i);
  });

  it('LV-U78: varselet etter punkt 34.1.3 står i ruten for den særskilte justeringen, med beløpet etter begrensningen, og tabellen har begge beløpene (LV-U97 punkt 2, LV-U108)', () => {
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
    const vederlaget = avsnittet(rad, '2 Vederlagsjustering');
    const navnet = 'Nedsatt produktivitet eller forstyrrelser på annet arbeid';
    const ruten = vederlaget
      .slice(vederlaget.indexOf(`\n\n${navnet} Særskilt vederlagsjustering`) + 2)
      .split('\n\n');
    expect(ruten[1]).toMatch(
      /^Særskilt varsel punkt 34\.1\.3 tredje ledd .* kom for sent .* Byggherren godkjenner etter dette: 10 000 kr$/
    );
    expect(ruten.slice(2)).toEqual([
      'Svaret nedenfor for den særskilte vederlagsjusteringen gjelder bare dersom varselet etter punkt 34.1.3 kom i tide.',
      expect.stringMatching(/^Oppgjør Byggherren godkjenner oppgjør som fast sum/),
      'Godkjent beløp hvis varselet etter punkt 34.1.3 kom i tide 20 000 kr',
    ]);
    // LV-U108: tabellen har begge tallene, og sier hvilken innsigelse det andre forutsetter.
    expect(vederlaget).toContain(`\t${navnet}\t40 000 kr\t10 000 kr*\n`);
    expect(vederlaget).toContain(
      '\n\n* 20 000 kr hvis varselet etter punkt 34.1.3 kom i tide. Se den særskilte vederlagsjusteringen nedenfor.\n\n'
    );
  });

  it('LV-U78, KA-U57 (c): punktet for kravposten i skjemaet heter kravposten med betegnelsen og beskrivelsen', () => {
    const krav = sakMedKrav().u().spor.vederlag.gjeldendeKrav!;
    expect(
      svarpunkteneIVederlaget(krav, null, GJELDENDE_REGLER).find((p) => p.punkt === 'P1')
    ).toEqual({ punkt: 'P1', overskrift: 'P1 Ny fundamentering (punkt 34.1.1)' });
  });

  it('LV-U81: leseren godtar forbeholdet for et svar sist i brevet, men ikke et annet punkt i svaret etter det (LV-U70, MM-U2)', () => {
    const rad = lagretSamletSvar(sakMedKrav());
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
});
