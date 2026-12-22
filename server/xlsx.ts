/**
 * Skriver en arbeidsbok i formatet for Excel (`.xlsx`, ECMA-376) med tekst, tall, datoer, bredder og
 * en fast overskriftsrad. Filene i zip-arkivet lages her, og `fflate` pakker dem.
 *
 * En tekst skrives alltid som tekst (`inlineStr`), og ingen celle får en formel (#3099 punkt 5). En
 * tekst som begynner som en formel, får i tillegg `quotePrefix`, så den forblir tekst når noen
 * redigerer cellen i Excel.
 */

import { strToU8, zipSync } from 'fflate';

/** Datoen `ÅÅÅÅ-MM-DD`, som en dato i Excel. */
export interface Datocelle {
  dato: string;
}
/** En tekst som brytes over flere linjer, eller en overskrift. */
export interface Tekstcelle {
  tekst: string;
  stil: 'overskrift' | 'brutt';
}
/** Tomt er `null`. */
export type Celle = string | number | Datocelle | Tekstcelle | null;

export interface Ark {
  navn: string;
  /** Kolonnebreddene i tegn. */
  bredder: number[];
  rader: Celle[][];
  /** Første rad er overskrifter og står fast når arket rulles. */
  fastOverskrift?: true;
}

/** Plassene i `cellXfs` i `STILER`. */
const STIL = { vanlig: 0, overskrift: 1, brutt: 2, heltall: 3, desimaltall: 4, dato: 5, sitert: 6 };

const HODE = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS = 'http://schemas.openxmlformats.org';
const REGNEARK = `${NS}/spreadsheetml/2006/main`;
const RELASJONER = `${NS}/officeDocument/2006/relationships`;

const STILER = `${HODE}<styleSheet xmlns="${REGNEARK}"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd\\.mm\\.yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7">${[
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
  '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>',
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>',
  '<xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>',
  '<xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>',
  '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>',
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" quotePrefix="1"/>',
].join(
  ''
)}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

/** Flere tegn i en celle gjør at Excel ikke åpner fila. */
const STOERSTE_TEKST = 32_767;

/** Tegnene XML 1.0 ikke tillater, også et surrogat uten makker. */
const UGYLDIG_I_XML =
  // eslint-disable-next-line no-control-regex
  /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g;

/** Teksten slik den står i cellen. */
const lesbar = (tekst: string) => tekst.slice(0, STOERSTE_TEKST).replace(UGYLDIG_I_XML, '');

const xml = (tekst: string) =>
  lesbar(tekst)
    // Excel leser «_x0041_» som tegnet med koden, så understreken skrives selv med koden sin.
    .replace(/_(?=x[0-9A-Fa-f]{4}_)/g, '_x005F_')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

/** Dagnummeret i Excel, som teller fra 30. desember 1899. */
const dagnummer = (dato: string) =>
  Math.round((Date.parse(`${dato}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86_400_000);

/** Kolonnen som bokstaver: 0 er A, og 26 er AA. */
export function kolonnen(i: number): string {
  return (i >= 26 ? kolonnen(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));
}

const tekstcelle = (sted: string, tekst: string, stil: number) =>
  `<c r="${sted}" s="${stil}" t="inlineStr"><is><t xml:space="preserve">${xml(tekst)}</t></is></c>`;
const tallcelle = (sted: string, tall: number, stil: number) =>
  `<c r="${sted}" s="${stil}"><v>${tall}</v></c>`;

function cellen(sted: string, c: Celle): string {
  if (c === null || c === '') return '';
  if (typeof c === 'string')
    return tekstcelle(sted, c, /^\s*[=+\-@]/.test(lesbar(c)) ? STIL.sitert : STIL.vanlig);
  if (typeof c === 'number')
    return tallcelle(sted, c, Number.isInteger(c) ? STIL.heltall : STIL.desimaltall);
  if ('dato' in c) return tallcelle(sted, dagnummer(c.dato), STIL.dato);
  return tekstcelle(sted, c.tekst, STIL[c.stil]);
}

function arket({ bredder, rader, fastOverskrift }: Ark): string {
  const visning = fastOverskrift
    ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
    : '';
  const kolonner = bredder
    .map((b, i) => `<col min="${i + 1}" max="${i + 1}" width="${b}" customWidth="1"/>`)
    .join('');
  const innhold = rader
    .map(
      (rad, r) =>
        `<row r="${r + 1}">${rad.map((c, k) => cellen(`${kolonnen(k)}${r + 1}`, c)).join('')}</row>`
    )
    .join('');
  return `${HODE}<worksheet xmlns="${REGNEARK}">${visning}<cols>${kolonner}</cols><sheetData>${innhold}</sheetData></worksheet>`;
}

export function arbeidsbok(arkene: readonly Ark[]): Buffer {
  const nr = arkene.map((_, i) => i + 1);
  const type = (sti: string, slag: string) =>
    `<Override PartName="${sti}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.${slag}+xml"/>`;
  const relasjon = (id: string, slag: string, maal: string) =>
    `<Relationship Id="${id}" Type="${RELASJONER}/${slag}" Target="${maal}"/>`;
  const relasjonene = (innhold: string) =>
    `${HODE}<Relationships xmlns="${NS}/package/2006/relationships">${innhold}</Relationships>`;
  const filer: Record<string, string> = {
    '[Content_Types].xml': `${HODE}<Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${type('/xl/workbook.xml', 'sheet.main')}${type('/xl/styles.xml', 'styles')}${nr.map((n) => type(`/xl/worksheets/sheet${n}.xml`, 'worksheet')).join('')}</Types>`,
    '_rels/.rels': relasjonene(relasjon('rId1', 'officeDocument', 'xl/workbook.xml')),
    'xl/workbook.xml': `${HODE}<workbook xmlns="${REGNEARK}" xmlns:r="${RELASJONER}"><sheets>${arkene.map((a, i) => `<sheet name="${xml(a.navn)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': relasjonene(
      nr.map((n) => relasjon(`rId${n}`, 'worksheet', `worksheets/sheet${n}.xml`)).join('') +
        relasjon(`rId${arkene.length + 1}`, 'styles', 'styles.xml')
    ),
    'xl/styles.xml': STILER,
    ...Object.fromEntries(arkene.map((a, i) => [`xl/worksheets/sheet${i + 1}.xml`, arket(a)])),
  };
  return Buffer.from(
    zipSync(Object.fromEntries(Object.entries(filer).map(([sti, tekst]) => [sti, strToU8(tekst)])))
  );
}
