/**
 * Predikatene kommandoene, handlingene og visningen leser av utledningen.
 */

import { erRegistrert } from '../format/leser.ts';
import { type Krav, type Kravspor, KRAVSPOR, type Spor, type Svar, erKravspor } from '../typer.ts';
import { forholdetErAvvistVedEnighet } from '../spor/forhold/utledning.ts';
import { enighetenOm } from './aksepten.ts';
import { svaretSomKanGodtas } from './gjeldende.ts';
import { kontrollerI } from './kontroller.ts';
import type { Utledning } from './typer.ts';

/**
 * Om enigheten i sporet har virkning (GR-U7, MM-U3 (opphevet av MM-U50)): `betinget` til vilkåret
 * er oppfylt, `virksom` når det er det, og `uten_virkning` når forholdet er
 * avvist ved enighet eller kravet er trukket (KA-U6). `null` uten enighet.
 */
export function enighetensVirkning(
  u: Utledning,
  spor: Spor
): 'betinget' | 'virksom' | 'uten_virkning' | null {
  const e = u.spor[spor].enighet;
  if (!e) return null;
  if (erKravspor(spor) && (forholdetErAvvistVedEnighet(u) || u.spor[spor].trukket))
    return 'uten_virkning';
  return e.grunnlag.vilkaar === null || u.forholdAvklart ? 'virksom' : 'betinget';
}

/**
 * OV-U3: kravene er avgjort når forholdet er avklart etter GR-U7, TE har sendt minst
 * ett vederlags- eller fristkrav, og hvert vederlags- og fristkrav TE har sendt, er
 * trukket eller har en virksom enighet. Et spor uten krav hindrer ikke; et varsel er
 * ikke et krav (KA-U2). Predikatet leses av utsagnene og relasjonene, ikke av en status:
 * `enighetensVirkning` er selv et predikat av enigheten, forholdet og trekkene. Det er
 * en opplysning i visningen, og ingen regel sperrer etter det (MM-U34 punkt 12).
 */
export function kraveneErAvgjort(u: Utledning): boolean {
  const sendt = (n: Kravspor) => u.spor[n].krav.length > 0;
  return (
    u.forholdAvklart &&
    KRAVSPOR.some(sendt) &&
    KRAVSPOR.every((n) => !sendt(n) || u.spor[n].trukket || enighetensVirkning(u, n) === 'virksom')
  );
}

/**
 * Påberopelsen et svar vurderes mot: kravet et svar på påberopelsen gjelder, ellers
 * påberopelsesversjonen svaret viser til (#342), eller gjeldende påberopelse for
 * et svar som ennå ikke er skrevet. Frysingen av en rad uten kommando (`frysBrev`) slår opp i
 * radene, fordi den fryser også når saken før ikke er forstått. For et svar med virkning i en
 * forstått sak gir de samme påberopelse, fordi leseren bare godtar en versjon i rekken
 * (#2764 rad 8).
 */
export function paaberopelseFor(
  svar: Pick<Svar, 'spor' | 'gjelder'> & { paaberopelse?: string | null },
  u: Utledning
): Krav | null | undefined {
  if (!erKravspor(svar.spor)) return u.spor.forhold.krav.find((k) => k.id === svar.gjelder);
  if (svar.paaberopelse) return u.spor.forhold.krav.find((k) => k.id === svar.paaberopelse);
  return u.spor.forhold.gjeldendeKrav;
}

/**
 * Saken er lukket, og et svar eller en aksept i sporet avvises (`strid`): TE har godtatt et svar
 * som avslår forholdet (HF-U35 punkt 9, HF-U37), eller saken inngår i en endringsordre byggherren
 * har sendt (EO-U49 punkt 9 og 12). Et trukket forhold lukker hvert spor gjennom `trukket` (GR-U5).
 */
export const sporetErLukket = (u: Utledning): boolean =>
  u.forholdAvvist || u.inngaarIEndringsordre !== null;

/**
 * Svaret er registrert korrespondanse. Beslutningsgrunnlaget er da appens vurdering
 * etter reglene ved registreringen, ikke da brevet ble sendt (MM-U17, MM-U50).
 */
export function vurdertVedRegistreringen(u: Utledning, svarId: string): boolean {
  const dokument = u.svar[svarId].svar.dokument;
  return erRegistrert(
    u.opplysninger.filter((o) => o.opplysning.dokument === dokument).map((o) => o.opplysning)
  );
}

/** Sporet har et varsel løsningen kjenner (OV-U5), uavhengig av betegnelsen (MM-U30, MM-U37). */
export const harVarsel = (u: Utledning, spor: Spor): boolean =>
  Object.keys(u.spor[spor].varsler).length > 0 || u.spor[spor].kravpostvarsler.length > 0;

/**
 * Sporet har et krav byggherren ikke har svart på, kravet er ikke trukket, og saken er
 * ikke lukket, så et svar ville blitt godtatt (HF-U35 punkt 9). En ny påberopelsesversjon etter et
 * frafall venter på svar (GR-U23).
 */
export function venterPaaSvar(u: Utledning, spor: Spor): boolean {
  const s = u.spor[spor];
  return s.gjeldendeKrav !== null && s.gjeldendeSvar === null && !s.trukket && !sporetErLukket(u);
}

/**
 * MM-U24, KA-U92: svaret TE kan godta i sporet (`svaretSomKanGodtas`), står uten enighet, kravet er
 * ikke trukket, og sporet er ikke lukket, så TE kan fortsatt godta det, og svaret er et TE kan
 * godta (`Sporskontroller.svaretKanGodtas`).
 */
export function svarIkkeGodtatt(u: Utledning, spor: Spor): boolean {
  const s = u.spor[spor];
  const svaret = svaretSomKanGodtas(u, spor);
  return (
    svaret !== null &&
    enighetenOm(s, svaret) === null &&
    !s.trukket &&
    !sporetErLukket(u) &&
    kontrollerI(spor).svaretKanGodtas(u)
  );
}

/**
 * Det prinsipale og det subsidiære laget i svaret på sporet. Er forholdet avvist, er det prinsipale
 * at kravet avslås, og standpunktet i sporet er subsidiært (OV-U33).
 */
export function lageneISvaret<T>(
  u: Utledning,
  spor: Kravspor,
  foerste: T,
  siste: T | null,
  avslaatt: T
): { prinsipalt: T; subsidiaert: T | null } {
  return u.spor[spor].subsidiaer.length
    ? { prinsipalt: avslaatt, subsidiaert: siste ?? foerste }
    : { prinsipalt: foerste, subsidiaert: siste };
}

/**
 * MM-U9: standpunktet i sporets gjeldende svar er subsidiært, fordi svaret på
 * forholdet avviser ansvaret (`subsidiaer`), eller fordi brevet selv ga standpunktet
 * et lag etter det første (OV-U32). Virkningen leses slik brevet sa den. Er forholdet
 * avvist, er også et standpunkt ingen påberopelse i sporet rammer, betinget av ansvaret
 * (OV-U33).
 */
export function standpunktetErSubsidiaert(
  u: Utledning,
  spor: Kravspor,
  standpunkt: string
): boolean {
  const s = u.spor[spor];
  return (
    s.subsidiaer.length > 0 ||
    (s.gjeldendeSvar !== null &&
      s.gjeldendeSvar.beslutningsgrunnlag.virkninger.some(
        (v) => v.standpunkt === standpunkt && typeof v.virkning === 'number' && v.virkning > 1
      ))
  );
}
