/**
 * Byggeklossene i brevteksten (#1783): journalen teksten slår opp i, saken før brevet, datoen
 * og beløpet med ordene i brevet og setningene teksten i flere spor deler. `frosset/brevtekst.ts`
 * og teksten i sporene (`kjerne/spor/<spor>/tekst.ts`) bygger på dem.
 */

import { partensTekster } from '../format/blanketten.ts';
import { datoForDokumentet, erRegistrert, kalenderdag } from '../format/leser.ts';
import { forbeholdetGjelder, type Subsidiaergrunn } from '../regler/forhold.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { kroner } from './tekst.ts';
import {
  datoMedOrd,
  medBeskrivelsen,
  KUNNSKAPSDATOEN,
  kravetErstatter as kravetErstatterIBrevet,
  medEksMva,
  OMTALEN,
  VARSELET_GITT,
} from './ordlyd.ts';
import { erKravspor, erVarselhjemmel } from '../typer.ts';
import type {
  Avsnittsdel,
  Dokument,
  Domenehendelse,
  Krav,
  Kravpost,
  Kravpostvarselet,
  Kravspor,
  Opplysning,
  Hjemmel,
  Sakskode,
  Spor,
  Standpunkt,
  Standpunktsart,
  Svar,
  Utsagn,
} from '../typer.ts';
import type { OppgittDato } from '../spor/forhold/format.ts';
import type { Sporsblankett } from './blankettdeler.ts';
import type { InnsigelseFoer } from './standpunkt.ts';

/**
 * Saken slik den var før brevet: sakens kode (LV-U44, S3 i #1497) og sakstittelen (KA-U22), gjeldende
 * svar på forholdet (A2), hvorfor svaret i et spor er subsidiært til forholdet
 * (LV-U4 punkt 6) og om forholdet er avklart ved frafall (GR-U23, GR-U26). Skrivingen
 * leser dem av utledningen.
 */
export interface Saken {
  sakskode: Sakskode;
  tittel: string;
  svarPaaPaaberopelsen: string | null;
  /**
   * TEs opplysninger om datoen før brevet, slik utledningen leser dem, i rekkefølgen i
   * journalen. Den siste i feltet er den en ny versjon må gjengi (`DATOEN_KAN_IKKE_ENDRES`).
   */
  datoopplysninger: { felt: OppgittDato; dato: string; dokument: string }[];
  /**
   * Den siste rettingen før brevet av datoen for hvert varsel og krav TE har rettet, med brevet den
   * står i (punkt 8 i samlevedtaket for retting av sendt brev, MM-U59, `datoenSomGjelder`).
   */
  rettetDato: Record<string, { dato: string; dokument: string }>;
  /** TEs siste opplysning om kunnskapsdatoen etter § 34.1.3 før brevet (VS-U85, `sisteKunnskapsdato`). */
  sisteKunnskapsdato: { dato: string; dokument: string } | null;
  subsidiaer: Record<Kravspor, Subsidiaergrunn[]>;
  avklartVedFrafall: boolean;
  /** Varselet etter § 34.3.3 eller § 34.4 for hver kravpost i brevet som har et (`kravpostvarslene`). */
  kravpostvarsler: Record<string, Kravpostvarselet>;
  /**
   * VS-U113: for hver kravpost i et svar bare på varselet i vederlaget, betegnelsen og kravet
   * varselet for posten ble gitt i: kravversjonen selv, en tidligere versjon eller et eldre krav
   * (`varselForKravposteneISvaret`).
   */
  varseletISvaret: Record<string, { betegnelse: string; krav: string }>;
  /**
   * VS-U121: kravpostene med et standpunkt til varselet etter § 34.4 i et svar på kravet i brevet,
   * der saken ikke har noe registrert varsel for posten (`varseletForKravposten`).
   */
  utenRegistrertVarsel: readonly string[];
  /**
   * Varselet etter § 33.4, § 34.1.2 og § 34.1.3 saken har før brevet, som et registrert varsel eller et
   * tidligere krav (`varseletFoerBrevet` i utledningen). Uten det er kravet i brevet varselet.
   */
  varsletFoer: Partial<Record<'33.4' | '34.1.2' | '34.1.3', string>>;
  /** Påberopelsen vederlagskravet bygger på: i brevet, ellers gjeldende versjon før det. */
  paaberopelse: Krav | null;
  /** Elementene uten virkning (MM-U43 punkt 9): et svar blant dem gir ikke opp en innsigelse. */
  utenVirkning: readonly string[];
  /**
   * Byggherrens innsigelser mot varslene i hvert spor som står før brevet (`innsigelseneFoer` i
   * utledningen, #2750). Skrivingen gir frysingen de samme.
   */
  innsigelseneFoer: Readonly<Record<Spor, readonly InnsigelseFoer[]>>;
  /**
   * EO-U54: utsagnene en ny KOE bestrider, omtalt, med endringsordren og brevet den står i, når
   * brevet har bestridelsen (`omtaleneIBestridelsen`).
   */
  bestridelsen?: OmtaltBestridelse;
}

