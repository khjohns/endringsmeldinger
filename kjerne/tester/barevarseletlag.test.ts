/**
 * Spørsmålene i svaret bare på varslene i vederlagskravet, lest av kjernen for skjemaet
 * (`lagForSvaretBarePaaVarslene`, #2840), mot det sendingen godtar og avviser (VS-U96 punkt 38,
 * VS-U57).
 */

import { describe, expect, it } from 'vitest';
import { lagForSvaretBarePaaVarslene } from '../kommandoer/lag.ts';
import type { Svarutkast } from '../kommandoer/kommando.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { sakenPaaDagen } from '../utledning/rettingen.ts';
import { PAABEROPELSE, sak, svar, type Data } from './brevsak.ts';

const REGNINGSARBEID = {
  beskrivelse: 'Pumping',
  oppgjoersform: 'regningsarbeid',
  varsel: { art: 'kravet' },
};
const JUSTERT = {
  beskrivelse: 'Graving',
  oppgjoersform: 'enhetspriser',
  justert: true,
  varsel: { art: 'kravet' },
};

/** Vederlagskravet uten varsel før: kravet er varselet for P1 etter § 34.4 og P2 etter § 34.3.3. */
function medVederlagskravet() {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', {
    type: 'krav',
    spor: 'vederlag',
    innhold: { kravposter: [REGNINGSARBEID, JUSTERT] },
    utdypning: 'Totalentreprenørens begrunnelse for kravet.',
  });
  const k = s.u().spor.vederlag.gjeldendeKrav!;
  const [p1, p2] = kravposterI(k).map((p) => p.id);
  return { s, krav: k.id, p1: p1!, p2: p2! };
}

const utkastet = (krav: string, kravposter: Data[]) => ({
  ...svar('vederlag', krav, { kravposter }, {}, null),
  bare_varselet: true as const,
});

const laget = (s: ReturnType<typeof sak>, krav: string, kravposter: Data[]) =>
  lagForSvaretBarePaaVarslene(
    utkastet(krav, kravposter) as unknown as Svarutkast,
    sakenPaaDagen(s.u(), null)
  )!;

describe('spørsmålene i svaret bare på varslene i vederlagskravet, lest av kjernen (#2840)', () => {
  it('for posten etter punkt 34.3.3 er varselet valgfritt og justeringen påkrevd, og svaret med bare justeringen godtas (VS-U57)', () => {
    const { s, krav, p2 } = medVederlagskravet();
    const bareJusteringen = [{ gjelder: p2, godtar_justering: true }];
    const lag = laget(s, krav, bareJusteringen);
    expect(lag.ubesvart).toEqual([]);
    expect(lag.valgfri).toContainEqual({ spoersmaal: 'varslet_i_tide', gjelder: p2 });
    expect(lag.valgfri).not.toContainEqual({ spoersmaal: 'godtar_justering', gjelder: p2 });
    expect(s.avvisning('BH', { type: 'brev', svar: [utkastet(krav, bareJusteringen)] })).toBeNull();
  });

  it('kontrollsak: svaret på posten etter punkt 34.3.3 med bare varselet mangler justeringen og avvises (VS-U57)', () => {
    const { s, krav, p2 } = medVederlagskravet();
    const bareVarselet = [{ gjelder: p2, varslet_i_tide: false }];
    expect(laget(s, krav, bareVarselet).ubesvart).toEqual([
      { spoersmaal: 'godtar_justering', gjelder: p2 },
    ]);
    expect(s.avvisning('BH', { type: 'brev', svar: [utkastet(krav, bareVarselet)] })?.regel).toBe(
      'UGYLDIG_VURDERING'
    );
  });

  it('fastholder dagens skille: en rettidighet som verken er true eller false, er ugyldig og ikke ubesvart, i laget og i avvisningen (#2821, KE-16 i #2867)', () => {
    const { s, krav, p1 } = medVederlagskravet();
    const ugyldig = [{ gjelder: p1, varslet_i_tide: 'ja' }];
    const lag = laget(s, krav, ugyldig);
    expect(lag.ugyldig).toEqual([{ spoersmaal: 'varslet_i_tide', gjelder: p1 }]);
    expect(lag.ubesvart).toEqual([]);
    expect(s.avvisning('BH', { type: 'brev', svar: [utkastet(krav, ugyldig)] })?.regel).toBe(
      'UGYLDIG_VURDERING'
    );
  });

  it('det som mangler i to poster, står for begge, i laget og i avvisningen', () => {
    const { s, krav, p1, p2 } = medVederlagskravet();
    const begge = [{ gjelder: p1 }, { gjelder: p2, varslet_i_tide: false }];
    expect(laget(s, krav, begge).ubesvart).toEqual([
      { spoersmaal: 'varslet_i_tide', gjelder: p1 },
      { spoersmaal: 'godtar_justering', gjelder: p2 },
    ]);
    const avvisning = s.avvisning('BH', { type: 'brev', svar: [utkastet(krav, begge)] });
    expect(avvisning?.melding).toContain('P1.varslet_i_tide: mangler');
    expect(avvisning?.melding).toContain('P2.godtar_justering: mangler');
  });

  it('spørsmålene til en post svaret ikke har, er valgfri, og uten noen post mangler svaret en post (VS-U96 punkt 38)', () => {
    const { s, krav, p1, p2 } = medVederlagskravet();
    const lag = laget(s, krav, []);
    expect(lag.utenStandpunkt).toBe(true);
    expect(lag.ubesvart).toEqual([]);
    expect(lag.valgfri).toEqual(lag.stilt);
    expect(lag.stilt).toEqual([
      { spoersmaal: 'varslet_i_tide', gjelder: p1 },
      { spoersmaal: 'varslet_i_tide', gjelder: p2 },
      { spoersmaal: 'godtar_justering', gjelder: p2 },
    ]);
  });

  it('for hver kombinasjon av svarene på postene godtar sendingen svaret bare når laget ikke har noe ubesvart eller ugyldig', () => {
    const { s, krav, p1, p2 } = medVederlagskravet();
    const verdier = [undefined, true, false] as const;
    const postene = (gjelder: string, medJustering: boolean): (Data | null)[] => [
      null,
      ...verdier.flatMap((iTide) =>
        (medJustering ? verdier : [undefined]).map((godtar) => {
          const p: Data = { gjelder };
          if (iTide !== undefined) p.varslet_i_tide = iTide;
          if (godtar !== undefined) p.godtar_justering = godtar;
          return p;
        })
      ),
    ];
    let proevd = 0;
    for (const a of postene(p1, false))
      for (const b of postene(p2, true)) {
        const kravposter = [a, b].filter((x): x is Data => x !== null);
        const lag = laget(s, krav, kravposter);
        const feil = lag.utenStandpunkt || lag.ubesvart.length > 0 || lag.ugyldig.length > 0;
        const avvisning = s.avvisning('BH', { type: 'brev', svar: [utkastet(krav, kravposter)] });
        expect(avvisning === null ? null : avvisning.regel, JSON.stringify(kravposter)).toBe(
          feil ? 'UGYLDIG_VURDERING' : null
        );
        proevd++;
      }
    expect(proevd).toBe(4 * 10);
  });
});
