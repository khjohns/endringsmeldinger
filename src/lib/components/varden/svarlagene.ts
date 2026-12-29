/** Lagene i svaret på forholdet og fristen (OV-U32, OV-U33, KA-U78). */
import { grunnerFraForholdet } from '#kjerne/spor/forhold/frysing.ts';
import { virkningeneISvaret, etikett, plassene } from '#kjerne/frosset/byggeklosser.ts';
import { FORHOLDET } from '#kjerne/frosset/tekst.ts';
import type { Subsidiaergrunn } from '#kjerne/regler/forhold.ts';
import type { ForutsetningIForholdet } from '#kjerne/spor/forhold/format.ts';
import type { InnsigelseIFristen } from '#kjerne/spor/frist/format.ts';
import type { Avsnitt, MenerOmVarselet, Standpunkt, Standpunktsart, Svar } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { alleKravene } from '#lib/kjernesak/kontekst.svelte.ts';
import { kjentKravvarsel } from '#lib/kjernesak/vederlagskrav.ts';
import { brevetMedDatoen, type Brevet, type Brevref } from './lesing';

/**
 * En innsigelse et senere lag bygger på. `gjelder` er kravposten et varsel etter § 34.3.3 eller
 * beregningsregelen gjelder, og innsigelsen rammer bare standpunktene til den (OV-U117).
 */
export type Innsigelsen =
  | { art: 'grunn'; grunn: Subsidiaergrunn; brev: Brevet }
  | { art: 'varsel'; hjemmel: string; gjelder?: string; mener?: MenerOmVarselet }
  | { art: 'beregningsregel'; gjelder: string }
  /** Avslaget på at enhetsprisene justeres (VS-U158, VS-U160). */
  | { art: 'justering'; gjelder: string }
  | { art: 'spesifisering' }
  | { art: 'hindring' };

export interface InnsigelsenILaget {
  innsigelse: Innsigelsen;
}

export interface Standpunktliste {
  /** Grunnene fra svaret på forholdet (OV-U33), med brevet de står i. */
  grunner: { grunn: Subsidiaergrunn; brev: Brevet }[];
  /** Standpunktene, med brevet en påberopelse gjelder. */
  standpunkter: { standpunkt: Standpunkt; brev: Brevref | null; vilkaar?: Vilkaaret }[];
}

export interface Svarlaget extends Standpunktliste {
  lag: number;
  /** «prinsipalt», «subsidiært» eller «videre subsidiært», og `null` når svaret har ett lag. */
  etikett: string | null;
  /** Laget i utregningen for sporet, som ikke har grunnene fra forholdet; under 1 for en grunn. */
  iSporet: number;
  /** Innsigelsene i laget foran. */
  vilkaar: Innsigelsen[];
  /** Innsigelsene standpunktene og grunnene i laget er, som et senere lag kan bygge på. */
  innsigelsene: InnsigelsenILaget[];
  /** Et lag foran har vilkår, så vilkåret i laget sier «heller ikke» (LV-U4 punkt 4, #2280). */
  heller: boolean;
}

export type InnsigelsenISporet = (
  s: Standpunkt
) => InnsigelseIFristen | ForutsetningIForholdet | null;

function innsigelsen(s: Standpunkt, innsigelsenI: InnsigelsenISporet): InnsigelsenILaget[] {
  const i = innsigelsenI(s);
  if (!i) return [];
  const som = (innsigelse: Innsigelsen) => [{ innsigelse }];
  if (!('innsigelse' in i)) return [];
  if (i.innsigelse === '33.6.1') return som({ art: 'spesifisering' });
  if (i.innsigelse === 'hindring') return som({ art: 'hindring' });
  return som({
    art: 'varsel',
    hjemmel: i.innsigelse,
    ...(s.art === 'rettidighet' && s.mener ? { mener: s.mener } : {}),
  });
}

export interface Vilkaaret {
  vilkaar: Innsigelsen[];
  heller: boolean;
}

export function vilkaaretFor(lagene: readonly Svarlaget[], lag: number): Vilkaaret | null {
  for (let foran = lag - 1; foran >= 1; foran--) {
    const vilkaar = lagene[foran - 1]!.innsigelsene.map((x) => x.innsigelse);
    if (vilkaar.length) return { vilkaar, heller: lag > 2 };
  }
  return null;
}

/** Varslene slik de sto da byggherren svarte, også etter et bytte (VS-U146 punkt 11–13). */
export function varselbrevVedSvaret(
  u: Utledning,
  svar: Svar,
  x: Extract<Standpunkt, { art: 'rettidighet' }>,
  alle: Brevet[]
) {
  if (x.mener === 'mangler') return null;
  const treff = (u.varsleneVedSvaret[svar.id] ?? []).filter(
    (v) =>
      v.hjemmel === x.hjemmel &&
      (v.post === null || v.post === x.gjelder) &&
      (!x.motVarslene || x.motVarslene.includes(v.varselId ?? v.varsel))
  );
  if (treff.length !== 1) return null;
  const v = treff[0]!;
  const kjent = kjentKravvarsel(u, v.varselId ?? v.varsel);
  const sted = kjent?.sted ?? u.elementer[v.varsel]?.hendelse;
  const b = alle.find((b) => b.id === sted);
  return b && v.sendt ? brevetMedDatoen(b, v.sendt, kjent?.punktnavn) : (b ?? null);
}

