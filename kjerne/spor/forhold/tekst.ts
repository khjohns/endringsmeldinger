/**
 * Setter sammen brevteksten for påberopelsen og svaret og leddet i linjen for byggherrens
 * standpunkt. `frosset/brevtekst.ts` slår opp her gjennom `BREVTEKST` og `I_SPORENE`,
 * og `frosset/linje.ts` gjennom `LINJE` (#1783).
 * `frosset/brevtittel.ts` finner det påberopte forholdet her og leser tittelen (GR-U31)
 * fra `ordlyd.ts`, der også listen over forholdene står.
 */

import { INNSIGELSEN_MOT, stor } from '../../frosset/ordlyd.ts';
import type { Regelsett } from '../../regler/regelsett.ts';
import type { Forholdsresultat } from '../../regler/typer.ts';
import {
  BrevetAvvises,
  KanIkkeUttrykkes,
  norskDato,
  type Journalen,
  type Sporsbrevtekst,
  type Standpunktstekster,
  type Tekst,
  utenOverskrift,
  helt,
} from '../../frosset/brevdeler.ts';
import { gjelderVarslingsplikten, standpunktet, virkningen } from '../../frosset/byggeklosser.ts';
import type { Sporslinje } from '../../frosset/linje.ts';

import { sakensKode } from '../../frosset/tekst.ts';
import {
  DATOEN_GJELDER,
  innholdIForholdet,
  innsigelsenIForholdet,
  type OppgittDato,
} from './format.ts';
import { blirEndringsordre } from './frysing.ts';
import type { Beslutningsgrunnlag, Dokument, Krav } from '../../typer.ts';

import {
  FORHOLDSGRUPPER,
  type Forholdet,
  PAABEROPELSENS_ORDLYD as kravordlyd,
  FORHOLDSSVARETS_ORDLYD as svarordlyd,
  FORHOLDSSTANDPUNKTETS_ORDLYD,
  SVARET_PAA_PAABEROPELSEN,
  endringsordrensOrdlyd,
  risikoensOrdlyd,
} from './ordlyd.ts';

const FORHOLDENE = new Map<string, Forholdet>(
  FORHOLDSGRUPPER.flatMap((g) => g.forhold.map((f) => [f.kode, f]))
);

/** Forholdet med kjernens kode, eller `null` for en ukjent kode. */
export const forholdet = (kode: unknown): Forholdet | null =>
  (typeof kode === 'string' && FORHOLDENE.get(kode)) || null;

/** Forholdet brevet påberoper (GR-U31): et krav i forholdssporet i et brev uten svar. */
export function paaberoptForhold(d: Pick<Dokument, 'krav' | 'svar'>) {
  if (d.svar.length) return null;
  return forholdet(innholdIForholdet(d.krav.find((k) => k.spor === 'forhold')).underkategori);
}

/** Bokstaven i § 33.1 for hovedkategoriene svikt og andre forhold. */
const LEDD_I_33_1: Record<string, string> = { svikt: 'b', andre_forhold: 'c' };

/**
 * Påberopelsen av forholdet: LV-U41 og LV-U43 for det første brevet, LV-U56 for en ny versjon,
 * med partene skrevet fullt ut (`docs/sprak.md`) og henvisningen med «punkt» (LV-U39). Sakstittelen er
 * navnet på forholdet og står én gang. Datoen står som i LV-U57 og LV-U56.
 */