/** Utsagnene i bestridelsen og endringsordren de står i, omtalt i brevet med bestridelsen. */
export interface OmtaltBestridelse {
  utsagn: string[];
  endringsordre: string;
  brevet: string;
}

/** Kravet en kommando om et kommende avsnitt ikke kan uttrykke. Brevet skrives ikke. */
export class KanIkkeUttrykkes extends Error {}

/** Datoen i Oslo for et tidspunkt, eller datoen slik den er oppgitt. «2. oktober 2026». */
export function norskDato(tid: string): string {
  const dag = kalenderdag(tid);
  if (dag === null) throw new KanIkkeUttrykkes(`${tid} er ikke en dato`);
  return datoMedOrd(dag);
}

/**
 * Kunnskapsdatoen etter § 34.1.3 annet ledd som TEs opplysning, ved varselet og i svaret
 * (designdelen i samlevedtaket for varslingsdatoen, VS-U86).
 */
export const kunnskapsdatoTekst = (dato: string): string =>
  KUNNSKAPSDATOEN.oppgitt(klarOverUtgiftene(dato));

/** Kunnskapsdatoen etter § 34.1.3 som leddsetning, i brevene og meldingene (VS-U86 punkt 12). */
export const klarOverUtgiftene = (dato: string): string =>
  KUNNSKAPSDATOEN.leddsetning(norskDato(dato));

/** Et beløp i brevet er uten merverdiavgift, og teksten sier det (LV-U4 punkt 2). */
export const eksMva = (n: number) => medEksMva(kroner(n));

/** En opplysning om når et brev eller et varsel ble sendt eller mottatt. */
export const erDato = (o: Opplysning): o is Extract<Opplysning, { hva: 'sendt' | 'mottatt' }> =>
  o.hva === 'sendt' || o.hva === 'mottatt';

type Element =
  | { art: 'krav'; krav: Krav }
  | { art: 'svar'; svar: Svar }
  | { art: 'utsagn'; utsagn: Utsagn; dokument: string }
  | { art: 'standpunkt'; standpunkt: Standpunkt; svar: Svar }
  | { art: 'opplysning'; opplysning: Opplysning }
  | { art: 'dokument'; dokument: Dokument };

export { liste, opplistet, PARTEN, PARTENS, punktum, stor } from './ordlyd.ts';

/**
 * Et tidligere brev med merkingen som er frosset på det, og datoen det ble sendt: «brev
 * K201-KOE-017-03 av 2. oktober 2026» (LV-U44, oppdragsgiver 04.11 i #1570). Registrert
 * korrespondanse har ingen frosset merking ennå (LV-U45) og omtales med parten, typen og
 * datoen: «totalentreprenørens e-post av 2. oktober 2026» (LV-U45). `null` for et brev uten
 * noen av dem. `rettetSendt` er den siste rettingen av datoen før brevet (MM-U50, LV-U92). Varden omtaler
 * brevet med den samme teksten uten den, og viser rettingene ved brevet (U-5 i BF-50).
 */
export function omtalen(d: Dokument, rettetSendt?: string): string | null {
  const datoen = datoForDokumentet(d.opplysninger);
  const registrert = datoen !== undefined;
  // MM-U50, LV-U92.
  const sendt = registrert ? (rettetSendt ?? datoen.dato) : d.registrert;
  if (sendt === undefined) return null;
  if (d.merking !== null) return OMTALEN.medMerking(d.merking, norskDato(sendt));
  if (registrert && d.korrespondansetype !== null)
    return OMTALEN.registrert(d.avsender, d.korrespondansetype, norskDato(sendt));
  return null;
}

