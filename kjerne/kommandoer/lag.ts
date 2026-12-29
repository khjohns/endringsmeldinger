/** Lag for forholdet og fristen, og kontrollene for et svar på et frittstående varsel. */

import type { Regelsett } from '../regler/regelsett.ts';
import { lagIForholdet, type LagIForholdet } from '../spor/forhold/kommando.ts';
import {
  feilIVurderingenePaaFristvarselet,
  standpunkterPaaFristvarselet,
  type LagIFristen,
  lagIFristen,
} from '../spor/frist/kommando.ts';
import {
  feilIVurderingenePaaVarselet,
  standpunkterPaaVarselet,
} from '../spor/vederlag/kommando.ts';
import type { SpoersmaalISvaret } from '../spor/poster/kommando.ts';
import { foresporslerTilSvaret } from '../utledning/foresporsler.ts';
import type { Utledning } from '../utledning/typer.ts';
import { standpunkterISvaret } from '../format/leser.ts';
import { utenInnsigelseAvvisning } from './nyttelast.ts';
import { erFristvarselhjemmel, type SvarbarVarselhjemmel } from '../typer.ts';
import type { Svarutkast } from './kommando.ts';
import type { Svaretsvarsel } from './standpunkter.ts';

/** Forholdet og fristen bruker fortsatt lag i svarutkastet. */
export function lagForUtkastet(
  utkast: Svarutkast & { spor: 'frist' },
  p: Utledning,
  regler: Regelsett
): LagIFristen;
export function lagForUtkastet(
  utkast: Svarutkast & { spor: 'forhold' },
  p: Utledning,
  regler: Regelsett
): LagIForholdet;
export function lagForUtkastet(
  utkast: Svarutkast,
  p: Utledning,
  regler: Regelsett
): LagIForholdet | LagIFristen;
export function lagForUtkastet(
  utkast: Svarutkast,
  p: Utledning,
  regler: Regelsett
): LagIForholdet | LagIFristen {
  if (utkast.spor === 'frist') return lagIFristen(utkast, p, regler);
  if (utkast.spor === 'forhold') return lagIForholdet(utkast, p, regler);
  throw new Error('Vederlagsutkastet har ikke lag');
}

/** Spørsmålene i svaret på et varsel som står alene. */
export type Varselspoersmaal =
  | 'foresporsler'
  | 'foresporsel_svar_ok'
  | 'begrunnelse_ikke_svar'
  | 'mener_om_svaret'
  | 'spesifisert_krav_ok'
  | 'varslet_i_tide'
  | 'mener_om_varselet'
  | 'godtar_justering';

/** Kontrollene for et svar på et varsel som står alene. */
export type Varselskjema = SpoersmaalISvaret<Varselspoersmaal> & {
  /** Sendingen ville avvist svaret etter VS-U110 (`utenInnsigelseAvvisning`). */
  utenInnsigelse: boolean;
};

/**
 * De stilte spørsmålene i svaret på `varselet`, i rekkefølgen brevet setter dem: rettidigheten
 * for alle hjemlene, og justeringen bare etter § 34.3.3.
 */
function stiltePaaVarselet(
  varselet: Svaretsvarsel,
  utkast: Svarutkast,
  begrunnelse: boolean
): Varselspoersmaal[] {
  if (varselet.hjemmel === '33.6.1') return ['spesifisert_krav_ok'];
  if (varselet.hjemmel === '33.6.2') {
    const felt: Varselspoersmaal[] = ['foresporsler', 'foresporsel_svar_ok'];
    if (begrunnelse) felt.push('begrunnelse_ikke_svar');
    if (utkast.vurderinger.foresporsel_svar_ok === false) felt.push('mener_om_svaret');
    return felt;
  }
  const ut: Varselspoersmaal[] = ['varslet_i_tide'];
  if (varselet.hjemmel === '33.4' && utkast.vurderinger.varslet_i_tide === false)
    ut.push('mener_om_varselet');
  if (varselet.hjemmel === '34.3.3') ut.push('godtar_justering');
  return ut;
}

/** Grunnen kontrollen førte for spørsmålet, eller `undefined` når feltet står uten feil. */
function grunnFor(feilene: Record<string, string>, spoersmaal: Varselspoersmaal) {
  return feilene[`varselet.${spoersmaal}`];
}

