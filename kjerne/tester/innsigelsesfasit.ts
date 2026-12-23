/**
 * Fasiten for byggherrens innsigelser mot varslene om vederlagsjustering i de tilfeldige forløpene.
 * Den er skrevet ut fra vedtakene, særlig VS-U96, VS-U130, OV-U104 og OV-U144, og svaret i #3388, og leser
 * ingenting fra kjernen.
 */

export type Kravposthjemmel = '34.3.3' | '34.4';
/** Bestemmelsene med ett varsel for hele kravet, uten kravpost. */
export type Fellesthjemmel = '34.1.2' | '34.1.3';
export type Hjemmel = Kravposthjemmel | Fellesthjemmel;

export interface Posten {
  id: string;
  /** `null` for en kravpost som ikke trenger varsel. */
  hjemmel: Kravposthjemmel | null;
  /** Det versjonen selv sier om varselet: et eget varsel, at kravet er varselet, eller ingenting. */
  valg: { varsel: string } | 'kravet' | undefined;
}

export interface Uttalelse {
  hjemmel: Hjemmel;
  /** Med `post` gjelder uttalelsen varselet kravposten viste til i den besvarte versjonen. */
  post?: string;
  varsel: string | null;
  iTide: boolean;
}

export type Hendelse =
  | { art: 'krav'; dag: string; id: string; poster: readonly Posten[] }
  | { art: 'trekk'; dag: string }
  | {
      art: 'svar';
      dag: string;
      lagtTil: boolean;
      brev: string;
      /** Kravversjonen svaret gjelder, eller `null` når det bare gjelder et varsel. */
      krav: string | null;
      uttalelser: readonly Uttalelse[];
    };

export interface Innsigelse {
  hjemmel: Hjemmel;
  /** Kravpostens ID, eller varselets ID når innsigelsen står mot varselet selv. */
  gjelder: string;
  /** Brevet innsigelsen først ble gjort gjeldende i. */
  brev: string;
  /** Innsigelsen gjaldt en annen kravpost, og byggherren må ta stilling til den for denne. */
  maaTaStilling?: true;
}

/** Kravposten med varselet den gjelder. */
export interface VarsletPost {
  id: string;
  hjemmel: Kravposthjemmel;
  varsel: string;
}

export interface Versjon {
  id: string;
  /** Nummeret til kravet. Kravet etter et trekk får et nytt nummer. */
  krav: number;
  /** ID-en til alle kravpostene, også dem som ikke trenger varsel. */
  poster: readonly string[];
  varslede: readonly VarsletPost[];
}

/** Regelen for en annen kravpost som viser til samme varsel (#3388). */
export interface RegelenForNyePoster {
  /**
   * Om innsigelsen byggherren gjorde gjeldende for kravposten `fra`, også står mot kravposten `til`,
   * som viser til samme varsel uten at byggherren har uttalt seg om den. Den siste av `versjoner` er
   * den det spørres om.
   */
  overfoeres(fra: string, til: string, versjoner: readonly Versjon[]): boolean;
  /** Om innsigelsen for `fra` er gitt opp, når den er gitt opp for disse av dem den er overført til. */
  gittOppForFra(oppgitt: readonly boolean[]): boolean;
  /** Om byggherren må ta stilling for en kravpost byggherren ikke har svart på. */
  maaTaStilling: boolean;
}

/**
 * Svaret fra oppdragsgiver 23.12 i #3388 (A): innsigelsen følger bare kravposten den gjaldt, og byggherren
 * må ta stilling for en annen kravpost som viser til samme varsel.
 */
export const BYGGHERREN_TAR_STILLING: RegelenForNyePoster = {
  overfoeres: () => false,
  gittOppForFra: () => false,
  maaTaStilling: true,
};

/** IV-34 til IV-45: `fra` er ikke tatt med i kravet, og `til` er ny etter det siste kravet med `fra`. */
export const ETTER_VS_U132: RegelenForNyePoster = {
  overfoeres(fra, til, versjoner) {
    const kravene = (id: string) =>
      versjoner.filter((v) => v.poster.includes(id)).map((v) => v.krav);
    const sisteMedFra = Math.max(...kravene(fra));
    return (
      sisteMedFra < versjoner[versjoner.length - 1].krav && Math.min(...kravene(til)) > sisteMedFra
    );
  },
  gittOppForFra: (oppgitt) => oppgitt.length > 0 && oppgitt.every(Boolean),
  maaTaStilling: false,
};

