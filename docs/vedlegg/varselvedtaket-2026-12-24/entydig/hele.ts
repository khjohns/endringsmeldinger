// Fasiten kjørt mot modellen med hver av de fire reglene for kravene når forholdet er gitt opp.   node hele.ts
import { FASIT } from './fasit.ts';
import { REGLENE, kort, lesMed } from './reglene.ts';

const lik = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** D har ett ord for trukket og godtatt avslag. */
const likt = (n: string, a: unknown, b: unknown) => (n === 'D' ? lik(JSON.stringify(a).replace('enige om avslaget', 'trukket'), JSON.stringify(b)) : lik(a, b));
const feil: Record<string, string[]> = {};
console.log(`| Nr. | Forløp | ${Object.keys(REGLENE).join(' | ')} |`);
for (const r of FASIT) {
  const celler = Object.keys(REGLENE).map((n) => {
    const svar = kort(lesMed(n, r.brev));
    const fasit = r.vedtak;
    // Er raden ikke vedtatt, står det modellen bør svare i `modellen` eller `hypotesen`.
    if (n === 'B' && !fasit && !lik(svar, r.modellen ?? r.hypotesen)) (feil[n] ??= []).push(`${r.nr}`);
    const ok = !fasit ? '·' : fasit.every((v) => likt(n, v, svar)) ? 'ja' : fasit.some((v) => likt(n, v, svar)) ? 'delvis' : 'NEI';
    if (ok === 'NEI' || ok === 'delvis') (feil[n] ??= []).push(`${r.nr}${ok === 'delvis' ? '*' : ''}`);
    if (n === 'hypotesen' && !r.modellen && !(r.vedtak && r.vedtak.length > 1 && !r.hypotesen) && !lik(svar, r.hypotesen ?? r.vedtak![0])) console.log(`!! ${r.nr}: hypotesen skulle gitt ${JSON.stringify(r.hypotesen ?? r.vedtak)}, fikk ${JSON.stringify(svar)}`);
    return `${ok}${ok === 'ja' ? '' : ` ${JSON.stringify(svar)}`}`;
  });
  console.log(`| ${r.nr} | ${r.navn} | ${celler.join(' | ')} |`);
}
if (feil.B?.join() !== '2*,3*,4*,13*,19*,23*,30*,31*,32*,34*,35,41*,42*') { console.log(`FEIL: modellen (B) avviker i ${feil.B}`); process.exitCode = 1; }
for (const n of Object.keys(REGLENE)) console.log(`${n}: avvik i ${feil[n]?.join(', ') ?? 'ingen'}  (* er rad der vedtakene selv gir to svar, og modellen det ene)`);
