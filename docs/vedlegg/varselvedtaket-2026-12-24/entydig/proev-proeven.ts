// Legger inn én feil om gangen i modellen og viser hvilke krav i `kjoer.ts` og hvilke eksempler som fanger den.
//   node proev-proeven.ts
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const her = import.meta.dirname, kjoer = promisify(execFile);
const kilden = readFileSync(join(her, 'modellen.ts'), 'utf8').replaceAll("'./format.ts'", `'${join(her, 'format.ts')}'`);
/** Feilen, kravet den er ment å bryte, og byttet i koden. */
const FEIL: [navn: string, krav: string, fra: string, til: string][] = [
  ['Summen tar med det partene er enige om hvis varselet kom i tide', 'summen er ikke kravpostene lagt sammen', 's + ((p.avklart as number | null) ?? 0), 0), endringsordre };', 's + ((p.enigeHvisITide as number | null) ?? 0), 0), endringsordre };'],
  ['En åpen innsigelse hindrer ikke at kravposten er avklart', 'avklart med en åpen innsigelse', "if (status.every(([, x]) => x.status === 'godtatt'))", 'if (true)'],
  ['Brev fra samme dag leses i den rekkefølgen de ble lagt til', 'rekkefølgen brevene legges til i, betyr noe', 'slaaSammen(rekkefoelger(f.brev).map(iRekkefoelge))', 'iRekkefoelge([...f.brev].sort((a, b) => a.dag - b.dag || (a.lagtTil ?? 0) - (b.lagtTil ?? 0)))'],
  ['Et beløp i samme brev som en innsigelse er ikke en godtakelse', 'ett eller to brev samme dag gir ulikt svar', 'if (sist === undefined) return null;', "if (sist === undefined || sagt.some((u) => u.hva === 'om varselet' && u.fraBrev === siste(svar)!.fraBrev)) return null;"],
  ['En innsigelse hindrer at partene er enige om beløpet', 'det som er sagt om varselet, endrer beløpet partene er enige om', 'if (sist === undefined) return null;', "if (sist === undefined || sagt.some((u) => u.hva === 'om varselet' && u.sier !== 'i tide')) return null;"],
  ['Å godta beløpet er også å godta innsigelsen', 'det som er sagt om beløpet, endrer innsigelsen eller spørsmålene', "u.hva === 'godtar innsigelsen' && u.varsel === v && nei(", "(u.hva === 'godtar beløpet' || (u.hva === 'godtar innsigelsen' && u.varsel === v)) && nei("],
  ['En innsigelse mot én kravpost gjelder alle', 'et utsagn om P1 endrer en annen kravpost', "u.varsel === v && (u.poster?.includes(p.id) ?? true);", 'u.varsel === v;'],
  ['Kravet er avklart når byggherren ikke har svart', 'avklart uten at byggherren har sagt noe', 'if (sist === undefined) return null;', 'if (sist === undefined) return p.beloep;'],
  ['Innsigelsen faller bort når datoen for varselet rettes', 'det totalentreprenøren gjør, endrer byggherrens innsigelse', 'const sist = siste(om);', "const rettet = sagt.findLastIndex((u) => u.hva === 'retter datoen'); const sist = siste(om.filter((x) => x.i > rettet));"],
  ['Kravet faller bort når byggherren avslår forholdet', 'det byggherren sier, endrer hvilket krav som gjelder', "'godtar avslaget på forholdet'].includes(u.hva)", "'godtar avslaget på forholdet', 'avslår forholdet'].includes(u.hva)"],
  ['Et svar på en eldre versjon gjelder også den nye', 'et svar på en eldre versjon betyr noe', "u.hva === 'svarer på beløpet' && u.versjon === krav.versjon) as", "u.hva === 'svarer på beløpet') as"],
  ['En godtakelse faller bort når byggherren gjentar innsigelsen', 'det samme sagt én gang til gir et annet svar', "om.every((x) => x.i < i || nei(x.u))", 'om.every((x) => x.i < i)'],
  // Feil som ingen av kravene skal fange, men eksemplene.
  ['En godtakelse står når byggherren endrer svaret', 'eksemplene', "om.every((x) => x.i < i || nei(x.u))", 'true'],
  ['Et varsel som er rettet, gir ikke et spørsmål', 'eksemplene', "(u.hva === 'retter datoen' && u.brev === brevet) || ", ''],
  ['Følgen er null også når kravet bare er begrenset', 'eksemplene', "'34.3.3': 'begrenset'", "'34.3.3': 'tapt'"],
  ['34.4 er en vanlig innsigelse', 'eksemplene', "'34.4': 'ingen'", "'34.4': 'begrenset'"],
];
const mappe = mkdtempSync(join(tmpdir(), 'proev-'));
const node = async (...arg: string[]) => (await kjoer('node', arg, { cwd: her, maxBuffer: 1e8 })).stdout;
async function proev([navn, krav, fra, til]: (typeof FEIL)[number], nr: number) {
  const n = kilden.split(fra).length - 1;
  if (n < 1) return `FEIL I PRØVEN: finner ikke teksten for «${navn}»`;
  const fil = join(mappe, `feil-${nr}.ts`);
  writeFileSync(fil, kilden.replace(fra, til));
  try {
    const [k, e] = await Promise.all([node('kjoer.ts', 'modellen.ts', fil, '3'), node('eksempler.ts', fil)]);
    const brutt = [...k.matchAll(/^\d+ \| B: (.*?) \|/gm)].map((m) => m[1]);
    const avvik = e.split('\n').filter((l) => /^ {2}\S/.test(l)).map((l) => l.trim().split(':')[0]);
    const fanget = krav === 'eksemplene' ? avvik.length > 0 : brutt.includes(krav);
    return `${fanget ? 'fanget' : 'IKKE FANGET'} | ${navn} | ${krav} | krav: ${brutt.length ? brutt.join('; ') : 'ingen'} | eksempler: ${avvik.length ? avvik.join('; ') : 'ingen'}`;
  } catch (x) { return `FEIL I KJØRINGEN: ${navn}: ${String(x).slice(0, 300)}`; }
}
for (let i = 0; i < FEIL.length; i += 4) for (const l of await Promise.all(FEIL.slice(i, i + 4).map((f, j) => proev(f, i + j)))) { console.log(l); if (!l.startsWith('fanget')) process.exitCode = 1; }
