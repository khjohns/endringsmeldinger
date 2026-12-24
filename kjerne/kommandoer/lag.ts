/**
 * Lagene i svarutkastet gir forutsetningene for spørsmålene i skjemaet (#1400, #1778).
 * For forholdet står bestillingen i M-2 i BF-08, og for fristen i M-8 i BF-20.
 */

import { iSporet } from '../frosset/byggeklosser.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import { lagIForholdet, type LagIForholdet } from '../spor/forhold/kommando.ts';
import {
  feilIVurderingenePaaFristvarselet,
  standpunkterPaaFristvarselet,
  type LagIFristen,
  lagIFristen,
} from '../spor/frist/kommando.ts';
import {
  feilIVurderingeneBarePaaVarselet,
  VARSELSFELTET,
  feilIVurderingenePaaVarselet,
  standpunkterPaaVarselet,
  type LagIVederlaget,
  lagIVederlaget,
} from '../spor/vederlag/kommando.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import type { SpoersmaalIUtkastet, Utkastlag } from '../spor/poster/kommando.ts';
import { varseletGjelderOgsaa3412 } from '../utledning/innsigelser.ts';
import { standpunkterISvaret } from '../format/leser.ts';
import { utenInnsigelseAvvisning } from './nyttelast.ts';
import type { Spor, SvarbarVarselhjemmel, Vederlagsvarselhjemmel } from '../typer.ts';
import type { SakenPaaDagen } from '../utledning/rettingen.ts';
import type { Svarutkast } from './kommando.ts';
import { svaretsVarsel, type Svaretsvarsel } from './standpunkter.ts';

/**
 * Lagene i et svarutkast i ett spor, med sporets egen type for lagene (`Utkastlag`). Lagene fra
 * forholdet leses på dagen (`lageneIUtkastet`), og kravversjonen er den utkastet gjelder
 * (`kravetUtkastetGjelder`, D-7 i BF-49).
 */
export type Sporslag<L> = (utkast: Svarutkast, p: SakenPaaDagen, regler: Regelsett) => L;

const LAG: Record<Spor, Sporslag<LagIForholdet | LagIVederlaget | LagIFristen>> = {
  forhold: lagIForholdet,
  vederlag: lagIVederlaget,
  frist: lagIFristen,
};

/** Lagene i svarutkastet, med sporets type. */
export function lagForUtkastet(
  utkast: Svarutkast & { spor: 'vederlag' },
  p: SakenPaaDagen,
  regler: Regelsett
): LagIVederlaget;
export function lagForUtkastet(
  utkast: Svarutkast & { spor: 'frist' },
  p: SakenPaaDagen,
  regler: Regelsett
): LagIFristen;
export function lagForUtkastet(
  utkast: Svarutkast & { spor: 'forhold' },
  p: SakenPaaDagen,
  regler: Regelsett
): LagIForholdet;
export function lagForUtkastet(
  utkast: Svarutkast,
  p: SakenPaaDagen,
  regler: Regelsett
): LagIForholdet | LagIVederlaget | LagIFristen;
export function lagForUtkastet(
  utkast: Svarutkast,
  p: SakenPaaDagen,
  regler: Regelsett
): LagIForholdet | LagIVederlaget | LagIFristen {
  const lag = iSporet(LAG, utkast.spor);
  return lag(utkast, p, regler);
}

/** Spørsmålene i svaret på et varsel som står alene. */
export type Varselspoersmaal =
  | 'varslet_i_tide'
  | 'godtar_justering'
  | 'hovedkrav_varslet_i_tide'
  | 'produktivitet_varslet_i_tide';

/** Lagene i svaret på et varsel som står alene: ingen forutsetninger og ingen standpunkter. */
export type LagPaaVarselet = Utkastlag<never, Varselspoersmaal> & {
  /** Sendingen ville avvist svaret etter VS-U110 (`utenInnsigelseAvvisning`). */
  utenInnsigelse: boolean;
};

/**
 * De stilte spørsmålene i svaret på `varselet`, i rekkefølgen brevet setter dem: rettidigheten
 * for alle hjemlene, justeringen bare etter § 34.3.3, og hovedvarselet etter § 34.1.2 når
 * svaret også gjelder det.
 */
