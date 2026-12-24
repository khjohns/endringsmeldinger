/**
 * PRØVE (#3425), ikke produksjonskode. Hvordan kjernen leser brevene som er lagt til:
 *   av  dagens kjerne
 *   a   vurderingen av et svar som er lagt til, regnes på nytt av det som var sendt den dagen
 *   b   som a, og svar og aksepter som er lagt til, leses på plassen etter dagen de ble sendt
 *   c   brevet sier selv hvilket brev som erstattet det, og leses foran det. Vurderingen er frosset
 *   ca  c og a sammen
 *   d   som a, og alle brevene leses etter dagen de ble sendt
 * Et brev fra løsningen beholder alltid teksten og vurderingen det ble sendt med (MM-U50).
 */
import { dagenSendt, erRegistrert } from '../format/leser.ts';
import { beslutningsgrunnlag } from '../frosset/frysing.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import { lagFraForholdet } from '../spor/forhold/frysing.ts';
import { nyUtregningIFristen } from '../spor/frist/frysing.ts';
import {
  type Dokument, type Domenehendelse, erKravpostvarselhjemmel, erVarselhjemmel, type Krav, type Spor, type Svar,
} from '../typer.ts';
import { paaberopesPaaNytt } from './bortfallet.ts';
import { svaretPaaForholdetPaaDagen } from './gjeldende.ts';
import { innsigelseneISporene } from './innsigelser.ts';
import { sakenPaaDagen } from './rettingen.ts';
import type { Utledning } from './typer.ts';
import { varseletFoerBrevet } from './varslene.ts';

export type Modus = 'av' | 'a' | 'b' | 'c' | 'ca' | 'd';
const g = globalThis as unknown as { process: { env: Record<string, string | undefined> } };
export const modus = (): Modus => (g.process.env['KJERNEMODUS'] ?? 'av') as Modus;
export const flytter = () => ['b', 'c', 'ca', 'd'].includes(modus());
export const vurdererPaaNytt = () => ['a', 'b', 'ca', 'd'].includes(modus());

/** Kontrollene av brev fra løsningen som ikke holder i den nye rekkefølgen. De stopper ikke saken, men telles. */
export const talt = new Map<string, number>();
export const tell = (hva: string) => void talt.set(hva, (talt.get(hva) ?? 0) + 1);

/** c: dokumentet avsenderen sier erstattet brevet. `venter` gjelder brevet som er i ferd med å legges til. */
export const oppgitt = {
  erstattetAv: new Map<string, string>(),
  venter: null as string | null,
  /** Brevene som alt er lagt til, så `venter` bare gjelder det nye. */
  lagret: new Set<string>(),
};

/** Kravene i hele saken som ikke er lest ennå, for ID-ene til kravpostene og fristene (OV-U119). */
export const senere = { krav: [] as Krav[] };

const erLagtTil = (h: Domenehendelse): h is Extract<Domenehendelse, { art: 'dokument' }> =>
  h.art === 'dokument' && erRegistrert(h.dokument.opplysninger);

export function dagen(d: Dokument): string {
  const forste = d.krav[0] ?? d.svar[0] ?? d.utsagn[0];
  return (forste && dagenSendt({ id: forste.id, dokument: d.id }, d)) || d.registrert.slice(0, 10);
}
const erAksept = (d: Dokument) => d.utsagn.some((x) => x.art === 'aksept');

interface Nytt { dag: string; aksept: boolean; svar: boolean; gjelder: string | null }
/** Plassen brevet får blant radene som alt er lest. */
function plassen(rader: readonly Domenehendelse[], x: Nytt, erstattetAv: string | null): number {
  if (modus() === 'c' || modus() === 'ca') {
    const i = erstattetAv === null ? -1 : rader.findIndex((h) => h.id === erstattetAv);
    return i < 0 ? rader.length : i;
  }
  if (modus() === 'b' && !x.svar && !x.aksept) return rader.length;
  const maal = rader.findIndex(
    (h) =>
      h.art === 'dokument' &&
      [...h.dokument.krav, ...h.dokument.svar, ...h.dokument.utsagn].some((e) => e.id === x.gjelder)
  );
  // Samme dag: rekkefølgen brevene ble lagt til i, men en aksept står sist (utkast 9 punkt 4).
  const etter = (h: Domenehendelse) => {
    if (h.art !== 'dokument') return false;
    const dag = dagen(h.dokument);
    return dag > x.dag || (dag === x.dag && !x.aksept && erAksept(h.dokument));
  };
  const i = rader.findIndex((h, n) => n > maal && etter(h));
  return i < 0 ? rader.length : i;
}

/** Journalen i rekkefølgen utgaven leser den, med versjonene i samme rekkefølge. */
export function iRekkefoelge(journal: Domenehendelse[], venter = oppgitt.venter): Domenehendelse[] {
  if (!flytter()) return journal;
  const ut: Domenehendelse[] = [];
  journal.forEach((h, n) => {
    if (!erLagtTil(h)) {
      // d: brevet kan være sendt fra løsningen samme dag som eller før et brev som alt er flyttet.
      return void ut.push(h);
    }
    const d = h.dokument;
    const av = oppgitt.erstattetAv.get(d.id) ?? (n === journal.length - 1 && !oppgitt.lagret.has(d.id) ? venter : null);
    const gjelder = d.svar[0]?.gjelder ?? d.utsagn.flatMap((x) => (x.art === 'aksept' ? [x.gjelder] : []))[0] ?? null;
    ut.splice(plassen(ut, { dag: dagen(d), aksept: erAksept(d), svar: d.svar.length > 0, gjelder }, av), 0, h);
  });
  return ut.map((h, i) => (h.versjon === journal[i]!.versjon ? h : { ...h, versjon: journal[i]!.versjon }));
}

