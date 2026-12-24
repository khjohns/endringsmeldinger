/**
 * Brevene lagt til i saken, henvisningene til samme korrespondanse, og stridene et dokument
 * har med journalen før det (MM-U43 punkt 6, OV-U98).
 */

import {
  dagenSendt,
  datoForDokumentet,
  dokumenterI,
  erRegistrert,
  foerDagen,
  oppgittDagSendt,
} from '../format/leser.ts';
import {
  type Dokument,
  type Domenehendelse,
  type Krav,
  type Svar,
  type Utsagn as Utsagnet,
  VARSELSPOR,
  erKravspor,
} from '../typer.ts';
import { sakenPaaDagen } from './rettingen.ts';
import { akseptenStrider } from './aksepten.ts';
import { alleKraveneMedEldre, kunneBesvares } from './bortfallet.ts';
import { datoenDetBleSendt } from './dagene.ts';
import {
  kravversjoneneKravetProevesMot,
  kravversjonenGjaldt,
  paaberopelsenPaaDagen,
  sendtFoerGjeldendeSvar,
  sendtFoerSisteKrav,
  svaretKunneGodtas,
  svaretPaaForholdetPaaDagen,
} from './gjeldende.ts';
import { kontrollerI } from './kontroller.ts';
import type { RegistrertBrev, SammeKorrespondanse, Utledning } from './typer.ts';
import { egneVarsler, sammenliknesMedVarselet } from './varslene.ts';

/**
 * OV-U44: kilden til det en journalpost sier. Et brev sendt herfra er `sendt_herfra`. Et
 * registrert brev er `partens_opplysning` når det har elementer og ingen av dem er
 * dokumentasjon etter `dokumentasjonIBrevet`, ellers `dokumentasjon`. Mens saken ikke er forstått, er
 * hvert registrert brev dokumentasjon (MM-U2, OV-U21). En rettet registrering beholder
 * kilden (arbeidsvalget 30.10 i #1045, svar 2A). Rettingen som sier at et brev ikke hører
 * til saken, gjelder dokumentasjonen og er dokumentasjon selv (OV-U18).
 */
export type Kilde = 'dokumentasjon' | 'partens_opplysning' | 'sendt_herfra';

export function kilden(d: Dokument, forstaatt: boolean): Kilde {
  if (d.ikkeISaken) return 'dokumentasjon';
  if (!erRegistrert(d.opplysninger)) return 'sendt_herfra';
  const elementer = d.krav.length + d.svar.length + d.utsagn.length;
  return forstaatt && elementer > 0 && dokumentasjonIBrevet(d).size === 0
    ? 'partens_opplysning'
    : 'dokumentasjon';
}

/**
 * OV-U19, HF-U13: de registrerte brevene som ikke er rettet (OV-U17, OV-U18), og som kjernen
 * ikke vurderer innholdet i: kilden er dokumentasjon. Et varsel eller en endringsordre uten
 * virkning vurderer kjernen (MM-U43 punkt 9).
 */
export function ikkeVurderte(
  journal: Domenehendelse[],
  brev: RegistrertBrev[],
  samme: SammeKorrespondanse[],
  utenVirkning: Utledning['utenVirkning'],
  forstaatt: boolean
): string[] {
  const rettet = rettedeBrev(brev);
  const dokumenter = new Map([...dokumenterI(journal)].map((d) => [d.id, d]));
  const uten = new Set(utenVirkning.map((x) => x.hendelse));
  // OV-U132: når avsenderens registrering har virkning, regnes ikke motpartens med.
  const medAvsenderensVirkning = new Set(
    samme.flatMap(({ dokument, ogsaa }) => {
      const d = dokumenter.get(dokument)!;
      const virkning = kilden(d, forstaatt) === 'partens_opplysning' && !uten.has(d.id);
      return virkning ? ogsaa : [];
    })
  );
  return [...dokumenter.values()]
    .filter((d) => erGjeldendeRegistrering(d, rettet))
    .filter((d) => kilden(d, forstaatt) === 'dokumentasjon')
    .filter((d) => !(medAvsenderensVirkning.has(d.id) && d.lagtTilAv !== d.avsender))
    .map((d) => d.id);
}

/** OV-U17, OV-U18: de registrerte brevene en gjeldende retting har rettet. */
export const rettedeBrev = (brev: readonly RegistrertBrev[]): Set<string> =>
  new Set(brev.flatMap((b) => (b.rettetAv !== null ? [b.dokument] : [])));

