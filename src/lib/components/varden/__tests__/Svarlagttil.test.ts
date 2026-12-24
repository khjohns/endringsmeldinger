/**
 * Byggherrens svar på vederlaget lagt til fra korrespondansen (BF-49, OV-U80, OV-U98), med forløpet
 * BF-49 i minnet og kjernen som tar imot kommandoen: valget om varselet der innsigelsen står (U-7,
 * D-8), svaret med en tidligere dato (D-7), varselet i et eldre krav (U-15, D-15), avbruddet (U-9,
 * D-12), aksepten på dagen (D-9) og byggherrens egen endringsordre (U-13, D-11).
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { finnForloep, lagDemosak } from '#lib/kjernesak/demosak.ts';
import { minnebane } from '#kjerne/tester/bane.ts';
import { kjoer, type Forloep } from '#kjerne/tester/kjoerer.ts';
import type { Part } from '#kjerne/typer.ts';
import { linje, MERKING } from '#lib/kjernesak/__tests__/provejournal.ts';
import Fristsvar from '#lib/components/varden/Fristsvar.svelte';
import Vederlagssvar from '#lib/components/varden/Vederlagssvar.svelte';
import Forholdssvar from '#lib/components/varden/Forholdssvar.svelte';
import Korrespondanseskjema from '#lib/components/varden/Korrespondanseskjema.svelte';
import { utkastgrensen } from './utkastgrensen.ts';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import {
  type Korrespondansevalg,
  svaretLagtTilErstatter,
} from '#lib/components/varden/korrespondansen.ts';
import { FORHOLDSSVAR, LEGG_TIL, SAKEN, SKJEMA } from '#lib/components/varden/tekster/index.ts';

async function saken(punkt: string, part: Part) {
  const demosak = lagDemosak(finnForloep('BF-49')!, punkt, part);
  const sendt: Record<string, unknown>[] = [];
  const kjernesak = lagKjernesak({
    sakId: demosak.sakId,
    prosjektId: 'demo',
    part,
    hent: demosak.hent,
    send: async (...a: Parameters<typeof demosak.send>) => {
      sendt.push(a[3] as Record<string, unknown>);
      return demosak.send(...a);
    },
    // jsdom har ikke `File.arrayBuffer`, som demosaken regner summen av.
    lastOppVedlegg: (sak, fil, prosjekt) =>
      demosak.lastOppVedlegg(
        sak,
        Object.assign(fil, { arrayBuffer: async () => new ArrayBuffer(8) }),
        prosjekt
      ),
  });
  await kjernesak.last();
  // Dokumentet er lastet opp i demosaken, så kjernen finner det (`mellomlager`).
  const vedlegg = await kjernesak.lastOppVedlegg(
    new File(['%PDF-1.4'], 'eposten.pdf', { type: 'application/pdf' })
  );
  const eposten = (dato: string): Korrespondansevalg => ({
    type: 'e_post',
    sendemaate: null,
    dato,
    vedlegg: [vedlegg],
    beskrivelse: 'Svar på kravet om justerte enhetspriser',
  });
  return { kjernesak, sendt, eposten };
}

async function vederlagssvaret(punkt: string, dato: string) {
  const { kjernesak, sendt, eposten } = await saken(punkt, 'BH');
  let lagtTil = false;
  render(Vederlagssvar, {
    kjernesak,
    u: kjernesak.utledning!,
    onbrevkontroll: () => {
      throw new Error('Et svar lagt til går ikke til brevkontrollen');
    },
    onforkast: () => {},
    lagtTil: eposten(dato),
    onendre: () => {},
    onlagttil: () => (lagtTil = true),
  });
  return { kjernesak, sendt, lagtTil: () => lagtTil };
}

const radio = (navn: string | RegExp, i = 0) =>
  fireEvent.click(screen.getAllByRole('radio', { name: navn })[i]!);
const leggTil = () =>
  fireEvent.click(screen.getAllByRole('button', { name: LEGG_TIL.leggTilSvaret })[0]!);
// Valget om varselet i et svar lagt til har det tredje svaret om at svaret ikke sier noe om varselet.
const gjelderInnsigelsen = () =>
  screen.queryAllByRole('group', { name: 'Gjelder innsigelsen P2?' });
const omVarselet = () =>
  screen
    .queryAllByRole('group', { name: /^Ble det varslet/ })
    .filter((g) => within(g).queryByRole('radio', { name: LEGG_TIL.ikkeOmtalt }));

/**
 * Godtar oppgjørsformen og justeringen i hver kravpost og åpner P2, der byggherren må ta stilling til
 * innsigelsen fra svaret bare på varselet (kontrollpunktet `bh-svarer-med-innsigelsen-som-staar` i BF-49).
 */
