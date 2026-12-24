/**
 * Fasiten for byggherrens innsigelser mot at et varsel kom for sent, etter samlevedtaket VS-U137. Den er
 * skrevet ut fra vedtaksteksten og beslutningstabellen (IM-01 til IM-15), og leser ingenting fra kjernen.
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
  /** Grunnen til justeringen etter punkt 34.3.3, når totalentreprenøren har oppgitt den. */
  grunn?: string;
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
      lagtTil: boolean;
      brev: string;
      /** Kravversjonen svaret gjelder, eller `null` når det bare gjelder et varsel. */
      krav: string | null;
      /** Kravet er selv varselet, og svaret gjelder bare det (VS-U96 punkt 38). */
      bareVarselet?: true;
      uttalelser: readonly Uttalelse[];
    };

export interface Innsigelse {
  hjemmel: Hjemmel;
  /** Kravpostens ID, eller varselets ID når varselet gjelder hele kravet. */
  gjelder: string;
  /** Brevet innsigelsen først ble gjort gjeldende i. */
  brev: string;
  /** Byggherren må si om innsigelsen gjelder (VS-U137 punkt 5, 8 og 10). */
  maaTaStilling?: true;
  /**
   * VS-U137 og tabellen avgjør ikke utfallet, eller hvilket brev det regnes fra. De tilfeldige forløpene
   * prøver ikke det:
   * - `dato`: flere innsigelser kan være den byggherren må ta stilling til.
   * - `utfall`: kravposten fikk et annet varsel før byggherren hadde tatt stilling til den, eller
   *   byggherren har svart nei for bare noen av kravpostene som har vist til varselet.
   */
  uklart?: 'dato' | 'utfall';
}

/** Det byggherren kan ta stilling til i én kravversjon, med varselet og det fristen regnes fra. */
interface Varslet {
  hjemmel: Hjemmel;
  /** Kravposten, den særskilte posten, forespørselen, eller bestemmelsen når den gjelder hele kravet. */
  emne: string;
  varsel: string;
  grunn?: string;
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
  uklart?: Innsigelse['uklart'];
  /** Rekkefølgen brevene ble sendt i. */
  plass: number;
}

interface Standpunkt {
  hjemmel: Hjemmel;
  /** `null` er standpunktet i et svar bare på varselet, når varselet er et eget brev for en kravpost. */
  emne: string | null;
  varsel: string;
  grunn?: string;
  /** `null` når byggherren har gitt den opp, sagt at varselet kom i tide eller svart nei. */
  innsigelse: Fremsatt | null;
  /** Punkt 8: svaret nevnte bare en annen kravpost med det samme varselet. */
  uavklartForAndre?: boolean;
  /** Når svaret med standpunktet ble sendt, som plass i rekkefølgen. */
  plass: number;
  dag: string;
  lagtTil: boolean;
}

type Svar = Extract<Hendelse, { art: 'svar' }>;
interface Utfall {
  innsigelse: Fremsatt;
  maa: boolean;
  dag: string;
  lagtTil: boolean;
  /** Innsigelsen er gjort for den samme kravposten eller for varselet selv. */
  egen: boolean;
}

const erKravposthjemmel = (h: Hjemmel): h is Kravposthjemmel => h === '34.3.3' || h === '34.4';

/** VS-U96 punkt 22 og 23: varselet hver kravpost gjelder. `tidligere` er versjonene av samme krav. */
function varsletePoster(
  id: string,
  poster: readonly Posten[],
  tidligere: readonly Versjon[]
): Varslet[] {
  return poster.flatMap(({ id: emne, hjemmel, valg, grunn }) => {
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
    return [{ emne, hjemmel, varsel, ...(grunn === undefined ? {} : { grunn }) }];
  });
}

