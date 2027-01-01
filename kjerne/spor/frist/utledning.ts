/**
 * Utledningen i fristsporet: forespørselen etter § 33.6.2 i utledningen og i svaret, og
 * kontrollene i fristen (`KONTROLLER_I_FRISTEN`, som `utledning/kontroller.ts` slår opp gjennom
 * `KONTROLLER`, #1783).
 */

import { dageneFraStandpunktene } from './frysing.ts';
import { Uforstaatt } from '../../format/skjema.ts';
import { UgyldigVurdering } from '../../regler/feil.ts';
import { forlengetFrist } from '../../regler/hverdager.ts';
import type { Sporskontroller, Utledning } from '../../utledning/typer.ts';
import type { BestridtUtsagn, Krav } from '../../typer.ts';
import { foresporselsrelasjon } from '../../utledning/foresporsler.ts';
import { betingelsenFraForholdet } from '../../utledning/gjeldende.ts';
import {
  bestridtAvKravet,
  dageneEtterSvaret,
  dageneSomStaar,
  somStaar,
} from '../../utledning/oppgjoeret.ts';
import {
  betegnelsen,
  dagsvarene,
  fristnoekkel,
  innholdIFristen,
  utregningIFristen,
  type Dagsvaret,
  type FristIKravet,
  type Fristinndata,
} from './format.ts';
import { trekketStrider, utelattUtenTrekk } from '../poster/utledning.ts';

/**
 * Kontrollene i fristen, som `utledning/kontroller.ts` slår opp gjennom `KONTROLLER`: lesereglene
 * for henvisningene etter § 33.6.2 (`saken`) og versjonsregelen for fristene (`kravet`).
 */
export const KONTROLLER_I_FRISTEN = {
  kravet: (k, tidligere, andre) => fristeneStrider(innholdIFristen(k), tidligere, true, andre),
  kravene: () => {},
  utledSvar(s, krav) {
    if (!krav) return s;
    try {
      return {
        ...s,
        utregning: dageneFraStandpunktene(s.standpunkter, krav),
      };
    } catch (feil) {
      if (feil instanceof UgyldigVurdering) throw new Uforstaatt(feil.message);
      throw feil;
    }
  },
  svaret: () => {},
  leserDatoen: false,
  svaretKanGodtas: () => true,
  saken: (s, _, stod, ugyldig) => {
    for (const d of s.dokumenter)
      for (const k of d.krav) {
        if (k.spor !== 'frist') continue;
        for (const h of innholdIFristen(k).svarer_paa) {
          const f = s.besvart.find((f) => f.foresporsel === h.element);
          if (!f || f.svar !== k.id || (f.kilde === 'sendt_herfra' && !stod(k.id, f.foresporsel)))
            ugyldig(k.id, 'fristkravet viser ikke til en ubesvart forespørsel før kravet');
        }
      }
  },
} satisfies Sporskontroller;

export const foresporselForFristsvar = foresporselsrelasjon;

/** VS-U146, endringen av VS-U95. Standpunktet kan gis i hvert svar på et krav med dager. */
export const begrunnelsenKanAvvisesSomSvar = (
  u: Utledning,
  krav = u.spor.frist.gjeldendeKrav,
  valg?: unknown
): boolean => foresporselForFristsvar(u, valg, krav)?.art === 'begrunnelse';

/** FO-U10–12, EO-U73. Godtakelse av dagtallet avgrenser kravet, også ved avslag på forholdet. */
function avslaatteDager(u: Utledning, dagtalletGodtatt: boolean) {
  const { gjeldendeKrav: krav, gjeldendeSvar: svar } = u.spor.frist;
  if (!krav || svar?.gjelder !== krav.id || !('frister' in svar.utregning)) return [];
  const avvist = betingelsenFraForholdet(u, 'frist') === 'avvist';
  const staar = dageneSomStaar(u.bestridelsen?.utsagn ?? []);
  const rader = utregningIFristen(svar.utregning).frister;
  return innholdIFristen(krav).frister.flatMap((frist, i) => {
    const { gjelder, godkjent_dager: godkjent } = rader[i]!;
    const krevd = dagtalletGodtatt ? godkjent : frist.dager;
    const gitt = staar.get(fristnoekkel(frist)) ?? 0;
    const dager = krevd - Math.max(gitt, avvist ? 0 : godkjent);
    return dager > 0 ? [{ gjelder, dager }] : [];
  });
}

