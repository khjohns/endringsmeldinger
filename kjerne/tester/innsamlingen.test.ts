/**
 * Sammenligningen for innsamleren av innsigelsene som sto før brevet (#2750, forventet resultat 3
 * og 4): de seks gamle innsamlingene og `innsigelseneFoer` kjøres på hvert brev i
 * startjournalene, brukerforløpene og sakene nedenfor, og skal gi samme svar, unntatt tilfellene
 * VS-U111 og VS-U112 avgjør. De gamle står her som kopier av koden på `main` ved `addfcc4`, så
 * sammenligningen står etter at de er fjernet. Visningen leser innsigelsene som er lagret
 * (MM-U69), så den er ikke med.
 * Testen fjernes ikke før PR-en er reviewet.
 */

import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  dagenSendt,
  datoForDokumentet,
  dokumenterI,
  erRegistrert,
  foerDagen,
  kalenderdag,
  lesJournal,
} from '../format/leser.ts';
import { Journalen } from '../frosset/brevdeler.ts';
import {
  utenStandpunkterForanEldreKrav,
  type StandpunktTilVarselet,
} from '../frosset/standpunkt.ts';
import { utledJournal } from '../kommandoer/skriving.ts';
import { paaberopelsenSomStaar } from '../spor/frist/frysing.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { varslerIEldreKrav, varslerIEldreKravVedSvarene } from '../spor/vederlag/utledning.ts';
import { sakenNaa, sakenPaaDagen } from '../utledning/rettingen.ts';
import { innsigelseneFoer } from '../utledning/innsigelser.ts';
import type { Utledning } from '../utledning/typer.ts';
import { varseletFoerBrevet } from '../utledning/varslene.ts';
import {
  erKravpostvarselhjemmel,
  erVederlagsvarselhjemmel,
  type Dokument,
  type Journalrad,
  type Kravpost,
  type Opplysning,
  type Standpunkt,
  type Svar,
} from '../typer.ts';
import { kravversjonenPaaDagen } from '../utledning/gjeldende.ts';
import { KJERNE } from '../versjon.ts';
import { kjoerBrukerforloep, kjoerbare, MAPPE } from './brukerforloep.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import {
  FRISTKRAV,
  inngaarIEndringsordre,
  KLAR_OVER,
  medFristen,
  PAABEROPELSE,
  sak,
  svar,
  type Data,
} from './brevsak.ts';
import { SOM_BREV } from './brevet.ts';

type Rettidighet = Extract<Standpunkt, { art: 'rettidighet' }>;

// --- De gamle innsamlingene, kopiert fra `main` ved `addfcc4` -----------------------------

/** `standpunkteneTilVarslene` i `spor/vederlag/utledning.ts`. */
function gammelStandpunkteneTilVarslene(
  u: Utledning,
  sendt: string | null,
  medSammeDag = false
): StandpunktTilVarselet[] {
  const { svar, svarUtenforRekken, svarPaaVarsler, krav, kravUtenforRekken } = u.spor.vederlag;
  const medVirkning = new Set([...svar, ...svarUtenforRekken, ...svarPaaVarsler].map((s) => s.id));
  const paaVarsler = new Set(svarPaaVarsler.map((s) => s.id));
  const dokumenter = [...dokumenterI(u.journal)];
  const plass = new Map(dokumenter.map((d, i) => [d.id, i]));
  const eldre = varslerIEldreKrav(sakenPaaDagen(u, sendt));
  const vedSvaret = varslerIEldreKravVedSvarene(u);
  const kravet = kravversjonenPaaDagen(sakenPaaDagen(u, sendt), 'vederlag')?.id;
  return gammelSisteStandpunkt(
    dokumenter
      .flatMap((d) =>
        d.svar
          .filter((s) => medVirkning.has(s.id))
          .map((s) => ({
            s: utenStandpunkterForanEldreKrav(s, eldre, plass, vedSvaret[s.id]),
            dag: dagenSendt({ id: s.id, dokument: d.id }, d) ?? '',
            lagtTil: erRegistrert(d.opplysninger),
            paaVarselet: paaVarsler.has(s.id),
            paaKravet: s.gjelder === kravet,
          }))
      )
      .filter(
        ({ dag }) => sendt === null || foerDagen(dag, sendt) || (medSammeDag && dag === sendt)
      ),
    [
      ...new Map(
        [...kravUtenforRekken, ...krav].flatMap(kravposterI).map((p) => [p.id, p])
      ).values(),
    ]
  );
}

