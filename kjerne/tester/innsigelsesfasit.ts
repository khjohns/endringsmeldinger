/**
 * Fasiten for innsigelsen mot varselet etter § 34.3.3 og § 34.4 i de tilfeldige forløpene i
 * `trekkogsend.test.ts`. Den er skrevet ut fra VS-U96 punkt 6–10, 23, 31, 33 og 34, OV-U104 og VS-U132,
 * og leser ingenting fra kjernen: hver innsigelse følges for seg, med kravpostene den er gitt opp for.
 */

type Hjemmel = '34.3.3' | '34.4';

export interface Posten {
  id: string;
  /** `null` for en kravpost som ikke trenger varsel. */
  hjemmel: Hjemmel | null;
  /** Varselet kravposten viser til, eller et eget navn når kravet er varselet. */
  varsel: string;
}

export interface Versjon {
  /** Nummeret til kravet. Et trekk av hele kravet gir et nytt nummer til det neste. */
  krav: number;
  poster: readonly Posten[];
}

export interface Svaret {
  brev: string;
  dag: string;
  lagtTil: boolean;
  /** Plassen til versjonen svaret gjelder, eller antallet versjoner når det bare gjelder varselet. */
  versjon: number;
  /** `post` mangler når svaret bare gjelder varselet. */
  uttalelser: readonly { post?: string; hjemmel: Hjemmel; varsel: string; iTide: boolean }[];
}

interface Uttalelsen {
  dag: string;
  lagtTil: boolean;
}

interface Innsigelsen {
  brev: string;
  hjemmel: Posten['hjemmel'];
  varsel: string;
  /**
   * Hver kravpost byggherren har gjort innsigelsen gjeldende for uten å gi den opp, med den siste
   * uttalelsen. `null` er varselet, altså hver kravpost som viser til det.
   */
  holdere: Map<string | null, Uttalelsen>;
}

/** Brevet innsigelsen mot hver kravpost i den siste versjonen først ble gjort gjeldende i. */
export function innsigelseneEtterVedtakene(
  versjoner: readonly Versjon[],
  svarene: readonly Svaret[]
): (string | null)[] {
  /** Innsigelsene i rekkefølgen de ble gjort gjeldende. */
  const alle: Innsigelsen[] = [];
  /** Kravpostene byggherren har uttalt seg om, etter bestemmelsen og varselet. */
  const omtalt = new Set<string>();
  const noekkel = (q: Posten) => `${q.id} ${q.hjemmel} ${q.varsel}`;

  const erMed = (post: string, i: number) =>
    versjoner
      .slice(0, i + 1)
      .some((v) => v.krav === versjoner[i].krav && v.poster.some((q) => q.id === post));
  const kravene = (post: string, i: number) =>
    versjoner.slice(0, i + 1).flatMap((v) => (v.poster.some((q) => q.id === post) ? [v.krav] : []));
  /** VS-U132: kravposten er ny etter at kravet med holderen ble trukket, og holderen er ikke tatt med. */
  const overtar = (post: string, holder: string, i: number) =>
    !erMed(holder, i) && kravene(post, i)[0] > kravene(holder, i).at(-1)!;

  const gjelder = (x: Innsigelsen, q: Pick<Posten, 'hjemmel' | 'varsel'>) =>
    x.hjemmel === q.hjemmel && x.varsel === q.varsel;
  /** Holderen innsigelsen står mot kravposten gjennom. */
  const holderen = (x: Innsigelsen, q: Posten, i: number): Uttalelsen | undefined => {
    if (!gjelder(x, q)) return undefined;
    if (omtalt.has(noekkel(q))) return x.holdere.get(q.id);
    return [...x.holdere].find(([h]) => h === null || overtar(q.id, h, i))?.[1];
  };
  const foerste = (q: Posten, i: number) => alle.find((x) => holderen(x, q, i));

  const ny = (s: Svaret, q: Posten, holder: string | null) =>
    alle.push({
      brev: s.brev,
      hjemmel: q.hjemmel,
      varsel: q.varsel,
      holdere: new Map([[holder, s]]),
    });
  /** OV-U104: er et av to brev samme dag lagt til, er rekkefølgen ukjent, og innsigelsen står. */
  const ukjentRekkefoelge = (a: Uttalelsen, b: Uttalelsen) =>
    a.dag === b.dag && (a.lagtTil || b.lagtTil);

  const omPosten = (s: Svaret, q: Posten, iTide: boolean, i: number) => {
    const x = foerste(q, i);
    if (x && ukjentRekkefoelge(holderen(x, q, i)!, s)) return;
    omtalt.add(noekkel(q));
    if (iTide) for (const y of alle.filter((z) => gjelder(z, q))) y.holdere.delete(q.id);
    else if (x) x.holdere.set(q.id, s);
    else ny(s, q, q.id);
  };
  const omVarselet = (s: Svaret, q: Posten, iTide: boolean) => {
    const x = alle.find((y) => gjelder(y, q) && y.holdere.has(null));
    if (x && ukjentRekkefoelge(x.holdere.get(null)!, s)) return;
    if (iTide) x?.holdere.delete(null);
    else if (x) x.holdere.set(null, s);
    else ny(s, q, null);
  };

  const sendt = [...svarene].sort((a, b) => a.dag.localeCompare(b.dag));
  for (const s of sendt) {
    const i = Math.min(s.versjon, versjoner.length - 1);
    for (const { post, iTide, ...om } of s.uttalelser) {
      if (post !== undefined) {
        omPosten(s, { id: post, ...om }, iTide, i);
        continue;
      }
      // Svaret på varselet gjelder også hver kravpost byggherren har uttalt seg om (punkt 34).
      for (const id of new Set(versjoner.flatMap((v) => v.poster.map((q) => q.id))))
        if (omtalt.has(noekkel({ id, ...om }))) omPosten(s, { id, ...om }, iTide, i);
      omVarselet(s, { id: '', ...om }, iTide);
    }
    // IV-45, VS-U96 punkt 10, 12 og 33: gitt opp for hver kravpost den står mot. Står innsigelsen mot
    // varselet, har de nye kravpostene den derfra (punkt 34), og ingen annen har fått sin gitt opp.
    const erOppgitt = (q: Posten) => omtalt.has(noekkel(q)) && !foerste(q, i);
    for (const om of s.uttalelser.filter((u) => u.iTide)) {
      const postene = versjoner
        .slice(0, i + 1)
        .flatMap((v) => v.poster)
        .filter((q) => q.hjemmel === om.hjemmel && q.varsel === om.varsel);
      const innsigelsene = alle.filter((x) => gjelder(x, om));
      const motVarselet = innsigelsene.some((x) => x.holdere.has(null));
      const oppgitt = innsigelsene.flatMap((x) =>
        [...x.holdere.keys()].flatMap((h) => {
          if (motVarselet ? h !== null : erMed(h!, i)) return [];
          const mot = postene.filter((q) => h === null || overtar(q.id, h, i));
          return mot.length && mot.every(erOppgitt) ? [() => x.holdere.delete(h)] : [];
        })
      );
      for (const slett of oppgitt) slett();
    }
  }
  const i = versjoner.length - 1;
  return versjoner[i].poster.map((q) => foerste(q, i)?.brev ?? null);
}