/** Selve avslaget, uavhengig av om totalentreprenøren senere har godtatt dagtallet. */
export const prinsipaltAvslaatteDager = (u: Utledning): boolean =>
  avslaatteDager(u, false).length > 0;

/** Kalenderdager per frist i gjeldende krav, også for grunnlaget for 30 %-grensen (FO-U12). */
export function forserbareDager(u: Utledning): { gjelder: string; dager: number }[] {
  if (!u.forstaatt || u.inngaarIEndringsordre) return [];
  return avslaatteDager(u, !!u.spor.frist.enighet?.aksept);
}

/**
 * Dagene i én sak for en frist i fristtabellen, med grunnlaget for dem:
 * - `i_endringsordre`: dagene i en post i en sendt endringsordre (EO-U77 punkt 1);
 * - `avtalt`: dagene i en enighet om byggherrens gjeldende svar, også en betinget enighet (GR-U39)
 *   og en enighet ved sammenfall (GR-U7, GR-U38);
 * - `godkjent`: dagene byggherren prinsipalt godkjenner, uten enighet;
 * - `subsidiaert_til_forholdet`: de samme dagene når forholdet er ubesvart eller avvist
 *   (GR-U34, GFK-U29 punkt 8);
 * - `subsidiaert_i_fristen`: dagene hvis innsigelsene faller, når byggherren
 *   prinsipalt avslår kravet (U-15 i BF-20).
 */
export interface Forlengelse {
  fristId: number;
  /** Kalenderdagene (NS 8407 punkt 1.2). */
  dager: number;
  grunnlag:
    | 'i_endringsordre'
    | 'godkjent'
    | 'avtalt'
    | 'subsidiaert_til_forholdet'
    | 'subsidiaert_i_fristen';
}

/** Dagene i byggherrens gjeldende svar eller i enigheten om det, per frist i kravet. */
function dageneISaken(u: Utledning): {
  frister: Dagsvaret[];
  grunnlag: 'avtalt' | 'godkjent' | 'subsidiaert_til_forholdet';
} | null {
  const { gjeldendeKrav: krav, gjeldendeSvar: svar, enighet } = u.spor.frist;
  // EO-U49 beslutningsdelen og EO-U50: dagene i en sak i en sendt endringsordre telles fra postene.
  if (!krav || !svar || u.inngaarIEndringsordre) return null;
  const svarene = dagsvarene(krav, svar);
  if (!enighet)
    return {
      frister: svarene,
      grunnlag:
        betingelsenFraForholdet(u, 'frist') === undefined
          ? 'godkjent'
          : 'subsidiaert_til_forholdet',
    };
  const fristene = innholdIFristen(krav).frister;
  const avtalt = new Map(enighet.grunnlag.utfall.frister!.map((f) => [f.gjelder, f.dager]));
  return {
    frister: svarene.map((f, i) => {
      const dager = avtalt.get(fristene[i]!.id) ?? 0;
      return { ...f, dager, avslaatt: f.avslaatt && dager === 0 };
    }),
    grunnlag: 'avtalt',
  };
}

const registrerte = (
  frister: readonly { frist_id?: number; dager: number }[],
  grunnlag: Forlengelse['grunnlag']
): Forlengelse[] =>
  frister.flatMap(({ frist_id: fristId, dager }) =>
    fristId !== undefined && dager > 0 ? [{ fristId, dager, grunnlag }] : []
  );

/**
 * Dagene i saken for fristene i fristtabellen, til de står i en endringsordre. `tattMed` er dagene
 * byggherren har godkjent eller partene er enige om, som fullmakten regner med (EO-U77 punkt 4,
 * GFK-U29 punkt 8). `ikkeTattMed` er dagene byggherren bare har godkjent subsidiært, uten enighet.
 * Gjeldende svar er svaret på gjeldende krav, så et nytt krav avslutter forlengelsen (HF-U5). Et
 * trukket krav og en enighet uten virkning gir ingen (GR-U7, KA-U6). En frist som ikke er
 * registrert, kobles ikke til fristtabellen (KA-U79).
 */