/**
 * Datoen `omtalen` bruker for et dokument der datoen er rettet (MM-U50, LV-U92): den siste
 * rettingen, i rekkefølgen i `dokumenter`, når hvert varsel og krav i dokumentet er rettet til samme
 * dato. Rettingen gjelder ett element (MM-U59 punkt 8), så et dokument med elementer som har ulike
 * datoer, omtales med datoen det ble lagt til med.
 */
export function rettedeSendedatoer(dokumenter: readonly Dokument[]): Map<string, string> {
  const siste = new Map<string, string>();
  for (const d of dokumenter)
    for (const u of d.utsagn) if (u.art === 'retting') siste.set(u.gjelder, u.dato);
  const rettet = new Map<string, string>();
  for (const d of dokumenter) {
    const datoer = new Set(
      [...d.krav.map((k) => k.id), ...d.utsagn.map((u) => u.id)].map((id) => siste.get(id))
    );
    const [dato] = datoer;
    if (datoer.size === 1 && dato !== undefined) rettet.set(d.id, dato);
  }
  return rettet;
}

/** Oppslagene teksten trenger i journalen før brevet og i brevet selv. */
export class Journalen {
  private readonly brev = new Map<string, { versjon: number; dokument: Dokument }>();
  private readonly elementer = new Map<string, Element>();
  /** Dokumentet hvert element står i. */
  private readonly iDokument = new Map<string, Dokument>();
  readonly dokumenter: Dokument[] = [];
  /** Den siste rettingen før brevet av datoen hvert dokument ble sendt (MM-U50, LV-U92). */
  private readonly rettetSendt: Map<string, string>;

  constructor(foer: Domenehendelse[], nytt: Dokument) {
    for (const h of foer) if (h.art === 'dokument') this.legg(h.dokument, h.versjon);
    this.rettetSendt = rettedeSendedatoer(this.dokumenter);
    this.legg(nytt, 0);
  }

  private legg(d: Dokument, versjon: number) {
    this.brev.set(d.id, { versjon, dokument: d });
    this.dokumenter.push(d);
    this.elementer.set(d.id, { art: 'dokument', dokument: d });
    for (const krav of d.krav) this.elementer.set(krav.id, { art: 'krav', krav });
    for (const svar of d.svar) {
      this.elementer.set(svar.id, { art: 'svar', svar });
      for (const standpunkt of svar.standpunkter)
        this.elementer.set(standpunkt.id, { art: 'standpunkt', standpunkt, svar });
    }
    for (const utsagn of d.utsagn)
      this.elementer.set(utsagn.id, { art: 'utsagn', utsagn, dokument: d.id });
    for (const opplysning of d.opplysninger)
      this.elementer.set(opplysning.id, { art: 'opplysning', opplysning });
    for (const id of this.elementer.keys()) if (!this.iDokument.has(id)) this.iDokument.set(id, d);
  }

  /** Dokumentet elementet står i, eller dokumentet selv; `undefined` når det ikke finnes. */
  dokumentMed(id: string): Dokument | undefined {
    return this.iDokument.get(id);
  }

  element(id: string): Element {
    const e = this.elementer.get(id);
    if (!e) throw new KanIkkeUttrykkes(`brevet viser til ${id}, som ikke finnes i saken`);
    return e;
  }

  /** Den rettede datoen `brevet` omtaler dokumentet med, om noen (MM-U50, LV-U92). */
  rettetSendtFor(dokument: string): string | undefined {
    return this.rettetSendt.get(dokument);
  }

  /** Et tidligere brev slik `omtalen` gir det. Kaster når brevet ikke kan omtales. */
  brevet(id: string): string {
    const b = this.brev.get(id);
    if (!b || b.versjon === 0) throw new KanIkkeUttrykkes(`${id} er ikke et tidligere brev`);
    const omtale = omtalen(b.dokument, this.rettetSendt.get(id));
    if (omtale === null)
      throw new KanIkkeUttrykkes(
        `${id} har ingen merking, fordi prosjektet hadde ingen kontraktsforkortelse da brevet ble skrevet`
      );
    return omtale;
  }

  erRegistrert(dokument: string): boolean {
    return erRegistrert(this.brev.get(dokument)!.dokument.opplysninger);
  }

