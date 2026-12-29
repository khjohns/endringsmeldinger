/**
 * Predikatene kommandoene, handlingene og visningen leser av utledningen.
 */

import { virkningeneISvaret } from '../frosset/byggeklosser.ts';
import { type Krav, type Kravspor, KRAVSPOR, type Spor, type Svar, erKravspor } from '../typer.ts';
import { utregningIFristen } from '../spor/frist/format.ts';
import { standpunkteneMedVilkaar } from '../spor/vederlag/format.ts';
import { tilstandenIVederlaget } from '../spor/vederlag/utledning.ts';
import { enighetenOm } from './aksepten.ts';
import {
  alleKravene,
  kravetErTrukketForSeg,
  paaberopelsenErTrukket,
  varsleneI,
} from './bortfallet.ts';
import { svaretSomKanGodtas } from './gjeldende.ts';
import { kontrollerI } from './kontroller.ts';
import type { Utledning } from './typer.ts';

/**
 * Om enigheten i sporet har virkning (GR-U7, MM-U3 (opphevet av MM-U50)): `betinget` til vilkåret
 * er oppfylt, og `virksom` når det er det. `null` uten enighet om et krav som står, og når en av
 * kravpostene venter på tilbud (OV-U115 punkt 25). `poster` er ID-ene til kravpostene det spørres
 * om. Uten den gjelder svaret hele sporet.
 */
export function enighetensVirkning(
  u: Utledning,
  spor: Spor,
  poster?: readonly string[]
): 'betinget' | 'virksom' | null {
  const { enighet: e } = u.spor[spor];
  if (!e) return null;
  if (spor === 'vederlag') {
    const aktuelle = tilstandenIVederlaget(u).filter((p) =>
      poster ? poster.includes(p.post.id) : p.tilstand !== 'trukket'
    );
    if (!aktuelle.length || (poster && aktuelle.length !== new Set(poster).size)) return null;
    if (aktuelle.every((p) => p.tilstand === 'avgjort')) return 'virksom';
    if (aktuelle.every((p) => p.tilstand === 'betinget')) return 'betinget';
    return null;
  }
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
  const staar = (n: Kravspor) => u.spor[n].krav.length > 0;
  return (
    u.forholdAvklart &&
    KRAVSPOR.some((n) => staar(n) || kravetErTrukketForSeg(u, n)) &&
    KRAVSPOR.every((n) => !staar(n) || enighetensVirkning(u, n) === 'virksom')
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
  const id = erKravspor(svar.spor) ? svar.paaberopelse : svar.gjelder;
  // Svaret står med påberopelsen det ble regnet mot, også når den er falt bort (OV-U144).
  if (id) return alleKravene(u, 'forhold').find((k) => k.id === id);
  return u.spor.forhold.gjeldendeKrav;
}

/** VS-U146 punkt 20: totalentreprenøren har trukket påberopelsen eller godtatt avslaget på forholdet. */
export const avsluttetAvTe = (u: Utledning): boolean =>
  paaberopelsenErTrukket(u) || u.forholdAvvist;

/** Sporet har et varsel løsningen kjenner (OV-U5), uavhengig av betegnelsen (MM-U30, MM-U37). */
export const harVarsel = (u: Utledning, spor: Spor): boolean => varsleneI(u.spor[spor]).length > 0;

/**
 * MM-U34 punkt 20: byggherren kan la en endringsordre omfatte hele KOE-saken når
 * forholdet er sendt, også uten registrert enighet. Unntatt er en avsluttet sak (VS-U146 punkt 20). En godtatt preklusjon hindrer ikke (HF-U35 punkt 10).
 * Et frafall etter § 32.3 c hindrer ikke (GR-U28). En sak som alt inngår i en sendt
 * endringsordre, kan ikke tas med (EO-U49 punkt 7 og 8).
 */
export function kanInngaaIEo(u: Utledning): boolean {
  return (
    u.spor.forhold.gjeldendeKrav !== null && !avsluttetAvTe(u) && u.inngaarIEndringsordre === null
  );
}

/**
 * Sporet har et krav byggherren ikke har svart på, og saken inngår ikke i en endringsordre. En ny
 * påberopelsesversjon etter et frafall venter på svar (GR-U23), men ikke når totalentreprenøren har
 * godtatt avslaget på den forrige (KA-U92).
 */
export function venterPaaSvar(u: Utledning, spor: Spor): boolean {
  const s = u.spor[spor];
  return (
    s.gjeldendeKrav !== null &&
    s.gjeldendeSvar === null &&
    !(spor === 'forhold' && u.forholdAvvist) &&
    u.inngaarIEndringsordre === null
  );
}

/**
 * MM-U24, KA-U92: svaret TE kan godta i sporet (`svaretSomKanGodtas`), står uten enighet, og saken
 * inngår ikke i en endringsordre, så TE kan fortsatt godta det, og svaret er et TE kan
 * godta (`Sporskontroller.svaretKanGodtas`).
 */
export function svarIkkeGodtatt(u: Utledning, spor: Spor): boolean {
  const s = u.spor[spor];
  const svaret = svaretSomKanGodtas(u, spor);
  return (
    svaret !== null &&
    enighetenOm(s, svaret) === null &&
    u.inngaarIEndringsordre === null &&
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

/** Forholdet kan gjøre hele svaret subsidiært. Ellers gjelder vilkårene i vederlaget
 * (OV-U155) eller lagene i fristen (OV-U32). */
export function standpunktetErSubsidiaert(
  u: Utledning,
  spor: Kravspor,
  standpunkt: string
): boolean {
  const { subsidiaer, gjeldendeSvar } = u.spor[spor];
  if (subsidiaer.length) return true;
  if (!gjeldendeSvar) return false;
  if (spor === 'vederlag')
    return standpunkteneMedVilkaar(gjeldendeSvar).some(
      ({ x, foran }) => x.id === standpunkt && foran.length > 0
    );
  // Unntak fra en innsigelse står på den enkelte fristen (VS-U163 punkt 3).
  if (gjeldendeSvar.spor === 'frist' && 'frister' in gjeldendeSvar.utregning) {
    const d = gjeldendeSvar.standpunkter.find((p) => p.id === standpunkt);
    if (d?.art === 'dager')
      return utregningIFristen(gjeldendeSvar.utregning).frister.some(
        (r) => r.gjelder === d.gjelder && r.innsigelser.length > 0
      );
  }
  return virkningeneISvaret(gjeldendeSvar).some(
    (v) => v.standpunkt === standpunkt && typeof v.virkning === 'number' && v.virkning > 1
  );
}
