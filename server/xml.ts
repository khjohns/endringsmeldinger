/** Tekst i XML, for Excel-fila (`xlsx.ts`) og metadataene i PDF-en (`pdfa.ts`). */

/** Tegnene XML 1.0 ikke tillater, også et surrogat uten makker. */
const UGYLDIG_I_XML =
  // eslint-disable-next-line no-control-regex
  /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g;

export const gyldigIXml = (tekst: string) => tekst.replace(UGYLDIG_I_XML, '');

/** Teksten som innhold eller attributt i XML. */
export const iXml = (tekst: string) =>
  gyldigIXml(tekst)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
