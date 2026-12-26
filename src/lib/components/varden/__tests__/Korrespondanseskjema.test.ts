/**
 * Korrespondanse parten har sendt utenfor løsningen, lagt til i saken (OV-U79, OV-U80, OV-U98,
 * arbeidsvalget 16.11 i #807), med kjernen i minnet: valgene parten har i «Hva er det etter
 * kontrakten?», dokumentasjonen og aksepten lagt til herfra, kravet og svaret på forholdet lagt til
 * fra skjemaet for dem, og merknadene etter OV-U102 og OV-U104 lest av kjernens forhåndsvisning.
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import type { Journalrad, Part, Spor } from '#kjerne/typer.ts';
import {
  MERKING,
  SAK,
  linje,
  medGrunnlag,
  medVederlag,
  skrevet,
} from '#lib/kjernesak/__tests__/provejournal.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { PAABEROPELSE, sak as sakIKjernen, svar, tilbud } from '#kjerne/tester/brevsak.ts';
import { dagenTil } from '#kjerne/tester/innsigelsesforloep.ts';
import { lagtTil as lagtTilBrev } from '#kjerne/tester/innsigelsessak.ts';
import { regnUtSvar } from '#kjerne/frosset/utregning.ts';
import { avsluttetAvTe } from '#kjerne/utledning/visning.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import Korrespondanseskjema from '#lib/components/varden/Korrespondanseskjema.svelte';
import { utkastgrensen } from './utkastgrensen.ts';
import Forholdssvar from '#lib/components/varden/Forholdssvar.svelte';
import Fristkrav from '#lib/components/varden/Fristkrav.svelte';
import Vederlagskrav from '#lib/components/varden/Vederlagskrav.svelte';
import Lagttilmerknader from '#lib/components/varden/Lagttilmerknader.svelte';
import type { Korrespondansevalg } from '#lib/components/varden/korrespondansen.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import {
  USENDT,
  HOVEDLINJER,
  LEGG_TIL,
  SAKEN,
  VEDERLAGSVARSEL,
} from '#lib/components/varden/tekster/index.ts';
import { brevene, sendtSammeDag, sendtSammeDagSom } from '#lib/components/varden/lesing.ts';
import { finnForloep, lagDemosak } from '#lib/kjernesak/demosak.ts';
import Vardensak from '#lib/components/varden/Vardensak.svelte';

/** Byggherren godkjenner 200 000 av 250 000 kr, så aksepten gir enighet (KA-U1). */
const medDelvisSvar = (() => {
  const krav = utledJournal(medVederlag, KJERNE).spor.vederlag.gjeldendeKrav!;
  return skrevet(medVederlag, 'BH', {
    type: 'brev',
    svar: [
      {
        spor: 'vederlag',
        gjelder: krav.id,
        regelversjon: KJERNE.regler.versjon,
        vurderinger: {
          kravposter: [
            {
              gjelder: kravposterI(krav)[0]!.id,
              vurdering: 'delvis',
              godkjent_beloep: 200000,
              aksepterer: true,
            },
          ],
        },
        resultat: { resultat: 'delvis_godkjent', godkjent_beloep: 200000 },
      },
    ],
  });
})();

const BREVET = { vedlegg_id: 'v-1', filnavn: 'brevet.pdf', innhold_sha256: '0'.repeat(64) };

async function saken(journal: Journalrad[], part: Part, merking: Record<string, unknown> = {}) {
  const tilServeren: Record<string, unknown>[] = [];
  const kjernesak = lagKjernesak({
    sakId: SAK,
    prosjektId: 'p-1',
    part,
    hent: async () => ({
      versjon: journal.at(-1)!.versjon,
      part,
      visning: null as never,
      journal: journal.map(linje),
      leveringsoppdrag: [],
      catenda_lenke: null,
      sakskode: null,
      kontraktsforkortelse: null,
      kan_foreslaa_sakskode: false,
      merking: { ...MERKING, ...merking },
    }),
    send: async (_sak, versjon, _id, kommando) => {
      tilServeren.push(kommando as Record<string, unknown>);
      return { event_id: 'e-x', leveringsoppdrag: 'l-1', versjon: versjon + 1 };
    },
    lastOppVedlegg: async () => ({ ...BREVET, stoerrelse: 8 }),
  });
  await kjernesak.last();
  return { kjernesak, tilServeren };
}

async function skjemaet(journal: Journalrad[], part: Part, spor: Spor) {
  const { kjernesak, tilServeren } = await saken(journal, part);
  const neste: string[] = [];
  const lagtTil: string[] = [];
  render(Korrespondanseskjema, {
    kjernesak,
    grense: utkastgrensen(kjernesak),
    u: kjernesak.utledning!,
    spor,
    onneste: (k: string) => neste.push(k),
    onlagttil: (k: string) => lagtTil.push(k),
    onavbryt: () => {},
  });
  return { tilServeren, neste, lagtTil };
}

const radio = (navn: string | RegExp) => fireEvent.click(screen.getByRole('radio', { name: navn }));
/** Dokumentasjonen har forklaringen i navnet (#3082). */
const dokumentasjonen = new RegExp(`^${LEGG_TIL.merke.dokumentasjon}`);
/** Teksten i valget, uten forklaringen. */
const valgteksten = (r: Element) =>
  r.parentElement!.querySelector('span:not(.tekster):not(.forklaring)')!.textContent!.trim();
const skriv = (felt: HTMLElement, verdi: string) =>
  fireEvent.input(felt, { target: { value: verdi } });

/**
 * Fyller ut korrespondansen: et brev fra `avsender` per post, datoen, dokumentet og beskrivelsen.
 * Uten `avsender` står den skjemaet har valgt.
 */
async function fyllUt(dato: string, avsender: string | null = 'Totalentreprenøren') {
  await radio('Brev');
  if (avsender) await radio(avsender);
  await radio('Per post');
  await skriv(screen.getByLabelText('Datoen det ble sendt'), dato);
  const fil = new File(['%PDF-1.4'], 'brevet.pdf', { type: 'application/pdf' });
  await fireEvent.change(document.querySelector('input[type=file]')!, {
    target: { files: [fil] },
  });
  await screen.findByText('brevet.pdf');
  await skriv(screen.getByRole('textbox', { name: /Kort beskrivelse/ }), '  Brevet om pelingen. ');
}

