/**
 * Setter sammen brevteksten for påberopelsen og svaret og leddet i linjen for byggherrens
 * standpunkt. `frosset/brevtekst.ts` slår opp her gjennom `BREVTEKST` og `I_SPORENE`,
 * og `frosset/linje.ts` gjennom `LINJE` (#1783).
 * `frosset/brevtittel.ts` finner det påberopte forholdet her og leser tittelen (GR-U31)
 * fra `ordlyd.ts`, der også listen over forholdene står.
 */

import {
  felt,
  ledd,
  standpunktsledd,
  type Blankettbygger,
  type Blankettdel,
  type Brevhenvisning,
  type Delnavn,
  type Forutsetning,
  type Setning,
} from '../../frosset/blankettdeler.ts';
import { bestemmelsen } from '../../format/blanketten.ts';
import { BLANKETTENS_ORDLYD, BREVTEKSTENS_ORDLYD, OMTALEN, stor } from '../../frosset/ordlyd.ts';
import { FORHOLDET } from '../../frosset/tekst.ts';
import type { Forholdsresultat } from '../../regler/typer.ts';
import {
  BrevetAvvises,
  KanIkkeUttrykkes,
  norskDato,
  type Journalen,
  type Sporsbrevtekst,
  type Tema,
  erSvarPaaVarselet,
  forholdetErUbesvart,
  svaretPaaForholdet,
  utelates,
} from '../../frosset/brevdeler.ts';
import {
  gjelderVarslingsplikten,
  laget,
  standpunktet,
  virkningen,
} from '../../frosset/byggeklosser.ts';
import type { Sporslinje } from '../../frosset/linje.ts';

import {
  DATOEN_GJELDER,
  datoenIPaaberopelsen,
  innholdIForholdet,
  kjenteVarsler,
  paaberoptForholdskode,
  stedet,
  varsleneEtter,
} from './format.ts';
import { endringsordrenI, godkjennerEndringen, grunnerFraForholdet } from './frysing.ts';
import { erKravspor, KRAVSPOR } from '../../typer.ts';
import type {
  Beslutningsgrunnlag,
  Blankettledd,
  Blankettrute,
  Dokument,
  Krav,
  Kravspor,
  MenerOmVarselet,
  Standpunkt,
  Svar,
  Utsagn,
  VarselIPaaberopelsen,
} from '../../typer.ts';
import type { KATEGORIER, Hovedkategori, Underkategori } from '../../format/koder.ts';

import {
  FORHOLDSGRUPPENES_NAVN,
  FORHOLDENES_NAVN,
  FORHOLDSSVARETS_ORDLYD as svarordlyd,
  FORHOLDSSTANDPUNKTETS_ORDLYD,
  SVARET_PAA_PAABEROPELSEN,
  VARSELENDRINGENES_ORDLYD,
  FORHOLDET_I_BLANKETTEN as BLANKETT,
  type Tidligerehandling,
} from './ordlyd.ts';

export interface Forholdet {
  kode: Underkategori;
  navn: string;
  hjemmel: string;
}

interface Hjemlene<H extends Hovedkategori> {
  gruppe: H;
  forhold: { kode: (typeof KATEGORIER)[H][number]; hjemmel: string }[];
}

/**
 * Forholdene med kjernens kode og hjemmelen i NS 8407 (LV-U41), i gruppene og rekkefølgen fra
 * skissen versjon 3 (BF-05). Gruppen er hovedkategorien. Force majeure har ingen kode i kjernen
 * ennå (#367).
 */
const HJEMLENE: [Hjemlene<'endring'>, Hjemlene<'svikt'>, Hjemlene<'andre_forhold'>] = [
  {
    gruppe: 'endring',
    forhold: [
      { kode: 'irregulaer_endring', hjemmel: '32.1' },
      { kode: 'valg_av_loesning', hjemmel: '14.6' },
      { kode: 'samordning', hjemmel: '21.4' },
      { kode: 'svar_paa_varsel', hjemmel: '24.2.2' },
      { kode: 'endringsordre', hjemmel: '31.3' },
      { kode: 'lovendring_gjenstand', hjemmel: '14.4' },
      { kode: 'lovendring_prosess', hjemmel: '15.2' },
      { kode: 'gebyrer_og_avgifter', hjemmel: '26.3' },
    ],
  },
  {
    gruppe: 'svikt',
    forhold: [
      { kode: 'medvirkning', hjemmel: '22' },
      { kode: 'grunnforhold', hjemmel: '23.1' },
      { kode: 'prosjektering', hjemmel: '24.1' },
      { kode: 'kulturminner', hjemmel: '23.3' },
    ],
  },
  {
    gruppe: 'andre_forhold',
    forhold: [
      { kode: 'skade_fra_byggherren', hjemmel: '19.1' },
      { kode: 'nektet_kontraktsmedhjelper', hjemmel: '10.2' },
      { kode: 'brukstakelse', hjemmel: '38.1 annet ledd' },
      { kode: 'stans_ved_betalingsmislighold', hjemmel: '29.2' },
      { kode: 'annet_forhold', hjemmel: '33.1 c' },
    ],
  },
];

