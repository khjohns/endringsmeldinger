/** Kryssprøven (#3462): oversetter brevene i målingen (#3425) til utsagnene i modellen, og leser modellen i formatet fra målingen. */
const K = process.env.KILDER!;
const M = await import(`${K}/modell/saken.ts`);
// Bare `sak`, `gyldige` og `posten` trengs. `oppgitt` og `frafaltDa` brukes av reglene som settes opp mot hverandre.
const { sak, gyldige, posten, oppgitt, frafaltDa } = M;
export const { fasiten, START } = await import(`${K}/maaling/fasit.ts`);

export interface Brev { navn: string; dag: number; part: 'TE' | 'BH'; art: 'påberopelse' | 'krav' | 'svar' | 'aksept' | 'trekk'; spor: 'forhold' | 'vederlag' | 'frist'; gjelder: string | null; tall?: number; resultat?: 'avslått' | 'godkjent' | 'frafalt'; varselet?: 'for sent' | 'i tide' | 'taust'; utenfor: boolean }
export interface Lest {
  vederlag: { krav: string | null; svart: number | null; enige: number | null };
  frist: { krav: string | null; svart: number | null; enige: number | null };
  forhold: { krav: string; svar: string | null; avslagetGodtatt: boolean };
  /** Kravene som er falt bort. Påberopelsene er ikke med: Modellen har ikke noe eget navn på det. */
  bortfalt: string[];
  /** Innsigelsen mot varselet etter 33.4, når det står et fristkrav. */
  innsigelse: 'åpen' | 'godtatt' | 'ikke avklart' | null;
}
const VARSELET = '33.4:start';
export const UKLART = 'ikke avklart';

/** `paaNytt`: brevet sier at forholdet påberopes på nytt. `heleSvaret`: aksepten omfatter innsigelsen (KA-U88 punkt 7), som oppdragsgiver gikk bort fra 24.12. */
export function oversett(brevene: readonly Brev[], valg: { paaNytt?: boolean; heleSvaret?: boolean } = {}): any[] {
  const alle: Brev[] = [START, ...brevene];
  const med = (n: string | null) => alle.find((b) => b.navn === n)!;
  return alle.flatMap((b) => {
    const u = (x: object) => ({ ...x, fra: b.part, dag: b.dag, brev: b.navn });
    const beloepet = (krav: string) => ({ versjon: krav, post: 'P', forutsetter: [] });
    switch (b.art) {
      case 'påberopelse':
        return [u({ hva: 'påberoper', versjon: b.navn, ...(valg.paaNytt && b !== START ? { paaNytt: true } : {}) })];
      case 'krav':
        return [u({ hva: 'krever', spor: b.spor, versjon: b.navn, poster: [{ id: 'P', beloep: b.tall, krevd: b.tall, varsler: b.spor === 'frist' ? [VARSELET] : [] }] })];
      case 'trekk':
        return [u({ hva: 'trekker', versjon: b.gjelder, ...(b.utenfor ? { utenfor: true } : {}) })];
      case 'svar':
        if (b.spor === 'forhold') return [u({ hva: 'svarer', om: { forholdet: b.gjelder }, svar: { avslått: 'nei', godkjent: 'ja', frafalt: 'frafaller' }[b.resultat!] })];
        return [
          u({ hva: 'svarer', om: beloepet(b.gjelder!), svar: b.tall }),
          ...(b.varselet && b.varselet !== 'taust' ? [u({ hva: 'svarer', om: { varsel: VARSELET }, svar: b.varselet === 'i tide' ? 'ja' : 'nei' })] : []),
        ];
      case 'aksept': {
        const svaret = med(b.gjelder);
        if (b.spor === 'forhold') return [u({ hva: 'godtar', om: { forholdet: svaret.gjelder }, svaret: b.gjelder })];
        return [
          u({ hva: 'godtar', om: beloepet(svaret.gjelder!), svaret: b.gjelder }),
          ...(valg.heleSvaret && svaret.varselet === 'for sent' ? [u({ hva: 'godtar', om: { varsel: VARSELET }, svaret: b.gjelder })] : []),
        ];
      }
    }
  });
}

