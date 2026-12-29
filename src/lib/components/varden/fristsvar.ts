/**
 * Byggherrens svar på kravet om fristforlengelse i Varden (G-4 i BF-20), i kjernens format.
 * Svaret har ett standpunkt til varselet, forespørselen, hindringen og spesifiseringen for hele
 * kravet, og dagene for hver frist (KA-U74, KA-U80).
 */

import type { Postene, Svargrunnlag } from './oppdatertsvar';
import { stilt } from './svarskjema';
import type { Regelsett } from '#kjerne/regler/regelsett.ts';
import type { Svarutkast } from '#kjerne/kommandoer/kommando.ts';
import { innholdIFristen } from '#kjerne/spor/frist/format.ts';
import {
  begrunnelsenKanAvvisesSomSvar,
  foresporselenISvaret,
  lagIFristen,
} from '#lib/kjernesak/fristsvar.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { definert, standpunktet, svarbrevet } from './kommandoer';
import {
  FRISTINNSIGELSER,
  type Fristinnsigelse,
  type Krav,
  type Svar,
  type Foresporselshenvisning,
  type MenerOmVarselet,
} from '#kjerne/typer.ts';
import { HJEMMEL } from '#kjerne/format/format.ts';

export type Dagevalg = 'alle' | 'deler' | 'avslaatt';

/** Det BH har valgt for én frist. `null` er ikke besvart. */
export interface Fristvalg {
  dager: Dagevalg | null;
  /** Dagene BH godkjenner når BH godkjenner deler av dagene, som BH skrev dem. */
  deldager: string;
  /** Dagene BH måtte forstå at TE hadde krav på, når kravet ble spesifisert for sent (D-5). */
  maatteForstaa: string;
  hvisTapt?: string;
  gjelderIkke?: Fristinnsigelse[];
}

/**
 * Det BH har valgt i skjemaet. `null` er ikke besvart; ingenting er forhåndsvalgt (U-14). Svaret
 * på hver frist står under fristens `id` i kravet.
 */
export interface Fristsvarvalg extends Svargrunnlag {
  /** Varselet etter punkt 33.4. */
  varselITide: boolean | null;
  menerOmVarselet?: MenerOmVarselet;
  /** Varselet og spørsmålet `varselITide` svarer på (`foelgVarselspoersmaalet`). */
  varselspoersmaal?: string;
  /** Som `varselspoersmaal`, for `foresporselITide` og for `spesifisertITide`. */
  foresporselspoersmaal?: string;
  spesifiseringsspoersmaal?: string;
  /** Svaret på forespørselen etter punkt 33.6.2, når svaret har et standpunkt til det. */
  foresporselITide: boolean | null;
  foresporsler?: Foresporselshenvisning[];
  menerOmSvaret?: MenerOmVarselet;
  /**
   * VS-U95: begrunnelsen etter punkt 33.6.2 annet ledd b er ikke et svar etter annet ledd. Står i
   * stedet for `foresporselITide` (`begrunnelsenKanAvvisesSomSvar`).
   */
  begrunnelseIkkeSvar: boolean;
  /** Hindringen etter punkt 33.1 eller 33.3, med begge vilkårene (KA-U81). */
  hindret: boolean | null;
  /** Spesifiseringen etter punkt 33.6.1. */
  spesifisertITide: boolean | null;
  frister: Record<string, Fristvalg>;
  /** Begrunnelsen per punkt i brevet, med punktet som nøkkel (LV-U71). */
  begrunnelser: Record<string, string>;
  /** Byggherrens tekst for hele svaret, under «Forbehold» sist i brevet. */
  forbehold: string;
  /**
   * Svaret et nytt svar ble fylt ut fra og erstatter (`valgFraFristsvaret`). Kjernen avviser
   * revisjonen når det ikke lenger er det gjeldende svaret (`FEIL_SVARREFERANSE`).
   */
  erstatter?: string;
}