export type Forholdsgruppe = (typeof HJEMLENE)[number]['gruppe'];

/** Forholdene i gruppene, med navnene fra ordlyden. Varden leser lista herfra (svaret på Q3 i #1488). */
export const FORHOLDSGRUPPER: { navn: string; forhold: Forholdet[] }[] = HJEMLENE.map((g) => ({
  navn: FORHOLDSGRUPPENES_NAVN[g.gruppe],
  forhold: g.forhold.map(({ kode, hjemmel }) => ({ kode, navn: FORHOLDENES_NAVN[kode], hjemmel })),
}));

const FORHOLDENE = new Map<string, Forholdet>(
  FORHOLDSGRUPPER.flatMap((g) => g.forhold.map((f) => [f.kode, f]))
);

/** Forholdet med kjernens kode, eller `null` for en ukjent kode. */
export const forholdet = (kode: unknown): Forholdet | null =>
  (typeof kode === 'string' && FORHOLDENE.get(kode)) || null;

/** Forholdet brevet påberoper (GR-U31): et krav i forholdssporet i et brev uten svar. */
export const paaberoptForhold = (d: Pick<Dokument, 'krav' | 'svar'>) =>
  forholdet(paaberoptForholdskode(d));

/** Bokstaven i § 33.1 for hovedkategoriene svikt og andre forhold. */
const LEDD_I_33_1: Record<string, string> = { svikt: 'b', andre_forhold: 'c' };

/** Henvisningen ved svikt og andre forhold: «punkt 22, jf. punkt 33.1 b og 34.1.2» (LV-U41). */
function risikohenvisning(hoved: string | null, f: Forholdet | null): string | null {
  const bokstav = hoved === null ? undefined : LEDD_I_33_1[hoved];
  if (!bokstav || !f) return null;
  const felles = `punkt 33.1 ${bokstav} og 34.1.2`;
  return f.hjemmel === `33.1 ${bokstav}` ? felles : `punkt ${f.hjemmel}, jf. ${felles}`;
}

function beskrivelsenAvPaalegget(krav: Krav, j: Journalen): string {
  const beskrivelse = j.utdypning(krav.id, krav.dokument, FORHOLDSPUNKTET);
  if (!beskrivelse?.trim())
    throw new BrevetAvvises(
      'PAALEGGET_IKKE_BESKREVET',
      'Godkjenningen er en endringsordre (punkt 32.3 første ledd a), men totalentreprenørens krav beskriver ikke pålegget, så brevet kan ikke si hva endringen går ut på (punkt 31.3). Svaret må sendes utenfor løsningen.'
    );
  return beskrivelse;
}

/** Svikt og andre forhold, der svaret sier om byggherren har risikoen for forholdet (LV-U41). */
export function harRisikoen(paaberopelse: Krav): boolean {
  const { hovedkategori } = innholdIForholdet(paaberopelse);
  return hovedkategori === 'svikt' || hovedkategori === 'andre_forhold';
}

/**
 * Totalentreprenørens siste opplysning før svaret `s` er at det ikke er noe pålegg (VS-U146 punkt 17 og
 * V1), så brevet omtaler forholdet og ikke et pålegg.
 */
function utenPaalegg(s: Svar, j: Journalen): boolean {
  if (harRisikoen(j.krav(s.gjelder))) return false;
  const svaret = j.dokumenter.findIndex((d) => d.svar.some((x) => x.id === s.id));
  const foer = svaret < 0 ? j.dokumenter : j.dokumenter.slice(0, svaret);
  const opplysningene = foer.flatMap((d) => [
    ...d.krav.flatMap((k) =>
      k.spor === 'forhold' ? (datoenIPaaberopelsen(innholdIForholdet(k))?.felt ?? []) : []
    ),
    ...d.utsagn.flatMap((u) => (u.art === 'korrigering' ? u.felt : [])),
  ]);
  return opplysningene.at(-1) === 'klar_over_forholdet';
}

/** Hjemmelen for forholdet i svaret ved svikt og andre forhold (LV-U41). */
function risikohjemmel(krav: Krav): string {
  const f = forholdet(innholdIForholdet(krav).underkategori);
  if (!f) throw new KanIkkeUttrykkes('forholdet i påberopelsen har ingen hjemmel');
  return f.hjemmel;
}

/**
 * MM-U50, LV-U41: hva byggherren avslo i svaret på forholdet, slik svarene og forespørselen nevner
 * det med de samme ordene.
 */
export const avslaget = (g: Svar, j: Journalen): 'endringsordren' | 'risikoen' | 'forholdet' =>
  g.beslutningsgrunnlag.varslingsplikt
    ? 'endringsordren'
    : harRisikoen(j.krav(g.gjelder))
      ? 'risikoen'
      : 'forholdet';

function detPaaberopte(paaberopelse: Krav): Forholdet {
  const f = forholdet(innholdIForholdet(paaberopelse).underkategori);
  if (!f) throw new KanIkkeUttrykkes('forholdet i påberopelsen har ikke noe navn');
  return f;
}

export const navnetPaaForholdet = (paaberopelse: Krav): string => detPaaberopte(paaberopelse).navn;

