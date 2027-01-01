/**
 * Varslene hver kravversjon bygger på, og varselet standpunktet peker på (VS-U86, VS-U163, VS-U164).
 */

import type { Regelsett } from '../regler/regelsett.ts';
import { iDetRettedeDokumentet } from './dokumentene.ts';
import { svarplikt3412, type Svarvurdering } from '../frosset/byggeklosser.ts';
import { fristvarseletsHjemmel, innholdIFristen } from '../spor/frist/format.ts';
import { varselkilder } from '../spor/forhold/format.ts';
import { varseloppslag, varselpunkt } from '../format/varselendringer.ts';
import { dokumenterI, registrertDato } from '../format/leser.ts';
import {
  erKravetSelv,
  innholdIVederlaget,
  kravposterI,
  svaretGjelderEtVarsel,
  type Vederlagsvarsel,
} from '../spor/vederlag/format.ts';
import {
  avvis,
  type Avvisning,
  type Kravspor,
  type Fristvarselhjemmel,
  type Spor,
  type Svar,
  type Dokument,
  type Krav,
  type Kravpost,
  erFristvarsler,
  etterBeregningsregel,
  type VarselOmVederlaget,
  type VarselOmFristen,
  VARSELSPOR,
} from '../typer.ts';
import { alleKravene, beggeDelene, varseletMedId } from './bortfallet.ts';
import { datoenDetBleSendt } from './dagene.ts';
import type {
  Avslutning,
  Enkeltvarselhjemmel,
  LestVarsel,
  Sporutledning,
  Utledning,
} from './typer.ts';

/** OV-U5: den første kravversjonen i sporet av dem som står før svaret (`foer`). */
export const kravSomVarsler = (
  s: Pick<Sporutledning, 'krav'>,
  foer: (krav: string) => boolean
): Krav | undefined => s.krav.find((k) => foer(k.id));

/** Det som ble sendt først. Med samme dato gjelder det første i lista. */
export function foerstSendt<K>(elementer: readonly K[], sendt: (k: K) => string): K | undefined {
  let foerst: K | undefined;
  for (const k of elementer) if (foerst === undefined || sendt(k) < sendt(foerst)) foerst = k;
  return foerst;
}

/**
 * VS-U20, HF-U1, VS-U86 punkt 6–10. Det første av varselet som sto i saken da svaret ble sendt, og
 * det første kravet som varsler (`kravSomVarsler`). Med samme dato gjelder det egne varselet.
 * `foerSvaret` sier om et varsel står før svaret, og `sendt` datoen et varsel eller krav ble
 * sendt. Skriveren og valideringen leser det herfra (#496).
 */
export function varseletFoerSvaret(
  varsler: readonly Pick<LestVarsel, 'id' | 'dokument'>[],
  krav: Pick<Krav, 'id' | 'dokument'> | undefined,
  foerSvaret: (varsel: string) => boolean,
  sendt: (v: Pick<Krav, 'id' | 'dokument'>) => string
): string | undefined {
  const eget = foerstSendt(
    varsler.filter((v) => foerSvaret(v.id)),
    sendt
  );
  if (!eget || !krav) return eget?.id ?? krav?.id;
  return sendt(krav) < sendt(eget) ? krav.id : eget.id;
}

/** VS-U163 punkt 2. Bare kravbrevet selv kan gi varselet med kravets ID. */
export function egetFristvarsel(krav: Krav): LestVarsel | undefined {
  if (krav.spor !== 'frist') return undefined;
  const eget = innholdIFristen(krav).viser_til.some(
    (v) => v.id === krav.id && 'hendelse' in v.henvisning && v.henvisning.hendelse === krav.dokument
  );
  return eget
    ? { id: krav.id, art: 'varsel', hjemmel: '33.4', dokument: krav.dokument }
    : undefined;
}

/** VS-U163 punkt 2. Et tidligere krav teller bare når det selv varslet. */
export function sendteFristvarsler(
  u: Utledning,
  brevene: Iterable<Dokument> = dokumenterI(u.journal)
): VarselOmFristen[] {
  const ut: VarselOmFristen[] = [];
  // OV-U148 nr. 46. Trekk av dagene lar varselet i kravbrevet stå.
  const med = (id: string) => !u.bortfall[id] || trukketFristkrav(u, id);
  for (const d of brevene) {
    const leggTil = (id: string) =>
      ut.push({ id, hjemmel: '33.4', henvisning: { hendelse: d.id, dato: registrertDato(d) } });
    for (const x of d.utsagn)
      if (x.art === 'varsel' && x.hjemmel === '33.4' && med(x.id)) leggTil(x.id);
    for (const k of d.krav) if (med(k.id) && egetFristvarsel(k)) leggTil(k.id);
  }
  return ut;
}

