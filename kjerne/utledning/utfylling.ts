/**
 * Det som fylles inn i sporene etter at relasjonene er lest: gjeldende krav og svar,
 * svarberegningene, datoopplysningene, kunnskapsdatoene, svarene på forholdet, enighetene og
 * det subsidiære.
 */

import { dagenSendt, dokumenterI, erRegistrert, foerDagen } from '../format/leser.ts';
import { enighetsgrunnlag } from '../frosset/standpunkt.ts';
import type { ForesporselOgSvar } from '../spor/frist/frysing.ts';
import {
  type Domenehendelse,
  erKravpostvarselhjemmel,
  erVarselhjemmel,
  type Krav,
  KRAVSPOR,
  type Spor,
  SPOR,
  type Standpunkt,
  type Svar,
  VARSELSPOR,
  erKravspor,
} from '../typer.ts';
import { sakenNaa } from './rettingen.ts';
import { grunnerFraForholdet } from '../spor/forhold/frysing.ts';
import { datoenDetBleSendt, datoenSomGjelder, kunnskapsdatoenSendtTil } from './dagene.ts';
import { forholdssvaretPaaDagen, ikkeErstattet, sisteSvaret } from './gjeldende.ts';
import { kontrollerI } from './kontroller.ts';
import type {
  Datoopplysning,
  Enighet,
  Enkeltvarselhjemmel,
  Kunnskapsopplysning,
  LestVarsel,
  Sporutledning,
  Svarberegning,
  Utledning,
  Utsagn,
} from './typer.ts';
import { varseletFoerBrevet } from './varslene.ts';

/**
 * OV-U5, HF-U1, VS-U86 punkt 10, punkt 21 og 22 i samlevedtaket for sendte brev (MM-U60): et svar
 * står med virkningen det hadde, også når TE etter svaret har oppgitt et varsel sendt før svaret,
 * og det er et annet enn påberopelsen etter § 32.2, § 33.4, § 34.1.2 eller § 34.1.3 gjaldt. Det
 * andre er det første varselet saken kjenner nå, slik et nytt svar leser det (`varseletFoerBrevet`,
 * VS-U98, VS-U99). Et varsel registrert før svaret, en retting av datoen (MM-U63) og et varsel
 * sendt fra løsningen etter svaret er ikke et slikt varsel. Visningen sier det (#2537).
 */
export function settAnnetVarsel(
  u: Utledning,
  svar: Record<string, Svarberegning>,
  versjonen: (id: string) => number,
  dokumentet: (id: string) => string
): void {
  const foerst = new Map<Enkeltvarselhjemmel, string | undefined>();
  const oppgittEtter = (varsel: string, s: Svar) =>
    versjonen(varsel) > versjonen(s.id) &&
    foerDagen(
      datoenSomGjelder(u, { id: varsel, dokument: dokumentet(varsel) }),
      datoenDetBleSendt(u, s)
    );
  const annet = (s: Svar) => (p: Standpunkt) => {
    if (
      p.art !== 'rettidighet' ||
      !erVarselhjemmel(p.hjemmel) ||
      erKravpostvarselhjemmel(p.hjemmel)
    )
      return false;
    if (!foerst.has(p.hjemmel)) foerst.set(p.hjemmel, varseletFoerBrevet(sakenNaa(u), p.hjemmel));
    const varsel = foerst.get(p.hjemmel);
    return varsel !== undefined && p.gjelder !== varsel && oppgittEtter(varsel, s);
  };
  for (const b of Object.values(svar))
    b.gjaldtEtAnnetVarsel = b.svar.standpunkter.filter(annet(b.svar)).map((p) => p.id);
}

/** Varslene, forespørslene, gjeldende krav og svar, og om sporet er trukket. */
export function fyllSporene(
  spor: Record<Spor, Sporutledning>,
  varsler: readonly LestVarsel[],
  besvart: ForesporselOgSvar[],
  trekk: readonly Utsagn<'trekk'>[],
  alleKrav: Map<string, Krav>
): void {
  for (const v of varsler)
    if (erKravpostvarselhjemmel(v.hjemmel)) spor[VARSELSPOR[v.hjemmel]].kravpostvarsler.push(v);
    else spor[VARSELSPOR[v.hjemmel]].varsler[v.hjemmel] = v;
  spor.frist.foresporsler = besvart;
  for (const n of SPOR) {
    const sp = spor[n];
    sp.gjeldendeKrav = sp.krav.at(-1) ?? null;
    sp.gjeldendeSvar = sp.gjeldendeKrav
      ? (ikkeErstattet(sp.svar, sp.gjeldendeKrav.id)[0] ?? null)
      : null;
    sp.sisteSvar = sisteSvaret(sp.krav, sp.svar);
    sp.trukket = trekk.some((t) => alleKrav.get(t.gjelder)?.spor === n);
  }
  for (const n of KRAVSPOR) spor[n].trukket ||= spor.forhold.trukket;
}

