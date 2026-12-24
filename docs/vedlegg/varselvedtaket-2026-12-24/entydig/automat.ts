// Ett spørsmål om gangen som en automat, sammenlignet med `saken.ts` (#3462). Beviset for alle lengder står i `modellen.md`.
//   node automat.ts [dager]
import { UAVKLART } from './format.ts';
import { gyldige, posten } from './saken.ts';
import type { Sagt, Spoersmaal, Utsagn } from './utsagn.ts';

/** Tilstandene: ingenting er sagt, byggherren står ved `verdi`, og den er eventuelt godtatt, eller to ulike verdier fra den siste dagen. */
type Tilstand = 'tom' | 'to ulike' | `${string}` | `${string} godtatt`;
/** En dag er alt som ble sagt om spørsmålet den dagen: hva byggherren sa, og om totalentreprenøren godtok det. */
type Dagen = { bh: string[]; te: boolean };
export function neste(t: Tilstand, d: Dagen): Tilstand {
  if (d.bh.length > 1) return 'to ulike';
  const staar = d.bh.length ? d.bh[0] : t.replace(' godtatt', '');
  if (staar === 'tom' || staar === 'to ulike') return staar;
  return d.te || t === `${staar} godtatt` ? `${staar} godtatt` : staar;
}

const varsel = '34.1.2:A' as const;
const SPOERSMAAL: { navn: string; q: Spoersmaal; verdier: string[]; se: (p: ReturnType<typeof posten>) => unknown; ventet: (t: Tilstand) => unknown }[] = [
  {
    navn: 'varselet', q: { varsel, post: 'P' }, verdier: ['ja', 'nei'], se: (p) => [p.innsigelser[varsel]?.status ?? null, p.avklart],
    ventet: (t) => (t === 'nei' ? ['åpen', null] : t === 'nei godtatt' ? ['godtatt', 0] : t === 'to ulike' ? [UAVKLART, null] : [null, null]),
  },
  {
    // 100 er krevd. To andre beløp er nok, for definisjonene spør bare om to beløp er like.
    navn: 'beløpet', q: { versjon: 'K', post: 'P', forutsetter: [] }, verdier: ['100', '60', '40'], se: (p) => p.avklart,
    ventet: (t) => (t.startsWith('100') ? 100 : t.endsWith(' godtatt') ? +t.split(' ')[0] : null),
  },
];
const delmengder = (x: string[]): string[][] => x.reduce<string[][]>((ut, v) => [...ut, ...ut.map((u) => [...u, v])], [[]]);
const lengde = +(process.argv[2] ?? 4);
let feil = 0;
for (const { navn, q, verdier, se, ventet } of SPOERSMAAL) {
  const dager = delmengder(verdier).flatMap((bh) => [{ bh, te: false }, { bh, te: true }]).filter((d) => d.bh.length || d.te);
  const naadd = new Set<Tilstand>(['tom']);
  for (const t of naadd) for (const d of dager) naadd.add(neste(t, d));
  let antall = 0;
  const gaa = (s: Utsagn[], t: Tilstand, dag: number) => {
    antall++;
    const fikk = se(posten(gyldige(s), 'K', { id: 'P', beloep: 100, varsler: [varsel] }));
    if (JSON.stringify(fikk) !== JSON.stringify(ventet(t)) && feil++ < 5) console.log(`  ${navn}: ${t}: ventet ${JSON.stringify(ventet(t))}, fikk ${JSON.stringify(fikk)} etter ${JSON.stringify(s.slice(1).map((u) => [u.dag, u.hva, 'svar' in u ? u.svar : '']))}`);
    if (dag > lengde) return;
    for (const d of dager) gaa([...s, ...d.bh.map((v, i): Utsagn => ({ hva: 'svarer', om: q, svar: navn === 'beløpet' ? +v : (v as 'ja'), fra: 'BH', dag, brev: `b${dag}${i}` })), ...(d.te ? [{ hva: 'godtar', om: q, fra: 'TE', dag, brev: `t${dag}` } as Utsagn] : [])], neste(t, d), dag + 1);
  };
  gaa([{ hva: 'krever', spor: 'vederlag', versjon: 'K', poster: [], fra: 'TE', dag: 0, brev: 'K' } as Sagt & Utsagn], 'tom', 1);
  console.log(`${navn}: ${naadd.size} tilstander, ${dager.length} slags dager, ${antall} forløp på opptil ${lengde} dager`);
}
console.log(feil ? `${feil} avvik` : 'Automaten og modellen gir det samme.');
if (feil) process.exitCode = 1;
