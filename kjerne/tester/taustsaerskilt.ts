/** Saken og svaret på vederlaget der byggherren har en innsigelse mot varselet etter § 34.1.3 (#2825). */

import { UgyldigVurdering } from '../regler/feil.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { KJERNE } from '../versjon.ts';
import {
  type Data,
  fastSum,
  KLAR_OVER,
  PAABEROPELSE,
  sak,
  svar,
  vederlagskrav,
} from './brevsak.ts';

type Sak = ReturnType<typeof sak>;

/**
 * Varselet etter § 34.1.3 og vederlagskravet med en kravpost og den særskilte posten, og med
 * `innsigelse` byggherrens svar på varselet om at det kom for sent.
 */
export function vederlagssak(
  innsigelse: boolean,
  ogHovedvarselet = false,
  kravposten: Data = fastSum('Ny fundamentering', 125000)
) {
  const s = sak();
  // Varselet etter § 34.1.2 gjelder bare svikt og andre forhold.
  s.send(
    'TE',
    ogHovedvarselet
      ? {
          ...PAABEROPELSE,
          innhold: { hovedkategori: 'svikt', underkategori: 'grunnforhold', ...KLAR_OVER },
        }
      : PAABEROPELSE
  );
  const rad = s.send('TE', {
    type: 'send_varsel',
    varsler: [
      { hjemmel: '34.1.3', gjelder: 'Nedsatt produktivitet', utgifter: 'produktivitet' },
      ...(ogHovedvarselet ? [{ hjemmel: '34.1.2' }] : []),
    ],
  });
  const [varselet, hovedvarselet] = (rad.data.utsagn as Data[]).map((x) => x.id as string);
  if (innsigelse)
    s.send('BH', {
      type: 'brev',
      svar: [
        svar('vederlag', varselet!, { varslet_i_tide: false }, {}, null),
        ...(hovedvarselet
          ? [svar('vederlag', hovedvarselet, { varslet_i_tide: false }, {}, null)]
          : []),
      ],
    });
  s.send(
    'TE',
    vederlagskrav(
      [
        kravposten,
        {
          beskrivelse: 'Nedsatt produktivitet',
          saerskilt: 'produktivitet',
          oppgjoersform: 'tilbud',
          beloep: 40000,
          varsler: [{ hjemmel: '34.1.3', varsel: varselet }],
        },
      ],
      hovedvarselet ? { viser_til: [{ varsel: hovedvarselet }] } : {}
    )
  );
  return s;
}

/** Svaret på vederlagskravet. */
export function vederlagssvaret(
  s: Sak,
  saerskilt: Data,
  kravposten: Data = { aksepterer: true, vurdering: 'godkjent' }
) {
  const u = s.u();
  const krav = u.spor.vederlag.gjeldendeKrav!;
  const { hovedkrav_varslet_i_tide: hovedvarselITide, ...postvurdering } = saerskilt;
  const v = {
    ...(hovedvarselITide === undefined ? {} : { hovedkrav_varslet_i_tide: hovedvarselITide }),
    kravposter: kravposterI(krav).map((p) => ({
      gjelder: p.id,
      ...(p.saerskilt === 'produktivitet'
        ? {
            aksepterer: true,
            vurdering: 'delvis',
            godkjent_beloep: 20000,
            ...postvurdering,
          }
        : kravposten),
    })),
  };
  let r: Data = {};
  try {
    r = regnUtSvar(
      'vederlag',
      v,
      {
        krav,
        paaberopelse: u.spor.forhold.gjeldendeKrav,
      },
      KJERNE.regler
    ) as Data;
  } catch (feil) {
    if (!(feil instanceof UgyldigVurdering)) throw feil;
  }
  return {
    type: 'brev',
    svar: [svar('vederlag', krav.id, v, r)],
  };
}