/** `innsigelsenMotFristvarselet` i `spor/frist/kommando.ts`. */
function gammelInnsigelsenMotFristvarselet(
  u: Utledning,
  sendt: string | null,
  varsel?: string
): { gjelder: string; dokument: string } | null {
  const gjelder = varsel ?? varseletFoerBrevet(sakenNaa(u), '33.4');
  if (gjelder === undefined) return null;
  const { svar, svarUtenforRekken, svarPaaVarsler } = u.spor.frist;
  const medVirkning = new Set([...svar, ...svarUtenforRekken, ...svarPaaVarsler].map((s) => s.id));
  const svarene = [...dokumenterI(u.journal)].flatMap((d) =>
    d.svar
      .filter((s) => medVirkning.has(s.id))
      .map((s) => ({ dag: dagenSendt({ id: s.id, dokument: d.id }, d) ?? '', s }))
      .filter(({ dag }) => sendt === null || !foerDagen(sendt, dag))
  );
  const dokument = paaberopelsenSomStaar(svarene, '33.4', gjelder);
  return dokument === undefined ? null : { gjelder, dokument };
}

/** Det brevteksten leste av saken før brevet: `Saken` i `kommandoer/skriving.ts`. */
interface GammelTekst {
  j: Journalen;
  nytt: Dokument;
  utenVirkning: readonly string[];
  varslerIEldreKrav: ReturnType<typeof varslerIEldreKrav>;
  varslerIEldreKravVedSvaret: ReturnType<typeof varslerIEldreKravVedSvarene>;
}

const erSvarPaaVarselet = (x: Pick<Svar, 'gjelder' | 'bareVarselet'>, j: Journalen) =>
  x.bareVarselet || j.element(x.gjelder).art === 'utsagn';

/** `innsigelsenFoer` i `spor/vederlag/tekst.ts`. */
function gammelInnsigelsenFoerIVederlaget(
  p: Rettidighet,
  poster: readonly Kravpost[],
  t: GammelTekst
): string | undefined {
  const { j, nytt } = t;
  const kravet = nytt.svar.find((x) => x.spor === 'vederlag')?.gjelder;
  const plass = new Map(j.dokumenter.map((d, i) => [d.id, i]));
  return gammelSisteStandpunkt(
    j.dokumenter
      .filter((d) => d.id !== nytt.id)
      .flatMap((d) =>
        d.svar
          .filter((x) => x.spor === 'vederlag' && !t.utenVirkning.includes(x.id))
          .map((x) => ({
            s: utenStandpunkterForanEldreKrav(
              x,
              t.varslerIEldreKrav,
              plass,
              t.varslerIEldreKravVedSvaret[x.id]
            ),
            dag: dagenSendt({ id: x.id, dokument: d.id }, d) ?? '',
            lagtTil: erRegistrert(d.opplysninger),
            paaVarselet: erSvarPaaVarselet(x, j),
            paaKravet: x.gjelder === kravet,
          }))
      ),
    poster
  ).find((x) => x.gjelder === p.gjelder && x.hjemmel === p.hjemmel && !x.iTide)?.dokument;
}

