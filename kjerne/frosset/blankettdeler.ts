/**
 * Byggeklossene for et brev i blankettform (#3161, #3168): delene sporene gir, og byggeren som gir
 * dem brevhenvisninger med kilde (BL-20), partens begrunnelser (BL-8) og henvisninger til andre
 * deler (BL-17). `frosset/blankett.ts` setter delene sammen til brevet. Reglene for formen, BL-1 til
 * BL-27, står i `docs/design/prototyper/brevblankett.md`.
 */

import { SAMMENDRAGET } from '../format/blanketten.ts';
import { laastMedOppbygning } from '../format/brevet.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import {
  type Avsnitt,
  type Blankettledd,
  type Blankettradrute,
  type Blankettrute,
  erKravspor,
  type Krav,
  type FoerstGitt,
  type MenerOmVarselet,
  type Svar,
  type Utsagn,
} from '../typer.ts';
import {
  innsigelsenFoer,
  KanIkkeUttrykkes,
  norskDato,
  type StandpunktIArt,
  type Tekst,
  utelates,
  type Utdypning,
  type Utdypninger,
  UtdypningUtenPunkt,
} from './brevdeler.ts';
import { BLANKETTENS_ORDLYD as ORD, liste, medHardeMellomrom, skillet, stor } from './ordlyd.ts';
import type { Innsigelseskilde } from './standpunkt.ts';
import { AKSEPTFRISTEN } from './tekst.ts';

/** En setning der ordene står mellom leddene som ikke er ren tekst. */
export type Setning = readonly (string | Blankettledd)[];

/** Leddene i en setning. */
export const ledd = (...setning: Setning): Blankettledd[] =>
  setning.flatMap((x): Blankettledd[] =>
    typeof x !== 'string' ? [x] : x === '' ? [] : [{ art: 'tekst', tekst: x }]
  );

/** Leddene i en setning som er partens standpunkt (BL-2). */
export const standpunktsledd = (...setning: Setning): Blankettledd[] =>
  ledd(...setning).map((l) => ({ ...l, standpunkt: true }));

export const felt = (
  tekst: Blankettledd[],
  ledetekst?: string,
  tillegg?: string
): Extract<Blankettradrute, { art: 'felt' }> => ({
  art: 'felt',
  ...(ledetekst === undefined ? {} : { ledetekst }),
  ...(tillegg === undefined ? {} : { tillegg }),
  tekst,
});

/** Delen avsnittet med `punkt` i elementet `gjelder` står i. */
export interface Delnavn {
  gjelder: string;
  punkt: string;
}

/**
 * Det som må være riktig for at de neste delene skal gjelde (BL-3, BL-4, BL-27, LV-U107): `foer`,
 * henvisningen til delen og `etter` som ledd etter «bare dersom», og `hvis` etter «hvis» i en
 * kolonne, fotnote eller tallrad.
 */
export interface Forutsetning {
  del: Delnavn;
  foer: string;
  etter?: string;
  hvis: string;
}

/**
 * Ett avsnitt i blanketten. Uten `overskrift` fortsetter det delen foran. En begrunnelse som ikke
 * gjelder en kravpost eller en frist, står i sitt eget avsnitt, med `punkt` som nøkkel, så skjemaet
 * finner feltet for den (`punkteneMedBegrunnelse`).
 */
export interface Blankettdel extends Delnavn {
  overskrift?: string;
  ruter: Blankettrute[];
  /** Avsnittet er en innsigelse mot hele kravet: det som må være riktig for delene etter den. */
  innsigelse?: Forutsetning;
  /** Felles vilkår for beløpene når forholdet er omstridt (#3631). */
  vilkaarForBeloep?: string;
  /** Ingen innsigelse rammer standpunktet, så delen står ikke under noen forutsetning (LV-U107). */
  ubetinget?: true;
  /**
   * Raden for delen i sammendraget (BL-11), i første del av hvert krav og svar. `blankett.ts` avgjør
   * om brevet har sammendraget. `svar` står i byggherrens svar.
   */
  sammendrag?: { krav: Blankettledd[]; svar?: Blankettledd[] };
}