async function svarPaaPostene() {
  await fireEvent.click(screen.getByRole('button', { name: /^Godta oppgjørsformen/ }));
  await radio('Godtar justeringen');
  await fireEvent.click(screen.getByRole('button', { name: /P2$/ }));
  await radio('Godtar justeringen');
}

/** Fyller ut e-posten fra byggherren 10.10.2026 som svar i «Legg til korrespondanse» og går videre. */
async function eposteneSomSvar() {
  await fireEvent.click(await screen.findByRole('button', { name: LEGG_TIL.tittel }));
  await radio('E-post');
  await radio('Byggherren');
  await fireEvent.input(screen.getByLabelText('Datoen det ble sendt'), {
    target: { value: '2026-10-10' },
  });
  const fil = new File(['%PDF-1.4'], 'eposten.pdf', { type: 'application/pdf' });
  await fireEvent.change(document.querySelector('input[type=file]')!, {
    target: { files: [fil] },
  });
  await screen.findByText('eposten.pdf');
  await fireEvent.input(screen.getByRole('textbox', { name: /Kort beskrivelse/ }), {
    target: { value: 'Svar på kravet' },
  });
  await radio(LEGG_TIL.merke.svar);
  await fireEvent.click(screen.getByRole('button', { name: LEGG_TIL.gaaVidere }));
}

afterEach(cleanup);

describe('svaret lagt til der byggherren må ta stilling til innsigelsen mot varselet (U-7, D-8, VS-U137 punkt 5)', () => {
  it('skjemaet viser innsigelsen med brevet den sto i, og spør om den gjelder kravposten, uten forhåndsvalg', async () => {
    await vederlagssvaret('bh-svarer-med-innsigelsen-som-staar', '2026-10-10');
    // P1 viser til et annet varsel og har de vanlige valgene.
    expect(gjelderInnsigelsen()).toHaveLength(0);
    await fireEvent.click(screen.getByRole('button', { name: /P2$/ }));
    expect(screen.getByText(/^Du har gjort gjeldende i brev 4/)).toHaveTextContent(
      /at varselet kom for sent\.$/
    );
    const [gruppe] = gjelderInnsigelsen();
    const valg = within(gruppe!).getAllByRole('radio');
    expect(valg.map((r) => r.closest('label')!.textContent!.trim())).toEqual([
      'Ja, varselet kom for sent for P2',
      'Nei, innsigelsen gjelder ikke P2',
      LEGG_TIL.tausOmVarselet,
    ]);
    expect(valg.some((r) => (r as HTMLInputElement).checked)).toBe(false);
  });

  it('uten valget legges ingenting til, og feilmeldingen står (U-7)', async () => {
    const { sendt } = await vederlagssvaret('bh-svarer-med-innsigelsen-som-staar', '2026-10-10');
    await svarPaaPostene();
    await leggTil();
    expect(sendt).toEqual([]);
    expect(screen.getAllByText(`P2: ${LEGG_TIL.svaretOmVarseletMangler}`).length).toBeGreaterThan(
      0
    );
  });

  it('valget om at svaret ikke sier noe om varselet, sender kravposten uten standpunkt til varselet, og kjernen legger svaret til (D-8)', async () => {
    const { sendt, lagtTil } = await vederlagssvaret(
      'bh-svarer-med-innsigelsen-som-staar',
      '2026-10-10'
    );
    await svarPaaPostene();
    await radio(LEGG_TIL.tausOmVarselet);
    await leggTil();
    await vi.waitFor(() => expect(lagtTil()).toBe(true));
    const k = sendt[0] as {
      type: string;
      sendt: string;
      svar: { vurderinger: { kravposter: Record<string, unknown>[] } }[];
    };
    expect(k).toMatchObject({ type: 'brev', sendt: '2026-10-10', korrespondansetype: 'e_post' });
    expect(k.svar[0]!.vurderinger.kravposter.every((p) => !('varslet_i_tide' in p))).toBe(true);
  });

  it('ja gir setningen om at svarene under er subsidiære (#3024)', async () => {
    await vederlagssvaret('bh-svarer-med-innsigelsen-som-staar', '2026-10-10');
    await svarPaaPostene();
    expect(screen.queryByText('Svarene under om P2 er subsidiære.')).toBeNull();
    await radio(/^Ja, varselet kom for sent for P2/);
    expect(screen.getByText('Svarene under om P2 er subsidiære.')).toBeInTheDocument();
  });

  it('ja gjør innsigelsen gjeldende for kravposten i svaret (VS-U137 punkt 11)', async () => {
    const { sendt, lagtTil } = await vederlagssvaret(
      'bh-svarer-med-innsigelsen-som-staar',
      '2026-10-10'
    );
    await svarPaaPostene();
    await radio(/^Ja, varselet kom for sent for P2/);
    await leggTil();
    await vi.waitFor(() => expect(lagtTil()).toBe(true));
    const poster = (sendt[0] as { svar: { vurderinger: { kravposter: object[] } }[] }).svar[0]!
      .vurderinger.kravposter;
    expect(poster).toContainEqual(expect.objectContaining({ varslet_i_tide: false }));
  });

  it('kontrollsak: et svar fra løsningen har ikke det tredje valget, og gjentar innsigelsen som en setning (VS-U77 punkt 9)', async () => {
    const { kjernesak } = await saken('bh-svarer-med-innsigelsen-som-staar', 'BH');
    render(Vederlagssvar, {
      kjernesak,
      u: kjernesak.utledning!,
      onbrevkontroll: () => {},
      onforkast: () => {},
    });
    expect(omVarselet()).toHaveLength(0);
    expect(screen.queryByText(LEGG_TIL.tausOmVarselet)).toBeNull();
  });
});

