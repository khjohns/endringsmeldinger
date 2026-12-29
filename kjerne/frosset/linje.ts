/**
 * Linjen for byggherrens standpunkt i beslutningsgrunnlaget (MM-U9), med leddene i sporet.
 */

import { laget, type Svarinnhold } from './byggeklosser.ts';
import { LINJEN_I_FRISTEN } from '../spor/frist/tekst.ts';
import { iLagene } from './tekst.ts';
import { LINJENS_ORDLYD, medHardeMellomrom } from './ordlyd.ts';
import { type Krav, type Standpunktsvirkning, type Virkning } from '../typer.ts';

/** Fristens beslutningslinje i journalen, med lagene fra forholdet (#3629). */
export function beslutningslinje(
  svar: Svarinnhold,
  v: Standpunktsvirkning[],
  paaberopelse: Krav | null | undefined,
  forskyvning: number,
  kravet: Krav | null | undefined
): string {
  const linje = LINJEN_I_FRISTEN;
  const grunntekst: Record<string, string> = linje.grunner(svar, paaberopelse, kravet);
  const virkninger = new Map(v.map((p) => [p.standpunkt, p.virkning]));
  const grunner = svar.standpunkter.flatMap((s): Linjeledd[] => {
    const virkning = virkninger.get(s.id);
    if (typeof virkning !== 'number') return [];
    const tekst =
      s.art === 'rettidighet'
        ? !s.iTide && (s.hjemmel === '33.4' || s.hjemmel === '33.6.2')
          ? LINJENS_ORDLYD.sent(s.hjemmel, s.mener)
          : undefined
        : grunntekst[s.art];
    return tekst === undefined ? [] : [{ tekst, virkning }];
  });
  const sine = linje.ledd(svar, v, kravet);
  // OV-U32, OV-U33: etiketten følger det fryste laget, én gang for hvert lag og bare når svaret
  // har mer enn ett lag. Et upåvirket standpunkt står uten etikett. Som i brevteksten.
  const plass = ({ virkning }: { virkning: Virkning }) => {
    const lag = laget(virkning);
    return lag === null ? null : lag + forskyvning;
  };
  const ledd = iLagene([...grunner, ...sine], plass, forskyvning + 1);
  const ordnet = ledd.some((l) => (plass(l) ?? 0) > 1);
  const merket = new Set<number>();
  const etikettert = (l: (typeof ledd)[number]) => {
    const lag = plass(l);
    if (!ordnet || lag === null || merket.has(lag)) return l.tekst;
    merket.add(lag);
    return LINJENS_ORDLYD.etikettert(lag, l.tekst);
  };
  return medHardeMellomrom(LINJENS_ORDLYD.linje(ledd.map(etikettert)));
}

/** Et ledd i linjen for byggherrens standpunkt, med virkningen som gir laget. */
export interface Linjeledd {
  tekst: string;
  virkning: Virkning;
}

/** Leddene i fristens beslutningslinje. */
export interface Sporslinje {
  /**
   * Grunnene i sporet ut over rettidigheten, per art, når standpunktet har et lag. `kravet` er
   * kravet svaret gjelder.
   */
  grunner(
    svar: Svarinnhold,
    paaberopelse: Krav | null | undefined,
    kravet: Krav | null | undefined
  ): Record<string, string>;
  ledd(svar: Svarinnhold, v: Standpunktsvirkning[], kravet: Krav | null | undefined): Linjeledd[];
}
