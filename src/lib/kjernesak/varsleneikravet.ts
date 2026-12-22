/**
 * Utprøvingen av #3224, bare i demoruta: varslene etter punkt 34.1.2 og 34.1.3 gitt før, oppgitt i
 * kravet om vederlagsjustering. Kjernen tar ikke imot dem i kravet ennå. Her skrives de som
 * registrerte varsler rett før kravet, slik kjernen gjør for punkt 33.4 i fristkravet. Fila slettes
 * når kjernen tar imot dem.
 */
import type { Journalrad, Kravpost } from '#kjerne/typer.ts';
import type { VarseletFoerKravet } from '#lib/components/varden/vederlagskrav.ts';
import { brevfeltene, harTekst } from './brevtekst';
import type { Demosak } from './demosak';
import { BREVFELTENE, type Kjernesakkontekst } from './kontekst.svelte.ts';
import { varselhjemmelFor } from './vederlagskrav.ts';

type Kommando = Record<string, unknown>;
type Dokument = { dokumentasjon: string[] } & Record<string, unknown>;
type Post = Pick<Kravpost, 'oppgjoersform' | 'justert'> & {
  id?: string;
  varsel?: { art: string; varsel?: unknown };
};

const hjemmelen = (p: Post) => varselhjemmelFor(p as Kravpost);

/** Dokumentet en kravpost oppgir som varselet sitt, eller `undefined`. */
const dokumentetI = (p: Post) =>
  p.varsel?.art === 'gitt' && typeof p.varsel.varsel === 'object'
    ? (p.varsel.varsel as Dokument)
    : undefined;

/** Hele opplysningen, så to ulike datoer for samme fil ikke blir én registrering. */
const noekkel = (d: Dokument) => JSON.stringify([...d.dokumentasjon].sort()) + JSON.stringify(d);

/**
 * Registreringene før kravet, én per dokument med alle varslene i det (beslutningsdelen i VS-U96),
 * og kravet slik kjernen tar det. `ider` er utsagnene hver registrering fikk.
 */
export function delOpp(kommando: Kommando) {
  const { varsler, ...krav } = kommando as Kommando & { varsler?: VarseletFoerKravet[] };
  if (!varsler?.length) return null;
  const innhold = krav.innhold as { kravposter?: Post[] };
  const poster = innhold.kravposter ?? [];
  const grupper = new Map<string, { dokument: Dokument; varsler: Kommando[]; poster: number[] }>();
  for (const { hjemmel, klar_over_utgiftene, dokument } of varsler) {
    const n = noekkel(dokument);
    const g = grupper.get(n) ?? { dokument, varsler: [] as Kommando[], poster: [] };
    g.varsler.push({ hjemmel, ...(klar_over_utgiftene ? { klar_over_utgiftene } : {}) });
    grupper.set(n, g);
  }
  poster.forEach((p, i) => {
    const d = dokumentetI(p);
    const g = d && grupper.get(noekkel(d));
    if (!g) return;
    g.varsler.push({ hjemmel: hjemmelen(p) });
    g.poster.push(i);
  });
  const registreringer = [...grupper.values()];
  // Kjernen spør hvilket varsel posten gjelder når saken har et ubrukt etter samme bestemmelse (VS-U87).
  const gitt = new Set(
    poster.filter((p, i) => registreringer.some((g) => g.poster.includes(i))).map(hjemmelen)
  );
  return {
    registreringer: registreringer.map((g) => ({
      type: 'varsel',
      varsler: g.varsler,
      ...g.dokument,
    })),
    kravet(ider: string[][]): Kommando {
      const utsagnet = new Map<number, string>();
      registreringer.forEach((g, r) =>
        g.poster.forEach((i, j) =>
          utsagnet.set(i, ider[r]![g.varsler.length - g.poster.length + j]!)
        )
      );
      // Kjernen avviser et vedlegg ved kravet som alt ligger ved varselet for en kravpost (VS-U75).
      const vedlagt = registreringer.flatMap((g) =>
        g.poster.length ? [] : g.dokument.dokumentasjon
      );
      return {
        ...krav,
        ...(vedlagt.length ? { dokumentasjon: vedlagt } : {}),
        innhold: {
          ...innhold,
          ...(poster.length
            ? {
                kravposter: poster.map((p, i) =>
                  utsagnet.has(i)
                    ? { ...p, varsel: { art: 'gitt', varsel: utsagnet.get(i) } }
                    : !p.id && !p.varsel && hjemmelen(p) && gitt.has(hjemmelen(p))
                      ? { ...p, varsel: { art: 'kravet' } }
                      : p
                ),
              }
            : {}),
        },
      };
    },
  };
}

