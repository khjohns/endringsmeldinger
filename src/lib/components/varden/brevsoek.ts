import { soekbareDeler } from './blanketten';
import type { Brevet } from './lesing';
import { TRAADEN } from './tekster/traaden';

/** `vedlegg` når treffet står i et filnavn, som en lukket rad ikke viser. */
export type Utdrag = { foer: string; ord: string; etter: string; vedlegg?: true };

/**
 * Treffet i ett brev. `tittel` er tittelen delt rundt ordet, og da står ingen utdragslinje.
 * `utdrag` er linja under tittelen, fra én tekstdel eller ett filnavn (#3088).
 */
export type Treffet = { tittel?: Utdrag; utdrag?: Utdrag };

const delt = (tekst: string, funnet: RegExpExecArray): Utdrag => ({
  foer: tekst.slice(0, funnet.index),
  ord: funnet[0],
  etter: tekst.slice(funnet.index + funnet[0].length),
});

/**
 * Søker i tittelen, i de frosne avsnittene (MM-U50), i filnavnene og i feltene som identifiserer
 * brevet i tråden. Et treff i tittelen markeres der. Ellers hentes utdraget fra den første
 * tekstdelen med treff, aldri fra to deler eller sammen med et filnavn (#3088).
 */
export function finnBrev(
  brev: readonly Brevet[],
  soek: string,
  tittel: (b: Brevet) => string = TRAADEN.hva
) {
  const ord = soek.trim();
  const treff = new Map<string, Treffet>();
  if (!ord) return treff;
  const moenster = new RegExp(ord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'iu');
  for (const b of brev) {
    const t = tittel(b);
    const iTittelen = moenster.exec(t);
    if (iTittelen) {
      treff.set(b.id, { tittel: delt(t, iTittelen) });
      continue;
    }
    const delene = (b.avsnitt ?? [])
      .flatMap((a) => [a.overskrift, ...soekbareDeler(a)])
      .map((x) => (x ?? '').replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    const iTeksten = delene
      .map((tekst) => ({ tekst, funnet: moenster.exec(tekst) }))
      .find((x) => x.funnet);
    if (iTeksten?.funnet) {
      const { tekst, funnet } = iTeksten;
      const start = funnet.index;
      const slutt = start + funnet[0].length;
      const foer = Math.max(0, start - 30);
      const etter = Math.min(tekst.length, slutt + 40);
      treff.set(b.id, {
        utdrag: {
          foer: (foer ? '… ' : '') + tekst.slice(foer, start),
          ord: funnet[0],
          etter: tekst.slice(slutt, etter) + (etter < tekst.length ? ' …' : ''),
        },
      });
      continue;
    }
    const iFil = [b, ...b.ogsaaLagtTil]
      .flatMap((r) => r.vedlegg)
      .map((v) => ({ navn: v.filnavn, funnet: moenster.exec(v.filnavn) }))
      .find((f) => f.funnet);
    if (iFil?.funnet) {
      treff.set(b.id, { utdrag: { ...delt(iFil.navn, iFil.funnet), vedlegg: true } });
      continue;
    }
    // Et treff som går over to tekstdeler, teller, men har ikke noe utdrag fra én del.
    if (moenster.test(delene.join(' '))) {
      treff.set(b.id, {});
      continue;
    }
    const feltene = [
      b.brevtittel ?? '',
      b.nummer === null ? '' : TRAADEN.nummer(b.nummer),
      b.merking ?? '',
    ];
    if (feltene.some((felt) => moenster.test(felt))) treff.set(b.id, {});
  }
  return treff;
}