  /**
   * Partens tekst for hele elementet i brevet det står i: utdypningen under elementet, som ikke har
   * punkter (LV-U70), eller i en blankett teksten med nøkkelen `noekkel`.
   */
  utdypning(element: string, dokument: string, noekkel: string): string | undefined {
    return this.brev
      .get(dokument)
      ?.dokument.brevtekst?.filter((a) => a.gjelder === element)
      .flatMap(partensTekster)
      .find((t) => t.noekkel === undefined || t.noekkel === noekkel)?.tekst;
  }

  /** VS-U20, OV-U5: brevet varselet står i, som et registrert varsel eller det første fristkravet. */
  dokumentetTil(id: string): string {
    const e = this.element(id);
    if (e.art === 'utsagn') return e.dokument;
    if (e.art === 'krav') return e.krav.dokument;
    throw new KanIkkeUttrykkes(`${id} er ikke et varsel eller et krav`);
  }

  krav(id: string): Krav {
    const e = this.element(id);
    if (e.art !== 'krav') throw new KanIkkeUttrykkes(`${id} er ikke et krav`);
    return e.krav;
  }

  svar(id: string): Svar {
    const e = this.element(id);
    if (e.art !== 'svar') throw new KanIkkeUttrykkes(`${id} er ikke et svar`);
    return e.svar;
  }
}

/** Det hver del av teksten trenger: journalen, saken før brevet og brevet selv. */
export interface Tekst {
  j: Journalen;
  saken: Saken;
  nytt: Dokument;
  /** «sak KOE-17 («<sakstittel>»)» (KA-U22, LV-U44). */
  sak: string;
}

/**
 * Et punkt i brevteksten for ett element (#1824, LV-U34): navnet på punktet i elementet, som
 * lagres som `punkt` (LV-U70), overskriften uten nummeret, eller `null` for et punkt under
 * overskriften foran og for et punkt uten overskrift, og avsnittene. Nummeret settes når hele
 * brevet er laget. Et element uten navngitte punkter blir ett avsnitt.
 */
export interface Brevpunkt {
  punkt?: string;
  overskrift: string | null;
  avsnitt: (string | Avsnittsdel)[];
  oversikt?: Oversikten;
  /** Overskriften har ikke nummer, som overskriften på svaret på hvert krav (LV-U80, LV-U34). */
  unummerert?: true;
  /** Punktet har navn parten har gitt, så «NS 8407» tas ikke bort der (#2857, KA-U79). */
  beholdNs?: true;
}

/**
 * Partens utdypning per element i brevet, for hele elementet og per punkt, med punktet som
 * nøkkel (B-13 om begrunnelsestekst, LV-U71). Appen tolker den ikke (KA-U19).
 */
export type Utdypninger = ReadonlyMap<string, Utdypning>;

/** Partens utdypning for ett element: for hele elementet, og per punkt (`Utdypninger`). */
export interface Utdypning {
  utdypning?: string;
  utdypninger?: Readonly<Record<string, string>>;
  /** Forbeholdet i et krav (KA-U82, LV-U74). */
  forbehold?: string;
}

/** KA-U52 punkt 4, LV-U56: setningen om kravversjonen et krav erstatter. */
export const kravetErstatter = (erstatter: string, j: Journalen): string =>
  kravetErstatterIBrevet(j.brevet(j.krav(erstatter).dokument));

/** Kravversjonene før `k` i sporet, eldste først. */
export function tidligere(k: Krav, j: Journalen): Krav[] {
  const ut: Krav[] = [];
  for (let id = k.erstatter; id; id = j.krav(id).erstatter) ut.unshift(j.krav(id));
  return ut;
}

/** Kravposten standpunktet gjelder (KA-U57 (c) og (d)). */
export function kravpostenI(krav: Krav, gjelder: string): Kravpost {
  const post = kravposterI(krav).find((k) => k.id === gjelder);
  if (!post) throw new KanIkkeUttrykkes(`kravet har ikke kravposten ${gjelder}`);
  return post;
}