/**
 * Det ett spor gir blanketten. En funksjon som mangler eller gir `null`, betyr at sporet ikke har
 * blankettform for elementet, og da har brevet ikke blankettform.
 */
export interface Sporsblankett {
  /** Kravet, uten «Forholdet» og «Forbehold», som er felles. */
  krav?(k: Krav, b: Blankettbygger): Blankettdel[] | null;
  /** Svaret, uten «Forholdet», «Forbehold», akseptfristen og forutsetningene, som er felles. */
  svar?(s: Svar, b: Blankettbygger): Blankettdel[] | null;
  /** Varselet, forespørselen eller svaret på den. */
  utsagn?(u: Utsagn, b: Blankettbygger): Blankettdel[] | null;
  /** Kravet står uten delen «Forholdet», som svaret på forespørselen i eksempel 12 A. */
  utenForholdet?(k: Krav, b: Blankettbygger): boolean;
}

type Rettidighet = StandpunktIArt['rettidighet'];
/** Et standpunkt som kan være en innsigelse: rettidigheten, eller kravet om antall dager (§ 33.6.1). */
type Innsigelse = Rettidighet | StandpunktIArt['spesifisering'];
export type Brevhenvisning = Extract<Blankettledd, { art: 'brevhenvisning' }>;

type Forutsetningsrute = Extract<Blankettrute, { art: 'forutsetning' }>;

const noekkelen = ({ gjelder, punkt }: Delnavn) => `${gjelder} ${punkt}`;

type Utdypningsrute = Extract<Blankettrute, { art: 'utdypning' }>;
const erUtdypningen = (verdi: object): verdi is Utdypningsrute =>
  'art' in verdi && verdi.art === 'utdypning';

/** Løsningens ord med harde mellomrom. Partens egen tekst står som den er skrevet. */
function medHarde<T>(verdi: T): T {
  if (typeof verdi === 'string') return medHardeMellomrom(verdi) as T;
  if (Array.isArray(verdi)) return verdi.map(medHarde) as T;
  if (verdi === null || typeof verdi !== 'object') return verdi;
  if (erUtdypningen(verdi))
    return {
      ...verdi,
      ledetekst: medHardeMellomrom(verdi.ledetekst),
      tekster: verdi.tekster.map((t) => ({ ...medHarde(t), tekst: t.tekst })),
    };
  return Object.fromEntries(
    Object.entries(verdi).map(([felt, v]) => [felt, medHarde(v as unknown)])
  ) as T;
}

/** Brevet mens det bygges. Delnumrene settes når alle delene er kjent (`avsnittene`). */
export class Blankettbygger {
  readonly t: Tekst;
  readonly regler: Regelsett;
  /** Forutsetningene fra byggherrens svar på forholdet, i dette brevet eller et tidligere. */
  readonly forholdet: Forutsetning[] = [];
  private readonly hele = new Map<string, string>();
  private readonly perPunkt = new Map<string, Map<string, string>>();
  private readonly delhenvisninger: {
    ledd: Extract<Blankettledd, { art: 'delhenvisning' }>;
    del: Delnavn;
  }[] = [];
  private readonly forutsetninger: {
    rute: Forutsetningsrute;
    deler: Delnavn[];
    tekst: (numrene: number[]) => Blankettledd[];
  }[] = [];

  constructor(t: Tekst, regler: Regelsett, utdypninger: Utdypninger) {
    this.t = t;
    this.regler = regler;
    for (const [gjelder, u] of utdypninger) this.leggTil(gjelder, u);
  }

  private leggTil(gjelder: string, { utdypning, utdypninger }: Utdypning) {
    if (utdypning) this.hele.set(gjelder, utdypning);
    this.perPunkt.set(
      gjelder,
      new Map(Object.entries(utdypninger ?? {}).filter(([, tekst]) => tekst))
    );
  }