export function svarberegninger(alleSvar: Map<string, Svar>): Record<string, Svarberegning> {
  const svar: Record<string, Svarberegning> = {};
  for (const s of alleSvar.values()) {
    svar[s.id] = {
      svar: s,
      virkninger: s.beslutningsgrunnlag.virkninger,
      gjaldtEtAnnetVarsel: [],
      datoopplysning: null,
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

/**
 * U-8 i BF-48 (VS-U86 punkt 15): TEs siste opplysning om kunnskapsdatoen da svaret i vederlaget
 * ble sendt. For et svar lagt til teller ikke en opplysning sendt etter dagen svaret ble sendt.
 */
export function settKunnskapsdatoene(
  svar: Record<string, Svarberegning>,
  kunnskapsdatoer: readonly Kunnskapsopplysning[],
  versjonen: (id: string) => number,
  dagen: (x: Pick<Svar, 'id' | 'dokument'>) => string | null
): void {
  for (const b of Object.values(svar)) {
    if (b.svar.spor !== 'vederlag') continue;
    const svaret = versjonen(b.svar.id);
    b.kunnskapsdato =
      kunnskapsdatoenSendtTil(
        kunnskapsdatoer.filter((o) => versjonen(o.id) < svaret),
        dagen(b.svar),
        dagen
      )?.id ?? null;
  }
}

/** Dagen et svar ble sendt (OV-U98), og om det står i et brev lagt til. */
export function dagene(journal: Domenehendelse[]) {
  const dokumentene = new Map([...dokumenterI(journal)].map((d) => [d.id, d]));
  const dokumentet = (x: Pick<Svar, 'id' | 'dokument'>) => {
    const d = dokumentene.get(x.dokument);
    if (!d) throw new Error(`${x.id} står ikke i et dokument i journalen.`);
    return d;
  };
  return {
    dagen: (x: Pick<Svar, 'id' | 'dokument'>) =>
      dagenSendt({ id: x.id, dokument: x.dokument }, dokumentet(x)),
    lagtTil: (x: Svar) => erRegistrert(dokumentet(x).opplysninger),
  };
}

/**
 * `Svarberegning.forholdssvaret` for hvert svar på vederlag og frist: svaret på forholdet i samme
 * brev, ellers `forholdssvaretPaaDagen`, som frysingen leser (#2057).
 */
export function settForholdssvarene(
  svar: Record<string, Svarberegning>,
  forhold: Svar[],
  utenforRekken: Svar[],
  versjonen: (id: string) => number,
  { dagen, lagtTil }: ReturnType<typeof dagene>
): void {
  // OV-U32: svaret på forholdet i samme brev, også et svar utenfor rekken (OV-U103).
  const iBrevet = [...forhold, ...utenforRekken];
  for (const b of Object.values(svar)) {
    const s = b.svar;
    if (!erKravspor(s.spor)) continue;
    const kilde =
      iBrevet.find((g) => g.dokument === s.dokument) ??
      (s.paaberopelse === null
        ? undefined
        : forholdssvaretPaaDagen(
            forhold.filter((g) => versjonen(g.id) < versjonen(s.id)),
            utenforRekken.filter((g) => versjonen(g.id) < versjonen(s.id)),
            s.paaberopelse,
            lagtTil(s) ? dagen(s) : null,
            dagen
          ));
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
    if (aksept) return { grunnlag: enighetsgrunnlag(s, 'aksept'), holder: hendelsen(aksept.id) };
    if (s.beslutningsgrunnlag.sammenfall)
      return { grunnlag: enighetsgrunnlag(s, 'sammenfall'), holder: s.id };
    return null;
  };
  for (const n of SPOR) {
    const g = spor[n].gjeldendeSvar;
    spor[n].enighet = g ? enighetOm(g) : null;
    spor[n].enigheterOmEldreSvar = [...spor[n].svar, ...spor[n].svarUtenforRekken]
      .filter((s) => s !== g)
      .sort((a, b) => versjonen(a.id) - versjonen(b.id))
      .flatMap((s) => enighetOm(s) ?? []);
  }
}

/**
 * GR-U1, GR-U26, #342: svaret i sporet er subsidiært til gjeldende svar på
 * forholdet. Venter forholdet på svar på en ny versjon, forblir det subsidiært
 * til svaret på påberopelsen som sist gjaldt: svaret på den seneste besvarte versjonen i
 * kravkjeden, fra og med versjonen det ble regnet mot, også når det svaret er
 * revidert. Relasjonen leses av `påberopelse` og kravkjeden, ikke av rekkefølgen.
 */
export function settSubsidiaer(
  spor: Record<Spor, Sporutledning>,
  svar: Record<string, Svarberegning>
): void {
  const gSvar = spor.forhold.gjeldendeSvar;
  const paaberopelseskjede = spor.forhold.krav;
  for (const n of KRAVSPOR) {
    const sistBesvart = [...spor[n].krav]
      .reverse()
      .map((k) => ikkeErstattet(spor[n].svar, k.id)[0])
      .find((x) => x !== undefined);
    const fra = paaberopelseskjede.findIndex((k) => k.id === sistBesvart?.paaberopelse);
    const kilde =
      gSvar ??
      (fra < 0
        ? null
        : (paaberopelseskjede
            .slice(fra)
            .reverse()
            .map((k) => ikkeErstattet(spor.forhold.svar, k.id)[0])
            .find((x) => x !== undefined) ?? null));
    spor[n].subsidiaer = kilde
      ? grunnerFraForholdet(svar[kilde.id].svar, svar[kilde.id].svar.beslutningsgrunnlag)
      : [];
  }
}