/** Med datoene slik de står nå. Selve kravbrevet beholder datoene ved sending. */
export function varsleneForFristkravet(u: Utledning, krav: Krav): readonly VarselOmFristen[] {
  if (krav.spor !== 'frist') return [];
  return varseloppslag([...dokumenterI(u.journal)]).forFristkravet(krav);
}

/** Standpunktet peker på det første varselet, også når innsigelsen gjelder flere. */
export const foersteFristvarsel = (alle: readonly VarselOmFristen[]) =>
  foerstSendt(alle, (v) => v.henvisning.dato);

/**
 * Varslene vederlagskravene og de korte brevene har vist til i saken.
 * Et varsel beholder ID-en og den sist oppgitte datoen (VS-U146 punkt 9 og 11, VS-U164).
 */
export function brukteVarsler(u: Pick<Utledning, 'journal'>): Vederlagsvarsel[] {
  return [...varseloppslag([...dokumenterI(u.journal)]).kjente.values()]
    .map((x) => x.varsel)
    .filter((v): v is Vederlagsvarsel => v.hjemmel !== '32.2' && v.hjemmel !== '33.4');
}

/** Et varsel etter § 34.1.2 med brevet eller dokumentet det står i, og datoen det ble sendt. */
interface VarseletEtter3412 {
  kilde: 'brev' | 'dokument';
  varsel?: string;
  id: string;
  dokument: string;
  dato: string;
}

/** VS-U164: den uttrykkelige henvisningen når vederlagskravet selv varsler. */
export const egetVarselEtter3412 = (krav: Krav) =>
  innholdIVederlaget(krav).viser_til?.find((v) => erKravetSelv(v, krav.dokument));

/** Ved et eget svar på et trukket krav peker standpunktet på kravet. */
export const varselIdIKravet = (krav: Krav): string => egetVarselEtter3412(krav)?.id ?? krav.id;

/** Et brev kan ha et eget varsel-ID for bestemmelsen. I et dokument er id allerede varselets ID (VS-U146 punkt 8). */
export const varselIdEtter3412 = (v: VarseletEtter3412): string =>
  v.kilde === 'dokument' ? v.id : (v.varsel ?? v.id);

/**
 * Varslene etter § 34.1.2 et vederlagskrav etter `brevene` bygger på uten å vise til dem: varslene og kravene som er
 * sendt, og varslene totalentreprenøren har vist til i et krav eller et kort brev (VS-U163 punkt 2, VS-U164). `grunnlag`
 * sier om et varsel, et krav eller et kort brev er med. Et trukket krav teller bare når det selv varslet (VS-U173). Det
 * gjorde det ikke når påberopelsen da var i `utenVarselplikt`, uten et uttrykkelig valg (OV-U15, VS-U164).
 */
