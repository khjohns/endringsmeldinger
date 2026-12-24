/** Samme eldre brev lagt til i ulik rekkefølge skal gi samme neste brev (#3486). */
import { it } from 'vitest';
import {
  FRIST_FULLT,
  FRISTKRAV,
  PAABEROPELSE,
  sak,
  tilbud,
  utenFelt,
  type Data,
} from '../../kjerne/tester/brevsak.ts';
import { P1 } from '../../kjerne/tester/klient.ts';
import {
  aksept,
  brev,
  dager,
  FORESPORSEL,
  lagtTil,
  paaForholdet,
  paaKravet,
  proev,
  revisjon,
  type Sak,
  skrivUt as p,
} from './oppsett.ts';
type Svaret = { dag: number; resultat: string; iTide: boolean | null };
const krav = (b: number) => ({ type: 'krav', spor: 'vederlag', innhold: tilbud(b) });
const delvis = P1({ vurdering: 'delvis', godkjent_beloep: 20000, aksepterer: true }) as Data;
const permutasjoner = <T>(x: T[]): T[][] =>
  x.length < 2
    ? [x]
    : x.flatMap((e, i) =>
        permutasjoner([...x.slice(0, i), ...x.slice(i + 1)]).map((r) => [e, ...r])
      );
const NESTE: Record<string, (s: Sak) => string> = {
  foresporsel: (s) => proev(s, 'BH', FORESPORSEL),
  krav: (s) => proev(s, 'TE', krav(50000)),
  svar: (s) => {
    s.send('TE', krav(50000));
    return proev(s, 'BH', brev(paaKravet(s, 'vederlag', delvis)));
  },
  aksept: (s) => {
    s.send('TE', krav(50000));
    s.send('BH', brev(paaKravet(s, 'vederlag', delvis)));
    return proev(s, 'TE', aksept(s, 'vederlag'));
  },
  'svar på ny versjon, for sent': (s) => {
    s.send('TE', PAABEROPELSE);
    return proev(s, 'BH', brev(paaForholdet(s, 'avslaatt', false)));
  },
  'svar på ny versjon, i tide': (s) => {
    s.send('TE', PAABEROPELSE);
    return proev(s, 'BH', brev(paaForholdet(s, 'avslaatt', true)));
  },
};
const lagt = (rekken: Svaret[]): Sak | string => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  dager(s, 5);
  for (const x of rekken) {
    const svaret = paaForholdet(s, x.resultat, x.iTide);
    const som = lagtTil(brev(svaret), x.dag);
    const a = s.avvisning('BH', som);
    if (!a) {
      s.send('BH', som);
      continue;
    }
    const rev = lagtTil(revisjon(s.u().spor.forhold.sisteSvar!.id, svaret), x.dag);
    const b = s.avvisning('BH', rev);
    if (b) return b.regel;
    s.send('BH', rev);
  }
  dager(s, 0);
  return s;
};
it('alle rekkefølgene', () => {
  const muligheter = ['avslaatt', 'godkjent'].flatMap((resultat) =>
    [true, false, null].map((iTide) => ({ resultat, iTide }))
  );
  const feil: Record<string, string[]> = {};
  const antall: Record<string, number> = {};
  const avvist: Record<string, number> = {};
  const kort = (r: Svaret[]) =>
    r
      .map(
        (x) =>
          `${x.dag}. ${x.resultat}/${x.iTide === null ? 'tier' : x.iTide ? 'i tide' : 'for sent'}`
      )
      .join(' → ');
  const sett: Svaret[][] = [];
  const innhold: Record<string, string[]> = {};
  const kronofeil: Record<string, string[]> = {};
  for (const a of muligheter)
    for (const b of muligheter) {
      sett.push([
        { dag: 3, ...a },
        { dag: 5, ...b },
      ]);
      for (const c of muligheter)
        if (a.resultat === 'avslaatt' && b.resultat === 'avslaatt' && c.resultat === 'avslaatt')
          sett.push([
            { dag: 3, ...a },
            { dag: 4, ...b },
            { dag: 5, ...c },
          ]);
    }
  for (const kronologisk of sett)
    for (const [navn, neste] of Object.entries(NESTE)) {
      const vise = (r: Svaret[]) => {
        try {
          const s = lagt(r);
          return typeof s === 'string' ? `IKKE LAGT TIL ${s}` : neste(s).replace(/brev(?=\d)/g, '');
        } catch (e) {
          return `KASTET ${String(e).slice(0, 140)}`;
        }
      };
      const fasit = vise(kronologisk);
      // VS-U137 punkt 1: innsigelsen står når det siste byggherren har sagt om varselet, er «for sent».
      const staar = kronologisk.filter((x) => x.iTide !== null).at(-1)?.iTide === false;
      const sier = (x: string) =>
        /kom for sent|for sent varsel|ikke i byggherrens standpunkt/.test(x);
      const skalSi = ['foresporsel', 'svar'].includes(navn);
      if (skalSi && sier(fasit) !== staar) (kronofeil[navn] ??= []).push(kort(kronologisk));
      for (const r of permutasjoner(kronologisk).slice(1)) {
        const x = vise(r);
        if (/^(IKKE LAGT TIL|KASTET)/.test(x) || /^(IKKE|KASTET)/.test(fasit)) {
          const g = (/^(IKKE|KASTET)/.test(x) ? x : fasit).slice(0, 90);
          avvist[g] = (avvist[g] ?? 0) + 1;
          continue;
        }
        antall[navn] = (antall[navn] ?? 0) + 1;
        if (x !== fasit) (feil[navn] ??= []).push(kort(r));
        if (skalSi && sier(x) !== staar)
          (innhold[navn] ??= []).push(
            `${kort(r)} (innsigelsen ${staar ? 'står, men brevet sier det ikke' : 'er gitt opp, men brevet gjentar den'})`
          );
      }
    }
  p('sett', sett.length);
  p('antall', antall);
  p('avvist', avvist);
  for (const [n, f] of Object.entries(kronofeil))
    p(`kronologisk feil ${n}: ${f.length} av ${sett.length}`, f.join('\n'));
  for (const [n, f] of Object.entries(innhold))
    p(
      `innsigelsen feil ${n}: ${f.length} av ${antall[n]}`,
      [f.filter((x) => /står, men/.test(x)).length, ...f.slice(0, 30)].join('\n')
    );
  for (const [n, f] of Object.entries(feil))
    p(`${n}: ${f.length} av ${antall[n]} ulike`, f.slice(0, 14).join('\n'));
}, 600000);
