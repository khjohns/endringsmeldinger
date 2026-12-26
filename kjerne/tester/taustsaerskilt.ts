/** Saken og svaret på vederlaget der byggherren har en innsigelse mot varselet etter § 34.1.3 (#2825). */

import { regnUtSvar } from '../frosset/utregning.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { innsigelseneFoer } from '../utledning/innsigelser.ts';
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
    varsler: [{ hjemmel: '34.1.3' }, ...(ogHovedvarselet ? [{ hjemmel: '34.1.2' }] : [])],
  });
  const [varselet, hovedvarselet] = (rad.data.utsagn as Data[]).map((x) => x.id as string);
  s.send(
    'TE',
    vederlagskrav([kravposten], {
      saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep: 40000 } },
    })
  );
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
  const v = {
    produktivitet_aksepterer: true,
    produktivitet_vurdering: 'delvis',
    produktivitet_godkjent_beloep: 20000,
    ...saerskilt,
    kravposter: kravposterI(krav).map((p) => ({ gjelder: p.id, ...kravposten })),
  };
  let r: Data = {};
  try {
    r = regnUtSvar(
      'vederlag',
      v,
      {
        krav,
        paaberopelse: u.spor.forhold.gjeldendeKrav,
        staar: innsigelseneFoer(u, 'vederlag'),
      },
      KJERNE.regler
    ) as Data;
  } catch {
    // Avvisningen prøves i kommandoen.
  }
  return {
    type: 'brev',
    svar: [svar('vederlag', krav.id, v, r)],
  };
}