function forholdstekst(k: Krav, { saken, j }: Tekst, regler: Regelsett): string[] {
  const navnet = kravordlyd.sakstittel(saken.tittel, sakensKode(saken.sakskode));
  const innhold = innholdIForholdet(k);
  const hoved = innhold.hovedkategori;
  const f = forholdet(innhold.underkategori);
  const nyVersjon = k.erstatter !== null;
  const dato = (felt: OppgittDato) => {
    const oppgitt = innhold.datoer[felt];
    if (oppgitt === null) return [];
    // LV-U56: hver tidligere opplysning med brevet den ble oppgitt i, den opprinnelige først.
    const opplysninger = saken.datoopplysninger.filter((o) => o.felt === felt);
    const tidligere = nyVersjon ? opplysninger.slice(0, -1) : [];
    return [
      kravordlyd.dato(stor(DATOEN_GJELDER[felt]), norskDato(oppgitt)),
      ...(tidligere.length
        ? [
            kravordlyd.tidligereDatoer(
              tidligere.map((o) => kravordlyd.datoIBrevet(norskDato(o.dato), j.brevet(o.dokument)))
            ),
          ]
        : []),
    ];
  };
  if (hoved === 'endring' && f?.kode === 'endringsordre')
    return nyVersjon
      ? [kravordlyd.oppdatertEndringsordre(navnet, innhold.endringsordre)]
      : kravordlyd.mottattEndringsordre(navnet, innhold.endringsordre);
  if (hoved === 'endring' && f)
    return nyVersjon
      ? [kravordlyd.oppdatertEndring(navnet, f.navn, f.hjemmel), ...dato('paalegg_mottatt')]
      : [
          kravordlyd.kreverEndringsordre(navnet, f.navn, f.hjemmel),
          ...(gjelderVarslingsplikten(k, regler) ? [kravordlyd.varsel] : []),
          // VS-U86: etter setningen om punkt 32.2. Appen vurderer ikke rettidigheten.
          ...dato('paalegg_mottatt'),
        ];
  const ledd = hoved === null ? undefined : LEDD_I_33_1[hoved];
  if (ledd && f) {
    const fellesHjemmel = `punkt 33.1 ${ledd} og 34.1.2`;
    const henvisning =
      f.hjemmel === `33.1 ${ledd}` ? fellesHjemmel : `punkt ${f.hjemmel}, jf. ${fellesHjemmel}`;
    const paaberopelse = nyVersjon ? kravordlyd.oppdatertRisiko : kravordlyd.risiko;
    return [
      paaberopelse(navnet, f.navn, henvisning),
      // VS-U86: etter kategorisetningen.
      ...dato('klar_over_forholdet'),
    ];
  }
  // Force majeure kan ikke uttrykkes i formatet ennå (#367).
  throw new KanIkkeUttrykkes(`kategorien ${hoved}/${innhold.underkategori} har ingen brevtekst`);
}

/**
 * GR-U14, GR-U15 og GR-U32: godkjenningen som er en endringsordre, med hjemmelen også når den
 * står i overskriften (LV-U36). Totalentreprenørens beskrivelse av pålegget står som
 * utdypningen under kravet i brevet kravet står i, og siteres; løsningen tolker den ikke
 * (KA-U19). Et registrert krav står som det ble sendt (MM-U50), og godkjenningen viser til
 * pålegget i det (GR-U13). Et krav fra løsningen uten beskrivelse kan ikke si hva endringen går
 * ut på, og svaret avvises.
 */
function endringsordretekst(krav: Krav, j: Journalen): string {
  const brev = j.brevet(krav.dokument);
  if (j.erRegistrert(krav.dokument)) return endringsordrensOrdlyd(brev, null);
  const beskrivelse = j.utdypning(krav.id, krav.dokument);
  if (!beskrivelse?.trim())
    throw new BrevetAvvises(
      'PAALEGGET_IKKE_BESKREVET',
      'Godkjenningen er en endringsordre (punkt 32.3 første ledd a), men totalentreprenørens krav beskriver ikke pålegget, så brevet kan ikke si hva endringen går ut på (punkt 31.3). Svaret må sendes utenfor løsningen.'
    );
  return endringsordrensOrdlyd(brev, beskrivelse);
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

function navnetPaaForholdet(paaberopelse: Krav): string {
  const f = forholdet(innholdIForholdet(paaberopelse).underkategori);
  if (!f) throw new KanIkkeUttrykkes('forholdet i påberopelsen har ikke noe navn');
  return f.navn;
}

/** «påberopelse av <forholdet>» med navnet på forholdet (LV-U41, GR-U31). */
export const paaberopelsenAvForholdet = (paaberopelse: Krav): string =>
  svarordlyd.paaberopelsen(navnetPaaForholdet(paaberopelse));

export const BREVTEKSTEN_I_FORHOLDET = {
  varseletISvaret: svarordlyd.varseletISvaret,
  svaretGjelder: (krav) => svarordlyd.svaretGjelder(navnetPaaForholdet(krav)),
  krav: (k, t, regler) => [utenOverskrift(forholdstekst(k, t, regler))],
  innledning: (krav, { j }) =>
    svarordlyd.innledning(navnetPaaForholdet(krav), j.brevet(krav.dokument)),
  punktet: (p) => (p.art === 'forhold' ? 'forhold' : undefined),
  vilkaaret: (p) =>
    innsigelsenIForholdet(p)
      ? helt(INNSIGELSEN_MOT.varselet('32.2'))
      : p.art === 'forhold' && p.resultat === 'avslaatt'
        ? helt(INNSIGELSEN_MOT.forholdet)
        : null,
  temaer: () => [
    { punkt: '32.2', overskrift: svarordlyd.varseloverskrift },
    { punkt: 'forhold', overskrift: svarordlyd.forholdsoverskrift },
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
