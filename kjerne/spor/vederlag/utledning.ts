/**
 * Utledningen i vederlagssporet: versjonsreglene for kravpostene, varselet hver kravpost
 * trenger, og lesereglene i 4.2 som er vederlagets egne (`KONTROLLER_I_VEDERLAGET`, som
 * `utledning/kontroller.ts` slår opp gjennom `KONTROLLER`, #1783).
 *
 * Versjonsreglene for kravpostene er versjonsregelen for postene i `spor/poster/utledning.ts`
 * (KA-U53, KA-U56, KA-U75, #1778), og betegnelsen er P1, P2 og så videre (KA-U53).
 */

import {
  beloepeneILagene,
  erInnsigelseIVederlaget,
  harProduktivitetspost,
  innholdIVederlaget,
  produktivitetspostI,
  type Produktivitetspost,
  kunnskapsdatoIKravet,
  justerteEnhetspriser,
  kravposterI,
  OPPGJOERSHJEMMEL,
  varselhjemmel,
  varseletPostenViserTil,
} from './format.ts';
import type {
  Bakover,
  Kunnskapsopplysning,
  LestVarsel,
  Sporsenighetsvei,
  Sporskontroller,
  Sporutledning,
  Ugyldig,
  Utledning,
  Utsagn,
} from '../../utledning/typer.ts';
import { dagenSendt, dokumenterI, foerDagen } from '../../format/leser.ts';
import {
  datoEtterRettingene,
  sakenNaa,
  sakenPaaDagen,
  type Retting,
  type SakenPaaDagen,
} from '../../utledning/rettingen.ts';
import { kravversjonenPaaDagen } from '../../utledning/gjeldende.ts';
import {
  sisteStandpunktTilVarslene,
  utenStandpunkterForanEldreKrav,
  type StandpunktTilVarselet,
  type VarselIEtEldreKrav,
} from '../../frosset/standpunkt.ts';
import {
  motForrigeVersjon,
  posteneStrider,
  trekketStrider,
  utelattUtenTrekk,
  type Versjonsinndata,
} from '../poster/utledning.ts';
import {
  erKravpostvarselhjemmel,
  etterBeregningsregel,
  type Krav,
  type Kravpost,
  type Kravpostvarselet,
  type Domenehendelse,
  type Kravpostvarselhjemmel,
  type Standpunkt,
  type Svar,
} from '../../typer.ts';

type Kravversjonsinndata = { kravposter?: Versjonsinndata['poster']; trekker?: readonly unknown[] };

/**
 * Hvorfor kravpostene i den nye kravversjonen strider mot de tidligere versjonene i sporet,
 * eller `null`, etter versjonsregelen for postene (`posteneStrider`). `lagret` sier om
 * innholdet er en lagret versjon eller en kommando, og `andre` er de andre kravversjonene i sporet
 * (`kravversjoneneKravetProevesMot`).
 */
export const kravposteneStrider = (
  ny: Kravversjonsinndata,
  tidligere: readonly Pick<Krav, 'innhold'>[],
  lagret: boolean,
  andre: readonly Pick<Krav, 'innhold'>[]
): string | null =>
  posteneStrider(
    { poster: ny.kravposter, trekker: ny.trekker },
    tidligere.map(kravposterI),
    lagret,
    'kravpost',
    andre.map(kravposterI)
  );

/**
 * Hvorfor den særskilte vederlagsjusteringen i den nye kravversjonen strider mot forrige
 * versjon etter KA-U83, eller `null`.
 */
export function saerskiltStrider(
  ny: Pick<Krav, 'innhold'>,
  tidligere: readonly Krav[]
): string | null {
  const posten = 'den særskilte vederlagsjusteringen';
  const { saerskilt, trekker_saerskilt: trekk } = innholdIVederlaget(ny);
  const forrige = tidligere.at(-1);
  const hadde = forrige !== undefined && harProduktivitetspost(forrige);
  const iForrige = new Map(hadde ? [['produktivitet', { id: 'produktivitet' }]] : []);
  const trekket = trekketStrider(trekk, iForrige, () => posten);
  if (trekket) return trekket;
  if (trekk.length && saerskilt.produktivitet) return `både tar med og trekker ${posten}`;
  if (trekk.length && !kravposterI(ny).length && !Object.keys(saerskilt).length)
    return `har ingen poster igjen når ${posten} er trukket`;
  return utelattUtenTrekk(
    iForrige,
    () => trekk.length > 0 || saerskilt.produktivitet !== undefined,
    () => posten
  );
}

/** Kravposten `id` med varselhjemmelen `hjemmel` i kravet `k`. */
const postenMed = (k: Pick<Krav, 'innhold'>, id: string, hjemmel: Kravpostvarselhjemmel) =>
  kravposterI(k).find((q) => q.id === id && varselhjemmel(q) === hjemmel);

/** Om kravposten `id` i kravet `k` viser til et varsel, etter hvilken som helst bestemmelse. */
const viserTilEtVarsel = (k: Pick<Krav, 'innhold'>, id: string) =>
  kravposterI(k).some((q) => q.id === id && varseletPostenViserTil(q) !== undefined);

