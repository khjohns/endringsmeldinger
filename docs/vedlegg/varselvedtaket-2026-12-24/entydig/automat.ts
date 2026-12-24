// Ett spørsmål om gangen som en automat, sammenlignet med `saken.ts` (#3462). Beviset for alle lengder står i `modellen.md`.
//   node automat.ts [dager] [like]    Med «like» kan byggherren også si det samme to ganger samme dag.
// En godtakelse kan vise til et bestemt brev. Tilstanden må derfor ha dagen byggherren begynte å stå ved det de sier nå.
import { UAVKLART } from './format.ts';
import { gyldige, posten } from './saken.ts';
import type { Spoersmaal, Utsagn } from './utsagn.ts';

/** `verdi` er det byggherren sier nå, `fra` er dagen de begynte å stå ved det. */
interface Tilstand { verdi: string | null | 'to ulike'; fra: number; godtatt: boolean }
/** Alt som ble sagt om spørsmålet én dag. `viser` er dagen for svaret godtakelsen viser til, eller `sist`. */
interface Dagen { bh: string[]; viser?: number | 'sist' }
const START: Tilstand = { verdi: null, fra: 0, godtatt: false };
export function neste(t: Tilstand, d: Dagen, dag: number): Tilstand {
  const bh = [...new Set(d.bh)];
  if (bh.length > 1) return { verdi: 'to ulike', fra: dag, godtatt: false };
  const ny = bh.length === 1 && bh[0] !== t.verdi ? { verdi: bh[0], fra: dag, godtatt: false } : t;
  if (ny.verdi === null || ny.verdi === 'to ulike' || d.viser === undefined) return ny;
  return d.viser === 'sist' || d.viser >= ny.fra ? { ...ny, godtatt: true } : ny;
}

const varsel = '34.1.2:A' as const;
const SPOERSMAAL: { navn: string; q: Spoersmaal; verdier: string[]; se: (p: ReturnType<typeof posten>) => unknown; ventet: (t: Tilstand) => unknown }[] = [
  {
    navn: 'varselet', q: { varsel, post: 'P' }, verdier: ['ja', 'nei'], se: (p) => [p.innsigelser[varsel]?.status ?? null, p.avklart],
    ventet: (t) => (t.verdi === 'nei' ? (t.godtatt ? ['godtatt', 0] : ['åpen', null]) : t.verdi === 'to ulike' ? [UAVKLART, null] : [null, null]),
  },
  {
    // 100 er krevd. To andre beløp er nok, for definisjonene spør bare om to beløp er like.
    navn: 'beløpet', q: { versjon: 'K', post: 'P', forutsetter: [] }, verdier: ['100', '60', '40'], se: (p) => p.avklart,
    ventet: (t) => (t.verdi === '100' || (t.godtatt && t.verdi) ? +t.verdi! : null),
  },
];
/** Ingen, ett eller to svar samme dag. */
const like = process.argv[3] === 'like' ? 0 : 1;
const dagene = (x: string[]): string[][] => [[], ...x.map((v) => [v]), ...x.flatMap((v, i) => x.slice(i + like).map((w) => [v, w]))];
const lengde = +(process.argv[2] ?? 4);
let feil = 0;
for (const { navn, q, verdier, se, ventet } of SPOERSMAAL) {
  let antall = 0;
  const gaa = (s: Utsagn[], t: Tilstand, dag: number) => {
    antall++;
    const fikk = se(posten(gyldige(s), 'K', { id: 'P', krevd: 100, varsler: [varsel] }));
    if (JSON.stringify(fikk) !== JSON.stringify(ventet(t)) && feil++ < 5) console.log(`  ${navn}: ${JSON.stringify(t)}: ventet ${JSON.stringify(ventet(t))}, fikk ${JSON.stringify(fikk)} etter ${JSON.stringify(s.slice(1).map((u) => [u.dag, u.hva, 'svar' in u ? u.svar : 'svaret' in u ? u.svaret : '']))}`);
    if (dag > lengde) return;
    for (const bh of dagene(verdier)) {
      const sagt = bh.map((v, i): Utsagn => ({ hva: 'svarer', om: q, svar: navn === 'beløpet' ? +v : (v as 'ja'), fra: 'BH', dag, brev: `b${dag}${i}` }));
      // Ingen godtakelse, en uten henvisning, og en til hvert brev byggherren har sendt til og med denne dagen.
      const viser: (Utsagn | undefined | 'sist')[] = [undefined, 'sist', ...s.filter((u) => u.hva === 'svarer'), ...sagt];
      for (const v of viser) {
        if (!bh.length && !v) continue;
        const g = v && ({ hva: 'godtar', om: q, ...(v === 'sist' ? {} : { svaret: v.brev }), fra: 'TE', dag, brev: `t${dag}` } as Utsagn);
        gaa([...s, ...sagt, ...(g ? [g] : [])], neste(t, { bh, viser: v && v !== 'sist' ? v.dag : v }, dag), dag + 1);
      }
    }
  };
  gaa([{ hva: 'krever', spor: 'vederlag', versjon: 'K', poster: [], fra: 'TE', dag: 0, brev: 'K' }], START, 1);
  console.log(`${navn}: ${antall} forløp på opptil ${lengde} dager`);
}
console.log(feil ? `${feil} avvik` : 'Automaten og modellen gir det samme.');
if (feil) process.exitCode = 1;
