// Når brevene legges til i ulik rekkefølge, får byggherrens svar i skjemaet ulik dato. Betyr det noe? (#3462, del 1). Forsøkskode.
//   node svaret-i-skjemaet.ts
// Resultatet regnes på nytt av datoene. Det som prøves, er når en aksept omfatter en innsigelse svaret ikke nevner.

/** Krav på 80. I: innsigelse. O: gir den opp. G: godtar 80. D: godtar 50. A: aksept av det siste svaret. N: aksept som nevner innsigelsen. */
type Brev = 'I' | 'O' | 'G' | 'D' | 'A' | 'N';
const alle: Brev[] = ['I', 'O', 'G', 'D', 'A', 'N'];
interface Utsagn { hva: Brev | 'Den står' | 'Gitt opp'; dag: number; om?: Brev }

const REGLER = {
  'Utkast 7: byggherren hadde bekreftet innsigelsen': (u: Utsagn[], t: number) => u.some((x) => x.hva === 'Den står' && x.dag < t),
  'Fable: byggherren hadde bekreftet den for det svaret': (u: Utsagn[], t: number, om: Brev) => u.some((x) => x.hva === 'Den står' && x.dag < t && x.om === om),
  'Aksepten eller svaret nevner den': () => false,
} as const;
type Regel = keyof typeof REGLER;

function resultatet(utsagn: readonly Utsagn[], regel: Regel): { utfall: string; fra: number } {
  const u = [...utsagn].sort((a, b) => a.dag - b.dag);
  let ins = false, svar: Brev | null = null, venter = false;
  for (const x of u) {
    if (x.hva === 'I' || x.hva === 'Den står') ins = true;
    else if (x.hva === 'O' || x.hva === 'Gitt opp') { ins = false; if (svar === 'G' || venter) return { utfall: `enighet om ${svar === 'G' ? 80 : 50}`, fra: x.dag }; }
    else if (x.hva === 'G' || x.hva === 'D') { svar = x.hva; venter = false; if (svar === 'G' && !ins) return { utfall: 'enighet om 80', fra: x.dag }; }
    else {
      if (!svar) continue;
      if (!ins || x.hva === 'N' || REGLER[regel](u, x.dag, svar)) return { utfall: `enighet om ${ins ? `svaret med innsigelsen, ${svar}` : svar === 'G' ? 80 : 50}`, fra: x.dag };
      venter = true;
    }
  }
  return { utfall: svar === 'G' || venter ? 'innsigelsen er åpen' : 'ikke enighet', fra: 0 };
}

function gyldig(f: readonly Brev[]): boolean {
  return f.every((b, i) => {
    const foer = f.slice(0, i);
    if (b === 'A') return foer.some((x) => x === 'G' || x === 'D');
    if (b === 'N') return foer.some((x) => x === 'G' || x === 'D') && foer.includes('I');
    return b !== 'O' || foer.includes('I');
  });
}
function* rekker(n: number, f: Brev[] = []): Generator<Brev[]> {
  if (f.length > 1) yield f;
  if (f.length < n) for (const b of alle) if (!f.includes(b) && gyldig([...f, b])) yield* rekker(n, [...f, b]);
}
/** Alle måtene å legge til brevene på mellom sendingene. Hendelsene er «sendt i» og «lagt til i». */
function* tidslinjer(n: number, sendt = 0, lagt: number[] = [], t: [('s' | 'l'), number][] = []): Generator<[('s' | 'l'), number][]> {
  if (lagt.length === n) { yield t; return; }
  if (sendt < n) yield* tidslinjer(n, sendt + 1, lagt, [...t, ['s', sendt]]);
  for (let i = 0; i < sendt; i++) if (!lagt.includes(i)) yield* tidslinjer(n, sendt, [...lagt, i], [...t, ['l', i]]);
}

/** Det som blir sagt: brevene med datoen de ble sendt, og byggherrens svar i skjemaet med dagen brevet ble lagt til. */
function utsagnene(f: readonly Brev[], t: readonly [('s' | 'l'), number][], svarer: 'Den står' | 'Gitt opp', bareMedSvar: boolean): Utsagn[] | null {
  const ut: Utsagn[] = [], kjent = new Set<Brev>();
  const dagen = f.map((_, i) => t.findIndex(([h, j]) => h === 's' && j === i) * 2);
  for (const [n, [h, i]] of t.entries()) {
    if (h !== 'l') continue;
    const b = f[i];
    if ((b === 'A' || b === 'N') && !f.slice(0, i).filter((x) => x === 'G' || x === 'D').every((x) => kjent.has(x))) return null;
    if (b === 'N' && !kjent.has('I')) return null;
    kjent.add(b);
    ut.push({ hva: b, dag: dagen[i] });
    if ('IOGD'.includes(b)) {
      const staar = kjent.has('I') && !kjent.has('O') && !ut.some((x) => x.hva === 'Gitt opp');
      const svaret = (['G', 'D'] as const).filter((x) => kjent.has(x)).sort((x, y) => f.indexOf(y) - f.indexOf(x))[0];
      if (staar && (svaret || !bareMedSvar)) ut.push({ hva: svarer, dag: n * 2 + 1, om: svaret });
    }
  }
  return ut;
}

for (const bareMedSvar of [false, true]) for (const n of [3, 4]) {
  console.log(`\nOpptil ${n} brev, lagt til på alle tidspunkter etter at de ble sendt. Skjemaet spør ${bareMedSvar ? 'når det er et svar som ikke nevner innsigelsen' : 'hver gang byggherren legger til et brev og en innsigelse står (utkast 7)'}:`);
  for (const regel of Object.keys(REGLER) as Regel[])
    for (const svarer of ['Den står', 'Gitt opp'] as const) {
      let forloep = 0, ulikt = 0, ulikDag = 0, eks = '';
      for (const f of rekker(n)) {
        const utfall = new Set<string>(), dager = new Set<string>();
        for (const t of tidslinjer(f.length)) {
          const u = utsagnene(f, t, svarer, bareMedSvar);
          if (!u) continue;
          const r = resultatet(u, regel);
          utfall.add(r.utfall);
          // Om enigheten er fra et av brevene eller fra dagen byggherren svarte i skjemaet.
          const fra = u.find((x) => x.dag === r.fra && r.fra !== 0)?.hva ?? '-';
          dager.add(`${r.utfall} fra ${fra}`);
        }
        if (!utfall.size) continue;
        forloep++;
        if (utfall.size > 1) { ulikt++; eks ||= `${f.join(' → ')}: ${[...utfall].join(' / ')}`; }
        else if (dager.size > 1) ulikDag++;
      }
      console.log(`  ${regel}. Svaret er «${svarer}»: ulikt utfall i ${ulikt} av ${forloep}, bare ulik dag i ${ulikDag}${eks && `. Først: ${eks}`}`);
    }
}