/** Om en tidligere versjon i sporet har kravposten med samme varselhjemmel (VS-U49). */
const hattFoer = (
  p: ReturnType<typeof kravposterI>[number],
  hjemmel: Kravpostvarselhjemmel,
  tidligere: readonly Pick<Krav, 'innhold'>[]
) => tidligere.some((k) => postenMed(k, p.id, hjemmel) !== undefined);

/** Den lesbare utledningen et oppslag for de eldre kravene tar. */
type UtledningForVarslene = Pick<Utledning, 'journal' | 'rettinger' | 'spor'>;

/**
 * Kravene i vederlaget som står i journalen, og datoen som gjelder for et krav på dagen `p`, med
 * rettingene sendt til og med den (MM-U63, OV-U98).
 */
function lestPaaDagen(p: SakenPaaDagen<UtledningForVarslene>) {
  const dokumenter = [...dokumenterI(p.saken.journal)];
  const plass = new Map(dokumenter.map((d, i) => [d.id, i]));
  const kjent = (x: { dokument: string }) => plass.has(x.dokument);
  const rettinger = p.rettinger.filter(kjent);
  return {
    krav: p.saken.spor.vederlag.krav.filter(kjent),
    utenfor: p.saken.spor.vederlag.kravUtenforRekken.filter(kjent),
    sendt: (k: Pick<Krav, 'id' | 'dokument'>) =>
      datoEtterRettingene(rettinger, k.id, dagenSendt(k, dokumenter[plass.get(k.dokument)!])),
  };
}

/**
 * VS-U114: varslene i `varsler` et krav sendt dagen `dag` kan vise til, altså de som er sendt samme
 * dag eller før, med datoen etter TEs rettinger i saken `u` (MM-U70, VS-U116). Uten dag, for et
 * krav fra løsningen, alle.
 */
export function varslerSendtTilOgMed<V extends { id: string; dokument: string }>(
  u: UtledningForVarslene,
  varsler: readonly V[],
  dag: string | null
): V[] {
  if (dag === null) return [...varsler];
  const { sendt } = lestPaaDagen(sakenNaa(u));
  return varsler.filter((v) => !foerDagen(dag, sendt(v)));
}

/**
 * OV-U120: kravene utenfor rekken i vederlaget sendt før `dag`, i rekkefølgen de ble sendt, med
 * datoen som gjaldt på dagen `p`. Uten dag alle. Om et krav som legges til, er gyldig, leses på
 * dagen kravet ble sendt, og for et krav fra løsningen nå, med `dag` dagen det sendes (A1 i #2509,
 * OV-U123 punkt 17, OV-U98, OV-U104). Hvilket krav som er varselet for kravposten, leses på dagen
 * saken leses, med `dag` datoen som gjelder for kravversjonen (A2, MM-U63).
 */
export function eldreKravFoer(p: SakenPaaDagen<UtledningForVarslene>, dag: string | null): Krav[] {
  const { utenfor, sendt } = lestPaaDagen(p);
  return sendtFoer(utenfor, sendt, dag);
}

/** Kravene i `krav` sendt før dagen `dag`, i rekkefølgen de ble sendt; uten dag alle. */
const sendtFoer = (
  krav: readonly Krav[],
  sendt: (k: Krav) => string | null,
  dag: string | null
): Krav[] =>
  krav
    .map((k) => ({ k, sendt: sendt(k) }))
    .filter((x) => dag === null || foerDagen(x.sendt, dag))
    .sort((a, b) => (a.sendt ?? '').localeCompare(b.sendt ?? ''))
    .map(({ k }) => k);

/** Kravposten `id` i den siste versjonen i `tidligere` den står i (KA-U75). */
const sistI = (tidligere: readonly Pick<Krav, 'innhold'>[], id: string) =>
  [...tidligere]
    .reverse()
    .map((k) => kravposterI(k).find((q) => q.id === id))
    .find((q) => q !== undefined);

/** Alle kravene i vederlaget, også utenfor rekken, etter datoen de ble sendt. */
function kraveneEtterDatoen(u: Utledning): Krav[] {
  const { krav, utenfor, sendt } = lestPaaDagen(sakenNaa(u));
  return sendtFoer([...utenfor, ...krav], sendt, null);
}

/** Kravposten `id` i kravet som ble sendt sist med den, også når den er trukket (KA-U75, OV-U119). */
export const sisteUtgaveAvKravposten = (u: Utledning, id: string): Kravpost | undefined =>
  sistI(kraveneEtterDatoen(u), id);

/** Den særskilte vederlagsjusteringen i kravet som ble sendt sist med den (KA-U83). */
export const sisteUtgaveAvSaerskilt = (u: Utledning): Produktivitetspost | undefined =>
  kraveneEtterDatoen(u)
    .reverse()
    .map(produktivitetspostI)
    .find((q) => q !== undefined);

/**
 * EO-U65, EO-U69: byggherren har i et svar bedt om tilbud for kravposten `id` (OV-U115 punkt 5a),
 * også i et svar som ikke er det gjeldende.
 */
