// Del 1: kjører setningene i setninger.ts mot modellen.   node del1.ts [-v]
import { SETNINGER } from './setninger.ts';
import { BH, godtar, krever, les, omBeloepet, omForholdet, omVarselet, paaberoper, post, TE, trekker } from './modellen.ts';

/**
 * `lik` og `ulik`: modellen svarer på spørsmålet. `utledbar`: Opplysningen ligger i svaret, men ingen definisjon sier det, så leseren må regne selv.
 * `ingen plass`: Forløpet eller svaret kan ikke uttrykkes.
 */
type Utfall = 'lik' | 'ulik' | 'utledbar' | 'ingen plass';
type Proeve = { nr: number; les: () => unknown; ventet: unknown } | { nr: number; utfall: 'utledbar' | 'ingen plass'; hvorfor: string };

const VED = (belop = 300_000, v = 'K1') => krever('vederlag', v, post('P', belop));
const FRI = (dager = 20, v = 'D1') => krever('frist', v, post('D', dager, '33.4:D1', '33.6.1:D1'));
const f = TE('2027-01-12', paaberoper()), k = TE('2027-01-20', VED()), d = TE('2027-01-22', FRI());
const kr = (belop: number, v = 'K1') => omBeloepet(v, 'P', belop);
const dager = (n: number) => omBeloepet('D1', 'D', n);
const godtarKr = (v = 'K1') => godtar({ versjon: v, post: 'P' });
const venter = (nr: number): Proeve => ({ nr, utfall: 'utledbar', hvorfor: 'modellen sier ikke hvem saken venter på' });
/** Den eneste forskjellen på et subsidiært og et prinsipalt beløp må stå i svaret på sporet. */
const sporet = (x: { vederlag: unknown }) => JSON.stringify(x.vederlag);

const s01 = () => les(f, k, BH('2027-02-01', omForholdet('nei'), kr(200_000)));
const s09 = () => les(f, k, BH('2027-02-01', omForholdet('ja'), kr(200_000)));
const s02 = () => les(f, k, BH('2027-02-01', kr(300_000)));
const s03 = () => les(f, k, BH('2027-02-01', omForholdet('nei'), kr(200_000)), TE('2027-02-10', godtarKr()));
const s05 = () => les(f, k, d, BH('2027-02-01', omForholdet('nei'), kr(200_000), dager(10)), TE('2027-02-10', godtarKr()), TE('2027-02-20', godtar({ forholdet: 'F1' })));
const s06 = () => les(f, k, d, BH('2027-02-01', omForholdet('ja'), kr(200_000), omVarselet('33.4:D1', 'ja'), dager(5)), TE('2027-02-10', godtarKr()));
const s04 = () => les(f, k, BH('2027-02-01', omForholdet('nei'), kr(200_000)), TE('2027-02-10', godtarKr()), BH('2027-03-01', omForholdet('ja')));
const s07 = () => les(f, k, BH('2027-02-01', omForholdet('ja')));
const s08 = () => les(f, k, BH('2027-02-01', omForholdet('ja'), kr(0)));
const s10 = () => les(f, k, BH('2027-02-01', omForholdet('ja'), kr(300_000)));
const s11a = [f, d, BH('2027-02-01', omForholdet('ja'), omVarselet('33.4:D1', 'nei'), dager(15))];
const s11 = () => les(...s11a, TE('2027-02-10', godtar({ varsel: '33.4:D1' }), godtar({ versjon: 'D1', post: 'D' })));
const s12 = () => les(f, k, d, BH('2027-02-01', omForholdet('ja'), kr(200_000), omVarselet('33.4:D1', 'nei')));
// Varselet etter 32.2 er påberopelsen. Kravpostene må vise til det for at innsigelsen skal virke på dem.
const k322 = TE('2027-01-20', krever('vederlag', 'K1', post('P', 300_000, '32.2:F1')));
const d322 = TE('2027-01-22', krever('frist', 'D1', post('D', 20, '32.2:F1', '33.4:D1', '33.6.1:D1')));
const s13 = () => les(f, k322, d322, BH('2027-02-01', omVarselet('32.2:F1', 'nei'), omForholdet('ja'), kr(200_000), dager(10)));
const s14a = [f, k322, BH('2027-02-01', omVarselet('32.2:F1', 'nei'), omForholdet('nei'), kr(200_000))];
const s14 = () => les(...s14a, BH('2027-02-15', omVarselet('32.2:F1', 'ja')));
const s16 = () => les(f, k, BH('2027-02-01', omForholdet('ja'), kr(200_000)), TE('2027-02-10', VED(350_000, 'K2')));
const s17 = () => les(f, k, BH('2027-02-01', omForholdet('ja'), kr(200_000)), TE('2027-02-10', godtarKr()), TE('2027-03-01', VED(350_000, 'K2')));
const s18 = () => les(f, k, d, BH('2027-02-01', omForholdet('ja')), TE('2027-02-10', trekker('K1')));
const s19 = () => les(f, k, d, BH('2027-02-01', omForholdet('nei'), kr(200_000), dager(10)), TE('2027-02-10', trekker('F1')));
const s20 = () => les(f, k, BH('2027-02-01', omForholdet('frafaller'), kr(120_000)));
const s21 = () => les(f, k, BH('2027-02-01', { hva: 'gir endringsordre', vederlag: 250_000 }));
const s23 = () => les(f, d, BH('2027-02-01', omForholdet('nei'), dager(20)));
const s24 = () => les(f, d, BH('2027-02-01', omForholdet('nei'), dager(10)));
const s25 = () => les(f, TE('2027-01-20', krever('vederlag', 'K1', post('grunn', 200_000), post('kran', 100_000))), BH('2027-02-01', omForholdet('ja'), omBeloepet('K1', 'grunn', 200_000), omBeloepet('K1', 'kran', 0)));

