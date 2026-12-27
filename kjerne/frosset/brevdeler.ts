import {
  vederlagsvarsleneI,
  erKravetSelv,
  svaretGjelderEtVarsel,
} from '../spor/vederlag/format.ts';
/**
 * Byggeklossene i brevteksten (#1783): journalen teksten slår opp i, saken før brevet, datoen
 * og beløpet med ordene i brevet og setningene teksten i flere spor deler. `frosset/brevtekst.ts`
 * og teksten i sporene (`kjerne/spor/<spor>/tekst.ts`) bygger på dem.
 */

import { kravMedVarselendringer } from '../format/varselendringer.ts';
import { partensTekster } from '../format/blanketten.ts';
import { kalenderdag } from '../format/leser.ts';
import { forbeholdetGjelder, type Subsidiaergrunn } from '../regler/forhold.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { kroner } from './tekst.ts';
import { datoMedOrd, KUNNSKAPSDATOEN, medEksMva, OMTALEN } from './ordlyd.ts';
import { erKravpostvarselhjemmel, erKravspor, erVarselhjemmel } from '../typer.ts';
import type {
  BestridtUtsagn,
  Dokument,
  Domenehendelse,
  Krav,
  LagtTil,
  Kravpost,
  VarselOmVederlaget,
  Kravspor,
  Hjemmel,
  Sakskode,
  Standpunkt,
  Standpunktsart,
  Svar,
  Utsagn,
} from '../typer.ts';
import type { OppgittDato } from '../spor/forhold/format.ts';
import type { Sporsblankett } from './blankettdeler.ts';
import type { InnsigelseFoer, InnsigelseneISporene, UavklartFoer } from './standpunkt.ts';

/** Kravposten og varselet svaret gjelder. `krav` er kravet eller varselet det står i, eller dokumentet når `sendt` er oppgitt. */
export interface VarseletISvaret {
  betegnelse: string;
  krav: string;
  /** Datoen totalentreprenøren har oppgitt for varselet i dokumentet. */
  sendt?: string;
}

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
  /** TEs siste opplysning om kunnskapsdatoen før brevet for hvert varsel etter § 34.1.3 (`sisteKunnskapsdato`). */
  kunnskapsdatoer: Record<string, { dato: string; dokument: string }>;
  /** Tom også når totalentreprenøren har godtatt standpunktet til forholdet (LV-U84 punkt 17). */
  subsidiaer: Record<Kravspor, Subsidiaergrunn[]>;
  avklartVedFrafall: boolean;
  /**
   * VS-U113, BL-14: for hver kravpost i svaret på vederlaget, betegnelsen og det varselet for posten
   * ble gitt i: kravversjonen selv, en tidligere versjon, eller et eget varsel
   * (`varselForKravposteneISvaret`).
   */
  varseletISvaret: Record<string, VarseletISvaret>;
  /**
   * Varselet etter § 33.4 og § 34.1.2 saken har før brevet, som et eget varsel eller et
   * tidligere krav (`varseletFoerBrevet` i utledningen). Uten det er kravet i brevet varselet.
   */
  varsletFoer: { '33.4'?: string; '34.1.2'?: Pick<VarselOmVederlaget, 'id' | 'henvisning'> };
  /** Påberopelsen vederlagskravet bygger på: i brevet, ellers gjeldende versjon før det. */
  paaberopelse: Krav | null;
  /** ID-en til det gjeldende kravet i hvert spor før brevet, eller `null`. */
  gjeldendeKrav: Record<Kravspor, string | null>;
  /**
   * ID-ene til standpunktene i svar på et varsel for seg, der byggherren har hatt en innsigelse mot varselet i et brev
   * før (`harHattInnsigelseMotVarselet` i utledningen, VS-U146 punkt 16).
   */
  harHattInnsigelse: readonly string[];
  /**
   * Byggherrens innsigelser mot varslene i hvert spor som står før brevet (`innsigelseneISporene` i
   * utledningen, #2750). Skrivingen gir frysingen de samme.
   */
  innsigelseneFoer: InnsigelseneISporene;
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

type Element =
  | { art: 'krav'; krav: Krav }
  | { art: 'svar'; svar: Svar }
  | { art: 'utsagn'; utsagn: Utsagn; dokument: string }
  | { art: 'standpunkt'; standpunkt: Standpunkt; svar: Svar }
  | { art: 'dokument'; dokument: Dokument };