/** Lesningen av svarene før kravene som er trukket for seg, ble med (#3324). */
function gammelSisteStandpunkt(
  svarene: {
    s: Pick<Svar, 'dokument' | 'standpunkter'>;
    dag: string;
    lagtTil: boolean;
    paaVarselet: boolean;
    paaKravet: boolean;
  }[],
  poster: readonly Pick<Kravpost, 'id' | 'varsel'>[]
): StandpunktTilVarselet[] {
  const siste = new Map<string, StandpunktTilVarselet & { dag: string; lagtTil: boolean }>();
  const sendt = [...svarene].sort((a, b) => (a.dag < b.dag ? -1 : a.dag > b.dag ? 1 : 0));
  for (const { s, dag, lagtTil, paaVarselet, paaKravet } of sendt)
    for (const p of s.standpunkter) {
      if (p.art !== 'rettidighet' || !erVederlagsvarselhjemmel(p.hjemmel)) continue;
      const kravpost = erKravpostvarselhjemmel(p.hjemmel);
      const gjelder = [
        p.gjelder,
        ...(kravpost
          ? poster.flatMap((x) =>
              x.varsel?.art === 'gitt' && x.varsel.varsel === p.gjelder ? [x.id] : []
            )
          : []),
      ];
      for (const g of gjelder) {
        const noekkel = `${p.hjemmel} ${g}`;
        const foer = siste.get(noekkel);
        if (foer && !foer.iTide && foer.dag === dag && (foer.lagtTil || lagtTil)) continue;
        // VS-U77 punkt 6.
        const gjentatt = foer && !foer.iTide && !p.iTide;
        if (!kravpost && !paaVarselet && !paaKravet && !p.iTide && !gjentatt) continue;
        siste.set(noekkel, {
          gjelder: g,
          hjemmel: p.hjemmel,
          iTide: p.iTide,
          dokument: gjentatt ? foer.dokument : s.dokument,
          dag,
          lagtTil,
        });
      }
    }
  return [...siste.values()].map(({ gjelder, hjemmel, iTide, dokument }) => ({
    gjelder,
    hjemmel,
    iTide,
    dokument,
  }));
}

/** `paaberopelsenFoerIFristen` i `spor/frist/tekst.ts` og `paaberopelsenFoerIForholdet` i `spor/forhold/tekst.ts`. */
function gammelPaaberopelsenFoer(
  spor: 'frist' | 'forhold',
  p: Rettidighet,
  t: GammelTekst
): string | undefined {
  const hjemler = spor === 'frist' ? ['33.4', '33.6.2'] : ['32.2'];
  if (!hjemler.includes(p.hjemmel)) return undefined;
  const svarene = t.j.dokumenter
    .filter((d) => d.id !== t.nytt.id)
    .flatMap((d) =>
      d.svar
        .filter((x) => x.spor === spor && !t.utenVirkning.includes(x.id))
        .map((s) => ({ dag: dagenSendt({ id: s.id, dokument: d.id }, d) ?? '', s }))
    );
  return paaberopelsenSomStaar(svarene, p.hjemmel as '32.2' | '33.4' | '33.6.2', p.gjelder);
}

/** Kjeden over `erstatter` i `rettidighetIVarselet` i `frosset/brevtekst.ts`, med brevets ID. */
function gammelKjeden(p: Rettidighet, s: Svar, j: Journalen): string | undefined {
  let foerst: string | undefined;
  for (let id = s.erstatter; id; ) {
    const forrige = j.svar(id);
    const merknad = forrige.standpunkter.find(
      (x) => x.art === 'rettidighet' && x.hjemmel === p.hjemmel && x.gjelder === p.gjelder
    );
    if (merknad?.art === 'rettidighet' && merknad.iTide) break;
    if (merknad) foerst = forrige.dokument;
    id = forrige.erstatter;
  }
  return foerst;
}

/** Brevteksten for et standpunkt om rettidighet, som `svarpunkter` og `svarpunkterPaaVarselet` valgte. */
function gammelBrevtekst(p: Rettidighet, s: Svar, t: GammelTekst): string | undefined {
  const paaVarselet = t.j.element(s.gjelder).art === 'utsagn';
  if (paaVarselet && !erKravpostvarselhjemmel(p.hjemmel)) return gammelKjeden(p, s, t.j);
  if (erKravpostvarselhjemmel(p.hjemmel) || s.spor === 'vederlag')
    return gammelInnsigelsenFoerIVederlaget(
      p,
      paaVarselet ? [] : kravposterI(t.j.krav(s.gjelder)),
      t
    );
  return gammelPaaberopelsenFoer(s.spor, p, t);
}

// --- Sammenligningen --------------------------------------------------------------------

/** Ett tilfelle der en gammel innsamling og innsamleren gir ulikt svar. */
interface Avvik {
  brev: string;
  svar: string;
  sted: string;
  gammelt: unknown;
  nytt: unknown;
}

/** Hvor mange tilfeller hvert gammelt sted er sammenlignet i. */
type Telling = Record<string, number>;

const stoppet = (liste: readonly { gjelder: string; hjemmel: string; dokument: string }[]) =>
  liste.map((x) => `${x.hjemmel} ${x.gjelder} ${x.dokument}`).sort();

const iTideUt = (liste: readonly StandpunktTilVarselet[]) => stoppet(liste.filter((x) => !x.iTide));