export const byggherrenHarBedtOmTilbud = (u: Utledning, id: string): boolean =>
  [...u.spor.vederlag.svar, ...u.spor.vederlag.svarUtenforRekken].some((s) =>
    s.standpunkter.some(
      (t) =>
        t.art === 'oppgjoersform' && t.saerskilt === undefined && t.gjelder === id && t.kreverTilbud
    )
  );

/** Om kravpostene `a` og `b` har samme valg av varsel. */
const sammeValg = (a: Pick<Kravpost, 'varsel'> | undefined, b: Pick<Kravpost, 'varsel'>) =>
  a?.varsel?.art === b.varsel?.art && varseletPostenViserTil(a ?? {}) === varseletPostenViserTil(b);

/**
 * VS-U87 punkt 23, sjette setning: en kravpost som hadde oppgjørsformen før, er ny når valget av
 * varsel rettes, og valget gjelder da som for en ny post. Uten valg i forrige versjon var kravet
 * varselet, og posten har ikke noe valg å rette. Uten valg i den nye versjonen står det forrige.
 */
const valgetRettes = (p: Kravpost, tidligere: readonly Pick<Krav, 'innhold'>[]) => {
  const foer = sistI(tidligere, p.id);
  return foer?.varsel !== undefined && p.varsel !== undefined && !sammeValg(foer, p);
};

/**
 * VS-U87 punkt 22: kravversjonen ville vært varselet for kravposten `p` uten et varsel posten viser
 * til. Posten har en oppgjørsform som krever varsel, hadde den ikke i en versjon i `tidligere`, og
 * har ikke et krav i `eldre` med den (OV-U120).
 */
export function kravetVilleVaertVarselet(
  p: Kravpost,
  tidligere: readonly Pick<Krav, 'innhold'>[],
  eldre: readonly Pick<Krav, 'innhold'>[]
): boolean {
  const hjemmel = varselhjemmel(p);
  return (
    hjemmel !== null &&
    !hattFoer(p, hjemmel, tidligere) &&
    !eldre.some((k) => postenMed(k, p.id, hjemmel))
  );
}

/** Versjonene i rekken til og med `k`, eller bare `k` når den ikke står i rekken. */
const rekkenTil = (u: Pick<Utledning, 'spor'>, k: Krav): Krav[] => {
  const rekke = u.spor.vederlag.krav;
  const i = rekke.findIndex((v) => v.id === k.id);
  return i === -1 ? [k] : rekke.slice(0, i + 1);
};

/**
 * VS-U96 punkt 23: varselet kravposten `post` i kravversjonen `k` viser til. Uten valg i versjonen
 * står valget i den forrige, og `undefined` er at kravet er varselet for posten eller ikke sier noe.
 */
export function varseletPostenGjelder(
  u: Pick<Utledning, 'spor'>,
  k: Krav,
  post: string
): string | undefined {
  for (const v of rekkenTil(u, k).reverse()) {
    const q = kravposterI(v).find((x) => x.id === post);
    if (q?.varsel !== undefined) return varseletPostenViserTil(q);
  }
  return undefined;
}

/**
 * VS-U121: om saken nå ikke har noe registrert varsel for kravposten `post` i kravet `k`
 * (`varseletForKravposten`). Skrivingen og visningen leser det herfra.
 */
export const utenRegistrertVarselForPosten = (
  u: UtledningForVarslene,
  k: Krav,
  post: string
): boolean => varseletForKravposten(sakenNaa(u), k, post) === undefined;

/**
 * VS-U87 punkt 22 og OV-U120: varselet for kravposten `post` i kravet `k`, slik saken på dagen `p`
 * har det: saken nå, eller saken på dagen et svar ble sendt (A2 og A3 i #2509, MM-U63). Viser en
 * versjon til et varsel (`varseletPostenGjelder`), er det varselet. Ellers er det kravversjonen i
 * rekken med posten som er sendt først, eller et eldre krav (`kravpostvarsleneIKravet`, VS-U115).
 * `undefined` er at kravet ikke sier noe om varselet.
 */
export function varseletForKravposten(
  p: SakenPaaDagen<UtledningForVarslene>,
  k: Krav,
  post: string
): string | undefined {
  const egen = varseletPostenGjelder(p.saken, k, post);
  if (egen !== undefined) return egen;
  const q = kravposterI(k).find((x) => x.id === post);
  const hjemmel = q && varselhjemmel(q);
  if (!hjemmel) return undefined;
  const l = lestPaaDagen(p);
  // VS-U87 punkt 23, sjette setning: har en versjon rettet valget til at kravet er varselet, gjelder
  // valget som for en ny post.
  const valgt = rekkenTil(p.saken, k)
    .reverse()
    .find((x) => kravposterI(x).find((y) => y.id === post)?.varsel !== undefined);
  const iValget = valgt && varsleneIKravversjonen(l, valgt)[post];
  if (valgt && iValget) return iValget.art === 'gitt' ? iValget.varsel : valgt.id;
  const iRekken = l.krav.some((x) => x.id === k.id) ? l.krav : [k];
  for (const x of etterDatoen(l, iRekken).filter((v) => postenMed(v, post, hjemmel))) {
    const v = varsleneIKravversjonen(l, x)[post];
    if (v) return v.art === 'gitt' ? v.varsel : x.id;
  }
  return undefined;
}

