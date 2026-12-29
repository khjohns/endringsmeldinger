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
import type { Krav, Endringsordrepost } from '../../typer.ts';
import { foresporselsrelasjon } from '../../utledning/foresporsler.ts';
import { betingelsenFraForholdet } from '../../utledning/gjeldende.ts';
import { dageneSomStaar } from '../../utledning/oppgjoeret.ts';
import {
  betegnelsen,
  fristnoekkel,
  innholdIFristen,
  utregningIFristen,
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
        utregning: dageneFraStandpunktene(
          s.standpunkter,
          krav,
          s.beslutningsgrunnlag.uten_virkning
        ),
      };
    } catch (feil) {
      if (feil instanceof UgyldigVurdering) throw new Uforstaatt(feil.message);
      throw feil;
    }
  },
  svaret: () => {},
  // VS-U96 punkt 38: bare standpunktet til varselet etter § 33.4, og varselet prøver
  // `kontrollerStandpunktet` i `utledning/kontroller.ts`.
  svaretBarePaaVarselet: (s, _, ugyldig) => {
    if (s.standpunkter.some((p) => p.art !== 'rettidighet' || p.hjemmel !== '33.4'))
      ugyldig(
        s.id,
        'svaret bare på varselet har et annet standpunkt enn til varselet etter § 33.4'
      );
  },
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
 * Dagene i én sak for en frist i fristtabellen (GFK-U26), med grunnlaget for dem:
 * - `avtalt`: dagene i en enighet om byggherrens gjeldende svar, også en betinget enighet (GR-U39)
 *   og en enighet ved sammenfall (GR-U7, GR-U38);
 * - `godkjent`: dagene byggherren prinsipalt godkjenner, uten enighet;
 * - `subsidiaert_til_forholdet`: de samme dagene når forholdet er ubesvart eller avvist
 *   (GR-U34, GFK-U29 punkt 8);
 * - `subsidiaert_i_fristen`: dagene hvis innsigelsene faller, når byggherren
 *   prinsipalt avslår kravet (U-15 i BF-20).
 * Bare `avtalt` og `godkjent` forlenger fristen for fullmakten (GFK-U26, GFK-U27).
 */
export interface Forlengelse {
  fristId: number;
  /** Kalenderdagene (NS 8407 punkt 1.2). */
  dager: number;
  grunnlag: 'godkjent' | 'avtalt' | 'subsidiaert_til_forholdet' | 'subsidiaert_i_fristen';
  /**
   * Enigheten i en KOE-sak som inngår i en endringsordre som ikke gjengir den: dagene teller i
   * datoen, men saken er tatt ut for fullmakten (EO-U50, EO-U49 punkt 70).
   */
  ikkeForFullmakten?: true;
}

/**
 * Dagene i saken for fristene i fristtabellen, som en annen sak i samme kontrakt regner fristen fra
 * (GFK-U19, GFK-U26). `tattMed` forlenger fristen. `ikkeTattMed` er dagene byggherren bare har
 * godkjent subsidiært, uten enighet, som utregningen nevner med grunnen. Gjeldende svar er svaret
 * på gjeldende krav, så et nytt krav avslutter forlengelsen (HF-U5). Et trukket krav og en enighet
 * uten virkning gir ingen (GR-U7, KA-U6). En frist som ikke er registrert, kobles ikke til
 * fristtabellen (KA-U79). `gjengitt` er enighetene postene i endringsordrene gjengir
 * (`forlengelseneIPostene`), og sakene leses samlet med `forlengelseneISakene`.
 */