  /** BL-18: Flere varsler deler overskriften på det første. */
  varseloverskrift(id: string, enkeltvarsel: string): string | undefined {
    const { utsagn } = this.t.nytt;
    if (utsagn.find((u) => u.art === 'varsel')?.id !== id) return undefined;
    return utsagn.some((u) => u.art === 'varsel' && u.id !== id) ? ORD.varslene : enkeltvarsel;
  }

  /** Henvisningen til en del i brevet, som «1» i «del 1». */
  delen(del: Delnavn): Blankettledd {
    const l = { art: 'delhenvisning' as const, del: 0 };
    this.delhenvisninger.push({ ledd: l, del });
    return l;
  }

  /**
   * Henvisningen til brevet `dokument`, og til `element` i det når den gjelder et krav, et svar eller
   * et standpunkt. «brev 2 av <dato>» når nummeret er entydig i saken, ellers den fulle omtalen
   * (BL-20). `erklaering` bare når parten uttrykkelig fastholder eller endrer standpunktet (BL-19).
   */
  brevet(
    dokument: string,
    element?: string,
    {
      erklaering,
      storForbokstav = false,
      sendt,
    }: {
      erklaering?: Brevhenvisning['erklaering'];
      storForbokstav?: boolean;
      /** Datoen parten oppga for et dokument, når den er en annen enn i dokumentet. */
      sendt?: string;
    } = {}
  ): Brevhenvisning {
    const { j, nytt } = this.t;
    // Et dokument en part har lagt til, er ikke et brev og har ikke nummer. Da gjelder omtalen.
    const d = j.dokumentMed(dokument);
    const nummer = d?.brevnummer ?? null;
    const entydig =
      nummer !== null &&
      j.dokumenter.filter((x) => x.id !== nytt.id && x.brevnummer === nummer).length === 1;
    const tekst = entydig
      ? ORD.brevet(nummer, norskDato(d!.registrert))
      : j.brevet(dokument, sendt);
    return {
      art: 'brevhenvisning',
      tekst: storForbokstav ? stor(tekst) : tekst,
      kilde: { dokument, ...(element === undefined ? {} : { element }) },
      ...(erklaering ? { erklaering } : {}),
    };
  }

  /** Brevet elementet `id` (et krav, et svar eller et varsel) står i. */
  brevetMed(id: string, valg?: Parameters<Blankettbygger['brevet']>[2]): Brevhenvisning {
    const d = this.t.j.dokumentMed(id);
    if (!d) throw new KanIkkeUttrykkes(`brevet viser til ${id}, som ikke finnes i saken`);
    return this.brevet(
      d.id,
      id === d.id
        ? undefined
        : d.utsagn.some((x) => x.id === id) ||
            d.krav.some((x) => x.id === id) ||
            d.svar.some((x) => x.id === id || x.standpunkter.some((p) => p.id === id))
          ? id
          : undefined,
      valg
    );
  }

  /** Kilden kan også være et innlegg eller et dokument uten brevnummer (VS-U146 punkt 13). */
  foerstGitt(sted: FoerstGitt): Brevhenvisning {
    const svar = this.t.j.dokumentMed(sted.hendelse)?.svar.find((s) => s.id === sted.element);
    const punkt = svar?.standpunkter.find(
      (p) =>
        p.art === 'rettidighet' &&
        p.foerstGitt?.some(
          (x) => x.hendelse === sted.hendelse && x.varsel === sted.varsel && x.post === sted.post
        )
    );
    return this.brevet(sted.hendelse, punkt?.id ?? sted.element, { sendt: sted.dato });
  }

  kilder(p: Pick<Innsigelse, 'hjemmel'>) {
    return this.t.saken.innsigelseneFoer.kilder.filter((x) => x.hjemmel === p.hjemmel);
  }

  /**
   * Brevet byggherren først gjorde gjeldende innsigelsen `p` gjentar eller gir opp, eller `null`.
   * Kilden er innsigelsen når brevet har én mot det samme varselet, ellers bare brevet.
   */
  innsigelsen(p: Innsigelse): Brevhenvisning | null {
    if (p.art === 'rettidighet' && p.foerstGitt) {
      const sted = p.foerstGitt.find((x) => x.hendelse !== this.t.nytt.id);
      return sted ? this.foerstGitt(sted) : null;
    }
    const dokument = innsigelsenFoer(p, this.t)?.dokument;
    return dokument ? this.innsigelsenI(dokument, p) : null;
  }