/**
 * Spørsmålene i svaret på varselet `varselet` som står alene (#2821): det
 * regelen stiller, det den krever besvart, og det kontrollen ved sending avviser, lest av de
 * samme kontrollene som sendingen. `INGEN_INNSIGELSE` (VS-U110) står i `ugyldig` ved
 * `varslet_i_tide` med regelkoden `INGEN_INNSIGELSE` og samme predikat som sendingen
 * (`utenInnsigelseAvvisning`). Et spørsmål som er ubesvart, står i `ubesvart`, ikke i
 * `ugyldig`; et spørsmål som er stilt, men ikke ville vært ubesvart med et tomt svar, står i
 * `valgfri`.
 */
export function spoersmaalIVarselsvaret(
  utkast: Svarutkast,
  varselet: { id: string; hjemmel: SvarbarVarselhjemmel },
  p: Utledning
): Varselskjema {
  const hjemmel = varselet.hjemmel;
  const stilt = stiltePaaVarselet(
    varselet,
    utkast,
    hjemmel === '33.6.2' && foresporslerTilSvaret(p, varselet.id).some((f) => !f.medKrav)
  );
  const feilVed = (s: Svarutkast) =>
    erFristvarselhjemmel(hjemmel)
      ? feilIVurderingenePaaFristvarselet(s, { id: varselet.id, hjemmel }, p)
      : feilIVurderingenePaaVarselet(s, { id: varselet.id, hjemmel }, p);
  const feil = feilVed(utkast);

  // VS-U110: `utenInnsigelseAvvisning` i `nyttelast.ts`.
  let n = 0;
  const nyId = () => `utkast-${n++}`;
  const raa = Object.keys(feil).length
    ? []
    : erFristvarselhjemmel(hjemmel)
      ? standpunkterPaaFristvarselet(utkast.vurderinger, { id: varselet.id, hjemmel }, nyId, p)
      : standpunkterPaaVarselet(utkast.vurderinger, { id: varselet.id, hjemmel }, nyId);
  const lagrede = raa.length
    ? standpunkterISvaret(utkast.spor, { standpunkter: raa, utregning: {} })
    : [];
  const utenInnsigelse =
    lagrede.length > 0
      ? utenInnsigelseAvvisning(
          [{ spor: utkast.spor, gjelder: varselet.id, standpunkter: lagrede }],
          p
        )
      : null;

  const erUbesvart = (spoersmaal: Varselspoersmaal): boolean =>
    grunnFor(feil, spoersmaal)?.startsWith('mangler') ?? false;

  const ubesvart: Varselskjema['ubesvart'] = stilt
    .filter(erUbesvart)
    .map((spoersmaal) => ({ spoersmaal }));

  const ugyldig: Varselskjema['ugyldig'] = Object.entries(feil)
    .filter(([, grunn]) => !grunn.startsWith('mangler'))
    .map(([felt]) => ({ spoersmaal: felt.replace(/^varselet\./, '') as Varselspoersmaal }));
  const felt =
    hjemmel === '33.6.1'
      ? 'spesifisert_krav_ok'
      : hjemmel === '33.6.2'
        ? 'foresporsel_svar_ok'
        : 'varslet_i_tide';
  if (utenInnsigelse && !ugyldig.some((x) => x.spoersmaal === felt))
    ugyldig.push({ spoersmaal: felt });

  // Valgfri: stilt, men ikke ubesvart med et tomt svar (VS-U57). Leses av det samme
  // kontrolloppsettet på et tomt utkast, så visningen ikke avgjør det per hjemmel.
  const tomt: Svarutkast = { ...utkast, vurderinger: {} };
  const tommeFeil = feilVed(tomt);
  const valgfri: Varselskjema['valgfri'] = stilt
    .filter((spoersmaal) => {
      const grunn = grunnFor(tommeFeil, spoersmaal);
      return grunn === undefined || !grunn.startsWith('mangler');
    })
    .map((spoersmaal) => ({ spoersmaal }));

  return {
    stilt: stilt.map((spoersmaal) => ({ spoersmaal })),
    ubesvart,
    ugyldig,
    valgfri,
    utenInnsigelse: utenInnsigelse !== null,
  };
}