/** Brevteksten i ett spor, som `frosset/brevtekst.ts` slår opp gjennom `BREVTEKST` (#1783). */
export interface Sporsbrevtekst {
  /** Det et svar eller en aksept gjelder, med kontraktens ord (LV-U4 punkt 4 og 6, LV-U41). */
  svaretGjelder(krav: Krav): string;
  /** Kravet (LV-U4 punkt 2–3) i punkter. */
  krav(k: Krav, t: Tekst, regler: Regelsett): Brevpunkt[];
  /**
   * Punktet partens utdypning for hele kravet står i, når den er et eget punkt sist i kravet
   * (LV-U71).
   */
  utdypningensPunkt?: { punkt: string; overskrift: string };
  /** Kravet i sporet med kontraktens ord, når kravet har et: «kravet om <…>». */
  kravetOm?: string;
  /** Innledningen i byggherrens svar, uten setningene om byggherrens forrige svar (LV-U34, LV-U41, LV-U73). */
  innledning(krav: Krav, t: Pick<Tekst, 'j'>): string;
  /** Delene i blankettform (#3161). Uten dem får hele brevet den ordinære formen. */
  blankett?: Sporsblankett;
  /** Punktene i byggherrens svar, i brevets rekkefølge (LV-U34, LV-U78). */
  temaer(krav: Krav, t: Tekst, regler: Regelsett): Tema[];
  /**
   * Punktene der hvert standpunkt er uten lag, står etter forholdets punkt og foran de andre
   * punktene, i temaenes rekkefølge innbyrdes (LV-U89, LV-U85 punkt 1 og 2).
   */
  punkteneUtenLagFoerst?: true;
  /**
   * Punktet et standpunkt i svaret står i (LV-U34, LV-U78), eller `undefined` når sporet ikke har et eget
   * punkt for det. Et standpunkt om rettidighet står da i punktet for bestemmelsen, og et annet
   * avvises (`punktetFor`).
   */
  punktet(p: Standpunkt, krav: Krav): string | undefined;
  /**
   * Innsigelsen standpunktet er, som et senere lag bygger på, med navnet og postene den rammer
   * (OV-U32, OV-U117, LV-U79), eller `null`.
   */
  vilkaaret(p: Standpunkt, krav: Krav): Vilkaar | null;
  /** Posten standpunktet gjelder, når sporet har poster (LV-U78, LV-U34, OV-U32). */
  posten?(p: Standpunkt): PostenISvaret;
  /**
   * Rettidigheten etter en bestemmelse i sporet som ikke gjelder et varsel: elementet brevet
   * standpunktets `gjelder` står i. En protest omtaler påberopelsen da med det som kom for sent,
   * ikke som for sen varsling.
   */
  rettidighetUtenVarsel?: Partial<Record<Hjemmel, (gjelder: string, j: Journalen) => string>>;
  varseletISvaret: Partial<Record<Hjemmel, string>>;
  /**
   * Følgen byggherren gjør gjeldende av at varselet etter en bestemmelse i sporet kom for sent, som
   * leddsetningen etter «byggherren gjør gjeldende at varselet kom for sent, og», med «derfor» eller
   * «derfor uansett».
   */
  foelgenAvSentVarsel?: Partial<Record<Hjemmel, (derfor: string) => string>>;
  /** Varselet uten hjemmelen, og hjemmelen, når hjemmelen står sist i parentes (V8 i brevform C). */
  varseletOgHjemmelen?: Partial<Record<Hjemmel, { varselet: string; hjemmel: string }>>;
  /**
   * Lagene står i teksten i svaret på kravet, ikke i lagslinjer (LV-U98 punkt 4, V13 i brevform C),
   * med setningen om at det ikke er grunnlag for kravet når forholdet er avslått (punkt 3).
   */
  lagITeksten?: { ikkeGrunnlag: string; saerskiltPost: string };
  /**
   * Et annet varsel standpunktet om rettidighet også gjelder, som svaret nevner i parentes etter
   * varselet (VS-U98), eller `null`.
   */
  annetVarsel?(
    p: Extract<Standpunkt, { art: 'rettidighet' }>,
    j: Journalen
  ): Extract<Utsagn, { art: 'varsel' }> | null;
  /**
   * Tabellen over beløpene i svaret (LV-U97, OV-U73). `beloepene` har laget i sporet, eller `null`
   * for et upåvirket beløp, `utregning` er utregningen i svaret, med beløpet for hver post i hvert
   * lag, og `etiketten` gir betegnelsen for et lag i sporet, eller `null` når svaret har ett lag
   * (OV-U32). `laget` gir laget i sporet for et standpunkt, eller `null` når det er upåvirket.
   */
  oversikt?(
    krav: Krav,
    beloepene: Lagbeloep[],
    utregning: Record<string, unknown>,
    standpunkter: readonly Standpunkt[],
    etiketten: (lag: number) => string | null,
    laget: (standpunkt: string) => number | null
  ): Oversikten;
}

