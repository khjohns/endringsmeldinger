// Prøver forslaget om utfallet: Hvor mange kravposter blir «ikke avklart», og hvorfor?   node utfallet.ts <leser> [lengde]
import { type Forloep, type Leser, UAVKLART } from './format.ts';
import { forloepene, SETT } from './forloep.ts';

const leser = (await import(new URL(process.argv[2] ?? 'modellen.ts', `file://${process.cwd()}/`).href)) as Leser;
const n = +(process.argv[3] ?? 4);
const grupper = new Map<string, { antall: number; korteste: string }>();
const tell = (g: string, navn: string) => { const x = grupper.get(g) ?? { antall: 0, korteste: navn }; x.antall++; if (navn.length < x.korteste.length) x.korteste = navn; grupper.set(g, x); };
let poster = 0, avklart = 0, uten = 0, forloep = 0;
/** Var kravposten avklart på et tidligere tidspunkt i forløpet? */
const foerAvklart = (f: Forloep, p: string) => [...new Set(f.brev.map((b) => b.dag))].sort((a, b) => a - b).slice(0, -1).some((d) => typeof leser.les({ ...f, brev: f.brev.filter((b) => b.dag <= d) }).poster[p]?.avklart === 'number');
for (const s of SETT) for (const { navn, f } of forloepene(s, n)) {
  forloep++;
  const x = leser.les(f), her = `${s.navn}: ${navn}`;
  if (x.krav === null) { uten++; continue; }
  if (x.krav === UAVKLART) { tell('To versjoner av kravet fra samme dag', her); poster++; continue; }
  for (const [p, y] of Object.entries(x.poster)) {
    poster++;
    if (typeof y.avklart === 'number') { avklart++; continue; }
    const inn = typeof y.innsigelser === 'object' ? Object.values(y.innsigelser).map((i) => i.status) : [];
    const svart = f.brev.some((b) => b.utsagn.some((u) => u.hva === 'svarer på beløpet' && u.versjon === x.krav && p in u.beloep));
    const foer = foerAvklart(f, p) ? ', og kravposten var avklart før' : '';
    if (y.enigeHvisITide === UAVKLART || inn.includes(UAVKLART as never)) tell(`To ulike svar fra samme dag${foer}`, her);
    else if (inn.includes('åpen')) tell(typeof y.enigeHvisITide === 'number' ? `Enige om beløpet, og innsigelsen er åpen${foer}` : svart ? `Uenige om beløpet, og innsigelsen er åpen${foer}` : `Beløpet er ikke besvart, og innsigelsen er åpen${foer}`, her);
    else if (inn.includes('godtatt')) tell(`Innsigelsen er godtatt, men beløpet for det tilfellet er ikke oppgitt eller godtatt${foer}`, her);
    else tell(svart ? `Uenige om beløpet${foer}` : `Byggherren har ikke svart på beløpet i den siste versjonen${foer}`, her);
  }
}
const pst = (a: number) => `${((100 * a) / poster).toFixed(1).replace('.', ',')} %`;
console.log(`${forloep} forløp. Uten krav: ${uten}. Kravposter: ${poster}, avklart: ${avklart} (${pst(avklart)})`);
for (const [g, x] of [...grupper].sort((a, b) => b[1].antall - a[1].antall)) console.log(`${x.antall} (${pst(x.antall)}) | ${g} | ${x.korteste}`);