/**
 * Sammenligner hver gamle innsamling med innsamleren for hvert svar i hvert brev i `journal`, slik
 * skrivingen ville lest saken før brevet. Visningen leser innsigelsene som er lagret (MM-U69,
 * `lestmed.test.ts`).
 */
function sammenlign(journal: Journalrad[], telling: Telling): Avvik[] {
  const avvik: Avvik[] = [];
  const tell = (sted: string) => (telling[sted] = (telling[sted] ?? 0) + 1);
  const lik = (a: Omit<Avvik, 'gammelt' | 'nytt'>, gammelt: unknown, nytt: unknown) => {
    tell(a.sted);
    if (JSON.stringify(gammelt) !== JSON.stringify(nytt)) avvik.push({ ...a, gammelt, nytt });
  };
  for (let i = 0; i < journal.length; i++) {
    const rad = journal[i]!;
    const svarene = (rad.data.svar ?? []) as unknown[];
    if (!svarene.length) continue;
    const foer = journal.slice(0, i);
    const u = utledJournal(foer, KJERNE);
    const lest = lesJournal(journal.slice(0, i + 1), KJERNE.leserformat);
    const ny = lest.at(-1)!;
    if (ny.art !== 'dokument') continue;
    const d = ny.dokument;
    const registrert = erRegistrert(d.opplysninger);
    const dato = datoForDokumentet((rad.data.opplysninger ?? []) as Opplysning[], 'sendt');
    const sendt = registrert && typeof dato?.dato === 'string' ? kalenderdag(dato.dato) : null;
    const t: GammelTekst = {
      j: new Journalen(lest.slice(0, -1), d),
      nytt: d,
      utenVirkning: u.utenVirkning.map((x) => x.element),
      varslerIEldreKrav: varslerIEldreKrav(sakenNaa(u)),
      varslerIEldreKravVedSvaret: varslerIEldreKravVedSvarene(u),
    };
    for (const s of d.svar) {
      const sted = (navn: string) => ({ brev: d.id, svar: s.id, sted: navn });
      const med = sakenPaaDagen(u, sendt);
      // Frysingen, utkastlaget, nyttelasten og kommandoen i vederlaget (OV-U104). Lesingen uten
      // svarene fra samme dag, som `innsigelseneEtter344` og `oppgivelseUtenInnsigelse` hadde,
      // er fjernet (D i #2762), så den sammenlignes ikke.
      if (s.spor === 'vederlag') {
        lik(
          sted('standpunkteneTilVarslene med samme dag'),
          iTideUt(gammelStandpunkteneTilVarslene(u, sendt, true)),
          stoppet(innsigelseneFoer(med, 'vederlag'))
        );
      }
      for (const p of s.standpunkter) {
        if (p.art !== 'rettidighet') continue;
        const nytt = (tid: typeof med) =>
          innsigelseneFoer(tid, s.spor).find(
            (x) => x.gjelder === p.gjelder && x.hjemmel === p.hjemmel
          )?.dokument;
        // Kommandoen og nyttelasten i fristen.
        if (s.spor === 'frist' && p.hjemmel === '33.4')
          lik(
            sted('innsigelsenMotFristvarselet'),
            gammelInnsigelsenMotFristvarselet(u, sendt, p.gjelder)?.dokument,
            nytt(med)
          );
        // Brevteksten skrives bare for et brev fra løsningen.
        if (!registrert && !d.ikkeISaken)
          lik(
            sted(
              t.j.element(s.gjelder).art === 'utsagn' && !erKravpostvarselhjemmel(p.hjemmel)
                ? 'rettidighetIVarselet'
                : `brevteksten i ${s.spor}`
            ),
            gammelBrevtekst(p, s, t),
            nytt(med)
          );
      }
    }
  }
  return avvik;
}

const STARTJOURNALENE = (
  JSON.parse(readFileSync(join(MAPPE, 'startjournaler.json'), 'utf8')) as {
    forlop: { id: string; journal: Journalrad[] }[];
  }
).forlop;

