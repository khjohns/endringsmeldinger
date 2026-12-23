/**
 * Utledningen i fristsporet: forespørselen etter § 33.6.2 i utledningen og i svaret, og
 * kontrollene i fristen (`KONTROLLER_I_FRISTEN`, som `utledning/kontroller.ts` slår opp gjennom
 * `KONTROLLER`, #1783).
 */

import { dokumenterI, foerDagen } from '../../format/leser.ts';
import { forlengetFrist } from '../../regler/hverdager.ts';
import type {
  Bakover,
  Element,
  Henvisning,
  Sporsenighetsvei,
  Sporskontroller,
  Ugyldig,
  Utledning,
  Utsagn,
} from '../../utledning/typer.ts';
import type { Krav, Endringsordrepost } from '../../typer.ts';
import {
  erUbesvart,
  foresporselsrelasjon,
  type ForesporselOgSvar,
  type Foresporselsrelasjon,
} from './frysing.ts';
import {
  betegnelsen,
  dageneILagene,
  erInnsigelseIFristen,
  innholdIFristen,
  utregningIFristen,
  type FristIKravet,
} from './format.ts';
import { motForrigeVersjon, trekketStrider, utelattUtenTrekk } from '../poster/utledning.ts';
import { forholdetErAvvistVedEnighet } from '../forhold/utledning.ts';

/**
 * Kontrollene i fristen, som `utledning/kontroller.ts` slår opp gjennom `KONTROLLER`: lesereglene
 * for forespørselen etter § 33.6.2 (`saken`) og versjonsregelen for fristene (`kravet`).
 */
export const KONTROLLER_I_FRISTEN = {
  kravet: (k, tidligere, andre) => fristeneStrider(innholdIFristen(k), tidligere, true, andre),
  kravene: () => {},
  // MM-U2, KA-U74: én vurdering av dagene for hver frist i kravet svaret gjelder, i kravets rekkefølge.
  svaret: (s, krav, ugyldig) => {
    const iSvaret = s.standpunkter.flatMap((p) => (p.art === 'dager' ? [p.gjelder] : []));
    const iKravet = innholdIFristen(krav).frister.map((f) => f.id);
    if (iSvaret.join() !== iKravet.join())
      ugyldig(s.id, 'dagene i svaret er ikke de samme fristene som i kravet');
  },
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
  saken: (s, bakover, ugyldig) => {
    // VS-U88 punkt 3: kravene om dager, også de lagt til og de uten virkning.
    const fristkrav: Krav[] = [];
    for (const d of s.dokumenter) for (const k of d.krav) if (k.spor === 'frist') fristkrav.push(k);
    kontrollerForesporslene(s.foresporsler, fristkrav, s.henvisninger, bakover, ugyldig);
    kontrollerSvaretPaaForesporselen(
      s.kravMedUten,
      fristkrav,
      s.elementer,
      s.besvart,
      bakover,
      ugyldig
    );
  },
} satisfies Sporskontroller;

/**
 * VS-U19, VS-U88 punkt 3: forespørselen sendes før TE har krevd dager, ikke etter TEs begrunnelse
 * (VS-U30), og høyst én gang fra appen (VS-U31).
 */
function kontrollerForesporslene(
  foresporsler: readonly Utsagn<'foresporsel'>[],
  fristkrav: readonly Krav[],
  henvisninger: readonly Henvisning[],
  bakover: Bakover,
  ugyldig: Ugyldig
): void {
  for (const f of foresporsler)
    if (fristkrav.some((k) => bakover(f.id, k.id)))
      ugyldig(f.id, 'forespørselen etter punkt 33.6.2 står etter et fristkrav');
    else if (henvisninger.some((x) => x.art === 'foresporselssvar' && bakover(f.id, x.id)))
      ugyldig(f.id, 'forespørselen etter punkt 33.6.2 står etter totalentreprenørens begrunnelse');
    else if (f !== foresporsler[0])
      ugyldig(f.id, 'saken har alt en forespørsel etter punkt 33.6.2 sendt herfra');
}