describe('svaret lagt til med en tidligere dato (D-7, OV-U98)', () => {
  it('svaret sendt før innsigelsen gjelder kravet i brev 3, og har ikke valget om innsigelsen (variant D)', async () => {
    const { sendt, lagtTil, kjernesak } = await vederlagssvaret(
      'bh-svarer-med-innsigelsen-som-staar',
      '2026-10-03'
    );
    expect(omVarselet()).toHaveLength(0);
    expect(document.querySelector('.gjelder')).toHaveTextContent(/^i brev 3 av /);
    await radio(/^Enhetspriser, krevd/);
    await radio('Godtar justeringen');
    await leggTil();
    await vi.waitFor(() => expect(lagtTil()).toBe(true));
    const u = kjernesak.utledning!;
    const k1 = u.spor.vederlag.krav.find((k) => k.id !== u.spor.vederlag.gjeldendeKrav!.id)!;
    expect((sendt[0] as { svar: { gjelder: string }[] }).svar[0]!.gjelder).toBe(k1.id);
  });
});

describe('varselet i et eldre krav (U-15, D-15, OV-U120)', () => {
  it('teksten viser datoen som gjelder og viser til rettingen (#2525, MM-U63)', () => {
    const krav = {
      id: 'K2',
      nummer: null,
      registrert: '2026-10-02',
      omtale: 'totalentreprenørens brev av 26. september 2026',
      art: 'registrert',
    } as const;
    const retting = { ...krav, id: 'D4', nummer: 4 };
    expect(LEGG_TIL.varseletErEldreKrav(krav, '2026-09-27', retting, 'P1')).toBe(
      'Varselet for P1 ble gitt med kravet i totalentreprenørens brev av 26. september 2026. Datoen for kravet er 27. september 2026, rettet i brev 4.'
    );
  });

  it('byggherren ser ved kravposten at varselet er det eldre kravet, og får ikke valget om innsigelsen for posten', async () => {
    await vederlagssvaret('bh-svarer-etter-det-eldre-kravet', '2026-10-13');
    expect(
      screen.getByText(/^Varselet for P1 ble gitt med kravet i .*28\. september 2026/)
    ).toBeInTheDocument();
    expect(omVarselet()).toHaveLength(0);
    // Kontrollsak: innsigelsen mot varselet for P2 må byggherren ta stilling til.
    await fireEvent.click(screen.getByRole('button', { name: /P2$/ }));
    expect(gjelderInnsigelsen()).toHaveLength(1);
  });

  it('høyre kolonne sier ved det eldre kravet at det er varselet for posten, og raden sier det ikke', async () => {
    const { kjernesak } = await saken('bh-svarer-etter-det-eldre-kravet', 'BH');
    render(Vardensak, { kjernesak, spor: 'vederlag' });
    // Innholdet står i høyre kolonne, ikke i raden (system.md, «Brevtråden, versjon 3», U-16 i BF-49).
    const tittelen = await screen.findByRole('button', {
      name: /^Krav om justerte enhetspriser for pelingen/,
    });
    await fireEvent.click(tittelen);
    expect(tittelen.closest('li')).not.toHaveTextContent('Varselet for P1');
    expect(
      await screen.findByText('Varselet for P1 ble gitt med dette kravet.')
    ).toBeInTheDocument();
  });
});

