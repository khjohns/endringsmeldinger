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
  type Delnavn,
  type Forutsetning,
  type Setning,
} from '../../frosset/blankettdeler.ts';
import { bestemmelsen } from '../../format/blanketten.ts';
import { BREVTEKSTENS_ORDLYD, INNSIGELSEN_MOT, OMTALEN, stor } from '../../frosset/ordlyd.ts';
import { FORHOLDET } from '../../frosset/tekst.ts';
import type { Forholdsresultat } from '../../regler/typer.ts';
import {
  BrevetAvvises,
  KanIkkeUttrykkes,
  norskDato,
  type Journalen,
  type Sporsbrevtekst,
  type Standpunktstekster,
  helt,
  erSvarPaaVarselet,
  forholdetErUbesvart,
  svaretPaaForholdet,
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
  innholdIForholdet,
  innsigelsenIForholdet,
  oppgittDato,
  paaberoptForholdskode,
} from './format.ts';
import { blirEndringsordre, grunnerFraForholdet } from './frysing.ts';
import { erKravspor, KRAVSPOR } from '../../typer.ts';
import type {
  Beslutningsgrunnlag,
  Blankettledd,
  Blankettrute,
  Dokument,
  Krav,
  Kravspor,
  Svar,
  Utsagn,
} from '../../typer.ts';
import type { KATEGORIER, Hovedkategori, Underkategori } from '../../format/koder.ts';