export const tomFrist = (): Fristvalg => ({ dager: null, deldager: '', maatteForstaa: '' });

export const tomtFristsvar = (): Fristsvarvalg => ({
  varselITide: null,
  foresporselITide: null,
  begrunnelseIkkeSvar: false,
  hindret: null,
  spesifisertITide: null,
  frister: {},
  begrunnelser: {},
  forbehold: '',
});

/** Valgene for fristen med `id`, eller en ubesvart frist. */
export const fristvalget = (v: Fristsvarvalg, id: string): Fristvalg => v.frister[id] ?? tomFrist();

/** Et helt antall dager skrevet i et felt, eller `undefined` når feltet er tomt eller ikke kan leses. */
export function heleDager(tekst: string): number | undefined {
  const t = tekst.trim();
  return /^\d+$/.test(t) ? Number(t) : undefined;
}

/** Dagene BH måtte forstå, eller `undefined` når de ikke er besvart. */
export const dageneMaatteForstaa = (f: Fristvalg): number | undefined => heleDager(f.maatteForstaa);

/**
 * Dagene BH godkjenner for fristen, eller `undefined` når de ikke er besvart. Under «Noen» blir
 * en tekst som ikke er et tall, `NaN`, så kjernen avviser den som ugyldig (#2234).
 */
export function godkjenteDager(f: Fristvalg, krevd: number): number | undefined {
  if (f.dager === 'alle') return krevd;
  if (f.dager === 'avslaatt') return 0;
  if (f.dager === 'deler') {
    const tekst = f.deldager.trim();
    if (!tekst) return undefined;
    return /^-?\d+(?:[.,]\d+)?$/.test(tekst) ? Number(tekst.replace(',', '.')) : NaN;
  }
  return undefined;
}

/** Tallet i feltet «Godkjente dager», som følger valget (U-14, prototypen `fristkrav-te.html#svar`). */
export function godkjenteDagerIFeltet(f: Fristvalg, krevd: number): string {
  // Det BH skrev, står så lenge det er tallet for valget, så teksten ikke byttes under markøren.
  const n = heleDager(f.deldager);
  if (f.dager === 'alle') return n === krevd ? f.deldager : String(krevd);
  if (f.dager === 'avslaatt') return n === 0 ? f.deldager : '0';
  return f.deldager;
}

/**
 * Tallet BH skriver i «Godkjente dager» styrer valget: som krevd, avslått eller delvis. Et tomt felt
 * tar bort valget, unntatt «Noen», som BH har valgt før tallet er skrevet.
 */
export function skrivGodkjenteDager(f: Fristvalg, tekst: string, krevd: number): void {
  f.deldager = tekst;
  const n = heleDager(tekst);
  if (tekst.trim() === '') f.dager = f.dager === 'deler' ? 'deler' : null;
  else f.dager = n === krevd ? 'alle' : n === 0 ? 'avslaatt' : 'deler';
}

/** Valget for dagene. «Noen» tar ikke med seg tallet fra et annet valg. */
export function velgDagene(f: Fristvalg, d: Dagevalg | null, krevd: number): void {
  const n = heleDager(f.deldager);
  if (d === 'deler' && f.dager !== 'deler' && (n === krevd || n === 0)) f.deldager = '';
  f.dager = d;
}

/** Avkrysningene følger innsigelsene byggherren har valgt i dette svaret. */
export function valgteInnsigelser(
  v: Pick<Fristsvarvalg, 'varselITide' | 'foresporselITide' | 'spesifisertITide'>
) {
  const svar = {
    '33.4': v.varselITide,
    '33.6.2': v.foresporselITide,
    '33.6.1': v.spesifisertITide,
  };
  return FRISTINNSIGELSER.filter((h) => svar[h] === false);
}

