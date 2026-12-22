/** Lagrer fila på brukerens maskin med navnet. */
export function lastNedFil(fil: Blob, navn: string): void {
  const lenke = document.createElement('a');
  lenke.href = URL.createObjectURL(fil);
  lenke.download = navn;
  lenke.click();
  setTimeout(() => URL.revokeObjectURL(lenke.href), 30000);
}