import {
  FORHOLDSGRUPPENES_NAVN,
  FORHOLDENES_NAVN,
  FORHOLDSSVARETS_ORDLYD as svarordlyd,
  FORHOLDSSTANDPUNKTETS_ORDLYD,
  SVARET_PAA_PAABEROPELSEN,
  endringsordrensOrdlyd,
  risikoensOrdlyd,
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

/**
 * GR-U14, GR-U15 og GR-U32: godkjenningen som er en endringsordre, med hjemmelen også når den
 * står i overskriften (LV-U36). Totalentreprenørens beskrivelse av pålegget står som
 * utdypningen under kravet i brevet kravet står i, og siteres; løsningen tolker den ikke
 * (KA-U19). Et registrert krav står som det ble sendt (MM-U50), og godkjenningen viser til
 * pålegget i det (GR-U13). Et krav fra løsningen uten beskrivelse kan ikke si hva endringen går
 * ut på, og svaret avvises.
 */
const endringsordretekst = (krav: Krav, j: Journalen): string =>
  endringsordrensOrdlyd(j.brevet(krav.dokument), beskrivelsenAvPaalegget(krav, j));

function beskrivelsenAvPaalegget(krav: Krav, j: Journalen): string | null {
  if (j.erRegistrert(krav.dokument)) return null;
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
  // Påberopelsen står alene i brevet (LV-U84 punkt 5), og har bare blankettform.
  krav: () => {
    throw new KanIkkeUttrykkes('påberopelsen har bare blankettform');
  },
  innledning: (krav, { j }) =>
    svarordlyd.innledning(navnetPaaForholdet(krav), j.brevet(krav.dokument)),
  punktet: (p) => (p.art === 'forhold' ? FORHOLDSPUNKTET : undefined),
  vilkaaret: (p) =>
    innsigelsenIForholdet(p)
      ? helt(INNSIGELSEN_MOT.varselet('32.2'))
      : p.art === 'forhold' && p.resultat === 'avslaatt'
        ? helt(INNSIGELSEN_MOT.forholdet)
        : null,
  temaer: () => [
    { punkt: '32.2', overskrift: svarordlyd.varseloverskrift },
    { punkt: FORHOLDSPUNKTET, overskrift: svarordlyd.forholdsoverskrift },
  ],
} satisfies Sporsbrevtekst;

/**
 * Det som avgjør kontraktens ord for byggherrens standpunkt til forholdet (GR-U32, LV-U41):
 * beslutningsgrunnlaget i svaret og påberopelsen svaret gjelder.
 */
export interface Forholdsordene {
  endringsordre: boolean;
  varslingsplikt: boolean;
  risiko: boolean;
}

export const forholdsordene = (
  beslutningsgrunnlag: Beslutningsgrunnlag,
  paaberopelse: Krav
): Forholdsordene => ({
  endringsordre: blirEndringsordre(beslutningsgrunnlag),
  varslingsplikt: beslutningsgrunnlag.varslingsplikt === true,
  risiko: harRisikoen(paaberopelse),
});

/** Tilfellet for standpunktet til forholdet, som brevteksten og visningen velger ordene etter (#2035). */
export type Forholdstilfelle =
  | 'frafall'
  | 'endringsordre'
  | 'enig_i_endring'
  | 'har_risikoen'
  | 'enig_31_3'
  | 'avslag_endringsordre'
  | 'har_ikke_risikoen'
  | 'avslag';

/**
 * Godkjenningen der punkt 32.2 gjelder, er en endringsordre, eller en enighet om at pålegget
 * innebærer en endring når byggherren påberoper at varselet kom for sent. Uten varslingsplikt
 * er forholdet en endringsordre etter punkt 31.3, eller svikt og andre forhold.
 */
export function forholdstilfellet(r: Forholdsresultat, f: Forholdsordene): Forholdstilfelle {
  if (r === 'paalegg_frafalt') return 'frafall';
  if (r === 'avslaatt')
    return f.varslingsplikt ? 'avslag_endringsordre' : f.risiko ? 'har_ikke_risikoen' : 'avslag';
  if (f.endringsordre) return 'endringsordre';
  if (f.varslingsplikt) return 'enig_i_endring';
  return f.risiko ? 'har_risikoen' : 'enig_31_3';
}

/** Teksten for standpunktet til forholdet (`I_SPORENE` i `frosset/brevtekst.ts`). */
export const STANDPUNKTENE_I_FORHOLDET = {
  forhold: (p, krav, s, j) => {
    const tilfellet = forholdstilfellet(p.resultat, forholdsordene(s.beslutningsgrunnlag, krav));
    if (tilfellet === 'endringsordre') return endringsordretekst(krav, j);
    if (tilfellet === 'har_risikoen' || tilfellet === 'har_ikke_risikoen')
      return risikoensOrdlyd(tilfellet === 'har_risikoen', risikohjemmel(krav));
    return FORHOLDSSTANDPUNKTETS_ORDLYD[tilfellet];
  },
} satisfies Standpunktstekster<'forhold'>;

export const LINJEN_I_FORHOLDET = {
  grunner: () => ({}),
  egetLedd: () => undefined,
  ledd: (svar, v) => {
    const g = standpunktet(svar, 'forhold')!;
    return [{ tekst: SVARET_PAA_PAABEROPELSEN[g.resultat], virkning: virkningen(v, g.id) }];
  },
} satisfies Sporslinje;

// ---------- Blanketten (#3161) ----------

/** Påberopelsen i blankettform (eksempel 7, BL-23), og en ny versjon av den (LV-U56). */
function paaberopelsensDeler(k: Krav, b: Blankettbygger): Blankettdel[] {
  const { saken } = b.t;
  const { hovedkategori, underkategori, endringsordre, datoer } = innholdIForholdet(k);
  const f = forholdet(underkategori);
  // Force majeure kan ikke uttrykkes i formatet ennå (#367).
  if (!f)
    throw new KanIkkeUttrykkes(`kategorien ${hovedkategori}/${underkategori} har ingen brevtekst`);
  const nyVersjon = k.erstatter !== null;
  const erEndringsordre = f.kode === 'endringsordre';
  const henvisning = risikohenvisning(hovedkategori, f);
  const setningen = erEndringsordre
    ? (nyVersjon ? BLANKETT.nyVersjonEtterEndringsordre : BLANKETT.mottattEndringsordre)(f.hjemmel)
    : nyVersjon
      ? BLANKETT.nyVersjon(f.navn, henvisning ?? `punkt ${f.hjemmel}`)
      : henvisning
        ? BLANKETT.risiko(f.navn, henvisning)
        : (gjelderVarslingsplikten(k, b.regler)
            ? BLANKETT.kreverEndringsordreOgVarsler
            : BLANKETT.kreverEndringsordre)(f.navn, f.hjemmel);
  const datofeltet = oppgittDato(hovedkategori, underkategori);
  const dato = datofeltet && datoer[datofeltet];
  // LV-U56: hver tidligere opplysning med brevet den ble oppgitt i, den opprinnelige først.
  const tidligere = nyVersjon
    ? saken.datoopplysninger.filter((o) => o.felt === datofeltet).slice(0, -1)
    : [];
  return [
    {
      gjelder: k.id,
      punkt: FORHOLDSPUNKTET,
      overskrift: BLANKETT.overskrift,
      ruter: [
        felt(standpunktsledd(setningen)),
        ...(erEndringsordre && endringsordre
          ? [felt(ledd(`«${endringsordre}»`), BLANKETT.endringsordren)]
          : []),
        ...(datofeltet && dato
          ? [
              felt(
                ledd(
                  norskDato(dato),
                  ...(tidligere.length
                    ? BLANKETT.tidligereDatoer(
                        tidligere.map((o) => ({
                          dato: norskDato(o.dato),
                          brevet: b.brevet(o.dokument),
                        }))
                      )
                    : [])
                ),
                stor(DATOEN_GJELDER[datofeltet])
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

/** Standpunktet til forholdet i `s`, som er svaret på `krav`, med tilfellet ordene velges etter. */
function standpunktetTilForholdet(
  s: Svar,
  krav: Krav
): { id: string; tilfellet: Forholdstilfelle } {
  const forhold = standpunktet(s, 'forhold');
  if (!forhold) throw new KanIkkeUttrykkes('svaret på forholdet har ikke noe standpunkt');
  return {
    id: forhold.id,
    tilfellet: forholdstilfellet(forhold.resultat, forholdsordene(s.beslutningsgrunnlag, krav)),
  };
}

/**
 * Svaret på forholdet i blankettform (eksempel 5 og 7). Standpunktet til varselet etter punkt 32.2
 * står først, og avslaget sier følgen for kravene brevet også svarer på.
 */
function svaretsDeler(s: Svar, b: Blankettbygger): Blankettdel[] {
  const { j, nytt } = b.t;
  const krav = j.krav(s.gjelder);
  const besvart = kravsporeneBesvartI(nytt.svar, j);
  const kravsporene = KRAVSPOR.filter((spor) => besvart.includes(spor));
  const varselet = standpunktet(s, 'rettidighet');
  const { id, tilfellet } = standpunktetTilForholdet(s, krav);
  const omVarselet =
    varselet && b.rettidigheten(varselet, BLANKETT.omVarselet(b.brevetMed(varselet.gjelder)));
  const forutsetterVarselet =
    varselet !== undefined &&
    !varselet.iTide &&
    (laget(virkningen(s.beslutningsgrunnlag.virkninger, id)) ?? 1) > 1;
  const deler: Omit<Blankettdel, 'overskrift'>[] = [
    ...(varselet && omVarselet
      ? [
          {
            gjelder: s.id,
            punkt: varselet.hjemmel,
            ruter: [
              felt(omVarselet, BLANKETT.varselet, bestemmelsen(varselet.hjemmel)),
              ...b.begrunnelse(s.id, varselet.hjemmel),
            ],
          },
        ]
      : []),
    {
      gjelder: s.id,
      punkt: FORHOLDSPUNKTET,
      ruter: [
        ...(forutsetterVarselet ? [felt(ledd(BLANKETT.forutsetterVarselet))] : []),
        felt(
          standpunktsledd(...standpunktssetningen(tilfellet, krav, b, kravsporene)),
          omVarselet || nytt.svar.length > 1 ? BLANKETT.svaret : undefined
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
          sammendrag: sammendraget(krav, tilfellet, forutsetterVarselet, b),
        }
      : d
  );
}

const AVSLAG: ReadonlySet<Forholdstilfelle> = new Set([
  'avslag',
  'avslag_endringsordre',
  'har_ikke_risikoen',
]);

/** Standpunktet til forholdet, uten følgen for andre krav og uten punktum når det er et avslag. */
function standpunktssetningen(
  tilfellet: Forholdstilfelle,
  krav: Krav,
  b: Blankettbygger,
  kravsporene: readonly Kravspor[]
): Setning {
  if (tilfellet === 'endringsordre')
    return BLANKETT.endringsordre(b.brevetMed(krav.id), beskrivelsenAvPaalegget(krav, b.t.j));
  const risikoen = tilfellet === 'har_risikoen' || tilfellet === 'har_ikke_risikoen';
  const setningen = risikoen
    ? `${BLANKETT.risikoen(tilfellet === 'har_risikoen', risikohjemmel(krav))}.`
    : stor(FORHOLDSSTANDPUNKTETS_ORDLYD[tilfellet]);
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
  krav: Krav,
  tilfellet: Forholdstilfelle,
  forutsetterVarselet: boolean,
  b: Blankettbygger
) {
  const f = detPaaberopte(krav);
  const standpunktet =
    tilfellet === 'endringsordre'
      ? [BLANKETT.erEndringsordre]
      : tilfellet === 'har_risikoen' || tilfellet === 'har_ikke_risikoen'
        ? [BLANKETT.risikoenISammendraget(tilfellet === 'har_risikoen')]
        : standpunktssetningen(tilfellet, krav, b, []);
  return {
    krav: ledd(BLANKETT.navnetISammendraget(f.navn, f.hjemmel)),
    svar: ledd(...(forutsetterVarselet ? [BLANKETT.varseletISammendraget] : []), ...standpunktet),
  };
}

/** Handlingene i byggherrens svar `g` på forholdet, i rekkefølgen i svaret. */
function handlingeneI(g: Svar, j: Journalen): Tidligerehandling[] {
  return [
    ...(grunnerFraForholdet(g, g.beslutningsgrunnlag).includes('prekludert')
      ? (['prekludert'] as const)
      : []),
    standpunktetTilForholdet(g, j.krav(g.gjelder)).tilfellet,
  ];
}

/**
 * Setningene om det byggherren svarte i et tidligere brev, med kilden (BL-19, BL-20). Er svaret lagt
 * til uten standpunkt til varselet etter punkt 32.2 (VS-U119), står innsigelsen i et svar før det.
 * Finnes ikke kilden, står setningen ikke i brevet.
 */
const tidligereSvaret = (g: Svar, b: Blankettbygger): Setning[] =>
  handlingeneI(g, b.t.j).flatMap((h) => {
    const kilden =
      h === 'prekludert' && !standpunktet(g, 'rettidighet')
        ? innsigelsenFoerSvaret(g, b)
        : b.brevetMed(g.id);
    return kilden ? [BLANKETT.svarteTidligere(kilden, h)] : [];
  });

/** Innsigelsen etter punkt 32.2 som sto da svaret `g` ble skrevet, med brevet den først sto i. */
function innsigelsenFoerSvaret(g: Svar, b: Blankettbygger): Blankettledd | null {
  const { j, saken } = b.t;
  const dokumentene = j.dokumenter;
  let kilden: string | null = null;
  let staar = false;
  for (const d of dokumentene.slice(
    0,
    dokumentene.findIndex((x) => x.id === g.dokument)
  ))
    for (const s of d.svar) {
      const p = s.spor === 'forhold' && standpunktet(s, 'rettidighet');
      if (!p || saken.utenVirkning.includes(s.id)) continue;
      if (!p.iTide && !staar) kilden = p.id;
      staar = !p.iTide;
    }
  return kilden === null ? null : b.brevetMed(kilden);
}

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
  return grunnerFraForholdet(g, g.beslutningsgrunnlag).map((grunn) => ({
    del,
    ...BLANKETT.forutsetninger[grunn === 'prekludert' ? 'prekludert' : avslaget(g, j)],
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
    grunner.includes('prekludert'),
    grunner.includes('avslaatt')
  );
  return [b.gjelderBareDersom(neste, ledd(foer, b.delen(del), etter))];
}
