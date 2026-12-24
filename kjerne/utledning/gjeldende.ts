/**
 * Hva som var gjeldende på en dag: kravversjonen, svaret og svaret på forholdet et svar regnes
 * mot (OV-U98, OV-U102–OV-U104), og svaret en aksept kan gjelde (KA-U92).
 */

import { alleKravene, beggeDelene, kraveneI, stoPaaDagen } from './bortfallet.ts';
import { foerDagen } from '../format/leser.ts';
import type { Krav, Spor, Svar } from '../typer.ts';
import { avslaarForholdet } from '../spor/forhold/utledning.ts';
import type { SakenPaaDagen } from './rettingen.ts';
import { datoenDetBleSendt } from './dagene.ts';
import type { Utledning } from './typer.ts';
import { senere } from './etterdagen.ts';

/** Svarene på kravet som ikke er erstattet. Flere enn ett er en tvetydig relasjon. */
export function ikkeErstattet(svar: Svar[], kravId: string): Svar[] {
  const paaKravet = svar.filter((s) => s.gjelder === kravId);
  const erstattet = new Set(paaKravet.map((s) => s.erstatter).filter((e) => e !== null));
  return paaKravet.filter((s) => !erstattet.has(s.id));
}

/** Byggherrens siste svar i sporet: svaret på den siste kravversjonen byggherren har svart på. */
export function sisteSvaret(krav: readonly Krav[], svar: Svar[]): Svar | null {
  for (const k of [...krav].reverse()) {
    const [siste] = ikkeErstattet(svar, k.id);
    if (siste) return siste;
  }
  return null;
}

/**
 * OV-U102: et krav sendt på dagen `dag` er sendt før totalentreprenørens siste krav i sporet.
 * Kommandoen og `registreringenStrider` leser regelen herfra. `samme` får det siste kravet når
 * de er sendt samme dag (OV-U104).
 */
export function sendtFoerSisteKrav(
  u: Utledning,
  spor: Spor,
  dag: string | null,
  samme: (siste: string) => void = () => {}
): boolean {
  const siste = u.spor[spor].gjeldendeKrav;
  return siste !== null && foerDagen(dag, datoenDetBleSendt(u, siste), () => samme(siste.id));
}

/**
 * OV-U118, OV-U119: kravversjonene i sporet et krav sendt på dagen `dag` prøves mot (`tidligere`), i
 * rekkefølgen de ble sendt, og resten (`andre`), også de som er falt bort (OV-U144). For et krav
 * sendt før det siste er `tidligere` de sendt til og med `dag`, også utenfor rekken (OV-U104);
 * ellers er det rekken. Kommandoen og `kravetStrider` leser regelen herfra. `samme` får hver
 * kravversjon sendt samme dag.
 */
export function kravversjoneneKravetProevesMot(
  u: Utledning,
  spor: Spor,
  dag: string | null,
  samme: (med: string) => void = () => {}
): { tidligere: readonly Krav[]; andre: readonly Krav[] } {
  const { krav, kravUtenforRekken } = u.spor[spor];
  const falt = [...kraveneI(u.bortfalt[spor]), ...senere.krav.filter((k) => k.spor === spor)];
  if (!sendtFoerSisteKrav(u, spor, dag))
    return { tidligere: krav, andre: [...falt, ...kravUtenforRekken] };
  const foer: { k: Krav; sendt: string }[] = [];
  const andre: Krav[] = [...falt];
  for (const k of [...krav, ...kravUtenforRekken]) {
    const sendt = datoenDetBleSendt(u, k);
    if (sendt !== null && !foerDagen(dag, sendt, () => samme(k.id))) foer.push({ k, sendt });
    else andre.push(k);
  }
  foer.sort((a, b) => a.sendt.localeCompare(b.sendt));
  return { tidligere: foer.map((x) => x.k), andre };
}

/**
 * OV-U103: et svar sendt på dagen `dag` er sendt før byggherrens gjeldende svar på kravversjonen
 * `krav`. Kommandoen og `registreringenStrider` leser regelen herfra. `samme` får det gjeldende
 * svaret når de er sendt samme dag (OV-U104).
 */
export function sendtFoerGjeldendeSvar(
  u: Utledning,
  spor: Spor,
  krav: string,
  dag: string | null,
  samme: (gjeldende: string) => void = () => {}
): boolean {
  const [gjeldende] = ikkeErstattet(u.spor[spor].svar, krav);
  return (
    gjeldende !== undefined &&
    foerDagen(dag, datoenDetBleSendt(u, gjeldende), () => samme(gjeldende.id))
  );
}