/**
 * Dokumentet er korrespondanse lagt til i saken. Rettingen som sier at brevet ikke hører til
 * saken, er ikke en registrering (OV-U18).
 */
export const erRegistreringISaken = (d: Dokument): boolean =>
  erRegistrert(d.opplysninger) && !d.ikkeISaken;

/** OV-U17, OV-U18: registreringen står i saken, og ingen gjeldende retting har rettet den. */
export const erGjeldendeRegistrering = (d: Dokument, rettet: ReadonlySet<string>): boolean =>
  erRegistreringISaken(d) && !rettet.has(d.id);

/** De gjeldende registreringene i saken (`erGjeldendeRegistrering`), i journalens rekkefølge. */
export function gjeldendeRegistreringer(
  u: Pick<Utledning, 'journal' | 'registrerteBrev'>
): Dokument[] {
  const rettet = rettedeBrev(u.registrerteBrev);
  return [...dokumenterI(u.journal)].filter((d) => erGjeldendeRegistrering(d, rettet));
}

/**
 * OV-U17, OV-U18: brevene registrert som dokumentasjon, og rettingene av dem. En retting
 * viser til en registrering tidligere i saken, fra samme side, som ikke alt er rettet;
 * en retting av en retting retter den siste i kjeden. Originalen står (#276 punkt 12).
 */
export function registreringer(journal: Domenehendelse[]): {
  brev: RegistrertBrev[];
  samme: SammeKorrespondanse[];
  feil: Utledning['begrensninger'];
} {
  const brev: RegistrertBrev[] = [];
  const feil: Utledning['begrensninger'] = [];
  const lagtTil = new Map<string, Dokument>();
  const ugyldige = new Set<string>();
  for (const d of dokumenterI(journal)) {
    if (d.sammeKorrespondanse !== null) {
      const grunn = sammeKorrespondanseFeil(d, lagtTil.get(d.sammeKorrespondanse), brev);
      if (grunn) {
        feil.push({ hendelse: d.id, grunn });
        ugyldige.add(d.id);
      }
    }
    if (erRegistreringISaken(d)) lagtTil.set(d.id, d);
    if (d.retter !== null) {
      const rettet = brev.find((b) => b.dokument === d.retter);
      if (!rettet || rettet.lagtTilAv !== d.lagtTilAv || rettet.rettetAv !== null) {
        feil.push({
          hendelse: d.id,
          grunn: 'rettingen viser ikke til en gjeldende registrering fra samme side (OV-U17)',
        });
        continue;
      }
      rettet.rettetAv = d.id;
    }
    const sendt = datoForDokumentet(d.opplysninger, 'sendt');
    // OV-U4, OV-U16: dokumentasjon har bare beskrivelsen, datoen og vedlegget (`leser.ts`).
    const dokumentasjon = !d.krav.length && !d.svar.length && !d.utsagn.length;
    if (dokumentasjon && d.beskrivelse !== null && sendt)
      brev.push({
        dokument: d.id,
        avsender: d.avsender,
        lagtTilAv: d.lagtTilAv,
        sendt: sendt.dato,
        beskrivelse: d.beskrivelse,
        spor: d.spor,
        dokumentasjon: d.dokumentasjon,
        rettetAv: null,
        ikkeFyltUt: d.ikkeFyltUt,
      });
  }
  return { brev, samme: sammeKorrespondanse(lagtTil, brev, ugyldige), feil };
}

/**
 * OV-U130, OV-U131: henvisningen viser til en gjeldende registrering motparten har lagt til
 * tidligere i saken, med samme avsender. `motpartens` er `undefined` når det ikke er noen slik.
 */
function sammeKorrespondanseFeil(
  d: Dokument,
  motpartens: Dokument | undefined,
  brev: readonly RegistrertBrev[]
): string | null {
  if (!motpartens || !erGjeldendeRegistrering(motpartens, rettedeBrev(brev)))
    return 'samme korrespondanse viser ikke til en gjeldende registrering i saken (OV-U131)';
  if (motpartens.lagtTilAv === d.lagtTilAv)
    return 'samme korrespondanse viser til en registrering fra samme side (OV-U130)';
  if (motpartens.avsender !== d.avsender)
    return 'samme korrespondanse viser til en registrering med en annen avsender (OV-U131)';
  return null;
}