export function forlengelseneISaken(
  u: Utledning,
  gjengitt: ReadonlySet<string>
): {
  tattMed: Forlengelse[];
  ikkeTattMed: Forlengelse[];
} {
  const s = u.spor.frist;
  const tattMed: Forlengelse[] = [];
  const ikkeTattMed: Forlengelse[] = [];
  if (!s.gjeldendeKrav || !s.gjeldendeSvar) return { tattMed, ikkeTattMed };
  // EO-U49 beslutningsdelen (EO-U41) og EO-U50: en KOE-sak i en sendt endringsordre er tatt ut for
  // fullmakten, og helt når endringsordren gjengir enigheten. Ellers teller enigheten i datoen.
  if (u.inngaarIEndringsordre) {
    if (!s.enighet || gjengitt.has(s.enighet.holder)) return { tattMed, ikkeTattMed };
    for (const f of forlengelseneISaken({ ...u, inngaarIEndringsordre: null }, gjengitt).tattMed)
      if (f.grunnlag === 'avtalt') tattMed.push({ ...f, ikkeForFullmakten: true });
    return { tattMed, ikkeTattMed };
  }
  const frister = new Map(innholdIFristen(s.gjeldendeKrav).frister.map((f) => [f.id, f]));
  const fristId = (gjelder: string) => frister.get(gjelder)?.frist_id;
  if (s.enighet) {
    for (const { gjelder, dager } of s.enighet.grunnlag.utfall.frister!) {
      const id = fristId(gjelder);
      if (id !== undefined && dager) tattMed.push({ fristId: id, dager, grunnlag: 'avtalt' });
    }
    return { tattMed, ikkeTattMed };
  }
  const tilForholdet = betingelsenFraForholdet(u, 'frist') !== undefined;
  for (const r of utregningIFristen(s.gjeldendeSvar.utregning).frister) {
    const id = fristId(r.gjelder);
    if (id === undefined) continue;
    const foerste = r.godkjent_dager;
    const siste = r.subsidiaert_godkjent_dager ?? foerste;
    if (foerste > 0)
      (tilForholdet ? ikkeTattMed : tattMed).push({
        fristId: id,
        dager: foerste,
        grunnlag: tilForholdet ? 'subsidiaert_til_forholdet' : 'godkjent',
      });
    else if (siste > 0)
      ikkeTattMed.push({ fristId: id, dager: siste, grunnlag: 'subsidiaert_i_fristen' });
  }
  return { tattMed, ikkeTattMed };
}

/**
 * Enigheten om dagene i saken: hendelsen som holder den, og dagene per frist i kontrakten etter
 * `fristnoekkel`, også en frist med 0 dager. `null` uten en enighet med virkning, etter de samme
 * vilkårene som `forlengelseneISaken`. En betinget enighet teller (VS-U88 punkt 15, GR-U39).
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

/**
 * Dagene i postene om fristen i en sendt endringsordre (EO-U49 beslutningsdelen, EO-U50), som
 * telles fra endringsordren: som avtalt når posten gjengir en enighet (EO-U41), og ellers som
 * godkjent av byggherren. `gjengitt` er enighetene postene gjengir, som tar KOE-saken ut
 * (`forlengelseneISaken`). Gjengivelsen er frosset med brevet (MM-U50).
 */
export function forlengelseneIPostene(poster: readonly Endringsordrepost[]): {
  tattMed: Forlengelse[];
  gjengitt: Set<string>;
} {
  const tattMed: Forlengelse[] = [];
  const gjengitt = new Set<string>();
  for (const p of poster) {
    if (p.spor !== 'frist') continue;
    if (p.gjengir) gjengitt.add(p.gjengir);
    for (const f of p.frister)
      if (f.frist_id !== undefined && f.dager > 0)
        tattMed.push({
          fristId: f.frist_id,
          dager: f.dager,
          grunnlag: p.gjengir ? 'avtalt' : 'godkjent',
        });
  }
  return { tattMed, gjengitt };
}

/**
 * Forlengelsene i sakene i prosjektet som kjernen forstår, med saken de står i: dagene i postene
 * i endringsordrene, og dagene i hver sak, der enighetene postene gjengir, er tatt ut (EO-U49
 * beslutningsdelen, EO-U50).
 */
export function forlengelseneISakene(saker: readonly { sakId: string; u: Utledning }[]): {
  tattMed: (Forlengelse & { sakId: string })[];
  ikkeTattMed: (Forlengelse & { sakId: string })[];
} {
  const tattMed: (Forlengelse & { sakId: string })[] = [];
  const ikkeTattMed: (Forlengelse & { sakId: string })[] = [];
  const gjengitt = new Set<string>();
  for (const { sakId, u } of saker) {
    const poster = u.journal.flatMap((h) =>
      h.art === 'dokument'
        ? h.dokument.utsagn.filter((x): x is Endringsordrepost => x.art === 'post')
        : []
    );
    const iPostene = forlengelseneIPostene(poster);
    for (const f of iPostene.tattMed) tattMed.push({ ...f, sakId });
    for (const h of iPostene.gjengitt) gjengitt.add(h);
  }
  for (const { sakId, u } of saker) {
    const i = forlengelseneISaken(u, gjengitt);
    for (const f of i.tattMed) tattMed.push({ ...f, sakId });
    for (const f of i.ikkeTattMed) ikkeTattMed.push({ ...f, sakId });
  }
  return { tattMed, ikkeTattMed };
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
