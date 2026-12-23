/**
 * Den første setningen i en statusmelding er overskriften, og resten står under (`system.md`,
 * «Meldingene har tre former», #3386). Et punktum foran et tall eller en liten forbokstav, som i
 * «3. oktober» og «pkt. 34.1.2», avslutter ikke setningen.
 */
export function delt(tekst: string): { overskrift: string; resten: string } {
  const slutt = tekst.search(/(?<=\.)\s+(?=[«A-ZÆØÅ])/);
  const foerste = slutt < 0 ? tekst : tekst.slice(0, slutt);
  return {
    overskrift: foerste.replace(/\.$/, ''),
    resten: slutt < 0 ? '' : tekst.slice(slutt).trim(),
  };
}
