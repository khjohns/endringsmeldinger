/**
 * Grensen for Varden (#1331): komponentene importerer ingen regler eller utledning utenom
 * kjernen og `lagKjernesak`. Det de kan importere, står i en hviteliste. Alt annet, som
 * oversetterne og projeksjonene i `#lib/kjernesak/`, gir rød test. Importene leses med
 * TypeScript-parseren og løses til absolutte stier, så alias, relative stier, `export … from`,
 * `import()` og `require()` teller likt.
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { importstier } from '#kjerne/tester/kompilator.ts';

const VARDEN = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ROT = resolve(VARDEN, '..', '..', '..', '..');
const LIB = join(ROT, 'src', 'lib');
const KJERNE = join(ROT, 'kjerne');

/** Pakkene og modulene utenfor kjernen og mappa Varden kan importere. */
const PAKKER = new Set([
  'svelte',
  'lucide-svelte',
  // Nettleserens historikk for arbeidet i saken (#2179). Ingen regel.
  'svelte/reactivity',
  '$app/state',
  '$app/navigation',
  // Stien til innloggingen etter en sikker sendefeil (#2188). Ingen regel.
  '$app/paths',
]);
const MODULER = new Set(
  [
    'kjernesak/kontekst.svelte',
    // NySak bruker samme transportutfall som en eksisterende sak (#2188). Ingen regel.
    'kjernesak/forsoek',
    // Porten til kjernen for endringsordren (#3000, svar 3 17.12): forhåndsvisningen med
    // `utstedelse`, sakskodene og andre saker i prosjektet. Ingen regel.
    'kjernesak/endringsordre',
    // Lesingen av beløpsfeltet (OV-U58). Ingen regel.
    'utils/belop',
    // Prosjektet frontenden alt henter, med partsnavnene (#1398). Ingen regel.
    'stores/project.svelte',
    'termino.css',
    // Topplinja med merket, prosjektet og brukermenyen i sakslisten og saken (#2967, #2987). Ingen regel.
    'components/toppen/Topplinje.svelte',
    // Katalogen over kontraktens forhold og regelteksten ved det valgte forholdet
    // (arbeidsvalg 02.11 i #1481). Ingen regel.
    'constants/categories',
    'constants/kontraktsregler',
    // Brevet kjernen lager for påberopelsen mot en ny sak (#1271). Kaller bare kjernen.
    'kjernesak/brevtekst',
    // Varslene for kravpostene i TEs krav, lest av kjernen (BF-14, #1663). Kaller bare kjernen.
    'kjernesak/vederlagskrav',
    // Byggherrens tidligere innsigelser ved varslene et svar tar stilling til (#3454). Kaller bare kjernen.
    'kjernesak/innsigelser',
    // Forespørselen byggherrens svar på fristen tar stilling til (G-4 i BF-20). Kaller bare kjernen.
    'kjernesak/fristsvar',
    // Innsigelsene etter § 32.2 et svar lagt til på forholdet leses med (VS-U119). Kaller bare kjernen.
    'kjernesak/forholdssvar',
    // Kravversjonene et krav sendt før det siste prøves mot (OV-U118, #2011). Kaller bare kjernen.
    'kjernesak/eldrekrav',
    // Godkjenningen av byggherrens svar i saken og brevkontrollen (#3533). Serveren avgjør. Ingen regel.
    'components/godkjenning/Framlegging.svelte',
    'components/godkjenning/Godkjenningshistorikk.svelte',
    'components/godkjenning/Godkjenningskort.svelte',
    'components/godkjenning/pakkene',
    'components/godkjenning/saksgodkjenning.svelte',
    // Sammenligner brevet som ble lagt fram, med det kjernen lager nå (#3557). Serveren avgjør. Ingen regel.
    'components/godkjenning/svaretnaa',
    // Ordene og typene rapporten deler med Excel-fila fra serveren (#3099, #3101). Ingen regel.
    'kontroll/rapport',
  ].map((m) => join(LIB, m))
);
// Oslo-logoen i panelet, og logoen fra pakken i byggherrens brev (LV-U26). Ingen regel.
const RESSURSER = new Set([
  join(ROT, 'public', 'logos', 'Oslo-logo-hvit-RGB.png?inline'),
  '@oslokommune/punkt-assets/dist/logos/oslologo.svg?inline',
]);

