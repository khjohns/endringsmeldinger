/**
 * PRØVE (#3425). Fasiten: hva saken er, lest av hva partene har sagt og når. Fila importerer
 * ingenting, og fasiten får aldri vite i hvilken rekkefølge brevene ble lagt til.
 *
 * Kildene: utkast 9 av varselvedtaket (U9 punkt 1–8), OV-U123 punkt 16, OV-U143, OV-U144, OV-U146,
 * KA-U88 punkt 1, 6 og 7, og GR-U1. Der utkast 9 og vedtakene som gjelder, gir ulikt svar, eller
 * ingen av dem gir svar, står grunnen i `aapent`, og forløpet telles for seg.
 */
export type Kravspor = 'vederlag' | 'frist';
export interface Brev {
  navn: string;
  dag: number;
  part: 'TE' | 'BH';
  art: 'påberopelse' | 'krav' | 'svar' | 'aksept' | 'trekk';
  spor: 'forhold' | Kravspor;
  /** Brevet det svarer på, godtar eller trekker, slik avsenderen selv sier det. */
  gjelder: string | null;
  /** Kroner i vederlaget og dager i fristen. */
  tall?: number;
  resultat?: 'avslått' | 'godkjent';
  /** Det byggherren sier om varselet etter punkt 33.4. */
  varselet?: 'for sent' | 'i tide' | 'taust';
  /** Sendt utenfor løsningen og lagt til etterpå. */
  utenfor: boolean;
}
export interface Sporfasit {
  krav: string | null;
  krevd: number | null;
  svart: number | null;
  enige: number | null;
}
export interface Fasit {
  aapent: string[];
  forhold: { krav: string; svar: 'avslått' | 'godkjent' | null; avslagetGodtatt: boolean };
  vederlag: Sporfasit;
  frist: Sporfasit;
  bortfalt: string[];
  /** Om svaret på kravet ble gitt mens byggherren avslo forholdet. `null` når påberopelsen da var ubesvart. */
  subsidiaert: Record<string, boolean | null>;
}

/** Påberopelsen og varselet etter punkt 33.4 er sendt fra løsningen 2. oktober. */
export const START: Brev = {
  navn: 'start', dag: 2, part: 'TE', art: 'påberopelse', spor: 'forhold', gjelder: null, utenfor: false,
};