function varsleneEtter3412(
  brevene: readonly Dokument[],
  grunnlag: Kravgrunnlag,
  utenVarselplikt: readonly string[],
  krav?: string,
  medDokument?: (v: VarselOmVederlaget) => VarselOmVederlaget
): VarseletEtter3412[] {
  const ut: VarseletEtter3412[] = [];
  const staar = (id: string) => grunnlag(id) === 'staar';
  /** Trekkene av krav som viste til et varsel, og derfor ikke selv varslet. */
  const haddeVarsel = new Set<string>();
  const egne = new Map<string, string>();
  let etterKravet = false;
  let paaberopelse: string | undefined;
  for (const d of brevene) {
    paaberopelse = d.krav.find((k) => k.spor === 'forhold')?.id ?? paaberopelse;
    const her = { kilde: 'brev' as const, dokument: d.id, dato: registrertDato(d) };
    const viserTil = (til: readonly VarselOmVederlaget[] | undefined) => {
      for (const v of til ?? []) {
        const { id, henvisning: h } = medDokument ? medDokument(v) : v;
        if ('dokument' in h)
          ut.push({ kilde: 'dokument', id, varsel: h.element, dokument: h.dokument, dato: h.dato });
        else if (h.hendelse !== d.id)
          ut.push({
            kilde: 'brev',
            id: h.element ?? egne.get(id) ?? id,
            varsel: id,
            dokument: h.hendelse,
            dato: h.dato,
          });
      }
    };
    for (const x of d.utsagn) {
      if (!staar(x.id)) continue;
      if (!etterKravet && x.art === 'varsel' && x.hjemmel === '34.1.2')
        ut.push({ id: x.id, ...her });
      if (
        x.art === 'viser_til_varsel' &&
        !erFristvarsler(x.til) &&
        staar(x.gjelder) &&
        (!etterKravet || x.gjelder === krav)
      )
        viserTil(x.til);
      if (x.art === 'retting_av_varseldato')
        for (const v of ut) if (v.id === x.varsel) v.dato = x.til;
    }
    for (const k of d.krav) {
      if (etterKravet || k.spor !== 'vederlag') continue;
      const eget = egetVarselEtter3412(k);
      if (eget) egne.set(eget.id, k.id);
      const status = grunnlag(k.id);
      if (!status) continue;
      if (status !== 'staar' && !eget && paaberopelse && utenVarselplikt.includes(paaberopelse))
        continue;
      etterKravet = k.id === krav;
      const til = innholdIVederlaget(k).viser_til;
      // Varselet kravet viser til, går foran kravet selv samme dag (VS-U163 punkt 2, VS-U164).
      if (status === 'staar') viserTil(til);
      const viste = status !== 'staar' && (!!til?.length || haddeVarsel.has(status.trekk));
      if (eget || !(ut.length || viste)) ut.push({ id: k.id, varsel: eget?.id, ...her });
      if (status !== 'staar' && viste) haddeVarsel.add(status.trekk);
    }
  }
  return [...new Map(ut.map((v) => [v.id, v])).values()];
}

/** Om et varsel, et krav eller et kort brev står, hvilket trekk av vederlagskravet det er trukket med, eller at det ikke er med. */
type Kravgrunnlag = (id: string) => 'staar' | { trekk: string } | null;

/** VS-U173. Bare trekket av kravet lar varselet i det stå, ikke trekket av påberopelsen. */
export const trukketMedKravet = (falt: Avslutning | undefined) =>
  falt?.spor === 'vederlag' ? { trekk: falt.utsagn } : null;

/**
 * Grunnlaget for et nytt brev, eller for `krav`. For et trukket krav leses det slik det sto rett før trekket.
 */
const kravgrunnlag =
  ({ bortfall }: Pick<Utledning, 'bortfall'>, krav?: Krav): Kravgrunnlag =>
  (id) => {
    const falt = bortfall[id];
    if (!falt || (krav && falt.utsagn === bortfall[krav.id]?.utsagn)) return 'staar';
    return trukketMedKravet(falt);
  };

/** VS-U164 og VS-U166. En samlet innsigelse omfatter hvert varsel én gang. */
export function gjelderAlle(mot: readonly string[] | undefined, alle: readonly string[]): boolean {
  const ider = new Set(mot);
  return ider.size === mot?.length && ider.size === alle.length && alle.every((id) => ider.has(id));
}

/**
 * Varslene etter § 34.1.2 svaret `s` gjelder. Et svar sendt før VS-U173 regnet ikke med varselet i et trukket krav, og
 * leses med det det sier (MM-U50).
 */
export function varsleneEtter3412VedSvaret(
  brevene: readonly Dokument[],
  s: Svar,
  grunnlag: Kravgrunnlag,
  utenVarselplikt: readonly string[]
) {
  const alle = varsleneEtter3412(brevene, grunnlag, utenVarselplikt, s.gjelder);
  const varselet = s.standpunkter.find((p) => p.art === 'rettidighet' && p.hjemmel === '34.1.2');
  const gjelder = (varsler: readonly VarseletEtter3412[]) =>
    varselet?.art === 'rettidighet' &&
    foerstSendt(varsler, (v) => v.dato)?.id === varselet.gjelder &&
    (varselet.iTide || gjelderAlle(varselet.alleVarslene, varsler.map(varselIdEtter3412)));
  if (!varselet || gjelder(alle)) return alle;
  const utenTrukne = varsleneEtter3412(
    brevene,
    (id) => (grunnlag(id) === 'staar' ? 'staar' : null),
    utenVarselplikt,
    s.gjelder
  );
  return gjelder(utenTrukne) ? utenTrukne : alle;
}

