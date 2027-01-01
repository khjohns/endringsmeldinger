/**
 * #3661 punkt 11. TypeScript finner leserne av kildene til de to oppslagene.
 * Det omfatter også alias, destrukturering og oppslag med strenglitteraler.
 * Svelte-mapperen tar med skriptet og uttrykkene i malen i samme typekontroll.
 * Utvalget av varsler blant utsagnene finnes bare ved en sammenligning av `art` med en strenglitteral,
 * ikke ved `switch`, `includes`, destrukturering eller en navngitt konstant.
 * Kompilatoren ser ikke hensikten med en tillatt lesing, dynamiske nøkler
 * eller utypede kopier.
 */
import { readdirSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import {
  isArrowFunction,
  isAsExpression,
  isCallExpression,
  isBinaryExpression,
  isBindingElement,
  isElementAccessExpression,
  isExportSpecifier,
  isFunctionDeclaration,
  isFunctionExpression,
  isIdentifier,
  isImportSpecifier,
  isMethodDeclaration,
  isNonNullExpression,
  isParenthesizedExpression,
  isPropertyAccessExpression,
  isSatisfiesExpression,
  isTypeQueryNode,
  isVariableDeclaration,
  type Node,
} from '@typescript/native/ast';
import { API, type Project } from '@typescript/native/sync';
import { afterAll, describe, expect, it } from 'vitest';
import { erEgenskapssignatur, erStrenglitteral } from './kompilator.ts';
import { andreLesere } from './oppslagssteder.ts';

const ROT = resolve(import.meta.dirname, '../..');
const SVAR = 'kjerne/utledning/innsigelser.ts';
const VARSEL = 'kjerne/utledning/varslene.ts';

const KILDER = [
  [SVAR, 'typer', 'Dokument.svar'],
  [SVAR, 'utledning/typer', 'Sporutledning.svar'],
  [SVAR, 'utledning/typer', 'Sporutledning.svarPaaVarsler'],
  [SVAR, 'utledning/typer', 'Svarberegning.svar'],
  [VARSEL, 'utledning/typer', 'Sporutledning.varsler'],
  [VARSEL, 'utledning/typer', 'Sporutledning.tidligereVarsler'],
  [VARSEL, 'utledning/typer', 'Sporutledning.kravpostvarsler'],
  [VARSEL, 'typer', 'Krav.varsler'],
  [VARSEL, 'typer', 'Kravpost.varsler'],
  [VARSEL, 'typer', 'Dokumentpunkt.varsel_id'],
  [VARSEL, 'spor/frist/format', 'Fristinnhold.viser_til'],
  [VARSEL, 'spor/vederlag/format', 'Vederlagsinnhold.viser_til'],
  [VARSEL, 'utledning/bortfallet', 'varsleneI'],
  [VARSEL, 'utledning/bortfallet', 'varseletMedId'],
  [VARSEL, 'utledning/dokumentene', 'iDetRettedeDokumentet'],
  [VARSEL, 'format/varselendringer', 'varseloppslag'],
  [VARSEL, 'format/varselendringer', 'varseloppslagVedSvaret'],
  [VARSEL, 'format/varselendringer', 'oppslagIBrevene'],
  [VARSEL, 'spor/vederlag/format', 'vederlagsvarsleneI'],
] as const;

const PROEVER = {
  'kjerne/frosset/omvei.ts': `
    import type { Dokument as Ark } from '../typer.ts';
    export function finn(ark: Ark[], id: string) {
      return ark.flatMap(({ svar: tidligere }) => tidligere).find(x => x.id === id);
    }`,
  'server/omvei.ts': `
    import type { Utledning as Sak } from '#kjerne/utledning/typer.ts';
    export const les = (s: Sak, id: string) =>
      s.spor.frist['svar'].some(b => b.standpunkter.some(p => p.id === id));`,
  'server/siste.ts': `
    import type { Utledning } from '#kjerne/utledning/typer.ts';
    export const finn = (u: Utledning) =>
      u.spor.frist.sisteSvar?.standpunkter.find(p => p.art === 'rettidighet' && p.hjemmel === '33.4');`,
  'server/gjeldende.ts': `
    import type { Sporutledning } from '#kjerne/utledning/typer.ts';
    export function finn({ gjeldendeSvar: s }: Sporutledning) {
      return s?.standpunkter.filter(p => p.art === 'rettidighet');
    }`,
  'server/alias.ts': `
    import type { Utledning } from '#kjerne/utledning/typer.ts';
    export const sjekk = (u: Utledning) => {
      const svar = u.spor.frist.sisteSvar;
      if (!svar) return false;
      const { standpunkter: valg } = svar;
      return valg.some(p => p.art === 'rettidighet');
    };`,
  'src/Forholdet.svelte': `<script lang="ts">
    import type { Utledning } from '#kjerne/utledning/typer.ts';
    let { u }: { u: Utledning } = $props();
    const sist = $derived(u.spor.forhold.gjeldendeSvar);
    </script>
    {#if sist?.spor === 'forhold'}{sist.innsigelser?.[0]?.mener}{/if}`,
  'src/Siste.svelte': `<script lang="ts">
    import type { Utledning as Sak } from '#kjerne/utledning/typer.ts';
    let { sak }: { sak: Sak } = $props();
    </script>
    {#if sak.spor.frist['sisteSvar']?.standpunkter.some(p => p.art === 'rettidighet')}
      <p>Byggherren har svart om varselet.</p>
    {/if}`,
  'src/Kravpost.svelte': `<script lang="ts">
    import type { Kravpost } from '#kjerne/typer.ts';
    let { poster }: { poster: Kravpost[] } = $props();
    </script>
    {#each poster as post}
      <p>{post.varsler?.find(v => v.hjemmel === '34.4')?.id}</p>
    {/each}`,
  'src/FraOppslagene.svelte': `<script lang="ts">
    import type { Utledning } from '#kjerne/utledning/typer.ts';
    import { tidligereSvar } from '#kjerne/utledning/innsigelser.ts';
    let { sak }: { sak: Utledning } = $props();
    </script>
    {#each tidligereSvar(sak) as tidligere}
      <p>{tidligere.dato} {sak.varsleneVedSvaret[tidligere.svar.id]?.length}</p>
    {/each}`,
  'kjerne/spor/vederlag/omvei.ts': `
    import { innholdIVederlaget as les } from './format.ts';
    import type { Krav as Grunnlag } from '../../typer.ts';
    export const dato = (k: Grunnlag, id: string) =>
      les(k).viser_til?.find(x => x.id === id)?.henvisning.dato;`,
  'src/Omvei.svelte': `<script lang="ts">
    import { varseletMedId as velg } from '#kjerne/utledning/bortfallet.ts';
    import type { Utledning } from '#kjerne/utledning/typer.ts';
    export const brev = (u: Utledning, id: string) => velg(u, 'frist', id)?.dokument;
    </script>`,
  'kjerne/utledning/omvei.ts': `
    import type { Dokument } from '../typer.ts';
    export const velg = (d: Dokument) => d.utsagn.filter(x => x.art === 'varsel');`,
  'kjerne/frosset/fraOppslagene.ts': `
    import type { Saken } from './brevdeler.ts';
    import type { Utledning } from '../utledning/typer.ts';
    import { tidligereSvar as les } from '../utledning/innsigelser.ts';
    import { varsleneForVederlagskravet as alle } from '../utledning/varslene.ts';
    export function vis(u: Utledning, b: Saken, id: string) {
      const svar = les(u).find(x => x.svar.id === id);
      const { sisteSvar: siste } = u.spor.frist;
      return [!!siste, siste?.id, u.spor.vederlag.gjeldendeSvar?.dokument,
        svar?.varsler, b.tidligereSvar.map(x => x.dato), u.varsleneVedSvaret[id], u.svar[id]?.varselendringer,
        b.vederlagsvarsler.find(x => x.id === id), alle(u).map(v => v.dokument)];
    }`,
};

/** Ett program for alle flatene. Skriptene og feilinnføringene finnes bare i dette øyeblikksbildet. */
function programmet(kompilator: API) {
  const filer = ['kjerne', 'src', 'server'].flatMap((mappe) =>
    readdirSync(join(ROT, mappe), { recursive: true, encoding: 'utf8' })
      .filter(
        (f) => /\.(ts|js|svelte)$/.test(f) && !/(^|[/\\])(tester|__tests__)[/\\]|\.test\./.test(f)
      )
      .map((f) => join(ROT, mappe, f))
  );
  const innhold: Record<string, string> = {};
  for (const [sti, kode] of Object.entries(PROEVER)) {
    const fil = join(ROT, sti);
    if (filer.includes(fil)) throw new Error(`Prøven skygger for ${sti}`);
    filer.push(fil);
    innhold[fil] = kode;
  }
  const konfig = join(ROT, 'tsconfig.oppslag.json');
  innhold[konfig] = JSON.stringify({
    files: filer,
    contentMappers: [{ package: '@sveltejs/ts-content-mapper' }],
    compilerOptions: {
      strict: true,
      target: 'esnext',
      module: 'esnext',
      moduleResolution: 'bundler',
      allowImportingTsExtensions: true,
      allowJs: true,
      skipLibCheck: true,
      types: ['svelte', 'node'],
    },
  });
  const bilde = kompilator.createSnapshot({
    openProjects: [konfig],
    fileSystem: { kind: 'layer', files: innhold },
  });
  const p = bilde.getConfiguredProject(konfig);
  if (!p) throw new Error('Mangler programmet for oppslagene');
  return p;
}

function funksjon(n: Node) {
  const navn: string[] = [];
  for (let x: Node | undefined = n; x; x = x.parent) {
    if ((isFunctionDeclaration(x) || isMethodDeclaration(x)) && x.name)
      navn.unshift(x.name.getText());
    if (
      isVariableDeclaration(x) &&
      isIdentifier(x.name) &&
      x.initializer &&
      (isArrowFunction(x.initializer) || isFunctionExpression(x.initializer))
    )
      navn.unshift(x.name.text);
  }
  // Svelte legger både skript og mal i en generert funksjon.
  if (n.getSourceFile().spanMap && navn[0] === '$$render') navn.shift();
  return navn.join('.') || '-';
}

function kildesymbol(p: Project, modul: string, kilde: string) {
  const [navn, felt] = kilde.split('.');
  const fil = p.checker.getSymbolOfSourceFile(join(ROT, 'kjerne', modul + '.ts'));
  const eier = fil && p.checker.getExportsOfModule(fil).find((s) => s.name === navn);
  const symbol = eier && felt ? p.checker.getDeclaredTypeOfSymbol(eier).getProperty(felt) : eier;
  if (!symbol) throw new Error(`Fant ikke ${kilde} i ${modul}`);
  return symbol;
}

function lesinger(p: Project, modul: string, kilde: string): Node[] {
  const d = kildesymbol(p, modul, kilde).valueDeclaration?.resolve(p);
  if (
    !d ||
    !(erEgenskapssignatur(d) || isFunctionDeclaration(d) || isVariableDeclaration(d)) ||
    !d.name
  )
    throw new Error(`Fant ikke deklarasjonen av ${kilde} i ${modul}`);
  const start = d.name;
  const treff = p.languageService.getReferencedSymbolsForNode(start, start.getStart());
  return treff.flatMap((t) =>
    t.references.flatMap((h) => {
      const n = h.resolve(p);
      if (!n || n === start) return [];
      const x = n.parent;
      if (erEgenskapssignatur(d))
        return isBindingElement(x) || isPropertyAccessExpression(x) || isElementAccessExpression(x)
          ? [n]
          : [];
      return isImportSpecifier(x) || isExportSpecifier(x) || isTypeQueryNode(x) ? [] : [n];
    })
  );
}

/**
 * Følg lokale navn fra standpunktene tilbake til svaret i sporet. Da kan andre
 * fortsatt vise at byggherren har svart og lenke til brevet. Vakten følger ikke
 * verdien gjennom nye tilordninger eller vilkårlige funksjonskall.
 */
function standpunkterISporet(p: Project) {
  const svar = new Set(
    ['Sporutledning.sisteSvar', 'Sporutledning.gjeldendeSvar'].flatMap((k) =>
      lesinger(p, 'utledning/typer', k).map((n) => n.parent)
    )
  );
  function fraSporet(n: Node | undefined, sett = new Set<Node>()): boolean {
    if (!n || sett.has(n)) return false;
    if (svar.has(n)) return true;
    sett.add(n);
    if (isIdentifier(n))
      return fraSporet(p.checker.getSymbolAtLocation(n)?.valueDeclaration?.resolve(p), sett);
    if (isVariableDeclaration(n)) return fraSporet(n.initializer, sett);
    if (
      isNonNullExpression(n) ||
      isParenthesizedExpression(n) ||
      isAsExpression(n) ||
      isSatisfiesExpression(n)
    )
      return fraSporet(n.expression, sett);
    if (isCallExpression(n) && isIdentifier(n.expression) && n.expression.text === '$derived')
      return fraSporet(n.arguments[0], sett);
    return false;
  }
  return ['Svar.standpunkter', 'SvarPaaForholdet.innsigelser']
    .flatMap((k) => lesinger(p, 'typer', k))
    .filter((n) => {
      const x = n.parent;
      if (isPropertyAccessExpression(x) || isElementAccessExpression(x))
        return fraSporet(x.expression);
      return isBindingElement(x) && fraSporet(x.parent.parent);
    });
}

/** Utsagn inneholder også innlegg og aksepter. Bare utvalget av varsler er relevant. */
function varselutvalg(p: Project) {
  const arter = new Set(
    kildesymbol(p, 'typer', 'Utsagn.art').declarations.map((h) => h.resolve(p))
  );
  const ut: Node[] = [];
  const sjekk = (n: Node) => {
    if (isBinaryExpression(n)) {
      const side = erStrenglitteral(n.right) ? n.right : erStrenglitteral(n.left) ? n.left : null;
      if (
        side &&
        ['varsel', 'viser_til_varsel', 'bytte_av_varsel', 'retting_av_varseldato'].includes(
          side.text
        )
      ) {
        const test = side === n.right ? n.left : n.right;
        const symbol = p.checker.getSymbolAtLocation(
          isPropertyAccessExpression(test) ? test.name : test
        );
        if (symbol?.declarations.some((h) => arter.has(h.resolve(p)))) ut.push(test);
      }
    }
    n.forEachChild(sjekk);
  };
  for (const fil of p.program.getRootFileNames()) {
    const kilde = p.program.getSourceFile(fil)!;
    if (fil.endsWith('.svelte') && !kilde.spanMap) throw new Error(`Svelte-malen mangler i ${fil}`);
    kilde.forEachChild(sjekk);
  }
  return ut;
}

function linje(n: Node) {
  const sf = n.getSourceFile();
  const pos = n.getStart();
  if (sf.spanMap)
    return sf.originalText.slice(0, sf.spanMap.virtualToOriginalPosition(pos).position).split('\n')
      .length;
  return sf.getLineAndCharacterOfPosition(pos).line + 1;
}

function avvik(p: Project) {
  const feil: string[] = [];
  function kontroller(eier: string, kilde: string, noder: Node[]) {
    const tillatt = andreLesere[kilde];
    const antall = new Map<string, number>();
    for (const n of noder) {
      const fil = relative(ROT, n.getSourceFile().fileName).split(sep).join('/');
      if (fil === eier) continue;
      const sted = funksjon(n);
      const lest = (antall.get(fil + ':' + sted) ?? 0) + 1;
      antall.set(fil + ':' + sted, lest);
      if (lest > (tillatt?.[fil]?.[sted] ?? 0))
        feil.push(`${fil}:${sted} ${kilde} (linje ${linje(n)})`);
    }
    for (const [fil, steder] of Object.entries(tillatt ?? {}))
      for (const [sted, grense] of Object.entries(steder)) {
        const lest = antall.get(fil + ':' + sted) ?? 0;
        if (lest < grense) feil.push(`${fil}:${sted} ${kilde} (reduser fra ${grense} til ${lest})`);
      }
  }
  for (const [eier, modul, kilde] of KILDER) kontroller(eier, kilde, lesinger(p, modul, kilde));
  kontroller(SVAR, 'Standpunkt i sporets svar', standpunkterISporet(p));
  kontroller(VARSEL, 'Utsagn.art', varselutvalg(p));
  return feil;
}

describe('oppslagene for tidligere svar og varsler (#3661 punkt 11)', () => {
  // Bare denne vakten bruker prosjektets Svelte-mapper, i et eget TypeScript-program.
  const kompilator = new API({ cwd: ROT, runExternalCode: true });
  afterAll(() => kompilator.close());
  const p = programmet(kompilator);
  const feil = avvik(p);
  const iProeve = (sti: string) => feil.filter((x) => x.startsWith(sti + ':'));
  it('ingen nye lesere av kildene utenfor oppslagene', () => {
    expect(feil.filter((x) => !Object.hasOwn(PROEVER, x.split(':')[0]!))).toEqual([]);
  });
  it('feilinnføringene og kontrollen er gyldig TypeScript', () => {
    const filer = Object.keys(PROEVER).map((f) => join(ROT, f));
    expect(p.program.getSyntacticDiagnostics(filer)).toEqual([]);
    expect(p.program.getSemanticDiagnostics(filer)).toEqual([]);
  });
  it.each([
    ['kjerne/frosset/omvei.ts', 'finn Dokument.svar'],
    ['server/omvei.ts', 'les Sporutledning.svar'],
    ['server/siste.ts', 'finn Standpunkt i sporets svar'],
    ['server/gjeldende.ts', 'finn Standpunkt i sporets svar'],
    ['server/alias.ts', 'sjekk Standpunkt i sporets svar'],
    ['src/Forholdet.svelte', '- Standpunkt i sporets svar'],
    ['src/Siste.svelte', '- Standpunkt i sporets svar'],
    ['src/Kravpost.svelte', '- Kravpost.varsler'],
    ['kjerne/spor/vederlag/omvei.ts', 'dato Vederlagsinnhold.viser_til'],
    ['src/Omvei.svelte', 'brev varseletMedId'],
    ['kjerne/utledning/omvei.ts', 'velg Utsagn.art'],
  ])('eget oppslag i %s blir avvist selv med andre navn', (sti, treff) => {
    expect(iProeve(sti)).toEqual([expect.stringContaining(':' + treff + ' (linje ')]);
  });
  it('brevet kan velge og vise opplysninger fra begge oppslagene', () => {
    expect(iProeve('kjerne/frosset/fraOppslagene.ts')).toEqual([]);
  });
  it('Svelte-malen kan vise meddelte svar og varsler fra oppslagene', () => {
    expect(iProeve('src/FraOppslagene.svelte')).toEqual([]);
  });
});