const PROEVER: Record<string, Proeve[]> = {
  S01: [
    { nr: 0, les: () => (sporet(s01()) === sporet(s09()) ? 'samme svar på vederlaget som når byggherren har sagt ja til forholdet (S09)' : 'skiller'), ventet: 'skiller' },
    { nr: 1, les: () => s01().vederlag.svar, ventet: 200_000 },
    { nr: 2, les: () => [s01().forholdet, s01().vederlag.avklart], ventet: ['avslått', null] },
  ],
  S02: [
    { nr: 0, les: () => `avklart: ${s02().vederlag.avklart}, sum: ${s02().vederlag.sum}`, ventet: 'enige om 300000, betinget av forholdet' },
    { nr: 1, les: () => s02().vederlag.sum, ventet: 0 },
    venter(2),
  ],
  S03: [
    { nr: 0, les: () => `avklart: ${s03().vederlag.avklart}, sum: ${s03().vederlag.sum}`, ventet: 'enige om 200000, betinget av forholdet' },
    { nr: 1, les: () => s03().forholdet, ventet: 'avslått' },
    { nr: 2, les: () => s03().aapen, ventet: true },
    { nr: 3, les: () => s03().vederlag.sum, ventet: 0 },
  ],
  S04: [{ nr: 0, les: () => [s04().forholdet, s04().vederlag.avklart], ventet: ['godkjent', 200_000] }, { nr: 1, les: () => s04().vederlag.uavklart, ventet: [] }],
  S05: [
    { nr: 0, les: () => s05().vederlag, ventet: null }, { nr: 1, les: () => s05().frist, ventet: null },
    { nr: 2, les: () => [s05().vederlag, s05().frist], ventet: [null, null] }, { nr: 3, les: () => s05().aapen, ventet: false }, venter(4),
  ],
  S06: [
    { nr: 0, les: () => s06().vederlag.avklart, ventet: 200_000 }, { nr: 1, les: () => [s06().frist.krevd.D, s06().frist.svar, s06().frist.avklart], ventet: [20, 5, null] },
    { nr: 2, les: () => s06().frist.uavklart, ventet: ['D'] },
  ],
  S07: [{ nr: 0, les: () => s07().forholdet, ventet: 'godkjent' }, { nr: 1, les: () => [s07().vederlag.svar, s07().vederlag.avklart], ventet: [null, null] }, venter(2)],
  S08: [
    { nr: 0, les: () => s08().forholdet, ventet: 'godkjent' }, { nr: 1, les: () => [s08().vederlag.svar, s08().vederlag.avklart], ventet: [0, null] },
    { nr: 2, utfall: 'utledbar', hvorfor: 'forholdet er godkjent, men svaret på beløpet sier ikke om det er subsidiært' },
  ],
  S09: [{ nr: 0, les: () => s09().vederlag.avklart, ventet: null }, { nr: 1, les: () => s09().vederlag.svar, ventet: 200_000 }, venter(2)],
  S10: [{ nr: 0, les: () => s10().vederlag.avklart, ventet: 300_000 }, { nr: 1, les: () => s10().vederlag.uavklart, ventet: [] }],
  S11: [
    { nr: 0, les: () => `svar: ${les(...s11a).frist.svar}`, ventet: '0, og 15 subsidiært' },
    { nr: 1, les: () => s11().frist.avklart, ventet: 0 },
  ],
  S12: [{ nr: 0, les: () => s12().vederlag.svar, ventet: 200_000 }, { nr: 1, les: () => s12().frist.avklart, ventet: null }],
  S13: [
    { nr: 0, les: () => `svar: ${s13().vederlag.svar}`, ventet: '0, og 200000 subsidiært' },
    { nr: 1, les: () => `svar: ${s13().frist.svar}`, ventet: '0, og 10 subsidiært' },
    { nr: 2, les: () => s13().forholdet, ventet: 'varslet for sent, subsidiært godkjent' },
  ],
  S14: [
    { nr: 0, les: () => s14().forholdet, ventet: 'avslått' },
    { nr: 1, les: () => (sporet(s14()) === sporet(les(f, k322, BH('2027-02-01', omForholdet('ja'), kr(200_000)))) ? 'samme svar på vederlaget som ved ja' : 'skiller'), ventet: 'skiller' },
  ],
  S15: [{ nr: 0, les: () => [les(f, k).forholdet, les(f, k).vederlag.avklart], ventet: ['venter på svar', null] }, venter(1), { nr: 2, les: () => les(f, k).forholdet, ventet: 'venter på svar' }],
  S16: [
    { nr: 0, les: () => s16().vederlag.krevd.P, ventet: 350_000 }, { nr: 1, les: () => [s16().vederlag.svar, s16().vederlag.avklart], ventet: [null, null] },
    { nr: 2, les: () => les(f, k, BH('2027-02-01', omForholdet('ja'), kr(200_000)), TE('2027-02-10', VED(350_000, 'K2')), TE('2027-02-12', godtarKr('K1'))).vederlag.avklart, ventet: null },
  ],
  S17: [
    { nr: 0, utfall: 'ingen plass', hvorfor: 'svaret har bare den siste versjonen; enigheten om 200 000 kr står ikke noe sted' },
    { nr: 1, les: () => [s17().vederlag.krevd.P, s17().vederlag.avklart], ventet: [350_000, null] }, { nr: 2, utfall: 'ingen plass', hvorfor: 'modellen velger den siste versjonen uten å vise motsetningen' },
  ],
  S18: [{ nr: 0, les: () => s18().vederlag, ventet: null }, { nr: 1, les: () => s18().forholdet, ventet: 'godkjent' }, { nr: 2, les: () => s18().frist.uavklart, ventet: ['D'] }],
  S19: [{ nr: 0, les: () => [s19().vederlag, s19().frist], ventet: [null, null] }, venter(1), { nr: 2, les: () => s19().aapen, ventet: false }],
  S20: [
    { nr: 0, les: () => (sporet(s20()) === sporet(les(f, k, BH('2027-02-01', omForholdet('nei'), kr(120_000)))) ? 'samme svar på vederlaget som ved avslag' : 'skiller'), ventet: 'skiller' },
    { nr: 1, les: () => s20().forholdet, ventet: 'frafalt' }, { nr: 2, les: () => s20().vederlag.avklart, ventet: null },
  ],
  S21: [
    { nr: 0, utfall: 'ingen plass', hvorfor: 'svaret sier ikke om beløpet i endringsordren er avtalt eller bare byggherrens tilbud' },
    { nr: 1, les: () => s21().endringsordre?.vederlag, ventet: 250_000 }, { nr: 2, les: () => s21().forholdet, ventet: 'avgjort i endringsordren' },
    { nr: 3, utfall: 'ingen plass', hvorfor: 'totalentreprenøren kan ikke godta eller bestride en post i endringsordren' },
  ],
  S22: [0, 1, 2].map((nr) => ({ nr, utfall: 'ingen plass', hvorfor: 'modellen har én sak; bestridelsen av en post i en annen sak finnes ikke' })),
  S23: [
    { nr: 0, les: () => `etter punkt 11, «forsering bruker bare beløp som er avklart»: ${20 - s23().frist.sum}`, ventet: 'etter punkt 11, «forsering bruker bare beløp som er avklart»: 20' },
    { nr: 1, utfall: 'ingen plass', hvorfor: 'forsering finnes ikke i modellen, og 5 av 20 dager er ikke avklart, så punkt 11 gir ikke 15' }, { nr: 2, utfall: 'ingen plass', hvorfor: 'forsering finnes ikke i modellen' },
  ],
  S24: [{ nr: 0, les: () => s24().frist.sum, ventet: 0 }, { nr: 1, les: () => s24().frist.avklart, ventet: null }],
  S25: [{ nr: 0, les: () => s25().vederlag.sum, ventet: 200_000 }, { nr: 1, les: () => s25().vederlag.uavklart, ventet: ['kran'] }, { nr: 2, les: () => s25().forholdet, ventet: 'godkjent' }],
};

