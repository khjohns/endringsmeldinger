/** Fristdelen av brevet i prøven (#3498), enklere enn vederlaget: én linje for hvert ledd. Prøvekode. */
import { felt, ledd, standpunktsledd } from '../frosset/blankettdeler.ts';
import { dager } from '../frosset/tekst.ts';
import type { Blankettledd, Blankettrute } from '../typer.ts';
import type { Fristkrav, Fristsvar, Innsigelse, OmDagene, Ingenting, Varsel } from './format.ts';
import { tallet } from './utfall.ts';

const antall = (n: number): Blankettledd => ({ art: 'dager', dager: n, tekst: dager(n) });
const grunnen = (v: Varsel | undefined) => (v && 'gjelder' in v ? (v.gjelder ?? '') : '');

/** «0 + 8 dager», med grunnen for hver del. */
const dagene = (g: OmDagene | Ingenting, k: Fristkrav): Blankettledd[] => [
  antall(tallet(g) ?? 0),
  ...('deler' in g
    ? ledd(
        ` (${g.deler
          .map((d) => `${d.dager} for ${grunnen(k.varsler?.find((v) => v.id === d.varsel))}`)
          .join(' og ')})`
      )
    : []),
];
const HVA: Partial<Record<Varsel['hjemmel'], string>> = {
  '33.4': 'varselet om fristforlengelse',
  '33.6.1': 'kravet om antall dager',
  '33.6.2': 'svaret på forespørselen',
};
const hjemmelen = (i: Innsigelse, k: Fristkrav) =>
  k.varsler!.find((v) => v.id === i.varsel)!.hjemmel;

export const fristkravet = (k: Fristkrav): Blankettrute[] => [
  felt(standpunktsledd('Totalentreprenøren krever fristforlengelse.')),
  ...k.poster.map((p) =>
    felt(
      [
        antall(p.dager),
        ...ledd(
          ...(p.svarte_dager ?? []).map(
            (d) =>
              `. ${dager(d.dager)} bygger på varselet om ${grunnen(k.varsler?.find((v) => v.id === d.varsel))}, som byggherren har bedt om dagene for`
          ),
          '.'
        ),
      ],
      p.frist.navn
    )
  ),
];

export const fristsvaret = (s: Fristsvar, k: Fristkrav): Blankettrute[] =>
  k.poster.flatMap((p): Blankettrute[] => {
    const t = s.poster.find((x) => x.post === p.id)!;
    return [
      ...(t.ledd ?? []).map((l) => {
        const h = hjemmelen(l.innsigelser[0], k);
        return felt(
          [
            ...standpunktsledd(
              `Byggherren gjør gjeldende at ${HVA[h]} ${l.innsigelser[0].mener === 'mangler' ? 'mangler' : 'kom for sent'}.`
            ),
            ...ledd(' Byggherren godkjenner da '),
            ...dagene(l.godkjenner, k),
            ...ledd('.'),
          ],
          p.frist.navn,
          `punkt ${h}`
        );
      }),
      felt(
        [...ledd('Byggherren godkjenner '), ...dagene(t.ellers, k), ...ledd('.')],
        p.frist.navn,
        t.ledd ? 'hvis ingen av innsigelsene fører frem' : undefined
      ),
    ];
  });
