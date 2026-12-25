/**
 * Fører inn én feil om gangen i Modell.dfy og ser hva som fanger den: bevisene, eller forløpene fra Lean-modellen.
 * Bruk: `node feilinnfoering.mjs <mappe for verktøyet> <mappe bygg.sh skrev> <forløp uten endring> <forløp med endring> <lange forløp>`
 */
import { execFile, spawn } from 'node:child_process';
import { copyFileSync, createReadStream, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const her = dirname(fileURLToPath(import.meta.url));
const [verktoy, bygg, uten, med, lange] = process.argv.slice(2).map((p) => resolve(p));
const dafny = join(verktoy, 'dafny/dafny');
const rolldown = process.env.ROLLDOWN ?? resolve(her, '../../../node_modules/.bin/rolldown');
const modell = readFileSync(join(her, 'Modell.dfy'), 'utf8');
const NYTT_KRAV = 'case TE(Krever(k, _)) => Spor(Noen(k), Ingen, false)';
const DOKUMENT = 'case Dokumentet(d) => s.(dokumentene := s.dokumentene + [d])';
const NYTT_SVAR = 'case BH(s) => x.(svar := Noen(s), godtatt := false)';

const FEIL = [
  ['et dokument virker som et brev', DOKUMENT, 'case Dokumentet(d) => StegBrev(s, d)'],
  ['et dokument virker når saken har minst seks brev', DOKUMENT, `case Dokumentet(d) => if |s.brevene| >= 6 then StegBrev(s, d) else s.(dokumentene := s.dokumentene + [d])`],
  ['et nytt krav beholder svaret når kravet er uendret', NYTT_KRAV, 'case TE(Krever(k, _)) => if x.krav == Noen(k) then x else Spor(Noen(k), Ingen, false)'],
  ['et uendret krav med minst tre kravposter beholder svaret', NYTT_KRAV, 'case TE(Krever(k, _)) => if |k| >= 3 && x.krav == Noen(k) then x else Spor(Noen(k), Ingen, false)'],
  ['svaret setter kravet ned til det BH godkjenner', NYTT_SVAR, 'case BH(s) => Spor(if x.krav.Noen? && |x.krav.verdi| == |s| then Noen(seq(|s|, i requires 0 <= i < |s| => Kravpost(x.krav.verdi[i].navn, s[i].Foerst()))) else x.krav, Noen(s), false)'],
  ['antallet ledd i svaret blir ikke kontrollert', 'else if |x.krav.verdi| != |s| then Noen(SVARET_GJELDER_IKKE_KRAVET)', 'else if |x.krav.verdi| < |s| then Noen(SVARET_GJELDER_IKKE_KRAVET)'],
  ['et nytt svar trenger ikke godtas på nytt', NYTT_SVAR, 'case BH(s) => x.(svar := Noen(s))'],
  ['TE godtar det subsidiære tallet', 'case Hvis(_, j, _) => j.Foerst()', 'case Hvis(_, _, n) => n.Foerst()'],
  ['BH kan godkjenne mer enn kravet', '&& IkkeMer(t.Naar(T), p.oppgjoer)', '&& true'],
  ['tap gir ikke null', '==> t.Naar(T) == Sum(0))', '==> true)'],
  ['tallet kan stige når flere innsigelser fører fram', '&& (forall S | S <= T :: IkkeMer(t.Naar(T), t.Naar(S))))', '&& true)'],
  ['innsigelsen etter 34.1.2 godtas for en endring', 'i.punkt.P34_1_2? ==> !erEndring', 'true'],
  ['en utelatt kravpost blir ikke oppdaget', 'if utelatt.Noen? then', 'if false && utelatt.Noen? then'],
  ['en dato senere enn brevet godtas', ':: d > b.dato', ':: d > b.dato + 1'],
];

const kjoer = (fil, args, valg = {}) =>
  new Promise((ok) => execFile(fil, args, { maxBuffer: 1e8, ...valg }, (feil, ut, err) => ok({ kode: feil ? feil.code : 0, tekst: ut + err })));
const sammenlign = (mappe, sett, fil) =>
  new Promise((ok) => {
    const p = spawn(process.execPath, [join(mappe, 'sammenlign.ts'), sett], { stdio: ['pipe', 'pipe', 'pipe'] });
    let ut = '', err = '';
    p.stdout.on('data', (d) => (ut += d));
    p.stderr.on('data', (d) => (err += d));
    p.stdin.on('error', () => {});
    p.on('close', () => ok(ut ? JSON.parse(ut).ulike : `kaster ${/\w*Error[^\n]*/.exec(err)?.[0] ?? '?'}`));
    createReadStream(fil).pipe(p.stdin);
  });

async function proev([navn, fra, til]) {
  if (modell.split(fra).length !== 2) throw new Error(`Ankeret for «${navn}» finnes ikke nøyaktig én gang`);
  const m = mkdtempSync(join(tmpdir(), 'dafny-feil-'));
  try {
    writeFileSync(join(m, 'Modell.dfy'), modell.replace(fra, () => til));
    copyFileSync(join(her, 'Bevis.dfy'), join(m, 'Bevis.dfy'));
    const v = await kjoer(dafny, ['verify', '--verify-included-files', '--cores', '1', '--verification-time-limit', '20', join(m, 'Bevis.dfy')]);
    const linjer = readFileSync(join(her, 'Bevis.dfy'), 'utf8').split('\n');
    const hvor = [...v.tekst.matchAll(/(Modell|Bevis)\.dfy\((\d+),\d+\): Error/g)].map(([, fil, nr]) => {
      const kilde = fil === 'Bevis' ? linjer : modell.replace(fra, () => til).split('\n');
      for (let i = Number(nr) - 1; i >= 0; i--) {
        const t = /^\s*(?:lemma|function|predicate)\s+(?:\{[^}]*\}\s*)?(\w+)/.exec(kilde[i]);
        if (t) return t[1];
      }
      return fil;
    });
    const bevis = v.kode === 0 ? 'nei' : `ja (${[...new Set(hvor)].join(', ') || v.tekst.trim().slice(0, 200)})`;
    await kjoer(dafny, ['translate', 'js', '--no-verify', '--include-runtime', '-o', join(m, 'modell'), join(m, 'Modell.dfy')]);
    writeFileSync(join(m, 'modell.cjs'), readFileSync(join(m, 'modell.js'), 'utf8') + 'module.exports = { BigNumber, _dafny, Modell };\n');
    copyFileSync(join(bygg, 'inngang.mjs'), join(m, 'inngang.mjs'));
    symlinkSync(join(bygg, 'node_modules'), join(m, 'node_modules'));
    const r = await kjoer(rolldown, [join(m, 'inngang.mjs'), '--format', 'esm', '-o', join(m, 'kjerne.mjs')]);
    if (r.kode !== 0) throw new Error(`${navn}: ${r.tekst}`);
    for (const f of ['bro.ts', 'forloep.ts', 'sammenlign.ts']) copyFileSync(join(her, f), join(m, f));
    const ulike = await Promise.all([sammenlign(m, 'uten-endring', uten), sammenlign(m, 'endring', med), sammenlign(m, 'uten-endring', lange)]);
    const fanget = (l) => (l.every((n) => n === 0) ? 'nei' : `ja (${l.join(' + ')})`);
    return `| ${navn} | ${bevis} | ${fanget(ulike.slice(0, 2))} | ${fanget(ulike.slice(2))} |`;
  } finally {
    rmSync(m, { recursive: true });
  }
}

console.log('| Feilen | Fanget av bevisene | Fanget av alle korte forløp (avvik uten + med endring) | Fanget av lange, tilfeldige forløp |\n| --- | --- | --- | --- |');
const rader = [];
const koe = [...FEIL.entries()];
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let neste; (neste = koe.shift()); ) rader[neste[0]] = await proev(neste[1]);
  }),
);
console.log(rader.join('\n'));