/** Én vurdering per frist i kravet, i kravets rekkefølge (`fristvurderinger` i kjernen). */
function vurderingene(
  v: Fristsvarvalg,
  krav: Krav,
  u: Utledning,
  regler: Regelsett,
  medForesporsel: boolean,
  ikkeSvar: boolean
) {
  const frister = innholdIFristen(krav).frister;
  const foresporselITide = medForesporsel && !ikkeSvar ? v.foresporselITide : null;
  const valgte = valgteInnsigelser({
    varselITide: v.varselITide,
    foresporselITide,
    spesifisertITide: v.spesifisertITide,
  });
  const vurderinger = definert({
    mener_om_varselet: v.varselITide === false ? v.menerOmVarselet : undefined,
    frist_varsel_ok: v.varselITide ?? undefined,
    foresporsler: v.foresporsler?.length ? v.foresporsler : undefined,
    mener_om_svaret: foresporselITide === false ? v.menerOmSvaret : undefined,
    foresporsel_svar_ok: foresporselITide ?? undefined,
    begrunnelse_ikke_svar: ikkeSvar || undefined,
    vilkar_oppfylt: v.hindret ?? undefined,
    spesifisert_krav_ok: v.spesifisertITide ?? undefined,
    frister: frister.map((f) => {
      const valgt = fristvalget(v, f.id);
      const unntak = valgte.filter((h) => valgt.gjelderIkke?.includes(h));
      return definert({
        gjelder_ikke: unntak.length ? unntak : undefined,
        dager: godkjenteDager(valgt, f.dager),
      });
    }),
  });
  // VS-U169. Behold teksten i utkastet, men send bare tall for feltene kjernen stiller.
  if (
    !frister.some(
      ({ id }) => v.frister[id]?.hvisTapt?.trim() || v.frister[id]?.maatteForstaa.trim()
    )
  )
    return vurderinger;
  const felt = lagIFristen(
    { spor: 'frist', gjelder: krav.id, vurderinger, resultat: {}, regelversjon: regler.versjon },
    u,
    regler
  );
  return {
    ...vurderinger,
    frister: frister.map(({ id }, i) => {
      const valgt = fristvalget(v, id);
      const tap = valgt.hvisTapt?.trim();
      return definert({
        ...vurderinger.frister[i],
        hvis_tapt: tap && stilt(felt, 'hvis_tapt', id) ? (heleDager(tap) ?? NaN) : undefined,
        dager_maatte_forstaa: stilt(felt, 'dager_maatte_forstaa', id)
          ? dageneMaatteForstaa(valgt)
          : undefined,
      });
    }),
  };
}

/**
 * BHs svar på gjeldende fristkrav, eller `null` når saken ikke har et krav (`svarbrevet`). Svaret
 * tar stilling til forespørselen etter punkt 33.6.2 når kjernen leser en (VS-U17, VS-U29), eller
 * gjør gjeldende at begrunnelsen ikke er et svar (VS-U95).
 */
export function fristsvaret(
  v: Fristsvarvalg,
  u: Utledning,
  regler: Regelsett,
  punktene: readonly string[] = []
): { type: 'brev'; svar: Svarutkast[] } | null {
  const krav = u.spor.frist.gjeldendeKrav;
  if (!krav) return null;
  const valg = v.foresporsler?.length ? v.foresporsler : undefined;
  const foresporsel = foresporselenISvaret(u, valg);
  const ikkeSvar = v.begrunnelseIkkeSvar && begrunnelsenKanAvvisesSomSvar(u, krav, valg);
  return svarbrevet(
    'frist',
    krav,
    vurderingene(v, krav, u, regler, foresporsel !== null, ikkeSvar),
    { paaberopelse: u.spor.forhold.gjeldendeKrav, foresporsel },
    v,
    regler,
    punktene
  );
}

/**
 * Valgene i skjemaet for et nytt svar på kravet, fylt ut med standpunktene i svaret det erstatter,
 * så byggherren endrer det byggherren vil (HF-U29, G-8 i BF-46), unntatt standpunktene i `velgesPaaNytt`
 * (`varsleneSomVelgesPaaNytt`). Dagene for hver frist er dagene
 * byggherren vurderte, også når de står subsidiært. Begrunnelsene og forbeholdet skrives på nytt.
 */