/**
 * VS-U164 og VS-U174. Uten en kravversjon gjelder det et nytt krav. En versjon som er sendt,
 * beholder dokumentet fra kravbrevet, også når byggherren svarer etter en retting.
 */
export function varsleneForVederlagskravet(u: Utledning, grunnlag?: Krav | Dokument) {
  const krav = grunnlag && 'spor' in grunnlag ? grunnlag : undefined;
  const brevene = [...dokumenterI(u.journal)];
  if (grunnlag && 'krav' in grunnlag) brevene.push(grunnlag);
  return varsleneEtter3412(
    brevene,
    kravgrunnlag(u, krav),
    u.paaberopelserUtenVarsel3412,
    krav?.id,
    (v) => iDetRettedeDokumentet(u, v, krav?.dokument)
  );
}

/**
 * OV-U150 og VS-U174. Dokumentene er kjent først etter at utfallet er utledet. Et varsel etter
 * punkt 34.1.2 kan følge en ny kravversjon uten en ny henvisning. Svaret bruker samme dokument
 * som denne kravversjonen, også når fila er rettet igjen etter kravet.
 */
export function settDokumenteneVedSvaret(u: Utledning) {
  if (!u.dokumentene.length) return;
  for (const [id, varsler] of Object.entries(u.varsleneVedSvaret)) {
    for (const v of varsler) {
      if (v.kilde !== 'dokument' || !v.dokument || !v.sendt) continue;
      if (v.hjemmel === '34.1.3') {
        const d = u.dokumentene.find((d) => d.id === v.dokument);
        const punkt = d && varselpunkt(d, v.element ?? v.varsel);
        if (punkt?.utgifter) v.utgifter = punkt.utgifter;
        if (punkt?.nummer) v.punkt = punkt.nummer;
      }
      if (v.hjemmel !== '34.1.2') continue;
      const gjelder = u.svar[id]?.svar.gjelder;
      const kravbrev = gjelder && u.elementer[gjelder]?.hendelse;
      if (!kravbrev) continue;
      v.dokument = iDetRettedeDokumentet(
        u,
        {
          id: v.varsel,
          hjemmel: '34.1.2',
          henvisning: { dokument: v.dokument, element: v.element, dato: v.sendt },
        },
        kravbrev
      ).henvisning.dokument;
    }
  }
}

/** VS-U164. Et valg kan peke både på varselet og på elementet i brevet der det står. */
export const varslenesIderEtter3412 = (u: Utledning, krav?: Krav): ReadonlySet<string> =>
  new Set(
    varsleneForVederlagskravet(u, krav).flatMap((v) => (v.varsel ? [v.id, v.varsel] : [v.id]))
  );

/** VS-U125 og VS-U164. Brevteksten og vedleggene bruker de samme henvisningene. */
export function varslerTilBrevet(
  u: Utledning,
  d: Dokument,
  regler: Regelsett
): readonly VarselOmVederlaget[] {
  const nytt = d.krav.find((k) => k.spor === 'vederlag');
  const svar = d.svar.find((s) => s.spor === 'vederlag' && !svaretGjelderEtVarsel(s));
  const krav = svar && alleKravene(u, 'vederlag').find((k) => k.id === svar.gjelder);
  if (!krav && !nytt) return [];
  if (
    nytt &&
    !svarplikt3412(d.krav.find((k) => k.spor === 'forhold') ?? u.spor.forhold.gjeldendeKrav, regler)
  )
    return innholdIVederlaget(nytt).viser_til ?? [];
  return varsleneForVederlagskravet(u, krav ?? d).map((v) => ({
    id: varselIdEtter3412(v),
    hjemmel: '34.1.2',
    henvisning: {
      ...(v.kilde === 'dokument'
        ? { dokument: v.dokument, element: v.varsel }
        : {
            hendelse: v.dokument,
            element: v.dokument === (krav?.dokument ?? d.id) ? undefined : v.id,
          }),
      dato: v.dato,
    },
  }));
}

