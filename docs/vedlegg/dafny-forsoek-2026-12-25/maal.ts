/** Måler tiden for å regne ut utfallet av en sak, med JavaScript fra Dafny og den håndskrevne. Bruk: `node maal.ts` */
import * as dafny from './bro.ts';
import * as haand from './haandskrevet.ts';

const NAVN = ['Grøft på Østre Å', 'Støttemur', 'Rigg og drift'];
const dato = (n: number) => new Date(Date.UTC(2026, 9, 1 + n)).toISOString().slice(0, 10);

/** `antall` brev: krav med tre kravposter, svar med to innsigelser i ett ledd, godtakelse, og nytt krav. */
export function sak(antall: number): dafny.Hendelse[] {
  return Array.from({ length: antall }, (_, i): dafny.Hendelse => {
    const felles = { nr: i + 1, dato: dato(i), foerstGitt: [dato(0)] };
    if (i % 3 === 2) return { brev: { ...felles, fra: 'TE', handling: 'godtar' } };
    if (i % 3 === 0) {
      const krever = NAVN.map((navn, n) => ({ navn, oppgjoer: { oere: BigInt(100_000_00 * (n + 1) + i) } }));
      return { brev: { ...felles, fra: 'TE', krever, trekkerKravposter: [] } };
    }
    const alltid = (oere: bigint) => ({ alltid: { oere } });
    const sent = (nei: dafny.Tilfeller<dafny.Oppgjoer>) => ({ hvis: '34.1.2' as const, ja: alltid(0n), nei });
    const svar = [
      sent({ hvis: '34.1.3', ja: alltid(50_000_00n), nei: alltid(90_000_00n) }),
      sent(alltid(150_000_00n)),
      alltid(300_000_00n),
    ];
    return { brev: { ...felles, fra: 'BH', svar } };
  });
}

export function maal(): string[] {
  const rader: string[] = [];
  for (const [navn, u] of [['Dafny', dafny.utfallet], ['Håndskrevet', haand.utfallet]] as const) {
    for (const antall of [100, 1000]) {
      const h = sak(antall);
      const tider: number[] = [];
      let siste: dafny.Utfall | undefined;
      for (let i = 0; i < (antall > 100 ? 20 : 200); i++) {
        const t = performance.now();
        siste = u(false, h);
        tider.push(performance.now() - t);
      }
      if (siste?.avvist) throw new Error(`Målingen skal ha bare gyldige brev: ${siste.avvist.kode}`);
      const foerste = tider[0]!;
      tider.sort((a, b) => a - b);
      const p = (d: number) => tider[Math.floor(tider.length * d)]!.toFixed(2);
      rader.push(`${navn}, ${antall} brev: første ${foerste.toFixed(2)} ms, median ${p(0.5)} ms, 95 % ${p(0.95)} ms`);
    }
  }
  return rader;
}
if ('process' in globalThis) for (const rad of [process.version, ...maal()]) console.log(rad);
