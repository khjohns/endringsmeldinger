import type { Dokumentpunkt, Part } from '#kjerne/typer.ts';

/**
 * Partene som har sagt det som står i brevet eller dokumentet, totalentreprenøren først. Står for seg,
 * så tekstene kan lese den uten å laste `lesing.ts`, som leser tekstene.
 */
export const avsendereI = (b: { avsender: Part; punkter: readonly Dokumentpunkt[] }): Part[] =>
  b.punkter.length
    ? (['TE', 'BH'] as const).filter((p) => b.punkter.some((x) => x.avsender === p))
    : [b.avsender];