/** Radene som står før et brev som legges til. Henvisningen fra en endringsordre er alltid med, så sperren står. */
export function radeneFoer(journal: Domenehendelse[], x: Nytt): Domenehendelse[] {
  const rader = iRekkefoelge(journal, null);
  const i = plassen(rader, x, oppgitt.venter);
  return rader.filter((h, n) => n < i || h.art === 'henvisning');
}

/** a: radene som var sendt til og med dagen, uten brevet selv. */
export const sendtDaBrevetBleSendt = (journal: readonly Domenehendelse[], d: Dokument): Domenehendelse[] =>
  journal.filter((h) => h.art !== 'dokument' || (h.id !== d.id && dagen(h.dokument) <= dagen(d)));

/** Vurderingen og utregningen i et svar som er lagt til, regnet av saken `foer`. */
export function medNyVurdering(d: Dokument, foer: Utledning, regler: Regelsett): Dokument {
  if (!d.svar.length || !erRegistrert(d.opplysninger) || !foer.forstaatt) return d;
  const p = sakenPaaDagen(foer, dagen(d));
  const kravet = (spor: Spor, id: string | null) =>
    [foer.spor[spor], foer.bortfalt[spor]]
      .flatMap((x) => [...x.krav, ...x.kravUtenforRekken])
      .find((k) => k.id === id);
  const innsigelser = innsigelseneISporene(p, d.svar);
  const forholdet = d.svar.find((s) => s.spor === 'forhold');
  const vurder = (s: Svar, forskyvning: number): Svar => {
    const paaberopelse = kravet('forhold', s.spor === 'forhold' ? s.gjelder : s.paaberopelse);
    const krav = kravet(s.spor, s.gjelder);
    if (!krav) return s;
    const nytt =
      s.spor === 'frist' && krav && !s.bareVarselet
        ? ({ ...s, utregning: nyUtregningIFristen(s, krav, paaberopelse ?? null, innsigelser.frist, regler) } as Svar)
        : s;
    return {
      ...nytt,
      beslutningsgrunnlag: beslutningsgrunnlag(nytt, paaberopelse, regler, forskyvning, krav, innsigelser, true),
    };
  };
  const nyG = forholdet && vurder(forholdet, 0);
  return {
    ...d,
    svar: d.svar.map((s) => {
      if (s === forholdet) return nyG!;
      const f = nyG ?? svaretPaaForholdetPaaDagen(p, kravet('forhold', s.paaberopelse));
      return vurder(s, f ? lagFraForholdet(f, f.beslutningsgrunnlag) : 0);
    }),
  };
}

/** Kravversjonen og svaret brevet erstatter, og påberopelsen svaret regnes mot, lest av saken før brevet. */
export function medRelasjonene(d: Dokument, foer: Utledning): Dokument {
  const { forhold } = foer.spor;
  const lagtTil = erRegistrert(d.opplysninger);
  // Hvilket varsel rettidigheten gjelder, er utledet når brevet legges til (`varseletForNyttSvar`).
  const varselet = <P extends Svar['standpunkter'][number]>(p: P): P => {
    if (!lagtTil || p.art !== 'rettidighet' || !erVarselhjemmel(p.hjemmel) || erKravpostvarselhjemmel(p.hjemmel)) return p;
    return { ...p, gjelder: varseletFoerBrevet(sakenPaaDagen(foer, dagen(d)), p.hjemmel) ?? p.gjelder };
  };
  // Også i b: en aksept kan gjøre at kravet før er falt bort, eller at forholdet er påberopt på nytt.
  const krav = d.krav.map((k) => {
    const dag = lagtTil ? dagenSendt({ id: k.id, dokument: d.id }, d) : null;
    const paaNytt = k.spor === 'forhold' && paaberopesPaaNytt({ saken: foer, dag });
    return { ...k, erstatter: paaNytt ? null : (foer.spor[k.spor].gjeldendeKrav?.id ?? null) };
  });
  return {
    ...d,
    krav,
    svar: d.svar.map((s) => {
      if (s.bareVarselet || foer.elementer[s.gjelder]?.art === 'varsel') return s;
      const paa = foer.spor[s.spor].svar.filter((x) => x.gjelder === s.gjelder);
      const erstattet = new Set(paa.map((x) => x.erstatter));
      return {
        ...s,
        standpunkter: s.standpunkter.map(varselet),
        erstatter: paa.filter((x) => !erstattet.has(x.id)).at(-1)?.id ?? null,
        // Påberopelsen et brev fra løsningen ble regnet mot, står i brevet.
        paaberopelse:
          s.paaberopelse === null || !lagtTil || !vurdererPaaNytt() ? s.paaberopelse : (forhold.gjeldendeKrav?.id ?? s.paaberopelse),
      };
    }),
  };
}
export { erLagtTil };