export function modellen(brevene: readonly Brev[], valg: Parameters<typeof oversett>[1] & { regel?: (...a: any[]) => boolean } = {}): Lest {
  const s = gyldige(oversett(brevene, valg));
  const les = (u: any[]) => (valg.regel ? sak(u, valg.regel) : sak(u));
  const svar = les(s), kravene = s.filter((u: any) => u.hva === 'krever');
  const sporet = (spor: 'vederlag' | 'frist') => {
    const k = svar[spor];
    if (!k) return { krav: null, svart: null, enige: null, innsigelse: null };
    if (typeof k === 'string') return { krav: UKLART, svart: null, enige: null, innsigelse: null };
    const post = kravene.find((u: any) => u.versjon === k.versjon).poster[0];
    // Uten varslene er `oppgitt` beløpet byggherren sier når alle varslene kom i tide.
    const hvisITide = posten(s, k.versjon, { ...post, varsler: [] }).oppgitt;
    return { krav: k.versjon, svart: hvisITide.length > 1 ? (UKLART as any) : (hvisITide[0] ?? null), enige: k.avklart, innsigelse: posten(s, k.versjon, post).innsigelser[VARSELET]?.status ?? null };
  };
  const { innsigelse: _, ...vederlag } = sporet('vederlag');
  const { innsigelse, ...frist } = sporet('frist');
  const f = svar.forholdet as string;
  const paaberopt = s.filter((u: any) => u.hva === 'påberoper');
  const siste = paaberopt.filter((u: any) => u.dag === Math.max(...paaberopt.map((x: any) => x.dag)));
  // Et krav er falt bort når det ikke står, selv om det var det eneste i sporet.
  const alene = (k: any) => les(s.filter((u: any) => u.hva !== 'krever' || u.spor !== k.spor || u === k))[k.spor];
  return {
    vederlag, frist, innsigelse,
    forhold: {
      // To påberopelser fra samme dag sier det samme i modellen, så ingen av dem er «den siste».
      krav: siste.length > 1 ? UKLART : siste[0].versjon,
      svar: f === 'venter på svar' ? null : f === 'enige om avslaget' ? 'avslått' : f,
      avslagetGodtatt: f === 'enige om avslaget',
    },
    bortfalt: kravene.filter((k: any) => alene(k) === null).map((k: any) => k.versjon).sort(),
  };
}

/** Fasiten i målingen, i det samme formatet. */
export function maalingen(brevene: readonly Brev[]): Lest & { aapent: string[] } {
  const f = fasiten(brevene);
  const kort = ({ krav, svart, enige }: any) => ({ krav, svart, enige });
  const krav = new Set(brevene.filter((b) => b.art === 'krav').map((b) => b.navn));
  const omVarselet = [...brevene].sort((a, b) => a.dag - b.dag).filter((b) => b.varselet && b.varselet !== 'taust').at(-1)?.varselet;
  return {
    vederlag: kort(f.vederlag), frist: kort(f.frist), forhold: f.forhold,
    innsigelse: f.frist.krav && omVarselet === 'for sent' ? 'åpen' : null,
    bortfalt: f.bortfalt.filter((n: string) => krav.has(n)), aapent: f.aapent,
  };
}
export const FELT = ['vederlag.krav', 'vederlag.svart', 'vederlag.enige', 'frist.krav', 'frist.svart', 'frist.enige', 'innsigelse', 'bortfalt', 'forhold.krav', 'forhold.svar', 'forhold.avslagetGodtatt'] as const;
export const felt = (x: any, f: string) => f.split('.').reduce((v, n) => v?.[n], x);
export const ulike = (a: Lest, b: Lest) => FELT.filter((f) => JSON.stringify(felt(a, f)) !== JSON.stringify(felt(b, f)));

/** Alle forløpene opp til en lengde, der hvert brev har sin egen dag. */
export function forloepene(lengde: number, spor: 'vederlag' | 'frist', b: Brev[] = []): Brev[][] {
  return [...(b.length ? [b] : []), ...(b.length < lengde ? neste(b, spor).flatMap((x) => forloepene(lengde, spor, [...b, x])) : [])];
}
function neste(b: Brev[], spor: 'vederlag' | 'frist'): Brev[] {
  const dag = 3 + b.length, alle = [START as Brev, ...b], ut: Partial<Brev>[] = [];
  const S = (x: Partial<Brev>) => ut.push(x);
  S({ art: 'påberopelse', spor: 'forhold', gjelder: null });
  S({ art: 'krav', spor, gjelder: null, tall: 100 + dag });
  for (const x of alle) {
    if (x.art === 'påberopelse') for (const resultat of ['avslått', 'godkjent'] as const) S({ art: 'svar', spor: 'forhold', gjelder: x.navn, resultat });
    if (x.art === 'krav') {
      for (const varselet of spor === 'frist' ? (['for sent', 'i tide', 'taust'] as const) : [undefined]) {
        S({ art: 'svar', spor, gjelder: x.navn, tall: 20 + dag, ...(varselet ? { varselet } : {}) });
        if (!varselet || varselet === 'taust') S({ art: 'svar', spor, gjelder: x.navn, tall: x.tall, ...(varselet ? { varselet } : {}) });
      }
      S({ art: 'trekk', spor, gjelder: x.navn });
    }
    if (x.art === 'svar' && (x.spor !== 'forhold' || x.resultat === 'avslått')) S({ art: 'aksept', spor: x.spor, gjelder: x.navn });
  }
  return ut.map((x) => ({ ...x, dag, navn: `${{ påberopelse: 'P', krav: 'K', svar: x.spor === 'forhold' ? (x.resultat === 'avslått' ? 'NEI' : 'JA') : 'S', aksept: 'G', trekk: 'T' }[x.art!]}${dag}`, part: x.art === 'svar' ? 'BH' : 'TE', utenfor: x.art !== 'trekk' }) as Brev);
}