/**
 * Varselet for hver kravpost i `krav` som trenger et, etter kravpostens `id`.
 * - VS-U87 punkt 22: kravet er varselet når ingen tidligere versjon har posten med samme
 *   oppgjørsform, justert for enhetspriser.
 * - Punkt 23: viser kravposten til et varsel, er varselet gitt der (`varselvalgetMangler` i
 *   `spor/vederlag/kommando.ts`). Et valg som rettes i en ny versjon, gjelder som for en ny post.
 * - OV-U120: ellers det første kravet i `eldre` med posten og samme varselhjemmel, med
 *   vilkår 3 prøvd mot det og `tidligere`.
 * `tidligere` er versjonene sendt før `krav`, i rekken for et nytt krav og etter datoen som gjelder
 * når saken leses (`kravpostvarsleneIKravet`, VS-U115), og `eldre` kravene utenfor rekken sendt før
 * `krav` i rekkefølgen de ble sendt (`eldreKravFoer`).
 */
export function kravpostvarslene(
  krav: Pick<Krav, 'innhold'>,
  tidligere: readonly Pick<Krav, 'innhold'>[],
  eldre: readonly Pick<Krav, 'id' | 'innhold'>[]
): Record<string, Kravpostvarselet> {
  const ut: Record<string, Kravpostvarselet> = {};
  for (const p of kravposterI(krav)) {
    const hjemmel = varselhjemmel(p);
    if (hjemmel === null || (hattFoer(p, hjemmel, tidligere) && !valgetRettes(p, tidligere)))
      continue;
    const gitt = varseletPostenViserTil(p);
    const iEldre = eldre.find((k) => postenMed(k, p.id, hjemmel));
    if (gitt) ut[p.id] = { art: 'gitt', varsel: gitt };
    else if (!iEldre) ut[p.id] = { art: 'kravet' };
    else if (![...eldre, ...tidligere].some((k) => viserTilEtVarsel(k, p.id)))
      ut[p.id] = { art: 'gitt', varsel: iEldre.id };
  }
  return ut;
}

/**
 * OV-U120: varselet for hver kravpost i kravet `k` som trenger et, slik saken på dagen `p` har det
 * (`kravpostvarslene`). De eldre kravene og rekkefølgen mellom dem leser datoen som gjelder
 * (`eldreKravFoer`, A2 i #2509, MM-U63), og de tidligere kravversjonene er de som er sendt før
 * kravet etter den datoen (VS-U115). Kravet som er sendt først, er varselet, så en kravversjon sendt
 * før det eldre kravet gjør det ikke til varselet (vilkår 4). Et krav utenfor rekken er heller ikke
 * varselet når en kravversjon eller et annet krav utenfor rekken viser til et varsel for posten
 * (vilkår 3).
 */
export function kravpostvarsleneIKravet(
  p: SakenPaaDagen<UtledningForVarslene>,
  k: Krav
): Record<string, Kravpostvarselet> {
  return varsleneIKravversjonen(lestPaaDagen(p), k);
}

/**
 * VS-U115: kravene i `krav` i rekkefølgen de ble sendt, etter datoen som gjelder. Samme dag avgjør
 * plassen i `krav`.
 */
const etterDatoen = (l: ReturnType<typeof lestPaaDagen>, krav: readonly Krav[]): Krav[] =>
  krav
    .map((x, j) => ({ x, j, sendt: l.sendt(x) ?? '' }))
    .sort((a, b) => a.sendt.localeCompare(b.sendt) || a.j - b.j)
    .map(({ x }) => x);

function varsleneIKravversjonen(
  l: ReturnType<typeof lestPaaDagen>,
  k: Krav
): Record<string, Kravpostvarselet> {
  const i = l.krav.findIndex((x) => x.id === k.id);
  // VS-U115: de tidligere kravversjonene er de som er sendt før (`etterDatoen`).
  const rekken = etterDatoen(l, l.krav);
  const tidligere = i === -1 ? [] : rekken.slice(0, rekken.indexOf(l.krav[i]));
  const eldre = sendtFoer(
    l.utenfor.filter((x) => x.id !== k.id),
    l.sendt,
    l.sendt(k)
  );
  const varslene = kravpostvarslene(k, tidligere, eldre);
  const ut: Record<string, Kravpostvarselet> = {};
  for (const q of kravposterI(k)) {
    const v = varslene[q.id];
    if (!v) continue;
    const e = v.art === 'gitt' ? l.utenfor.find((x) => x.id === v.varsel) : undefined;
    if (e && [...l.krav, ...l.utenfor].some((x) => viserTilEtVarsel(x, q.id))) continue;
    ut[q.id] = v;
  }
  return ut;
}

/**
 * OV-U120: kravpostene som har et krav utenfor rekken som varsel, for hver kravversjon i rekken,
 * slik saken på dagen `p` har det (`kravpostvarsleneIKravet`, A2 i #2509).
 */