/** Punktet for standpunktet til forholdet, og for påberopelsen i en blankett. */
export const FORHOLDSPUNKTET = 'forhold';

/** «påberopelse av <forholdet>» med navnet på forholdet (LV-U41, GR-U31). */
export const paaberopelsenAvForholdet = (paaberopelse: Krav): string =>
  svarordlyd.paaberopelsen(navnetPaaForholdet(paaberopelse));

export const BREVTEKSTEN_I_FORHOLDET = {
  varseletISvaret: svarordlyd.varseletISvaret,
  svaretGjelder: (krav) => svarordlyd.svaretGjelder(navnetPaaForholdet(krav)),
  blankett: { krav: paaberopelsensDeler, svar: svaretsDeler, utsagn: bestridelsensDel },
} satisfies Sporsbrevtekst;

/** Punktene i byggherrens svar (LV-U34). */
export const svarpunkteneIForholdet = (): Tema[] => [
  { punkt: '32.2', overskrift: svarordlyd.varseloverskrift },
  { punkt: FORHOLDSPUNKTET, overskrift: svarordlyd.forholdsoverskrift },
];

/**
 * Det som avgjør kontraktens ord for byggherrens standpunkt til forholdet (GR-U32, LV-U41):
 * beslutningsgrunnlaget i svaret og påberopelsen svaret gjelder.
 */
export interface Forholdsordene {
  endringsordre: boolean;
  /** Byggherren har alt gitt en endringsordre i saken (GR-U46). */
  endringsordrenStaar: boolean;
  varslingsplikt: boolean;
  risiko: boolean;
}

export const forholdsordene = (
  beslutningsgrunnlag: Beslutningsgrunnlag,
  paaberopelse: Krav,
  endringsordrenStaar: boolean
): Forholdsordene => ({
  endringsordre: godkjennerEndringen(beslutningsgrunnlag),
  endringsordrenStaar,
  varslingsplikt: beslutningsgrunnlag.varslingsplikt === true,
  risiko: harRisikoen(paaberopelse),
});

/** Tilfellet for standpunktet til forholdet, som brevteksten og visningen velger ordene etter (#2035). */
export type Forholdstilfelle =
  | 'frafall'
  | 'endringsordre'
  | 'endringsordren_staar'
  | 'enig_i_endring'
  | 'har_risikoen'
  | 'enig_31_3'
  | 'avslag_endringsordre'
  | 'har_ikke_risikoen'
  | 'avslag';

/**
 * Godkjenningen der punkt 32.2 gjelder, er en endringsordre når byggherren ikke har gitt en før
 * (GR-U46), eller en enighet om at pålegget
 * innebærer en endring når byggherren påberoper at varselet kom for sent. Uten varslingsplikt
 * er forholdet en endringsordre etter punkt 31.3, eller svikt og andre forhold.
 */
export function forholdstilfellet(r: Forholdsresultat, f: Forholdsordene): Forholdstilfelle {
  if (r === 'paalegg_frafalt') return 'frafall';
  if (r === 'avslaatt')
    return f.varslingsplikt ? 'avslag_endringsordre' : f.risiko ? 'har_ikke_risikoen' : 'avslag';
  if (f.endringsordre) return f.endringsordrenStaar ? 'endringsordren_staar' : 'endringsordre';
  if (f.varslingsplikt) return 'enig_i_endring';
  return f.risiko ? 'har_risikoen' : 'enig_31_3';
}

export const LINJEN_I_FORHOLDET = {
  grunner: () => ({}),
  egetLedd: () => undefined,
  ledd: (svar, v) => {
    const g = standpunktet(svar, 'forhold')!;
    return [{ tekst: SVARET_PAA_PAABEROPELSEN[g.resultat], virkning: virkningen(v, g.id) }];
  },
} satisfies Sporslinje;

// ---------- Blanketten (#3161) ----------

/**
 * Påberopelsen i blankettform (eksempel 7, BL-23), og en ny versjon av den. Den nye nevner brevet med
 * den forrige (LV-U119) og varselet den bygger på (V1 og endringen av LV-U56 i VS-U146).
 */