/**
 * OV-U146 punkt 1 lest etter dagen brevene ble sendt: Har byggherren svart på kravet etter godtakelsen, står det, og har de svart på
 * forholdet, faller ingen krav bort (SL-12, SL-25). Dagens vedtak gir dette når godtakelsen legges til sist.
 */
export const regelA = (s: any[], k: any, under: any, p: any): boolean => {
  if (!frafaltDa(s, k, under, p)) return false;
  const oppgittDa = oppgitt(s).filter((o: any) => o.dag >= k.dag);
  return oppgittDa.some((o: any) => o.trekk || !s.some((u) => u.hva === 'svarer' && u.dag > o.dag && ('forholdet' in u.om || u.om.versjon === k.versjon)));
};
/** Bare den andre halvdelen: Svaret på selve kravet holder det i live, og svaret på forholdet gjør det ikke. */
export const regelABareKravet = (s: any[], k: any, under: any, p: any): boolean => {
  if (!frafaltDa(s, k, under, p)) return false;
  return oppgitt(s).filter((o: any) => o.dag >= k.dag).some((o: any) => o.trekk || !s.some((u) => u.hva === 'svarer' && u.dag > o.dag && u.om.versjon === k.versjon));
};

/** B: Kravet er falt bort når det var sendt da avslaget ble godtatt (`1abbfac`). */
export const regelB = (s: any[], k: any): boolean => oppgitt(s).some((o: any) => k.dag <= o.dag);
/** B′: Som B, men et beløp totalentreprenøren godtar senere, holder kravet i live (`bd75c36`). */
export const regelBMerket = (s: any[], k: any): boolean => oppgitt(s).some((o: any) => k.dag <= o.dag && (o.trekk || !s.some((g) => g.hva === 'godtar' && g.om.versjon === k.versjon && g.dag > o.dag)));
/** Om totalentreprenøren godtar et beløp etter at de godtok avslaget på forholdet. */
export const godtarEtterAvkallet = (b: readonly Brev[]) => b.some((g) => g.art === 'aksept' && g.spor === 'forhold' && b.some((x) => x.art === 'aksept' && x.spor !== 'forhold' && x.dag > g.dag));
/** … og de hadde godtatt et beløp før det også, så den gamle godtakelsen kan bli lest igjen. */
export const godtarFoerOgEtterAvkallet = (b: readonly Brev[]) => b.some((g) => g.art === 'aksept' && g.spor === 'forhold' && b.some((x) => x.art === 'aksept' && x.spor !== 'forhold' && x.dag > g.dag && b.some((y) => y.art === 'aksept' && y.spor === x.spor && y.dag < g.dag)));

/** Den nye B (`36c9b66`) med ett vilkår til: Godtakelsen av et beløp holder kravet i live bare når byggherren svarte etter at avslaget var godtatt. */
export const regelBNyttSvar = (s: any[], k: any, under: any, p: any): boolean =>
  frafaltDa(s, k, under, p) || oppgitt(s).some((o: any) => k.dag <= o.dag && !s.some((g) => g.hva === 'godtar' && g.dag > o.dag && g.om.versjon === k.versjon && s.some((x) => x.hva === 'svarer' && x.brev === g.svaret && x.dag > o.dag)));

/** Hvorfor fasiten i målingen og modellen gir ulikt svar. Den første som passer. */
export function grunnen(b: Brev[]): string {
  const med = (n: string | null) => [START as Brev, ...b].find((x) => x.navn === n)!;
  const dag = (n: string | null) => med(n).dag;
  if (b.some((t) => t.art === 'trekk' && b.some((k) => k.art === 'krav' && k.spor === t.spor && k.dag < t.dag && k.navn !== t.gjelder))) return 'trekk når kravet har flere versjoner';
  const g = b.filter((x) => x.art === 'aksept' && x.spor === 'forhold');
  if (g.some((x) => b.some((p) => p.art === 'påberopelse' && p.dag < x.dag && p.dag > dag(med(x.gjelder).gjelder)))) return 'avslaget godtas etter en ny versjon av påberopelsen (KA-U92)';
  if (g.some((x) => b.some((s) => s.art === 'svar' && s.gjelder === med(x.gjelder).gjelder && s.dag < x.dag && s.dag > dag(x.gjelder)))) return 'godtakelsen gjelder et avslag byggherren har gjentatt (OV-U123 punkt 16)';
  if (g.some((x) => b.some((s) => s.art === 'svar' && s.spor === 'forhold' && s.resultat === 'avslått' && s.dag > x.dag))) return 'et nytt avslag etter godtakelsen (SL-37)';
  return 'annet';
}