export function varslerIEldreKrav(p: SakenPaaDagen<UtledningForVarslene>): VarselIEtEldreKrav[] {
  const l = lestPaaDagen(p);
  if (!l.utenfor.length) return [];
  return l.krav.flatMap((k) => {
    const varslene = varsleneIKravversjonen(l, k);
    return kravposterI(k).flatMap((q) => {
      const v = varslene[q.id];
      const e = v?.art === 'gitt' ? l.utenfor.find((x) => x.id === v.varsel) : undefined;
      return e ? [{ gjelder: q.id, hjemmel: varselhjemmel(q)!, dokument: e.dokument }] : [];
    });
  });
}

/**
 * MM-U64: for hvert svar på vederlaget, de eldre kravene som var varselet da svaret ble
 * sendt. Alle kravene utenfor rekken i saken regnes med, og rettingene som står før svaret og er
 * sendt til og med dagen det ble sendt (som `gjaldtVedSvaret` i `utledning/utled.ts`, OV-U98,
 * OV-U104).
 */
export function varslerIEldreKravVedSvarene(u: Utledning): Record<string, VarselIEtEldreKrav[]> {
  const ut: Record<string, VarselIEtEldreKrav[]> = {};
  if (!u.spor.vederlag.kravUtenforRekken.length) return ut;
  const foer: Retting[] = [];
  for (const d of dokumenterI(u.journal)) {
    for (const s of d.svar.filter((x) => x.spor === 'vederlag')) {
      ut[s.id] = varslerIEldreKrav(
        sakenPaaDagen({ ...u, rettinger: [...foer] }, dagenSendt({ id: s.id, dokument: d.id }, d))
      );
    }
    foer.push(...u.rettinger.filter((r) => r.dokument === d.id));
  }
  return ut;
}

/**
 * Hvorfor en kravpost i den nye kravversjonen viser til et varsel den ikke kan vise til, eller
 * `null` (VS-U50, VS-U54). Kravposten må trenge varselet etter § 34.3.3 eller § 34.4 og være
 * varsel for seg (VS-U49), og varselet må stå i saken før kravet med samme bestemmelse.
 * `varsler` er varslene etter § 34.3.3 og § 34.4 før kravet og sendt samme dag eller før det
 * (VS-U114), og `eldre` kravene utenfor rekken sendt før det, som også er tidligere versjoner
 * (OV-U118, OV-U120).
 */
export function kravpostvarseletStrider(
  ny: Pick<Krav, 'innhold'>,
  iRekken: readonly Pick<Krav, 'innhold'>[],
  varsler: readonly { id: string; hjemmel: string }[],
  eldre: readonly Pick<Krav, 'innhold'>[]
): string | null {
  const tidligere = [...eldre, ...iRekken];
  for (const [i, p] of kravposterI(ny).entries()) {
    if (p.varsel === undefined) continue;
    const posten = p.betegnelse ? `kravposten ${p.betegnelse}` : `kravpost nr. ${i + 1}`;
    const hjemmel = varselhjemmel(p);
    const valget = p.varsel.art === 'gitt' ? 'viser til et varsel' : 'sier at kravet er varselet';
    if (hjemmel === null)
      return `${posten} ${valget}, men oppgjørsformen krever ikke varsel etter punkt 34.3.3 eller 34.4`;
    // KA-U75: også en kravpost som er trukket og tas med igjen, sammenlignes med siste versjon den
    // sto i. VS-U87 punkt 23: et valg i forrige versjon kan rettes.
    if (hattFoer(p, hjemmel, tidligere) && sistI(tidligere, p.id)?.varsel === undefined)
      return `${posten} ${valget}, men hadde oppgjørsformen i en tidligere kravversjon`;
    const gitt = varseletPostenViserTil(p);
    if (gitt !== undefined && !varsler.some((v) => v.id === gitt && v.hjemmel === hjemmel))
      return `${posten} viser til et varsel som ikke er et varsel etter punkt ${hjemmel} sendt eller registrert i saken før kravet`;
  }
  return null;
}

/**
 * VS-U50, VS-U54: en kravpost viser bare til et varsel for posten som står før kravet. `eldre`
 * gir kravene utenfor rekken sendt før kravversjonen og lagt til før den (OV-U120, MM-U50).
 */
function kontrollerKravpostvarslene(
  krav: readonly Krav[],
  utenfor: readonly Krav[],
  varsler: readonly LestVarsel[],
  bakover: Bakover,
  ugyldig: Ugyldig,
  eldre: (k: Krav) => readonly Krav[],
  sendtFoerKravet: (v: LestVarsel, k: Krav) => boolean
): void {
  const foer = (k: Krav) =>
    varsler.filter(
      (v) => erKravpostvarselhjemmel(v.hjemmel) && bakover(k.id, v.id) && sendtFoerKravet(v, k)
    );
  krav.forEach((k, i) => {
    const strid = kravpostvarseletStrider(k, krav.slice(0, i), foer(k), eldre(k));
    if (strid) ugyldig(k.id, strid);
  });
  // VS-U50 og VS-U114 gjelder også et krav lagt til utenfor rekken.
  for (const k of utenfor) {
    const strid = kravpostvarseletStrider(k, [], foer(k), []);
    if (strid) ugyldig(k.id, strid);
  }
}

