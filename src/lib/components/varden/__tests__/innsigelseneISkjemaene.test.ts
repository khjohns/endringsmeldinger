/**
 * Byggherrens tidligere innsigelse i svarskjemaene, for hver bestemmelse og hvert utfall (#3454, VS-U146 punkt 12–14). Tilfellene er de samme som testene for kjernen bruker (`innsigelsestilfeller.ts`).
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import type { Component } from 'svelte';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { linje, MERKING, SAK } from '#lib/kjernesak/__tests__/provejournal.ts';
import { henvisningTilForesporselen } from '#kjerne/utledning/foresporsler.ts';
import { dokumenterI } from '#kjerne/format/leser.ts';
import { PAABEROPELSE, sak } from '#kjerne/tester/brevsak.ts';
import { dagenTil, forloep } from '#kjerne/tester/innsigelsesforloep.ts';
import {
  FELLES,
  FORESPORSELEN,
  svarer,
  TILFELLENE,
  tilfellene,
  type Tilfellet,
} from '#kjerne/tester/innsigelsestilfeller.ts';
import { erKravpostvarselhjemmel, type Innsigelseshjemmel } from '#kjerne/typer.ts';
import Forholdssvar from '../Forholdssvar.svelte';
import { valgFraForholdssvaret } from '../forholdssvar';
import Fristsvar from '../Fristsvar.svelte';
import { valgFraFristsvaret } from '../fristsvar';
import { varsleneSomVelgesPaaNytt } from '../innsigelser';
import { valgFraSvaret } from '../kommandoer';
import { brevet } from '../lesing';
import { reaktiv } from './reaktiv.svelte.ts';
import Vederlagssvar from '../Vederlagssvar.svelte';

afterEach(cleanup);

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
  const { spor } = TILFELLENE[hjemmel];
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

const tekst = (el: Element) => el.textContent!.replace(/\s+/g, ' ').trim();
const innsigelsene = () => [...document.querySelectorAll('.innsigelsen')];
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
const GIR_OPP = 'Du gir opp innsigelsen.';
/** Svaret på forholdet og vederlaget gjentar ikke innsigelsen av seg selv, og har fire svar (VS-U146 punkt 12 og 14). */
const harFireVarselsvar = (hjemmel: Innsigelseshjemmel) => TILFELLENE[hjemmel].spor !== 'frist';

/** Innsigelsen med ordene for bestemmelsen, og for kravposten når den ikke står. */
const ORDENE: Record<Innsigelseshjemmel, (kravposten: boolean) => string> = {
  '32.2': () => 'varselet kom for sent',
  '33.4': () => 'varselet kom for sent',
  '33.6.1': () => 'kravet ble spesifisert for sent',
  '33.6.2': () => 'svaret på forespørselen om dagene kom for sent',
  '34.1.2': () => 'varselet kom for sent',
  '34.1.3': (kravposten) =>
    `varselet kom for sent${kravposten ? ' for P1 Nedsatt produktivitet' : ''}`,
  '34.3.3': (kravposten) => `varselet kom for sent${kravposten ? ' for P1 Arbeid 1' : ''}`,
  '34.4': (kravposten) =>
    `totalentreprenøren ikke varslet før arbeidet${kravposten ? ' med P1 Arbeid 1' : ''} ble igangsatt`,
};
const TITTELEN: Partial<Record<Innsigelseshjemmel, string>> = {
  '34.1.3': 'Varselet om særskilt vederlagsjustering (punkt 34.1.3). ',
  '34.3.3': 'Varselet om justering av enhetsprisene (punkt 34.3.3). ',
  '34.4': 'Varselet før regningsarbeidet settes i gang (punkt 34.4). ',
};
const ETTER = (hjemmel: Innsigelseshjemmel, utfall: string) => {
  if (utfall === 'staar') return '';
  // Varselet etter punkt 34.1.3 hører til en kravpost (OV-U152).
  if (hjemmel === '34.1.3' || erKravpostvarselhjemmel(hjemmel))
    return ' Innsigelsen gjelder ikke P2.';
  if (hjemmel === '33.6.2') return ' Innsigelsen gjaldt svaret på en tidligere forespørsel.';
  return ` Innsigelsen gjaldt et ${hjemmel === '33.6.1' ? 'tidligere krav' : 'annet varsel'}.`;
};

