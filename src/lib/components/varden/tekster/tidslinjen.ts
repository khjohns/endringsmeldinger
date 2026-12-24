import { PARTEN } from '#kjerne/frosset/brevdeler.ts';
import { dager } from '#lib/kjernesak/endringsordre.ts';
import type { Part, Spor } from '#kjerne/typer.ts';
import type { Brevet, Brevref } from '../lesing';
import { FORHOLDET } from './forholdet';
import { KRAVET, SAKSDELEN, brevref, brevrefStor, brevtittel } from './felles';
import { dato, haerdet, liten, oppramset } from './format';
import { KRAVSKJEMA } from './kravskjema';

export const TIDSLINJE = haerdet({
  tittel: 'Tidslinje',
  oppfoeringer: (n: number) => `${n} ${n === 1 ? 'oppføring' : 'oppføringer'}`,
  oppgitt: (part: Part, b: Brevref) => `Oppgitt av ${PARTEN[part]} i ${brevref(b)}`,
  /** Hva brevet gjør, kort, som i prototypen `grunnlagsoversikt.html`: «Krav om fristforlengelse». */
  hva: (
    b: Pick<
      Brevet,
      'art' | 'spor' | 'avsender' | 'brevtittel' | 'varselhjemler' | 'svarPaaVarselet'
    >
  ) => {
    const spor = (['forhold', 'vederlag', 'frist'] as const).filter((s) => b.spor.includes(s));
    const om = (navn: Record<Spor, string>) => spor.map((s) => navn[s]).join(' og ');
    if (b.art === 'registrert') return FORHOLDET.registrertTittel(b.avsender);
    if (b.art === 'krav' && spor.length)
      return spor.includes('forhold') ? 'Påberopelse av forholdet' : `Krav om ${om(KRAVET)}`;
    // Et svar bare på et varsel heter etter varselet, som brevtittelen (VS-U96 punkt 39, #2481).
    if (b.art === 'svar' && spor.length)
      return `Svar på ${spor.map((s) => b.svarPaaVarselet[s] ?? SAKSDELEN[s]).join(' og ')}`;
    if (b.art === 'trekk' && spor.length)
      return spor.includes('forhold') ? 'Trekk av påberopelsen' : `Trekk av ${om(SAKSDELEN)}`;
    if (b.art === 'aksept' && spor.length) return `Godtar svaret på ${om(SAKSDELEN)}`;
    if (b.art === 'innlegg') return 'Innlegg';
    // Brevet med varselet har ingen frossen tittel (BF-45 U-8). Et brev med ett varsel fra
    // kravskjemaet heter som varselet der (prototype v4, #2360).
    // Et brev med flere varsler heter etter sporet (oppdragsgiver 27.11 i #2500).
    const [h, ...flere] = b.varselhjemler;
    if (b.art === 'varsel' && h && !flere.length && KRAVSKJEMA.varselnavn[h])
      return KRAVSKJEMA.varselnavn[h];
    if (b.art === 'varsel' && spor.length) return `Varsel om ${om(KRAVET)}`;
    return brevtittel(b);
  },
  sendt: (part: Part, b: Brevref) => `${brevrefStor(b)} sendt av ${PARTEN[part]}`,
  registrert: (part: Part, lagtTil: string) =>
    `Sendt ifølge ${PARTEN[part]}. Lagt til ${dato(lagtTil)}`,
  /** U-11: varselet et krav, en påberopelse eller et varsel også er. */
  medVarsel: (navnene: readonly string[]) => `Med ${oppramset(navnene.map(liten))}`,
  /** U-11: brevet med rettingen. Tittelen i brevet, «Sendedatoen for varselet», ser ut som en dato i tidslinja. */
  retting: {
    varsel: 'Retting av datoen for varselet',
    krav: 'Retting av datoen for kravet',
  },
  /** U-12: datoen som gjelder, brevet den står i, og det som sto før. */
  endret: (b: Brevref, forrige: { dato: string; brev: Brevref }) =>
    `Oppgitt i ${brevref(b)}. I ${brevref(forrige.brev)} sto det ${dato(forrige.dato)}`,
  rettet: (b: Brevref, foer: string) =>
    `Datoen er rettet i ${brevref(b)}. Før sto det ${dato(foer)}`,
  trukket: (b: Brevref) => `Trukket i ${brevref(b)}`,
  /** U-13: hodet og knappen når tidslinja er kortet ned. */
  noenAv: (viste: number, alle: number) => `${viste} av ${alle} oppføringer`,
  visAlle: (n: number) => `Vis alle ${n}`,
  visFaerre: 'Vis færre',
  /** U-14: det som er krevd, under fristen som gjelder. */
  krevdForlenget: (n: number, ny: string) => `krevd forlenget ${dager(n)}, til ${dato(ny)}`,
  /** Brevet parten skriver, og svaret parten legger til. */
  varseletSendes: 'Varselet sendes',
  svaretSendes: 'Svaret sendes',
  svaretBleSendt: 'Svaret ble sendt',
  innleggetSendes: 'Innlegget sendes',
  brevetSendes: 'Brevet sendes',
  /** Datoen i et brev som bare oppgir den (`Datobrev`). */
  nyDato: 'Den nye datoen i brevet',
  tom: 'Ingen datoer eller brev ennå.',
  fristene: 'Fristene i kontrakten',
});
