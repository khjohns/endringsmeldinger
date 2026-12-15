/**
 * Opprettelsen av en KOE-sak (kjernedelen av #370). Saken opprettes i et eget
 * steg før påberopelsen, fordi den låste teksten i kravet har saksnummeret,
 * som lages når saken opprettes (LV-U2, DL-U6). Kommandoen står utenfor
 * `Kommando`: den har ingen journal å vurderes mot. Serveren skriver `data` som
 * `sak_opprettet` i versjon 1.
 */

import { FORMAT, SAK_OPPRETTET } from '../format/format.ts';
import {
  erObjekt,
  feilI,
  kommandoenHarTegnSomIkkeKanVises,
  objekt,
  TEKST,
  tekstSomIkkeKanLagres,
} from '../format/skjema.ts';
import {
  avvis,
  KRAV_OM_ENDRINGSORDRE,
  type Avvisning,
  type Part,
  type Sakstype,
} from '../typer.ts';

export interface Opprettelse {
  type: 'opprett_sak';
  sakstittel: string;
}

export type Opprettelsesutfall =
  | {
      godtatt: true;
      format: number;
      data: { sakstittel: string; sakstype: Sakstype };
    }
  | { godtatt: false; feil: 'UGYLDIG_FORM' | 'REGELBRUDD'; avvisning: Avvisning };

const SKJEMA = objekt({ type: { const: 'opprett_sak' }, sakstittel: TEKST }, [
  'type',
  'sakstittel',
]);

const ugyldig = (avvisning: Avvisning): Opprettelsesutfall => ({
  godtatt: false,
  feil: 'UGYLDIG_FORM',
  avvisning,
});

/** Raden kommandoen gir, eller avvisningen. Parten er serverens (CLAUDE.md). */
export function opprettelse(kommando: unknown, part: Part): Opprettelsesutfall {
  const ulagringsbar = tekstSomIkkeKanLagres(kommando);
  if (ulagringsbar) return ugyldig(ulagringsbar);
  const feil = erObjekt(kommando) ? feilI(kommando, SKJEMA) : ['Kommandoen må være et objekt.'];
  const k = kommando as Opprettelse;
  if (!feil.length && !k.sakstittel.trim()) feil.push('$.sakstittel: saken må ha en tittel');
  if (feil.length) return ugyldig({ regel: 'UGYLDIG_FORM', melding: feil.join('; ') });
  // #801: sakstittelen står i den låste teksten i brevene, og PDF-en må kunne vise den.
  const tegn = kommandoenHarTegnSomIkkeKanVises(kommando);
  if (tegn) return ugyldig(tegn);
  // Byggherrens endring er EO-saken, som ikke er med i første versjon (OV-U127 punkt 2).
  if (part !== 'TE')
    return {
      godtatt: false,
      feil: 'REGELBRUDD',
      avvisning: avvis('FEIL_PART', 'Bare totalentreprenøren kan opprette en KOE-sak.'),
    };
  const data = { sakstittel: k.sakstittel.trim(), sakstype: KRAV_OM_ENDRINGSORDRE };
  // Kjernen må forstå det den selv skriver (MM-U2).
  const ikkeForstaatt = feilI(data, SAK_OPPRETTET);
  if (ikkeForstaatt.length)
    throw new Error(`Kjernen forstår ikke saken den selv oppretter: ${ikkeForstaatt.join('; ')}`);
  return { godtatt: true, format: FORMAT, data };
}