function paaberopelsensDeler(k: Krav, b: Blankettbygger): Blankettdel[] {
  const { saken } = b.t;
  const innhold = innholdIForholdet(k);
  const { hovedkategori, underkategori, endringsordre } = innhold;
  const oppgitt = datoenIPaaberopelsen(innhold);
  const f = forholdet(underkategori);
  // Force majeure kan ikke uttrykkes i formatet ennå (#367).
  if (!f)
    throw new KanIkkeUttrykkes(`kategorien ${hovedkategori}/${underkategori} har ingen brevtekst`);
  const nyVersjon = k.erstatter !== null;
  const erEndringsordre = f.kode === 'endringsordre';
  // En påberopelse uten varslene er varselet selv (VS-U146, under punkt 9).
  const erVarselet = k.varsler?.some((v) => stedet(v) === b.t.nytt.id) ?? true;
  const henvisning = risikohenvisning(hovedkategori, f);
  const setningen = erEndringsordre
    ? (nyVersjon ? BLANKETT.nyVersjonEtterEndringsordre : BLANKETT.mottattEndringsordre)(f.hjemmel)
    : nyVersjon
      ? BLANKETT.nyVersjon(f.navn, henvisning ?? `punkt ${f.hjemmel}`)
      : henvisning
        ? BLANKETT.risiko(f.navn, henvisning)
        : gjelderVarslingsplikten(k, b.regler)
          ? `${BLANKETT.kreverEndringsordreEtterVarsel(f.navn, f.hjemmel, oppgitt?.felt !== 'klar_over_forholdet')}${erVarselet ? ` ${BLANKETT.erVarselet}` : ''}`
          : BLANKETT.kreverEndringsordre(f.navn, f.hjemmel);
  // LV-U56: hver tidligere opplysning med brevet den ble oppgitt i, den opprinnelige først.
  const tidligere = nyVersjon ? saken.datoopplysninger.slice(0, -1) : [];
  const gjaldtNoeAnnet = tidligere.some((o) => o.felt !== oppgitt?.felt);
  const andre = (k.varsler ?? []).filter((v) => stedet(v) !== b.t.nytt.id);
  const omVarslene: Setning[] = [
    ...(k.varsler && erVarselet && !setningen.includes(BLANKETT.erVarselet)
      ? [[BLANKETT.erVarselet]]
      : []),
    ...([BLANKETT.byggerPaa, BLANKETT.viserTil] as const).flatMap((setningen, i) => {
      const stedene = andre.filter((v) => (v.henvisning.element === undefined) === (i === 0));
      return stedene.length ? [setningen(stedene.map((v) => varselstedet(v, b)))] : [];
    }),
  ];
  return [
    {
      gjelder: k.id,
      punkt: FORHOLDSPUNKTET,
      overskrift: BLANKETT.overskrift,
      ruter: [
        ...(k.erstatter === null
          ? []
          : [felt(ledd(...BLANKETT.nyVersjonAv(b.brevetMed(k.erstatter))))]),
        felt(standpunktsledd(setningen)),
        ...(omVarslene.length ? [felt(etterHverandre(omVarslene), BLANKETT.varselet)] : []),
        ...(erEndringsordre && endringsordre
          ? [felt(ledd(`«${endringsordre}»`), BLANKETT.endringsordren)]
          : []),
        ...(oppgitt
          ? [
              felt(
                ledd(
                  norskDato(oppgitt.dato),
                  ...(tidligere.length
                    ? BLANKETT.tidligereDatoer(
                        tidligere.map((o) => ({
                          dato: norskDato(o.dato),
                          brevet: b.brevet(o.dokument),
                          gjelder: gjaldtNoeAnnet ? DATOEN_GJELDER[o.felt] : null,
                        }))
                      )
                    : [])
                ),
                stor(DATOEN_GJELDER[oppgitt.felt])
              ),
            ]
          : []),
        ...b.heleBegrunnelsen(k.id, FORHOLDSPUNKTET, BLANKETT.beskrivelse),
      ],
      sammendrag: { krav: ledd(BLANKETT.navnetISammendraget(f.navn, f.hjemmel)) },
    },
  ];
}

/** EO-U54: utsagnene påberopelsen bestrider, med endringsordren de står i, i samme del som den. */
function bestridelsensDel(u: Utsagn, b: Blankettbygger): Blankettdel[] | null {
  if (u.art !== 'bestridelse_av_utsagn') return null;
  const { bestridelsen } = b.t.saken;
  if (!bestridelsen || bestridelsen.utsagn.length !== u.utsagn.length)
    throw new KanIkkeUttrykkes('utsagnene bestridelsen gjelder, er ikke omtalt');
  const { utsagn, endringsordre, brevet } = bestridelsen;
  return [
    {
      gjelder: u.id,
      punkt: 'bestridelsen',
      ruter: [felt(ledd(BREVTEKSTENS_ORDLYD.bestridelse(utsagn, endringsordre, brevet)))],
    },
  ];
}

const forholdssvarene = (j: Journalen): Svar[] =>
  j.dokumenter.flatMap((d) => d.svar).filter((x) => x.spor === 'forhold');

/** Svaret som ga endringsordren i saken, eller `null` (GR-U46). */
export const endringsordrenISaken = (j: Journalen): Svar | null =>
  endringsordrenI(forholdssvarene(j));

/** Svaret før `s` som ga endringsordren i saken, eller `null` (GR-U46). */
function endringsordrenFoer(s: Svar, j: Journalen): Svar | null {
  const svarene = forholdssvarene(j);
  return endringsordrenI(
    svarene.slice(
      0,
      svarene.findIndex((x) => x.id === s.id)
    )
  );
}

/** Standpunktet til forholdet i `s`, med tilfellet ordene velges etter. */
function standpunktetTilForholdet(
  s: Svar,
  j: Journalen
): { id: string; tilfellet: Forholdstilfelle } {
  const forhold = standpunktet(s, 'forhold');
  if (!forhold) throw new KanIkkeUttrykkes('svaret på forholdet har ikke noe standpunkt');
  const ordene = forholdsordene(
    s.beslutningsgrunnlag,
    j.krav(s.gjelder),
    endringsordrenFoer(s, j) !== null
  );
  return { id: forhold.id, tilfellet: forholdstilfellet(forhold.resultat, ordene) };
}

