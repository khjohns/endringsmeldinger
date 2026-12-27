import type { Dokumentpunkt, Part } from '#kjerne/typer.ts';

// Står for seg, så tekstene kan lese den uten å laste `lesing.ts`, som leser tekstene.

/** Partene som har sagt noe i punktene, totalentreprenøren først. */
export const parteneI = (punkter: readonly { avsender: Part | null }[]): Part[] =>
  (['TE', 'BH'] as const).filter((p) => punkter.some((x) => x.avsender === p));

/** Partene som har sagt det som står i brevet eller dokumentet. */
export const avsendereI = (b: { avsender: Part; punkter: readonly Dokumentpunkt[] }): Part[] =>
  b.punkter.length ? parteneI(b.punkter) : [b.avsender];