describe('innsamleren gir samme svar som de seks gamle innsamlingene (#2750, forventet resultat 3)', () => {
  it('på hvert brev i startjournalene', () => {
    const telling: Telling = {};
    const avvik = STARTJOURNALENE.flatMap((f) =>
      sammenlign(f.journal, telling).map((a) => ({ forloep: f.id, ...a }))
    );
    expect(avvik).toEqual([]);
    expect(Object.keys(telling).sort(), 'forutsetning: hvert sted er sammenlignet').toEqual(
      expect.arrayContaining([
        'brevteksten i forhold',
        'brevteksten i frist',
        'brevteksten i vederlag',
        'standpunkteneTilVarslene med samme dag',
      ])
    );
  });

  it('på hvert brev i brukerforløpene', async () => {
    const telling: Telling = {};
    const avvik: unknown[] = [];
    for (const b of kjoerbare()) {
      const { bane } = await kjoerBrukerforloep(b);
      avvik.push(
        ...sammenlign(await bane.journal(), telling).map((a) => ({ forloep: b.id, ...a }))
      );
    }
    expect(avvik).toEqual([]);
    expect(Object.keys(telling).sort(), 'forutsetning: hvert sted er sammenlignet').toEqual([
      'brevteksten i forhold',
      'brevteksten i frist',
      'brevteksten i vederlag',
      'innsigelsenMotFristvarselet',
      'rettidighetIVarselet',
      'standpunkteneTilVarslene med samme dag',
    ]);
  }, 120_000);
});

// --- Sakene der kjeden over `erstatter` betyr noe (forventet resultat 4) --------------------

type Sak = ReturnType<typeof sak>;

/** Forholdet i brev 1, svikt når varselet etter § 34.1.2 skal kreves, og varselet i brev 2. */
function medVarselet(hjemmel: '33.4' | '34.1.2') {
  const s = sak();
  s.send(
    'TE',
    hjemmel === '34.1.2'
      ? {
          ...PAABEROPELSE,
          innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
        }
      : PAABEROPELSE
  );
  s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel }] });
  const spor = hjemmel === '33.4' ? 'frist' : 'vederlag';
  return { s, spor, varsel: s.u().spor[spor].varsler[hjemmel]!.id } as const;
}

const svaretPaaVarselet = (spor: 'frist' | 'vederlag', varsel: string, iTide: boolean) =>
  svar(spor, varsel, { varslet_i_tide: iTide }, {}, null);

const sisteSvarPaaVarselet = (s: Sak, spor: 'frist' | 'vederlag') =>
  s.u().spor[spor].svarPaaVarsler.at(-1)!.id;

/** Et nytt svar på varselet, som erstatter det forrige. `rest` gjør det til et brev lagt til. */
const nyttSvar = (
  s: Sak,
  spor: 'frist' | 'vederlag',
  varsel: string,
  iTide: boolean,
  rest: Data = {}
) => ({
  type: 'revisjon',
  erstatter: sisteSvarPaaVarselet(s, spor),
  svar: svaretPaaVarselet(spor, varsel, iTide),
  ...rest,
});

const lagtTil = (sendt: string) => ({ sendt, ...SOM_BREV, dokumentasjon: [randomUUID()] });

/** Svaret på gjeldende fristkrav med standpunktet `iTide` etter § 33.4, med kjernens utregning. */
function svarPaaFristkravet(s: Sak, iTide: boolean, rest: Data = {}) {
  const u = s.u();
  const k = u.spor.frist.gjeldendeKrav!;
  const v = medFristen({
    frist_varsel_ok: iTide,
    spesifisert_krav_ok: true,
    vilkar_oppfylt: true,
    dager: 20,
  });
  const r = regnUtSvar(
    'frist',
    v,
    { krav: k, paaberopelse: u.spor.forhold.gjeldendeKrav },
    KJERNE.regler
  );
  const forrige = u.spor.frist.gjeldendeSvar;
  return {
    ...(forrige ? { type: 'revisjon', erstatter: forrige.id } : { type: 'brev' }),
    svar: forrige
      ? svar('frist', k.id, v, r as unknown as Data, null)
      : [svar('frist', k.id, v, r as unknown as Data, null)],
    ...rest,
  };
}

/** Sammenligningen av journalen gir ingen avvik; svaret er hvor mange tilfeller hvert sted hadde. */
const ingenAvvik = (journal: Journalrad[]) => {
  const telling: Telling = {};
  expect(sammenlign(journal, telling)).toEqual([]);
  return telling;
};

