import type { Hjemmel } from '../typer.ts';

/** «1 dag», «12 dager». Brevteksten og meldingen om en senket revisjon bruker samme ord (#628). */
export const dager = (n: number) => `${n} ${n === 1 ? 'dag' : 'dager'}`;

/** Betegnelsene i rekkefølge, med «og» før den siste. */
export const opplistet = (a: string[]) =>
  a.length > 1 ? `${a.slice(0, -1).join(', ')} og ${a.at(-1)}` : a[0];

export const VARSELET_ETTER_33_4 = 'varselet etter punkt 33.4';

/** Navnet lagslinjen gir innsigelsen mot et varsel (LV-U79, LV-U34). */
export const varselinnsigelse = (hjemmel: string, post?: string) =>
  `innsigelsen mot varselet etter punkt ${hjemmel}${post ? ` for ${post}` : ''}`;

/** Det byggherren gjør gjeldende kom for sent, i kortform av `VARSELET` i brevteksten (LV-U4 punkt 5). */
export const SENT_I_LINJEN: Record<Hjemmel, string> = {
  '32.2': 'varselet etter punkt 32.2',
  '33.4': VARSELET_ETTER_33_4,
  '33.6.2': 'svaret på forespørselen etter punkt 33.6.2',
  '34.1.2': 'varselet etter punkt 34.1.2',
  '34.1.3': 'varselet etter punkt 34.1.3',
  '34.3.3': 'varselet etter punkt 34.3.3',
  '34.4': 'varselet etter punkt 34.4',
};