describe('skjemaet lukkes uten at svaret er lagt til (U-9, D-12)', () => {
  it('«Legg til som dokumentasjon» legger korrespondansen til med merket, uten svaret', async () => {
    const { kjernesak, sendt, eposten } = await saken('bh-svarer-med-innsigelsen-som-staar', 'BH');
    const avbrudd = vi.fn(async () => {
      sendt.push({ avbrutt: true });
      return null;
    });
    render(Vederlagssvar, {
      kjernesak,
      u: kjernesak.utledning!,
      onbrevkontroll: () => {},
      onforkast: () => {
        throw new Error('Utkastet skal ikke forkastes');
      },
      lagtTil: eposten('2026-10-10'),
      onavbrudd: avbrudd,
    });
    await fireEvent.click(screen.getByRole('button', { name: 'Forkast utkast' }));
    const dialog = screen.getByRole('dialog', { hidden: true });
    expect(within(dialog).getByText(LEGG_TIL.avbrudd.tittel('svar'))).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: LEGG_TIL.avbrudd.tilbake, hidden: true }));
    await fireEvent.click(
      within(dialog).getByRole('button', { name: LEGG_TIL.avbrudd.ja, hidden: true })
    );
    await vi.waitFor(() => expect(avbrudd).toHaveBeenCalledOnce());
  });

  it('Vardensak sender dokumentasjonen med `ikke_fylt_ut`, og kjernen tar den imot', async () => {
    const { kjernesak, sendt } = await saken('bh-svarer-med-innsigelsen-som-staar', 'BH');
    render(Vardensak, { kjernesak, spor: 'vederlag' });
    await eposteneSomSvar();
    await fireEvent.click(screen.getByRole('button', { name: 'Forkast utkast' }));
    await fireEvent.click(screen.getByRole('button', { name: LEGG_TIL.avbrudd.ja, hidden: true }));
    await vi.waitFor(() =>
      expect(sendt.at(-1)).toMatchObject({
        type: 'registrert_brev',
        spor: ['vederlag'],
        sendt: '2026-10-10',
        ikke_fylt_ut: 'svar',
      })
    );
    expect(await screen.findByText(LEGG_TIL.avbrudd.lagtTil)).toBeInTheDocument();
    expect(kjernesak.utledning!.registrerteBrev.at(-1)).toBeDefined();
  });
});

describe('utkastet til svaret lagt til (U-7, code-review i #2508)', () => {
  it('starter tomt, også når byggherren har valgt noe i et svar fra løsningen', async () => {
    const { kjernesak } = await saken('bh-svarer-med-innsigelsen-som-staar', 'BH');
    render(Vardensak, { kjernesak, spor: 'vederlag' });
    await fireEvent.click(await screen.findByRole('button', { name: 'Svar på kravet' }));
    await radio('Godtar justeringen');
    expect(screen.getAllByRole('radio', { name: 'Godtar justeringen' })[0]).toBeChecked();
    await fireEvent.click(screen.getByRole('link', { name: /Tilbake til vederlagsjusteringen/ }));
    await eposteneSomSvar();
    expect(
      screen
        .getAllByRole('radio', { name: 'Godtar justeringen' })
        .some((r) => (r as HTMLInputElement).checked)
    ).toBe(false);
  });
});

