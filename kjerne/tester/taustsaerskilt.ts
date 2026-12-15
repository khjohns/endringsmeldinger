/**
 * Saken for et svar lagt til på vederlaget som ikke sier noe om det særskilte varselet etter
 * § 34.1.3 (VS-U120), felles for testene i kjernen og visningen (#2825).
 */

import { randomUUID } from 'node:crypto';
import { regnUtSvar } from '../frosset/utregning.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { innsigelseneFoer } from '../utledning/innsigelser.ts';
import { sakenPaaDagen } from '../utledning/rettingen.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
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

const lagtTil = (sendt: string) => ({ ...SOM_BREV, sendt, dokumentasjon: [randomUUID()] });

/**
 * Varselet etter § 34.1.3 og vederlagskravet med en kravpost og den særskilte posten, lagt til,
 * og med `innsigelse` byggherrens svar på varselet om at det kom for sent.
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
    type: 'varsel',
    varsler: [{ hjemmel: '34.1.3' }, ...(ogHovedvarselet ? [{ hjemmel: '34.1.2' }] : [])],
    ...lagtTil('2026-09-28'),
  });
  const [varselet, hovedvarselet] = (rad.data.utsagn as Data[]).map((x) => x.id as string);
  // Et krav lagt til har ikke begrunnelsen.
  const kravet: Data = vederlagskrav([kravposten], {
    saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep: 40000 } },
  });
  delete kravet.utdypning;
  s.send('TE', { ...kravet, ...lagtTil('2026-09-30') });
  if (innsigelse)
    s.send('BH', {
      type: 'brev',
      ...lagtTil('2026-10-02'),
      svar: [
        svar('vederlag', varselet!, { varslet_i_tide: false }, {}, null),
        ...(hovedvarselet
          ? [svar('vederlag', hovedvarselet, { varslet_i_tide: false }, {}, null)]
          : []),
      ],
    });
  return s;
}

/** Svaret på vederlagskravet, lagt til med `sendt`, eller fra løsningen med `null`. */
export function vederlagssvaret(
  s: Sak,
  saerskilt: Data,
  sendt: string | null,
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
        staar: innsigelseneFoer(sakenPaaDagen(u, sendt), 'vederlag'),
        lagtTil: sendt !== null,
      },
      KJERNE.regler
    ) as Data;
  } catch {
    // Avvisningen prøves i kommandoen.
  }
  return {
    type: 'brev',
    ...(sendt === null ? {} : lagtTil(sendt)),
    svar: [svar('vederlag', krav.id, v, r, sendt === null ? undefined : null)],
  };
}