function stiltePaaVarselet(varselet: Svaretsvarsel, p: SakenPaaDagen): Varselspoersmaal[] {
  const ut: Varselspoersmaal[] = ['varslet_i_tide'];
  if (varselet.hjemmel === '34.3.3') ut.push('godtar_justering');
  if (varselet.hjemmel !== '33.4' && varseletGjelderOgsaa3412(p, varselet.id, varselet.hjemmel))
    ut.push('hovedkrav_varslet_i_tide');
  return ut;
}

/**
 * Spørsmålene i svaret på varselet `varselet` som står alene (`Utkastlag`-formen, #2821): det
 * regelen stiller, det den krever besvart, og det kontrollen ved sending avviser, lest av de
 * samme kontrollene som sendingen. `INGEN_INNSIGELSE` (VS-U110) står i `ugyldig` ved
 * `varslet_i_tide` med regelkoden `INGEN_INNSIGELSE` og samme predikat som sendingen
 * (`utenInnsigelseAvvisning`). Et spørsmål som er ubesvart, står i `ubesvart`, ikke i
 * `ugyldig`; et spørsmål som er stilt, men ikke ville vært ubesvart med et tomt svar, står i
 * `valgfri`.
 */
/** Grunnen kontrollen førte for spørsmålet, eller `undefined` når feltet står uten feil. */
function grunnFor(feilene: Record<string, string>, spoersmaal: Varselspoersmaal) {
  return feilene[`varselet.${spoersmaal}`];
}

export function lagForVarselsvaret(
  utkast: Svarutkast,
  varselet: { id: string; hjemmel: SvarbarVarselhjemmel },
  p: SakenPaaDagen
): LagPaaVarselet {
  const hjemmel = varselet.hjemmel;
  const stilt: Varselspoersmaal[] = stiltePaaVarselet(varselet, p);
  const feil: Record<string, string> =
    hjemmel === '33.4'
      ? feilIVurderingenePaaFristvarselet(utkast)
      : feilIVurderingenePaaVarselet(
          utkast,
          { id: varselet.id, hjemmel: hjemmel as Vederlagsvarselhjemmel },
          p
        );

  // VS-U110: `utenInnsigelseAvvisning` i `nyttelast.ts`.
  let n = 0;
  const nyId = () => `utkast-${n++}`;
  const raa =
    hjemmel === '33.4'
      ? standpunkterPaaFristvarselet(utkast.vurderinger, { id: varselet.id, hjemmel: '33.4' }, nyId)
      : standpunkterPaaVarselet(
          utkast.vurderinger,
          { id: varselet.id, hjemmel: hjemmel as Vederlagsvarselhjemmel },
          nyId
        );
  const lagrede = raa.length
    ? standpunkterISvaret(utkast.spor, { standpunkter: raa, utregning: {} })
    : [];
  const utenInnsigelse =
    lagrede.length > 0 && !Object.keys(feil).length
      ? utenInnsigelseAvvisning(
          [{ spor: utkast.spor, gjelder: varselet.id, standpunkter: lagrede }],
          p
        )
      : null;

  const erUbesvart = (spoersmaal: Varselspoersmaal): boolean =>
    grunnFor(feil, spoersmaal)?.startsWith('mangler') ?? false;

  const ubesvart: LagPaaVarselet['ubesvart'] = stilt
    .filter(erUbesvart)
    .map((spoersmaal) => ({ spoersmaal }));

  const ugyldig: LagPaaVarselet['ugyldig'] = Object.entries(feil)
    .filter(([, grunn]) => !grunn.startsWith('mangler'))
    .map(([felt]) => ({ spoersmaal: felt.replace(/^varselet\./, '') as Varselspoersmaal }));
  if (utenInnsigelse && !ugyldig.some((x) => x.spoersmaal === 'varslet_i_tide'))
    ugyldig.push({ spoersmaal: 'varslet_i_tide' });

  // Valgfri: stilt, men ikke ubesvart med et tomt svar (VS-U57). Leses av det samme
  // kontrolloppsettet på et tomt utkast, så visningen ikke avgjør det per hjemmel.
  const tomt: Svarutkast = { ...utkast, vurderinger: {} };
  const tommeFeil =
    hjemmel === '33.4'
      ? feilIVurderingenePaaFristvarselet(tomt)
      : feilIVurderingenePaaVarselet(
          tomt,
          { id: varselet.id, hjemmel: hjemmel as Vederlagsvarselhjemmel },
          p
        );
  const valgfri: LagPaaVarselet['valgfri'] = stilt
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
    standpunkter: [],
    utenInnsigelse: utenInnsigelse !== null,
  };
}