/** Innsigelsene før det siste brevet i saken, slik skrivingen leste dem. */
const foerSisteBrev = (s: Sak, spor: 'frist' | 'vederlag', sendt: string | null = null) =>
  innsigelseneFoer(sakenPaaDagen(utledJournal(s.journal.slice(0, -1), KJERNE), sendt), spor);

describe('kjeden over `erstatter` i sammenligningen (#2750, forventet resultat 4)', () => {
  it.each(['33.4', '34.1.2'] as const)(
    'påberopelse, oppgivelse og ny påberopelse mot varselet etter punkt %s: det fjerde svaret leser den nye påberopelsen',
    (hjemmel) => {
      const { s, spor, varsel } = medVarselet(hjemmel);
      s.send('BH', { type: 'brev', svar: [svaretPaaVarselet(spor, varsel, false)] });
      s.send('BH', nyttSvar(s, spor, varsel, true));
      s.send('BH', nyttSvar(s, spor, varsel, false));
      const tredje = s.journal.at(-1)!.event_id;
      s.send('BH', nyttSvar(s, spor, varsel, true));
      const telling = ingenAvvik(s.journal);
      expect(telling['rettidighetIVarselet'], 'forutsetning: kjeden er lest i hvert svar').toBe(4);
      expect(foerSisteBrev(s, spor)).toEqual([{ gjelder: varsel, hjemmel, dokument: tredje }]);
    }
  );

  it('et svar på varselet lagt til med en dag før svaret på kravet leses først, og et nytt svar på varselet hindres av svaret på kravet', () => {
    const { s, varsel } = medVarselet('33.4');
    s.send('TE', {
      type: 'krav',
      spor: 'frist',
      innhold: FRISTKRAV.innhold,
      utdypning: 'Fire uker.',
    });
    s.send('BH', svarPaaFristkravet(s, false));
    const dagen = utledJournal(s.journal, KJERNE).spor.frist.gjeldendeSvar!;
    expect(dagen, 'forutsetning: byggherren har svart på kravet').toBeTruthy();
    // Brev 4 er sendt 4. oktober og svaret på kravet 5. oktober.
    s.send('BH', {
      type: 'brev',
      svar: [svaretPaaVarselet('frist', varsel, false)],
      ...lagtTil('2026-10-04'),
    });
    const paaVarselet = s.journal.at(-1)!.event_id;
    expect(
      s.avvist('BH', nyttSvar(s, 'frist', varsel, true)),
      'kjeden kan ikke få et svar fra løsningen etter svaret på kravet'
    ).toBe('KRAVET_ER_BESVART');
    s.send('BH', svarPaaFristkravet(s, false));
    const telling = ingenAvvik(s.journal);
    expect(telling['brevteksten i frist'], 'forutsetning: brevteksten er lest').toBe(2);
    expect(foerSisteBrev(s, 'frist')).toEqual([
      { gjelder: varsel, hjemmel: '33.4', dokument: paaVarselet },
    ]);
  });

  it('et svar i kjeden uten virkning gir ikke opp innsigelsen; kommandoene avviser svarene etter at saken inngår i en endringsordre (MM-U43 punkt 9, OV-U144 punkt 1)', () => {
    const { s, varsel } = medVarselet('33.4');
    s.send('BH', { type: 'brev', svar: [svaretPaaVarselet('frist', varsel, false)] });
    const foerste = s.journal.at(-1)!.event_id;
    const paaberopelse = s.u().spor.forhold.gjeldendeKrav!;
    inngaarIEndringsordre(s);
    expect(
      s.avvist('BH', nyttSvar(s, 'frist', varsel, true, lagtTil('2026-10-07'))),
      'kommandoen avviser oppgivelsen lagt til'
    ).toBe('INNGAAR_I_ENDRINGSORDRE');
    // Registrert korrespondanse skrives utenfor kommandoene (`frysBrev`).
    const registrert = (erstatter: string, iTide: boolean, dato: string) => {
      const id = randomUUID();
      s.rad('BH', {
        svar: [
          {
            id,
            spor: 'frist',
            gjelder: varsel,
            erstatter,
            paaberopelse: paaberopelse.id,
            standpunkter: [
              {
                id: randomUUID(),
                art: 'rettidighet',
                gjelder: varsel,
                hjemmel: '33.4',
                i_tide: iTide,
              },
            ],
            utregning: {},
          },
        ],
        opplysninger: [{ id: randomUUID(), hva: 'sendt', dato }],
        ...SOM_BREV,
      });
      return id;
    };
    const oppgivelsen = registrert(sisteSvarPaaVarselet(s, 'frist'), true, '2026-10-07');
    expect(
      s.u().utenVirkning.map((x) => x.element),
      'forutsetning: oppgivelsen er uten virkning'
    ).toContain(oppgivelsen);
    expect(
      s.avvist('BH', {
        type: 'revisjon',
        erstatter: oppgivelsen,
        svar: svaretPaaVarselet('frist', varsel, false),
      }),
      'kommandoen avviser et svar fra løsningen som erstatter svaret uten virkning'
    ).toBe('INNGAAR_I_ENDRINGSORDRE');
    registrert(oppgivelsen, true, '2026-10-08');
    ingenAvvik(s.journal);
    expect(
      foerSisteBrev(s, 'frist', '2026-10-08'),
      'påberopelsen står, fordi oppgivelsen er uten virkning'
    ).toEqual([{ gjelder: varsel, hjemmel: '33.4', dokument: foerste }]);
  });
});