describe('byggherrens tidligere innsigelse i svarskjemaene (#3454)', () => {
  it.each(tilfellene())(
    '§ $hjemmel, $tilfelle: skjemaet viser brevet, datoen og hva innsigelsen gjaldt, én gang',
    async ({ hjemmel, utfall, saken }) => {
      const f = saken();
      const u = await svarskjemaet(f, hjemmel);
      expect(innsigelsene().map(tekst)).toEqual([
        `${TITTELEN[hjemmel] ?? ''}Du har gjort gjeldende i brev ${brevet(u, f.dokument)!.nummer} av ` +
          `${Number(f.dag.slice(8))}. oktober 2026 at ${ORDENE[hjemmel](utfall !== 'staar')}.` +
          ETTER(hjemmel, utfall),
      ]);
    }
  );

  describe.each([
    ['tomt', false],
    ['fylt ut fra svaret med innsigelsen', true],
  ] as const)('skjemaet er %s', (_, fylt) => {
    it.each(tilfellene().filter((x) => x.utfall === 'staar' && harFireVarselsvar(x.hjemmel)))(
      '§ $hjemmel: innsigelsen som står, velges på nytt og frafalles med «Ingen innsigelse» (VS-U146 punkt 12)',
      async ({ hjemmel, saken }) => {
        await svarskjemaet(saken(), hjemmel, fylt);
        await svarerPaaResten(hjemmel);
        const valgene = within(spoersmaalet()!).getAllByRole('radio');
        expect(valgene).toHaveLength(4);
        for (const x of valgene) expect(x).not.toBeChecked();
        expect(punktene()).not.toContain('Du gir opp innsigelsen');
        await fireEvent.click(
          within(spoersmaalet()!).getByRole('radio', { name: 'Ingen innsigelse' })
        );
        expect(punktene()).toContain('Du gir opp innsigelsen i brev');
      }
    );

    it.each(tilfellene().filter((x) => x.utfall === 'staar' && !harFireVarselsvar(x.hjemmel)))(
      '§ $hjemmel: byggherren velger på nytt om innsigelsen skal frafalles eller gjentas (VS-U146 punkt 12)',
      async ({ hjemmel, saken }) => {
        const f = saken();
        const u = await svarskjemaet(f, hjemmel, fylt);
        const brev = `Du gir opp innsigelsen i brev ${brevet(u, f.dokument)!.nummer} om at`;
        const svar = (name: string) => within(spoersmaalet()!).getByRole('radio', { name });
        const foresporsel = hjemmel === '33.6.2';
        const valgene = within(spoersmaalet()!).getAllByRole('radio');
        expect(valgene).toHaveLength(foresporsel ? 4 : 2);
        for (const x of valgene) expect(x).not.toBeChecked();
        expect(punktene()).not.toContain(brev);
        await fireEvent.click(svar(foresporsel ? 'Svarte i tide' : 'Ja'));
        expect(screen.getByText(/Du gir opp innsigelsen\.$/)).toBeVisible();
        expect(punktene()).toContain(brev);
        const gjenta = svar(
          foresporsel
            ? 'Svarte for sent'
            : hjemmel === '33.4'
              ? 'Nei, kravet er tapt'
              : 'Nei, dagene begrenses'
        );
        await fireEvent.click(gjenta);
        expect(gjenta).toBeChecked();
        expect(screen.queryByText(/Du gir opp innsigelsen\.$/)).toBeNull();
        expect(punktene()).not.toContain(brev);
      }
    );

    it.each(tilfellene().filter((x) => x.utfall === 'vises'))(
      '§ $hjemmel, $tilfelle: ingenting er valgt når innsigelsen gjaldt noe annet',
      async ({ hjemmel, saken }) => {
        await svarskjemaet(saken(), hjemmel, fylt);
        // Et utkast fylt ut fra forrige svar har den tidligere forespørselen valgt, og viser bare innsigelsene mot den.
        const valgene =
          fylt && hjemmel === '33.6.2'
            ? screen.getAllByRole('radio', { name: /^Svar(te|et mangler)|^Mangler og kom/ })
            : within(spoersmaalet()!).getAllByRole('radio');
        expect(valgene).toHaveLength(harFireVarselsvar(hjemmel) || hjemmel === '33.6.2' ? 4 : 2);
        for (const x of valgene) expect(x).not.toBeChecked();
      }
    );
  });

  // VS-U146 punkt 12 og VS-U171: Innsigelsen mot et annet varsel eller for en annen kravpost er ikke gitt opp.
  it.each(tilfellene().filter((x) => x.utfall === 'vises'))(
    '§ $hjemmel, $tilfelle: skjemaet sier hva innsigelsen gjaldt, og «i tide» gir den ikke opp',
    async ({ hjemmel, tilfelle, saken }) => {
      await svarskjemaet(saken(), hjemmel);
      await svarerPaaResten(hjemmel);
      expect(tekst(innsigelsene()[0]!), tilfelle).toContain(ETTER(hjemmel, 'vises'));
      await fireEvent.click(
        within(spoersmaalet()!).getByRole('radio', {
          name: harFireVarselsvar(hjemmel)
            ? 'Ingen innsigelse'
            : hjemmel === '33.6.2'
              ? 'Svarte i tide'
              : 'Ja',
        })
      );
      expect(screen.queryByText(/^Du gir opp innsigelsen\./)).toBeNull();
      expect(punktene()).not.toContain('Du gir opp innsigelsen i brev');
    }
  );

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
      expect(teksten.match(/Innsigelsen gjelder ikke P3\./g)).toHaveLength(2);
    }
  );

  // Ordlyden er godkjent av oppdragsgiver 24.12 (#3463). Etter punkt 34.4 nevner setningen ikke varselet.
  it.each([
    [
      '34.3.3',
      'P1',
      'varselet i brev 3 kom for sent for P2 Arbeid 2',
      'varselet i brev 2 kom for sent.',
    ],
    [
      '34.3.3',
      'P3',
      'varselet i brev 3 kom for sent for P2 Arbeid 2',
      'varselet i brev 2 kom for sent for P1 Arbeid 1.',
    ],
    [
      '34.4',
      'P1',
      'totalentreprenøren ikke varslet før arbeidet med P2 Arbeid 2 ble igangsatt',
      'totalentreprenøren ikke varslet før arbeidet ble igangsatt.',
    ],
    [
      '34.4',
      'P3',
      'totalentreprenøren ikke varslet før arbeidet med P2 Arbeid 2 ble igangsatt',
      'totalentreprenøren ikke varslet før arbeidet med P1 Arbeid 1 ble igangsatt.',
    ],
  ] as const)(
    '§ %s, kravet har bare %s: innsigelsen for P2 vises sammen med den for P1, med brevet varselet står i (VS-U146 punkt 13)',
    async (hjemmel, post, forP2, denAndre) => {
      const f = forloep(hjemmel);
      f.krav({ P1: 'varselet', P2: 'annet varsel' });
      const dokument = f.svar({ P1: 'for sent', P2: 'for sent' });
      const dag = dagenTil(f.s);
      f.krav({ [post]: 'varselet' });
      const u = await svarskjemaet({ s: f.s, dokument, dag }, hjemmel);
      const linjene = [...innsigelsene()[0]!.querySelectorAll('p')].map(tekst);
      expect(linjene).toHaveLength(2);
      const du = `Du har gjort gjeldende i brev ${brevet(u, dokument)!.nummer} av ${Number(dag.slice(8))}. oktober 2026 at`;
      const ikke = `Innsigelsen gjelder ikke ${post}.`;
      // Innsigelsen som står for kravposten, kommer sist.
      const ventet =
        post === 'P1'
          ? [`${du} ${forP2}. ${ikke}`, `${du} ${denAndre}`]
          : [`${du} ${denAndre} ${ikke}`, `${du} ${forP2}. ${ikke}`];
      expect(linjene).toEqual([`${TITTELEN[hjemmel]}${ventet[0]}`, ventet[1]]);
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
      x.match(/i brev (\d+) av .* at varselet i brev (\d+) kom for sent(?: for P1 Arbeid 1)?\./)
    );
    expect(mot.map((m) => Number(m?.[1]))).toEqual(brevene);
    expect(Number(mot[0]![2])).toBeLessThan(brevene[0]!);
    expect(Number(mot[1]![2])).toBeGreaterThan(brevene[0]!);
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
    const slutten = () => tekst(innsigelsene()[0]!).split('kom for sent.')[1]!.trim();
    const valget = (navn: RegExp) => within(spoersmaalet()!).getByRole('radio', { name: navn });
    for (const x of within(spoersmaalet()!).getAllByRole('radio')) expect(x).not.toBeChecked();
    expect(slutten()).toBe('');
    await fireEvent.click(valget(/^Svarte i tide/));
    expect(slutten()).toBe(GIR_OPP);
    await fireEvent.click(valget(/^Begrunnelsen er ikke et svar/));
    expect(slutten()).toBe('');
    await fireEvent.click(valget(/^Svarte for sent/));
    expect(valget(/^Svarte for sent/)).toBeChecked();
    expect(slutten()).toBe('');
  });
});
