/** Uavhengige forventninger ut fra svarene i prøveforløpet. Importerer ingenting fra kjernen. */

/** Bestemmelsene der varselet gjelder én kravpost. */
export type Kravposthjemmel = '34.3.3' | '34.4';
/** Bestemmelsene der varselet gjelder hele kravet, eller én særskilt post. */
export type Felleshjemmel = '32.2' | '33.4' | '33.6.1' | '33.6.2' | '34.1.2' | '34.1.3';
export type Hjemmel = Kravposthjemmel | Felleshjemmel;
export type Spor = 'forhold' | 'frist' | 'vederlag';

export interface Posten {
  id: string;
  /** `null` for en kravpost som ikke trenger varsel. */
  hjemmel: Kravposthjemmel | null;
  /** Det versjonen selv sier om varselet: et eget varsel, at kravet er varselet, eller ingenting. */
  valg: { varsel: string } | 'kravet' | undefined;
}

/** Varselet kravversjonen har etter en bestemmelse med ett varsel for hele kravet. */
export interface Fellesvarsel {
  hjemmel: Felleshjemmel;
  varsel: string;
  /** Den særskilte posten etter punkt 34.1.3, eller forespørselen etter punkt 33.6.2. */
  gjelder?: string;
}

export interface Uttalelse {
  hjemmel: Hjemmel;
  /** Med `post` gjelder uttalelsen varselet kravposten viste til i den besvarte versjonen. */
  post?: string;
  varsel: string | null;
  /** Som i `Fellesvarsel`. */
  gjelder?: string;
  /** Valget i svaret, også når det ikke meddeles. */
  iTide: boolean;
}

export type Hendelse =
  /** Et varsel for seg. Uten en egen hendelse regnes varselet som gitt før alt annet. */
  | { art: 'varsel'; dag: string; id: string }
  | {
      art: 'krav';
      spor: Spor;
      dag: string;
      id: string;
      poster: readonly Posten[];
      felles?: readonly Fellesvarsel[];
    }
  /** Kravet i sporet er trukket, eller falt bort etter en aksept av avslaget på forholdet. */
  | { art: 'trekk'; spor: Spor; dag: string }
  | { art: 'trekk av påberopelsen'; dag: string }
  | {
      art: 'svar';
      dag: string;
      brev: string;
      /** Kravversjonen svaret gjelder, eller `null` når det bare gjelder et varsel. */
      krav: string | null;
      uttalelser: readonly Uttalelse[];
    };

/**
 * VS-U178, VS-U179 og VS-U184. Bare brev sendt på forhånd kan utløse uttrykkelig svar, og for en
 * kravpost bare når den trenger varselet eller byggherren har hatt innsigelsen mot den.
 */
export function meddelt(hendelser: readonly Hendelse[]) {
  const tidligere = new Set<Hjemmel>();
  const motPostene = new Set<string>();
  return hendelser.flatMap((h) => {
    if (h.art !== 'svar') return [];
    const krav = hendelser.find((x) => x.art === 'krav' && x.id === h.krav);
    const poster = krav?.art === 'krav' ? krav.poster : [];
    const maaSvare = (u: Uttalelse) =>
      tidligere.has(u.hjemmel) &&
      (!u.post ||
        poster.some((q) => q.id === u.post && q.hjemmel === u.hjemmel) ||
        motPostene.has(`${u.hjemmel} ${u.post}`));
    const sagt = h.uttalelser
      .filter((u) => !u.iTide || (h.krav === null && u.hjemmel === '34.3.3') || maaSvare(u))
      .map((u) => ({
        brev: h.brev,
        dag: h.dag,
        hjemmel: u.hjemmel,
        iTide: u.iTide,
        post: u.post ?? (u.hjemmel === '34.1.3' ? u.gjelder : undefined),
      }));
    for (const u of h.uttalelser)
      if (!u.iTide) {
        tidligere.add(u.hjemmel);
        if (u.post) motPostene.add(`${u.hjemmel} ${u.post}`);
      }
    return sagt;
  });
}