/** VS-U96 punkt 22 og 23: varselet hver kravpost gjelder. `tidligere` er versjonene av samme krav. */
function varsletePoster(
  id: string,
  poster: readonly Posten[],
  tidligere: readonly Versjon[]
): VarsletPost[] {
  return poster.flatMap(({ id: post, hjemmel, valg }) => {
    if (hjemmel === null) return [];
    const medFormen = tidligere.flatMap((v) =>
      v.varslede
        .filter((q) => q.id === post && q.hjemmel === hjemmel)
        .map((q) => ({ versjon: v.id, varsel: q.varsel }))
    );
    const forrige = medFormen[medFormen.length - 1]?.varsel;
    const forrigeErKravet = medFormen.some((q) => q.versjon === forrige);
    const varsel =
      typeof valg === 'object'
        ? valg.varsel
        : forrige !== undefined && (valg === undefined || forrigeErKravet)
          ? forrige
          : id;
    return [{ id: post, hjemmel, varsel }];
  });
}

interface Standpunkt {
  /** `null` er standpunktet til varselet selv, i et svar uten kravpost. */
  post: string | null;
  hjemmel: Hjemmel;
  varsel: string;
  /** `null` når innsigelsen er gitt opp, eller varselet kom i tide. */
  innsigelse: { brev: string; nummer: number } | null;
  dag: string;
  lagtTil: boolean;
}

type Svar = Extract<Hendelse, { art: 'svar' }>;