const KORRESPONDANSEN = {
  sendt: '2026-10-16',
  korrespondansetype: 'brev',
  sendemaate: 'post',
  beskrivelse: 'Brevet om pelingen.',
  dokumentasjon: ['v-1'],
};

const valgene = () =>
  screen.getByRole('group', { name: LEGG_TIL.kategorien }).querySelectorAll('input[type=radio]');

afterEach(cleanup);

describe('korrespondanse lagt til i saken (OV-U79, OV-U80)', () => {
  it('totalentreprenøren kan legge til dokumentasjon, et varsel, et krav og en aksept i vederlaget, men ikke et svar (OV-U80, G-8 i BF-37)', async () => {
    await skjemaet(medDelvisSvar, 'TE', 'vederlag');
    const tekster = [...valgene()].map(valgteksten);
    expect(tekster).toEqual([
      LEGG_TIL.merke.dokumentasjon,
      LEGG_TIL.merke.varsel,
      LEGG_TIL.merke.krav,
      LEGG_TIL.merke.aksept,
    ]);
  });

  it('byggherren kan legge til dokumentasjon og et svar på forholdet, men ikke et krav eller en aksept (OV-U80)', async () => {
    await skjemaet(medGrunnlag, 'BH', 'forhold');
    const tekster = [...valgene()].map(valgteksten);
    expect(tekster).toEqual([LEGG_TIL.merke.dokumentasjon, LEGG_TIL.merke.svar]);
  });

  it('uten kategorien legges ingenting til, og det som mangler står øverst', async () => {
    const { tilServeren } = await skjemaet(medVederlag, 'TE', 'vederlag');
    await fireEvent.click(screen.getByRole('button', { name: LEGG_TIL.leggTil }));
    expect(tilServeren).toEqual([]);
    expect(screen.getByText(LEGG_TIL.kategorienMangler, { selector: 'a' })).toBeInTheDocument();
  });

  it('registreringen har stempelet «Utkast · ikke lagt til», men ingen stegviser og ingen hilsen, fordi ingenting sendes (#2947)', async () => {
    await skjemaet(medVederlag, 'TE', 'vederlag');
    expect(screen.getByText('Utkast · ikke lagt til')).toBeInTheDocument();
    expect(screen.queryByText('Skriv brevet')).toBeNull();
    expect(screen.queryByText('Med vennlig hilsen')).toBeNull();
  });

  it('uten kategorien får oppsummeringen fokus, og mangelen fører til feltet (#2947)', async () => {
    await skjemaet(medVederlag, 'TE', 'vederlag');
    await fireEvent.click(screen.getByRole('button', { name: LEGG_TIL.leggTil }));
    const oppsummering = await screen.findByRole('group', { name: LEGG_TIL.mangler });
    await vi.waitFor(() => expect(oppsummering.contains(document.activeElement)).toBe(true));
    const lenke = screen.getByText(LEGG_TIL.kategorienMangler, { selector: 'a' });
    await fireEvent.click(lenke);
    expect(document.activeElement?.id).toBe(lenke.getAttribute('href')!.slice(1));
    // Gruppen er merket, så fokusringen synes (`Valg`, WCAG 2.4.7).
    expect(document.activeElement).toHaveAttribute('data-fra-lista');
  });

  it('dokumentasjonen sendes som et registrert brev ved sporet, med typen, sendemåten, datoen, beskrivelsen og dokumentet (OV-U4, OV-U79)', async () => {
    const { tilServeren, lagtTil } = await skjemaet(medVederlag, 'TE', 'vederlag');
    await fyllUt('2026-10-16');
    await radio(dokumentasjonen);
    await fireEvent.click(screen.getByRole('button', { name: LEGG_TIL.leggTil }));
    expect(tilServeren).toEqual([
      { type: 'registrert_brev', spor: ['vederlag'], ...KORRESPONDANSEN },
    ]);
    await vi.waitFor(() => expect(lagtTil).toEqual(['dokumentasjon']));
  });

  it('velger totalentreprenøren kravet, sier skjemaet at et brev som både varsler og krever, legges til som krav (VS-U74)', async () => {
    await skjemaet(medGrunnlag, 'TE', 'frist');
    expect(screen.queryByText(LEGG_TIL.kravetErVarselet)).toBeNull();
    await radio(LEGG_TIL.merke.krav);
    expect(screen.getByText(LEGG_TIL.kravetErVarselet)).toBeInTheDocument();
    await radio(dokumentasjonen);
    expect(screen.queryByText(LEGG_TIL.kravetErVarselet)).toBeNull();
  });

  it('kravet går videre til kravskjemaet i stedet for å legges til her (OV-U80)', async () => {
    const { tilServeren, neste } = await skjemaet(medVederlag, 'TE', 'vederlag');
    await fyllUt('2026-10-16');
    await radio(LEGG_TIL.merke.krav);
    expect(screen.getByText(LEGG_TIL.neste.krav)).toBeInTheDocument();
    await fireEvent.click(screen.getByRole('button', { name: LEGG_TIL.gaaVidere }));
    expect(neste).toEqual(['krav']);
    expect(tilServeren).toEqual([]);
  });

  it('aksepten sendt samme dag som svaret legges til og gjelder svaret, og skjemaet sier at rekkefølgen ikke er kjent (OV-U98, OV-U104)', async () => {
    const { tilServeren, lagtTil } = await skjemaet(medDelvisSvar, 'TE', 'vederlag');
    await fyllUt('2026-10-16');
    await radio(LEGG_TIL.merke.aksept);
    const svaret = screen.getAllByRole('radio').at(-1)!;
    await fireEvent.click(svaret);
    // Kjernen sammenlikner aksepten med svaret og kravet det svarte på, begge sendt 16. oktober.
    expect(screen.getByText(/^Sendt samme dag som brev 2 og brev 3\./)).toBeInTheDocument();
    await fireEvent.click(screen.getByRole('button', { name: LEGG_TIL.leggTil }));
    expect(tilServeren).toHaveLength(1);
    expect(tilServeren[0]).toMatchObject({ type: 'aksept', spor: 'vederlag', ...KORRESPONDANSEN });
    await vi.waitFor(() => expect(lagtTil).toEqual(['aksept']));
  });

  it('en aksept sendt før byggherren svarte, tilbys ikke, og kontrollsaken samme dag som svaret tilbys (D-9 og U-4 i BF-49)', async () => {
    await skjemaet(medDelvisSvar, 'TE', 'vederlag');
    await fyllUt('2026-10-15');
    expect(screen.queryByRole('radio', { name: LEGG_TIL.merke.aksept })).toBeNull();
    await skriv(screen.getByLabelText('Datoen det ble sendt'), '2026-10-16');
    expect(screen.getByRole('radio', { name: LEGG_TIL.merke.aksept })).toBeInTheDocument();
  });
});