const verst: Utfall[] = ['ulik', 'ingen plass', 'utledbar', 'lik'];
const antall: Record<Utfall, string[]> = { ulik: [], 'ingen plass': [], utledbar: [], lik: [] };
for (const s of SETNINGER) {
  const linjer: [Utfall, string][] = s.forventet.map((v, nr) => {
    const p = PROEVER[s.id].find((x) => x.nr === nr);
    if (!p) throw new Error(`${s.id} mangler prøven av «${v.spoersmaal}»`);
    if ('utfall' in p) return [p.utfall, `${v.spoersmaal} Ventet: ${v.svar}. ${p.hvorfor}`];
    let fikk: string;
    try { fikk = JSON.stringify(p.les()); } catch (e) { fikk = `feil: ${(e as Error).message}`; }
    const lik = fikk === JSON.stringify(p.ventet);
    return [lik ? 'lik' : 'ulik', `${v.spoersmaal} Ventet: ${v.svar}. Modellen: ${fikk}`];
  });
  const u = verst.find((x) => linjer.some(([y]) => y === x))!;
  antall[u].push(s.id);
  if (u === 'lik' && !process.argv.includes('-v')) continue;
  console.log(`\n${u.toUpperCase()} ${s.id} ${s.setning}`);
  for (const [y, tekst] of linjer) if (y !== 'lik' || process.argv.includes('-v')) console.log(`   ${y}: ${tekst}`);
}
console.log(`\nDel 1: ${SETNINGER.length} setninger. ${verst.map((x) => `${x}: ${antall[x].length} (${antall[x].join(' ')})`).join('. ')}`);
process.exitCode = antall.ulik.length ? 1 : 0;