export function forlengelseneISaken(u: Utledning): {
  tattMed: Forlengelse[];
  ikkeTattMed: Forlengelse[];
} {
  const dagene = dageneISaken(u);
  if (!dagene) return { tattMed: [], ikkeTattMed: [] };
  const { frister, grunnlag } = dagene;
  const dageneISvaret = registrerte(frister, grunnlag);
  if (grunnlag === 'avtalt') return { tattMed: dageneISvaret, ikkeTattMed: [] };
  const { gjeldendeKrav, gjeldendeSvar } = u.spor.frist;
  const fristen = new Map(innholdIFristen(gjeldendeKrav!).frister.map((f) => [f.id, f.frist_id]));
  const iFristen = utregningIFristen(gjeldendeSvar!.utregning).frister.map((r) => ({
    frist_id: fristen.get(r.gjelder),
    dager: r.godkjent_dager > 0 ? 0 : (r.subsidiaert_godkjent_dager ?? 0),
  }));
  const bareSubsidiaert = registrerte(iFristen, 'subsidiaert_i_fristen');
  return grunnlag === 'godkjent'
    ? { tattMed: dageneISvaret, ikkeTattMed: bareSubsidiaert }
    : { tattMed: [], ikkeTattMed: [...dageneISvaret, ...bareSubsidiaert] };
}

/**
 * Enigheten om dagene i saken: hendelsen som holder den, og dagene per frist i kontrakten etter
 * `fristnoekkel`, også en frist med 0 dager. `null` uten en enighet med virkning, etter de samme
 * vilkårene som `dageneISaken`. En betinget enighet teller (VS-U88 punkt 15, GR-U39).
 */
export function enighetenOmDagene(
  u: Utledning
): { holder: string; dager: ReadonlyMap<string, number> } | null {
  const s = u.spor.frist;
  if (!s.gjeldendeKrav || !s.gjeldendeSvar || !s.enighet) return null;
  const frister = new Map(innholdIFristen(s.gjeldendeKrav).frister.map((f) => [f.id, f]));
  const dager = new Map<string, number>();
  for (const { gjelder, dager: d } of s.enighet.grunnlag.utfall.frister!) {
    const f = frister.get(gjelder);
    if (f) dager.set(fristnoekkel(f), d);
  }
  return { holder: s.enighet.holder, dager };
}

type MedSaken = Forlengelse & { sakId: string };

/** Dagene i sakene i prosjektet, etter hva de brukes til (EO-U77). */
export interface ForlengelseneISakene {
  /** Dagene som flytter fristdatoen: postene i de sendte endringsordrene (EO-U77 punkt 1). */
  iEndringsordrene: MedSaken[];
  /**
   * Dagene fullmakten i en annen sak regner med (EO-U77 punkt 4): postene i de sendte
   * endringsordrene, og dagene som er godkjent eller avtalt, og ikke står i en endringsordre ennå.
   */
  forFullmakten: MedSaken[];
  /** Dagene som er godkjent eller avtalt, og ikke står i en endringsordre ennå (EO-U77 punkt 2). */
  ikkeIEndringsordre: MedSaken[];
  /** Dagene byggherren bare har godkjent subsidiært, uten enighet. */
  ikkeTattMed: MedSaken[];
}

const bestridtOmFristen = (u: Utledning): BestridtUtsagn[] =>
  bestridtAvKravet(u.bestridelsen?.utsagn ?? [], { spor: 'frist' });

/**
 * Det dagene i saken gjør med postene den bestrider (EO-U73): postene som ikke teller lenger, og
 * dagene som gjelder i stedet. Uten en post som står bak bestridelsen, er det dagene i saken.
 */
function oppgjoeretISaken(u: Utledning): { erstattet: string[]; dager: Forlengelse[] } {
  const dagene = dageneISaken(u);
  const bestridt = bestridtOmFristen(u);
  const poster = somStaar(bestridt);
  if (!dagene || dagene.grunnlag === 'subsidiaert_til_forholdet' || !poster.length)
    return { erstattet: [], dager: forlengelseneISaken(u).tattMed };
  const { staar, endringer } = dageneEtterSvaret(dagene.frister, bestridt);
  const staaende = new Set(staar.map((p) => p.id));
  return {
    erstattet: poster.flatMap((p) => (staaende.has(p.id) ? [] : [p.id])),
    dager: registrerte(
      endringer.flatMap((e) => (e.spor === 'frist' ? [{ ...e.frist, dager: e.blir }] : [])),
      dagene.grunnlag
    ),
  };
}