/**
 * HF-U1, LV-U18 punkt 3: fristkravet viser til forespørselen etter § 33.6.2 det svarer på, og
 * et krav om dager mens forespørselen er ubesvart, er svaret og viser til den
 * (avgrensningen i #1567). Et krav lagt til med kravskjemaet svarer også (VS-U88 punkt 3).
 */
function kontrollerSvaretPaaForesporselen(
  kravMedUten: ReadonlyMap<string, Krav>,
  fristkrav: readonly Krav[],
  elementer: Record<string, Element>,
  besvart: readonly ForesporselOgSvar[],
  bakover: Bakover,
  ugyldig: Ugyldig
): void {
  for (const k of kravMedUten.values()) {
    if (k.gjelder === undefined) continue;
    if (elementer[k.gjelder]?.art !== 'foresporsel' || !bakover(k.id, k.gjelder))
      ugyldig(k.id, 'fristkravet viser ikke til en forespørsel etter punkt 33.6.2 før kravet');
    else if (!besvart.some((f) => f.foresporsel === k.gjelder && f.svar === k.id))
      ugyldig(k.id, 'fristkravet viser til en forespørsel etter punkt 33.6.2 som alt er besvart');
  }
  for (const k of fristkrav)
    if (
      k.gjelder === undefined &&
      besvart.some(
        (f) =>
          bakover(k.id, f.foresporsel) &&
          (f.svar === null || !bakover(k.id, f.svar)) &&
          // OV-U109: kravet sendt før forespørselen, og kravene etter det, svarer ikke på den.
          (f.kravFoer === null || (f.kravFoer !== k.id && !bakover(k.id, f.kravFoer)))
      )
    )
      ugyldig(k.id, 'fristkravet viser ikke til forespørselen etter punkt 33.6.2 det svarer på');
}

/**
 * HF-U1, LV-U18 punkt 3, OV-U109: forespørselen et nytt fristkrav svarer på: den ubesvarte, med
 * mindre kravet er lagt til og sendt dagen før forespørselen eller tidligere. Et krav sendt samme
 * dag er ikke sendt før den (OV-U104).
 */
export function foresporselenKravetSvarerPaa(
  u: Utledning,
  sendt: string | null
): ForesporselOgSvar | undefined {
  const f = u.spor.frist.foresporsler.find(erUbesvart);
  if (!f || sendt === null) return f;
  return foerDagen(sendt, f.sendt) ? undefined : f;
}

/**
 * Hvordan gjeldende fristkrav står til en forespørsel etter § 33.6.2, slik svaret leser det.
 * Etter TEs begrunnelse etter annet ledd b gjør byggherren gjeldende i svaret at begrunnelsen
 * kom for sent, med ett standpunkt etter § 33.6.2, og svaret på et senere fristkrav gjentar
 * påberopelsen eller gir den opp (VS-U88 punkt 8 og 9, VS-U89).
 */
export const foresporselForFristsvar = (u: Utledning): Foresporselsrelasjon | null =>
  foresporselsrelasjon(u.spor.frist.foresporsler);

/**
 * VS-U95: svaret på fristkravet kan gjøre gjeldende at begrunnelsen etter § 33.6.2 annet ledd b
 * ikke er et svar etter annet ledd. Kravet er det første etter begrunnelsen. `krav` er
 * kravversjonen svaret gjelder, og uten den den gjeldende (D-7 i BF-49).
 */
export const begrunnelsenKanAvvisesSomSvar = (
  u: Utledning,
  krav: Pick<Krav, 'erstatter'> | null = u.spor.frist.gjeldendeKrav
): boolean => foresporselForFristsvar(u)?.art === 'begrunnelse' && krav?.erstatter === null;

/**
 * VS-U19, VS-U88 punkt 3: TE har fremmet et krav om dager, fra løsningen eller lagt til med
 * kravskjemaet, også uten virkning, som kontrollen av forespørselen i utledningen.
 */