export { liste, opplistet, PARTEN, PARTENS, punktum, stor } from './ordlyd.ts';

/**
 * Et tidligere brev med merkingen som er frosset på det, og datoen det ble sendt: «brev
 * K201-KOE-017-03 av 2. oktober 2026» (LV-U44, oppdragsgiver 04.11 i #1570). `null` for et brev uten
 * merking.
 */
export const omtalen = (d: Pick<Dokument, 'merking' | 'registrert'>): string | null =>
  d.merking === null ? null : OMTALEN.medMerking(d.merking, norskDato(d.registrert));

/**
 * Et dokument med parten som har sagt det, typen og datoen: «totalentreprenørens e-post av 2. oktober
 * 2026» (LV-U45). Har begge partene sagt noe i det, nevnes ingen av dem.
 */
export function omtalenAvDokumentet(
  d: Pick<LagtTil, 'innhold' | 'korrespondansetype' | 'sendt'>
): string {
  const [avsender, ...andre] = new Set(d.innhold.map((p) => p.avsender));
  return OMTALEN.registrert(
    andre.length ? null : avsender,
    d.korrespondansetype,
    norskDato(d.sendt)
  );
}

/** Oppslagene teksten trenger i journalen før brevet og i brevet selv. */
export class Journalen {
  private readonly brev = new Map<string, { versjon: number; dokument: Dokument }>();
  private readonly elementer = new Map<string, Element>();
  /** Dokumentet hvert element står i. */
  private readonly iDokument = new Map<string, Dokument>();
  readonly dokumenter: Dokument[] = [];
  private readonly lagtTil = new Map<string, LagtTil>();

  constructor(foer: Domenehendelse[], nytt: Dokument) {
    for (const h of foer) {
      if (h.art === 'dokument') this.legg(h.dokument, h.versjon);
      if (h.art === 'lagt_til') this.lagtTil.set(h.id, h.lagtTil);
    }
    this.legg(nytt, 0);
  }

  private legg(d: Dokument, versjon: number) {
    this.brev.set(d.id, { versjon, dokument: d });
    this.dokumenter.push(d);
    this.elementer.set(d.id, { art: 'dokument', dokument: d });
    for (const krav of d.krav) this.elementer.set(krav.id, { art: 'krav', krav });
    for (const v of vederlagsvarsleneI(d))
      if (v.hjemmel !== '34.1.2' && erKravetSelv(v, d.id))
        this.elementer.set(v.id, {
          art: 'utsagn',
          utsagn: {
            art: 'varsel',
            id: v.id,
            hjemmel: v.hjemmel,
            dokument: d.id,
            ...(v.gjelder ? { gjelder: v.gjelder } : {}),
            ...(v.utgifter ? { utgifter: v.utgifter } : {}),
          },
          dokument: d.id,
        });
    for (const svar of d.svar) {
      this.elementer.set(svar.id, { art: 'svar', svar });
      for (const standpunkt of svar.standpunkter)
        this.elementer.set(standpunkt.id, { art: 'standpunkt', standpunkt, svar });
    }
    for (const utsagn of d.utsagn)
      this.elementer.set(utsagn.id, { art: 'utsagn', utsagn, dokument: d.id });
    for (const id of this.elementer.keys()) if (!this.iDokument.has(id)) this.iDokument.set(id, d);
  }