/**
 * OV-U98: kravversjonen i rekken som var gjeldende på dagen, etter `kravversjonenGjaldt`, og
 * den siste av dem når to var det samme dag (OV-U104). Uten dag, for et brev fra løsningen, er det
 * den gjeldende kravversjonen. En kravversjon som er falt bort, er ikke med, fordi den ikke kan
 * besvares. Påberopelsen et svar i et kravspor regnes mot, er `paaberopelsenPaaDagen`.
 */
export function kravversjonenPaaDagen({ saken: u, dag }: SakenPaaDagen, spor: Spor): Krav | null {
  if (dag === null) return u.spor[spor].gjeldendeKrav;
  return u.spor[spor].krav.filter((k) => kravversjonenGjaldt(u, k, dag, () => {})).at(-1) ?? null;
}

/**
 * OV-U98, OV-U144: påberopelsen et svar på vederlag eller frist sendt på dagen regnes mot. Den som
 * sto på dagen, også når den senere falt bort fordi forholdet ble påberopt på nytt (#3392). Uten dag
 * er det den gjeldende. `samme` får hver påberopelse sendt samme dag (OV-U104).
 */
export function paaberopelsenPaaDagen(
  { saken: u, dag }: SakenPaaDagen,
  samme: (paaberopelse: string) => void = () => {}
): Krav | null {
  if (dag === null) return u.spor.forhold.gjeldendeKrav;
  const sto = alleKravene(u, 'forhold').filter((k) => stoPaaDagen(u.bortfall[k.id], dag));
  return sto.filter((_, i) => gjaldtIKjeden(u, sto, i, dag, samme)).at(-1) ?? null;
}

/**
 * OV-U89 punkt 13: saken gjelder en endring i påberopelsen som gjaldt på dagen, eller den
 * gjeldende uten dag, så § 34.1.2 ikke krever varsel. Svaret på varselet tilbys ikke og avvises
 * (`hindrerSvaretPaaVarselet`), og vederlaget har etiketten `varsel_kreves_ikke` (OV-U15).
 */
export function varselEtter3412KrevesIkke(p: SakenPaaDagen): boolean {
  const paaberopelse = paaberopelsenPaaDagen(p);
  return paaberopelse !== null && p.saken.paaberopelserUtenVarsel3412.includes(paaberopelse.id);
}

/**
 * OV-U32, OV-U98, OV-U103: svaret på forholdet et svar på vederlag eller frist sendt på dagen `dag`
 * regnes med: byggherrens svar på påberopelsen som var gjeldende den dagen (`svaretStod`), også
 * et svar utenfor rekken. Var flere gjeldende den dagen (OV-U104), regnes det sist sendte med.
 * Uten dag, for et svar fra løsningen, det siste i rekken. Frysingen og visningen leser
 * det herfra (#2057, arbeidsvalget 16.11 i #2090).
 */
export function forholdssvaretPaaDagen(
  rekken: readonly Svar[],
  utenforRekken: readonly Svar[],
  paaberopelse: string,
  dag: string | null,
  sendt: (s: Svar) => string | null,
  samme: (forholdssvaret: string) => void = () => {}
): Svar | null {
  if (dag === null) return ikkeErstattet([...rekken], paaberopelse)[0] ?? null;
  const sto = [...rekken, ...utenforRekken].filter(
    (g) => g.gjelder === paaberopelse && svaretStod(g, rekken, utenforRekken, dag, sendt, samme)
  );
  // Svar som sto samme dag, er i samme kjede, og rekken har dem i rekkefølgen de ble sendt.
  const dagen = new Map(sto.map((g) => [g, sendt(g) ?? '']));
  return (
    sto
      .sort((a, b) => (dagen.get(a)! < dagen.get(b)! ? -1 : dagen.get(a)! > dagen.get(b)! ? 1 : 0))
      .at(-1) ?? null
  );
}

/**
 * Svaret på forholdet et svar sendt på dagen fryses med (`forholdssvaretPaaDagen`), mot
 * påberopelsen svaret viser til, eller den som var gjeldende den dagen når svaret ikke er skrevet
 * ennå, også når den senere falt bort. Frysingen, forhåndsvisningen og `registreringenStrider` leser det herfra, og visningen
 * (`settForholdssvarene`) leser `forholdssvaretPaaDagen` med samme påberopelse (K7 i #2090).
 * `samme` får hvert svar på forholdet sendt samme dag (OV-U104).
 */
