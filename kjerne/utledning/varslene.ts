/**
 * Det første varselet etter hver hjemmel, og kravene som regnes som varsel (VS-U86, VS-U98).
 */

import { dokumenterI } from '../format/leser.ts';
import { harSaerskiltKravpost, saerskilteKravposter } from '../spor/vederlag/format.ts';
import { varslerOgsaaEtter3412 } from '../regler/vederlag.ts';
import { type Dokument, type Krav, VARSELSPOR } from '../typer.ts';
import { datoenDetBleSendt } from './dagene.ts';
import { varselEtter3412KrevesIkke } from './gjeldende.ts';
import type {
  Enkeltvarselhjemmel,
  LestVarsel,
  Sporutledning,
  Utledning,
  Utsagn,
  Varselet,
} from './typer.ts';

/** Etter § 34.1.3 varsler bare et krav som har en kravpost etter annet ledd (OV-U24). */
const varslerEtter = (hjemmel: Enkeltvarselhjemmel, k: Krav): boolean =>
  hjemmel !== '34.1.3' || harSaerskiltKravpost(k);

/**
 * OV-U5, OV-U24: den første kravversjonen som varsler etter hjemmelen, av dem som står før svaret
 * (`foer`).
 */
export const kravSomVarsler = (
  hjemmel: Enkeltvarselhjemmel,
  s: Pick<Sporutledning, 'krav'>,
  foer: (krav: string) => boolean
): Krav | undefined => s.krav.find((k) => varslerEtter(hjemmel, k) && foer(k.id));

/** VS-U98: det som ble sendt først. Med samme dato gjelder det første i lista. */
function foerstSendt<K>(elementer: readonly K[], sendt: (k: K) => string): K | undefined {
  let foerst: K | undefined;
  for (const k of elementer) if (foerst === undefined || sendt(k) < sendt(foerst)) foerst = k;
  return foerst;
}

/**
 * VS-U20, HF-U1, VS-U86 punkt 6–10: varselet en påberopelse etter § 32.2, § 33.4, § 34.1.2 eller
 * § 34.1.3 gjelder: det som ble sendt først av varselet som sto i saken da svaret ble sendt, og
 * det første kravet som varsler (`kravSomVarsler`). Med samme dato gjelder det egne varselet.
 * VS-U98: etter § 34.1.2 kommer et uttrykkelig varsel først i lista, så de øvrige i journalrekkefølge.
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

/** Varselet etter § 34.1.3 for hver særskilt kravpost i kravet, som `varselet` gir (OV-U152). */
export const saerskilteVarsler = (krav: Krav, varselet: () => string): Varselet[] =>
  saerskilteKravposter(krav).map((p) => ({ post: p.id, hjemmel: '34.1.3', varsel: varselet() }));

/** Varselet en påberopelse etter hjemmelen gjelder i et nytt svar (#766). */
export function varseletForNyttSvar(u: Utledning, hjemmel: Enkeltvarselhjemmel): string {
  const varsel = varseletFoerBrevet(u, hjemmel);
  if (varsel === undefined)
    throw new Error(`Et svar kan ikke påberope § ${hjemmel} uten varsel eller krav som varsler.`);
  return varsel;
}

/**
 * VS-U98: varslene i egne brev etter § 34.1.3, § 34.3.3 første ledd og § 34.4 som også regnes
 * som varsel etter § 34.1.2, i rekkefølgen i journalen. Ingen når saken gjelder en endring der
 * § 34.1.2 ikke krever varsel. Utledningen og datokontrollene i kommandoene leser dem herfra
 * (VS-U117).
 */
export function varsleneOgsaaEtter3412(u: Utledning): Utsagn<'varsel'>[] {
  if (varselEtter3412KrevesIkke(u)) return [];
  const s = u.spor.vederlag;
  const andre = new Set([s.varsler['34.1.3']?.id, ...s.kravpostvarsler.map((v) => v.id)]);
  const ut: Utsagn<'varsel'>[] = [];
  for (const d of dokumenterI(u.journal))
    for (const v of d.utsagn)
      if (v.art === 'varsel' && andre.has(v.id) && varslerOgsaaEtter3412(v.hjemmel)) ut.push(v);
  return ut;
}

/**
 * Varselet etter hjemmelen saken har før et nytt brev, slik `varseletForNyttSvar` leser det, eller
 * `undefined` når saken ikke har noe. Brevteksten for vederlagskravet viser til det (#1824).
 */
export function varseletFoerBrevet(u: Utledning, hjemmel: Enkeltvarselhjemmel): string | undefined {
  const s = u.spor[VARSELSPOR[hjemmel]];
  const egetBrev = s.varsler[hjemmel];
  const varslene = egetBrev ? [egetBrev] : [];
  if (hjemmel === '34.1.2') varslene.push(...varsleneOgsaaEtter3412(u));
  return varseletFoerSvaret(
    varslene,
    kravSomVarsler(hjemmel, s, () => true),
    () => true,
    (v) => datoenDetBleSendt(u, v)
  );
}

/**
 * VS-U98, VS-U102: varselet i et nytt brev som regnes som det første etter § 34.1.2 uten å være gitt
 * uttrykkelig, eller `undefined` når varselet er gitt før (`varseletFoerBrevet`) eller
 * uttrykkelig i samme brev. Varslene i brevet har samme dato, og da gjelder det første
 * (`varseletFoerSvaret`).
 */
export function varselIBrevetOgsaaEtter3412(
  u: Utledning,
  utsagn: Dokument['utsagn']
): string | undefined {
  const varslene = utsagn.filter((x): x is Utsagn<'varsel'> => x.art === 'varsel');
  if (varslene.some((v) => v.hjemmel === '34.1.2') || varseletFoerBrevet(u, '34.1.2'))
    return undefined;
  return varslene.find((v) => varslerOgsaaEtter3412(v.hjemmel))?.id;
}
