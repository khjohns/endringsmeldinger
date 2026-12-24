/**
 * PRØVE (#3425), ikke produksjonskode: journalen i den rekkefølgen brevene ble sendt.
 * `MODUS`: `av` er dagens kjerne, `sortert` bytter bare rekkefølgen, og `relasjoner` leser også
 * `erstatter` og `paaberopelse` på nytt av saken før brevet. `toklokker` kontrollerer i tillegg brevene
 * i den rekkefølgen de ble lagt til, som i dag, og leser betydningen i den rekkefølgen de ble sendt.
 * `nylest` regner i tillegg vurderingen i et svar lagt til på nytt, i stedet for å lese den som ble frosset.
 * `dagen` prøver i tillegg et brev som legges til, mot saken slik den sto dagen det ble sendt, og har ingen
 * kontroll i journalens rekkefølge.
 */
import { dagenSendt, erRegistrert } from '../format/leser.ts';
import { beslutningsgrunnlag } from '../frosset/frysing.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import { lagFraForholdet } from '../spor/forhold/frysing.ts';
import type { Dokument, Domenehendelse, Spor, Svar } from '../typer.ts';
import { svaretPaaForholdetPaaDagen } from './gjeldende.ts';
import { innsigelseneISporene } from './innsigelser.ts';
import { sakenPaaDagen } from './rettingen.ts';
import type { Utledning } from './typer.ts';
import { paaberopesPaaNytt } from './bortfallet.ts';

export type Modus = 'av' | 'sortert' | 'relasjoner' | 'toklokker' | 'nylest' | 'dagen';
const valg = globalThis as unknown as {
  process?: { env: Record<string, string | undefined> };
  KJERNEMODUS?: Modus;
};
let overstyrt: Modus | null = null;
/** Kjører `f` i modusen `m`. */
export function iModus<T>(m: Modus, f: () => T): T {
  const foer = overstyrt;
  overstyrt = m;
  try {
    return f();
  } finally {
    overstyrt = foer;
  }
}
export const modus = (): Modus =>
  overstyrt ?? valg.KJERNEMODUS ?? ((valg.process?.env['KJERNEMODUS'] ?? 'av') as Modus);

/** Dagen dokumentet ble sendt. Uten utsagn (dokumentasjon, retting av den) er det dagen det ble lagt til. */
function dagen(d: Dokument): string {
  const forste = d.krav[0] ?? d.svar[0] ?? d.utsagn[0];
  return (forste && dagenSendt({ id: forste.id, dokument: d.id }, d)) || d.registrert.slice(0, 10);
}

/** Samme dag: rekkefølgen i journalen. En rad uten dato (saken, endringsordren) beholder plassen. */
export function etterDagen(journal: Domenehendelse[]): Domenehendelse[] {
  if (modus() === 'av') return journal;
  let sist = '';
  const rader = journal.map((h, i) => {
    const dag = h.art === 'dokument' ? dagen(h.dokument) : sist;
    if (dag > sist) sist = dag;
    return { h, i, dag };
  });
  const sortert = rader.sort((a, b) => a.dag.localeCompare(b.dag) || a.i - b.i).map((x) => x.h);
  const versjoner = journal.map((h) => h.versjon);
  return sortert.map((h, i) => (h.versjon === versjoner[i] ? h : { ...h, versjon: versjoner[i]! }));
}

export const toKlokker = () => ['toklokker', 'nylest', 'dagen'].includes(modus());
export const leserRelasjonene = () => modus() === 'relasjoner' || toKlokker();

/** Vurderingen av svarene i et brev lagt til, som `frysSvarene` i skrivingen, av saken før brevet. */
export function medNyVurdering(d: Dokument, foer: Utledning, regler: Regelsett): Dokument {
  if (!['nylest', 'dagen'].includes(modus()) || !d.svar.length || !erRegistrert(d.opplysninger))
    return d;
  const p = sakenPaaDagen(foer, dagen(d));
  const kravet = (spor: Spor, id: string | null) =>
    [foer.spor[spor], foer.bortfalt[spor]]
      .flatMap((x) => [...x.krav, ...x.kravUtenforRekken])
      .find((k) => k.id === id);
  const innsigelser = innsigelseneISporene(p, d.svar);
  const g = d.svar.find((s) => s.spor === 'forhold');
  const vurder = (s: Svar, forskyvning: number): Svar => {
    const paaberopelse = kravet('forhold', s.spor === 'forhold' ? s.gjelder : s.paaberopelse);
    const krav = kravet(s.spor, s.gjelder);
    return {
      ...s,
      beslutningsgrunnlag: beslutningsgrunnlag(
        s,
        paaberopelse,
        regler,
        forskyvning,
        krav,
        innsigelser,
        true
      ),
    };
  };
  const nyG = g && vurder(g, 0);
  return {
    ...d,
    svar: d.svar.map((s) => {
      if (s === g) return nyG!;
      const f = nyG ?? svaretPaaForholdetPaaDagen(p, kravet('forhold', s.paaberopelse));
      return vurder(s, f ? lagFraForholdet(f, f.beslutningsgrunnlag) : 0);
    }),
  };
}

/** Relasjonene leses av saken før brevet, og ikke av det som sto da brevet ble lagt til. */
export function medRelasjonene(d: Dokument, foer: Utledning): Dokument {
  const { forhold } = foer.spor;
  const dag = (id: string) => dagenSendt({ id, dokument: d.id }, d);
  const forrige = new Map<string, string>();
  return {
    ...d,
    krav: d.krav.map((k) => {
      const paaNytt = k.spor === 'forhold' && paaberopesPaaNytt({ saken: foer, dag: dag(k.id) });
      return { ...k, erstatter: paaNytt ? null : (foer.spor[k.spor].gjeldendeKrav?.id ?? null) };
    }),
    svar: d.svar.map((s) => {
      if (s.bareVarselet) return s;
      const paa = foer.spor[s.spor].svar.filter((x) => x.gjelder === s.gjelder);
      const erstattet = new Set(paa.map((x) => x.erstatter));
      const siste = paa.filter((x) => !erstattet.has(x.id)).at(-1);
      const varsel = foer.elementer[s.gjelder]?.art === 'varsel';
      return {
        ...s,
        erstatter: varsel ? s.erstatter : (siste?.id ?? forrige.get(s.gjelder) ?? null),
        paaberopelse:
          s.paaberopelse === null ? null : (forhold.gjeldendeKrav?.id ?? s.paaberopelse),
      };
    }),
  };
}

/** Radene som var sendt til og med dagen `dag`, i journalens rekkefølge. */
export function sendtTilOgMed(journal: Domenehendelse[], dag: string): Domenehendelse[] {
  return journal.filter(
    (h) => h.art !== 'henvisning' && (h.art !== 'dokument' || dagen(h.dokument) <= dag)
  );
}