/**
 * OV-U23, KA-U57 (c): svaret på vederlaget har ett beløp for hver post i kravet og ingen
 * andre. Oppgjørsformen står rett foran beløpet for samme kravpost (leseren), så den følger med.
 */
function kontrollerPostene(s: Svar, krav: Krav, ugyldig: Ugyldig): void {
  const noekler = (poster: [string, string][]) =>
    poster
      .map((p) => JSON.stringify(p))
      .sort()
      .join();
  const iSvaret = noekler(
    s.standpunkter.flatMap((p): [string, string][] =>
      p.art !== 'beloep'
        ? []
        : [p.gjelder !== undefined ? ['kravpost', p.gjelder] : ['saerskilt', String(p.saerskilt)]]
    )
  );
  const iKravet = noekler([
    ...kravposterI(krav).map((p): [string, string] => ['kravpost', p.id]),
    ...(harProduktivitetspost(krav) ? [['saerskilt', 'produktivitet'] as [string, string]] : []),
  ]);
  if (iSvaret !== iKravet) ugyldig(s.id, 'beløpene i svaret er ikke de samme postene som i kravet');
  const poster = new Map(kravposterI(krav).map((p) => [p.id, p]));
  for (const p of s.standpunkter) {
    const grunn = kravpoststandpunktetStrider(p, poster, produktivitetspostI(krav));
    if (grunn) ugyldig(s.id, grunn);
  }
}

/**
 * VS-U96 punkt 38: svaret bare på varselet har bare standpunktene til varselet etter § 34.3.3
 * første ledd eller § 34.4 og til justeringen, og hvert passer til kravposten det gjelder.
 */
function kontrollerVarslenePaaPostene(s: Svar, krav: Krav, ugyldig: Ugyldig): void {
  const poster = new Map(kravposterI(krav).map((p) => [p.id, p]));
  const omKravpostene = s.standpunkter.filter(
    (p) => p.art !== 'rettidighet' || p.hjemmel !== '34.1.2'
  );
  if (!omKravpostene.length)
    ugyldig(s.id, 'svaret bare på varselet mangler standpunktet til varselet for en kravpost');
  for (const p of omKravpostene) {
    if (!(p.art === 'justering' || (p.art === 'rettidighet' && erKravpostvarselhjemmel(p.hjemmel))))
      ugyldig(
        s.id,
        'svaret bare på varselet har et annet standpunkt enn til varselet for en kravpost'
      );
    const grunn = kravpoststandpunktetStrider(p, poster, undefined);
    if (grunn) ugyldig(s.id, grunn);
  }
}

/**
 * Hvorfor et standpunkt som gjelder en kravpost, ikke passer til kravposten i kravet, eller
 * `null`: standpunktet til oppgjørsformen har TEs oppgjørsform som hjemmel, rettidigheten etter
 * § 34.3.3 eller § 34.4 gjelder en kravpost som trenger det varselet (KA-U64), justeringen
 * gjelder en kravpost med justerte enhetspriser (KA-U68), og beløpet har ikke et beløp for en
 * kravpost etter en beregningsregel (OV-U115 punkt 5).
 */
function kravpoststandpunktetStrider(
  p: Standpunkt,
  poster: ReadonlyMap<string, ReturnType<typeof kravposterI>[number]>,
  saerskilt: Produktivitetspost | undefined
): string | null {
  if (p.art === 'oppgjoersform') {
    // OV-U106: standpunktet til oppgjørsformen for den særskilte posten.
    const post = p.saerskilt ? saerskilt : poster.get(p.gjelder!);
    return post && OPPGJOERSHJEMMEL[post.oppgjoersform] === p.hjemmel
      ? null
      : 'standpunktet til oppgjørsformen har ikke TEs oppgjørsform for posten som hjemmel';
  }
  if (p.art === 'rettidighet' && erKravpostvarselhjemmel(p.hjemmel)) {
    const post = poster.get(p.gjelder);
    return post && varselhjemmel(post) === p.hjemmel
      ? null
      : `rettidigheten etter § ${p.hjemmel} gjelder ikke en kravpost som trenger det varselet`;
  }
  if (p.art === 'justering') {
    const post = poster.get(p.gjelder);
    return post && justerteEnhetspriser(post)
      ? null
      : 'justeringen gjelder ikke en kravpost med justerte enhetspriser';
  }
  // OV-U115 punkt 5, OV-U106: en post etter en beregningsregel har ikke et beløp i svaret.
  if (p.art === 'beloep' && p.godkjent !== undefined) {
    const post = p.saerskilt ? saerskilt : poster.get(p.gjelder!);
    return post && etterBeregningsregel(post)
      ? 'standpunktet til beløpet har et beløp for en kravpost etter en beregningsregel'
      : null;
  }
  return null;
}