type Rettidighet = Extract<Standpunkt, { art: 'rettidighet' }>;

const innsigelsenI = (s: Svar): Rettidighet | null => {
  const p = standpunktet(s, 'rettidighet');
  return p && !p.iTide ? p : null;
};

/** Hva innsigelsen etter punkt 32.2 i svaret går ut på, eller `null` uten en innsigelse. */
function detByggherrenMener(s: Svar): MenerOmVarselet | null {
  const p = innsigelsenI(s);
  return p && (p.mener ?? 'for_sent');
}

/**
 * Varselet standpunktet i svaret `s` gjelder, med brevene påberopelsen bygger på, eller `null` når
 * påberopelsen ikke bygger på et varsel og forholdet ikke krevde noe.
 */
function varselet(p: Rettidighet, s: Svar, b: Blankettbygger): Setning | null {
  const varsler = varsleneDaSvaretBleSendt(s, b.t.j);
  if (!varsler.length && !s.beslutningsgrunnlag.varslingsplikt) return null;
  return BLANKETT.omVarselet(
    varsler.length ? varsler.map((v) => varselstedet(v, b)) : [b.brevetMed(p.gjelder)]
  );
}

function varsleneDaSvaretBleSendt(s: Svar, j: Journalen): readonly VarselIPaaberopelsen[] {
  const svaret = j.dokumenter.findIndex((d) => d.svar.some((x) => x.id === s.id));
  return varsleneEtter(
    j.krav(s.gjelder),
    svaret < 0 ? j.dokumenter : j.dokumenter.slice(0, svaret)
  );
}

/** Det korte brevet om varselet (VS-U146 punkt 11). `j` er brevene før det og brevet selv. */
export function varselendringstekst(
  u: Extract<Utsagn, { art: 'bytte_av_varsel' | 'retting_av_varseldato' }>,
  { j, nytt }: { j: Journalen; nytt: Pick<Dokument, 'id'> }
): string {
  const kjente = kjenteVarsler(j.dokumenter.filter((d) => d.id !== nytt.id));
  const kjent = (id: string) => {
    const k = kjente.get(id);
    if (!k) throw new KanIkkeUttrykkes(`${id} er ikke et varsel påberopelsen bygger på`);
    return k;
  };
  const omtalt = (v: VarselIPaaberopelsen) => j.brevet(stedet(v), v.henvisning.dato);
  if (u.art === 'bytte_av_varsel') {
    const { dokument } = j.krav(u.poster[0]!);
    const fra = kjent(u.fra).varsel;
    return VARSELENDRINGENES_ORDLYD.bytte(
      u.til.map(omtalt),
      j.brevet(dokument),
      stedet(fra) === dokument ? null : omtalt(fra)
    );
  }
  const { varsel, oppgittI } = kjent(u.varsel);
  return VARSELENDRINGENES_ORDLYD.retting(
    omtalt(varsel),
    norskDato(u.til),
    j.brevet(oppgittI),
    norskDato(u.fra)
  );
}

/** Brevet varselet står i, eller dokumentet med datoen totalentreprenøren oppga i påberopelsen. */
const varselstedet = (v: VarselIPaaberopelsen, b: Blankettbygger): Blankettledd =>
  'dokument' in v.henvisning
    ? b.brevet(stedet(v), undefined, { sendt: v.henvisning.dato })
    : b.brevet(stedet(v), v.henvisning.element);

/** Alt byggherren har ment i innsigelsen etter punkt 32.2 fra og med brevet `foerste` og til det nye. */
function mentSiden(foerste: string, { j, nytt }: Blankettbygger['t']): MenerOmVarselet {
  const fra = j.dokumenter.findIndex((d) => d.id === foerste);
  const ment = new Set(
    j.dokumenter
      .slice(fra)
      .filter((d) => d.id !== nytt.id)
      .flatMap((d) =>
        d.svar.flatMap((s) => (s.spor === 'forhold' ? detByggherrenMener(s) : null) ?? [])
      )
  );
  const [bare, flere] = ment;
  return bare && !flere ? bare : 'for_sent_og_mangler';
}

/**
 * Setningen om varselet etter punkt 32.2 i svaret: innsigelsen, eller at byggherren gir den opp. `null`
 * uten noen av delene (VS-U146 punkt 16).
 */
function omVarseletISvaret(s: Svar, b: Blankettbygger): Blankettledd[] | null {
  const p = standpunktet(s, 'rettidighet');
  if (!p || utelates(p, b.t)) return null;
  const om = varselet(p, s, b);
  const brevet = b.innsigelsen(p);
  const mener = detByggherrenMener(s);
  if (mener === null)
    return brevet
      ? standpunktsledd(
          ...BLANKETT.girOppInnsigelsen(mentSiden(brevet.kilde.dokument, b.t), om, brevet)
        )
      : null;
  return standpunktsledd(
    ...BLANKETT.innsigelsen(mener, om, brevet && innsigelsenFoerst(brevet, s, b))
  );
}

