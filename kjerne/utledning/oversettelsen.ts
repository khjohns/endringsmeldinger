/**
 * Oversettelsen av svaret på forholdet i det nye formatet til den tolkede formen kjernen leser
 * (#3524). Midlertidig (#3541).
 */

import { beslutningsgrunnlag } from '../frosset/frysing.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import type { Dokument, Krav, Standpunkt, Svar } from '../typer.ts';
import { dokumenterI } from '../format/leser.ts';
import { varseletIPaaberopelsen } from '../spor/forhold/utledning.ts';
import { sakenNaa } from './rettingen.ts';
import type { Utledning } from './typer.ts';
import { varseletFoerBrevet } from './varslene.ts';

/** Dokumentet med svaret på forholdet i den tolkede formen. `foer` er saken før brevet. */
export function oversettForholdet(d: Dokument, foer: Utledning, regler: Regelsett): Dokument {
  if (!d.svar.some((s) => s.uoversatt)) return d;
  return { ...d, svar: d.svar.map((s) => (s.uoversatt ? oversatt(s, foer, regler) : s)) };
}

function oversatt(svar: Svar, foer: Utledning, regler: Regelsett): Svar {
  const s = { ...svar };
  delete s.uoversatt;
  const paaberopelsen = kravetMedId(foer, s.gjelder);
  // Et svar uten påberopelsen det viser til, får sin egen grunn i `kontrollerSvarene`.
  const varselet =
    (paaberopelsen && varseletIPaaberopelsen(paaberopelsen, foer)) ??
    varseletFoerBrevet(sakenNaa(foer), '32.2') ??
    s.gjelder;
  const standpunkter = s.standpunkter.map(
    (p): Standpunkt => (p.art === 'rettidighet' ? { ...p, gjelder: varselet } : p)
  );
  // MM-U9: plikten og regelversjonen er de som gjaldt da brevet ble sendt.
  const { varslingsplikt, regelversjon } = s.beslutningsgrunnlag;
  const brevetsRegler: Regelsett = {
    ...regler,
    versjon: regelversjon,
    gjelderVarslingsplikten: () => varslingsplikt === true,
  };
  const innholdet = { spor: s.spor, standpunkter, utregning: {} };
  return {
    ...s,
    standpunkter,
    beslutningsgrunnlag: beslutningsgrunnlag(
      innholdet,
      paaberopelsen,
      brevetsRegler,
      0,
      paaberopelsen
    ),
  };
}

function kravetMedId(u: Utledning, id: string): Krav | null {
  for (const d of dokumenterI(u.journal)) for (const k of d.krav) if (k.id === id) return k;
  return null;
}
