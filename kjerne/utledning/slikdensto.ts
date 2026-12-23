/**
 * Saken med det som sto på dagen (OV-U144 punkt 4). Utledningen skiller det som står nå, fra det som er falt
 * bort, og et brev kan leses på en dag før det falt bort.
 */

import { foerDagen } from '../format/leser.ts';
import { type Krav, type Spor, SPOR, type Svar } from '../typer.ts';
import { beggeDelene, del, varsleneI } from './bortfallet.ts';
import { datoenDetBleSendt } from './dagene.ts';
import type { SakenPaaDagen } from './rettingen.ts';
import type { LestVarsel, Sporutledning } from './typer.ts';
import { fyllSporene } from './utfylling.ts';

/**
 * Saken der `spor` har kravene, svarene, varslene og forespørslene som var sendt og sto på dagen, og
 * `bortfalt` og `bortfall` har det som da var falt bort. Enighetene er ikke lest på nytt. Er ikke noe falt
 * bort etter dagen, er det `p` selv, også uten dag.
 */
export function slikDenSto(p: SakenPaaDagen): SakenPaaDagen {
  const { saken: u, dag } = p;
  const alt = Object.entries(u.bortfall);
  const falt = new Map(alt.filter(([, a]) => dag === null || !foerDagen(dag, a.fra)));
  if (falt.size === alt.length) return p;

  const varSendt = (x: Krav | Svar | LestVarsel) => !foerDagen(dag, datoenDetBleSendt(u, x));
  const spor = { ...u.spor };
  const bortfalt = { ...u.bortfalt };
  for (const n of SPOR) {
    const delene = beggeDelene(u, n);
    const alle: Sporutledning = {
      ...u.spor[n],
      krav: delene.flatMap((s) => s.krav).filter(varSendt),
      kravUtenforRekken: delene.flatMap((s) => s.kravUtenforRekken).filter(varSendt),
      svar: delene.flatMap((s) => s.svar).filter(varSendt),
      svarUtenforRekken: delene.flatMap((s) => s.svarUtenforRekken).filter(varSendt),
      svarPaaVarsler: delene.flatMap((s) => s.svarPaaVarsler).filter(varSendt),
    };
    ({ staar: spor[n], bortfalt: bortfalt[n] } = del(alle, falt));
  }
  const varslene = SPOR.flatMap((n: Spor) => beggeDelene(u, n).flatMap(varsleneI)).filter(varSendt);
  const foresporslene = beggeDelene(u, 'frist')
    .flatMap((s) => s.foresporsler)
    .filter((f) => !foerDagen(dag, f.sendt));
  for (const [sporene, med] of [
    [spor, false],
    [bortfalt, true],
  ] as const)
    fyllSporene(
      sporene,
      varslene.filter((v) => falt.has(v.id) === med),
      foresporslene.filter((f) => falt.has(f.foresporsel) === med)
    );
  return { ...p, saken: { ...u, spor, bortfalt, bortfall: Object.fromEntries(falt) } };
}
