/** Brevene bryteren over arket går mellom (U-6 i BF-56). */
import { brevene, type Brevet } from '#lib/components/varden/lesing.ts';
import type { Spor } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';

type Svaret = { spor: Spor; gjelder: string; bare_varselet?: unknown };

export interface Besvart {
  brev: Brevet;
  /** Det svaret gjelder i brevet. Et krav går foran, siden brevet da også har påberopelsen eller varselet. */
  hva: 'kravet' | 'paaberopelsen' | 'varselet';
}

export interface Brevvalget {
  /** Brevene svaret gjelder, det eldste først. */
  svarerPaa: Besvart[];
  /** De nyeste først, i begge listene. */
  sammeKrav: Brevet[];
  andre: Brevet[];
}

const svarene = (kommando: Record<string, unknown>): Svaret[] =>
  ([kommando.svar].flat() as (Svaret | undefined)[]).filter((s) => s !== undefined);

export function brevvalget(u: Utledning, kommando: Record<string, unknown>): Brevvalget {
  const alle = brevene(u);
  // Den samme korrespondansen lagt til av begge sidene er ett brev i listen (OV-U132).
  const vistI = new Map(
    u.sammeKorrespondanse.flatMap((g) => g.ogsaa.map((id) => [id, g.dokument] as const))
  );
  const funnet = new Map<Brevet, Besvart['hva']>();
  for (const s of svarene(kommando)) {
    const element = u.elementer[s.gjelder];
    const dokument = element && (vistI.get(element.hendelse) ?? element.hendelse);
    const brev = alle.find((b) => b.id === dokument);
    if (!brev || funnet.get(brev) === 'kravet') continue;
    funnet.set(
      brev,
      s.spor === 'forhold'
        ? 'paaberopelsen'
        : s.bare_varselet || element?.art === 'varsel'
          ? 'varselet'
          : 'kravet'
    );
  }
  const spor = new Set(svarene(kommando).map((s) => s.spor));
  const nyesteFoerst = alle.toReversed();
  const samme = (b: Brevet) => b.spor.some((s) => spor.has(s));
  return {
    svarerPaa: alle.flatMap((brev) => {
      const hva = funnet.get(brev);
      return hva ? [{ brev, hva }] : [];
    }),
    sammeKrav: nyesteFoerst.filter(samme),
    andre: nyesteFoerst.filter((b) => !samme(b)),
  };
}