/**
 * OV-U130–OV-U133: gruppene av gjeldende registreringer som er samme korrespondanse. Er
 * registreringen det vises til, rettet, gjelder henvisningen den siste i kjeden (OV-U17), og
 * henvisningen faller bort når den er rettet bort (OV-U18). En registrering som er rettet, står bare
 * i historikken, med henvisningen sin (OV-U133). En ugyldig henvisning gir ingen gruppe (MM-U2).
 */
function sammeKorrespondanse(
  lagtTil: ReadonlyMap<string, Dokument>,
  brev: readonly RegistrertBrev[],
  ugyldige: ReadonlySet<string>
): SammeKorrespondanse[] {
  const rettetAv = new Map(brev.flatMap((b) => (b.rettetAv ? [[b.dokument, b.rettetAv]] : [])));
  const siste = (id: string): string => {
    const neste = rettetAv.get(id);
    return neste === undefined ? id : siste(neste);
  };
  const rekkefoelge = [...lagtTil.keys()];
  const gruppe = new Map<string, Set<string>>();
  for (const d of lagtTil.values()) {
    if (d.sammeKorrespondanse === null || rettetAv.has(d.id) || ugyldige.has(d.id)) continue;
    const motpartens = lagtTil.get(siste(d.sammeKorrespondanse));
    if (!motpartens || motpartens.avsender !== d.avsender) continue;
    const samlet = new Set([
      ...(gruppe.get(d.id) ?? [d.id]),
      ...(gruppe.get(motpartens.id) ?? [motpartens.id]),
    ]);
    for (const id of samlet) gruppe.set(id, samlet);
  }
  return [...new Set(gruppe.values())].map((g) => {
    const hele = rekkefoelge.filter((id) => g.has(id)).map((id) => lagtTil.get(id)!);
    const dokument = hele.filter((d) => d.lagtTilAv === d.avsender).at(-1)!.id;
    return {
      dokument,
      ogsaa: hele.flatMap((d) => (d.id === dokument ? [] : [d.id])),
      datoer: hele.map((d) => ({
        dokument: d.id,
        sendt: oppgittDagSendt({ id: d.id, dokument: d.id }, d.opplysninger) ?? null,
        oppgittAv: d.lagtTilAv,
      })),
      henvisningFra: [
        ...new Set(hele.flatMap((d) => (d.sammeKorrespondanse === null ? [] : [d.lagtTilAv]))),
      ],
    };
  });
}

/** Elementene i et dokument som kan endre utfallet (KA-U11). Andre utsagn har ingen virkning på det. */
const ENDRER_UTFALLET = new Set<string>(['aksept', 'trekk', 'varsel']);

/**
 * Dokumentet kan stride mot journalen før det: det har et krav, et svar eller et utsagn
 * som kan endre utfallet. Andre utsagn utleder ikke prefikset på nytt (#400).
 */
export const kanStride = (d: Dokument): boolean =>
  d.krav.length > 0 || d.svar.length > 0 || d.utsagn.some((x) => ENDRER_UTFALLET.has(x.art));

interface Strid {
  element: string;
  grunn: string;
  /**
   * OV-U102, OV-U103: kravet står utenfor rekken av kravversjoner, eller svaret utenfor rekken av
   * svar, og datoen har virkning.
   */
  utenforRekken?: true;
}

/**
 * Utsagnene i et registrert brev som har virkning med datoen avsenderen oppgir: varselet
 * (OV-U5) og aksepten (OV-U98). Et svar har det alltid (OV-U80, OV-U98).
 */
const REGISTRERT_MED_VIRKNING = new Set<string>(['varsel', 'aksept']);

/**
 * OV-U80, OV-U98: et brev sendt utenfor løsningen har virkning som varsel, krav, svar (også
 * byggherrens endringsordre, OV-U6) eller aksept, med datoen avsenderen oppgir. Resten er
 * dokumentasjon (OV-U4, HF-U13). Kilden og brevene kjernen ikke vurderer, leser regelen fra
 * denne funksjonen (punkt 4 i #1167).
 */
export function dokumentasjonIBrevet(d: Dokument): Set<string> {
  if (!erRegistrert(d.opplysninger)) return new Set();
  return new Set([...d.utsagn.filter((x) => !REGISTRERT_MED_VIRKNING.has(x.art)).map((x) => x.id)]);
}

