/**
 * Saken med det som sto på dagen (OV-U144 punkt 4). Utledningen skiller det som står nå, fra det som er falt
 * bort, og et brev kan leses på en dag før det falt bort.
 */

import { foerDagen } from '../format/leser.ts';
import { type Krav, type Spor, SPOR, type Svar } from '../typer.ts';
import { alleKravene, beggeDelene, kunneBesvares, stoPaaDagen, varsleneI } from './bortfallet.ts';
import { datoenDetBleSendt, iRekkefoelgenSendt } from './dagene.ts';
import { kjedenPaaDagen, kravversjonenPaaDagen } from './gjeldende.ts';
import type { SakenPaaDagen } from './rettingen.ts';
import type { Bortfall, LestVarsel, Sporutledning } from './typer.ts';
import { delSporene } from './utfylling.ts';

/**
 * Saken der `spor` har kravene, svarene, varslene og forespørslene som var sendt og sto på dagen, og
 * `bortfalt` og `bortfall` har det som da var falt bort. Enighetene er ikke lest på nytt. Er ikke noe falt
 * bort etter dagen, er det `p` selv, også uten dag.
 */
export function slikDenSto(p: SakenPaaDagen): SakenPaaDagen {
  return medDetSomSto(
    p,
    (a) => stoPaaDagen(a, p.dag),
    (s) => varSendt(p, s)
  );
}

/** Kravversjonen et svar lagt til gjelder: `gjelder`, ellers den som var gjeldende på dagen. */
export interface Svaretgjelder {
  spor: Spor;
  gjelder?: string;
  /** Svaret gjelder bare varselet, og prøves mot det som står i sporet. */
  bare_varselet?: boolean;
}

/**
 * OV-U123 punkt 16, OV-U143: saken svarene i et brev lagt til prøves mot. Er en kravversjon de
 * svarer på, falt bort senere, er det saken slik den sto før det, ellers `p` selv. Byggherrens
 * senere svar er med, for et svar sendt før dem står utenfor rekken (OV-U103). Kravversjonene etter
 * den er ikke med, heller ikke når de er sendt samme dag. Et spor der brevet svarer på noe som står,
 * leses som i `p`. Svarene leses samlet, så rekkefølgen i brevet ikke har noe å si.
 */
export function sakenDaSvareneBleSendt(
  p: SakenPaaDagen,
  svarene: readonly Svaretgjelder[]
): SakenPaaDagen {
  const bortfalte = svarene.flatMap(({ spor, gjelder, bare_varselet: bareVarselet }) => {
    const krav =
      gjelder === undefined
        ? kravversjonenPaaDagen(p, spor)
        : alleKravene(p.saken, spor).find((k) => k.id === gjelder);
    const falt = krav && p.saken.bortfall[krav.id];
    return falt && !bareVarselet && kunneBesvares(falt, p.dag) ? [krav] : [];
  });
  if (!bortfalte.length) return p;
  const staar = svarene.map((s) => s.spor).filter((n) => !bortfalte.some((k) => k.spor === n));
  return medDetSomSto(
    p,
    (a) => kunneBesvares(a, p.dag),
    () => true,
    bortfalte.flatMap((k) => etterI(p, k)),
    staar
  );
}

/** `sakenDaSvareneBleSendt` for ett svar. */
export const sakenDaSvaretBleSendt = (
  p: SakenPaaDagen,
  spor: Spor,
  gjelder?: string
): SakenPaaDagen => sakenDaSvareneBleSendt(p, [{ spor, gjelder }]);

/** Kravversjonene etter `krav` i sporet på dagen. */
function etterI({ saken, dag }: SakenPaaDagen, krav: Krav): Krav[] {
  const kjede = dag === null ? [] : kjedenPaaDagen(saken, krav.spor, dag);
  return kjede.slice(kjede.findIndex((k) => k.id === krav.id) + 1);
}

const varSendt = ({ saken, dag }: SakenPaaDagen, x: Krav | Svar | LestVarsel): boolean =>
  !foerDagen(dag, datoenDetBleSendt(saken, x));

/**
 * Saken der det som falt bort og `sto`, står, med svarene `medSvaret` gir. Sporene i `somNaa` er
 * uendret.
 */
function medDetSomSto(
  p: SakenPaaDagen,
  sto: (falt: Bortfall) => boolean,
  medSvaret: (s: Svar) => boolean,
  uten: readonly Krav[] = [],
  somNaa: readonly Spor[] = []
): SakenPaaDagen {
  const { saken: u, dag } = p;
  const alt = Object.entries(u.bortfall);
  const uendret = new Set(somNaa.flatMap((n) => elementeneI(u.bortfalt[n])));
  const falt = new Map(alt.filter(([id, a]) => !sto(a) || uendret.has(id)));
  if (falt.size === alt.length) return p;

  const sendt = (x: Krav | LestVarsel) => varSendt(p, x);
  const alle = { ...u.spor };
  for (const n of SPOR) {
    const delene = beggeDelene(u, n);
    alle[n] = {
      ...u.spor[n],
      krav: iRekkefoelgenSendt(
        u.journal,
        delene.flatMap((s) => s.krav).filter((k) => sendt(k) && !uten.includes(k)),
        (k) => datoenDetBleSendt(u, k)
      ),
      kravUtenforRekken: delene.flatMap((s) => s.kravUtenforRekken).filter(sendt),
      svar: delene.flatMap((s) => s.svar).filter(medSvaret),
      svarUtenforRekken: delene.flatMap((s) => s.svarUtenforRekken).filter(medSvaret),
      svarPaaVarsler: delene.flatMap((s) => s.svarPaaVarsler).filter(medSvaret),
    };
  }
  const varslene = SPOR.flatMap((n: Spor) => beggeDelene(u, n).flatMap(varsleneI)).filter(sendt);
  const foresporslene = beggeDelene(u, 'frist')
    .flatMap((s) => s.foresporsler)
    .filter((f) => !foerDagen(dag, f.sendt));
  const { staar, bortfalt } = delSporene(alle, falt, varslene, foresporslene);
  for (const n of somNaa) {
    staar[n] = u.spor[n];
    bortfalt[n] = u.bortfalt[n];
  }
  return { ...p, saken: { ...u, spor: staar, bortfalt, bortfall: Object.fromEntries(falt) } };
}

const elementeneI = (s: Sporutledning): string[] => [
  ...[...s.krav, ...s.kravUtenforRekken].map((k) => k.id),
  ...[...s.svar, ...s.svarUtenforRekken, ...s.svarPaaVarsler].map((x) => x.id),
  ...varsleneI(s).map((v) => v.id),
  ...s.foresporsler.map((f) => f.foresporsel),
];