const under = (sti: string, mappe: string) => sti === mappe || sti.startsWith(mappe + sep);
const utenEndelse = (sti: string) => sti.replace(/\.(ts|js)$/, '');

function importer(fil: string, kilde: string): string[] {
  const kode = fil.endsWith('.svelte')
    ? [...kilde.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n')
    : kilde;
  return importstier(kode).map((navn) => {
    if (navn === '#lib' || navn.startsWith('#lib/')) return join(LIB, navn.slice(4));
    if (navn === '#kjerne' || navn.startsWith('#kjerne/')) return join(KJERNE, navn.slice(7));
    if (navn.startsWith('/')) return join(ROT, navn);
    return navn.startsWith('.') ? resolve(dirname(fil), navn) : navn;
  });
}

/** Importene i `kilder` som ikke står i hvitelisten, som «fil → import». */
export function forbudte(kilder: Map<string, string>): string[] {
  return [...kilder].flatMap(([fil, kilde]) =>
    importer(fil, kilde)
      .filter((i) => {
        if (PAKKER.has(i)) return false;
        if (under(i, KJERNE)) return under(i, join(KJERNE, 'tester'));
        if (MODULER.has(utenEndelse(i)) || RESSURSER.has(i)) return false;
        return !(under(i, VARDEN) && !under(i, join(VARDEN, '__tests__')));
      })
      .map((i) => `${relative(ROT, fil)} → ${i.startsWith(ROT) ? relative(ROT, i) : i}`)
  );
}

const komponentene = readdirSync(VARDEN, { recursive: true, encoding: 'utf8' })
  .map((f) => join(VARDEN, f))
  .filter((f) => /\.(ts|svelte)$/.test(f) && statSync(f).isFile() && !f.includes('__tests__'));

describe('grensen for Varden', () => {
  it('komponentene importerer bare kjernen, lagKjernesak og hvitelisten', () => {
    expect(komponentene.length).toBeGreaterThan(5);
    expect(forbudte(new Map(komponentene.map((f) => [f, readFileSync(f, 'utf8')])))).toEqual([]);
  });

  it('vakten kjenner igjen en forbudt import i hver form', () => {
    const fil = join(VARDEN, 'Eksempel.svelte');
    const ts_ = join(VARDEN, 'eksempel.ts');
    const kilder = new Map([
      [
        fil,
        `<script lang="ts">\n  import { lesJournal } from '#lib/kjernesak/journal.ts';\n  import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';\n</script>`,
      ],
      [
        ts_,
        [
          `import { lagSaksbilde } from '../../kjernesak/saksbilde';`,
          `export * from '#lib/kjernesak/vederlagssvar.ts';`,
          `const d = await import('#lib/kjernesak/fristsvarvisning.ts');`,
          `import { kjoer } from '#kjerne/tester/kjoerer.ts';`,
          `import { handlinger } from '#kjerne/kommandoer/handlinger.ts';`,
          `import x from 'bits-ui';`,
          `import { brevene } from './lesing';`,
          `import { hjelp } from './__tests__/hjelp';`,
        ].join('\n'),
      ],
    ]);
    expect(forbudte(kilder)).toEqual([
      'src/lib/components/varden/Eksempel.svelte → src/lib/kjernesak/journal.ts',
      'src/lib/components/varden/eksempel.ts → src/lib/kjernesak/saksbilde',
      'src/lib/components/varden/eksempel.ts → src/lib/kjernesak/vederlagssvar.ts',
      'src/lib/components/varden/eksempel.ts → src/lib/kjernesak/fristsvarvisning.ts',
      'src/lib/components/varden/eksempel.ts → kjerne/tester/kjoerer.ts',
      'src/lib/components/varden/eksempel.ts → bits-ui',
      'src/lib/components/varden/eksempel.ts → src/lib/components/varden/__tests__/hjelp',
    ]);
  });
});