  /** Utsagnene i endringsordren saken bestrider (EO-U54), eller ingen. */
  get bestridt(): BestridtUtsagn[] {
    return this.dokumenter.flatMap((d) =>
      d.utsagn.flatMap((u) => (u.art === 'bestridelse_av_utsagn' ? u.utsagn : []))
    );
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

  /** Utgiftene i varselet i et dokument parten har lagt til. */
  utgifteneIDokumentet(dokument: string, varsel: string) {
    return this.lagtTil.get(dokument)?.innhold.find((p) => p.varsel_id === varsel)?.utgifter;
  }

  /** Et tidligere brev eller et dokument slik `omtalen` gir det. Kaster når det ikke kan omtales. */
  brevet(id: string, sendt?: string): string {
    const lagtTil = this.lagtTil.get(id);
    if (lagtTil) return omtalenAvDokumentet(sendt === undefined ? lagtTil : { ...lagtTil, sendt });
    const b = this.brev.get(id);
    if (!b || b.versjon === 0) throw new KanIkkeUttrykkes(`${id} er ikke et tidligere brev`);
    const omtale = omtalen(b.dokument);
    if (omtale === null)
      throw new KanIkkeUttrykkes(
        `${id} har ingen merking, fordi prosjektet hadde ingen kontraktsforkortelse da brevet ble skrevet`
      );
    return omtale;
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

  /** VS-U20, OV-U5: brevet varselet står i, som et eget varsel eller det første fristkravet. */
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
  /** Kravet i sporet med kontraktens ord, når kravet har et: «kravet om <…>». */
  kravetOm?: string;
  /** Delene i blankettform (#3161). */
  blankett: Sporsblankett;
  varseletISvaret: Partial<Record<Hjemmel, string>>;
}

/** Kravposten et standpunkt i svaret gjelder, eller `undefined` når det gjelder hele kravet. */
export type PostenISvaret = string | undefined;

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
  s: Pick<Svar, 'gjelder' | 'bareVarselet'> & Partial<Pick<Svar, 'spor' | 'standpunkter'>>,
  j: Journalen
): boolean =>
  s.bareVarselet ||
  erVarselet(s.gjelder, j) ||
  (s.spor === 'vederlag' &&
    !!s.standpunkter &&
    svaretGjelderEtVarsel({ standpunkter: s.standpunkter }));

/**
 * Brevet med byggherrens innsigelse mot varselet standpunktet `p` i det nye brevet gjelder, fra et
 * svar før brevet, som standpunktet gjentar eller gir opp (LV-U4 punkt 5), eller sier om også gjelder
 * kravposten (`gjelderAnnenKravpost`), eller `undefined`. Innsigelsen står i `saken.innsigelseneFoer` for
 * sporet svaret er i.
 */
export function innsigelsenFoer(
  p: Extract<Standpunkt, { art: 'rettidighet' | 'spesifisering' }>,
  { saken, nytt, j }: Pick<Tekst, 'saken' | 'nytt'> & Partial<Pick<Tekst, 'j'>>
): string | undefined {
  const svaret = nytt.svar.find((s) => s.standpunkter.some((q) => q.id === p.id));
  if (!svaret) throw new KanIkkeUttrykkes(`standpunktet ${p.id} står ikke i brevet`);
  const mulige = [
    ...saken.innsigelseneFoer[svaret.spor],
    ...saken.innsigelseneFoer.uavklart,
  ].filter((x) => x.gjelder === p.gjelder && x.hjemmel === p.hjemmel);
  if (svaret.spor !== 'vederlag' || p.art !== 'rettidighet' || !p.motVarslene?.length || !j)
    return mulige[0]?.dokument;
  const staar = innsigelseneMotVarslene(p, { nytt, j });
  return p.motVarslene.map((v) => staar.get(v)).find((d) => d !== undefined);
}

/**
 * Innsigelsene etter bestemmelsen i `p` som står før brevet, etter varselet de gjelder, med brevet hver først ble
 * gitt i. Et svar uten innsigelsen for en annen kravpost endrer dem ikke. Er innsigelsen frafalt for kravposten i `p`,
 * regnes bare det som er gitt etter det (VS-U146 punkt 13).
 */
export function innsigelseneMotVarslene(
  p: Extract<Standpunkt, { art: 'rettidighet' }>,
  { nytt, j }: Pick<Tekst, 'nytt' | 'j'>
): Map<string, string> {
  const staar = new Map<string, string>();
  for (const [i, d] of j.dokumenter.entries()) {
    if (d.id === nytt.id) break;
    for (const s of d.svar.filter((s) => s.spor === 'vederlag')) {
      const element = j.element(s.gjelder);
      const krav =
        element.art === 'krav'
          ? kravMedVarselendringer(element.krav, j.dokumenter.slice(0, i))
          : null;
      const uttalelsene = s.standpunkter.flatMap((q) => {
        if (q.art !== 'rettidighet' || q.hjemmel !== p.hjemmel) return [];
        const iPosten = krav
          ? (kravposterI(krav).find((k) => k.id === q.gjelder)?.varsler ?? [])
              .filter((v) => v.hjemmel === q.hjemmel)
              .map((v) => v.id)
          : [q.gjelder];
        return [
          {
            varslene: q.iTide ? [] : (q.motVarslene ?? iPosten),
            frafalt:
              krav && q.gjelder !== p.gjelder
                ? []
                : iPosten.filter((v) => q.iTide || (q.motVarslene && !q.motVarslene.includes(v))),
          },
        ];
      });
      const frafalt = new Set(uttalelsene.flatMap((x) => x.frafalt));
      for (const v of frafalt) staar.delete(v);
      for (const v of uttalelsene.flatMap((x) => x.varslene))
        if (!frafalt.has(v) && !staar.has(v)) staar.set(v, d.id);
    }
  }
  return staar;
}

/**
 * VS-U137 punkt 12: standpunktet `p` sier om innsigelsen for en annen kravpost også gjelder denne, så «i
 * tide» er ikke at byggherren gir den opp.
 */
export const gjelderAnnenKravpost = (
  p: Extract<Standpunkt, { art: 'rettidighet' | 'spesifisering' }>,
  uavklart: readonly InnsigelseFoer[]
): boolean =>
  p.art === 'rettidighet' &&
  (p.hjemmel === '34.1.3' || erKravpostvarselhjemmel(p.hjemmel)) &&
  uavklart.some((x) => x.gjelder === p.gjelder && x.hjemmel === p.hjemmel);

/** Kravposten i standpunktet `p` viser til et annet varsel enn det innsigelsen i `uavklart` gjelder. */
export const gjelderAnnetVarsel = (
  p: Extract<Standpunkt, { art: 'rettidighet' }>,
  uavklart: readonly UavklartFoer[]
): boolean =>
  uavklart.some(
    (x) => x.gjelder === p.gjelder && x.hjemmel === p.hjemmel && x.annetVarsel !== null
  );

/**
 * VS-U108: standpunktet om at varselet kom i tide, står ikke i brevet når byggherren ikke har
 * påberopt at det kom for sent før. Det gjelder også antall dager etter § 33.6.1 og svaret
 * bare på varselet (VS-U110). Er innsigelsen alt gitt opp, sier svaret bare på varselet at byggherren ikke har
 * noen (VS-U146 punkt 12 og 16). Svaret på forespørselen etter § 33.6.2 er ikke et varsel.
 */
export function utelates(
  p: Extract<Standpunkt, { art: 'rettidighet' | 'spesifisering' }>,
  t: Pick<Tekst, 'saken' | 'nytt'> & Partial<Pick<Tekst, 'j'>>
): boolean {
  if (!p.iTide) return false;
  if (p.art === 'rettidighet' && !erVarselhjemmel(p.hjemmel)) return false;
  const s = t.nytt.svar.find((s) => s.standpunkter.some((q) => q.id === p.id));
  if (s && t.j && erSvarPaaVarselet(s, t.j)) return !t.saken.harHattInnsigelse.includes(p.id);
  return !innsigelsenFoer(p, t);
}

/**
 * Nøkkelen i `Saken.varseletISvaret`: kravposten, og for varselet etter § 34.1.3 også bestemmelsen, for
 * en særskilt kravpost kan ha et varsel til (OV-U152).
 */
export const varselnoekkelen = (post: string, hjemmel: Hjemmel): string =>
  hjemmel === '34.1.3' ? `${post} ${hjemmel}` : post;

/**
 * BL-14, #3209: varselet for kravposten som innsigelsen `p` i svaret `s` gjelder, når det står i et
 * annet brev enn kravet svaret gjelder, ellers `null`. Hodet, Deres ref. og teksten leser det herfra.
 */
export function varseletIEtAnnetBrev(
  p: Standpunkt,
  s: Pick<Svar, 'gjelder' | 'bareVarselet'>,
  { j, saken }: Pick<Tekst, 'j' | 'saken'>
): string | null {
  if (p.art !== 'rettidighet' || p.iTide || s.bareVarselet) return null;
  const { krav: varselet, sendt } =
    saken.varseletISvaret[varselnoekkelen(p.gjelder, p.hjemmel)] ?? {};
  return varselet !== undefined &&
    sendt === undefined &&
    j.dokumentetTil(varselet) !== j.dokumentetTil(s.gjelder)
    ? varselet
    : null;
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

/** Brevet med det tidligere varselet ligger ved det nye brevet (VS-U51). */
export function varseletErVedlagt(varsel: string, { j, nytt }: Pick<Tekst, 'j' | 'nytt'>): boolean {
  const vedlagte = new Set(nytt.dokumentasjon.map((v) => v.vedlegg_id));
  const filene = j.dokumentMed(varsel)?.dokumentasjon ?? [];
  return filene.length > 0 && filene.every((v) => vedlagte.has(v.vedlegg_id));
}
