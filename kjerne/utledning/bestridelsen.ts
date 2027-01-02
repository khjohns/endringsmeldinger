/**
 * Bestridelsen av utsagn i en endringsordre i en ny KOE (EO-U54–EO-U59, #3175): hvilke grupper
 * bestridelsen er opphevet i, hvilke bestridte utsagn som virker, og hvilke en ny endringsordre
 * har gjort opp. Alt leses av KOE-saken alene. Utsagnene og deres spor står i bestridelsen, frosset
 * da den ble sendt (`BestridtUtsagn`).
 */

import { kravposterI } from '../spor/vederlag/format.ts';
import type { Bestridelsesgruppe, BestridtUtsagn, Krav, Kravet } from '../typer.ts';
import { gjeldendeKravene, kraveneIVersjonen } from './endringsordre.ts';
import { enighetenErBetinget } from './gjeldende.ts';
import { gjelderSammePost, gruppen, utsagneneDetGjelder } from './oppgjoeret.ts';
import type { Utledning } from './typer.ts';

/**
 * Gruppene der totalentreprenøren har trukket kravet (EO-U56, EO-U59 regel 6): kravet er falt bort,
 * eller en tidligere versjon av vederlagskravet hadde kravposter i gruppen, og den gjeldende har
 * dem ikke. «Ingen krav» er ikke med i første versjon
 * (OV-U7).
 */
function trukkedeGrupper(u: Utledning): Set<Bestridelsesgruppe> {
  const trukket = new Set<Bestridelsesgruppe>();
  if (u.bortfalt.frist.krav.length) trukket.add('frist');
  const v = u.spor.vederlag;
  if (u.bortfalt.vederlag.krav.length) {
    trukket.add('vederlagsjustering');
    trukket.add('produktivitet');
    return trukket;
  }
  const gruppene = (krav: Krav) =>
    new Set(kravposterI(krav).map((p) => gruppen({ spor: 'vederlag', saerskilt: p.saerskilt })));
  if (v.gjeldendeKrav) {
    const naa = gruppene(v.gjeldendeKrav);
    for (const g of v.krav.flatMap((k) => [...gruppene(k)])) if (!naa.has(g)) trukket.add(g);
  }
  return trukket;
}

/**
 * Gruppene bestridelsen er opphevet i (EO-U56, EO-U59 regel 6): alle når totalentreprenøren har
 * trukket påberopelsen eller godtatt avslaget på forholdet, og ellers gruppene der kravet er
 * trukket. Bestridelsen virker ikke igjen når saken tas opp igjen (EO-U59 regel 6).
 */
export function opphevedeGrupper(u: Utledning): Set<Bestridelsesgruppe> {
  if (u.bortfalt.forhold.krav.length || u.forholdAvvist)
    return new Set(['vederlagsjustering', 'produktivitet', 'frist']);
  return trukkedeGrupper(u);
}

/**
 * EO-U74: totalentreprenøren har godtatt et svar som avslår hele kravet mot det bestridte utsagnet.
 * En betinget enighet er ikke nok (GR-U7), fordi forholdet da fortsatt er omtvistet. En senere
 * versjon av kravet eller et nytt svar endrer ikke det partene ble enige om (MM-U50), så den siste
 * enigheten om kravet mot utsagnet gjelder.
 */
function avslagetErGodtatt(u: Utledning, b: BestridtUtsagn): boolean {
  const { krav, svar, enighet, enigheterOmEldreSvar } = u.spor[b.spor];
  const enighetene = [...enigheterOmEldreSvar, enighet].flatMap((e) => {
    const svaret = svar.find((s) => s.id === e?.grunnlag.svar);
    const versjonen = krav.find((k) => k.id === svaret?.gjelder);
    if (!e || !svaret || !versjonen) return [];
    const gjelderUtsagnet = kraveneIVersjonen(u, versjonen).some((k) =>
      k.bestrider?.includes(b.id)
    );
    return gjelderUtsagnet ? [{ e, svaret, versjonen }] : [];
  });
  const siste = enighetene.at(-1);
  if (!siste || enighetenErBetinget(u, siste.e)) return false;
  // EO-U49 punkt 40: endringsordren gjorde opp utsagnet mens enigheten om avslaget var betinget.
  if (u.avklartVedEndringsordren && siste.e.grunnlag.vilkaar !== null) return false;
  return utsagneneDetGjelder(u.bestridelsen!.utsagn, {
    krav: siste.versjonen,
    avslag: siste.svaret,
  }).includes(b);
}

/** De bestridte utsagnene der totalentreprenøren har godtatt at hele kravet er avslått (EO-U74). */
export function godtattAvslaatt(u: Utledning): BestridtUtsagn[] {
  const opphevet = opphevedeGrupper(u);
  return (u.bestridelsen?.utsagn ?? []).filter(
    (b) => !opphevet.has(gruppen(b)) && avslagetErGodtatt(u, b)
  );
}

/**
 * Kravene byggherren må ta stilling til i en ny endringsordre: de gjeldende, uten dem
 * totalentreprenøren har godtatt avslaget på (EO-U74).
 */
export function kraveneSomStaar(u: Utledning): Kravet[] {
  const godtatt = new Set(godtattAvslaatt(u).map((b) => b.id));
  return gjeldendeKravene(u).filter(
    (k) => !k.bestrider?.length || !k.bestrider.every((id) => godtatt.has(id))
  );
}

/**
 * De bestridte utsagnene der bestridelsen ikke er opphevet (EO-U59 regel 6, EO-U74). Når saken
 * inngår i en ny endringsordre, har den gjort dem opp (EO-U59 regel 6), og ingenting i saken kan
 * endre dem etterpå (EO-U49 punkt 9 og 12).
 */
export function ikkeOpphevet(u: Utledning): BestridtUtsagn[] {
  if (!u.bestridelsen) return [];
  const opphevet = opphevedeGrupper(u);
  const godtatt = new Set(godtattAvslaatt(u));
  return u.bestridelsen.utsagn.filter((b) => !opphevet.has(gruppen(b)) && !godtatt.has(b));
}

/** De bestridte utsagnene som virker: ikke opphevet, og ikke gjort opp av en ny endringsordre. */
export const virksommeBestridelser = (u: Utledning): BestridtUtsagn[] =>
  u.inngaarIEndringsordre ? [] : ikkeOpphevet(u);

/** De bestridte utsagnene en ny endringsordre har gjort opp, og som den derfor har erstattet. */
export const gjortOpp = (u: Utledning): BestridtUtsagn[] =>
  u.inngaarIEndringsordre ? ikkeOpphevet(u) : [];

/**
 * Hva saken `u` har gjort med posten bak `b`: en ny endringsordre har gjort den opp der, saken
 * bestrider den, eller `null`.
 */
export function postenISaken(b: BestridtUtsagn, u: Utledning): 'gjort_opp' | 'bestridt' | null {
  const samme = (x: BestridtUtsagn) => gjelderSammePost(b, x);
  if (gjortOpp(u).some(samme)) return 'gjort_opp';
  return virksommeBestridelser(u).some(samme) ? 'bestridt' : null;
}
