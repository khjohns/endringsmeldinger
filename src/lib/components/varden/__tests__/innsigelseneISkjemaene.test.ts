/**
 * Tidligere svar etter hver bestemmelse, også når det nye spørsmålet gjelder et annet varsel eller krav.
 * Skjemaet må skille opplysningene i de sendte brevene fra det nye standpunktet (VS-U178).
 */
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import type { Component } from 'svelte';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { linje, MERKING, SAK } from '#lib/kjernesak/__tests__/provejournal.ts';
import { henvisningTilForesporselen } from '#kjerne/utledning/foresporsler.ts';
import { dokumenterI } from '#kjerne/format/leser.ts';
import { FRIST_FULLT, PAABEROPELSE, sak, somSvar } from '#kjerne/tester/brevsak.ts';
import { dagenTil, forloep, med } from '#kjerne/tester/innsigelsesforloep.ts';
import {
  FELLES,
  FORESPORSELEN,
  svarer,
  forSent,
  fristkrav,
  medVarselIDokumentet,
  motDagene,
  trekk,
  FELLESBESTEMMELSENE,
  type Tilfellet,
} from '#kjerne/tester/innsigelsestilfeller.ts';
import { erKravpostvarselhjemmel, type Innsigelseshjemmel, VARSELSPOR } from '#kjerne/typer.ts';
import Forholdssvar from '../Forholdssvar.svelte';
import { valgFraForholdssvaret } from '../forholdssvar';
import Fristsvar from '../Fristsvar.svelte';
import { valgFraFristsvaret } from '../fristsvar';
import { varsleneSomVelgesPaaNytt } from '../innsigelser';
import { valgFraSvaret } from '../kommandoer';
import { brevet } from '../lesing';
import { historikklinjene, historikkradene } from './svarhistorikken';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { reaktiv } from './reaktiv.svelte.ts';
import Vederlagssvar from '../Vederlagssvar.svelte';

afterEach(cleanup);

const sporet = (hjemmel: Innsigelseshjemmel) =>
  hjemmel === '33.6.1' || hjemmel === '33.6.2' ? 'frist' : VARSELSPOR[hjemmel];

const kravpost = (
  hjemmel: '34.3.3' | '34.4',
  post: 'P1' | 'P2',
  annetVarsel = false
): Tilfellet => {
  const f = forloep(hjemmel);
  f.krav(med('P1'));
  const dokument = f.svar({ P1: 'for sent' });
  const dag = dagenTil(f.s);
  f.krav({ [post]: annetVarsel ? 'annet varsel' : 'varselet' });
  return { s: f.s, dokument, dag };
};

const medNyttKrav = (hjemmel: '33.4' | '34.1.2' | '34.1.3'): Tilfellet => {
  const f = hjemmel === '34.1.3' ? forSent(hjemmel) : medVarselIDokumentet(hjemmel);
  f.s.send('TE', trekk(FELLES[hjemmel].spor));
  f.s.send('TE', FELLES[hjemmel].krav);
  return f;
};

interface Eksempel {
  hjemmel: Innsigelseshjemmel;
  tilfelle: string;
  saken: () => Tilfellet;
}
const samme: Eksempel[] = [
  ...FELLESBESTEMMELSENE.map((hjemmel) => ({
    hjemmel,
    tilfelle: 'ny versjon',
    saken: () => {
      const f = forSent(hjemmel);
      f.nyVersjon();
      return f;
    },
  })),
  { hjemmel: '33.6.1', tilfelle: 'samme krav', saken: motDagene },
  ...(['34.3.3', '34.4'] as const).map((hjemmel) => ({
    hjemmel,
    tilfelle: 'samme kravpost',
    saken: () => kravpost(hjemmel, 'P1'),
  })),
];
const andre: Eksempel[] = [
  ...(['33.4', '34.1.2', '34.1.3'] as const).map((hjemmel) => ({
    hjemmel,
    tilfelle: 'etter trekk',
    saken: () => medNyttKrav(hjemmel),
  })),
  {
    hjemmel: '33.6.1',
    tilfelle: 'flere dager',
    saken: () => {
      const f = motDagene();
      f.s.send('TE', fristkrav(25));
      return f;
    },
  },
  {
    hjemmel: '33.6.2',
    tilfelle: 'annen forespørsel',
    saken: () => {
      const f = forSent('33.6.2');
      f.s.send('BH', FORESPORSELEN);
      f.s.send('TE', somSvar(f.s, fristkrav(25), -1));
      return f;
    },
  },
  ...(['34.3.3', '34.4'] as const).flatMap((hjemmel) =>
    [false, true].map((annet) => ({
      hjemmel,
      tilfelle: annet ? 'annet varsel' : 'annen kravpost',
      saken: () => kravpost(hjemmel, 'P2', annet),
    }))
  ),
];