/**
 * Lagene i svaret: grunnene fra svaret på forholdet først, og så lagene i sporet (OV-U73, HF-U34).
 * `sporlag` er antallet lag i utregningen for sporet, og `utenom` standpunktet med beløpet eller
 * dagene, som siden viser selv. `alle` er brevene i saken (`brevene(u)`).
 */
export function lageneISvaret(
  u: Utledning,
  svar: Svar,
  alle: Brevet[],
  sporlag: number,
  utenom: Standpunktsart | null,
  innsigelsenI: InnsigelsenISporet,
  forholdssvaret?: Svar | null
): Svarlaget[] {
  const brev = (id: string) => alle.find((b) => b.id === id) ?? null;
  const beregning = u.svar[svar.id];
  // Svaret på forholdet kalleren har slått opp, for et svar uten beregning (`standpunktene`).
  const g =
    forholdssvaret !== undefined
      ? forholdssvaret
      : beregning?.forholdssvaret
        ? u.svar[beregning.forholdssvaret].svar
        : null;
  const grunner = g ? grunnerFraForholdet(g) : [];
  const grunnbrev = g ? brev(g.dokument) : null;
  const plass = plassene(svar, grunner.length);
  const antall = Math.max(
    grunner.length + sporlag,
    ...svar.standpunkter.map((x) => plass.standpunkt(x.id).lag ?? 0)
  );
  // Svaret står også når kravet er falt bort (OV-U144).
  const kravene = alleKravene(u, svar.spor);
  const paaberopt = (x: Extract<Standpunkt, { art: 'rettidighet' }>) => {
    if (x.hjemmel === '33.4') return varselbrevVedSvaret(u, svar, x, alle);
    const { gjelder, mener } = x;
    if (mener === 'mangler') return null;
    const k = kravene.find((x) => x.id === gjelder);
    if (k) return brev(k.dokument);
    const h = u.journal.find(
      (x) => x.art === 'dokument' && x.dokument.utsagn.some((y) => y.id === gjelder)
    );
    return h?.art === 'dokument' ? brev(h.dokument.id) : null;
  };
  const lagene: Svarlaget[] = Array.from({ length: antall }, (_, i) => {
    const lag = i + 1;
    return {
      lag,
      etikett: antall > 1 ? etikett(lag) : null,
      iSporet: lag - grunner.length,
      vilkaar: [],
      innsigelsene: [],
      heller: false,
      grunner: lag <= grunner.length && grunnbrev ? [{ grunn: grunner[i]!, brev: grunnbrev }] : [],
      standpunkter: svar.standpunkter
        .filter((x) => x.art !== utenom && plass.standpunkt(x.id).lag === lag)
        .map((x) => ({
          standpunkt: x,
          brev: x.art === 'rettidighet' ? paaberopt(x) : null,
        })),
    };
  });
  for (const l of lagene) l.innsigelsene = innsigelseneI(l, innsigelsenI);
  for (const l of lagene.slice(1)) {
    l.vilkaar = lagene[l.lag - 2]!.innsigelsene.map((x) => x.innsigelse);
    l.heller = lagene.slice(1, l.lag - 1).some((x) => x.vilkaar.length > 0);
  }
  return lagene;
}

/**
 * Standpunktene uten eget lag, som at varselet kom i tide (OV-U42), utenom `utenom`. Hindringen står
 * i laget når forholdet står foran sporet (LV-U85 punkt 11).
 */
export const utenLag = (svar: Svar, utenom: Standpunktsart): Standpunkt[] => {
  const virkning = new Map(virkningeneISvaret(svar).map((v) => [v.standpunkt, v]));
  return svar.standpunkter.filter(
    (s) => s.art !== utenom && virkning.get(s.id)?.virkning === 'uten_virkning'
  );
};

/** Innsigelsene i laget: grunnene fra forholdet, som rammer hele kravet, og standpunktene. */
const innsigelseneI = (l: Svarlaget, innsigelsenI: InnsigelsenISporet): InnsigelsenILaget[] => [
  ...l.grunner.map((x) => ({ innsigelse: { art: 'grunn' as const, ...x } })),
  ...l.standpunkter.flatMap(({ standpunkt }) => innsigelsen(standpunkt, innsigelsenI)),
];

/** Forbeholdet om ubesvart forhold er en forutsetning i «Forholdet» (BL-10). */
const harForbeholdet = ({ punkt, oppbygning }: Pick<Avsnitt, 'punkt' | 'oppbygning'>): boolean =>
  punkt === FORHOLDET &&
  oppbygning?.art === 'blankett' &&
  oppbygning.ruter.some((r) => r.art === 'forutsetning');

/**
 * Svaret ble gitt mens forholdet ikke var besvart, og brevet har punktet med forbeholdet (GR-U34):
 * brevet hadde ikke noe svar på forholdet foran seg.
 */
export const medForbehold = (u: Utledning, svar: Svar, svarbrev: Brevet): boolean =>
  u.svar[svar.id]?.forholdssvaret === null &&
  svar.paaberopelse !== null &&
  !!svarbrev.avsnitt?.some(harForbeholdet);