/**
 * Posten et standpunkt i svaret gjelder: kravposten med id-en, den særskilte justeringen etter
 * § 34.1.3 annet ledd (`null`), eller hele kravet (`undefined`).
 */
export type PostenISvaret = string | null | undefined;

/** En innsigelse et senere lag bygger på: navnet i lagslinjen og postene den rammer (LV-U79, OV-U117). */
export interface Vilkaar {
  navn: string;
  rammer(post: PostenISvaret): boolean;
}

/** En innsigelse som rammer hele kravet, som innsigelsene i fristen (KA-U78). */
export const helt = (navn: string): Vilkaar => ({ navn, rammer: () => true });

/**
 * Elementet er et varsel som står alene (VS-U79), slik utledningen leser det
 * (`erSvarPaaVarselet` i `utledning/utled.ts`). Et svar på et annet utsagn gjør saken ikke forstått.
 */
export function erVarselet(id: string, j: Journalen): boolean {
  const e = j.element(id);
  return e.art === 'utsagn' && e.utsagn.art === 'varsel';
}

/** Svaret gjelder et varsel som står alene (VS-U79), eller bare varselet i kravet (VS-U96 punkt 38). */
export const erSvarPaaVarselet = (
  s: Pick<Svar, 'gjelder' | 'bareVarselet'>,
  j: Journalen
): boolean => s.bareVarselet || erVarselet(s.gjelder, j);

/**
 * Brevet med byggherrens innsigelse mot varselet standpunktet `p` i det nye brevet gjelder, fra et
 * svar før brevet, som standpunktet gjentar eller gir opp (LV-U4 punkt 5), eller `undefined`.
 * Innsigelsen står i `saken.innsigelseneFoer` for sporet svaret er i.
 */
export function innsigelsenFoer(
  p: Extract<Standpunkt, { art: 'rettidighet' }>,
  { saken, nytt }: Pick<Tekst, 'saken' | 'nytt'>
): string | undefined {
  const svaret = nytt.svar.find((s) => s.standpunkter.some((q) => q.id === p.id));
  if (!svaret) throw new KanIkkeUttrykkes(`standpunktet ${p.id} står ikke i brevet`);
  return saken.innsigelseneFoer[svaret.spor].find(
    (x) => x.gjelder === p.gjelder && x.hjemmel === p.hjemmel
  )?.dokument;
}

/**
 * VS-U108: standpunktet om at varselet kom i tide, står ikke i brevet når byggherren ikke har
 * påberopt at det kom for sent før. Svaret på forespørselen etter § 33.6.2 er ikke et varsel,
 * etter § 34.4 er «i tide» at byggherren gir opp innsigelsen (VS-U63). Det gjelder også svaret bare
 * på varselet (VS-U110).
 */
export function utelates(
  p: Extract<Standpunkt, { art: 'rettidighet' }>,
  t: Pick<Tekst, 'saken' | 'nytt'>
): boolean {
  if (!p.iTide || !erVarselhjemmel(p.hjemmel) || p.hjemmel === '34.4') return false;
  return !innsigelsenFoer(p, t);
}

/** Svaret på forholdet i brevet, eller gjeldende svar før brevet (A2, OV-U32). */
export function svaretPaaForholdet({ j, saken, nytt }: Pick<Tekst, 'j' | 'saken' | 'nytt'>) {
  return (
    nytt.svar.find((x) => x.spor === 'forhold') ??
    (saken.svarPaaPaaberopelsen ? j.svar(saken.svarPaaPaaberopelsen) : undefined)
  );
}

/**
 * GR-U26 og GR-U34: byggherren svarer på vederlag eller frist uten å ha svart på gjeldende
 * versjon av forholdet, i brevet eller før det, og forholdet er ikke avklart ved frafall (GR-U23).
 */
export function forholdetErUbesvart(
  s: Svar,
  { saken, nytt }: Pick<Tekst, 'saken' | 'nytt'>
): boolean {
  return (
    erKravspor(s.spor) &&
    forbeholdetGjelder(nytt.svar, saken.svarPaaPaaberopelsen !== null, saken.avklartVedFrafall)
  );
}

/** Et tema i byggherrens svar: punktet og overskriften (LV-U34). */
export interface Tema {
  punkt: string;
  overskrift: string | null;
}

