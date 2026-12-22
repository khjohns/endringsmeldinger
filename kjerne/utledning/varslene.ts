/**
 * Det første varselet etter hver hjemmel, og kravene som regnes som varsel (VS-U86, VS-U98,
 * OV-U102).
 */

import { dokumenterI } from '../format/leser.ts';
import { harProduktivitetspost } from '../spor/vederlag/format.ts';
import { varslerOgsaaEtter3412 } from '../regler/vederlag.ts';
import {
  type Dokument,
  erKravpostvarselhjemmel,
  type Krav,
  type Varselhjemmel,
  VARSELSPOR,
} from '../typer.ts';
import { sakenNaa, type SakenPaaDagen } from './rettingen.ts';
import { datoenPaaDagen } from './dagene.ts';
import { varselEtter3412KrevesIkke } from './gjeldende.ts';
import type { Enkeltvarselhjemmel, LestVarsel, Sporutledning, Utledning, Utsagn } from './typer.ts';

/**
 * OV-U102 og VS-U98: de registrerte varslene som et krav utenfor rekken sammenliknes med
 * for å finne det første varselet.
 */
export function egneVarsler(u: Utledning, k: Krav): LestVarsel[] {
  const s = u.spor[k.spor];
  return [...Object.values(s.varsler), ...s.kravpostvarsler].filter(
    (v): v is LestVarsel => v !== undefined && sammenliknesMedVarselet(v.hjemmel, k, u)
  );
}

export const sammenliknesMedVarselet = (hjemmel: Varselhjemmel, k: Krav, u: Utledning): boolean =>
  (datoenSammenliknes(hjemmel) && !erKravpostvarselhjemmel(hjemmel) && varslerEtter(hjemmel, k)) ||
  (k.spor === 'vederlag' &&
    varslerOgsaaEtter3412(hjemmel) &&
    !varselEtter3412KrevesIkke(sakenNaa(u)));

/** Etter § 32.2 gjelder det registrerte varselet til #1600 er bygget, uten å sammenlikne datoene. */
const datoenSammenliknes = (hjemmel: Varselhjemmel): boolean => hjemmel !== '32.2';

/** Etter § 34.1.3 varsler bare et krav som krever posten etter annet ledd (OV-U24). */
const varslerEtter = (hjemmel: Varselhjemmel, k: Krav): boolean =>
  hjemmel !== '34.1.3' || harProduktivitetspost(k);

/**
 * OV-U5, OV-U24, OV-U102: kravene som kan være det første varselet løsningen kjenner etter
 * hjemmelen: den første kravversjonen som varsler, og hvert krav utenfor rekken som står før
 * svaret (`foer`). Etter § 34.1.3 varsler bare et krav som krever posten etter annet ledd.
 */
export function kravSomVarsler(
  hjemmel: Enkeltvarselhjemmel,
  s: Pick<Sporutledning, 'krav' | 'kravUtenforRekken'>,
  foer: (krav: string) => boolean
): readonly Krav[] {
  const varsler = (k: Krav) => varslerEtter(hjemmel, k);
  const [foerste] = s.krav.filter((k) => varsler(k) && foer(k.id));
  return [
    ...(foerste ? [foerste] : []),
    ...s.kravUtenforRekken.filter((k) => varsler(k) && foer(k.id)),
  ];
}

/**
 * OV-U102 og VS-U98: det som ble sendt først. Med samme dato, eller uten dato, gjelder det
 * første i lista.
 */
function foerstSendt<K>(elementer: readonly K[], sendt: (k: K) => string | null): K | undefined {
  let foerst: K | undefined;
  for (const k of elementer) {
    const dato = sendt(k);
    const tidligste = foerst === undefined ? null : sendt(foerst);
    if (foerst === undefined || (dato !== null && tidligste !== null && dato < tidligste))
      foerst = k;
  }
  return foerst;
}

/**
 * VS-U20, OV-U5, HF-U1, VS-U86 punkt 6: varselet en påberopelse etter § 32.2, § 33.4, § 34.1.2
 * eller § 34.1.3 gjelder: varselet etter hjemmelen som var registrert da svaret ble sendt,
 * ellers det første kravet som varsler (`kravSomVarsler`), som er det første varselet appen
 * kjenner (arbeidsvalgene i #309 og #479, OV-U24). Etter § 33.4, § 34.1.2 og § 34.1.3 gjelder
 * påberopelsen det av dem som ble sendt først (VS-U70, VS-U66); med samme dato, eller uten
 * en dato for kravet, det egne varselet. Vilkåret i E3 om en tidligere dato for § 32.2 er ikke
 * bygget (#1600).
 * VS-U98: etter § 34.1.2 kommer et uttrykkelig varsel først i lista, så de øvrige i journalrekkefølge.
 * `foerSvaret` sier om et varsel står før svaret, og `sendt` datoen et varsel eller krav ble
 * sendt. Skriveren og valideringen leser det herfra (#496).
 */
