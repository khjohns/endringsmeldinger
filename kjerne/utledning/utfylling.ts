/**
 * Det som fylles inn i sporene etter at relasjonene er lest: gjeldende krav og svar,
 * svarberegningene, datoopplysningene, kunnskapsdatoene, svarene på forholdet, enighetene og
 * det subsidiære.
 */

import { enighetsgrunnlag } from '../frosset/standpunkt.ts';
import { sisteKunnskapsdato } from '../spor/vederlag/utledning.ts';
import type { ForesporselOgSvar } from '../spor/frist/frysing.ts';
import {
  erKravpostvarselhjemmel,
  type Krav,
  KRAVSPOR,
  type Spor,
  SPOR,
  type Svar,
  VARSELSPOR,
  erKravspor,
} from '../typer.ts';
import { del } from './bortfallet.ts';
import { grunnerFraForholdet } from '../spor/forhold/frysing.ts';
import { ikkeErstattet, sisteSvaret } from './gjeldende.ts';
import { kontrollerI } from './kontroller.ts';
import type {
  Datoopplysning,
  Enighet,
  Kunnskapsopplysning,
  LestVarsel,
  Sporutledning,
  Svarberegning,
  Utsagn,
} from './typer.ts';

/**
 * OV-U144: sporene delt i det som står, og det som er falt bort (`falt`), med varslene, forespørslene og
 * gjeldende krav og svar i hver del.
 */
export function delSporene(
  sporene: Record<Spor, Sporutledning>,
  falt: ReadonlyMap<string, unknown>,
  varsler: readonly LestVarsel[],
  foresporsler: readonly ForesporselOgSvar[]
): { staar: Record<Spor, Sporutledning>; bortfalt: Record<Spor, Sporutledning> } {
  const staar = { ...sporene };
  const bortfalt = { ...sporene };
  for (const n of SPOR) ({ staar: staar[n], bortfalt: bortfalt[n] } = del(sporene[n], falt));
  for (const [delen, med] of [
    [staar, false],
    [bortfalt, true],
  ] as const)
    fyllSporene(
      delen,
      varsler.filter((v) => falt.has(v.id) === med),
      foresporsler.filter((f) => falt.has(f.foresporsel) === med)
    );
  return { staar, bortfalt };
}

/** Varslene, forespørslene og gjeldende krav og svar. */
function fyllSporene(
  spor: Record<Spor, Sporutledning>,
  varsler: readonly LestVarsel[],
  besvart: ForesporselOgSvar[]
): void {
  for (const v of varsler) {
    const s = spor[VARSELSPOR[v.hjemmel]];
    if (erKravpostvarselhjemmel(v.hjemmel)) s.kravpostvarsler.push(v);
    else {
      const forrige = s.varsler[v.hjemmel];
      if (forrige) s.tidligereVarsler.push(forrige);
      s.varsler[v.hjemmel] = v;
    }
  }
  spor.frist.foresporsler = besvart;
  for (const n of SPOR) {
    const sp = spor[n];
    sp.gjeldendeKrav = sp.krav.at(-1) ?? null;
    sp.sisteSvar = sisteSvaret(sp.krav, sp.svar);
    sp.gjeldendeSvar = sp.sisteSvar?.gjelder === sp.gjeldendeKrav?.id ? sp.sisteSvar : null;
  }
}

export function svarberegninger(alleSvar: Map<string, Svar>): Record<string, Svarberegning> {
  const svar: Record<string, Svarberegning> = {};
  for (const s of alleSvar.values()) {
    svar[s.id] = {
      svar: s,
      virkninger: s.beslutningsgrunnlag.virkninger,
      datoopplysning: null,
      varselendringer: [],
      kunnskapsdato: null,
      forholdssvaret: null,
    };
  }
  return svar;
}

/**
 * Designdelen i samlevedtaket for retting av sendt brev (MM-U59): opplysningen om datoen som var
 * TEs siste da svaret på grunnlaget ble gitt.
 */
export function settDatoopplysningene(
  svar: Record<string, Svarberegning>,
  datoopplysninger: readonly Datoopplysning[],
  versjonen: (id: string) => number
): void {
  for (const b of Object.values(svar))
    if (kontrollerI(b.svar.spor).leserDatoen)
      b.datoopplysning =
        datoopplysninger.filter((o) => versjonen(o.id) < versjonen(b.svar.id)).at(-1)?.id ?? null;
}

