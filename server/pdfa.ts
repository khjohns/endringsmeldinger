/**
 * Brevet som PDF/A-2u (ISO 19005-2, nivå U), så det kan arkiveres som det er (#3318): merkingen
 * i XMP, fargeprofilen skjermfargene gjelder for, og identiteten i traileren.
 */

import { readFileSync } from 'node:fs';
import { PDFHexString, PDFName, PDFString, type PDFDocument } from 'pdf-lib';
import { sha256 } from './sjekksum.ts';
import { iXml } from './xml.ts';

/**
 * sRGB fra Little CMS 2.14 (`cmsCreate_sRGBProfile`), skrevet som ICC 4.2, den nyeste utgaven
 * ISO 19005-2 godtar. Profilen er merket «No copyright, use freely».
 */
const FARGEPROFIL = new URL('./farge/sRGB.icc', import.meta.url);

let lestProfil: Uint8Array | undefined;

/** Kaster når fila mangler eller ikke er en ICC-profil for RGB. */
export function fargeprofil(): Uint8Array {
  if (lestProfil) return lestProfil;
  const bytes = readFileSync(FARGEPROFIL);
  if (bytes.toString('latin1', 36, 40) !== 'acsp' || bytes.toString('latin1', 16, 20) !== 'RGB ')
    throw new Error('fargeprofilen er ikke en ICC-profil for RGB');
  return (lestProfil = bytes);
}

const PROGRAM = 'Endringsmeldinger';

const identifikator = (id: string) => `<dc:identifier>${iXml(id)}</dc:identifier>`;

/**
 * Om PDF-en har ID-en i metadataene, slik `lagreSomPdfA` skriver den (#3437). En PDF som er endret,
 * kan ha de gamle metadataene lenger framme i filen, så bare de siste leses (ISO 32000-1, 7.5.6).
 */
export function harIdentifikator(pdf: Uint8Array, id: string): boolean {
  const fil = Buffer.from(pdf.buffer, pdf.byteOffset, pdf.byteLength);
  const siste = Math.max(fil.lastIndexOf('/Type /Metadata'), fil.lastIndexOf('/Type/Metadata'));
  return siste >= 0 && fil.includes(identifikator(id), siste);
}

/** Metadataene i XMP, med de samme verdiene som i `Info`. */
function xmp(tittel: string, tidspunkt: Date, id: string | undefined): string {
  const tid = tidspunkt.toISOString().replace(/\.\d+Z$/, 'Z');
  return `<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about=""
 xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/"
 xmlns:dc="http://purl.org/dc/elements/1.1/"
 xmlns:xmp="http://ns.adobe.com/xap/1.0/"
 xmlns:pdf="http://ns.adobe.com/pdf/1.3/">
<pdfaid:part>2</pdfaid:part>
<pdfaid:conformance>U</pdfaid:conformance>
<dc:format>application/pdf</dc:format>
<dc:title><rdf:Alt><rdf:li xml:lang="x-default">${iXml(tittel)}</rdf:li></rdf:Alt></dc:title>${id === undefined ? '' : `\n${identifikator(id)}`}
<xmp:CreatorTool>${PROGRAM}</xmp:CreatorTool>
<xmp:CreateDate>${tid}</xmp:CreateDate>
<xmp:ModifyDate>${tid}</xmp:ModifyDate>
<pdf:Producer>${PROGRAM}</pdf:Producer>
</rdf:Description>
</rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;
}

/**
 * PDF-en med merkingen, fargeprofilen og en identitet regnet av innholdet, så samme brev gir
 * samme fil. Setter også språket, tittelen og resten av `Info`. Skriftene må være ferdig satt inn.
 * `id` skrives som `dc:identifier`.
 */
export async function lagreSomPdfA(
  pdf: PDFDocument,
  tittel: string,
  tidspunkt: Date,
  id?: string
): Promise<Uint8Array> {
  pdf.setTitle(tittel, { showInWindowTitleBar: true });
  pdf.setLanguage('nb');
  pdf.setProducer(PROGRAM);
  pdf.setCreator(PROGRAM);
  pdf.setCreationDate(tidspunkt);
  pdf.setModificationDate(tidspunkt);
  const { context, catalog } = pdf;
  // XMP står ukomprimert, så et arkivsystem kan lese merkingen uten å pakke ut strømmen.
  const metadata = context.stream(new TextEncoder().encode(xmp(tittel, tidspunkt, id)), {
    Type: 'Metadata',
    Subtype: 'XML',
  });
  catalog.set(PDFName.of('Metadata'), context.register(metadata));
  const profil = context.register(context.stream(fargeprofil(), { N: 3 }));
  catalog.set(
    PDFName.of('OutputIntents'),
    context.obj([
      {
        Type: 'OutputIntent',
        S: 'GTS_PDFA1',
        OutputConditionIdentifier: PDFString.of('sRGB'),
        Info: PDFString.of('sRGB'),
        DestOutputProfile: profil,
      },
    ])
  );
  const lagre = () => pdf.save({ useObjectStreams: false });
  const identitet = PDFHexString.of(sha256(await lagre()).slice(0, 32));
  context.trailerInfo.ID = context.obj([identitet, identitet]);
  return lagre();
}