describe('aksepten lagt til gjelder svaret som gjaldt på dagen (D-9, G-7)', () => {
  it('totalentreprenøren får bare svarene som gjaldt på datoen', async () => {
    const { kjernesak } = await saken('bh-har-svart-paa-kravet', 'TE');
    render(Korrespondanseskjema, {
      kjernesak,
      grense: utkastgrensen(kjernesak),
      u: kjernesak.utledning!,
      spor: 'vederlag',
      onneste: () => {},
      onlagttil: () => {},
      onavbryt: () => {},
    });
    await radio('E-post');
    await radio('Totalentreprenøren');
    await fireEvent.input(screen.getByLabelText('Datoen det ble sendt'), {
      target: { value: '2026-10-11' },
    });
    await radio(LEGG_TIL.merke.aksept);
    const svarene = within(screen.getByRole('group', { name: LEGG_TIL.svaret })).getAllByRole(
      'radio'
    );
    // Svarene i sporet er e-posten 3. og 10. oktober og brev 6; bare e-posten 10. oktober gjaldt.
    expect(kjernesak.utledning!.spor.vederlag.svar.length).toBeGreaterThan(1);
    expect(svarene.map((r) => r.closest('label')!.textContent!.trim())).toEqual([
      expect.stringContaining('10. oktober 2026'),
    ]);
  });
});

describe('byggherrens egen endringsordre lagt til som svar på forholdet (U-13, D-11, OV-U6)', () => {
  async function forholdssvaret() {
    const { kjernesak, sendt, eposten } = await saken('kravet-retter-dokumentasjonen', 'BH');
    let lagtTil = false;
    render(Forholdssvar, {
      kjernesak,
      u: kjernesak.utledning!,
      onbrevkontroll: () => {},
      onforkast: () => {},
      lagtTil: { ...eposten('2026-10-12'), type: 'brev', sendemaate: 'post' },
      onendre: () => {},
      onlagttil: () => (lagtTil = true),
    });
    return { sendt, lagtTil: () => lagtTil };
  }

  it('«Ikke omtalt» om varselet sender svaret uten standpunkt til varselet etter punkt 32.2, og kjernen legger det til (VS-U119)', async () => {
    const { sendt, lagtTil } = await forholdssvaret();
    await radio(LEGG_TIL.ikkeOmtalt);
    await radio(FORHOLDSSVAR.avslaar);
    await leggTil();
    await vi.waitFor(() => expect(lagtTil()).toBe(true));
    const svaret = (sendt[0] as { svar: { vurderinger: Record<string, unknown> } }).svar;
    expect(svaret.vurderinger).not.toHaveProperty('grunnlag_varslet_i_tide');
  });

  it('punktet om varselet i oversikten over svaret er besvart med valget «Ikke omtalt» (VS-U119, U-7 i BF-49)', async () => {
    await forholdssvaret();
    const ubesvart = () => screen.queryAllByText(SKJEMA.ikkeBesvart).length;
    const foer = ubesvart();
    await radio(LEGG_TIL.ikkeOmtalt);
    expect(ubesvart()).toBe(foer - 1);
  });

  it('valget står bare med standpunktet «godkjent», og sendes som et nytt svar med endringsordren', async () => {
    const { sendt, lagtTil } = await forholdssvaret();
    await radio(FORHOLDSSVAR.varselNei);
    await radio(FORHOLDSSVAR.avslaar);
    expect(screen.queryByText(FORHOLDSSVAR.egenEndringsordre)).toBeNull();
    await radio(FORHOLDSSVAR.enigEndringsordre);
    expect(screen.getByText(FORHOLDSSVAR.egenEndringsordreHjelp)).toBeInTheDocument();
    await fireEvent.click(screen.getByRole('checkbox', { name: FORHOLDSSVAR.egenEndringsordre }));
    await leggTil();
    await vi.waitFor(() => expect(lagtTil()).toBe(true));
    expect(sendt[0]).toMatchObject({ type: 'revisjon', endringsordre: true, sendt: '2026-10-12' });
  });

  it('kontrollsak: uten avkrysningen sendes svaret uten endringsordren', async () => {
    const { sendt, lagtTil } = await forholdssvaret();
    await radio(FORHOLDSSVAR.varselNei);
    await radio(FORHOLDSSVAR.enigEndringsordre);
    await leggTil();
    await vi.waitFor(() => expect(lagtTil()).toBe(true));
    expect(sendt[0]).not.toHaveProperty('endringsordre');
  });
});