/** U-8 i BF-48 (VS-U86 punkt 15): TEs siste opplysning om kunnskapsdatoen da svaret i vederlaget ble sendt. */
export function settKunnskapsdatoene(
  svar: Record<string, Svarberegning>,
  kunnskapsdatoer: readonly Kunnskapsopplysning[],
  versjonen: (id: string) => number
): void {
  for (const b of Object.values(svar))
    if (b.svar.spor === 'vederlag')
      b.kunnskapsdato =
        sisteKunnskapsdato({
          kunnskapsdatoer: kunnskapsdatoer.filter((o) => versjonen(o.id) < versjonen(b.svar.id)),
        })?.id ?? null;
}

/**
 * `Svarberegning.forholdssvaret` for hvert svar på vederlag og frist: svaret på forholdet i samme
 * brev (OV-U32), ellers det siste svaret på påberopelsen før brevet, som frysingen leser (#2057).
 */
export function settForholdssvarene(
  svar: Record<string, Svarberegning>,
  forhold: readonly Svar[],
  versjonen: (id: string) => number
): void {
  for (const b of Object.values(svar)) {
    const s = b.svar;
    if (!erKravspor(s.spor)) continue;
    const foer = forhold.filter((g) => versjonen(g.id) < versjonen(s.id));
    const kilde =
      forhold.find((g) => g.dokument === s.dokument) ??
      (s.paaberopelse === null ? undefined : ikkeErstattet(foer, s.paaberopelse)[0]);
    b.forholdssvaret = kilde?.id ?? null;
  }
}

/**
 * Enigheten i hvert spor: en aksept av svaret, eller sammenfall i svaret. Enigheten om det gjeldende
 * svaret er `enighet`, og enighetene om de andre svarene `enigheterOmEldreSvar` (OV-U110).
 */
export function settEnighetene(
  spor: Record<Spor, Sporutledning>,
  aksepter: readonly Utsagn<'aksept'>[],
  hendelsen: (id: string) => string,
  versjonen: (id: string) => number
): void {
  const aksepten = new Map(aksepter.map((a) => [a.gjelder, a]));
  const enighetOm = (s: Svar): Enighet | null => {
    const aksept = aksepten.get(s.id);
    if (aksept)
      return {
        grunnlag: enighetsgrunnlag(s, 'aksept'),
        holder: hendelsen(aksept.id),
        aksept: aksept.id,
      };
    if (s.beslutningsgrunnlag.sammenfall)
      return { grunnlag: enighetsgrunnlag(s, 'sammenfall'), holder: s.id, aksept: null };
    return null;
  };
  for (const n of SPOR) {
    const g = spor[n].gjeldendeSvar;
    spor[n].enighet = g ? enighetOm(g) : null;
    spor[n].enigheterOmEldreSvar = [...spor[n].svar]
      .filter((s) => s !== g)
      .sort((a, b) => versjonen(a.id) - versjonen(b.id))
      .flatMap((s) => enighetOm(s) ?? []);
  }
}

/**
 * GR-U34 punkt 12 og 14, #342, #3450: svaret i sporet er subsidiært til det siste svaret på
 * forholdet, fra og med påberopelsen det ble regnet mot. Venter en ny påberopelse på svar, gjelder
 * svaret på den forrige, også når den er falt bort (OV-U144). Et krav uten svar leses mot den siste
 * påberopelsen alene, og et spor uten krav har ingen grunner.
 *
 * `forholdet` er hele rekken, både det som står, og det som er falt bort. Det leses av
 * `paaberopelse` og rekken, ikke av rekkefølgen i journalen. `faltBortFoer` sier at kravet var falt
 * bort da påberopelsen ble sendt, så den gjelder ikke kravet. `iSammeRekke` sier at to krav står,
 * eller falt bort ved det samme: svaret på et krav i en tidligere rekke gjelder ikke det nye.
 */
export function settSubsidiaer(
  spor: Record<Spor, Sporutledning>,
  forholdet: Sporutledning,
  svar: Record<string, Svarberegning>,
  faltBortFoer: (paaberopelse: Krav, krav: string) => boolean,
  iSammeRekke: (krav: string, annet: string) => boolean
): void {
  for (const n of KRAVSPOR) {
    const { sisteSvar, gjeldendeKrav: krav } = spor[n];
    const svaret = sisteSvar && krav && iSammeRekke(sisteSvar.gjelder, krav.id) ? sisteSvar : null;
    const rekken = krav ? forholdet.krav.filter((p) => !faltBortFoer(p, krav.id)) : [];
    const fra = svaret ? rekken.findIndex((p) => p.id === svaret.paaberopelse) : -1;
    const kilde = sisteSvaret(rekken.slice(fra), forholdet.svar);
    spor[n].subsidiaer = kilde
      ? grunnerFraForholdet(svar[kilde.id].svar, svar[kilde.id].svar.beslutningsgrunnlag)
      : [];
  }
}