  /** `dokument` med innsigelsen som svarer til `p`, når brevet har bare én. */
  innsigelsenI(dokument: string, p: Innsigelse): Brevhenvisning {
    const kilden = this.innsigelseneI(dokument, p);
    return this.brevet(dokument, kilden.length === 1 ? kilden[0]!.id : undefined);
  }

  /** Innsigelsene i `dokument` som svarer til `p`: mot det samme varselet, eller ellers etter samme bestemmelse. */
  private innsigelseneI(dokument: string, p: Innsigelse): Innsigelse[] {
    const like = this.t.j
      .dokumentMed(dokument)!
      .svar.flatMap((s) => s.standpunkter)
      .filter((q): q is Innsigelse => q.art === p.art && q.hjemmel === p.hjemmel && !q.iTide);
    const samme = like.filter((q) => q.gjelder === p.gjelder);
    return samme.length ? samme : like;
  }

  /** Det innsigelsen `p` gikk ut på i `brevet` den først ble gjort i, eller `undefined` når den er lik eller uavklart. */
  mente(p: Rettidighet, brevet: Brevhenvisning | null): MenerOmVarselet | undefined {
    if (!brevet) return undefined;
    const kilden = this.kilden(p, brevet);
    if (kilden) return kilden.foerst;
    if (!this.t.j.dokumentMed(brevet.kilde.dokument)) return undefined;
    const ment = new Set(
      this.innsigelseneI(brevet.kilde.dokument, p).map((q) =>
        'mener' in q ? (q.mener ?? 'for_sent') : 'for_sent'
      )
    );
    return ment.size === 1 ? [...ment][0] : undefined;
  }

  private kilden(p: Rettidighet, brevet: Brevhenvisning): Innsigelseskilde | undefined {
    return this.kilder(p).find(
      (x) =>
        x.gitt.hendelse === brevet.kilde.dokument &&
        (x.gitt.post === p.gjelder || !x.gitt.post || p.hjemmel === '34.1.2') &&
        (!p.foerstGitt ||
          p.foerstGitt.some((v) => v.varsel === x.gitt.varsel && v.hendelse === x.gitt.hendelse)) &&
        (!p.foresporsler || p.foresporsler.some((h) => h.element === x.gitt.varsel)) &&
        (!p.motVarslene || (x.gitt.varsel && p.motVarslene.includes(x.gitt.varsel)))
    );
  }

  /**
   * Standpunktet om rettidighet, der `om` er det som kom for sent eller i tide, og `foelgen` er
   * leddsetningen byggherren gjør gjeldende, som «at kravet derfor er tapt» (BL-7). `null` når
   * standpunktet ikke står i brevet (VS-U108). `post` er kravposten standpunktet gjelder, og
   * `foer` innsigelsen det gjentar eller gir opp.
   */
  rettidigheten(
    p: Rettidighet,
    om: Setning,
    foelgen?: string,
    post?: string,
    foer: Brevhenvisning | null = this.innsigelsen(p)
  ): Blankettledd[] | null {
    if (utelates(p, this.t)) return null;
    if (!p.iTide)
      return standpunktsledd(
        ...ORD.forSent(om, foer, foelgen, p.mener, this.mente(p, foer), p.hjemmel === '33.6.2')
      );
    if (foer && p.hjemmel === '33.6.2')
      return standpunktsledd(...ORD.girOpp(foer, om, post, this.kilden(p, foer)?.ment, true));
    return standpunktsledd(
      ...(foer
        ? p.hjemmel.startsWith('34.')
          ? ORD.girOppMot(foer, om, post)
          : ORD.girOpp(foer, om, post)
        : p.hjemmel === '33.4' || p.hjemmel.startsWith('34.')
          ? ORD.ingenInnsigelse(p.hjemmel)
          : ORD.gjoerIkkeGjeldende(om))
    );
  }

