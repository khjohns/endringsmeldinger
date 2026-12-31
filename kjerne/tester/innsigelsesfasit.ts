/**
 * Fasiten for byggherrens innsigelser mot at et varsel kom for sent, etter samlevedtaket VS-U146 punkt 12 til 16. Den
 * er skrevet ut fra vedtaksteksten, og leser ingenting fra kjernen.
 */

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
  /** Varselet kom i tide, innsigelsen er gitt opp, eller den gjelder ikke kravposten. */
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

export interface Innsigelse {
  hjemmel: Hjemmel;
  /** Kravpostens ID, eller varselets ID når varselet gjelder hele kravet. */
  gjelder: string;
  /** Brevet innsigelsen først ble gjort gjeldende i. */
  brev: string;
}

/** Det byggherren tar stilling til i én kravversjon, med varselet. */
interface Varslet {
  hjemmel: Hjemmel;
  /** Kravposten, den særskilte posten, forespørselen, eller bestemmelsen når den gjelder hele kravet. */
  emne: string;
  varsel: string;
}

interface Versjon {
  id: string;
  spor: Spor;
  /** Nummeret til kravet. Kravet etter et trekk får et nytt nummer. */
  krav: number;
  /** ID-en til alle kravpostene, også dem som ikke trenger varsel. */
  poster: readonly string[];
  varslede: readonly Varslet[];
}

interface Fremsatt {
  brev: string;
  /** Rekkefølgen brevene ble sendt i. */
  plass: number;
}

interface Standpunkt extends Omit<Varslet, 'emne'> {
  /** `null` er standpunktet i et svar bare på varselet, når varselet er et eget brev for en kravpost. */
  emne: string | null;
  /** `null` når byggherren har gitt den opp eller ikke har noen. */
  innsigelse: Fremsatt | null;
}

type Svar = Extract<Hendelse, { art: 'svar' }>;

const erKravposthjemmel = (h: Hjemmel): h is Kravposthjemmel => h === '34.3.3' || h === '34.4';

/** VS-U96 punkt 22 og 23: varselet hver kravpost gjelder. `tidligere` er versjonene av samme krav. */
function varsletePoster(
  id: string,
  poster: readonly Posten[],
  tidligere: readonly Versjon[]
): Varslet[] {
  return poster.flatMap(({ id: emne, hjemmel, valg }) => {
    if (hjemmel === null) return [];
    const medFormen = tidligere.flatMap((v) =>
      v.varslede
        .filter((q) => q.emne === emne && q.hjemmel === hjemmel)
        .map((q) => ({ versjon: v.id, varsel: q.varsel }))
    );
    const forrige = medFormen.at(-1)?.varsel;
    const forrigeErKravet = medFormen.some((q) => q.versjon === forrige);
    const varsel =
      typeof valg === 'object'
        ? valg.varsel
        : forrige !== undefined && (valg === undefined || forrigeErKravet)
          ? forrige
          : id;
    return [{ emne, hjemmel, varsel }];
  });
}