/** Kontrollene i vederlaget, som `utledning/kontroller.ts` slår opp gjennom `KONTROLLER`. */
export const KONTROLLER_I_VEDERLAGET = {
  kravet: (k, tidligere, andre) =>
    kravposteneStrider(innholdIVederlaget(k), tidligere, true, andre) ??
    saerskiltStrider(k, tidligere),
  kravene: kontrollerKravpostvarslene,
  svaret: kontrollerPostene,
  svaretBarePaaVarselet: kontrollerVarslenePaaPostene,
  leserDatoen: false,
  svaretKanGodtas: () => true,
  saken: () => {},
} satisfies Sporskontroller;

/**
 * Byggherrens siste standpunkt til varselet for hver kravpost i `svarene` på vederlaget, valgt av
 * innsamleren (`svareneFoer`, #2750), og til varselet etter § 34.1.2 og § 34.1.3
 * (`sisteStandpunktTilVarslene`). Standpunktet i et svar foran et eldre krav som er varselet for
 * kravposten, regnes ikke (OV-U120). En påberopelse som sto mot varselet før en retting, står også
 * mot varselet etter den (MM-U64). Et standpunkt til en kravpost regnes bare når posten gjelder det
 * samme varselet i `svaretGjelder` som i kravversjonen standpunktet ble tatt til (VS-U96 punkt 7 og
 * 23). `svaretGjelder` er kravversjonen det nye svaret gjelder, ellers den som var gjeldende på dagen.
 */
export function standpunkteneISvarene(
  p: SakenPaaDagen,
  svarene: readonly { s: Svar; dag: string; lagtTil: boolean; paaVarselet: boolean }[],
  svaretGjelder?: string
): StandpunktTilVarselet[] {
  const u = p.saken;
  const { krav, kravUtenforRekken } = u.spor.vederlag;
  const plass = new Map([...dokumenterI(u.journal)].map((d, i) => [d.id, i]));
  // A3 i #2509.
  const eldre = varslerIEldreKrav(p);
  const vedSvaret = varslerIEldreKravVedSvarene(u);
  const kravet =
    krav.find((k) => k.id === svaretGjelder) ?? kravversjonenPaaDagen(p, 'vederlag') ?? undefined;
  const gjelderSammeVarsel = (s: Svar, q: Standpunkt): boolean => {
    if (q.art !== 'rettidighet' || !erKravpostvarselhjemmel(q.hjemmel)) return true;
    const besvart = krav.find((k) => k.id === s.gjelder);
    if (!kravet || !besvart || besvart === kravet) return true;
    const [da, naa] = [besvart, kravet].map((k) => varseletForKravposten(p, k, q.gjelder));
    return da === undefined || naa === undefined || da === naa;
  };
  return sisteStandpunktTilVarslene(
    svarene.map((x) => {
      const s = utenStandpunkterForanEldreKrav(x.s, eldre, plass, vedSvaret[x.s.id]);
      return {
        ...x,
        paaKravet: x.s.gjelder === kravet?.id,
        s: { ...s, standpunkter: s.standpunkter.filter((q) => gjelderSammeVarsel(x.s, q)) },
      };
    }),
    // VS-U77 punkt 34: også en kravpost som er trukket i en senere versjon, for et svar på en
    // eldre versjon (OV-U103). Kravposten har samme id i alle versjonene.
    [
      ...new Map(
        [...kravUtenforRekken, ...krav].flatMap(kravposterI).map((p) => [p.id, p])
      ).values(),
    ]
  );
}

/**
 * VS-U86 punkt 14 (VS-U82): det egne utsagnet om kunnskapsdatoen viser bakover til varselet etter
 * § 34.1.3 eller til et vederlagskrav med posten etter annet ledd. Datoen i vederlagskravet står
 * bare i den første versjonen som krever posten (D-2 i BF-48, VS-U85).
 */
export function kontrollerKunnskapsdatoene(
  utsagn: readonly Utsagn<'kunnskapsdato'>[],
  vederlag: Pick<Sporutledning, 'krav'>,
  varsler: readonly LestVarsel[],
  kravMedUten: Map<string, Krav>,
  bakover: Bakover,
  ugyldig: Ugyldig
): void {
  const etter3413 = new Set(varsler.filter((v) => v.hjemmel === '34.1.3').map((v) => v.id));
  for (const x of utsagn) {
    const krav = kravMedUten.get(x.gjelder);
    const kanGjelde =
      etter3413.has(x.gjelder) ||
      (krav !== undefined && krav.spor === 'vederlag' && harProduktivitetspost(krav));
    if (!kanGjelde || !bakover(x.id, x.gjelder))
      ugyldig(
        x.id,
        'opplysningen om kunnskapsdatoen viser ikke til et varsel etter § 34.1.3 før den'
      );
  }
  const foerste = vederlag.krav.find(harProduktivitetspost);
  for (const k of vederlag.krav)
    if (k !== foerste && kunnskapsdatoIKravet(k) !== undefined)
      ugyldig(
        k.id,
        'kunnskapsdatoen etter § 34.1.3 står i en kravversjon som ikke er den første med posten etter annet ledd'
      );
}

