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
      data: { sakstittel: string; sakstype: Sakstype; opprettet_fra_sak?: string };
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

/** Saken den nye kommer fra, med sakstypen serveren har lest. */
export interface OpprettetFra {
  sakId: string;
  /** `null` når kjernen ikke forstår opprettelsen av saken (MM-U2). */
  sakstype: Sakstype | null;
}

/**
 * Raden kommandoen gir, eller avvisningen. Parten er serverens (CLAUDE.md). `fra` står utenfor
 * kommandoen, så serveren må ha lest saken og skrive henvisningsraden i den (GR-U40 punkt 9).
 */
export function opprettelse(
  kommando: unknown,
  part: Part,
  fra: OpprettetFra | null = null
): Opprettelsesutfall {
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
  // En EO-sak har ingen påberopelse å ta opp igjen. Bestridelsen har sin egen henvisning (EO-U54).
  if (fra && fra.sakstype !== KRAV_OM_ENDRINGSORDRE)
    return {
      godtatt: false,
      feil: 'REGELBRUDD',
      avvisning: avvis('FEIL_SAKSTYPE', 'Den nye saken kan bare komme fra en KOE-sak.'),
    };
  const data = {
    sakstittel: k.sakstittel.trim(),
    sakstype: KRAV_OM_ENDRINGSORDRE,
    ...(fra ? { opprettet_fra_sak: fra.sakId } : {}),
  };
  // Kjernen må forstå det den selv skriver (MM-U2).
  const ikkeForstaatt = feilI(data, SAK_OPPRETTET);
  if (ikkeForstaatt.length)
    throw new Error(`Kjernen forstår ikke saken den selv oppretter: ${ikkeForstaatt.join('; ')}`);
  return { godtatt: true, format: FORMAT, data };
}