/** Innsigelsene mot varslene i kravene som står. */
export function innsigelseneEtterVedtakene(hendelser: readonly Hendelse[]): Innsigelse[] {
  const sendt = hendelser;
  let versjoner: Versjon[] = [];
  let kravnummer = 0;
  const kravSomStaar = new Map<Spor, number>();
  let standpunkter: Standpunkt[] = [];

  const om = (q: Pick<Varslet, 'hjemmel' | 'varsel'>) =>
    standpunkter.filter((s) => s.hjemmel === q.hjemmel && s.varsel === q.varsel);
  /** Punkt 12 og 16: det siste om varselet for kravposten, ellers et svar bare på varselet. */
  const sagt = (q: Varslet): Standpunkt | undefined =>
    om(q).find((s) => s.emne === q.emne) ?? om(q).find((s) => s.emne === null);
  /** Punkt 13: den første innsigelsen mot varselet, når kravposten ikke er besvart før. */
  const foerste = (q: Varslet): Fremsatt | null => {
    const egen = om(q).find((s) => s.emne === q.emne);
    if (egen) return egen.innsigelse;
    return (
      om(q)
        .flatMap((s) => s.innsigelse ?? [])
        .sort((a, b) => a.plass - b.plass)[0] ?? null
    );
  };

  /** Svaret bare på varselet for en kravpost gjelder alle kravpostene som bygger på det (punkt 16). */
  const siOmVarselet = (
    svar: Svar,
    plass: number,
    { hjemmel, iTide }: Uttalelse,
    varsel: string
  ) => {
    const nytt: Fremsatt = { brev: svar.brev, plass };
    const forrige = om({ hjemmel, varsel }).find((s) => s.emne === null)?.innsigelse;
    const eldste = om({ hjemmel, varsel })
      .flatMap((s) => s.innsigelse ?? [])
      .sort((a, b) => a.plass - b.plass)[0];
    standpunkter = [
      ...standpunkter
        .filter((s) => s.hjemmel !== hjemmel || s.varsel !== varsel || s.emne !== null)
        .map((s) =>
          s.hjemmel === hjemmel && s.varsel === varsel
            ? { ...s, innsigelse: iTide ? null : (s.innsigelse ?? nytt) }
            : s
        ),
      { hjemmel, emne: null, varsel, innsigelse: iTide ? null : (forrige ?? eldste ?? nytt) },
    ];
  };

  const svarPaaKravet = (svar: Svar, plass: number, til: readonly Versjon[]) => {
    const { varslede } = til.at(-1)!;
    // Svaret leses mot det som sto før det, også for flere kravposter i samme svar.
    const nye = svar.uttalelser.map((u): Standpunkt => {
      const mulige = varslede.filter(
        (x) =>
          x.hjemmel === u.hjemmel &&
          (u.post === undefined ? x.emne === (u.gjelder ?? u.hjemmel) : x.emne === u.post)
      );
      // En kravpost kan bygge på flere varsler (OV-U152). Da skiller varselet dem.
      const q = mulige.length > 1 ? mulige.find((x) => x.varsel === u.varsel) : mulige[0];
      if (!q) throw new Error(`Kravet har ikke et varsel etter ${u.hjemmel} for ${u.post}`);
      return { ...q, innsigelse: u.iTide ? null : (foerste(q) ?? { brev: svar.brev, plass }) };
    });
    // Punkt 12: det nye svaret erstatter det forrige for varslene det gjelder, også et svar bare på varselet.
    standpunkter = [
      ...standpunkter.filter(
        (s) =>
          !varslede.some(
            (q) =>
              q.hjemmel === s.hjemmel &&
              q.varsel === s.varsel &&
              (s.emne === null || nye.some((n) => n.emne === s.emne && n.varsel === s.varsel))
          )
      ),
      ...nye,
    ];
  };

  sendt.forEach((h, plass) => {
    switch (h.art) {
      case 'varsel':
        return;
      case 'trekk':
        kravSomStaar.delete(h.spor);
        return;
      case 'trekk av påberopelsen':
        // Punkt 6: varslene fra før kan ikke vises til, og innsigelsene gjelder ikke det nye.
        versjoner = [];
        standpunkter = [];
        kravSomStaar.clear();
        return;
      case 'krav': {
        const krav = kravSomStaar.get(h.spor) ?? ++kravnummer;
        kravSomStaar.set(h.spor, krav);
        versjoner.push({
          id: h.id,
          spor: h.spor,
          krav,
          poster: h.poster.map((q) => q.id),
          varslede: [
            ...varsletePoster(
              h.id,
              h.poster,
              versjoner.filter((v) => v.krav === krav)
            ),
            ...(h.felles ?? []).map(({ hjemmel, varsel, gjelder }) => ({
              hjemmel,
              varsel,
              emne: gjelder ?? hjemmel,
            })),
          ],
        });
        return;
      }
      case 'svar': {
        if (h.krav === null) {
          for (const u of h.uttalelser) {
            if (u.varsel === null) throw new Error('Uttalelsen har ikke et varsel');
            if (erKravposthjemmel(u.hjemmel) || (u.hjemmel === '34.1.3' && !u.gjelder))
              siOmVarselet(h, plass, u, u.varsel);
            else {
              const q = { hjemmel: u.hjemmel, varsel: u.varsel, emne: u.gjelder ?? u.hjemmel };
              const innsigelse = u.iTide ? null : (foerste(q) ?? { brev: h.brev, plass });
              standpunkter = [
                ...standpunkter.filter((s) => !om(q).includes(s) || s.emne !== q.emne),
                { ...q, innsigelse },
              ];
            }
          }
          return;
        }
        const besvart = versjoner.findIndex((v) => v.id === h.krav);
        if (besvart < 0) throw new Error(`Kravet ${h.krav} er ikke sendt`);
        const { spor } = versjoner[besvart];
        svarPaaKravet(
          h,
          plass,
          versjoner.slice(0, besvart + 1).filter((v) => v.spor === spor)
        );
      }
    }
  });

  const siste = [...kravSomStaar].map(
    ([spor, krav]) => versjoner.filter((v) => v.spor === spor && v.krav === krav).at(-1)!
  );
  return siste
    .flatMap((v) => v.varslede)
    .flatMap((q) => {
      const innsigelse = sagt(q)?.innsigelse;
      if (!innsigelse) return [];
      const gjelder = erKravposthjemmel(q.hjemmel) ? q.emne : q.varsel;
      return [{ hjemmel: q.hjemmel, gjelder, brev: innsigelse.brev }];
    });
}