export function fasiten(brevene: readonly Brev[]): Fasit {
  const alle = [START, ...brevene].sort((a, b) => a.dag - b.dag);
  const med = (navn: string | null) => alle.find((b) => b.navn === navn)!;
  const aapent = new Set<string>();

  // U9 punkt 4: sier samme part to ting om det samme samme dag, er det ikke avklart.
  for (const a of alle)
    for (const b of alle)
      if (a !== b && a.dag === b.dag && a.part === b.part && a.art === b.art && a.spor === b.spor)
        aapent.add('to ulike utsagn samme dag');

  const paaberopelsen = (dag: number) =>
    alle.filter((b) => b.art === 'påberopelse' && b.dag <= dag).at(-1)!;
  const svaret = (paa: Brev | undefined, dag = Infinity) =>
    paa && alle.filter((b) => b.art === 'svar' && b.gjelder === paa.navn && b.dag <= dag).at(-1);

  // OV-U144 punkt 2: aksepten av avslaget på forholdet og trekket av kravet. U9 punkt 4: å godta er
  // å godta det den andre hadde sagt da.
  const avslutninger = alle.filter(
    (b) =>
      b.art === 'trekk' ||
      (b.art === 'aksept' &&
        b.spor === 'forhold' &&
        med(b.gjelder).resultat === 'avslått' &&
        svaret(paaberopelsen(b.dag), b.dag) === med(b.gjelder))
  );
  const bortfalt = new Set<string>();
  for (const a of avslutninger) {
    const kravene = alle.filter(
      (b) => b.art === 'krav' && b.dag <= a.dag && (a.art === 'aksept' || b.spor === a.spor)
    );
    // OV-U144 punkt 4: det som er sendt en senere dag, står.
    for (const k of kravene) bortfalt.add(k.navn);
    // OV-U144 punkt 3: påberopelsen før aksepten faller bort når forholdet påberopes på nytt.
    if (a.art === 'aksept' && alle.some((b) => b.art === 'påberopelse' && b.dag > a.dag))
      for (const p of alle) if (p.art === 'påberopelse' && p.dag <= a.dag) bortfalt.add(p.navn);
    // OV-U146 punkt 1 lar resultatet avhenge av når aksepten legges til. U9 sier ikke hva som gjelder.
    if (a.art === 'aksept' && kravene.length)
      for (const s of alle) {
        if (s.art !== 'svar' || s.dag < a.dag) continue;
        if (kravene.some((k) => k.navn === s.gjelder) || med(s.gjelder) === paaberopelsen(a.dag))
          aapent.add('byggherren svarte etter at avslaget var godtatt (OV-U146 punkt 1)');
      }
  }

  // U9 punkt 4: det siste byggherren har sagt om varselet. Tier et brev, endrer det ikke det.
  const omVarselet = alle.filter((b) => b.varselet && b.varselet !== 'taust').at(-1)?.varselet;
  const sporet = (spor: Kravspor): Sporfasit => {
    // U9 punkt 3: den siste versjonen, og ingen når den er falt bort.
    const krav = alle.filter((b) => b.art === 'krav' && b.spor === spor).at(-1);
    if (!krav || bortfalt.has(krav.navn)) return { krav: null, krevd: null, svart: null, enige: null };
    // U9 punkt 3: en ny versjon må besvares på nytt. U9 punkt 4: det siste svaret gjelder.
    const svar = svaret(krav);
    const godtatt = !!svar && alle.some((b) => b.art === 'aksept' && b.gjelder === svar.navn);
    // U9 punkt 5, KA-U88 punkt 1 og 6: godtatt, eller det samme som er krevd. Forholdet er et eget spørsmål.
    let enige = svar && (godtatt || svar.tall === krav.tall) ? svar.tall! : null;
    if (spor === 'frist' && omVarselet === 'for sent') {
      // U9 punkt 5: innsigelsen er åpen, så kravet er ikke avklart. Etter KA-U88 punkt 7 omfatter
      // aksepten innsigelsen, så dagens vedtak gir enighet om 0 dager.
      if (godtatt) aapent.add('beløpet er godtatt mens innsigelsen er åpen (utkast 9 endrer dagens regel)');
      const foerste = alle.find((b) => b.varselet === 'for sent')!;
      if (alle.some((b) => b.spor === 'forhold' && b.art === 'aksept' && b.dag >= foerste.dag && b.dag <= krav.dag))
        aapent.add('om innsigelsen følger varselet etter at kravet falt bort (utkast 9 endrer dagens regel)');
      enige = null;
    }
    return { krav: krav.navn, krevd: krav.tall!, svart: svar?.tall ?? null, enige };
  };

  const p = paaberopelsen(Infinity);
  const s = svaret(p);
  const sisteAksept = alle.filter((b) => b.art === 'aksept' && b.spor === 'forhold').at(-1);
  return {
    vederlag: sporet('vederlag'),
    frist: sporet('frist'),
    forhold: {
      krav: p.navn,
      svar: s?.resultat ?? null,
      avslagetGodtatt: s?.resultat === 'avslått' && sisteAksept?.gjelder === s.navn,
    },
    bortfalt: [...bortfalt].sort(),
    // GR-U1: svaret er subsidiært når byggherren avslår forholdet.
    subsidiaert: Object.fromEntries(
      alle
        .filter((b) => b.art === 'svar' && b.spor !== 'forhold')
        .map((b) => {
          const g = svaret(paaberopelsen(b.dag), b.dag);
          return [b.navn, g ? g.resultat === 'avslått' : null];
        })
    ),
    aapent: [...aapent],
  };
}