describe('kravet om forholdet lagt til (D-5, G-8)', () => {
  it('totalentreprenøren kan legge til et krav i forholdet, og det legges til herfra uten skjemaet', async () => {
    const { kjernesak } = await saken('te-aapner-traaden', 'TE');
    render(Korrespondanseskjema, {
      kjernesak,
      grense: utkastgrensen(kjernesak),
      u: kjernesak.utledning!,
      spor: 'forhold',
      onneste: () => {
        throw new Error('Kravet om forholdet går ikke videre');
      },
      onlagttil: () => {},
      onavbryt: () => {},
    });
    await radio('E-post');
    await radio('Totalentreprenøren');
    await fireEvent.input(screen.getByLabelText('Datoen det ble sendt'), {
      target: { value: '2026-10-12' },
    });
    await radio(LEGG_TIL.merke.krav);
    expect(screen.getByRole('button', { name: LEGG_TIL.leggTil })).toBeInTheDocument();
    expect(screen.queryByText(SAKEN.kontraktsforhold)).toBeNull();
  });
});

/** Saken med stegene, i minnet, sett av byggherren. */
async function sakenMed(forloep: Forloep) {
  const bane = minnebane({ sakstittel: 'Drensledningen' });
  await kjoer(forloep, bane);
  const journal = await bane.journal();
  const sendt: Record<string, unknown>[] = [];
  const kjernesak = lagKjernesak({
    sakId: bane.sakId,
    prosjektId: 'p-1',
    part: 'BH',
    hent: async () => ({
      versjon: journal.at(-1)!.versjon,
      part: 'BH',
      visning: null as never,
      journal: journal.map(linje),
      leveringsoppdrag: [],
      catenda_lenke: null,
      sakskode: null,
      kontraktsforkortelse: null,
      kan_foreslaa_sakskode: false,
      merking: MERKING,
    }),
    send: async (...a: unknown[]) => {
      sendt.push(a[3] as Record<string, unknown>);
      return { utfall: 'bekreftet', versjon: journal.at(-1)!.versjon } as never;
    },
    lastOppVedlegg: async () => ({
      vedlegg_id: '00000000-0000-4000-8000-000000003448',
      filnavn: 'eposten.pdf',
      stoerrelse: 8,
      innhold_sha256: 'a'.repeat(64),
    }),
  });
  await kjernesak.last();
  return { kjernesak, sendt };
}

describe('svaret sendt mellom aksepten av avslaget og en ny påberopelse (#3392, OV-U143)', () => {
  const paaberopelsen = {
    handling: 'krav',
    spor: 'forhold',
    hovedkategori: 'endring',
    underkategori: 'irregulaer_endring',
    dato: '2026-08-15',
  };
  const avslag = [{ spor: 'forhold', navn: 'S-g1', resultat: 'avslaatt', varslet_i_tide: true }];
  const forloep: Forloep = {
    id: 'svar-foer-ny-paaberopelse',
    rader: [],
    start: null,
    kontroller: [],
    steg: [
      { ...paaberopelsen, navn: 'K-g1', sendt: '2026-08-20' },
      { handling: 'brev', navn: 'D2', sendt: '2026-08-25', svar: avslag },
      { handling: 'aksept', spor: 'forhold', navn: 'A1', sendt: '2026-09-01' },
      {
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v1',
        sendt: '2026-09-05',
        kravposter: [{ belop: 50000 }],
      },
      {
        handling: 'krav',
        spor: 'frist',
        navn: 'K-f1',
        sendt: '2026-09-05',
        frister: [{ frist_id: 1, dager: 10 }],
      },
      { ...paaberopelsen, navn: 'K-g2', sendt: '2026-09-15' },
    ],
  };

  it.each([
    ['vederlaget', 'vederlag'],
    ['fristen', 'frist'],
  ])('skjemaet for %s viser avslaget som gjaldt da svaret ble sendt', async (_navn, spor) => {
    const { kjernesak } = await sakenMed(forloep);
    const egenskapene = {
      kjernesak,
      u: kjernesak.utledning!,
      onbrevkontroll: () => {},
      onforkast: () => {},
      lagtTil: {
        type: 'e_post',
        sendemaate: null,
        dato: '2026-09-10',
        vedlegg: [],
        beskrivelse: 'Svar på kravet',
      } satisfies Korrespondansevalg,
    };
    if (spor === 'vederlag') render(Vederlagssvar, egenskapene);
    else render(Fristsvar, egenskapene);
    const avslaget = 'Du har avslått forholdet i byggherrens brev av 25. august 2026';
    expect(screen.getAllByText(avslaget, { exact: false })[0]).toBeInTheDocument();
  });
});

