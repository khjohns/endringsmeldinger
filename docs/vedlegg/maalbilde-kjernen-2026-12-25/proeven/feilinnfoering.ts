/**
 * Bryter én regel om gangen i en kopi av prøvene og kjører forløpene, for å se om forløpene og
 * sammenligningen av de to utfallsfunksjonene merker det. Kjøres med `node feilinnfoering.ts`.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const FEIL: [regel: string, fil: string, fra: string, til: string][] = [
  ['Punkt 4: et svar gjelder versjonen det viser til', 'siste-ord.ts', 'siste(svarene, (s) => s.u.krav === krav.dok)', 'siste(svarene)'],
  ['Punkt 4: et frafalt pålegg er fortsatt frafalt', 'siste-ord.ts', "(s.u.svar === 'frafalt' || s.u.paa === paaberopt.dok)", '(s.u.paa === paaberopt.dok)'],
  ['Punkt 5: forholdet er en forutsetning', 'siste-ord.ts', 'sammenfall && !hvisForholdet', 'sammenfall'],
  ['Punkt 5: forutsetningen følger beløpet', 'sending.ts', '      x.staar &&\n', '      !x.staar &&\n'],
  ['Punkt 6: ubesvart er ikke 0', 'siste-ord.ts', 'if (!svar) return { ...tomt, ...resten, nyereKrav };', 'if (!svar) return { ...tomt, ...resten, nyereKrav, svar: krav.dok, linjer: [{ beloep: 0, hvis: [], hvisIkke: [], godtatt: false }] };'],
  ['Punkt 9: et brev fra før teller bare når det er sendt senere', 'merkene.ts', 'dag > d.dag', 'dag >= d.dag'],
  ['Punkt 10: ikke etter et brev samme dag', 'merkene.ts', '(dag) => dag >= d.dag', '(dag) => dag > d.dag'],
  ['Punkt 12: et nytt svar må godtas på nytt', 'siste-ord.ts', ' && sisteFraTE.u.svar === sisteSvar?.dok ?', ' ?'],
  ['Punkt 12: bare det siste svaret kan godtas', 'sending.ts', 'krev(id === x.svar,', 'krev(id,'],
  ['Punkt 13: trekkes påberopelsen, er kravene trukket', 'siste-ord.ts', "    o.u.art === 'trekker_paaberopelsen';", '    false;'],
  ['Punkt 13: et svar på et trukket krav endrer ikke utfallet', 'siste-ord.ts', 'if (trukket || !krav) return tomt;', 'if ((trukket && !sisteSvar) || !krav) return tomt;'],
  ['Punkt 14: avsluttet når avslaget er godtatt og kravene trukket', 'siste-ord.ts', 'verdier.every((p) => p.trukket)', 'true'],
  ['Punkt 15: beløpene i endringsordren er ikke i sakens sum', 'siste-ord.ts', " && !stengt,\n", ",\n"],
  ['Punkt 18: byttet gjelder når byggherren har svart', 'siste-ord.ts', 'if (besvart) gjelder', 'if (besvart || nye.length) gjelder'],
  ['Punkt 19: innsigelsen gjelder også nye kravposter', 'typer.ts', "g === 'alle' || g.includes(post)", "g !== 'alle' && g.includes(post)"],
  ['Punkt 19: for hver ny kravpost når den var begrenset', 'siste-ord.ts', 'foerstKrevd.nr > sisteOm.nr', 'foerstKrevd.nr < 0'],
  ['Punkt 20: 0 når hele kravet er tapt', 'linjene.ts', '(l.hvis.some(tapt) ? 0 : null)', 'null'],
  ['Punkt 21: godtakelsen står når innsigelsen frafalles', 'linjene.ts', 'l.hvis.every((i) => aapne.includes(i) || godtatte.includes(i))', 'true'],
  ['Punkt 22: en godtatt innsigelse må fortsatt ha et godtatt beløp', 'linjene.ts', 'if (godtatte.some(tapt))', 'if (godtatte.length)'],
  ['Punkt 23: en ny innsigelse står i et nytt svar', 'sending.ts', '!x.staar || !omfatter(x.for, id)', 'x.staar || !omfatter(x.for, id)'],
  ['Punkt 25: svaret er ikke datert før kravet', 'sending.ts', '.dag >= dag, ', ', '],
  ['Raden V3: hver versjon er et nytt varsel', 'typer.ts', 'id: `dagene:${krav}`', "id: 'dagene:alle'"],
  ['Raden V8: 34.4 er en merknad', 'typer.ts', "'34.4': 'merknad'", "'34.4': 'tapt'"],
];

const her = import.meta.dirname;
let fanget = 0;
for (const [regel, fil, fra, til] of FEIL) {
  const mappe = mkdtempSync(join(tmpdir(), 'maalbilde-'));
  for (const f of ['typer', 'linjene', 'siste-ord', 'merkene', 'sending', 'tilstand', 'sak', 'forloep'])
    cpSync(join(her, `${f}.ts`), join(mappe, `${f}.ts`));
  writeFileSync(join(mappe, 'package.json'), '{"type":"module"}');
  const tekst = readFileSync(join(mappe, fil), 'utf8');
  if (!tekst.includes(fra)) throw new Error(`${regel}: ankeret finnes ikke`);
  writeFileSync(join(mappe, fil), tekst.replace(fra, () => til));
  const ut = execFileSync(process.execPath, [join(mappe, 'forloep.ts')], { encoding: 'utf8' });
  const [, gale] = /, (\d+) ulike/.exec(ut)!;
  const [, uenige] = /ulike i (\d+) forløp/.exec(ut)!;
  if (Number(gale) || Number(uenige)) fanget += 1;
  console.log(`| ${regel} | ${gale} | ${uenige} |`);
}
console.log(`${fanget} av ${FEIL.length} ble fanget`);