describe('merknadene før kravet legges til (OV-U102, OV-U104)', () => {
  // KA-U56: kravet har postene i det siste kravet.
  const kravet = (sendt: string, post: string) => ({
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      kravposter: [
        { id: post, beskrivelse: 'Kravposten', oppgjoersform: 'tilbud', beloep: 100000 },
      ],
    },
    ...KORRESPONDANSEN,
    sendt,
  });

  async function merknadene(sendt: string) {
    const { kjernesak } = await saken(medVederlag, 'TE');
    const post = kravposterI(kjernesak.utledning!.spor.vederlag.gjeldendeKrav!)[0]!.id;
    render(Lagttilmerknader, {
      kjernesak,
      u: kjernesak.utledning!,
      spor: 'vederlag',
      kommando: kravet(sendt, post),
      vedlegg: new Map([['v-1', BREVET]]),
    });
  }

  it('et krav sendt før totalentreprenørens siste krav blir ikke gjeldende, og skjemaet sier det (OV-U102)', async () => {
    await merknadene('2026-10-10');
    expect(screen.getByText(LEGG_TIL.kravUtenforRekken('vederlag'))).toBeInTheDocument();
  });

  it('et krav sendt samme dag som det siste blir gjeldende, og skjemaet sier at rekkefølgen ikke er kjent (OV-U104)', async () => {
    await merknadene('2026-10-16');
    expect(screen.queryByText(LEGG_TIL.kravUtenforRekken('vederlag'))).not.toBeInTheDocument();
    expect(screen.getByText(/^Sendt samme dag som brev/)).toBeInTheDocument();
  });

  it('kontrollsak: et krav sendt etter det siste har ingen merknad', async () => {
    await merknadene('2026-10-20');
    expect(screen.queryByText(LEGG_TIL.kravUtenforRekken('vederlag'))).not.toBeInTheDocument();
    expect(screen.queryByText(/^Sendt samme dag som/)).not.toBeInTheDocument();
  });
});

describe('svaret på forholdet lagt til (OV-U80, OV-U98, OV-U101)', () => {
  const korrespondansen = (dato: string): Korrespondansevalg => ({
    type: 'brev',
    sendemaate: 'post',
    dato,
    vedlegg: [{ ...BREVET, stoerrelse: 8 }],
    beskrivelse: 'Brevet om pelingen.',
  });

  async function svaret(dato: string) {
    const { kjernesak, tilServeren } = await saken(medGrunnlag, 'BH');
    let lagtTil = false;
    render(Forholdssvar, {
      kjernesak,
      u: kjernesak.utledning!,
      onbrevkontroll: () => {
        throw new Error('Et svar lagt til går ikke til brevkontrollen');
      },
      onforkast: () => {},
      lagtTil: korrespondansen(dato),
      onendre: () => {},
      onlagttil: () => (lagtTil = true),
    });
    return { tilServeren, lagtTil: () => lagtTil };
  }

  it('skjemaet viser til korrespondansen, har ingen begrunnelse eller forbehold, og sender svaret med datoen uten brevtekst (OV-U80)', async () => {
    const { tilServeren, lagtTil } = await svaret('2026-10-16');
    expect(screen.getByText(/^Legges til fra byggherrens brev av 16\. okt/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Forbehold/)).not.toBeInTheDocument();
    await radio('Nei');
    await radio('Enig. Svaret er en endringsordre');
    await fireEvent.click(screen.getAllByRole('button', { name: LEGG_TIL.leggTilSvaret })[0]!);
    expect(tilServeren).toHaveLength(1);
    const sendt = tilServeren[0] as { svar: Record<string, unknown>[]; brevtekst?: unknown };
    expect(sendt).toMatchObject({ type: 'brev', ...KORRESPONDANSEN });
    expect(sendt.brevtekst).toBeUndefined();
    expect(sendt.svar[0]).not.toHaveProperty('utdypning');
    expect(sendt.svar[0]).not.toHaveProperty('utdypninger');
    await vi.waitFor(() => expect(lagtTil()).toBe(true));
  });

  it('et svar sendt før påberopelsen avvises av kjernen og legges ikke til (OV-U98)', async () => {
    const { tilServeren, lagtTil } = await svaret('2026-10-01');
    await radio('Nei');
    await radio('Enig. Svaret er en endringsordre');
    await fireEvent.click(screen.getAllByRole('button', { name: LEGG_TIL.leggTilSvaret })[0]!);
    expect(tilServeren).toEqual([]);
    expect(lagtTil()).toBe(false);
  });
});