/**
 * Dagene i sakene i prosjektet som kjernen forstår. En post som er erstattet, teller ikke (EO-U59
 * regel 1). `verdsettes` er saken fullmakten regnes i. Dagene i den er ikke med, og heller ikke
 * postene den bestrider, for svaret sier hva de dagene skal bli (EO-U73 ledd 2).
 */
export function forlengelseneISakene(
  saker: readonly { sakId: string; u: Utledning }[],
  verdsettes?: string
): ForlengelseneISakene {
  const sendt = saker.flatMap(({ sakId, u }) =>
    u.journal.flatMap((h) =>
      h.art === 'dokument'
        ? h.dokument.utsagn.flatMap((post) => (post.art === 'post' ? [{ sakId, post }] : []))
        : []
    )
  );
  const erstattet = new Set(sendt.flatMap(({ post }) => post.erstatter ?? []));
  const postene = sendt.flatMap(({ sakId, post }) =>
    post.spor === 'frist' && !erstattet.has(post.id)
      ? [
          {
            id: post.id,
            dager: registrerte(post.frister, 'i_endringsordre').map((f) => ({ ...f, sakId })),
          },
        ]
      : []
  );
  const ikkeIEndringsordre: MedSaken[] = [];
  const ikkeTattMed: MedSaken[] = [];
  const iSakene: MedSaken[] = [];
  const erstattetISakene = new Set<string>();
  for (const { sakId, u } of saker) {
    if (sakId === verdsettes) {
      for (const p of somStaar(bestridtOmFristen(u))) erstattetISakene.add(p.id);
      continue;
    }
    const medSaken = (f: Forlengelse): MedSaken => ({ ...f, sakId });
    const iSaken = forlengelseneISaken(u);
    ikkeIEndringsordre.push(...iSaken.tattMed.map(medSaken));
    ikkeTattMed.push(...iSaken.ikkeTattMed.map(medSaken));
    const oppgjoeret = oppgjoeretISaken(u);
    iSakene.push(...oppgjoeret.dager.map(medSaken));
    for (const id of oppgjoeret.erstattet) erstattetISakene.add(id);
  }
  return {
    iEndringsordrene: postene.flatMap((p) => p.dager),
    forFullmakten: [
      ...postene.flatMap((p) => (erstattetISakene.has(p.id) ? [] : p.dager)),
      ...iSakene,
    ],
    ikkeIEndringsordre,
    ikkeTattMed,
  };
}

export const datoMedTillegg = (dato: string, tillegg: readonly { dager: number }[]) =>
  forlengetFrist(
    dato,
    tillegg.reduce((sum, f) => sum + f.dager, 0)
  );

/** Fristen `dato` etter dagene i `forlengelser` som gjelder fristen `fristId` (GFK-U19). */
export const fristenEtterForlengelsene = <F extends Pick<Forlengelse, 'fristId' | 'dager'>>(
  dato: string,
  fristId: number,
  forlengelser: readonly F[]
): string =>
  datoMedTillegg(
    dato,
    forlengelser.filter((f) => f.fristId === fristId)
  );

const omtalen = (p: Fristinndata): string =>
  typeof p.navn === 'string'
    ? betegnelsen(p as { nummer?: string; navn: string })
    : `registrert som ${p.frist_id}`;

/**
 * Fristene i de tidligere kravversjonene: den siste formen hver frist hadde, og hvilken frist i
 * kontrakten som har stått med hvilken `id`, også i de andre kravversjonene i sporet (`andre`,
 * `kravversjoneneKravetProevesMot`). `forrige` er fristene i den siste av `tidligere`.
 */
export function fristeneISporet(
  tidligere: readonly Pick<Krav, 'innhold'>[],
  andre: readonly Pick<Krav, 'innhold'>[]
): {
  forrige: ReadonlyMap<string, FristIKravet>;
  sist: ReadonlyMap<string, FristIKravet>;
  eier: ReadonlyMap<string, string>;
} {
  const fristerI = (k: Pick<Krav, 'innhold'>) => innholdIFristen(k).frister;
  const sist = new Map<string, FristIKravet>();
  const eier = new Map<string, string>();
  for (const p of [...andre, ...tidligere].flatMap(fristerI)) {
    sist.set(p.id, p);
    eier.set(fristnoekkel(p), p.id);
  }
  const forrige = tidligere.at(-1);
  return { forrige: new Map((forrige ? fristerI(forrige) : []).map((p) => [p.id, p])), sist, eier };
}