/**
 * MM-U43 punkt 6: elementene i dokumentet som ikke kan forstås i samsvar med journalen før
 * det og vedtakene om enighet og endringsordren: noe som endrer utfallet når saken inngår i en
 * sendt endringsordre (OV-U144 punkt 1), et svar på et krav som er falt bort, eller en aksept av det,
 * en aksept av et frafall (GR-U9) eller av et svar med registrert enighet
 * (GR-U8), og det som viser til et element uten virkning.
 * Kontrollen gjelder bare disse vedtakene, ikke vilkårene for å sende, så en strengere
 * forutsetning senere gjør ikke et eldre brev uforstått.
 */
export function strid(
  d: Dokument,
  u: Utledning,
  uten: Map<string, unknown>,
  samme: SammeDag
): Strid[] {
  // En strid utenfor et registrert brev stopper utledningen, og et krav viser ikke til et
  // annet element enn kravversjonen det erstatter. Bare svar og utsagn kontrolleres derfor
  // mot `uten` (#669).
  const utenVirkning = (id: string | null) => id !== null && uten.has(id);
  const med = (element: string, grunn: string | null): Strid[] =>
    grunn ? [{ element, grunn }] : [];
  return [
    ...d.krav.flatMap((k) => med(k.id, kravetStrider(k, u, d, samme))),
    ...d.svar.flatMap((s) => med(s.id, svaretStrider(s, u, d, utenVirkning))),
    ...d.utsagn.flatMap((x) => med(x.id, utsagnetStrider(x, u, utenVirkning))),
    ...(erRegistrert(d.opplysninger) ? registreringenStrider(d, u, samme) : []),
  ];
}

/** OV-U144 punkt 1: det som kan endre utfallet, avvises når saken inngår i en sendt endringsordre. */
const sperret = (u: Utledning): string | null =>
  u.inngaarIEndringsordre
    ? 'saken inngår i en endringsordre byggherren har sendt (EO-U49 punkt 12)'
    : null;

/** OV-U104: elementet ble sammenliknet med `med`, sendt samme dag. */
type SammeDag = (element: string, med: string) => void;

/**
 * OV-U98: et krav, et svar eller en aksept i et registrert brev prøves mot journalen før det,
 * på dagen avsenderen oppgir at brevet ble sendt. Hva som var gjeldende, avgjøres da, så en
 * senere retting av datoen endrer det ikke.
 */