/**
 * TEs opplysninger om kunnskapsdatoen etter § 34.1.3 annet ledd (`Kunnskapsopplysning`), i
 * rekkefølgen i journalen: varselet etter § 34.1.3 og vederlagskravet med datoen, og hvert eget
 * utsagn (VS-U86 punkt 12 og 14). Den første og hvert utsagn blir TEs siste opplysning; datoen i
 * et varsel eller krav etter det står som opplysningen i det brevet (VS-U85).
 */
export function opplysningerOmKunnskapsdatoen(
  journal: readonly Domenehendelse[],
  vederlag: Pick<Sporutledning, 'krav' | 'kravUtenforRekken'>,
  varsler: readonly LestVarsel[],
  utsagn: readonly Utsagn<'kunnskapsdato'>[]
): Kunnskapsopplysning[] {
  const krav = new Set([...vederlag.krav, ...vederlag.kravUtenforRekken].map((k) => k.id));
  const varslene = new Set(varsler.map((v) => v.id));
  const egne = new Set(utsagn.map((x) => x.id));
  const ut: Kunnskapsopplysning[] = [];
  const legg = (id: string, dokument: string, dato: string, egen: boolean) =>
    ut.push({ id, dokument, dato, blirSiste: egen || ut.length === 0 });
  for (const h of journal) {
    if (h.art !== 'dokument') continue;
    const d = h.dokument;
    for (const k of d.krav) {
      const dato = krav.has(k.id) ? kunnskapsdatoIKravet(k) : undefined;
      if (dato !== undefined) legg(k.id, d.id, dato, false);
    }
    for (const u of d.utsagn) {
      if (u.art === 'varsel' && varslene.has(u.id) && u.klar_over_utgiftene !== undefined)
        legg(u.id, d.id, u.klar_over_utgiftene, false);
      if (u.art === 'kunnskapsdato' && egne.has(u.id))
        legg(u.id, d.id, u.klar_over_utgiftene, true);
    }
  }
  return ut;
}

/** TEs siste opplysning om kunnskapsdatoen etter § 34.1.3 (VS-U85), eller `null`. */
export const sisteKunnskapsdato = (
  u: Pick<Utledning, 'kunnskapsdatoer'>
): Kunnskapsopplysning | null => u.kunnskapsdatoer.filter((o) => o.blirSiste).at(-1) ?? null;

const uten = <T extends object, F extends string>(x: T, felt: F): Omit<T, F> =>
  Object.fromEntries(Object.entries(x).filter(([navn]) => navn !== felt)) as Omit<T, F>;

/** Kravposten uten varselet den viste til, som står i den versjonen (VS-U54). */
const utenVarselet = (post: Kravpost): Kravpost => uten(post, 'varsel');

/**
 * Den særskilte posten i kravet med posten i standpunktet som ID (`postenIStandpunktet`), uten datoen
 * etter punkt 34.1.3, som ikke oppgis på nytt (VS-U86 punkt 12).
 */
function produktivitetenI(krav: Krav): (Produktivitetspost & { id: 'produktivitet' })[] {
  const post = produktivitetspostI(krav);
  return post ? [{ id: 'produktivitet', ...uten(post, 'klar_over_utgiftene') }] : [];
}

/** KA-U92: `Sporsenighetsvei` i vederlaget. Postene byggherren satte til 0 kr, trekkes. */
export const ENIGHETSVEI_I_VEDERLAGET: Sporsenighetsvei = (svar, besvart, gjeldende) => {
  const beloepene = beloepeneILagene(svar.utregning);
  if ([...beloepene.values()].every((lagene) => lagene.every((b) => b === 0)))
    return { art: 'trekk' };
  if (
    svar.standpunkter.some(
      (s) => erInnsigelseIVederlaget(s) || (s.art === 'rettidighet' && !s.iTide)
    ) ||
    [...beloepene.values()].some((lagene) => lagene[0] === null)
  )
    return { art: 'nytt_svar' };
  const godkjent = (id: string) => beloepene.get(id)?.[0] ?? 0;
  const kravposter = kravposterI(besvart)
    .filter((p) => godkjent(p.id) > 0)
    .map((p) => ({ ...utenVarselet(p), beloep: godkjent(p.id) }));
  const saerskilt = produktivitetenI(besvart)
    .filter((p) => godkjent(p.id) > 0)
    .map((p) => ({ ...p, beloep: godkjent(p.id) }));
  const postene = motForrigeVersjon(kravposter, kravposterI(gjeldende).map(utenVarselet));
  const saerskilte = motForrigeVersjon(saerskilt, produktivitetenI(gjeldende));
  if (postene.uendret && saerskilte.uendret) return null;
  return {
    art: 'nytt_krav',
    innhold: {
      ...(kravposter.length ? { kravposter } : {}),
      ...(saerskilt.length ? { saerskilt: { produktivitet: uten(saerskilt[0]!, 'id') } } : {}),
      ...(postene.trekker.length ? { trekker: postene.trekker } : {}),
      ...(saerskilte.trekker.length ? { trekker_saerskilt: saerskilte.trekker } : {}),
    },
  };
};