describe('svaret på noe som senere falt bort (#3448, OV-U143)', () => {
  const paaberopelsen = {
    handling: 'krav',
    spor: 'forhold',
    hovedkategori: 'endring',
    underkategori: 'irregulaer_endring',
    dato: '2026-08-15',
  };
  const avslag = [{ spor: 'forhold', navn: 'S-g1', resultat: 'avslaatt', varslet_i_tide: true }];
  const steg = [
    { ...paaberopelsen, navn: 'K-g1', sendt: '2026-08-20' },
    {
      handling: 'krav',
      spor: 'vederlag',
      navn: 'K-v1',
      sendt: '2026-08-22',
      kravposter: [{ belop: 125000 }],
    },
    { handling: 'brev', navn: 'D2', sendt: '2026-08-25', svar: avslag },
    { handling: 'aksept', spor: 'forhold', navn: 'A1', sendt: '2026-09-01' },
    { ...paaberopelsen, navn: 'K-g2', sendt: '2026-09-15' },
  ];
  const forloepet = (antall: number): Forloep => ({
    id: 'svar-paa-bortfalt',
    rader: [],
    start: null,
    kontroller: [],
    steg: steg.slice(0, antall),
  });

  /** Fyller ut byggherrens e-post sendt `dato` som svar, og går videre til svarskjemaet. */
  async function eposten(dato: string) {
    await fireEvent.click(await screen.findByRole('button', { name: LEGG_TIL.tittel }));
    await radio('E-post');
    await radio('Byggherren');
    await fireEvent.input(screen.getByLabelText('Datoen det ble sendt'), {
      target: { value: dato },
    });
    const fil = new File(['%PDF-1.4'], 'eposten.pdf', { type: 'application/pdf' });
    await fireEvent.change(document.querySelector('input[type=file]')!, {
      target: { files: [fil] },
    });
    await screen.findByText('eposten.pdf');
    await fireEvent.input(screen.getByRole('textbox', { name: /Kort beskrivelse/ }), {
      target: { value: 'Svar i e-post' },
    });
  }

  const tilSvaret = async (dato: string) => {
    await eposten(dato);
    await radio(LEGG_TIL.merke.svar);
    await fireEvent.click(screen.getByRole('button', { name: LEGG_TIL.gaaVidere }));
  };

  it('svaret på vederlagskravet fra før aksepten fylles ut mot kravet, og skjemaet sier at kravet ikke står lenger', async () => {
    const { kjernesak, sendt } = await sakenMed(forloepet(4));
    const krav = kjernesak.utledning!.bortfalt.vederlag.krav[0]!.id;
    render(Vardensak, { kjernesak, spor: 'vederlag' });
    await tilSvaret('2026-08-24');
    await radio(/^Fast sum/);
    await radio('Hele');
    expect(await screen.findByText(LEGG_TIL.svarPaaBortfalt('vederlag'))).toBeInTheDocument();
    await leggTil();
    await vi.waitFor(() =>
      expect(sendt.at(-1)).toMatchObject({
        type: 'brev',
        sendt: '2026-08-24',
        svar: [{ spor: 'vederlag', gjelder: krav }],
      })
    );
  });

  it('svaret på det første kravet får ikke merknaden om et krav, når et eldre krav er lagt til utenfor rekken etter det (OV-U102)', async () => {
    const vederlag = (navn: string, sendt: string) => ({
      handling: 'krav',
      spor: 'vederlag',
      navn,
      sendt,
      kravposter: [{ belop: 125000 }],
    });
    const { kjernesak } = await sakenMed({
      ...forloepet(5),
      steg: [...steg, vederlag('K-v3', '2026-09-20'), vederlag('K-v2', '2026-09-16')],
    });
    expect(kjernesak.utledning!.spor.vederlag.kravUtenforRekken).toHaveLength(1);
    render(Vardensak, { kjernesak, spor: 'vederlag' });
    await tilSvaret('2026-08-24');
    await radio(/^Fast sum/);
    await radio('Hele');
    expect(await screen.findByText(LEGG_TIL.svarPaaBortfalt('vederlag'))).toBeInTheDocument();
    expect(screen.queryByText(LEGG_TIL.kravUtenforRekken('vederlag'))).toBeNull();
  });

  it('kontrollsak: for en e-post sendt etter aksepten er svar ikke en kategori', async () => {
    const { kjernesak } = await sakenMed(forloepet(4));
    render(Vardensak, { kjernesak, spor: 'vederlag' });
    await eposten('2026-09-02');
    expect(screen.queryByRole('radio', { name: LEGG_TIL.merke.svar })).toBeNull();
    // Med datoen før aksepten er den der.
    await fireEvent.input(screen.getByLabelText('Datoen det ble sendt'), {
      target: { value: '2026-08-24' },
    });
    expect(screen.getByRole('radio', { name: LEGG_TIL.merke.svar })).toBeInTheDocument();
  });

  it('godkjenningen av den første påberopelsen erstatter avslaget på den, og skjemaet sier ikke at forholdet blir avklart', async () => {
    const { kjernesak, sendt } = await sakenMed(forloepet(5));
    const [svaret] = kjernesak.utledning!.bortfalt.forhold.svar;
    render(Vardensak, { kjernesak, spor: 'forhold' });
    await tilSvaret('2026-09-10');
    await radio('Nei');
    await radio(/^Enig/);
    expect(await screen.findByText(LEGG_TIL.svarPaaBortfalt('forhold'))).toBeInTheDocument();
    for (const virkningen of [
      FORHOLDSSVAR.virkningEndringsordre,
      FORHOLDSSVAR.virkningEnighet,
      FORHOLDSSVAR.virkningSubsidiaertAvslag,
    ])
      expect(screen.queryByText(virkningen)).toBeNull();
    await leggTil();
    await vi.waitFor(() => expect(sendt).toHaveLength(1));
    expect(sendt.at(-1)).toMatchObject({
      type: 'revisjon',
      erstatter: svaret!.id,
      svar: { spor: 'forhold', gjelder: svaret!.gjelder },
    });
  });

  it('et nytt svar på fristkravet som er trukket, erstatter svaret på det, også når varselet står ubesvart (HF-U29)', async () => {
    const { kjernesak, sendt } = await sakenMed({
      ...forloepet(1),
      steg: [
        steg[0]!,
        { handling: 'varsel', spor: 'frist', navn: 'V-f1', sendt: '2026-08-21' },
        { handling: 'krav', spor: 'frist', dager: 20, navn: 'K-f1', sendt: '2026-08-22' },
        {
          handling: 'brev',
          navn: 'D3',
          sendt: '2026-08-25',
          svar: [
            {
              spor: 'frist',
              navn: 'S-f1',
              varsel_i_tide: true,
              spesifisering_i_tide: true,
              hindring: true,
              dager: 5,
            },
          ],
        },
        { handling: 'trekk', spor: 'frist', navn: 'D4' },
      ],
    });
    const u = kjernesak.utledning!;
    const [svaret] = u.bortfalt.frist.svar;
    expect(u.spor.frist.varsler['33.4']).toBeDefined();
    const trekket = u.bortfall[svaret!.gjelder]!.fra!;
    for (const dato of ['2026-08-27', trekket])
      expect(svaretLagtTilErstatter(kjernesak, u, 'frist', dato), dato).toBe(svaret!.id);
    expect(sendt).toEqual([]);
  });
});