/** Innsigelsen i `s` slik den var i brevet den først ble gjort i: hva den gikk ut på, og varselet når det var et annet. */
function innsigelsenFoerst(brevet: Brevhenvisning, s: Svar, b: Blankettbygger) {
  const { j } = b.t;
  const foerst = j
    .dokumentMed(brevet.kilde.dokument)!
    .svar.find((x) => x.spor === 'forhold' && detByggherrenMener(x) !== null);
  const da = foerst && innsigelsenI(foerst);
  if (!foerst || !da)
    return { brevet, mente: detByggherrenMener(s) ?? 'for_sent', annetVarsel: null };
  const varslene = (x: Svar) =>
    varsleneDaSvaretBleSendt(x, j)
      .map((v) => v.id)
      .sort()
      .join();
  return {
    brevet,
    mente: da.mener ?? 'for_sent',
    annetVarsel: varslene(foerst) === varslene(s) ? null : { om: varselet(da, foerst, b) },
  };
}

/** Innsigelsen i `svaret` som en forespørsel etter punkt 33.6.2 fastholder (LV-U76). */
export const fastholdtOmForholdet = (
  brevet: Blankettledd,
  svaret: Svar,
  b: Blankettbygger
): Setning => {
  const p = innsigelsenI(svaret);
  if (!p) throw new KanIkkeUttrykkes(`${svaret.id} har ingen innsigelse etter punkt 32.2`);
  return BLANKETTENS_ORDLYD.fastholdt.varsel322(
    brevet,
    p.mener ?? 'for_sent',
    varselet(p, svaret, b)
  );
};

/**
 * Svaret på forholdet i blankettform (eksempel 5 og 7). Standpunktet til varselet etter punkt 32.2
 * står først, og avslaget sier følgen for kravene brevet også svarer på.
 */
function svaretsDeler(s: Svar, b: Blankettbygger): Blankettdel[] {
  const { j, nytt } = b.t;
  const besvart = kravsporeneBesvartI(nytt.svar, j);
  const kravsporene = KRAVSPOR.filter((spor) => besvart.includes(spor));
  const { id, tilfellet } = standpunktetTilForholdet(s, j);
  const omVarselet = omVarseletISvaret(s, b);
  const forutsetterVarselet =
    (laget(virkningen(s.beslutningsgrunnlag.virkninger, id)) ?? 1) > 1
      ? detByggherrenMener(s)
      : null;
  // GR-U46: svarer byggherren nå noe annet, sier brevet også at byggherren ga endringsordren.
  const endringsordren = tilfellet === 'endringsordren_staar' ? null : endringsordrenFoer(s, j);
  const deler: Omit<Blankettdel, 'overskrift'>[] = [
    ...(omVarselet
      ? [
          {
            gjelder: s.id,
            punkt: '32.2',
            ruter: [
              felt(omVarselet, BLANKETT.varselet, bestemmelsen('32.2')),
              ...b.begrunnelse(s.id, '32.2'),
            ],
          },
        ]
      : []),
    {
      gjelder: s.id,
      punkt: FORHOLDSPUNKTET,
      ruter: [
        ...(endringsordren
          ? [
              felt(
                ledd(...BLANKETT.svarteTidligere(b.brevetMed(endringsordren.id), 'endringsordre')),
                BLANKETT.tidligereSvar
              ),
            ]
          : []),
        ...(forutsetterVarselet
          ? [felt(ledd(BLANKETT.forutsetterVarselet(forutsetterVarselet)))]
          : []),
        felt(
          standpunktsledd(...standpunktssetningen(tilfellet, s, b, kravsporene)),
          omVarselet || endringsordren || nytt.svar.length > 1 ? BLANKETT.svaret : undefined
        ),
        ...b.begrunnelse(s.id, FORHOLDSPUNKTET),
      ],
    },
  ];
  return deler.map((d, i) =>
    i === 0
      ? {
          ...d,
          overskrift: BLANKETT.overskrift,
          sammendrag: sammendraget(s, tilfellet, forutsetterVarselet, b),
        }
      : d
  );
}

/** Enigheten om endringen, der ordene følger av om det er et pålegg. */
const medPaalegget = <T extends Forholdstilfelle>(tilfellet: T, s: Svar, j: Journalen) =>
  tilfellet === 'enig_i_endring' && utenPaalegg(s, j)
    ? ('enig_i_endring_uten_paalegg' as const)
    : tilfellet;

const AVSLAG: ReadonlySet<Forholdstilfelle> = new Set([
  'avslag',
  'avslag_endringsordre',
  'har_ikke_risikoen',
]);