/**
 * Hvorfor fristene i den nye kravversjonen strider mot de tidligere versjonene i sporet, eller
 * `null` (KA-U76, KA-U79). En frist beholder `id` på tvers av versjonene, også etter et trekk.
 * I kommandoen er en frist uten `id` den fristen i kontrakten som har stått med samme
 * `fristnoekkel`, ellers en ny. Med `id` kan en frist som ikke er registrert, erstattes med en
 * annen frist, men en registrert frist kan ikke byttes. En frist i forrige versjon er med eller
 * trukket. `lagret` sier om innholdet er en lagret versjon, der serveren har satt `id`, og `andre` er
 * de andre kravversjonene i sporet (`fristeneISporet`).
 */
export const fristeneStrider = (
  ny: { frister?: readonly Fristinndata[]; trekker?: readonly unknown[] },
  tidligere: readonly Pick<Krav, 'innhold'>[],
  lagret: boolean,
  andre: readonly Pick<Krav, 'innhold'>[]
): string | null => stridenIFristene(ny, tidligere, lagret, andre)?.grunn ?? null;

/**
 * Det `fristeneStrider` gir, med plassen i `ny.frister` til fristen som står to ganger når det er
 * grunnen, ellers `null` (#2763 4b).
 */
export function stridenIFristene(
  ny: { frister?: readonly Fristinndata[]; trekker?: readonly unknown[] },
  tidligere: readonly Pick<Krav, 'innhold'>[],
  lagret: boolean,
  andre: readonly Pick<Krav, 'innhold'>[]
): { grunn: string; toGanger: number | null } | null {
  const { forrige, sist, eier } = fristeneISporet(tidligere, andre);
  // KA-U79: en frist er registrert når den var det i en kravversjon i `tidligere`.
  const sistITidligere = fristeneISporet(tidligere, []).sist;
  const trekker = (ny.trekker ?? []) as string[];
  const trekket = trekketStrider(trekker, forrige, (id) => {
    const f = forrige.get(id);
    return `fristen ${f ? betegnelsen(f) : id}`;
  });
  if (trekket) return { grunn: trekket, toGanger: null };
  const trukket = new Set(trekker);
  const noekler = new Set<string>();
  const med = new Set<string>();
  for (const [plass, p] of (ny.frister ?? []).entries()) {
    const strider = (grunn: string) => ({ grunn, toGanger: null });
    const toGanger = () => ({ grunn: `har fristen ${omtalen(p)} to ganger`, toGanger: plass });
    const noekkel = fristnoekkel(p);
    if (noekler.has(noekkel)) return toGanger();
    noekler.add(noekkel);
    const id = p.id as string | undefined;
    if (id !== undefined && !sist.has(id) && !lagret)
      return strider(`har fristen ${id}, som ikke har stått i sporet`);
    const sto = eier.get(noekkel);
    // KA-U79: en frist uten `id` er raden den har stått i, og den raden kan være erstattet siden.
    const rad = id ?? sto;
    const kjent = rad === undefined ? undefined : sistITidligere.get(rad);
    if (kjent?.frist_id !== undefined && p.frist_id !== kjent.frist_id)
      return strider(`bytter den registrerte fristen ${betegnelsen(kjent)} med en annen frist`);
    // KA-U76: en frist som har stått i sporet, beholder raden sin.
    if (id !== undefined && sto !== undefined && sto !== id)
      return strider(`gir fristen ${omtalen(p)} en ny rad, men den har stått i sporet før`);
    if (rad === undefined) continue;
    if (med.has(rad)) return toGanger();
    med.add(rad);
    if (trukket.has(rad)) return strider(`både tar med og trekker fristen ${omtalen(p)}`);
  }
  // KA-U76.
  const utelatt = utelattUtenTrekk(forrige, (id) => med.has(id) || trukket.has(id), betegnelsen);
  return utelatt === null ? null : { grunn: utelatt, toGanger: null };
}