describe('kravet lagt til (OV-U80, OV-U98)', () => {
  const korrespondansen: Korrespondansevalg = {
    type: 'e_post',
    sendemaate: null,
    dato: '2026-10-16',
    vedlegg: [{ ...BREVET, stoerrelse: 8 }],
    beskrivelse: 'Kravet om dagene.',
  };
  const REGISTRERT = {
    sendt: '2026-10-16',
    korrespondansetype: 'e_post',
    beskrivelse: 'Kravet om dagene.',
    dokumentasjon: ['v-1'],
  };

  it('fristkravet har verken varselet eller begrunnelsen, og sendes med datoen uten tekst fra løsningen', async () => {
    const { kjernesak, tilServeren } = await saken(medGrunnlag, 'TE', {
      kontraktsfrister: [{ fristId: 1, nummer: '5', navn: 'Mekanisk ferdigstillelse' }],
    });
    let lagtTil = false;
    render(Fristkrav, {
      kjernesak,
      grense: utkastgrensen(kjernesak),
      u: kjernesak.utledning!,
      onbrevkontroll: () => {
        throw new Error('Et krav lagt til går ikke til brevkontrollen');
      },
      onforkast: () => {},
      onregistrert: () => {},
      lagtTil: korrespondansen,
      onlagttil: () => (lagtTil = true),
    });
    expect(
      screen.getByText(/^Legges til fra totalentreprenørens e-post av 16\. okt/)
    ).toBeInTheDocument();
    // Kravet sendes ikke herfra, så stempelet sier ikke «ikke sendt» (OV-U80).
    expect(screen.getByText('Utkast · ikke lagt til')).toBeInTheDocument();
    expect(screen.queryByText('Utkast · ikke sendt')).toBeNull();
    expect(screen.queryByRole('textbox', { name: 'Begrunnelse' })).not.toBeInTheDocument();
    expect(screen.queryByText('Gis i dette brevet.')).not.toBeInTheDocument();
    await radio('5 Mekanisk ferdigstillelse');
    await skriv(screen.getByLabelText('Antall dager du krever'), '25');
    await fireEvent.click(screen.getAllByRole('button', { name: LEGG_TIL.leggTilKravet })[0]!);
    expect(tilServeren).toEqual([
      {
        type: 'krav',
        spor: 'frist',
        innhold: { frister: [{ frist_id: 1, dager: 25 }] },
        ...REGISTRERT,
      },
    ]);
    await vi.waitFor(() => expect(lagtTil).toBe(true));
  });

  it('vederlagskravet har ikke forbeholdet, og sendes med datoen', async () => {
    const { kjernesak, tilServeren } = await saken(medVederlag, 'TE');
    render(Vederlagskrav, {
      kjernesak,
      grense: utkastgrensen(kjernesak),
      u: kjernesak.utledning!,
      onbrevkontroll: () => {
        throw new Error('Et krav lagt til går ikke til brevkontrollen');
      },
      onforkast: () => {},
      lagtTil: korrespondansen,
      onlagttil: () => {},
    });
    expect(screen.queryByLabelText(/Forbehold/)).not.toBeInTheDocument();
    await fireEvent.click(screen.getAllByRole('button', { name: LEGG_TIL.leggTilKravet })[0]!);
    expect(tilServeren).toHaveLength(1);
    expect(tilServeren[0]).toMatchObject({ type: 'krav', spor: 'vederlag', ...REGISTRERT });
    expect(tilServeren[0]).not.toHaveProperty('forbehold');
  });

  it('#2699: varselraden, dagene og tidslinja regner fra datoen på dokumentet, ikke fra i dag', async () => {
    const vedGrunnen = skrevet(medGrunnlag.slice(0, 1), 'TE', {
      type: 'krav',
      spor: 'forhold',
      innhold: {
        hovedkategori: 'svikt',
        underkategori: 'grunnforhold',
        klar_over_forholdet: '2026-10-01',
      },
      utdypning: 'Fjell høyere enn antatt.',
    });
    const { kjernesak } = await saken(vedGrunnen, 'TE');
    render(Vederlagskrav, {
      kjernesak,
      grense: utkastgrensen(kjernesak),
      u: kjernesak.utledning!,
      onbrevkontroll: () => {},
      onforkast: () => {},
      lagtTil: korrespondansen,
      onlagttil: () => {},
    });
    const rad = screen
      .getByRole('heading', { level: 4, name: 'Varsel om vederlagsjustering' })
      .closest('li')!;
    expect(within(rad).getByText('Gitt i dokumentet du legger til.')).toBeTruthy();
    expect(within(rad).queryByText('Gis i dette brevet.')).toBeNull();
    // #3017: datoene står som rader, og virkningen står ikke for et dokument som alt er sendt.
    const datoene = within(rad.querySelector('dl')!);
    expect(datoene.getByText('Klar over forholdet').nextElementSibling).toHaveTextContent(
      '1. oktober 2026'
    );
    expect(datoene.getByText('Varslet')).toBeTruthy();
    expect(datoene.getByText('Tid brukt').nextElementSibling).toHaveTextContent('15 kalenderdager');
    expect(within(rad).queryByText('Kravet kan tapes hvis varselet kommer for sent.')).toBeNull();
    expect(screen.queryByText('I dag når du sender')).toBeNull();
    expect(screen.getByText('Kravet ble sendt')).toBeTruthy();
  });
});

describe('brevene sendt samme dag i brevtråden (OV-U104)', () => {
  const medKravSammeDag = (dato: string) => {
    const krav = utledJournal(medVederlag, KJERNE).spor.vederlag.gjeldendeKrav!;
    return skrevet(
      medVederlag,
      'TE',
      {
        type: 'krav',
        spor: 'vederlag',
        innhold: {
          kravposter: [
            {
              id: kravposterI(krav)[0]!.id,
              beskrivelse: 'Kravposten',
              oppgjoersform: 'tilbud',
              beloep: 100000,
            },
          ],
        },
        ...KORRESPONDANSEN,
        sendt: dato,
      },
      new Map([['v-1', BREVET]])
    );
  };

  it('kravet lagt til og kravet fra løsningen samme dag står med hverandre', () => {
    const u = utledJournal(medKravSammeDag('2026-10-16'), KJERNE);
    const [, kravet, lagtTil] = brevene(u);
    const samme = sendtSammeDag(u);
    expect(samme.get(lagtTil!.id)?.map((b) => b.id)).toEqual([kravet!.id]);
    expect(samme.get(kravet!.id)?.map((b) => b.id)).toEqual([lagtTil!.id]);
  });

  it('kontrollsak: et krav lagt til med en tidligere dato står ikke med noe', () => {
    expect(sendtSammeDag(utledJournal(medKravSammeDag('2026-10-10'), KJERNE)).size).toBe(0);
  });
});

