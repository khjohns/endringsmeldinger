/**
 * Ordene brevteksten deler med linjen for byggherrens standpunkt og visningen: beløp og dager
 * med ordene i brevet, og ordningen av leddene etter laget. Linjen står i `frosset/linje.ts`.
 */

import { beloep } from '../regler/beloep.ts';
import type { Avsnitt, Avsnittsdel, Hjemmel, Korrespondansetype, Sakskode } from '../typer.ts';

/**
 * Typen korrespondanse i ubestemt og bestemt form (OV-U79): brevet omtaler den med den ubestemte
 * (LV-U45), og Varden leser begge herfra (kravet 6917380675 i #807).
 */
export const KORRESPONDANSETYPEN: Record<
  Korrespondansetype,
  { ubestemt: string; bestemt: string }
> = {
  brev: { ubestemt: 'brev', bestemt: 'brevet' },
  e_post: { ubestemt: 'e-post', bestemt: 'e-posten' },
  moetereferat: { ubestemt: 'møtereferat', bestemt: 'møtereferatet' },
  // Arbeidsvalget 1 A 16.11 i #807: «dokument» gjelder både et notat og et annet dokument.
  notat: { ubestemt: 'dokument', bestemt: 'dokumentet' },
};

/** Hardt mellomrom etter «punkt», «pkt.» og «kl.» foran et tall (svaret 16.11 i #2049). */
export const medHardeMellomrom = (tekst: string): string =>
  tekst.replace(/(?<!\p{L})([Pp]unkt|[Pp]kt\.|[Kk]l\.) (?=\d)/gu, '$1\u00a0');