  /** Brevet med kravet saken har når svaret bare gjelder et varsel, eller `null` (VS-U163 punkt 2, VS-U164). */
  kravetSvaretIkkeGjelder(s: Pick<Svar, 'spor' | 'gjelder'>): Brevhenvisning | null {
    const krav = erKravspor(s.spor) ? this.t.saken.gjeldendeKrav[s.spor] : null;
    return krav === null || krav === s.gjelder ? null : this.brevetMed(krav);
  }

  /** «Kravet erstatter totalentreprenørens krav i brev 3 av <dato>.» (BL-24), eller ingenting. */
  erstatter(k: Krav): Blankettledd[] {
    return k.erstatter ? ledd(...ORD.erstatter(this.brevetMed(k.erstatter))) : [];
  }

  private ta(gjelder: string, noekkel: string): string | undefined {
    const tekster = this.perPunkt.get(gjelder);
    const tekst = tekster?.get(noekkel);
    tekster?.delete(noekkel);
    return tekst;
  }

  /** Ledeteksten over partens begrunnelse (BL-8). */
  private ledeteksten(): string {
    return ORD.begrunnelsen[this.t.nytt.avsender];
  }

  /** Partens begrunnelse med nøkkelen i kommandoen, eller ingen rute uten begrunnelse (BL-2). */
  begrunnelse(gjelder: string, noekkel: string): Blankettradrute[] {
    return this.begrunnelser(gjelder, [{ noekkel }]);
  }

  /** Begrunnelsene under en tabell, med navnet på fristen hver av dem gjelder (BL-5). */
  begrunnelser(gjelder: string, stedene: { noekkel: string; navn?: string }[]): Blankettradrute[] {
    const tekster = stedene.flatMap((sted) => {
      const tekst = this.ta(gjelder, sted.noekkel);
      return tekst === undefined ? [] : [{ ...sted, tekst }];
    });
    return tekster.length ? [{ art: 'utdypning', ledetekst: this.ledeteksten(), tekster }] : [];
  }

  /**
   * Partens tekst for hele elementet, som beskrivelsen av forholdet, lagret med `noekkel`. Teksten
   * for punktet med samme nøkkel og denne er to tekster for samme punkt.
   */
  heleBegrunnelsen(
    gjelder: string,
    noekkel: string,
    ledetekst: string = this.ledeteksten()
  ): Blankettradrute[] {
    const hele = this.hele.get(gjelder);
    this.hele.delete(gjelder);
    const punktets = this.ta(gjelder, noekkel);
    if (hele && punktets)
      throw new UtdypningUtenPunkt(
        `Utdypningen for hele elementet og utdypningen for punktet «${noekkel}» er to tekster for samme punkt.`
      );
    const tekst = hele ?? punktets;
    return tekst === undefined
      ? []
      : [{ art: 'utdypning', ledetekst, tekster: [{ noekkel, tekst }] }];
  }

  /**
   * Ruten som sier hva `deler` forutsetter: «Del 3 og 4 gjelder bare dersom …», med hvert vilkår og
   * delen det står i (LV-U107).
   */
  forutsetning(deler: Delnavn[], vilkaarene: readonly Forutsetning[]): Blankettrute {
    return this.gjelderBareDersom(
      deler,
      vilkaarene.flatMap((v, i) =>
        ledd(
          skillet(i, vilkaarene.length),
          `${v.foer} (${ORD.del} `,
          this.delen(v.del),
          `)${v.etter ?? ''}`
        )
      )
    );
  }

  /** «Del 2 og 3 gjelder bare dersom» med ordene i `vilkaaret` (BL-11). */
  gjelderBareDersom(deler: Delnavn[], vilkaaret: Blankettledd[]): Blankettrute {
    return this.ruteMedDeler(deler, (numrene) =>
      ledd(
        `${stor(ORD.del)} `,
        ...numrene.flatMap(
          (del, i): Setning => [skillet(i, numrene.length), { art: 'delhenvisning', del }]
        ),
        ORD.gjelderBareDersom,
        ...vilkaaret,
        '.'
      )
    );
  }

