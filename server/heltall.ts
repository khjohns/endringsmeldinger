/**
 * Et heltall fra miljøet, skrevet med bare sifre. `null` når teksten er noe annet, som `0x3C`,
 * `1e3` og ` 60`, som `Number` godtar, eller når tallet er for stort til å være eksakt.
 */
export function heltallFraTekst(verdi: string): number | null {
  const tall = /^\d+$/.test(verdi) ? Number(verdi) : NaN;
  return Number.isSafeInteger(tall) ? tall : null;
}
