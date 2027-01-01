/**
 * Kroppen som oppretter en sak med den første påberopelsen (KT-U11, #1487), prøvd før
 * kjernen ser den. Modulen importerer bare fra kjernen og `kroppsfelt.ts`, så demoruta prøver
 * kroppen med samme funksjon som serveren (#1526 punkt 3, `src/lib/kjernesak/demosak.ts`).
 */

import { BREVFELTENE } from '../../../kjerne/kommandoer/kommando.ts';
import { erObjekt } from '../../../kjerne/format/skjema.ts';
import type { Journalrad, LagtTil } from '../../../kjerne/typer.ts';
import { ukjenteFeltmelding } from './kroppsfelt.ts';

const NY_SAK = new Set([
  'kommando_id',
  'ny_sak_id',
  'tittel',
  'paaberopelse',
  ...BREVFELTENE,
  'varsel',
  'opprettet_fra_sak',
]);

/** Brevfeltene i den kontrollerte kroppen for ny sak. */
export const brevfeltINySak = (kropp: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(
    BREVFELTENE.filter((felt) => Object.hasOwn(kropp, felt)).map((felt) => [felt, kropp[felt]])
  );

/** Kjernen prøver verdiene, også at korrespondansetypen er oppgitt (LV-U45, D1 A i #1497). */
const VARSEL_I_NY_SAK = new Set([
  'sendt',
  'korrespondansetype',
  'sendemaate',
  'beskrivelse',
  'dokumentasjon',
]);

/**
 * Kommandoen som legger til dokumentet med varselet etter punkt 32.2, av `varsel` i kroppen (VS-U146
 * punkt 10). Dokumentet er varselet fra totalentreprenøren.
 */
export const dokumentetINySak = (varsel: Record<string, unknown>): Record<string, unknown> => ({
  ...varsel,
  type: 'registrert_brev',
  innhold: [{ avsender: 'TE', art: 'varsel', spor: 'forhold', hjemmel: '32.2' }],
});

/**
 * Dokumentet i brevet klienten lager, der ID-en står i henvisningene. Serveren lager ID-en når saken lagres,
 * så klienten bruker denne, og `medVarseletI` setter inn den riktige.
 */
export const DOKUMENTET_I_NY_SAK = '00000000-0000-0000-0000-000000000000';

/**
 * Påberopelsen som bygger på varselet i raden `dokumentetINySak` ga (VS-U146 punkt 9 og 10), med ID-en til
 * raden i henvisningene i brevet klienten så.
 */
export function medVarseletI(
  krav: Record<string, unknown>,
  dokumentet: Journalrad
): Record<string, unknown> {
  const { innhold, sendt } = dokumentet.data as unknown as Pick<LagtTil, 'innhold' | 'sendt'>;
  const medId = (verdi: unknown): unknown =>
    JSON.parse(JSON.stringify(verdi), (felt, v: unknown) =>
      felt === 'dokument' && v === DOKUMENTET_I_NY_SAK ? dokumentet.event_id : v
    );
  return {
    ...krav,
    ...Object.fromEntries(
      (['inndeling', 'blankettramme'] as const)
        .filter((felt) => krav[felt] !== undefined)
        .map((felt) => [felt, medId(krav[felt])])
    ),
    varsler: [{ dokument: dokumentet.event_id, varsel: innhold[0].varsel_id, dato: sendt }],
  };
}

/** En UUID med små bokstaver, som basen krever (51422). Samme mønster som `UUID` i `datalag.ts`. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const tekstliste = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === 'string');

/** Vedleggene påberopelsen viser til, uten dubletter og med små bokstaver. */
export const vedleggIder = (paaberopelse: Record<string, unknown>): string[] =>
  tekstliste(paaberopelse.dokumentasjon)
    ? [...new Set(paaberopelse.dokumentasjon.map((v) => v.toLowerCase()))]
    : [];

/** Meldingen for det første som gjør kroppen ugyldig, eller `null` når kjernen kan prøve den. */
export function feilINySak(kropp: Record<string, unknown>): string | null {
  const ukjente = ukjenteFeltmelding(kropp, NY_SAK);
  if (ukjente) return ukjente;
  if (typeof kropp.kommando_id !== 'string' || !UUID.test(kropp.kommando_id))
    return 'kommando_id mangler eller er ikke en UUID med små bokstaver.';
  const { ny_sak_id: sakId, tittel, paaberopelse, varsel, opprettet_fra_sak: fraSak } = kropp;
  if (typeof sakId !== 'string' || !UUID.test(sakId))
    return 'ny_sak_id mangler eller er ikke en UUID med små bokstaver.';
  if (fraSak !== undefined && (typeof fraSak !== 'string' || !UUID.test(fraSak)))
    return 'opprettet_fra_sak er ikke en UUID med små bokstaver.';
  if (fraSak === sakId) return 'opprettet_fra_sak er den nye saken selv.';
  if (typeof tittel !== 'string' || !tittel.trim()) return 'tittel mangler eller er ikke en tekst.';
  // Kjernen trimmer sakstittelen, men ikke tittelen i påberopelsen; én verdi krever begge like (LV-U43).
  if (tittel !== tittel.trim())
    return 'tittel begynner eller slutter med mellomrom eller et annet blankt tegn.';
  if (!erObjekt(paaberopelse) || paaberopelse.type !== 'krav' || paaberopelse.spor !== 'forhold')
    return 'paaberopelse må være et krav i sporet forhold.';
  if (!erObjekt(paaberopelse.innhold) || 'tittel' in paaberopelse.innhold)
    return 'paaberopelse.innhold må være et objekt uten tittel; tittelen står i tittel.';
  const brevfelt = BREVFELTENE.find((felt) => felt in paaberopelse);
  if (brevfelt) return `paaberopelse har ikke ${brevfelt}. Feltet står i kroppen for ny sak.`;
  // Klienten har ikke ID-ene i saken som lages, så varselet utenfor løsningen står i `varsel`.
  if ('varsler' in paaberopelse)
    return 'paaberopelse har ikke varsler. Et varsel gitt utenfor løsningen står i varsel.';
  if (varsel !== undefined) {
    if (!erObjekt(varsel))
      return 'varsel må være et objekt med sendt, korrespondansetype og dokumentasjon.';
    const ukjenteIVarsel = ukjenteFeltmelding(varsel, VARSEL_I_NY_SAK, 'varsel');
    if (ukjenteIVarsel) return ukjenteIVarsel;
    if (!tekstliste(varsel.dokumentasjon) || !varsel.dokumentasjon.length)
      return 'varsel.dokumentasjon mangler eller er ikke en liste med vedlegg.';
    const ider = vedleggIder(paaberopelse);
    const utenfor = varsel.dokumentasjon.filter((v) => !ider.includes(v.toLowerCase()));
    if (utenfor.length)
      return `Dokumentet med varselet legges ved påberopelsen, men ${utenfor.join(', ')} står ikke i paaberopelse.dokumentasjon.`;
  }
  return null;
}
