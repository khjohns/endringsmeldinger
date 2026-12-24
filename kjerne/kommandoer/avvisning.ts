/**
 * `avvisning(kommando, part, p, regler, svarstandpunkter, brevetsDato, utdypningKreves)`:
 * kommandovalideringen, delt i forutsetningene og nyttelastkontrollen (2.6 i
 * modellforslaget), med kontrollen av datoen TE oppgir mot brevets dato til sist
 * (VS-U26). `regler` er regelsettet svarene regnes ut med. `svarstandpunkter` gir
 * standpunktene i et svar fra utregningen, slik skrivingen lagrer dem, og registrerer
 * dem og utregningen for skrivingen (#814). `brevetsDato` er en kalenderdag fra
 * `registrertDato`. `utdypningKreves` er usann i forhåndsvisningen. Serveren legger
 * til prosjekt, team og kontraktsside før kjernen spørres; kjernen får parten.
 */

import { forutsetninger, type Handlingsnoekkel } from './forutsetninger.ts';
import { VARSELSPOR, type Spor } from '../typer.ts';
import { svaretsVarsel } from './standpunkter.ts';
import { erRegistrering, type Kommando } from './kommando.ts';
import { kalenderdag } from '../format/leser.ts';
import { nyttelastkontroll, oppgittDatoEtterBrevet, type Svarstandpunkter } from './nyttelast.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import type { Utledning } from '../utledning/typer.ts';
import { sakenPaaDagen, type SakenPaaDagen } from '../utledning/rettingen.ts';
import { sakenDaSvaretBleSendt } from '../utledning/slikdensto.ts';
import type { Avvisning, Part } from '../typer.ts';

/** Handlingene kommandoen utfører. Et brev med flere svar er én handling per svar. */
export function handlingsnoekler(k: Kommando, p: SakenPaaDagen): Handlingsnoekkel[] {
  // VS-U79, VS-U96 punkt 32 og 38: et svar på et varsel som står alene, eller bare på varselet i
  // kravet, gjelder varselet.
  const paaVarselet = (s: { spor: Spor; gjelder: string; bare_varselet?: true }) =>
    s.bare_varselet === true || svaretsVarsel(p, s) !== null;
  switch (k.type) {
    case 'krav':
      return [{ type: 'krav', spor: k.spor }];
    case 'brev':
      return k.svar.map((s) =>
        paaVarselet(s) ? { type: 'svare', gjelder: s.gjelder } : { type: 'svare', spor: s.spor }
      );
    case 'revisjon':
      return [
        paaVarselet(k.svar)
          ? { type: 'revidere', gjelder: k.svar.gjelder }
          : { type: 'revidere', spor: k.svar.spor },
      ];
    case 'aksept':
      return [{ type: 'godta', spor: k.spor }];
    case 'trekk':
      return [{ type: 'trekke', spor: k.spor }];
    case 'varsel':
    case 'send_varsel': {
      // Beslutningsdelen i VS-U87, D-2 i BF-37: hvert varsel i brevet er en handling for seg.
      const type = k.type === 'varsel' ? 'varsle' : 'sende_varsel';
      return k.varsler.map(({ hjemmel }): Handlingsnoekkel => {
        if (hjemmel === '34.1.3' || hjemmel === '34.3.3' || hjemmel === '34.4')
          return { type, spor: 'vederlag', hjemmel };
        // VS-U34: varselet etter § 32.2 registreres, og sendes ikke fra appen (GR-U31).
        if (hjemmel === '32.2') return { type: 'varsle', spor: 'forhold', hjemmel };
        return { type, spor: VARSELSPOR[hjemmel] };
      });
    }
    case 'registrert_brev':
    case 'ikke_i_saken':
      return [{ type: 'registrere_brev' }];
    case 'foresporsel':
      return [{ type: 'sende_foresporsel', spor: k.spor }];
    case 'foresporselssvar':
      return [{ type: 'svare_paa_foresporsel', gjelder: k.gjelder }];
    case 'ingen_krav':
      return [{ type: 'ingen_krav', spor: k.spor }];
    case 'innlegg':
      return [{ type: 'sende_innlegg' }];
    case 'korrigering':
      return [{ type: 'korrigere', gjelder: k.gjelder }];
    case 'kunnskapsdato':
      return [{ type: 'oppgi_kunnskapsdato', gjelder: k.gjelder }];
    case 'retting':
      return [{ type: 'rette_datoen', gjelder: k.gjelder }];
  }
}

/**
 * Saken slik den var dagen kommandoen oppgir at brevet ble sendt (OV-U98), og saken nå for et brev
 * fra løsningen. Et svar prøves mot det som sto da (`sakenDaSvaretBleSendt`). Avvisningen og
 * skrivingen lager den her, én gang per kommando.
 */
export function sakenForKommandoen(u: Utledning, k: Kommando): SakenPaaDagen {
  const p = sakenPaaDagen(u, erRegistrering(k) ? kalenderdag(k.sendt) : null);
  if (k.type !== 'brev' && k.type !== 'revisjon') return p;
  return [k.svar]
    .flat()
    .filter((s) => !s.bare_varselet)
    .reduce((saken, s) => sakenDaSvaretBleSendt(saken, s.spor, s.gjelder), p);
}

export function avvisning(
  k: Kommando,
  part: Part,
  p: SakenPaaDagen,
  regler: Regelsett,
  svarstandpunkter: Svarstandpunkter,
  brevetsDato: string,
  utdypningKreves = true
): Avvisning | null {
  for (const h of handlingsnoekler(k, p)) {
    const brudd = forutsetninger(h, part, p);
    if (brudd) return brudd;
  }
  return (
    nyttelastkontroll(k, part, p, regler, svarstandpunkter, brevetsDato, utdypningKreves) ??
    oppgittDatoEtterBrevet(k, brevetsDato)
  );
}