/** Skjemaet for svaret, tomt eller fylt ut fra svaret med innsigelsen. */
async function svarskjemaet({ s, dokument }: Tilfellet, hjemmel: Innsigelseshjemmel, fylt = false) {
  const kjernesak = lagKjernesak({
    sakId: SAK,
    prosjektId: 'p-1',
    part: 'BH',
    hent: async () => ({
      versjon: s.journal.at(-1)!.versjon,
      part: 'BH',
      visning: null as never,
      journal: s.journal.map(linje),
      leveringsoppdrag: [],
      catenda_lenke: null,
      sakskode: null,
      kontraktsforkortelse: null,
      kan_foreslaa_sakskode: false,
      merking: MERKING,
    }),
  });
  await kjernesak.last();
  const u = kjernesak.utledning!;
  const spor = sporet(hjemmel);
  const forrige = [...dokumenterI(u.journal)].find((d) => d.id === dokument)!.svar[0]!;
  const paaNytt = varsleneSomVelgesPaaNytt(u, spor, dokument);
  const krav = u.spor[spor].gjeldendeKrav!;
  const [Skjema, valg] = {
    forhold: () => [Forholdssvar, valgFraForholdssvaret(forrige, paaNytt)] as const,
    frist: () => [Fristsvar, valgFraFristsvaret(forrige, krav, paaNytt)] as const,
    vederlag: () => [Vederlagssvar, valgFraSvaret(forrige, krav, paaNytt)] as const,
  }[spor]();
  render(Skjema as Component<Record<string, unknown>>, {
    kjernesak,
    u,
    onbrevkontroll: () => {},
    onforkast: () => {},
    ...(fylt ? { valg: reaktiv({ ...valg, erstatter: undefined }) } : {}),
  });
  return u;
}

/** Kravet eller påberopelsen svaret i `dokument` gjaldt, med nummeret fra saken. */
const detGjaldt = (u: Utledning, dokument: string) => {
  const svaret = [...dokumenterI(u.journal)].find((d) => d.id === dokument)!.svar[0]!;
  const krav = [...dokumenterI(u.journal)].find((d) =>
    d.krav.some((k) => k.id === svaret.gjelder)
  )!;
  return `${svaret.spor === 'forhold' ? 'Påberopelsen' : 'Kravet'} i brev ${brevet(u, krav.id)!.nummer}`;
};
const tekst = (el: Element) => el.textContent!.replace(/\s+/g, ' ').trim();
const innsigelsene = () => [...document.querySelectorAll('.historikk [hidden]')];
/** Knapperaden eller valgene som innsigelsen beskriver, eller `null` når spørsmålet ikke står. */
const spoersmaalet = () =>
  document.querySelector<HTMLElement>(
    `fieldset[aria-describedby~="${innsigelsene()[0]!.id}"], [role=group][aria-describedby~="${innsigelsene()[0]!.id}"]`
  );