/** Kroner med mellomrom mellom tusener og øre bare når de finnes: «150 000 kr». */
export function kroner(n: number): string {
  // Avrundet til hele øre som reglene runder (`beloep`), ikke som flyttallet.
  const i = beloep(n)!;
  const abs = i < 0n ? -i : i;
  const gruppert = String(abs / 100n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  const oere = String(abs % 100n).padStart(2, '0');
  return `${i < 0n ? '−' : ''}${gruppert}${oere === '00' ? '' : `,${oere}`}\u00a0kr`;
}

/** «1 dag», «12 dager». Brevteksten og meldingen om en senket revisjon bruker samme ord (#628). */
export const dager = (n: number) => `${n} ${n === 1 ? 'dag' : 'dager'}`;

/** Det byggherren gjør gjeldende kom for sent, i kortform av `VARSELET` i brevteksten (LV-U4 punkt 5). */
export const SENT_I_LINJEN: Record<Hjemmel, string> = {
  '32.2': 'varselet etter punkt 32.2',
  '33.4': 'varselet etter punkt 33.4',
  '33.6.2': 'svaret på forespørselen etter punkt 33.6.2',
  '34.1.2': 'varselet etter punkt 34.1.2',
  '34.1.3': 'varselet etter punkt 34.1.3',
  '34.3.3': 'varselet etter punkt 34.3.3',
  '34.4': 'varselet etter punkt 34.4',
};

/**
 * Leddene ordnet etter laget, så standpunktene i samme lag står under én etikett (OV-U32). Et
 * ledd uten lag står med sporets første lag, `foerste`, og aldri under en senere etikett
 * (OV-U33; spørsmål 8 i spørsmålsfila for #1663, 09.11). Ellers beholdes rekkefølgen.
 */
export function iLagene<T>(ledd: T[], plass: (l: T) => number | null, foerste: number): T[] {
  return ledd
    .map((l) => ({ l, k: plass(l) ?? foerste }))
    .sort((a, b) => a.k - b.k)
    .map(({ l }) => l);
}

/** Sakens kode slik brevene omtaler saken, uten utfylling: «KOE-17» (LV-U44, LV-U45). */
export const sakensKode = (s: Sakskode): string => `${s.kode.toUpperCase()}-${s.loepenummer}`;

/**
 * Lagslinjen i byggherrens svar (LV-U34, LV-U40): etiketten, eventuelt med innsigelsene laget
 * bygger på. Visningen og PDF-en viser den for seg.
 */
export const erLagslinje = (avsnitt: string): boolean =>
  /^(Prinsipalt|Subsidiært|Videre subsidiært)(, hvis .+ fører frem)?$/.test(avsnitt);

/** Navnet lagslinjen gir innsigelsen et lag bygger på, etter hva den gjelder (LV-U79, LV-U34). */
export const INNSIGELSEN_MOT = {
  forholdet: 'innsigelsen mot forholdet',
  varselet: (hjemmel: string, post?: string) =>
    `innsigelsen mot varselet etter punkt ${hjemmel}${post ? ` for ${post}` : ''}`,
  forespoerselssvaret: 'innsigelsen mot svaret på forespørselen etter punkt 33.6.2',
  spesifiseringen: 'innsigelsen mot spesifiseringen etter punkt 33.6.1',
  // LV-U79: navnet dekker begge alternativene i standpunktet (KA-U81).
  hindringen: 'innsigelsen mot hindringen og årsaken til den',
  beregningsregelen: (post: string) => `innsigelsen mot beregningsregelen for ${post}`,
  tilbudet: (post: string) => `innsigelsen mot tilbudet for ${post}`,
} as const;

/**
 * Vilkåret i lagslinjen (LV-U79, LV-U34): innsigelsene i det nærmeste laget foran som rammer
 * standpunktet, med «heller ikke» når standpunktet står i tredje lag eller senere.
 */
export function vilkaaretILagslinjen(innsigelsene: readonly string[], hellerIkke: boolean): string {
  const [foerste, ...resten] = innsigelsene;
  if (foerste === undefined) throw new Error('vilkåret i lagslinjen har ingen innsigelse');
  const eller = resten.length
    ? `${[foerste, ...resten.slice(0, -1)].join(', ')} eller ${resten.at(-1)}`
    : foerste;
  if (hellerIkke) return `hvis heller ikke ${eller} fører frem`;
  return resten.length ? `hvis verken ${eller} fører frem` : `hvis ${foerste} ikke fører frem`;
}

/** Punktet med innledningen i svaret, først i brevet og uten overskrift. */
export const INNLEDNINGEN = 'innledning';

/** Punktet med oversiktstabellen i svaret (OV-U73). Cellene står adskilt med tabulator. */
export const OVERSIKTEN = 'oversikt';

/** Punktet med forbeholdet i svaret etter GR-U34, sist i svaret. */
export const FORBEHOLDET = 'forbehold';

/** U-6 i BF-37: punktet for hvert varsel i et brev med flere varsler. */
export const VARSELPUNKTET = 'varsel';

/**
 * Punktet med forholdet i svaret på vederlaget og fristen: det første laget når forholdet er
 * avslått eller varselet etter punkt 32.2 er påberopt for sent (OV-U32, LV-U34).
 */
export const FORHOLDET = 'forholdet';

/** Radene og cellene i oversiktstabellen; den første raden er kolonnene, den siste summen. */
export const cellene = (tabell: string): string[][] =>
  tabell.split('\n').map((rad) => rad.split('\t'));

/** Oversiktstabellen i avsnittet for punktet `OVERSIKTEN`, under overskriften. */
export const tabellenIAvsnittet = (
  a: Pick<Avsnitt, 'laast' | 'overskrift' | 'oppbygning'>
): string[][] =>
  a.oppbygning?.art === 'tabell'
    ? a.oppbygning.rader
    : cellene(a.laast.slice(a.overskrift?.length ?? 0).trimStart());

export const tekstenIDelen = (del: Avsnittsdel): string =>
  del.art === 'tekst'
    ? del.tekst
    : (del.art === 'lagslinje' ? del.etikett : del.betegnelse) + (del.fortsettelse ?? '');

/** Den låste teksten i den lagrede inndelingen, med skilletegnene PDF-en bruker. */
export function laastMedOppbygning(
  a: Pick<Avsnitt, 'overskrift' | 'oppbygning'>
): string | undefined {
  const oppbygning = a.oppbygning;
  if (oppbygning === undefined) return undefined;
  const deler =
    oppbygning.art === 'tabell'
      ? [oppbygning.rader.map((rad) => rad.join('\t')).join('\n')]
      : (oppbygning.deler ?? []).map(tekstenIDelen);
  return (a.overskrift === undefined ? deler : [a.overskrift, ...deler]).join('\n\n');
}

/** Radene for postene i tabellen, i rekkefølgen i `Avsnitt.poster` (svaret 16.11 i #1997). */
export const postradene = (tabell: string[][]): string[][] => tabell.slice(1, -1);

/** Et punkt for en kravpost har kravpostens faste betegnelse som navn (KA-U53). */
export const erKravpostpunkt = (punkt: string | undefined): boolean =>
  punkt !== undefined && /^P[1-9]\d*$/.test(punkt);

/** Punktet med akseptfristen sist i svaret (HF-U23 punkt 2, arbeidsvalget 14.11 i #502). */
export const AKSEPTFRISTEN = 'akseptfrist';

/**
 * Punktene i svaret uten utdypning (LV-U71; forholdet etter #2145, LV-U41, MM-U50; akseptfristen
 * etter HF-U23 punkt 5; kravet LV-U75).
 */
export const UTEN_BEGRUNNELSE_I_SVARET: readonly string[] = [
  INNLEDNINGEN,
  OVERSIKTEN,
  FORHOLDET,
  AKSEPTFRISTEN,
];

// Forbeholdet har sitt eget felt i svaret.
const UTEN_BEGRUNNELSE = new Set([...UTEN_BEGRUNNELSE_I_SVARET, FORBEHOLDET]);

/** Et punkt i brevet som tar en begrunnelse (`punkteneMedBegrunnelse`). */
export interface PunktMedBegrunnelse {
  punkt: string;
  overskrift?: string;
  /** Avsnittet som navngir kravposten, først i et punkt for en kravpost (KA-U53). */
  kravpost?: string;
  /** Overskriften, eller det første avsnittet i et punkt uten overskrift. */
  foerstIPunktet: string;
}

/**
 * LV-U71: punktene i brevet som tar en begrunnelse, i brevets rekkefølge. Kravposten er avsnittet
 * brevteksten for vederlagskravet setter først i punktet for kravposten (`kravposttekst` i
 * `spor/vederlag/tekst.ts`). I byggherrens svar står kravposten i overskriften (LV-U78).
 */
export function punkteneMedBegrunnelse(avsnitt: readonly Avsnitt[]): PunktMedBegrunnelse[] {
  return avsnitt.flatMap((a) => {
    if (a.punkt === undefined || UTEN_BEGRUNNELSE.has(a.punkt)) return [];
    if (a.oppbygning?.art === 'avsnitt') {
      const foerste = a.oppbygning.deler?.[0];
      return [
        {
          punkt: a.punkt,
          ...(a.overskrift === undefined ? {} : { overskrift: a.overskrift }),
          ...(foerste?.art === 'kravpost' ? { kravpost: tekstenIDelen(foerste) } : {}),
          foerstIPunktet: a.overskrift ?? (foerste ? tekstenIDelen(foerste) : ''),
        },
      ];
    }
    const linjene = a.laast.split('\n\n');
    const foersteAvsnitt = a.overskrift === undefined ? linjene[0] : linjene[1];
    const kravpost =
      erKravpostpunkt(a.punkt) && foersteAvsnitt?.startsWith(`${a.punkt} `)
        ? foersteAvsnitt
        : undefined;
    return [
      {
        punkt: a.punkt,
        ...(a.overskrift === undefined ? {} : { overskrift: a.overskrift }),
        ...(kravpost === undefined ? {} : { kravpost }),
        foerstIPunktet: linjene[0]!,
      },
    ];
  });
}
