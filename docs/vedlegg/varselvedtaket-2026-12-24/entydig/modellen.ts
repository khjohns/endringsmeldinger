// Oversetter forløpene i `format.ts` til utsagnene i `utsagn.ts` og svaret fra `saken.ts` tilbake (#3462). Reglene står i `saken.ts`.
import { type Forloep, type Leser, type Svar, UAVKLART, type Varsel } from './format.ts';
import { gyldige, kravet, posten, spoer, stryk } from './saken.ts';
import type { Post, Sagt, Utsagn } from './utsagn.ts';

export function somUtsagn(f: Forloep): Utsagn[] {
  // Formatet begynner etter at forholdet er påberopt.
  const paaberopelser = [{ versjon: 'X0', dag: 0 }, ...f.brev.filter((b) => b.utsagn.some((u) => u.hva === 'påberoper på nytt')).map((b) => ({ versjon: `X${b.id}`, dag: b.dag }))];
  const sist = (til: number) => paaberopelser.filter((x) => x.dag <= til).reduce((a, b) => (b.dag >= a.dag ? b : a)).versjon;
  const beloepene = (id: string) => f.brev.filter((b) => b.id === id).flatMap((b) => b.utsagn.flatMap((u) => (u.hva === 'svarer på beløpet' ? svarene(u) : [])));
  const svarene = (u: Extract<Forloep['brev'][number]['utsagn'][number], { hva: 'svarer på beløpet' }>) => [
    ...Object.entries(u.beloep).map(([post, svar]) => ({ om: { versjon: u.versjon, post, forutsetter: [] as Varsel[] }, svar })),
    // Sier svaret ikke hvilke innsigelser beløpet forutsetter, er det ikke et svar på et av spørsmålene.
    ...Object.entries(u.hvisForSent ?? {}).flatMap(([post, svar]) => (u.forutsetter?.[post]?.length ? [{ om: { versjon: u.versjon, post, forutsetter: u.forutsetter[post] }, svar }] : [])),
  ];
  const ut: Utsagn[] = [{ hva: 'påberoper', versjon: 'X0', fra: 'TE', dag: 0, brev: 'X0' }];
  for (const b of f.brev) for (const u of b.utsagn) {
    const sagt = ((): Sagt[] => {
      switch (u.hva) {
        case 'krever': return [{ hva: 'krever', spor: 'vederlag', versjon: u.versjon, poster: u.poster.map((p): Post => ({ id: p.id, krevd: p.beloep, varsler: [
          ...(p.varsler ?? []),
          // Viser kravet ikke til et varsel etter bestemmelsen, er det selv varselet (punkt 2). Dagene i hver versjon er et eget varsel (33.6.1).
          ...((p.varsler ?? []).some((v) => v.startsWith(`${p.punkt}:`)) ? [] : [`${p.punkt}:${u.versjon}` as Varsel]), ...(p.punkt === '33.4' ? [`33.6.1:${u.versjon}` as Varsel] : []),
        ] })) }];
        case 'trekker kravet': return [{ hva: 'trekker', versjon: u.versjon }];
        // Trekket kom før en ny påberopelse fra samme dag.
        case 'trekker påberopelsen': return [{ hva: 'trekker', versjon: sist(b.dag - 1) }];
        case 'påberoper på nytt': return [{ hva: 'påberoper', versjon: `X${b.id}` }];
        case 'retter datoen': return [{ hva: 'retter datoen', varselbrev: u.brev }];
        case 'godtar beløpet': return beloepene(u.svar).filter((x) => u.poster?.includes(x.om.post) ?? true).map((x) => ({ hva: 'godtar', om: x.om, svaret: u.svar }));
        case 'godtar innsigelsen': return (u.poster ?? [undefined]).map((post) => ({ hva: 'godtar', om: { varsel: u.varsel, ...(post ? { post } : {}) }, ...(u.svar ? { svaret: u.svar } : {}) }));
        case 'godtar avslaget på forholdet': return [{ hva: 'godtar', om: { forholdet: sist(b.dag) } }];
        case 'om varselet': return (u.poster ?? [undefined]).map((post) => ({ hva: 'svarer', om: { varsel: u.varsel, ...(post ? { post } : {}) }, svar: u.sier === 'i tide' ? 'ja' : 'nei' }));
        case 'svarer på beløpet': return svarene(u).map((x) => ({ hva: 'svarer', ...x }));
        case 'avslår forholdet': return [{ hva: 'svarer', om: { forholdet: sist(b.dag) }, svar: 'nei' }];
        case 'gir endringsordre': return [{ hva: 'gir endringsordre' }];
        case 'innsigelsen kom for sent': return [];
      }
    })();
    ut.push(...sagt.map((x) => ({ ...x, fra: b.fra, dag: b.dag, brev: b.id }) as Utsagn));
  }
  return ut;
}

export function les(f: Forloep): Svar {
  const alle = gyldige(somUtsagn(f)), s = stryk(alle), k = kravet(s, 'vederlag'), endringsordre = s.some((u) => u.hva === 'gir endringsordre');
  if (!k || k === UAVKLART) return { krav: k, poster: {}, sum: 0, endringsordre };
  const naa = k.poster.map((p) => [p, posten(s, k.versjon, p)] as const);
  // Formatet har bare faste summer og dager.
  const tall = (x: unknown) => x as number | null;
  return {
    krav: k.versjon, endringsordre, sum: naa.reduce((x, [, p]) => x + (tall(p.avklart) ?? 0), 0),
    poster: Object.fromEntries(naa.map(([p, { innsigelser, enigeHvisITide, avklart, oppgitt }]) => [p.id, { innsigelser, spoersmaal: spoer(alle, k, p), enigeHvisITide: tall(enigeHvisITide), oppgitt: oppgitt as number[], avklart: tall(avklart) }])),
  };
}
export const hull: Leser['hull'] = [];