const utenBrevet = (k: Kommando): Kommando =>
  Object.fromEntries(Object.entries(k).filter(([felt]) => !BREVFELTENE.includes(felt)));

const utsagnene = (rad: Journalrad) => (rad.data.utsagn as { id: string }[]).map((x) => x.id);

/** Sendingen i demoruta: registreringene først, og så kravet. */
export const sendMedVarslene =
  (demosak: Demosak): Demosak['send'] =>
  async (sak, versjon, id, kommando, ...resten) => {
    const delt = delOpp(kommando as Kommando);
    if (!delt) return demosak.send(sak, versjon, id, kommando, ...resten);
    return demosak.iEnHandling(async () => {
      const ider: string[][] = [];
      let naa = versjon;
      for (const r of delt.registreringer) {
        naa = (await demosak.send(sak, naa, id, r, ...resten)).versjon;
        ider.push(utsagnene(demosak.journal().at(-1)!));
      }
      const krav = delt.kravet(ider);
      // Inndelingen har ID-ene til registreringene, som er nye her; resten av brevet sammenliknes.
      const brev = demosak.mot(demosak.journal()).brev(utenBrevet(krav));
      return demosak.send(
        sak,
        naa,
        id,
        harTekst(brev) ? { ...krav, inndeling: brevfeltene(brev).inndeling } : krav,
        ...resten
      );
    });
  };

/** Kjernesaken i demoruta, med varslene i brevet og i saken før kravet er sendt. */
export function medVarsleneIKravet(
  kjernesak: Kjernesakkontekst,
  demosak: Demosak
): Kjernesakkontekst {
  /** Kravet mot journalen med registreringene, eller avvisningen av en registrering. */
  function forberedt(kommando: Kommando, vedlegg?: Parameters<Kjernesakkontekst['brev']>[1]) {
    const delt = delOpp(kommando);
    if (!delt) return null;
    const journal = demosak.journal();
    const ider: string[][] = [];
    for (const r of delt.registreringer) {
      const vist = demosak.mot(journal, vedlegg).radene(r);
      if (!vist.godtatt) return { avvisning: vist.avvisning };
      journal.push(...vist.hendelser);
      ider.push(utsagnene(vist.hendelser[0]!));
    }
    return { mot: demosak.mot(journal, vedlegg), kravet: delt.kravet(ider) };
  }

  const brev: Kjernesakkontekst['brev'] = (kommando, vedlegg, sendes) => {
    const f = forberedt(kommando, vedlegg);
    if (!f) return kjernesak.brev(kommando, vedlegg, sendes);
    return f.avvisning ? { avvisning: f.avvisning } : f.mot.brev(f.kravet, sendes);
  };
  const forhaandsvist: Kjernesakkontekst['forhaandsvist'] = (kommando, vedlegg) => {
    const f = forberedt(kommando, vedlegg);
    if (!f) return kjernesak.forhaandsvist(kommando, vedlegg);
    return f.avvisning ? null : f.mot.utledet(f.kravet);
  };
  // Resten av kjernesaken leses gjennom prototypen, så tilstanden i den følger med.
  return Object.create(kjernesak, {
    varsleneIKravet: { value: true },
    brev: { value: brev },
    forhaandsvist: { value: forhaandsvist },
  }) as Kjernesakkontekst;
}