function registreringenStrider(d: Dokument, u: Utledning, samme: SammeDag): Strid[] {
  const dag = (id: string) => oppgittDagSendt({ id, dokument: d.id }, d.opplysninger) ?? null;
  const strider: Strid[] = [];
  for (const k of d.krav) {
    if (sendtFoerSisteKrav(u, k.spor, dag(k.id), (siste) => samme(k.id, siste))) {
      strider.push({
        element: k.id,
        grunn: 'et krav sendt før totalentreprenørens siste krav i sporet (OV-U98, OV-U102)',
        utenforRekken: true,
      });
      // OV-U102: datoen sammenliknes med det egne varselet (`varseletFoerSvaret`).
      for (const v of egneVarsler(u, k))
        foerDagen(dag(k.id), datoenDetBleSendt(u, v), () => samme(k.id, v.id));
    }
    // OV-U109: datoen sammenliknes med forespørselen etter § 33.6.2 (`svarPaaForesporsler` og
    // `foresporselenKravetSvarerPaa`).
    if (k.spor === 'frist')
      for (const f of u.spor.frist.foresporsler)
        if (f.kravFoer === null) foerDagen(dag(k.id), f.sendt, () => samme(k.id, f.foresporsel));
  }
  for (const v of d.utsagn) {
    if (v.art !== 'varsel') continue;
    for (const k of u.spor[VARSELSPOR[v.hjemmel]].kravUtenforRekken)
      if (sammenliknesMedVarselet(v.hjemmel, k, u))
        foerDagen(dag(v.id), datoenDetBleSendt(u, k), () => samme(v.id, k.id));
  }
  const forholdIBrevet = d.svar.some((x) => x.spor === 'forhold');
  for (const s of d.svar) {
    const krav = alleKraveneMedEldre(u, s.spor).find((k) => k.id === s.gjelder);
    const sendt = dag(s.id);
    const medSvaret = (med: string) => samme(s.id, med);
    // OV-U104: dagen sammenliknes med trekket eller aksepten kravet falt bort ved.
    const falt = u.bortfall[s.gjelder];
    if (falt) foerDagen(falt.sendt, sendt, () => medSvaret(falt.utsagn));
    // OV-U104: dagen sammenliknes med påberopelsen svaret regnes mot.
    if (erKravspor(s.spor)) paaberopelsenPaaDagen(sakenPaaDagen(u, sendt), medSvaret);
    // OV-U32, OV-U104: dagen sammenliknes med svarene på forholdet lagene regnes fra (#2057).
    // Med svaret på forholdet i samme brev regnes lagene fra det, uten å sammenlikne dagene (OV-U32).
    if (erKravspor(s.spor) && !forholdIBrevet)
      svaretPaaForholdetPaaDagen(
        sakenPaaDagen(u, sendt),
        s.paaberopelse === null ? null : { id: s.paaberopelse },
        medSvaret
      );
    if (krav && (sendt === null || !kravversjonenGjaldt(u, krav, sendt, medSvaret)))
      strider.push({
        element: s.id,
        grunn: 'et svar på en kravversjon som ikke var gjeldende da svaret ble sendt (OV-U98)',
      });
    else if (sendtFoerGjeldendeSvar(u, s.spor, s.gjelder, sendt, medSvaret))
      strider.push({
        element: s.id,
        grunn: 'et svar sendt før byggherrens gjeldende svar på kravversjonen (OV-U103)',
        utenforRekken: true,
      });
  }
  for (const x of d.utsagn) {
    if (x.art !== 'aksept') continue;
    const svar = u.svar[x.gjelder]?.svar;
    const sendt = dag(x.id);
    if (svar && (sendt === null || !svaretKunneGodtas(u, svar, sendt, (med) => samme(x.id, med))))
      strider.push({
        element: x.id,
        grunn:
          'en aksept av et svar som ikke var byggherrens gjeldende svar da aksepten ble sendt (OV-U98)',
      });
  }
  return strider;
}

/**
 * Hvorfor kravversjonen strider mot journalen før den, eller `null`. Et krav lagt til prøves mot
 * kravversjonene på dagen det ble sendt (`kravversjoneneKravetProevesMot`).
 */
function kravetStrider(k: Krav, u: Utledning, d: Dokument, samme: SammeDag): string | null {
  const l = sperret(u);
  if (l) return `en kravversjon etter at ${l}`;
  const { tidligere, andre } = kravversjoneneKravetProevesMot(
    u,
    k.spor,
    erRegistrert(d.opplysninger) ? dagenSendt(k, d) : null,
    (med) => samme(k.id, med)
  );
  const poster = kontrollerI(k.spor).kravet(k, tidligere, andre);
  return poster ? `en kravversjon som ${poster}` : null;
}

/** Hvorfor svaret strider mot journalen før det, eller `null`. */
function svaretStrider(
  s: Svar,
  u: Utledning,
  d: Dokument,
  utenVirkning: (id: string | null) => boolean
): string | null {
  const l = sperret(u);
  if (l) return `et svar etter at ${l}`;
  if (utenVirkning(s.erstatter)) return 'svaret viser til et element uten virkning';
  if (!kunneBesvares(u.bortfall[s.gjelder], erRegistrert(d.opplysninger) ? dagenSendt(s, d) : null))
    return 'et svar på et krav etter at det er falt bort (OV-U144)';
  return null;
}

/** Hvorfor utsagnet strider mot journalen før det, eller `null`. */
function utsagnetStrider(
  x: Utsagnet,
  u: Utledning,
  utenVirkning: (id: string | null) => boolean
): string | null {
  if (!ENDRER_UTFALLET.has(x.art)) return null;
  // `post` endrer ikke utfallet, så `gjelder` er ett element.
  const gjelder = 'gjelder' in x && typeof x.gjelder === 'string' ? x.gjelder : null;
  /** Svaret en aksept gjelder, også et svar utenfor rekken (OV-U103). */
  const svaret = x.art === 'aksept' ? u.svar[x.gjelder]?.svar : undefined;
  const l = sperret(u);
  if (l) return `${x.art} etter at ${l}`;
  if (utenVirkning(gjelder)) return `${x.art} viser til et element uten virkning`;
  return akseptenStrider(svaret, gjelder, u, utenVirkning);
}