describe('svaret lagt til i saken (code-review i #807)', () => {
  it('kjernen nevner paret i omvendt rekkefølge, og det er ikke et nytt brev sendt samme dag', () => {
    const krav = utledJournal(medVederlag, KJERNE).spor.vederlag.gjeldendeKrav!;
    const u = utledJournal(
      skrevet(
        medVederlag,
        'TE',
        {
          type: 'krav',
          spor: 'vederlag',
          innhold: {
            kravposter: [
              {
                id: kravposterI(krav)[0]!.id,
                beskrivelse: 'K',
                oppgjoersform: 'tilbud',
                beloep: 1,
              },
            ],
          },
          ...KORRESPONDANSEN,
        },
        new Map([['v-1', BREVET]])
      ),
      KJERNE
    );
    expect(u.sendtSammeDag.length).toBeGreaterThan(0);
    const omvendt = {
      ...u,
      sendtSammeDag: u.sendtSammeDag.map((x) => ({ element: x.med, med: x.element })),
    };
    expect(sendtSammeDagSom(u, omvendt)).toEqual([]);
  });

  it('utkastet til et svar lagt til står som svar lagt til når byggherren bytter spor og kommer tilbake (BF-01 S-8)', async () => {
    const demosak = lagDemosak(finnForloep('BF-08')!, 'bh-har-mottatt-paaberopelsen', 'BH');
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'BH',
      hent: demosak.hent,
      send: demosak.send,
      lastOppVedlegg: async () => ({ ...BREVET, stoerrelse: 8 }),
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor: 'forhold' });
    // U-14 i BF-08: svarskjemaet viser veien til korrespondansen, med kategorien svar valgt.
    await fireEvent.click(
      await screen.findByRole('button', { name: /^Svar på påberopelsen|^Svar/ })
    );
    await fireEvent.click(await screen.findByRole('button', { name: 'Registrer tidligere svar' }));
    expect(screen.getByRole('radio', { name: LEGG_TIL.merke.svar })).toBeChecked();
    await fyllUt(
      new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Oslo' }).format(new Date()),
      null
    );
    await fireEvent.click(screen.getByRole('button', { name: LEGG_TIL.gaaVidere }));
    expect(screen.getAllByRole('button', { name: LEGG_TIL.leggTilSvaret }).length).toBeGreaterThan(
      0
    );
    await fireEvent.click(screen.getAllByRole('button', { name: /^Vederlagsjustering/ })[0]!);
    await fireEvent.click(
      within(screen.getAllByRole('list', { name: SAKEN.kontraktsforhold })[0]!).getByRole('button')
    );
    await fireEvent.click(screen.getByRole('button', { name: 'Fortsett utkastet' }));
    expect(screen.getAllByRole('button', { name: LEGG_TIL.leggTilSvaret }).length).toBeGreaterThan(
      0
    );
    expect(screen.queryByRole('button', { name: HOVEDLINJER.seBrevet })).toBeNull();
    // Korrespondanse i et annet spor, avbrutt, endrer ikke utkastet.
    await fireEvent.click(screen.getAllByRole('button', { name: /^Vederlagsjustering/ })[0]!);
    await fireEvent.click(await screen.findByRole('button', { name: LEGG_TIL.tittel }));
    await fireEvent.click(screen.getByRole('button', { name: LEGG_TIL.avbryt }));
    await fireEvent.click(
      within(screen.getAllByRole('list', { name: SAKEN.kontraktsforhold })[0]!).getByRole('button')
    );
    await fireEvent.click(screen.getByRole('button', { name: 'Fortsett utkastet' }));
    expect(screen.getAllByRole('button', { name: LEGG_TIL.leggTilSvaret }).length).toBeGreaterThan(
      0
    );
    // «Endre korrespondansen» og så «Avbryt» lar utkastet stå som svar lagt til.
    await fireEvent.click(screen.getByRole('button', { name: LEGG_TIL.endre }));
    await fireEvent.click(screen.getByRole('button', { name: LEGG_TIL.avbryt }));
    expect(screen.getAllByRole('button', { name: LEGG_TIL.leggTilSvaret }).length).toBeGreaterThan(
      0
    );
  });
});

type Sak = ReturnType<typeof sakIKjernen>;
/** Byggherrens avslag på forholdet, og aksepten av det. */
const avslagetPaa = (s: Sak) => {
  const krav = s.u().spor.forhold.gjeldendeKrav!;
  const v = { resultat: 'avslaatt', grunnlag_varslet_i_tide: true };
  return {
    type: 'brev',
    svar: [
      svar(
        'forhold',
        krav.id,
        v,
        regnUtSvar('forhold', v, { krav, paaberopelse: krav }, KJERNE.regler)
      ),
    ],
  };
};
const akseptenAv = (s: Sak) => ({
  type: 'aksept',
  spor: 'forhold',
  svar: s.u().spor.forhold.sisteSvar!.id,
  regelversjon: KJERNE.regler.versjon,
});