export function innsigelseneEtterVedtakene(
  hendelser: readonly Hendelse[],
  dag: string | null,
  regel: RegelenForNyePoster = BYGGHERREN_TAR_STILLING
): Innsigelse[] {
  const sendt = hendelser
    .filter((h) => dag === null || h.dag <= dag)
    .sort((a, b) => (a.dag < b.dag ? -1 : a.dag > b.dag ? 1 : 0));

  const versjoner: Versjon[] = [];
  const svarene: { svar: Svar; antallSendt: number }[] = [];
  let krav = 0;
  let kravetStaar = false;
  for (const h of sendt) {
    if (h.art === 'trekk') kravetStaar = false;
    else if (h.art === 'svar') svarene.push({ svar: h, antallSendt: versjoner.length });
    else {
      if (!kravetStaar) krav += 1;
      kravetStaar = true;
      versjoner.push({
        id: h.id,
        krav,
        poster: h.poster.map((q) => q.id),
        varslede: varsletePoster(
          h.id,
          h.poster,
          versjoner.filter((v) => v.krav === krav)
        ),
      });
    }
  }

  /** Byggherrens siste standpunkt for hver kravpost og hvert varsel. */
  const standpunkter: Standpunkt[] = [];
  let nummer = 0;

  const omVarselet = (hjemmel: Hjemmel, varsel: string) =>
    standpunkter.filter((s) => s.hjemmel === hjemmel && s.varsel === varsel);
  const eget = (post: string | null, hjemmel: Hjemmel, varsel: string) =>
    omVarselet(hjemmel, varsel).find((s) => s.post === post);

  /** Standpunktet med innsigelsen som står mot kravposten i den siste av versjonene. */
  const staarMot = (q: VarsletPost, til: readonly Versjon[]): Standpunkt | undefined => {
    const uttalt = eget(q.id, q.hjemmel, q.varsel);
    if (uttalt) return uttalt.innsigelse ? uttalt : undefined;
    return omVarselet(q.hjemmel, q.varsel)
      .filter((s) => s.innsigelse && (s.post === null || regel.overfoeres(s.post, q.id, til)))
      .sort((a, b) => a.innsigelse!.nummer - b.innsigelse!.nummer)[0];
  };

  /** Kravpostene byggherren har svart på, med varselet de viste til. */
  const besvarte = new Set<string>();
  const noekkel = (q: VarsletPost) => `${q.id} ${q.hjemmel} ${q.varsel}`;
  /** Standpunktet for en annen kravpost, med innsigelsen byggherren må ta stilling til for `q`. */
  const stillingen = (q: VarsletPost, til: readonly Versjon[]): Standpunkt | undefined =>
    regel.maaTaStilling &&
    !eget(q.id, q.hjemmel, q.varsel) &&
    !staarMot(q, til) &&
    !besvarte.has(noekkel(q))
      ? omVarselet(q.hjemmel, q.varsel)
          .filter((s) => s.innsigelse && s.post !== null)
          .sort(
            (a, b) =>
              a.innsigelse!.nummer - b.innsigelse!.nummer ||
              (a.dag < b.dag ? 1 : a.dag > b.dag ? -1 : 0)
          )[0]
      : undefined;

  const uttal = (
    svar: Svar,
    om: Pick<Standpunkt, 'post' | 'hjemmel' | 'varsel'>,
    iTide: boolean,
    staar: Standpunkt | undefined
  ) => {
    // OV-U104 og VS-U112: er rekkefølgen samme dag ukjent, står innsigelsen.
    const sammeDag = staar?.dag === svar.dag;
    if (iTide && sammeDag && (staar.lagtTil || svar.lagtTil)) return;
    const nytt: Standpunkt = {
      ...om,
      // Punkt 6: en gjentakelse beholder det første brevet.
      innsigelse: iTide ? null : (staar?.innsigelse ?? { brev: svar.brev, nummer: nummer++ }),
      dag: svar.dag,
      lagtTil: svar.lagtTil || (sammeDag && staar.lagtTil),
    };
    const forrige = eget(om.post, om.hjemmel, om.varsel);
    if (forrige) Object.assign(forrige, nytt);
    else standpunkter.push(nytt);
  };

  for (const { svar, antallSendt } of svarene) {
    const besvart = versjoner.findIndex((v) => v.id === svar.krav);
    if (svar.krav !== null && besvart < 0) throw new Error(`Kravet ${svar.krav} er ikke sendt`);
    const til = versjoner.slice(0, svar.krav === null ? antallSendt : besvart + 1);
    const gittOpp: { hjemmel: Hjemmel; varsel: string }[] = [];

    // Svaret leses mot det som sto før det, også for flere kravposter i samme svar.
    const iVersjonen = svar.krav === null ? [] : til[til.length - 1].varslede;
    const foer = new Map(
      iVersjonen.map((q) => {
        const staar = staarMot(q, til) ?? stillingen(q, til);
        return [noekkel(q), staar && { ...staar }] as const;
      })
    );
    const uavklarte = iVersjonen.filter((q) => stillingen(q, til));

    for (const u of svar.uttalelser) {
      if (u.post !== undefined) {
        const q = til[til.length - 1]?.varslede.find(
          (x) => x.id === u.post && x.hjemmel === u.hjemmel
        );
        if (!q) throw new Error(`Kravposten ${u.post} har ikke varsel etter ${u.hjemmel}`);
        const om = { post: q.id, hjemmel: q.hjemmel, varsel: q.varsel };
        uttal(svar, om, u.iTide, foer.get(noekkel(q)));
        if (u.iTide) gittOpp.push(om);
      } else {
        if (u.varsel === null) throw new Error('Uttalelsen har verken kravpost eller varsel');
        const varselet = { hjemmel: u.hjemmel, varsel: u.varsel };
        // Svaret på varselet gjelder også kravpostene byggherren alt har uttalt seg om (punkt 34).
        const postene = omVarselet(u.hjemmel, u.varsel).map((s) => s.post);
        for (const post of new Set([null, ...postene])) {
          const forrige = eget(post, u.hjemmel, u.varsel);
          uttal(svar, { post, ...varselet }, u.iTide, forrige?.innsigelse ? forrige : undefined);
        }
      }
    }

    // Et svar lagt til som ikke nevner varselet for kravposten, avklarer den ikke.
    for (const q of iVersjonen) {
      const nevnt = svar.uttalelser.some((u) => u.post === q.id);
      if (!nevnt && !(svar.lagtTil && uavklarte.includes(q))) besvarte.add(noekkel(q));
    }

    // Punkt 10, 12 og 33: innsigelsen er gitt opp når den er det for hver kravpost den sto mot.
    for (const { hjemmel, varsel } of gittOpp) {
      const postene = new Set(
        til.flatMap((v) =>
          v.varslede.filter((q) => q.hjemmel === hjemmel && q.varsel === varsel).map((q) => q.id)
        )
      );
      const erOppgitt = (post: string) => eget(post, hjemmel, varsel)?.innsigelse === null;
      const motVarselet = eget(null, hjemmel, varsel);
      if (motVarselet?.innsigelse) {
        if ([...postene].every(erOppgitt)) motVarselet.innsigelse = null;
        continue;
      }
      for (const s of omVarselet(hjemmel, varsel)) {
        if (s.post === null || !s.innsigelse) continue;
        const fra = s.post;
        const nye = [...postene].filter((post) => regel.overfoeres(fra, post, til));
        if (regel.gittOppForFra(nye.map(erOppgitt))) s.innsigelse = null;
      }
    }
  }

  const motVarslene = standpunkter.flatMap((s) =>
    s.post === null && s.innsigelse
      ? [{ hjemmel: s.hjemmel, gjelder: s.varsel, brev: s.innsigelse.brev }]
      : []
  );
  if (!kravetStaar) return motVarslene;
  const motPostene = versjoner[versjoner.length - 1].varslede.flatMap((q) => {
    const rad = (s: Standpunkt) => ({
      hjemmel: q.hjemmel,
      gjelder: q.id,
      brev: s.innsigelse!.brev,
    });
    const staar = staarMot(q, versjoner);
    if (staar) return [rad(staar)];
    const stilling = stillingen(q, versjoner);
    return stilling ? [{ ...rad(stilling), maaTaStilling: true as const }] : [];
  });
  return [...motVarslene, ...motPostene];
}