export function fristkravErFremmet(u: Utledning): boolean {
  for (const d of dokumenterI(u.journal)) if (d.krav.some((k) => k.spor === 'frist')) return true;
  return false;
}

/**
 * FO-U1: byggherren har prinsipalt avslått dager for en frist i svaret på kravet som gjelder, også
 * gjennom forholdet: svaret er subsidiært til et avslag av forholdet, eller det første laget i
 * fristen gir færre dager enn kravet (U-6 og D-12 i BF-45). Har laget for § 33.6.1 ikke noe tall,
 * er ikke dagene godkjent prinsipalt (VS-U88 punkt 11). Valget står i `forseringKanVelges`.
 */
export function prinsipaltAvslaatteDager(u: Utledning): boolean {
  const { gjeldendeKrav: krav, gjeldendeSvar: svar, subsidiaer } = u.spor.frist;
  if (!krav || svar?.gjelder !== krav.id) return false;
  if (subsidiaer.length) return true;
  const krevd = new Map(innholdIFristen(krav).frister.map((f) => [f.id, f.dager]));
  return utregningIFristen(svar.utregning).frister.some(
    (r) => r.godkjent_dager === undefined || r.godkjent_dager < (krevd.get(r.gjelder) ?? 0)
  );
}

/**
 * Dagene i én sak for en frist i fristtabellen (GFK-U26), med grunnlaget for dem:
 * - `avtalt`: dagene i en enighet om byggherrens gjeldende svar, også en betinget enighet (GR-U39)
 *   og en enighet ved sammenfall (GR-U7, GR-U38);
 * - `godkjent`: dagene i første lag i byggherrens gjeldende svar, uten enighet;
 * - `subsidiaert_til_forholdet`: dagene i første lag når svaret er subsidiært til et avslag av
 *   forholdet, også et avslag sendt etter fristsvaret (GFK-U28);
 * - `subsidiaert_i_fristen`: dagene i siste lag når første lag gir ingen dager, fordi byggherren
 *   prinsipalt avslår dagene i fristen (U-15 i BF-20).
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
  if (s.trukket || !s.gjeldendeKrav || !s.gjeldendeSvar) return { tattMed, ikkeTattMed };
  // EO-U49 beslutningsdelen (EO-U41) og EO-U50: en KOE-sak i en sendt endringsordre er tatt ut for
  // fullmakten, og helt når endringsordren gjengir enigheten. Ellers teller enigheten i datoen.
  if (u.inngaarIEndringsordre) {
    if (!s.enighet || gjengitt.has(s.enighet.holder)) return { tattMed, ikkeTattMed };
    for (const f of forlengelseneISaken({ ...u, inngaarIEndringsordre: null }, gjengitt).tattMed)
      if (f.grunnlag === 'avtalt') tattMed.push({ ...f, ikkeForFullmakten: true });
    return { tattMed, ikkeTattMed };
  }
  // GR-U7, KA-U6, GR-U34 punkt 12: er forholdet avvist ved enighet, har dagene ingen virkning,
  // med eller uten enighet i fristen (`enighetensVirkning`; et trukket krav er alt ute).
  if (forholdetErAvvistVedEnighet(u)) return { tattMed, ikkeTattMed };
  const frister = new Map(innholdIFristen(s.gjeldendeKrav).frister.map((f) => [f.id, f]));
  const fristId = (gjelder: string) => frister.get(gjelder)?.frist_id;
  if (s.enighet) {
    // En frist uten tall i det første laget forlenges ikke (VS-U88 punkt 11 og 15).
    for (const { gjelder, dager } of s.enighet.grunnlag.utfall.frister!) {
      const id = fristId(gjelder);
      if (id !== undefined && dager) tattMed.push({ fristId: id, dager, grunnlag: 'avtalt' });
    }
    return { tattMed, ikkeTattMed };
  }
  const tilForholdet = s.subsidiaer.length > 0;
  for (const r of utregningIFristen(s.gjeldendeSvar.utregning).frister) {
    const id = fristId(r.gjelder);
    if (id === undefined) continue;
    const foerste = r.lag[0]?.dager ?? 0;
    const siste = r.lag.at(-1)?.dager ?? 0;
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
 * vilkårene som `forlengelseneISaken`, eller når enigheten ikke har noe tall for en av fristene
 * (VS-U88 punkt 11). En betinget enighet teller (VS-U88 punkt 15, GR-U39).
 */