/** Tabellen over beløpene i svaret (LV-U97, OV-U73) med nøklene til postene (`Avsnitt.poster`). */
export interface Oversikten {
  rader: string[][];
  poster: string[];
}

/**
 * Posten og laget for et beløp byggherren godkjenner, til tabellen over beløpene (LV-U97). Beløpet
 * står i utregningen i svaret.
 */
export interface Lagbeloep {
  post: string;
  plass: number | null;
}

/** Brevteksten i et spor med krav om vederlag eller frist. */
export interface Kravsporsbrevtekst extends Sporsbrevtekst {
  kravetOm: string;
  /** Det TE er enig i når aksepten ikke gjelder standpunktet til forholdet (GR-U7, LV-U41). */
  enigI: string;
  /** Det som identifiserer kravet i trekket (KA-U22). */
  trukket(krav: Krav): string;
}

/** Standpunktet i hver art. */
export type StandpunktIArt = { [K in Standpunktsart]: Extract<Standpunkt, { art: K }> };

/** Teksten for standpunktet i en art som bare ett spor har, med kravet, svaret og journalen (#1783). */
export type Standpunktstekster<A extends Standpunktsart> = {
  [K in A]: (p: StandpunktIArt[K], krav: Krav, svar: Svar, j: Journalen) => string;
};

/** Brevet kan ikke sendes fra appen slik saken står, og kommandoen avvises med `regel`. */
export class BrevetAvvises extends Error {
  readonly regel: string;
  constructor(regel: string, melding: string) {
    super(melding);
    this.regel = regel;
  }
}

/**
 * Kommandoen har en utdypning for et punkt brevet ikke har, eller to for samme punkt (LV-U71).
 * Kommandoen avvises som `UGYLDIG_FORM`, så teksten ikke forsvinner fra brevet.
 */
export class UtdypningUtenPunkt extends Error {}

/**
 * Rettingen av datoen for det tidligere varselet (LV-U83, MM-U63), om omtalen av brevet har den
 * rettede datoen (LV-U92), så datoen bare står der, og om brevet ligger ved det nye (VS-U51).
 */
export function varseletFoer(
  varsel: string,
  { j, saken, nytt }: Pick<Tekst, 'j' | 'saken' | 'nytt'>
) {
  const vedlagte = new Set(nytt.dokumentasjon.map((v) => v.vedlegg_id));
  const dokumentet = j.dokumentMed(varsel)?.dokumentasjon ?? [];
  const rettet = saken.rettetDato[varsel];
  return {
    rettet,
    iOmtalen: !!rettet && j.rettetSendtFor(j.dokumentetTil(varsel)) === rettet.dato,
    vedlagt: dokumentet.length > 0 && dokumentet.every((v) => vedlagte.has(v.vedlegg_id)),
  };
}

/**
 * Varselet gitt før kravet: «… ble gitt i» brevet det står i (VS-U55). Ligger dokumentet ved
 * kravet, er det lagt til i kravskjemaet, og brevet sier at det er vedlagt (VS-U51, VS-U53, #2857).
 * Ordlyden er design (U-14 i BF-14), og partene skrives fullt ut (`docs/sprak.md`, #1532).
 */
export function gitt(varsel: string, om: string, t: Pick<Tekst, 'j' | 'saken' | 'nytt'>): string {
  const { j } = t;
  const brevet = j.brevet(j.dokumentetTil(varsel));
  // VS-U96 punkt 27, VS-U105: beskrivelsen skiller varslene etter samme bestemmelse i samme brev.
  const e = j.element(varsel);
  const hva =
    e.art === 'utsagn' && e.utsagn.art === 'varsel'
      ? `${om}${medBeskrivelsen(e.utsagn.hjemmel, e.utsagn.arbeid)}`
      : om;
  const { rettet, iOmtalen, vedlagt } = varseletFoer(varsel, t);
  const gitt = VARSELET_GITT.gittI(iOmtalen && rettet ? j.brevet(rettet.dokument) : undefined);
  const etter =
    rettet && !iOmtalen
      ? VARSELET_GITT.rettet(j.brevet(rettet.dokument), norskDato(rettet.dato))
      : '';
  return vedlagt
    ? VARSELET_GITT.vedlagt(hva, gitt, brevet, etter)
    : VARSELET_GITT.iBrevet(hva, gitt, brevet, etter);
}