  /** Forutsetningen for `deler` med sine egne ord, som forbeholdet om forholdet (BL-10). */
  forutsetningMedOrdene(deler: Delnavn[], tekst: Blankettledd[]): Blankettrute {
    return this.ruteMedDeler(deler, () => tekst);
  }

  private ruteMedDeler(
    deler: Delnavn[],
    tekst: (numrene: number[]) => Blankettledd[]
  ): Blankettrute {
    const rute: Forutsetningsrute = { art: 'forutsetning', tekst: [], deler: [] };
    this.forutsetninger.push({ rute, deler, tekst });
    return rute;
  }

  /** «hvis byggherren har risikoen og varselet kom i tide», til kolonner, fotnoter og tallrader. */
  hvis(vilkaarene: readonly Pick<Forutsetning, 'hvis'>[] = this.forholdet): string {
    return ORD.hvis(liste(vilkaarene.map((v) => v.hvis)));
  }

  /** Delene som avsnitt, med numrene i overskriftene og henvisningene (BL-17). */
  avsnittene(deler: readonly Blankettdel[]): Avsnitt[] {
    this.kontrollerBegrunnelsene(deler);
    const numre = new Map<string, number>();
    let nummer = 0;
    const overskriftene = deler.map((d) => {
      const nummerert = d.overskrift !== undefined && d.punkt !== SAMMENDRAGET;
      if (nummerert) nummer++;
      if (nummer) numre.set(noekkelen(d), nummer);
      return nummerert ? { del: nummer, overskrift: `${nummer} ${d.overskrift}` } : null;
    });
    const nummeret = (del: Delnavn) => {
      const n = numre.get(noekkelen(del));
      if (n === undefined)
        throw new KanIkkeUttrykkes(`brevet viser til delen ${del.punkt}, som det ikke har`);
      return n;
    };
    for (const { ledd: l, del } of this.delhenvisninger) l.del = nummeret(del);
    for (const { rute, deler: gjelder, tekst } of this.forutsetninger) {
      rute.deler = [...new Set(gjelder.map(nummeret))].sort((a, b) => a - b);
      rute.tekst = tekst(rute.deler);
    }
    return deler.map((d, i) => {
      const { del, overskrift = d.overskrift } = overskriftene[i] ?? {};
      const a = medHarde({
        gjelder: d.gjelder,
        punkt: d.punkt,
        ...(overskrift === undefined ? {} : { overskrift }),
        oppbygning: {
          art: 'blankett' as const,
          ...(del === undefined ? {} : { del }),
          ruter: d.ruter,
        },
      });
      return { ...a, laast: laastMedOppbygning(a)! };
    });
  }

  /** B-13, LV-U71: teksten til parten forsvinner aldri fra brevet. */
  private kontrollerBegrunnelsene(deler: readonly Blankettdel[]) {
    for (const gjelder of this.hele.keys())
      throw new KanIkkeUttrykkes(`elementet ${gjelder} har ikke noe punkt for utdypningen`);
    for (const [gjelder, begrunnelsene] of this.perPunkt) {
      const uten = deler.find((d) => d.gjelder === gjelder && begrunnelsene.has(d.punkt));
      if (uten)
        throw new UtdypningUtenPunkt(
          uten.punkt === AKSEPTFRISTEN
            ? 'Linjen med akseptfristen har ingen utdypning.'
            : `Punktet «${uten.overskrift ?? uten.punkt}» i brevet har ingen begrunnelse.`
        );
    }
    const ukjent = [...this.perPunkt.values()].flatMap((m) => [...m.keys()]);
    if (ukjent.length)
      throw new UtdypningUtenPunkt(
        `Brevet har ikke ${ukjent.length > 1 ? 'punktene' : 'punktet'} utdypningen gjelder (${liste(ukjent.map((p) => `«${p}»`))}).`
      );
  }
}