export function valgFraFristsvaret(
  svar: Svar,
  krav: Krav,
  velgesPaaNytt: ReadonlySet<string>
): Fristsvarvalg {
  const iTide = (hjemmel: string) =>
    velgesPaaNytt.has(hjemmel)
      ? null
      : (standpunktet(svar, 'rettidighet', (s) => s.hjemmel === hjemmel)?.iTide ?? null);
  const foresporsel = standpunktet(svar, 'rettidighet', (p) => p.hjemmel === '33.6.2');
  const begrunnelse = standpunktet(svar, 'ikke_svar');
  const spesifisering = standpunktet(svar, 'spesifisering');
  const frister: Record<string, Fristvalg> = {};
  for (const f of innholdIFristen(krav).frister) {
    const standpunkt = standpunktet(svar, 'dager', (s) => s.gjelder === f.id);
    const vurdert = standpunkt?.vurdert;
    const maatte = standpunkt?.dagerMaatteForstaa;
    const dager = dagevalget(vurdert, f.dager);
    frister[f.id] = {
      dager,
      deldager: dager === 'deler' ? String(vurdert) : '',
      maatteForstaa: maatte === undefined ? '' : String(maatte),
      hvisTapt: standpunkt?.hvisTapt?.toString(),
      gjelderIkke: standpunkt?.gjelderIkke?.slice(),
    };
  }
  return {
    ...tomtFristsvar(),
    erstatter: svar.id,
    varselITide: iTide(HJEMMEL.frist),
    menerOmVarselet: standpunktet(svar, 'rettidighet', (s) => s.hjemmel === HJEMMEL.frist)?.mener,
    foresporselITide: iTide('33.6.2'),
    foresporsler: foresporsel?.foresporsler ?? begrunnelse?.foresporsler,
    menerOmSvaret: foresporsel?.mener,
    begrunnelseIkkeSvar: begrunnelse !== undefined,
    hindret: standpunktet(svar, 'hindring')?.oppfylt ?? null,
    spesifisertITide: velgesPaaNytt.has('33.6.1') ? null : (spesifisering?.iTide ?? null),
    frister,
  };
}

/** Valget for dagene byggherren vurderte, av `krevd` dager. */
const dagevalget = (vurdert: number | undefined, krevd: number): Dagevalg | null =>
  vurdert === undefined ? null : vurdert === krevd ? 'alle' : vurdert === 0 ? 'avslaatt' : 'deler';

/**
 * Seksjonene i skjemaet i brevets rekkefølge (LV-U89). `plass` er plassen seksjonen har i brevet.
 * En seksjon med plass i brevet står på en av plassene til seksjonene som har det, i brevets
 * rekkefølge. En seksjon uten beholder plassen sin i skjemaets rekkefølge (#2359). Har ingen
 * seksjon plass, fordi brevet ikke kan lages mens byggherren skriver, står seksjonene som sist
 * (`forrige`), så de ikke bytter plass uten at et valg har endret lagene (arbeidsvalg 2 i #2507).
 */
export function iBrevetsRekkefoelge<T extends string>(
  punkter: readonly T[],
  plass: (punkt: T) => number | null,
  forrige: readonly T[] = []
): T[] {
  const iBrevet = punkter.filter((p) => plass(p) !== null).sort((a, b) => plass(a)! - plass(b)!);
  if (!iBrevet.length && punkter.every((p) => forrige.includes(p)))
    return forrige.filter((p) => punkter.includes(p));
  let neste = 0;
  return punkter.map((p) => (plass(p) === null ? p : iBrevet[neste++]!));
}

/** Dagene totalentreprenøren krever for hver frist. */
export const fristpostene = (krav: Krav): Postene =>
  new Map(innholdIFristen(krav).frister.map((f) => [f.id, { tall: f.dager, form: null }]));