/**
 * Varselet etter § 34.1.2 innsigelsen mot vederlagskravet gjelder: det som ble sendt først av varslene det bygger på
 * (`varsleneEtter3412`), for standpunktet har plass til ett. Et varsel sendt etter kravet er aldri det første. Samme dag
 * avgjør rekkefølgen i journalen (OV-U104).
 */
export const varseletEtter3412 = (u: Utledning): VarseletEtter3412 | undefined =>
  foerstSendt(varsleneForVederlagskravet(u), (v) => v.dato);

const trukketFristkrav = (u: Utledning, id: string) => u.bortfall[id]?.spor === 'frist';

/** VS-U146 punkt 16, VS-U163 punkt 2 og VS-U164. Varslene i krav som er trukket. */
export function trukneKravSomVarsler(u: Utledning, spor: Kravspor): LestVarsel[] {
  if (spor === 'frist')
    return u.bortfalt.frist.krav.flatMap((k) =>
      trukketFristkrav(u, k.id) ? (egetFristvarsel(k) ?? []) : []
    );
  return u.bortfalt.vederlag.krav
    .filter((k) => varsleneForVederlagskravet(u, k).some((v) => v.id === k.id))
    .map(({ id, dokument }) => ({ id, art: 'varsel', hjemmel: '34.1.2', dokument }));
}

export type Fristvarsel = { id: string; hjemmel: Fristvarselhjemmel };
type VarselEtter336 = { id: string; hjemmel: Exclude<Fristvarselhjemmel, '33.4'> };

/** VS-U146 V3 og V4. Flere forespørsler kan ha samme svar. */
export function varslerEtter336(u: Utledning): VarselEtter336[] {
  const trukket = new Set(
    u.bortfalt.frist.krav.filter((k) => trukketFristkrav(u, k.id)).map((k) => k.id)
  );
  const svar = new Set(
    u.spor.frist.foresporsler.flatMap((f) =>
      f.svar && (!f.medKrav || trukket.has(f.svar)) ? [f.svar] : []
    )
  );
  return [
    ...[...trukket].map((id) => ({ id, hjemmel: '33.6.1' as const })),
    ...[...svar].map((id) => ({ id, hjemmel: '33.6.2' as const })),
  ];
}

/** VS-U146 punkt 16: varselet et eget svar gjelder, også når det står i et trukket krav. */
export function varseletForSeg(u: Utledning, spor: Spor, id: string): LestVarsel | undefined {
  return (
    varseletMedId(u, spor, id) ??
    (spor === 'forhold' ? undefined : trukneKravSomVarsler(u, spor).find((v) => v.id === id))
  );
}

/** Kravet og flere varsler kan ha samme ID etter trekk (VS-U146 punkt 16). */
export function varseletISvaret({ spor, vurderinger }: { spor: Spor; vurderinger: Svarvurdering }) {
  if (!vurderinger || spor === 'forhold') return null;
  if (spor === 'frist') return vurderinger.frister ? null : hjemmelForFristutkast(vurderinger);
  return vurderinger.kravposter ? null : 'varsel';
}

export function hjemmelForFristutkast(v: Svarvurdering): Fristvarselhjemmel | undefined {
  if (
    'foresporsler' in v ||
    'foresporsel_svar_ok' in v ||
    'begrunnelse_ikke_svar' in v ||
    'mener_om_svaret' in v
  )
    return '33.6.2';
  if ('spesifisert_krav_ok' in v) return '33.6.1';
  if ('varslet_i_tide' in v || 'mener_om_varselet' in v) return '33.4';
  return undefined;
}

/** VS-U146 punkt 16. Et svar på et krav som står, gjelder fortsatt kravet. */
export function fristvarseletSvaretGjelder(
  u: Utledning,
  gjelder: string,
  vurderinger?: Svarvurdering
): Fristvarsel | null {
  const hjemmel = vurderinger && hjemmelForFristutkast(vurderinger);
  const v = varseletForSeg(u, 'frist', gjelder);
  if ((!hjemmel || hjemmel === '33.4') && v?.hjemmel === '33.4')
    return { id: gjelder, hjemmel: '33.4' };
  return (
    varslerEtter336(u).find((x) => x.id === gjelder && (!hjemmel || x.hjemmel === hjemmel)) ?? null
  );
}