/** Punkt 2: om fristen regnes fra det samme for `q` som for det innsigelsen `s` ble gjort for. */
function regnesFra(s: Standpunkt, q: Varslet): 'det samme' | 'noe nytt' | 'ukjent' {
  switch (q.hjemmel) {
    case '32.2':
    case '33.4':
    case '33.6.1':
    case '34.1.2':
      return 'det samme';
    case '33.6.2':
    case '34.1.3':
      return s.emne === q.emne ? 'det samme' : 'noe nytt';
    case '34.3.3':
      if (s.grunn === undefined || q.grunn === undefined) return 'ukjent';
      return s.grunn === q.grunn ? 'det samme' : 'noe nytt';
    case '34.4':
      return s.emne === q.emne ? 'det samme' : 'ukjent';
  }
}

/** Innsigelsene mot varslene i kravene som står, nå eller på en dag. */
export function innsigelseneEtterVedtakene(
  hendelser: readonly Hendelse[],
  dag: string | null
): Innsigelse[] {
  const sendt = hendelser
    .filter((h) => dag === null || h.dag <= dag)
    .sort((a, b) => (a.dag < b.dag ? -1 : a.dag > b.dag ? 1 : 0));
  /** Når varselet ble gitt, som plass i rekkefølgen. */
  const gitt = (varsel: string) =>
    sendt.findIndex((h) => (h.art === 'varsel' || h.art === 'krav') && h.id === varsel);

  let versjoner: Versjon[] = [];
  let kravnummer = 0;
  const kravSomStaar = new Map<Spor, number>();
  let standpunkter: Standpunkt[] = [];
  /** Punkt 7: kravpostene byggherren ikke blir spurt om, med svaret innsigelsen ikke gjaldt dem i. */
  const ikkeSpurt = new Map<string, number>();

  const noekkel = (q: Pick<Varslet, 'hjemmel' | 'emne' | 'varsel'>) =>
    `${q.hjemmel} ${q.emne} ${q.varsel}`;
  const eget = (hjemmel: Hjemmel, emne: string | null, varsel: string) =>
    standpunkter.find((s) => s.hjemmel === hjemmel && s.emne === emne && s.varsel === varsel);
  const hattVarselet = (hjemmel: Hjemmel, emne: string, varsel: string) =>
    versjoner.some((v) =>
      v.varslede.some((q) => q.hjemmel === hjemmel && q.emne === emne && q.varsel === varsel)
    );
  /** Innsigelsen i et svar bare på varselet, sendt etter at byggherren tok stilling til kravposten. */
  const senereOmVarselet = (q: Varslet) => {
    const s = eget(q.hjemmel, null, q.varsel);
    return s?.innsigelse && s.plass > ikkeSpurt.get(noekkel(q))! ? s : null;
  };
  /** Innsigelsen gjelder kravposten med det forrige varselet, eller byggherren har ikke avklart det. */
  const gjelderKravposten = (s: Standpunkt, q: Varslet) =>
    s.emne === q.emne ||
    (hattVarselet(q.hjemmel, q.emne, s.varsel) &&
      !eget(q.hjemmel, q.emne, s.varsel) &&
      !ikkeSpurt.has(noekkel({ ...q, varsel: s.varsel })));

  const fraFlereBrev = (av: readonly Standpunkt[]) =>
    new Set(av.map((s) => s.innsigelse!.brev)).size > 1 ? 'dato' : undefined;

  /** Punkt 3 til 8. `null` når innsigelsen ikke gjelder, eller bare vises. */
  const utfallet = (q: Varslet): Utfall | null => {
    const gir = (
      av: readonly Standpunkt[],
      maa: boolean,
      uklart?: Innsigelse['uklart']
    ): Utfall => {
      const s = [...av].sort((a, b) => a.innsigelse!.plass - b.innsigelse!.plass)[0];
      const { dag, lagtTil } = s;
      return {
        innsigelse: uklart ? { ...s.innsigelse!, uklart } : s.innsigelse!,
        maa,
        dag,
        lagtTil,
        egen: s.emne === q.emne || s.emne === null,
      };
    };
    const sagt = eget(q.hjemmel, q.emne, q.varsel);
    if (sagt) return sagt.innsigelse ? gir([sagt], false) : null;
    if (ikkeSpurt.has(noekkel(q))) {
      const senere = senereOmVarselet(q);
      return senere && gir([senere], true);
    }

    const staaende = standpunkter.filter((s) => s.hjemmel === q.hjemmel && s.innsigelse);
    const motVarselet = staaende.filter((s) => s.varsel === q.varsel);
    const motEtAnnet = staaende.filter((s) => {
      if (s.varsel === q.varsel) return false;
      const fra = regnesFra(s, q);
      return fra === 'det samme' || (fra === 'ukjent' && gjelderKravposten(s, q));
    });
    if (motVarselet.length) {
      const staar = motVarselet.filter(
        (s) => regnesFra(s, q) === 'det samme' && !s.uavklartForAndre
      );
      if (staar.length) return gir(staar, false);
      const sagtNeiForNoen = standpunkter.some(
        (s) => s.hjemmel === q.hjemmel && s.varsel === q.varsel && s.emne && !s.innsigelse
      );
      const bareOmVarselet = motVarselet.every((s) => s.emne === null);
      if (erKravposthjemmel(q.hjemmel) && bareOmVarselet && sagtNeiForNoen)
        return gir(motVarselet, true, 'utfall');
      return gir(motVarselet, true, fraFlereBrev([...motVarselet, ...motEtAnnet]));
    }
    // Byggherren har sagt i et svar bare på varselet at det kom i tide.
    if (eget(q.hjemmel, null, q.varsel)) return null;
    if (!motEtAnnet.length) return null;
    const avklart = motEtAnnet.some((s) => regnesFra(s, q) === 'det samme' || s.emne === q.emne);
    return gir(motEtAnnet, true, avklart ? fraFlereBrev(motEtAnnet) : 'utfall');
  };

  type Om = Pick<Standpunkt, 'hjemmel' | 'emne' | 'varsel' | 'grunn' | 'uavklartForAndre'>;
  const si = (
    svar: Svar,
    plass: number,
    { hjemmel, emne, varsel, grunn, uavklartForAndre }: Om,
    iTide: boolean,
    foer: Utfall | null
  ) => {
    // OV-U104 og VS-U96 punkt 7: er rekkefølgen samme dag ukjent, står innsigelsen.
    const sammeDag = foer !== null && foer.egen && foer.dag === svar.dag;
    if (iTide && sammeDag && (foer.lagtTil || svar.lagtTil)) return;
    // Punkt 11: er det nye varselet gitt etter innsigelsen, er svaret en innsigelse mot det varselet.
    const beholder = foer && !(foer.maa && gitt(varsel) > foer.innsigelse.plass);
    const nytt: Standpunkt = {
      hjemmel,
      emne,
      varsel,
      grunn,
      uavklartForAndre,
      plass,
      innsigelse: iTide ? null : beholder ? foer.innsigelse : { brev: svar.brev, plass },
      dag: svar.dag,
      lagtTil: svar.lagtTil || (sammeDag && foer.lagtTil),
    };
    // Punkt 12: etter bestemmelsene uten kravpost er innsigelsen gitt opp, også mot det forrige varselet.
    if (iTide && !erKravposthjemmel(hjemmel))
      standpunkter = standpunkter.filter((s) => s.hjemmel !== hjemmel || s.emne !== emne);
    const forrige = eget(hjemmel, emne, varsel);
    standpunkter = [...standpunkter.filter((s) => s !== forrige), nytt];
  };

  /** Svaret bare på varselet for en kravpost, når varselet er et eget brev. */
  const siOmVarselet = (svar: Svar, plass: number, u: Uttalelse, varsel: string) => {
    const { hjemmel, iTide } = u;
    for (const s of standpunkter.filter((s) => s.hjemmel === hjemmel && s.varsel === varsel)) {
      if (s.emne === null) continue;
      if (!s.innsigelse) {
        // Punkt 4 og 5: byggherren har sagt noe nytt om varselet, og må ta stilling for kravposten.
        if (iTide) continue;
        standpunkter = standpunkter.filter((x) => x !== s);
        ikkeSpurt.set(noekkel({ ...s, emne: s.emne }), s.plass);
      } else if (iTide) si(svar, plass, s, true, utfallet({ ...s, emne: s.emne }));
    }
    const forrige = eget(hjemmel, null, varsel);
    const foer = forrige?.innsigelse
      ? { ...forrige, innsigelse: forrige.innsigelse, maa: false, egen: true }
      : null;
    si(svar, plass, { hjemmel, emne: null, varsel }, iTide, foer);
  };

  const svarPaaKravet = (svar: Svar, plass: number, til: readonly Versjon[]) => {
    const { varslede } = til.at(-1)!;
    const iKravet = varslede.filter((q) => erKravposthjemmel(q.hjemmel));
    // Svaret leses mot det som sto før det, også for flere kravposter i samme svar.
    const foer = new Map(varslede.map((q) => [noekkel(q), utfallet(q)]));
    const nevnt = new Set<string>();
    const gittOpp: Varslet[] = [];
    for (const u of svar.uttalelser) {
      const q = varslede.find(
        (x) =>
          x.hjemmel === u.hjemmel &&
          (u.post === undefined ? x.emne === (u.gjelder ?? u.hjemmel) : x.emne === u.post)
      );
      if (!q) throw new Error(`Kravet har ikke et varsel etter ${u.hjemmel} for ${u.post}`);
      nevnt.add(noekkel(q));
      if (u.iTide) gittOpp.push(q);
    }
    const uavklartForAndre = (q: Varslet) =>
      svar.lagtTil &&
      q.hjemmel === '34.3.3' &&
      iKravet.some(
        (x) => x.hjemmel === q.hjemmel && x.varsel === q.varsel && !nevnt.has(noekkel(x))
      );
    for (const q of varslede.filter((q) => nevnt.has(noekkel(q)))) {
      const iTide = gittOpp.includes(q);
      const egenInnsigelse = eget(q.hjemmel, q.emne, q.varsel)?.innsigelse;
      si(
        svar,
        plass,
        { ...q, uavklartForAndre: !iTide && !egenInnsigelse && uavklartForAndre(q) },
        iTide,
        foer.get(noekkel(q))!
      );
    }
    for (const q of iKravet) {
      if (q.hjemmel !== '34.4' || nevnt.has(noekkel(q)) || foer.get(noekkel(q))?.maa) continue;
      const stoIBrevet =
        !svar.bareVarselet || versjoner.some((v) => v.id === q.varsel && v.poster.includes(q.emne));
      if (stoIBrevet) ikkeSpurt.set(noekkel(q), plass);
    }
    // VS-U96 punkt 10 og 33: den er gitt opp når den er det for hver kravpost som har vist til varselet.
    for (const { hjemmel, varsel } of gittOpp) {
      const motVarselet = eget(hjemmel, null, varsel);
      const postene = til.flatMap((v) =>
        v.varslede.filter((q) => q.hjemmel === hjemmel && q.varsel === varsel).map((q) => q.emne)
      );
      if (postene.every((x) => eget(hjemmel, x, varsel)?.innsigelse === null) && motVarselet)
        motVarselet.innsigelse = null;
    }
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
        ikkeSpurt.clear();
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
            if (erKravposthjemmel(u.hjemmel)) siOmVarselet(h, plass, u, u.varsel);
            else {
              const om = { hjemmel: u.hjemmel, varsel: u.varsel, emne: u.gjelder ?? u.hjemmel };
              si(h, plass, om, u.iTide, utfallet(om));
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
      const x = utfallet(q);
      if (!x) return [];
      const gjelder = erKravposthjemmel(q.hjemmel) ? q.emne : q.varsel;
      const { brev, uklart } = x.innsigelse;
      const rad: Innsigelse = { hjemmel: q.hjemmel, gjelder, brev, ...(uklart ? { uklart } : {}) };
      return [x.maa ? { ...rad, maaTaStilling: true } : rad];
    });
}