export function varseletFoerSvaret(
  hjemmel: Enkeltvarselhjemmel,
  varsler: readonly Pick<LestVarsel, 'id' | 'dokument'>[],
  krav: readonly Pick<Krav, 'id' | 'dokument'>[],
  foerSvaret: (varsel: string) => boolean,
  sendt: (v: Pick<Krav, 'id' | 'dokument'>) => string | null
): string | undefined {
  const eget = foerstSendt(
    varsler.filter((v) => foerSvaret(v.id)),
    sendt
  );
  const kravet = foerstSendt(krav, sendt);
  if (!eget || !kravet || !datoenSammenliknes(hjemmel)) return eget?.id ?? kravet?.id;
  const [varselet, kravetSendt] = [sendt(eget), sendt(kravet)];
  if (kravetSendt === null) return eget.id;
  return varselet === null || kravetSendt < varselet ? kravet.id : eget.id;
}

/**
 * Varselet en påberopelse etter hjemmelen gjelder i et nytt svar (#766). For et svar lagt til
 * er dagen datoen byggherren har oppgitt.
 */
export function varseletForNyttSvar(p: SakenPaaDagen, hjemmel: Enkeltvarselhjemmel): string {
  const varsel = varseletFoerBrevet(p, hjemmel);
  if (varsel === undefined)
    throw new Error(`Et svar kan ikke påberope § ${hjemmel} uten varsel eller krav som varsler.`);
  return varsel;
}

/**
 * VS-U98: de registrerte varslene etter § 34.1.3, § 34.3.3 første ledd og § 34.4 som også regnes
 * som varsel etter § 34.1.2, i rekkefølgen i journalen. Ingen når saken gjelder en endring der
 * § 34.1.2 ikke krever varsel. Utledningen og datokontrollene i kommandoene leser dem herfra
 * (VS-U117).
 */
export function varsleneOgsaaEtter3412(p: SakenPaaDagen): Utsagn<'varsel'>[] {
  if (varselEtter3412KrevesIkke(p)) return [];
  const s = p.saken.spor.vederlag;
  const andre = new Set([s.varsler['34.1.3']?.id, ...s.kravpostvarsler.map((v) => v.id)]);
  const ut: Utsagn<'varsel'>[] = [];
  for (const d of dokumenterI(p.saken.journal))
    for (const v of d.utsagn)
      if (v.art === 'varsel' && andre.has(v.id) && varslerOgsaaEtter3412(v.hjemmel)) ut.push(v);
  return ut;
}

/**
 * Varselet etter hjemmelen saken har før et nytt brev, slik `varseletForNyttSvar` leser det, eller
 * `undefined` når saken ikke har noe. Brevteksten for vederlagskravet viser til det (#1824).
 */
export function varseletFoerBrevet(
  p: SakenPaaDagen,
  hjemmel: Enkeltvarselhjemmel
): string | undefined {
  const u = p.saken;
  const s = u.spor[VARSELSPOR[hjemmel]];
  const registrert = s.varsler[hjemmel];
  const varslene = registrert ? [registrert] : [];
  if (hjemmel === '34.1.2') varslene.push(...varsleneOgsaaEtter3412(p));
  const krav = kravSomVarsler(hjemmel, s, () => true);
  return varseletFoerSvaret(
    hjemmel,
    varslene,
    krav,
    () => true,
    (v) => datoenPaaDagen(p, v)
  );
}

/**
 * VS-U98, VS-U102: varselet i et nytt brev som regnes som det første etter § 34.1.2 uten å være gitt
 * uttrykkelig, eller `undefined` når varselet er gitt før (`varseletFoerBrevet`) eller
 * uttrykkelig i samme brev. Varslene i brevet har samme dato, og da gjelder det første
 * (`varseletFoerSvaret`).
 */
export function varselIBrevetOgsaaEtter3412(
  p: SakenPaaDagen,
  utsagn: Dokument['utsagn']
): string | undefined {
  const varslene = utsagn.filter((x): x is Utsagn<'varsel'> => x.art === 'varsel');
  if (varslene.some((v) => v.hjemmel === '34.1.2') || varseletFoerBrevet(p, '34.1.2'))
    return undefined;
  return varslene.find((v) => varslerOgsaaEtter3412(v.hjemmel))?.id;
}