/**
 * Lagene i svaret bare på varslene i vederlagskravet (VS-U96 punkt 38): spørsmålene til
 * hovedvarselet uten `gjelder`, og til varselet i hver kravpost med posten i `gjelder`.
 */
export type LagPaaVarsleneIKravet = Utkastlag<never, Varselspoersmaal> & {
  /** Svaret har ikke standpunktet til noe varsel. */
  utenStandpunkt: boolean;
};

/**
 * Spørsmålene i svaret bare på varslene i vederlagskravet `utkast` gjelder (`Utkastlag`-formen,
 * #2840), lest av de samme kontrollene som sendingen (`feilIVurderingeneBarePaaVarselet`). `valgfri`
 * er spørsmålene til en post svaret ikke har (VS-U96 punkt 38), og for en post svaret har, de som
 * ikke ville vært ubesvart med et tomt svar på posten (VS-U57). `null` når svaret ikke er et svar
 * bare på varslene i kravet.
 */
export function lagForSvaretBarePaaVarslene(
  utkast: Svarutkast,
  p: SakenPaaDagen
): LagPaaVarsleneIKravet | null {
  const maal = utkast.bare_varselet ? svaretsVarsel(p, utkast) : null;
  if (!maal || !('poster' in maal)) return null;
  const krav = p.saken.spor.vederlag.krav.find((k) => k.id === maal.krav)!;
  const betegnelsen = new Map(kravposterI(krav).map((k) => [k.id, k.betegnelse]));
  const stilt: SpoersmaalIUtkastet<Varselspoersmaal>[] = [
    ...maal.varslene.map((x) => ({ spoersmaal: VARSELSFELTET[x.hjemmel] })),
    ...maal.poster.flatMap((post) => [
      { spoersmaal: 'varslet_i_tide' as const, gjelder: post.id },
      ...(post.hjemmel === '34.3.3'
        ? [{ spoersmaal: 'godtar_justering' as const, gjelder: post.id }]
        : []),
    ]),
  ];
  const grunn = (feil: Record<string, string>, x: SpoersmaalIUtkastet<Varselspoersmaal>) =>
    x.gjelder === undefined
      ? (feil[`varselet.${x.spoersmaal}`] ?? feil[x.spoersmaal])
      : feil[`${betegnelsen.get(x.gjelder)}.${x.spoersmaal}`];
  const mangler = (g: string | undefined) => g?.startsWith('mangler') ?? false;
  const feil = feilIVurderingeneBarePaaVarselet(utkast, maal, krav, p);

  const vurderinger = utkast.vurderinger as { kravposter?: unknown };
  const iSvaret = new Set(
    (Array.isArray(vurderinger.kravposter) ? vurderinger.kravposter : []).map(
      (x) => (x as { gjelder?: unknown }).gjelder
    )
  );
  const tomt: Svarutkast = {
    ...utkast,
    vurderinger: {
      kravposter: [...iSvaret].map((gjelder) => ({ gjelder })),
    } as unknown as Svarutkast['vurderinger'],
  };
  const tommeFeil = feilIVurderingeneBarePaaVarselet(tomt, maal, krav, p);
  return {
    stilt,
    ubesvart: stilt.filter((x) => mangler(grunn(feil, x))),
    ugyldig: stilt.filter((x) => {
      const g = grunn(feil, x);
      return g !== undefined && !mangler(g);
    }),
    valgfri: stilt.filter(
      (x) =>
        (x.gjelder !== undefined && !iSvaret.has(x.gjelder)) ||
        // VS-U138: er det ene varselet det eneste svaret kan gjelde, er spørsmålet om det påkrevd.
        (stilt.length > 1 && !mangler(grunn(tommeFeil, x)))
    ),
    standpunkter: [],
    utenStandpunkt: mangler(feil.kravposter),
  };
}