/** Varselet en påberopelse etter hjemmelen gjelder i et nytt svar (#766). */
export function varseletForNyttSvar(u: Utledning, hjemmel: Enkeltvarselhjemmel): string {
  const varsel = varseletFoerBrevet(u, hjemmel);
  if (varsel === undefined)
    throw new Error(`Et svar kan ikke påberope § ${hjemmel} uten varsel eller krav som varsler.`);
  return varsel;
}

/** Varslene i egne brev i sporet etter hjemmelen, i rekkefølgen i journalen. */
export const varsleneEtterHjemmelen = (
  s: Pick<Sporutledning, 'varsler' | 'tidligereVarsler'>,
  hjemmel: Enkeltvarselhjemmel
): LestVarsel[] => [
  ...s.tidligereVarsler.filter((v) => v.hjemmel === hjemmel),
  ...(s.varsler[hjemmel] ? [s.varsler[hjemmel]] : []),
];

/**
 * Varselet etter hjemmelen saken har før et nytt brev, slik `varseletForNyttSvar` leser det, eller
 * `undefined` når saken ikke har noe. Etter § 34.1.2 er det `varseletEtter3412`.
 */
export function varseletFoerBrevet(u: Utledning, hjemmel: Enkeltvarselhjemmel): string | undefined {
  if (hjemmel === '32.2')
    return varselkilder([...dokumenterI(u.journal)], u.spor.forhold.gjeldendeKrav)[0];
  if (hjemmel === '34.1.2') return varseletEtter3412(u)?.id;
  const s = u.spor[VARSELSPOR[hjemmel]];
  if (hjemmel === '33.4')
    return foersteFristvarsel(
      s.gjeldendeKrav ? varsleneForFristkravet(u, s.gjeldendeKrav) : sendteFristvarsler(u)
    )?.id;
  return varseletFoerSvaret(
    varsleneEtterHjemmelen(s, hjemmel),
    kravSomVarsler(s, () => true),
    () => true,
    (v) => datoenDetBleSendt(u, v)
  );
}

export const kravetByggerPaaVarselet = (hva: 'Svaret' | 'Revisjonen'): Avvisning =>
  avvis('KRAVET_BYGGER_PAA_VARSELET', `${hva} må gis i svaret på kravet, som bygger på varselet.`);

/** Svaret på en kravpost med fast sum tar ikke stilling til varslene etter punkt 34.3.3 og 34.4 (VS-U189). */
export const kravpostenByggerPaa = (post: Kravpost, varsel: string): boolean =>
  !!post.varsler?.some(
    (v) => v.id === varsel && (v.hjemmel === '34.1.3' || etterBeregningsregel(post))
  );

export const byggerPaaVarselet = (
  u: Utledning,
  krav: Krav,
  varsel: Pick<LestVarsel, 'id' | 'hjemmel' | 'dokument'> | Fristvarsel
): boolean =>
  varsel.hjemmel === '33.6.1' || varsel.hjemmel === '33.6.2'
    ? krav.spor === 'frist'
    : varsel.hjemmel === '33.4'
      ? varsleneForFristkravet(u, krav).some((v) => v.id === varsel.id)
      : varsel.hjemmel === '34.1.2'
        ? varsleneForVederlagskravet(u, krav).some((v) => v.id === varsel.id)
        : kravposterI(krav).some((post) => kravpostenByggerPaa(post, varsel.id));

/** VS-U146 punkt 16: varselet besvares i svaret på kravet som bygger på det. */
export function hindrerSvarForSeg(
  u: Utledning,
  spor: Kravspor,
  varsel: LestVarsel | VarselEtter336,
  hva: 'Svaret' | 'Revisjonen'
): Avvisning | null {
  const krav = u.spor[spor].gjeldendeKrav;
  if (krav && byggerPaaVarselet(u, krav, varsel)) return kravetByggerPaaVarselet(hva);
  const forrige = beggeDelene(u, spor).some((s) =>
    s.svarPaaVarsler.some(
      (x) =>
        x.gjelder === varsel.id && (spor !== 'frist' || fristvarseletsHjemmel(x) === varsel.hjemmel)
    )
  );
  if (hva === 'Svaret' && forrige)
    return avvis('ALLEREDE_SVART', 'Du har allerede svart på varselet. Send et nytt svar.');
  if (hva === 'Revisjonen' && !forrige)
    return avvis('INGEN_SVAR', 'Det finnes ikke noe svar på varselet å erstatte.');
  return null;
}