/** Standpunktet til forholdet, uten følgen for andre krav og uten punktum når det er et avslag. */
function standpunktssetningen(
  tilfellet: Forholdstilfelle,
  s: Svar,
  b: Blankettbygger,
  kravsporene: readonly Kravspor[]
): Setning {
  const krav = b.t.j.krav(s.gjelder);
  if (tilfellet === 'endringsordren_staar')
    return BLANKETT.endringsordrenStaar(b.brevetMed(endringsordrenFoer(s, b.t.j)!.id));
  if (tilfellet === 'endringsordre')
    return BLANKETT.endringsordre(
      b.brevetMed(krav.id),
      beskrivelsenAvPaalegget(krav, b.t.j),
      utenPaalegg(s, b.t.j)
    );
  const risikoen = tilfellet === 'har_risikoen' || tilfellet === 'har_ikke_risikoen';
  const setningen = risikoen
    ? `${BLANKETT.risikoen(tilfellet === 'har_risikoen', risikohjemmel(krav))}.`
    : stor(FORHOLDSSTANDPUNKTETS_ORDLYD[medPaalegget(tilfellet, s, b.t.j)]);
  if (!AVSLAG.has(tilfellet) || !kravsporene.length) return [setningen];
  return [
    `${setningen.slice(0, -1)}${BLANKETT.avslaarOgsaa(
      kravsporene.map((spor) => BLANKETT.kravetOm[spor]),
      !risikoen
    )}.`,
  ];
}

/** Raden for forholdet i sammendraget (BL-11): påberopelsen og standpunktet til den. */
function sammendraget(
  s: Svar,
  tilfellet: Forholdstilfelle,
  forutsetterVarselet: MenerOmVarselet | null,
  b: Blankettbygger
) {
  const krav = b.t.j.krav(s.gjelder);
  const f = detPaaberopte(krav);
  const standpunktet =
    tilfellet === 'endringsordre'
      ? [BLANKETT.erEndringsordre]
      : tilfellet === 'har_risikoen' || tilfellet === 'har_ikke_risikoen'
        ? [BLANKETT.risikoenISammendraget(tilfellet === 'har_risikoen')]
        : standpunktssetningen(tilfellet, s, b, []);
  return {
    krav: ledd(BLANKETT.navnetISammendraget(f.navn, f.hjemmel)),
    svar: ledd(
      ...(forutsetterVarselet ? [BLANKETT.varseletISammendraget(forutsetterVarselet)] : []),
      ...standpunktet
    ),
  };
}

/** Handlingene i byggherrens svar `g` på forholdet, i rekkefølgen i svaret. */
function handlingeneI(g: Svar, j: Journalen): Tidligerehandling[] {
  const mener = detByggherrenMener(g);
  return [
    ...(mener && grunnerFraForholdet(g, g.beslutningsgrunnlag).includes('prekludert')
      ? [mener]
      : []),
    medPaalegget(standpunktetTilForholdet(g, j).tilfellet, g, j),
  ];
}

/**
 * Setningene om det byggherren svarte i et tidligere brev, med kilden (BL-19, BL-20).
 * Finnes ikke kilden, står setningen ikke i brevet.
 */
const tidligereSvaret = (g: Svar, b: Blankettbygger): Setning[] =>
  handlingeneI(g, b.t.j).flatMap((h) => {
    const kilden = b.brevetMed(g.id);
    return kilden ? [BLANKETT.svarteTidligere(kilden, h)] : [];
  });

/** Sporene der svarene tar stilling til kravet, og ikke bare til varselet (VS-U96 punkt 39). */
const kravsporeneBesvartI = (svarene: readonly Svar[], j: Journalen): Kravspor[] =>
  svarene
    .filter((s) => !erSvarPaaVarselet(s, j))
    .map((s) => s.spor)
    .filter(erKravspor);

/** Setningene etter hverandre, med mellomrom mellom. */
const etterHverandre = (setningene: readonly Setning[]): Blankettledd[] =>
  setningene.flatMap((s, i) => ledd(...(i === 0 ? [] : [' ']), ...s));

/**
 * «Forholdet» i totalentreprenørens krav og varsel om vederlaget eller fristen (eksempel 1–4, 8 og
 * 9), eller `null` når saken ikke har noen påberopelse foran brevet.
 */
export function forholdetFraTotalentreprenoeren(
  gjelder: string,
  form: 'krav' | 'nyVersjon' | 'varsel',
  b: Blankettbygger
): Blankettdel | null {
  const { saken } = b.t;
  const paaberopelse = saken.paaberopelse;
  if (!paaberopelse) return null;
  const f = detPaaberopte(paaberopelse);
  const svaret = svaretPaaForholdet(b.t);
  const del = { gjelder, punkt: FORHOLDET, overskrift: BLANKETT.overskrift };
  if (form === 'varsel')
    return {
      ...del,
      ruter: [felt(ledd(...BLANKETT.tidligerePaaberopelse(b.brevetMed(paaberopelse.id), f.navn)))],
    };
  const tidligere = svaret && etterHverandre(tidligereSvaret(svaret, b));
  if (form === 'nyVersjon' && tidligere) return { ...del, ruter: [felt(tidligere)] };
  return {
    ...del,
    ruter: [
      felt([b.brevetMed(paaberopelse.id, { storForbokstav: true })], BLANKETT.paaberoptI),
      felt(ledd(BLANKETT.navnet(f.navn, f.hjemmel)), BLANKETT.forholdet),
      ...(tidligere ? [felt(tidligere, BLANKETT.tidligereSvar)] : []),
    ],
  };
}