describe('utkastet til svaret når påberopelsen er trukket (#2104)', () => {
  const KAN_IKKE = (hva: string) =>
    `Totalentreprenøren har trukket påberopelsen, så svaret kan ikke ${hva}. Utkastet står til du forkaster det.`;
  /** Saken der byggherren har et utkast, og totalentreprenøren kan trekke påberopelsen. */
  async function saken(start: Journalrad[] = medGrunnlag) {
    let journal = start;
    const kjernesak = lagKjernesak({
      sakId: SAK,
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
      send: async () => {
        throw new Error('Ingenting sendes i denne testen');
      },
      lastOppVedlegg: async () => ({ ...BREVET, stoerrelse: 8 }),
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor: 'forhold' });
    await fireEvent.click(
      await screen.findByRole('button', { name: /^Svar på påberopelsen|^Svar/ })
    );
    return {
      trekk: async () => {
        journal = skrevet(medGrunnlag, 'TE', { type: 'trekk', spor: 'forhold' });
        await kjernesak.last();
      },
      endres: async (ny: Journalrad[]) => {
        journal = ny;
        await kjernesak.last();
      },
    };
  }
  async function leggTil() {
    await fireEvent.click(await screen.findByRole('button', { name: 'Registrer tidligere svar' }));
    await fyllUt(
      new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Oslo' }).format(new Date()),
      null
    );
    await fireEvent.click(screen.getByRole('button', { name: LEGG_TIL.gaaVidere }));
    expect(screen.getAllByRole('button', { name: LEGG_TIL.leggTilSvaret }).length).toBeGreaterThan(
      0
    );
  }
  const tilVederlaget = () =>
    fireEvent.click(screen.getAllByRole('button', { name: /^Vederlagsjustering/ })[0]!);
  const tilForholdet = () =>
    fireEvent.click(
      within(screen.getAllByRole('list', { name: SAKEN.kontraktsforhold })[0]!).getByRole('button')
    );

  it('et svar lagt til står med en melding om at det ikke kan legges til, fokus står ved meldingen, og «Forkast utkast» sletter utkastet (oppdragsgiver 16.11 i #2104: «A: melding med valg»)', async () => {
    const { trekk } = await saken();
    await leggTil();
    await trekk();

    const meldingen = await screen.findByText(KAN_IKKE('legges til'));
    // Skjemaet brukeren sto i, er borte, så fokus står ved meldingen (WCAG 2.4.3).
    expect(meldingen.closest('[tabindex="-1"]')).toHaveFocus();
    expect(meldingen.closest('[tabindex="-1"]')).toHaveAccessibleDescription(
      KAN_IKKE('legges til')
    );
    expect(screen.queryByRole('button', { name: LEGG_TIL.leggTilSvaret })).toBeNull();
    await fireEvent.click(screen.getByRole('button', { name: 'Forkast utkast' }));
    const dialog = screen.getByRole('dialog', { hidden: true });
    expect(within(dialog).getByText(USENDT.forkast)).toBeTruthy();
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Forkast utkast' }));
    expect(await screen.findByText('Utkastet er forkastet.')).toBeTruthy();
    expect(screen.queryByText(KAN_IKKE('legges til'))).toBeNull();
    expect(document.querySelector('.merke-utkast')).toBeNull();
  });

  it('et vanlig utkast til svaret står med meldingen om at svaret ikke kan sendes, og kan forkastes (#2104, code-review)', async () => {
    const { trekk } = await saken();
    await screen.findByRole('button', { name: 'Forkast utkast' });
    await trekk();
    const meldingen = await screen.findByText(KAN_IKKE('sendes'));
    expect(meldingen.closest('[tabindex="-1"]')).toHaveFocus();
    await fireEvent.click(screen.getByRole('button', { name: 'Forkast utkast' }));
    const dialog = screen.getByRole('dialog', { hidden: true });
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Forkast utkast' }));
    expect(await screen.findByText('Utkastet er forkastet.')).toBeTruthy();
    expect(document.querySelector('.merke-utkast')).toBeNull();
  });

  it('et svar lagt til kan ikke legges til når aksepten av avslaget er lagt til, og et krav sendt etter den holder saken åpen (VS-U146 punkt 20)', async () => {
    const s = sakIKjernen();
    s.send('TE', PAABEROPELSE);
    const { endres } = await saken([...s.journal]);
    await leggTil();
    s.send('BH', avslagetPaa(s));
    const dagen = dagenTil(s);
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(125000) });
    await endres([...s.journal]);
    expect(
      screen.getAllByRole('button', { name: LEGG_TIL.leggTilSvaret }).length,
      'kontrollsak: før aksepten'
    ).toBeGreaterThan(0);
    s.send('TE', lagtTilBrev(akseptenAv(s), dagen));
    expect(avsluttetAvTe(s.u()), 'forutsetning: saken er åpen').toBe(false);
    await endres([...s.journal]);
    expect(
      await screen.findByText(
        'Totalentreprenøren har godtatt avslaget på forholdet, så svaret kan ikke legges til. Utkastet står til du forkaster det.'
      )
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: LEGG_TIL.leggTilSvaret })).toBeNull();
  });

  it('står fokus et annet sted enn i skjemaet når påberopelsen trekkes, blir det stående (#2104, kontrollen av rettingene)', async () => {
    const { trekk } = await saken();
    await leggTil();
    const annet = document.createElement('button');
    document.body.append(annet);
    annet.focus();
    await trekk();
    await screen.findByText(KAN_IKKE('legges til'));
    expect(annet).toHaveFocus();
    annet.remove();
  });

  it('etter trekket vises oversikten først, og utkastet kan forkastes når byggherren åpner det (#2104, #2179)', async () => {
    const { trekk } = await saken();
    await leggTil();
    await tilVederlaget();
    await trekk();
    await tilForholdet();
    expect(screen.queryByText(KAN_IKKE('legges til'))).toBeNull();
    await fireEvent.click(screen.getByRole('button', { name: 'Se utkastet' }));
    expect(await screen.findByText(KAN_IKKE('legges til'))).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Forkast utkast' })).toBeTruthy();
  });

  it('«Se utkastet» viser svaret også når parten var i gang med å endre korrespondansen', async () => {
    const { trekk } = await saken();
    await leggTil();
    await fireEvent.click(screen.getByRole('button', { name: LEGG_TIL.endre }));
    await tilVederlaget();
    await trekk();
    await tilForholdet();
    await fireEvent.click((await screen.findAllByRole('button', { name: 'Se utkastet' })).at(-1)!);
    expect(await screen.findByText(KAN_IKKE('legges til'))).toBeTruthy();
  });
});

describe('vederlagskravet lagt til, sendt før det registrerte varselet etter punkt 34.1.3 (#2425)', () => {
  // VS-U86 punkt 9: kravet sendt før varselet er det første varselet og kan ha datoen (D-1, D-7
  // og U-1 i BF-48). Kontrollsaken er sendt etter varselet.
  const medVarselet = skrevet(
    medGrunnlag,
    'TE',
    {
      type: 'varsel',
      varsler: [{ hjemmel: '34.1.3' }],
      sendt: '2026-10-12',
      korrespondansetype: 'brev',
      sendemaate: 'post',
      beskrivelse: 'Det særskilte varselet.',
      dokumentasjon: ['v-1'],
    },
    new Map([['v-1', BREVET]])
  );
  const lagtTil = (dato: string): Korrespondansevalg => ({
    type: 'brev',
    sendemaate: 'post',
    dato,
    vedlegg: [{ ...BREVET, stoerrelse: 8 }],
    beskrivelse: 'Kravet om vederlag.',
  });

  it.each([
    ['2026-10-10', true],
    ['2026-10-14', false],
  ])('sendt %s: datofeltet står %s', async (dato, feltet) => {
    const { kjernesak } = await saken(medVarselet, 'TE');
    render(Vederlagskrav, {
      kjernesak,
      grense: utkastgrensen(kjernesak),
      u: kjernesak.utledning!,
      onbrevkontroll: () => {},
      onforkast: () => {},
      lagtTil: lagtTil(dato),
      onlagttil: () => {},
    });
    await fireEvent.click(
      screen.getByRole('button', { name: 'Legg til særskilt vederlagsjustering' })
    );
    const rad = screen
      .getByRole('heading', { level: 4, name: /^Varsel om særskilt/ })
      .closest('li')!;
    expect(
      within(rad).queryByLabelText(
        /^Når ble totalentreprenøren klar over at utgiftene ville påløpe\?/
      ) !== null
    ).toBe(feltet);
    expect(within(rad).queryByText('Gitt i dokumentet du legger til.') !== null).toBe(feltet);
  });

  it('har det registrerte varselet datoen, står den fast også i kravet sendt før det (D-7 i BF-48, VS-U85, Codex-reviewet)', async () => {
    const medDatoen = skrevet(
      medGrunnlag,
      'TE',
      {
        type: 'varsel',
        varsler: [{ hjemmel: '34.1.3', klar_over_utgiftene: '2026-10-01' }],
        sendt: '2026-10-12',
        korrespondansetype: 'brev',
        sendemaate: 'post',
        beskrivelse: 'Det særskilte varselet.',
        dokumentasjon: ['v-1'],
      },
      new Map([['v-1', BREVET]])
    );
    const { kjernesak } = await saken(medDatoen, 'TE');
    render(Vederlagskrav, {
      kjernesak,
      grense: utkastgrensen(kjernesak),
      u: kjernesak.utledning!,
      onbrevkontroll: () => {},
      onforkast: () => {},
      lagtTil: lagtTil('2026-10-10'),
      onlagttil: () => {},
    });
    await fireEvent.click(
      screen.getByRole('button', { name: 'Legg til særskilt vederlagsjustering' })
    );
    const rad = screen
      .getByRole('heading', { level: 4, name: /^Varsel om særskilt/ })
      .closest('li')!;
    expect(
      within(rad).queryByLabelText(
        /^Når ble totalentreprenøren klar over at utgiftene ville påløpe\?/
      )
    ).toBeNull();
    expect(within(rad).getByText('Gitt i dokumentet du legger til.')).toBeTruthy();
    expect(
      within(rad).getByText(
        /^Klar over utgiftene ved produktivitetstap 1\. oktober 2026, oppgitt i/
      )
    ).toBeTruthy();
  });
});