export function enighetenOmDagene(
  u: Utledning
): { holder: string; dager: ReadonlyMap<string, number> } | null {
  const s = u.spor.frist;
  if (s.trukket || !s.gjeldendeKrav || !s.gjeldendeSvar || !s.enighet) return null;
  if (forholdetErAvvistVedEnighet(u)) return null;
  const frister = new Map(innholdIFristen(s.gjeldendeKrav).frister.map((f) => [f.id, f]));
  const dager = new Map<string, number>();
  for (const { gjelder, dager: d } of s.enighet.grunnlag.utfall.frister!) {
    if (d === undefined) return null;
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

/** Fristen `dato` etter dagene i `forlengelser` som gjelder fristen `fristId` (GFK-U19). */
export const fristenEtterForlengelsene = <F extends Pick<Forlengelse, 'fristId' | 'dager'>>(
  dato: string,
  fristId: number,
  forlengelser: readonly F[]
): string =>
  forlengetFrist(
    dato,
    forlengelser.filter((f) => f.fristId === fristId).reduce((sum, f) => sum + f.dager, 0)
  );

/** En frist i en ny kravversjon, lagret eller i kommandoen, der feltene ikke er kontrollert. */
type Fristinndata = { id?: unknown; frist_id?: unknown; nummer?: unknown; navn?: unknown };

/**
 * Samme frist i kontrakten: den samme fristen i fristtabellen, eller samme nummer og navn for en
 * frist som ikke er registrert. Løsningen skiller ikke en skrivefeil fra en annen frist (KA-U79).
 */
export const fristnoekkel = (p: Fristinndata): string =>
  p.frist_id !== undefined ? `registrert ${p.frist_id}` : `angitt ${p.nummer ?? ''}\u0000${p.navn}`;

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
  // KA-U79 og OV-U118: en frist er registrert når den var det i en kravversjon i `tidligere`.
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

/**
 * KA-U92: `Sporsenighetsvei` i fristen. Fristene byggherren ikke ga dager for, trekkes. Når en frist
 * skal bli 0 dager (EO-U73 ledd 2), må byggherren svare på nytt, fordi et trekk lar posten stå.
 */
export const ENIGHETSVEI_I_FRISTEN: Sporsenighetsvei = (svar, besvart, gjeldende) => {
  if (svar.standpunkter.some((s) => s.art === 'dager' && s.blirNull))
    return { art: 'nytt_svar', grunn: 'blir_null' };
  const dagene = dageneILagene(svar.utregning);
  if ([...dagene.values()].every((lagene) => lagene.every((d) => d === 0))) return { art: 'trekk' };
  const godkjent = innholdIFristen(besvart).frister.map((f) => ({
    ...f,
    dager: dagene.get(f.id)?.[0] ?? null,
  }));
  const frister = godkjent.filter((f): f is FristIKravet => f.dager !== null && f.dager > 0);
  if (svar.standpunkter.some(erInnsigelseIFristen))
    return { art: 'nytt_svar', grunn: 'innsigelse' };
  if (godkjent.some((f) => f.dager === null)) return { art: 'nytt_svar', grunn: 'uten_tall' };
  const { trekker, uendret } = motForrigeVersjon(frister, innholdIFristen(gjeldende).frister);
  if (uendret) return null;
  return { art: 'nytt_krav', innhold: { frister, ...(trekker.length ? { trekker } : {}) } };
};