/**
 * Brevene der kjeden over `erstatter` og innsamleren gir ulikt svar (reviewet av samspillet mellom
 * reglene og Codex-reviewet i #2753). Innsamleren gir svaret etter VS-U111 og VS-U112.
 */
describe('der kjeden over `erstatter` og innsamleren gir ulikt svar, gjelder innsamleren (VS-U111, VS-U112)', () => {
  const avvikene = (journal: Journalrad[]) =>
    sammenlign(journal, {}).map(({ sted, gammelt, nytt }) => ({ sted, gammelt, nytt }));

  it.each(['33.4', '34.1.2'] as const)(
    'VS-U111: et nytt svar lagt til med en dag før svaret det erstatter, etter punkt %s: brevet viser til innsigelsen i brevet sendt først',
    (hjemmel) => {
      const { s, spor, varsel } = medVarselet(hjemmel);
      // Varselet er sendt 3. oktober, og det første svaret 4. oktober.
      s.send('BH', { type: 'brev', svar: [svaretPaaVarselet(spor, varsel, false)] });
      const foerste = s.journal.at(-1)!.event_id;
      s.send('BH', nyttSvar(s, spor, varsel, false, lagtTil('2026-10-03')));
      const lagtTilFoer = s.journal.at(-1)!.event_id;
      s.send('BH', nyttSvar(s, spor, varsel, true));
      expect(avvikene(s.journal)).toEqual([
        { sted: 'rettidighetIVarselet', gammelt: foerste, nytt: lagtTilFoer },
      ]);
    }
  );

  it('VS-U112: et nytt svar lagt til samme dag med «i tide» etter punkt 34.1.2 gir ikke opp innsigelsen, og det nye brevet gir den opp uttrykkelig', () => {
    const { s, spor, varsel } = medVarselet('34.1.2');
    s.send('BH', { type: 'brev', svar: [svaretPaaVarselet(spor, varsel, false)] });
    const foerste = s.journal.at(-1)!.event_id;
    s.send('BH', nyttSvar(s, spor, varsel, true, lagtTil('2026-10-04')));
    s.send('BH', nyttSvar(s, spor, varsel, true));
    expect(avvikene(s.journal)).toEqual([
      { sted: 'rettidighetIVarselet', gammelt: undefined, nytt: foerste },
    ]);
  });
  it('VS-U112: etter et svar lagt til og en oppgivelse fra løsningen samme dag etter punkt 34.1.2, viser en ny påberopelse dagen etter til innsigelsen i brevet lagt til (Codex-reviewet)', () => {
    const { s, spor, varsel } = medVarselet('34.1.2');
    // Svaret lagt til og oppgivelsen fra løsningen er begge sendt 4. oktober.
    s.send(
      'BH',
      { type: 'brev', svar: [svaretPaaVarselet(spor, varsel, false)], ...lagtTil('2026-10-04') },
      true
    );
    const lagtTilSammeDag = s.journal.at(-1)!.event_id;
    s.send('BH', nyttSvar(s, spor, varsel, true));
    s.send('BH', nyttSvar(s, spor, varsel, false));
    expect(avvikene(s.journal)).toEqual([
      { sted: 'rettidighetIVarselet', gammelt: undefined, nytt: lagtTilSammeDag },
    ]);
  });
});