const punktene = () => tekst(screen.getByRole('region', { name: 'Punktene i brevet' }));
/** Panelet viser standpunktet til varselet for en kravpost når resten av posten er besvart. */
async function svarerPaaResten(hjemmel: Innsigelseshjemmel) {
  if (hjemmel === '34.1.3') {
    const hovedvarselet = screen.getByRole('group', { name: 'Har du en innsigelse mot varselet?' });
    await fireEvent.click(within(hovedvarselet).getByRole('radio', { name: 'Ingen innsigelse' }));
    await fireEvent.click(screen.getByRole('radio', { name: /^Fast sum/ }));
    await fireEvent.click(screen.getByRole('radio', { name: 'Hele' }));
  }
  if (!erKravpostvarselhjemmel(hjemmel)) return;
  await fireEvent.click(screen.getByRole('radio', { name: /krevd/ }));
}
const harFireVarselsvar = (hjemmel: Innsigelseshjemmel) => sporet(hjemmel) !== 'frist';

const POSTEN: Partial<Record<Innsigelseshjemmel, string>> = {
  '34.1.3': ', P1 Nedsatt produktivitet',
  '34.3.3': ', P1 Arbeid 1',
  '34.4': ', P1 Arbeid 1',
};
/** VS-U178 vilkår 1, slik VS-U180 endrer det: skjemaet viser også hva varselet gjaldt. */
const GJALDT: Partial<Record<Innsigelseshjemmel, string>> = {
  '34.1.3': ' Varselet gjaldt nedsatt produktivitet eller forstyrrelser på annet arbeid.',
  '34.3.3': ' Varselet gjaldt «Arbeid 1».',
  '34.4': ' Varselet gjaldt «Arbeid 1».',
};
/** Kravet etter trekket viser til et annet varsel. Innsigelsen gjaldt e-posten det forrige bygget på. */
const VARSELETS_KILDE = ' Varselet står i totalentreprenørens brev av 2. september 2026.';
describe('byggherrens tidligere svar i svarskjemaene (#3454, VS-U178)', () => {
  it.each([...samme, ...andre])(
    '§ $hjemmel, $tilfelle: skjemaet viser brevet, datoen og hva innsigelsen gjaldt, én gang',
    async ({ hjemmel, tilfelle, saken }) => {
      const f = saken();
      const u = await svarskjemaet(f, hjemmel);
      const annetVarsel =
        tilfelle === 'etter trekk' && (hjemmel === '33.4' || hjemmel === '34.1.2');
      expect(historikklinjene()).toEqual([
        `Brev ${brevet(u, f.dokument)!.nummer} av ${Number(f.dag.slice(8))}. oktober 2026: For sent. ` +
          `${detGjaldt(u, f.dokument)}${POSTEN[hjemmel] ?? ''}.${GJALDT[hjemmel] ?? ''}${annetVarsel ? VARSELETS_KILDE : ''}`,
      ]);
    }
  );

  it('§ 33.6.1, to krav besvart: hvert svar viser kravet det gjaldt, ikke et varsel', async () => {
    const f = motDagene();
    f.s.send('TE', fristkrav(25));
    const dokument = svarer(f.s, 'frist', { ...FRIST_FULLT[0], spesifisert_krav_ok: true });
    f.s.send('TE', fristkrav(26));
    const u = await svarskjemaet({ ...f, dokument }, '33.6.1');
    const nr = (id: string) => brevet(u, id)!.nummer!;
    const linjene = [...innsigelsene().at(-1)!.querySelectorAll('p')].map(tekst);
    expect(linjene).toHaveLength(2);
    for (const [i, id] of [f.dokument, dokument].entries()) {
      expect(linjene[i]).toContain(`Brev ${nr(id)} av`);
      expect(linjene[i]).toContain(`Kravet i brev ${nr(id) - 1}.`);
      expect(linjene[i]).not.toContain('Varselet');
    }
  });

  it('F3 i #3659: etter et bytte fra e-post A til e-post B viser skjemaet at innsigelsen gjaldt A', async () => {
    const s = sak(undefined, undefined, undefined, undefined, [], 1);
    const [a, b] = ['2026-10-01', '2026-10-02'].map((sendt) => {
      const rad = s.send('TE', {
        type: 'registrert_brev',
        korrespondansetype: 'e_post',
        sendt,
        beskrivelse: 'Pålegg om endret fundamentering.',
        innhold: [{ avsender: 'TE', art: 'varsel', spor: 'forhold', hjemmel: '32.2' }],
        dokumentasjon: [crypto.randomUUID()],
      });
      const [punkt] = rad.data.innhold as { varsel_id: string }[];
      return { varsel: punkt!.varsel_id, dokument: rad.event_id, dato: sendt };
    });
    s.send('TE', { ...PAABEROPELSE, varsler: [a] });
    const dokument = svarer(s, 'forhold', {
      resultat: 'avslaatt',
      grunnlag_varslet_i_tide: false,
    });
    s.send('TE', { type: 'bytte_av_varsel', fra: a!.varsel, til: [b] });
    await svarskjemaet({ s, dokument, dag: dagenTil(s) }, '32.2');
    expect(tekst(innsigelsene()[0]!)).toContain('e-post av 1. oktober 2026.');
    expect(historikkradene()[0]!.join(' ')).toContain('e-post av 1. oktober 2026.');
  });

  describe.each([
    ['tomt', false],
    ['fylt ut fra svaret med innsigelsen', true],
  ] as const)('skjemaet er %s', (_, fylt) => {
    it.each([...samme, ...andre])(
      '§ $hjemmel, $tilfelle: ingen innsigelse er valgt, og det nye standpunktet er uttrykkelig',
      async ({ hjemmel, saken }) => {
        await svarskjemaet(saken(), hjemmel, fylt);
        await svarerPaaResten(hjemmel);
        const gruppe = within(spoersmaalet()!);
        const foresporsel = hjemmel === '33.6.2';
        const valgene = gruppe.getAllByRole('radio');
        expect(valgene).toHaveLength(harFireVarselsvar(hjemmel) || foresporsel ? 4 : 2);
        for (const x of valgene) expect(x).not.toBeChecked();
        const navn = harFireVarselsvar(hjemmel)
          ? 'Ingen innsigelse'
          : foresporsel
            ? 'Svarte i tide'
            : 'Ja';
        const ingen = gruppe.getByRole('radio', { name: navn });
        const historikk = tekst(innsigelsene()[0]!);
        await fireEvent.click(ingen);
        expect(ingen).toBeChecked();
        expect(tekst(innsigelsene()[0]!)).toBe(historikk);
        expect(punktene()).toMatch(/ingen innsigelse/i);
        expect(punktene()).not.toMatch(/gir opp|frafalt|gjorde først|kom i tide/);
        if (sporet(hjemmel) === 'frist') {
          const gjenta = gruppe.getByRole('radio', {
            name: foresporsel
              ? 'Svarte for sent'
              : hjemmel === '33.4'
                ? 'Nei, kravet er tapt'
                : 'Nei, dagene begrenses',
          });
          await fireEvent.click(gjenta);
          expect(gjenta).toBeChecked();
          expect(ingen).not.toBeChecked();
          expect(tekst(innsigelsene()[0]!)).toBe(historikk);
        }
      }
    );
  });
  it.each(['34.3.3', '34.4'] as const)(
    '§ %s: to innsigelser fra samme brev vises begge når ingen av dem gjelder kravposten',
    async (hjemmel) => {
      const f = forloep(hjemmel);
      f.krav({ P1: 'varselet', P2: 'annet varsel' });
      const dokument = f.svar({ P1: 'for sent', P2: 'for sent' });
      const dag = dagenTil(f.s);
      f.varsle();
      f.krav({ P3: 'senere varsel' });
      await svarskjemaet({ s: f.s, dokument, dag }, hjemmel);
      const teksten = tekst(innsigelsene()[0]!);
      for (const post of ['P1 Arbeid 1', 'P2 Arbeid 2']) expect(teksten).toContain(post);
      expect(teksten.match(/: For sent\./g)).toHaveLength(2);
      expect(teksten).not.toContain('P3');
    }
  );

  it.each([
    ['34.3.3', 'P1'],
    ['34.3.3', 'P3'],
    ['34.4', 'P1'],
    ['34.4', 'P3'],
  ] as const)(
    '§ %s, kravet har bare %s: begge standpunktene vises med opprinnelig kravpost og varselbrev',
    async (hjemmel, post) => {
      const f = forloep(hjemmel);
      f.krav({ P1: 'varselet', P2: 'annet varsel' });
      const dokument = f.svar({ P1: 'for sent', P2: 'for sent' });
      const dag = dagenTil(f.s);
      f.krav({ [post]: 'varselet' });
      const u = await svarskjemaet({ s: f.s, dokument, dag }, hjemmel);
      const linjene = [...innsigelsene()[0]!.querySelectorAll('p')].map(tekst);
      const svaret = `Brev ${brevet(u, dokument)!.nummer} av ${Number(dag.slice(8))}. oktober 2026: For sent. ${detGjaldt(u, dokument)}`;
      expect(linjene).toEqual([
        `${svaret}${POSTEN[hjemmel]}.${GJALDT[hjemmel]} Varselet står i brev 2.`,
        `${svaret}, P2 Arbeid 2. Varselet gjaldt «Arbeid 2». Varselet står i brev 3.`,
      ]);
    }
  );

  it('§ 34.3.3: innsigelsen for den forrige kravposten og den nye nevner brevet hver sitt varsel står i (VS-U146 punkt 13)', async () => {
    const f = forloep('34.3.3');
    f.krav({ P1: 'varselet' });
    const dokument = f.svar({ P1: 'for sent' });
    const dag = dagenTil(f.s);
    f.varsle();
    f.krav({ P2: 'senere varsel' });
    const nytt = f.svar({ P2: 'for sent' });
    const u = await svarskjemaet({ s: f.s, dokument: nytt, dag }, '34.3.3');
    const linjene = [...innsigelsene()[0]!.querySelectorAll('p')].map(tekst);
    expect(linjene).toHaveLength(2);
    const brevene = [dokument, nytt].map((d) => brevet(u, d)!.nummer);
    const mot = linjene.map((x) =>
      x.match(
        /^Brev (\d+) av .*: For sent\. Kravet i brev \d+, P\d+ Arbeid \d+\. Varselet gjaldt «([^»]+)»\. Varselet står i brev (\d+)\./
      )
    );
    expect(mot.map((m) => Number(m?.[1]))).toEqual(brevene);
    expect(mot.map((m) => m![2])).toEqual(['Arbeid 1', 'Arbeid 3']);
    expect(Number(mot[0]![3])).toBeLessThan(brevene[0]!);
    expect(Number(mot[1]![3])).toBeGreaterThan(brevene[0]!);
  });

  // Der svaret på forespørselen var en begrunnelse, har spørsmålet et svar til (VS-U95), så det står under innsigelsen.
  it('§ 33.6.2, etter en begrunnelse: spørsmålet står under innsigelsen, og svaret avgjør om den gjentas', async () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', FORESPORSELEN);
    s.send('TE', {
      type: 'foresporselssvar',
      svarer_paa: [henvisningTilForesporselen(s.u().spor.frist.foresporsler[0]!)],
      utdypning: 'Omfanget er ikke kjent ennå.',
    });
    s.send('TE', FELLES['33.6.2'].krav);
    const dokument = svarer(s, 'frist', {
      ...FELLES['33.6.2'].svar(s, false),
      spesifisert_krav_ok: true,
    });
    await svarskjemaet({ s, dokument, dag: dagenTil(s) }, '33.6.2');
    const slutten = () =>
      tekst(innsigelsene()[0]!)
        .split(/: For sent\. Kravet i brev \d+\./)[1]!
        .trim();
    const valget = (navn: RegExp) => within(spoersmaalet()!).getByRole('radio', { name: navn });
    for (const x of within(spoersmaalet()!).getAllByRole('radio')) expect(x).not.toBeChecked();
    expect(slutten()).toBe('');
    await fireEvent.click(valget(/^Svarte i tide/));
    expect(slutten()).toBe('');
    expect(punktene()).toMatch(/ingen innsigelse/i);
    await fireEvent.click(valget(/^Begrunnelsen er ikke et svar/));
    expect(slutten()).toBe('');
    await fireEvent.click(valget(/^Svarte for sent/));
    expect(valget(/^Svarte for sent/)).toBeChecked();
    expect(slutten()).toBe('');
  });
});
