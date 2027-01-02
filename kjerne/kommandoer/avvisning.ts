/**
 * `avvisning(kommando, part, u, regler, svarstandpunkter, brevetsDato, utdypningKreves)`:
 * kommandovalideringen, delt i forutsetningene og nyttelastkontrollen (2.6 i
 * modellforslaget), med kontrollen av datoen TE oppgir mot brevets dato til sist
 * (VS-U26). `regler` er regelsettet svarene regnes ut med. `svarstandpunkter` gir
 * standpunktene i et svar fra utregningen, slik skrivingen lagrer dem, og registrerer
 * dem og utregningen for skrivingen (#814). `brevetsDato` er en kalenderdag fra
 * `registrertDato`. `utdypningKreves` er usann i forhåndsvisningen. Serveren legger
 * til prosjekt, team og kontraktsside før kjernen spørres; kjernen får parten.
 */

import { forutsetninger, type Handlingsnoekkel } from './forutsetninger.ts';
import { VARSELSPOR, erFristvarselhjemmel } from '../typer.ts';
import { svaretsVarsel } from './standpunkter.ts';
import { staarIEtDokument } from '../spor/vederlag/kommando.ts';
import type { Kommando, Svarutkast } from './kommando.ts';
import { nyttelastkontroll, oppgittDatoEtterBrevet, type Svarstandpunkter } from './nyttelast.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import type { Utledning } from '../utledning/typer.ts';
import type { Avvisning, Part } from '../typer.ts';

/** Handlingene kommandoen utfører. Et brev med flere svar er én handling per svar. */
export function handlingsnoekler(k: Kommando, u: Utledning): Handlingsnoekkel[] {
  const svaret = (type: 'svare' | 'revidere', s: Svarutkast): Handlingsnoekkel => {
    const v = svaretsVarsel(u, s);
    if (v && erFristvarselhjemmel(v.hjemmel))
      return { type, gjelder: s.gjelder, hjemmel: v.hjemmel };
    // Prøv sperren for et eget svar etter punkt 33.4 også når kravet selv er varselet.
    if (s.spor === 'frist' && 'varslet_i_tide' in s.vurderinger)
      return { type, gjelder: s.gjelder, hjemmel: '33.4' };
    return v || staarIEtDokument(u, s.gjelder)
      ? { type, gjelder: s.gjelder }
      : { type, spor: s.spor };
  };
  switch (k.type) {
    case 'krav':
      return [{ type: 'krav', spor: k.spor }];
    case 'brev':
      return k.svar.map((s) => svaret('svare', s));
    case 'revisjon':
      return [svaret('revidere', k.svar)];
    case 'aksept':
      return [{ type: 'godta', spor: k.spor }];
    case 'trekk':
      return [{ type: 'trekke', spor: k.spor }];
    case 'trekk_av_bestridelse':
      return [{ type: 'trekke_bestridelsen' }];
    case 'send_varsel':
      // Beslutningsdelen i VS-U87, D-2 i BF-37: hvert varsel i brevet er en handling for seg.
      return k.varsler.map(
        ({ hjemmel }): Handlingsnoekkel =>
          hjemmel === '34.1.3' || hjemmel === '34.3.3' || hjemmel === '34.4'
            ? { type: 'sende_varsel', spor: 'vederlag', hjemmel }
            : { type: 'sende_varsel', spor: VARSELSPOR[hjemmel] }
      );
    case 'registrert_brev':
    case 'ikke_i_saken':
      return [{ type: 'registrere_brev' }];
    case 'foresporsel':
      return [{ type: 'sende_foresporsel', spor: k.spor }];
    case 'foresporselssvar':
      return k.svarer_paa.map(({ element }) => ({
        type: 'svare_paa_foresporsel',
        gjelder: element,
      }));
    case 'ingen_krav':
      return [{ type: 'ingen_krav', spor: k.spor }];
    case 'innlegg':
      return [{ type: 'sende_innlegg' }];
    case 'korrigering':
      return [{ type: 'korrigere', gjelder: k.gjelder }];
    case 'bytte_av_varsel':
      return [{ type: 'bytte_varsel', gjelder: k.fra }];
    case 'retting_av_varseldato':
      return [{ type: 'rette_varseldato', gjelder: k.varsel }];
    case 'viser_til_varsel':
      return [
        k.spor === 'frist'
          ? { type: 'vise_til_varsel', spor: 'frist' }
          : { type: 'vise_til_varsel' },
      ];
    case 'kunnskapsdato':
      return [{ type: 'oppgi_kunnskapsdato', gjelder: k.gjelder }];
  }
}

export function avvisning(
  k: Kommando,
  part: Part,
  u: Utledning,
  regler: Regelsett,
  svarstandpunkter: Svarstandpunkter,
  brevetsDato: string,
  utdypningKreves = true
): Avvisning | null {
  for (const h of handlingsnoekler(k, u)) {
    const brudd = forutsetninger(h, part, u);
    if (brudd) return brudd;
  }
  return (
    nyttelastkontroll(k, part, u, regler, svarstandpunkter, utdypningKreves) ??
    oppgittDatoEtterBrevet(k, brevetsDato)
  );
}