describe('avsenderen og varslene i korrespondansen lagt til (BF-49)', () => {
  it('uten avsenderen legges ingenting til, og feilmeldingen står i lista (U-2)', async () => {
    const { tilServeren } = await skjemaet(medVederlag, 'TE', 'vederlag');
    await fyllUt('2026-10-16', null);
    // #3082 punkt 7: avsenderen står i knapperaden.
    const avsenderen = screen.getByRole('group', { name: LEGG_TIL.avsenderen });
    expect(avsenderen).toHaveClass('knapperad');
    expect(
      within(avsenderen)
        .getAllByRole('radio')
        .map((r) => r.closest('label')!.textContent!.trim())
    ).toEqual(['Totalentreprenøren', 'Byggherren']);
    await radio(dokumentasjonen);
    await fireEvent.click(screen.getByRole('button', { name: LEGG_TIL.leggTil }));
    expect(tilServeren).toEqual([]);
    expect(screen.getByText(LEGG_TIL.avsenderMangler, { selector: 'a' })).toBeInTheDocument();
  });

  it('korrespondanse fra motparten er bare dokumentasjon, med hjelpeteksten, og sendes med avsenderen (D-1, U-3)', async () => {
    const { tilServeren } = await skjemaet(medDelvisSvar, 'TE', 'vederlag');
    await fyllUt('2026-10-16', 'Byggherren');
    const tekster = [...valgene()].map(valgteksten);
    expect(tekster).toEqual([LEGG_TIL.merke.dokumentasjon]);
    expect(screen.getByText(LEGG_TIL.motparten)).toBeInTheDocument();
    await radio(dokumentasjonen);
    await fireEvent.click(screen.getByRole('button', { name: LEGG_TIL.leggTil }));
    expect(tilServeren).toEqual([
      { type: 'registrert_brev', spor: ['vederlag'], ...KORRESPONDANSEN, avsender: 'BH' },
    ]);
  });

  it('kontrollsak: korrespondanse fra parten selv har ikke avsenderen i kommandoen (AK 4 i avsenderen.test.ts)', async () => {
    const { tilServeren } = await skjemaet(medVederlag, 'TE', 'vederlag');
    await fyllUt('2026-10-16');
    await radio(dokumentasjonen);
    await fireEvent.click(screen.getByRole('button', { name: LEGG_TIL.leggTil }));
    expect(tilServeren[0]).not.toHaveProperty('avsender');
  });

  /** Legger til en rad, velger bestemmelsen og lukker raden med «Ferdig» (U-5 i BF-49, #3137). */
  async function leggTilVarsel(navn: RegExp, arbeid?: string) {
    await fireEvent.click(screen.getByRole('button', { name: VEDERLAGSVARSEL.leggTil }));
    await radio(navn);
    if (arbeid !== undefined)
      await skriv(
        screen.getByLabelText(new RegExp(`^${VEDERLAGSVARSEL.beskrivelse['34.4'].etikett}`)),
        arbeid
      );
    await fireEvent.click(screen.getByRole('button', { name: VEDERLAGSVARSEL.ferdig }));
  }

  it('varselet om vederlagsjustering og om fristforlengelse legges til i én kommando for samme brev, etter bestemmelsen (#2455, VS-U87, U-5)', async () => {
    const { tilServeren, lagtTil } = await skjemaet(medGrunnlag, 'TE', 'vederlag');
    await fyllUt('2026-10-16');
    await radio(LEGG_TIL.merke.varsel);
    expect(screen.getByText(LEGG_TIL.varsleneHjelp)).toBeInTheDocument();
    await leggTilVarsel(/^Varsel om vederlagsjustering/);
    await leggTilVarsel(/^Varsel om fristforlengelse/);
    await fireEvent.click(screen.getByRole('button', { name: LEGG_TIL.leggTil }));
    expect(tilServeren).toEqual([
      {
        type: 'varsel',
        varsler: [{ hjemmel: '33.4' }, { hjemmel: '34.1.2' }],
        ...KORRESPONDANSEN,
      },
    ]);
    await vi.waitFor(() => expect(lagtTil).toEqual(['varsel']));
  });

  it('to varsler etter punkt 34.4 med hvert sitt arbeid legges til i én kommando, og kjernen godtar den (U-5 i BF-49, D-2 i BF-37, #3137)', async () => {
    const { tilServeren, lagtTil } = await skjemaet(medGrunnlag, 'TE', 'vederlag');
    await fyllUt('2026-10-16');
    await radio(LEGG_TIL.merke.varsel);
    await leggTilVarsel(/^Varsel før regningsarbeidet/, 'Graving ved kum 4');
    await leggTilVarsel(/^Varsel før regningsarbeidet/, 'Omlegging av fjernvarmerør');
    await fireEvent.click(screen.getByRole('button', { name: LEGG_TIL.leggTil }));
    expect(tilServeren).toEqual([
      {
        type: 'varsel',
        varsler: [
          { hjemmel: '34.4', arbeid: 'Graving ved kum 4' },
          { hjemmel: '34.4', arbeid: 'Omlegging av fjernvarmerør' },
        ],
        ...KORRESPONDANSEN,
      },
    ]);
    expect(() =>
      skrevet(medGrunnlag, 'TE', tilServeren[0], new Map([['v-1', BREVET]]))
    ).not.toThrow();
    await vi.waitFor(() => expect(lagtTil).toEqual(['varsel']));
  });

  it('en ny rad har ingen bestemmelse før parten velger den, og uten valg legges ingenting til (/code-review, #3137)', async () => {
    const { tilServeren } = await skjemaet(medGrunnlag, 'TE', 'vederlag');
    await fyllUt('2026-10-16');
    await radio(LEGG_TIL.merke.varsel);
    await fireEvent.click(screen.getByRole('button', { name: VEDERLAGSVARSEL.leggTil }));
    const alternativene = within(screen.getByRole('group', { name: VEDERLAGSVARSEL.hvaVarslet }));
    expect(
      alternativene.getAllByRole('radio').filter((r) => (r as HTMLInputElement).checked)
    ).toEqual([]);
    await fireEvent.click(screen.getByRole('button', { name: VEDERLAGSVARSEL.ferdig }));
    await fireEvent.click(screen.getByRole('button', { name: LEGG_TIL.leggTil }));
    expect(tilServeren).toEqual([]);
    expect(
      screen.getByText(`${LEGG_TIL.varselIkkeValgt}: ${LEGG_TIL.velgVarselet}`, { selector: 'a' })
    ).toBeInTheDocument();
  });

  it('kontrollsak: en ny rad tilbyr ikke varselet om vederlagsjustering når en annen rad har det, men varselet etter punkt 34.4 igjen (varselfeil i kjernen, SK-12)', async () => {
    await skjemaet(medGrunnlag, 'TE', 'vederlag');
    await fyllUt('2026-10-16');
    await radio(LEGG_TIL.merke.varsel);
    await leggTilVarsel(/^Varsel om vederlagsjustering/);
    await leggTilVarsel(/^Varsel før regningsarbeidet/, 'Graving ved kum 4');
    await fireEvent.click(screen.getByRole('button', { name: VEDERLAGSVARSEL.leggTil }));
    const alternativene = screen.getByRole('group', {
      name: VEDERLAGSVARSEL.hvaVarslet,
    }).textContent!;
    expect(alternativene).not.toMatch(/Varsel om vederlagsjustering/);
    expect(alternativene).toMatch(/Varsel før regningsarbeidet/);
  });

  it('datoen etter punkt 34.1.3 etter datoen korrespondansen ble sendt, stoppes ved feltet med en melding om det, og kontrollsaken samme dag legges til (U-6 i BF-48, VS-U83)', async () => {
    const { tilServeren } = await skjemaet(medGrunnlag, 'TE', 'vederlag');
    await fyllUt('2026-10-16');
    await radio(LEGG_TIL.merke.varsel);
    await fireEvent.click(screen.getByRole('button', { name: VEDERLAGSVARSEL.leggTil }));
    await radio(/^Varsel om særskilt vederlagsjustering/);
    const felt = screen.getByLabelText(
      /^Når ble totalentreprenøren klar over at utgiftene ville påløpe\?/
    );
    await skriv(felt, '2026-10-17');
    await fireEvent.click(screen.getByRole('button', { name: LEGG_TIL.leggTil }));
    expect(tilServeren).toEqual([]);
    const melding =
      'Datoen 17. oktober 2026 er etter datoen korrespondansen ble sendt, 16. oktober 2026. Skriv en dato fram til den.';
    expect(
      screen.getByText(`${LEGG_TIL.varselnavn['34.1.3']}: ${melding}`, { selector: 'a' })
    ).toBeInTheDocument();
    await skriv(felt, '2026-10-16');
    await fireEvent.click(screen.getByRole('button', { name: LEGG_TIL.leggTil }));
    expect(tilServeren[0]).toMatchObject({
      type: 'varsel',
      varsler: [{ hjemmel: '34.1.3', klar_over_utgiftene: '2026-10-16' }],
    });
  });

  it('uten et varsel legges ingenting til, og meldingen viser til knappen for å legge til et varsel (U-5)', async () => {
    const { tilServeren } = await skjemaet(medGrunnlag, 'TE', 'frist');
    await fyllUt('2026-10-16');
    await radio(LEGG_TIL.merke.varsel);
    await fireEvent.click(screen.getByRole('button', { name: LEGG_TIL.leggTil }));
    expect(tilServeren).toEqual([]);
    const lenken = screen.getByText(VEDERLAGSVARSEL.ingenVarsler, { selector: 'a' });
    expect(lenken.getAttribute('href')).toBe(
      `#${screen.getByRole('button', { name: VEDERLAGSVARSEL.leggTil }).id}`
    );
  });

  it('dokumentasjonen lagt til på nytt har henvisningen til den første (D-13, U-12)', async () => {
    const journal = skrevet(
      medVederlag,
      'TE',
      { type: 'registrert_brev', spor: ['vederlag'], ...KORRESPONDANSEN },
      new Map([['v-1', BREVET]])
    );
    const registreringen = journal.at(-1)!.event_id;
    const { kjernesak, tilServeren } = await saken(journal, 'TE');
    render(Korrespondanseskjema, {
      kjernesak,
      grense: utkastgrensen(kjernesak),
      u: kjernesak.utledning!,
      spor: 'vederlag',
      valg: {
        korrespondanse: {
          type: 'brev',
          sendemaate: 'post',
          dato: '2026-10-16',
          vedlegg: [{ ...BREVET, stoerrelse: 0 }],
          beskrivelse: 'Brevet om pelingen.',
          retter: registreringen,
        },
        avsender: 'TE',
        // Valgene i en vanlig objekt er ikke reaktive her, så kategorien og varselet er valgt.
        kategori: 'varsel',
        spor: ['vederlag'],
        svar: null,
        varsler: {
          rader: [{ noekkel: 'varsel-1', hjemmel: '33.4', arbeid: '', klarOver: '' }],
          nye: 1,
        },
      },
      onneste: () => {},
      onlagttil: () => {},
      onavbryt: () => {},
    });
    expect(screen.getByRole('heading', { name: LEGG_TIL.tittelPaaNytt })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Varsel om fristforlengelse/ })).toBeInTheDocument();
    await fireEvent.click(screen.getByRole('button', { name: LEGG_TIL.leggTil }));
    expect(tilServeren[0]).toMatchObject({ type: 'varsel', retter: registreringen });
  });
});