export function svaretPaaForholdetPaaDagen(
  p: SakenPaaDagen,
  paaberopelse: Pick<Krav, 'id'> | null | undefined = paaberopelsenPaaDagen(p),
  samme: (forholdssvaret: string) => void = () => {}
): Svar | null {
  const { saken: u, dag } = p;
  const forholdet = beggeDelene(u, 'forhold');
  return paaberopelse
    ? forholdssvaretPaaDagen(
        forholdet.flatMap((s) => s.svar),
        forholdet.flatMap((s) => s.svarUtenforRekken),
        paaberopelse.id,
        dag,
        (g) => datoenDetBleSendt(u, g),
        samme
      )
    : null;
}

/**
 * OV-U98: kravversjonen `k` var gjeldende på dagen `dag`: den var sendt, og versjonen som
 * erstattet den, var ikke sendt før den dagen. Leses av journalen før dokumentet som legges til.
 */
export function kravversjonenGjaldt(
  u: Utledning,
  k: Krav,
  dag: string,
  samme: (med: string) => void
): boolean {
  const kjede = u.spor[k.spor].krav;
  const i = kjede.findIndex((x) => x.id === k.id);
  return i >= 0 && gjaldtIKjeden(u, kjede, i, dag, samme);
}

/** Kravversjon nummer `i` i `kjede` var sendt på dagen, og den neste var ikke sendt før den. */
function gjaldtIKjeden(
  u: Utledning,
  kjede: readonly Krav[],
  i: number,
  dag: string,
  samme: (med: string) => void
): boolean {
  const [k, neste] = [kjede[i], kjede[i + 1]];
  const sendt = datoenDetBleSendt(u, k);
  return (
    sendt !== null &&
    !foerDagen(dag, sendt, () => samme(k.id)) &&
    (neste === undefined || !foerDagen(datoenDetBleSendt(u, neste), dag, () => samme(neste.id)))
  );
}

/**
 * KA-U88 punkt 7, KA-U92: svaret TE kan godta i sporet, eller `null`. Det er byggherrens siste
 * svar når det gjelder gjeldende krav, og etter en ny kravversjon bare når det avslår forholdet.
 */
export function svaretSomKanGodtas(u: Utledning, spor: Spor): Svar | null {
  const { gjeldendeKrav, sisteSvar } = u.spor[spor];
  if (sisteSvar === null) return null;
  return sisteSvar.gjelder === gjeldendeKrav?.id || avslaarForholdet(sisteSvar) ? sisteSvar : null;
}

/**
 * OV-U98, OV-U143: regelen i `svaretSomKanGodtas` på dagen `dag` en aksept lagt til ble sendt.
 * Visningen tilbyr en aksept lagt til bare for et slikt svar (G-7 i BF-49). `samme` får elementet
 * som ble sendt samme dag (OV-U104).
 */
export function svaretKunneGodtas(
  u: Utledning,
  s: Svar,
  dag: string,
  samme: (med: string) => void = () => {}
): boolean {
  const { krav: kjede, svar: rekken, svarUtenforRekken: utenforRekken } = u.spor[s.spor];
  const i = kjede.findIndex((k) => k.id === s.gjelder);
  if (i < 0) return false;
  const sendt = (x: Svar) => datoenDetBleSendt(u, x);
  const senere = new Set(kjede.slice(i + 1).map((k) => k.id));
  const varSiste = () =>
    [...rekken, ...utenforRekken]
      .filter((r) => senere.has(r.gjelder))
      .every((r) => !foerDagen(sendt(r), dag, () => samme(r.id)));
  return (
    (kravversjonenGjaldt(u, kjede[i], dag, samme) || (avslaarForholdet(s) && varSiste())) &&
    svaretStod(s, rekken, utenforRekken, dag, sendt, samme)
  );
}

/**
 * OV-U98, OV-U103: svaret `s` sto på dagen `dag`: det var sendt, og et svar som erstattet det, var
 * ikke sendt før. Det er revisjonen og hvert svar utenfor rekken på kravversjonen sendt etter det,
 * og for et svar utenfor rekken også svarene i rekken sendt etter det.
 */
function svaretStod(
  s: Svar,
  rekken: readonly Svar[],
  utenforRekken: readonly Svar[],
  dag: string,
  sendt: (x: Svar) => string | null,
  samme: (med: string) => void
): boolean {
  const utenfor = utenforRekken.includes(s);
  const sendtS = sendt(s);
  const sendtEtter = (r: Svar) => r.gjelder === s.gjelder && foerDagen(sendtS, sendt(r));
  const senere = [
    ...rekken.filter((r) => r.erstatter === s.id || (utenfor && sendtEtter(r))),
    ...utenforRekken.filter(sendtEtter),
  ];
  return (
    !foerDagen(dag, sendt(s), () => samme(s.id)) &&
    senere.every((r) => !foerDagen(sendt(r), dag, () => samme(r.id)))
  );
}
