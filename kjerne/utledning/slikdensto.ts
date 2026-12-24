/**
 * Saken med det som sto på dagen (OV-U144 punkt 4). Utledningen skiller det som står nå, fra det som er falt
 * bort, og et brev kan leses på en dag før det falt bort.
 */

import { foerDagen } from '../format/leser.ts';
import { type Krav, type Spor, SPOR, type Svar } from '../typer.ts';
import { beggeDelene, varsleneI } from './bortfallet.ts';
import { datoenDetBleSendt } from './dagene.ts';
import type { SakenPaaDagen } from './rettingen.ts';
import type { LestVarsel } from './typer.ts';
import { delSporene } from './utfylling.ts';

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
  const alle = { ...u.spor };
  for (const n of SPOR) {
    const delene = beggeDelene(u, n);
    alle[n] = {
      ...u.spor[n],
      krav: delene.flatMap((s) => s.krav).filter(varSendt),
      kravUtenforRekken: delene.flatMap((s) => s.kravUtenforRekken).filter(varSendt),
      svar: delene.flatMap((s) => s.svar).filter(varSendt),
      svarUtenforRekken: delene.flatMap((s) => s.svarUtenforRekken).filter(varSendt),
      svarPaaVarsler: delene.flatMap((s) => s.svarPaaVarsler).filter(varSendt),
    };
  }
  const varslene = SPOR.flatMap((n: Spor) => beggeDelene(u, n).flatMap(varsleneI)).filter(varSendt);
  const foresporslene = beggeDelene(u, 'frist')
    .flatMap((s) => s.foresporsler)
    .filter((f) => !foerDagen(dag, f.sendt));
  const { staar, bortfalt } = delSporene(alle, falt, varslene, foresporslene);
  return { ...p, saken: { ...u, spor: staar, bortfalt, bortfall: Object.fromEntries(falt) } };
}