/**
 * «Forholdet» i svaret på vederlaget eller fristen når brevet ikke svarer på forholdet: forbeholdet
 * om ubesvart forhold (BL-10, GR-U45) eller det byggherren svarte tidligere (eksempel 1, 3 og 11).
 * `neste` er delene forbeholdet gjelder.
 */
export function forholdetFraByggherren(
  svarene: readonly Svar[],
  neste: Delnavn[],
  b: Blankettbygger
): Blankettdel | null {
  const { nytt, j } = b.t;
  const s = svarene[0]!;
  const flere = svarene.length > 1;
  const del = { gjelder: s.id, punkt: FORHOLDET, overskrift: BLANKETT.overskrift };
  const henvisning = nytt.utsagn.find((u) => u.art === 'henvisning_til_svar');
  if (forholdetErUbesvart(s, b.t)) {
    const forbeholdet = b.forutsetningMedOrdene(neste, ledd(BLANKETT.forbeholdet(flere)));
    if (!henvisning) return { ...del, ruter: [forbeholdet] };
    if (!s.paaberopelse) throw new KanIkkeUttrykkes(`${s.id} viser ikke til påberopelsen`);
    // GR-U34 punkt 6–7: henvisningen gjelder versjonen svaret gjelder.
    if (henvisning.gjelder !== s.paaberopelse)
      throw new KanIkkeUttrykkes(
        'henvisningen gjelder en annen versjon av påberopelsen enn svaret'
      );
    const paaberopelse = j.krav(s.paaberopelse);
    return {
      ...del,
      gjelder: henvisning.id,
      ruter: [
        felt(
          ledd(
            ...BLANKETT.henvisningen(
              navnetPaaForholdet(paaberopelse),
              b.brevetMed(paaberopelse.id),
              'korrespondanse' in henvisning
                ? b.brevet(henvisning.korrespondanse)
                : OMTALEN.oppgitt(henvisning.dokumenttype, norskDato(henvisning.dato))
            )
          )
        ),
        forbeholdet,
        felt(ledd(BLANKETT.henvisningenEndrerIkke)),
      ],
    };
  }
  if (henvisning)
    throw new KanIkkeUttrykkes('henvisningen står i et brev der forholdet er besvart');
  // GR-U23: forholdet er avklart ved frafall, og den siste påberopelsen er ikke besvart.
  const g = svaretPaaForholdet(b.t);
  if (!g) return null;
  const tidligere = etterHverandre(tidligereSvaret(g, b));
  const kravene = kravsporeneBesvartI(svarene, j);
  if (!kravene.length || !grunnerFraForholdet(g, g.beslutningsgrunnlag).includes('avslaatt'))
    return { ...del, ruter: [felt(tidligere, BLANKETT.tidligereSvar)] };
  const omKravene = kravene.map((spor) => BLANKETT.kravetOm[spor]);
  // Følgen av avslaget for fristen følger eksempel 11, og for vederlaget eksempel 3 (LV-U98 punkt 3).
  const svaret = kravene.includes('vederlag')
    ? [
        ...standpunktsledd(BLANKETT.avslaar(omKravene)),
        ...ledd(' '),
        ...tidligere,
        ...ledd(` ${BLANKETT.ikkeGrunnlag(kravene.length > 1)}`),
      ]
    : [...tidligere, ...ledd(' '), ...standpunktsledd(BLANKETT.avslaarDerfor(omKravene))];
  return { ...del, ruter: [felt(svaret, BLANKETT.svaret)] };
}

/**
 * Forutsetningene fra byggherrens svar på forholdet, i rekkefølgen etter OV-U32. `del` er delen
 * svaret står i, eller delen som gjengir det.
 */
export function forutsetningeneFraForholdet(g: Svar, del: Delnavn, j: Journalen): Forutsetning[] {
  const det = avslaget(g, j);
  return grunnerFraForholdet(g, g.beslutningsgrunnlag).map((grunn) => ({
    del,
    ...(grunn === 'prekludert'
      ? BLANKETT.forutsetterInnsigelsen(detByggherrenMener(g) ?? 'for_sent')
      : BLANKETT.forutsetninger[
          det === 'endringsordren' && utenPaalegg(g, j) ? 'endringen_uten_paalegg' : det
        ]),
  }));
}

/** «Del 2 og 3 gjelder bare dersom avslaget i del 1 ikke fører frem» i samme brev (eksempel 5). */
export function forutsetningenEtterSvaret(
  g: Svar,
  del: Delnavn,
  neste: Delnavn[],
  b: Blankettbygger
): Blankettrute[] {
  const grunner = grunnerFraForholdet(g, g.beslutningsgrunnlag);
  if (!grunner.length || !neste.length) return [];
  const [foer, etter] = BLANKETT.avslagetFoererIkkeFrem(
    grunner.includes('prekludert') ? (detByggherrenMener(g) ?? 'for_sent') : null,
    grunner.includes('avslaatt')
  );
  return [b.gjelderBareDersom(neste, ledd(foer, b.delen(del), etter))];
}
