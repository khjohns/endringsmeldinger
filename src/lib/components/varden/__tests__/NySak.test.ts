/**
 * Skjemaet for ny sak i Varden (BF-05, #1481). Forventningene har kilde i bestillingen
 * (docs/domenetabell/brukerforlop/BF-05.md): feilene ved feltet før brevkontrollen (F-4, U-5,
 * D-2, GR-U15), ledetekstene som følger forholdet (F-5, VS-U26), og at saken først finnes når
 * påberopelsen er godtatt (KT-U11).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import NySak from '#lib/components/varden/NySak.svelte';
import { DEMOMERKING, demomerking, finnForloep, lagDemosak } from '#lib/kjernesak/demosak.ts';
import {
  FORHOLDENE,
  type SendNySak,
  type Utfylling,
  type VedleggForNySak,
} from '#lib/components/varden/nysak.ts';
import type { Kjernevedlegg } from '#lib/api/kjerne.ts';
import { brevfeltene, harTekst, kravMotNySak, type Saksmerking } from '#lib/kjernesak/brevtekst.ts';
import { ApiError } from '#lib/api/client.ts';
import { nySakKropp } from '#lib/api/kjerne.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { hodefeltet } from './hodefeltet.ts';
import { brevtittel, NYSAK, SENDEFEIL } from '#lib/components/varden/tekster/index.ts';
import { STOERSTE_VEDLEGG } from '#lib/components/varden/vedlegg.ts';

afterEach(cleanup);

const BESKRIVELSE = 'Byggherren påla teglforblending i stedet for platekledning.';

/** Mellomlageret for vedleggene før saken finnes, som `lastOppVedleggForNySak` svarer. */
function lagVedleggsgrense() {
  let n = 0;
  return {
    lastOpp: vi.fn<VedleggForNySak['lastOpp']>(
      async (fil): Promise<Kjernevedlegg> => ({
        vedlegg_id: `00000000-0000-4000-8000-${(++n).toString().padStart(12, '0')}`,
        filnavn: fil.name,
        innhold_sha256: 'a'.repeat(64),
        stoerrelse: fil.size,
      })
    ),
    slett: vi.fn<VedleggForNySak['slett']>(async () => ({ success: true })),
  };
}

function aapne(
  send = vi.fn<SendNySak>(async () => ({ sakId: 'ny-sak' })),
  {
    utkast = null as Utfylling | null,
    gjenoppta = null as Parameters<SendNySak>[0] | null,
    hentMerking = async (): Promise<Saksmerking> => DEMOMERKING,
    onpanel = vi.fn(),
  } = {}
) {
  const onsendt = vi.fn();
  const onavbrutt = vi.fn();
  const onendret = vi.fn();
  const vedleggForNySak = lagVedleggsgrense();
  render(NySak, {
    sakId: 'ny-sak',
    send,
    hentMerking,
    vedleggForNySak,
    utkast,
    gjenoppta,
    onsendt,
    onavbrutt,
    onendret,
    onpanel,
  });
  return { send, onsendt, onavbrutt, onendret, onpanel, vedleggForNySak };
}

const velgFiler = (...filer: File[]) =>
  fireEvent.change(screen.getByLabelText('Vedlegg, Valgfri'), { target: { files: filer } });

async function sendBrevet() {
  await seBrevet();
  await fireEvent.click(
    await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
  );
  await fireEvent.click(screen.getByRole('button', { name: 'Send til byggherren' }));
}

const ENDRINGER = 'Endringer, jf. punkt\u00a031 og 32';
const SVIKT = 'Forsinkelse eller svikt ved byggherrens ytelser etter punkt\u00a022, 23 og 24';

/** Velgeren fra `/mockup` har gruppene felt sammen, så TE åpner gruppen før forholdet velges. */
async function velgForhold(gruppe: string, navn: RegExp) {
  await fireEvent.click(screen.getByRole('button', { name: gruppe }));
  await fireEvent.click(screen.getByRole('radio', { name: navn }));
}

const seBrevet = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));

async function fyllIrregulaerEndring({ beskrivelse = BESKRIVELSE } = {}) {
  await velgForhold(ENDRINGER, /^Irregulær endring/);
  await fireEvent.input(screen.getByLabelText('Tittel på saken'), {
    target: { value: 'Teglforblending på fasaden' },
  });
  await fireEvent.input(screen.getByLabelText('Beskrivelse av pålegget'), {
    target: { value: beskrivelse },
  });
  await fireEvent.input(screen.getByLabelText('Når mottok totalentreprenøren pålegget?'), {
    target: { value: '2026-09-15' },
  });
}

describe('skjemaet for ny sak (BF-05)', () => {
  it('F-4/U-5: uten forhold og tittel står feilene før brevkontrollen, og ingenting sendes', async () => {
    const { send } = aapne();
    await seBrevet();
    const liste = await screen.findByRole('group', {
      name: 'Dette mangler før brevet kan lages:',
    });
    expect(within(liste).getByText('Velg forholdet.')).toBeTruthy();
    expect(within(liste).getByText('Skriv tittelen.')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Sending' })).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });

  it('F-4: feilen for forholdet står under hjelpeteksten, før listen over forholdene', async () => {
    aapne();
    await seBrevet();
    const feilen = screen
      .getAllByText('Velg forholdet.')
      .find((e) => e.tagName === 'P') as HTMLElement;
    const hjelp = screen.getByText(
      'Velg bestemmelsen i kontrakten pålegget eller forholdet faller inn under.'
    );
    expect(hjelp.compareDocumentPosition(feilen) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const forste = screen.getByRole('button', { name: ENDRINGER });
    expect(feilen.compareDocumentPosition(forste) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('WCAG 4.1.3: antallet forhold som passer med søket, leses opp', async () => {
    aapne();
    await fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'finnes ikke' } });
    expect(screen.getByRole('status').textContent).toContain('Ingen forhold passer med søket.');
    await fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'irregulær' } });
    expect(screen.getByRole('status').textContent).toContain('Ett forhold passer med søket.');
  });

  it('D-2/GR-U15: kjernen avviser påberopelsen uten beskrivelse, og feilen står ved feltet', async () => {
    const { send } = aapne();
    await fyllIrregulaerEndring({ beskrivelse: '' });
    await seBrevet();
    const felt = screen.getByLabelText('Beskrivelse av pålegget');
    expect(felt.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getAllByText('Beskriv pålegget.').length).toBe(2);
    expect(send).not.toHaveBeenCalled();
  });

  it('F-4: mangler datoen pålegget ble mottatt, står «Oppgi når totalentreprenøren mottok pålegget.»', async () => {
    aapne();
    await velgForhold(ENDRINGER, /^Irregulær endring/);
    await fireEvent.input(screen.getByLabelText('Tittel på saken'), { target: { value: 'T' } });
    await seBrevet();
    expect(screen.getAllByText('Oppgi når totalentreprenøren mottok pålegget.').length).toBe(2);
  });

  it('D-4: en dato pålegget ble mottatt etter dagen brevet sendes, avvises av kjernen, og feilen står ved datofeltet og ikke som en generell melding (#1740)', async () => {
    const { send } = aapne();
    await fyllIrregulaerEndring();
    const felt = screen.getByLabelText('Når mottok totalentreprenøren pålegget?');
    await fireEvent.input(felt, { target: { value: '2199-01-01' } });
    await seBrevet();
    await waitFor(() => expect(felt).toHaveAttribute('aria-invalid', 'true'));
    expect(felt).toHaveAccessibleDescription(
      /^Datoen 1\..januar.2199 er etter datoen brevet sendes\. Skriv en tidligere dato\.$/
    );
    expect(screen.queryByText(/etter brevets dato/)).toBeNull();
    expect(send).not.toHaveBeenCalled();

    await fireEvent.input(felt, { target: { value: '2026-09-15' } });
    expect(felt).not.toHaveAttribute('aria-invalid');
    await seBrevet();
    expect(await screen.findByRole('region', { name: 'Sending' })).toBeTruthy();
  });

  it('BF-46 U-5: går nettleserens klokke foran klokka i basen, avvises nettleserens dato i dag, og meldingen sier ikke at den er etter dagens dato', async () => {
    aapne(undefined, {
      hentMerking: async () => ({
        ...DEMOMERKING,
        klokka: { iBasen: '2026-09-14T10:00:00Z', iNettleserenVedLastingen: Date.now() },
      }),
    });
    await fyllIrregulaerEndring();
    await seBrevet();
    const felt = screen.getByLabelText('Når mottok totalentreprenøren pålegget?');
    await waitFor(() => expect(felt).toHaveAttribute('aria-invalid', 'true'));
    expect(felt).toHaveAccessibleDescription(
      /^Datoen 15\..september.2026 er etter datoen brevet sendes/
    );
  });

  it('F-4: feilmeldingen for datoen navngir samme hendelse som ledeteksten, også i en endring som ikke er et pålegg (F-5, #2572)', async () => {
    aapne();
    await velgForhold(ENDRINGER, /^Endrede offentlige gebyrer og avgifter/);
    expect(screen.getByLabelText('Når ble totalentreprenøren klar over forholdet?')).toBeTruthy();
    await fireEvent.input(screen.getByLabelText('Tittel på saken'), { target: { value: 'T' } });
    await seBrevet();
    expect(
      screen.getAllByText('Oppgi når totalentreprenøren ble klar over forholdet.').length
    ).toBe(2);
  });

  it('F-5/VS-U26: ved svikt følger ledetekstene forholdet', async () => {
    aapne();
    await velgForhold(SVIKT, /^Manglende medvirkning/);
    expect(screen.getByLabelText('Beskrivelse av forholdet')).toBeTruthy();
    expect(screen.getByLabelText('Når ble totalentreprenøren klar over forholdet?')).toBeTruthy();
    expect(
      screen.queryByText(/allerede varslet byggherren på annen måte etter punkt 32.2/)
    ).toBeNull();
  });

  it('U6: ved et pålegg der punkt 32.2 gjelder, tilbyr skjemaet ikke varselet som alt er sendt (#1488)', async () => {
    aapne();
    await velgForhold(ENDRINGER, /^Irregulær endring/);
    expect(
      screen.queryByText(/allerede varslet byggherren på annen måte etter punkt 32.2/)
    ).toBeNull();
    expect(screen.queryByRole('radio', { name: 'Ja' })).toBeNull();
    expect(screen.queryByRole('radio', { name: 'Nei' })).toBeNull();
    expect(screen.queryByText(/Hvordan ble varselet gitt/)).toBeNull();
  });

  it('U-3/arbeidsvalg 02.11: det valgte forholdet viser kontraktens regel, og «Endre» åpner velgeren', async () => {
    aapne();
    await velgForhold(ENDRINGER, /^Irregulær endring/);
    expect(screen.getByText(/varsle etter punkt 32.2/)).toBeTruthy();
    expect(screen.queryByText(/§|\bhan\b/)).toBeNull();
    expect(screen.getByText(/Forholdet står fast når brevet er sendt/)).toBeTruthy();
    await fireEvent.click(screen.getByRole('button', { name: 'Endre' }));
    expect(screen.getByRole('radio', { name: /^Irregulær endring/ })).toBeTruthy();
  });

  it('arbeidsvalg 02.11: gruppene i velgeren er felt sammen til TE åpner én, og et søk åpner gruppene med treff', async () => {
    aapne();
    expect(screen.queryByRole('radio', { name: /^Irregulær endring/ })).toBeNull();
    const gruppe = screen.getByRole('button', { name: ENDRINGER });
    expect(gruppe.getAttribute('aria-expanded')).toBe('false');
    await fireEvent.click(gruppe);
    expect(gruppe.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('radio', { name: /^Irregulær endring/ })).toBeTruthy();
    await fireEvent.click(gruppe);
    await fireEvent.input(screen.getByLabelText('Søk etter forhold eller punkt'), {
      target: { value: 'grunnen' },
    });
    expect(screen.getByRole('radio', { name: /^Uforutsette forhold ved grunnen/ })).toBeTruthy();
    expect(screen.queryByRole('radio', { name: /^Irregulær endring/ })).toBeNull();
    // Et søk limt inn fra navnet på siden har hardt mellomrom og treffer likevel (#2049).
    await fireEvent.input(screen.getByLabelText('Søk etter forhold eller punkt'), {
      target: { value: 'punkt\u00a031' },
    });
    expect(screen.getByRole('radio', { name: /^Irregulær endring/ })).toBeTruthy();
  });

  it('OV-U77/OV-U78: gruppene har kontraktens henvisning, og hvert forhold har sitt eget navn uten skråstrek', async () => {
    aapne();
    const navnene: string[] = [];
    for (const gruppe of [ENDRINGER, SVIKT, 'Andre forhold byggherren har risikoen for']) {
      await fireEvent.click(screen.getByRole('button', { name: gruppe }));
      for (const r of within(screen.getByRole('radiogroup', { name: gruppe })).getAllByRole(
        'radio'
      ))
        navnene.push(r.closest('label')!.textContent!);
    }
    expect(navnene.some((n) => n.includes('Samordning'))).toBe(true);
    expect(navnene.some((n) => n.includes('Endring ved svar på varsel'))).toBe(true);
    expect(navnene.some((n) => n.includes('/'))).toBe(false);
    const utenPunkt = navnene.map((n) => n.replace(/punkt .*$/, '').trim());
    expect(new Set(utenPunkt).size).toBe(utenPunkt.length);
  });

  it('skissen versjon 3 og F-5: beskrivelsen, datoen og vedlegget står før forholdet er valgt, uten spørsmål om punkt 32.2', async () => {
    aapne();
    expect(screen.getByLabelText('Beskrivelse av pålegget')).toBeTruthy();
    expect(screen.getByLabelText('Når mottok totalentreprenøren pålegget?')).toBeTruthy();
    expect(screen.getByLabelText('Vedlegg, Valgfri', { selector: 'input' })).toBeTruthy();
    expect(
      screen.queryByText(/allerede varslet byggherren på annen måte etter punkt 32.2/)
    ).toBeNull();
  });

  it('oppdragsgiver 02.11 (PR #1492): de fire forholdene har navnene fra NS 8407 punkt 14.4, 15.2, 10.2 og 19.1', async () => {
    aapne();
    await fireEvent.click(screen.getByRole('button', { name: ENDRINGER }));
    expect(
      screen.getByRole('radio', { name: /^Endringer i lover og vedtak for kontraktsgjenstanden/ })
    ).toBeTruthy();
    expect(
      screen.getByRole('radio', { name: /^Endringer i lover og vedtak for prosessen/ })
    ).toBeTruthy();
    await fireEvent.click(
      screen.getByRole('button', { name: 'Andre forhold byggherren har risikoen for' })
    );
    expect(screen.getByRole('radio', { name: /^Nektet valg av kontraktsmedhjelper/ })).toBeTruthy();
    expect(
      screen.getByRole('radio', {
        name: /^Skade forårsaket av byggherren eller byggherrens kontraktsmedhjelpere/,
      })
    ).toBeTruthy();
  });

  it('#2946: tittelen er overskriften på nivå 1 når saken ikke finnes, og stempelet står i panelet med stegviseren på bred skjerm', () => {
    aapne();
    const tittel = screen.getByRole('heading', { level: 1, name: 'Nytt krav om endringsordre' });
    expect(within(tittel.closest('header')!).queryByText('Utkast · ikke sendt')).toBeNull();
    expect(screen.getAllByText('Utkast · ikke sendt')).toHaveLength(1);
    expect(screen.getByRole('list', { name: 'Stegene' })).toBeTruthy();
  });

  it('F-4/#2946: «Se brevet før sending» uten forhold flytter fokus til oppsummeringen, og mangelen fører til feltgruppen for forholdet', async () => {
    aapne();
    await seBrevet();
    const liste = await screen.findByRole('group', { name: 'Dette mangler før brevet kan lages:' });
    expect(document.activeElement).toBe(liste);
    const lenken = within(liste).getByRole('link', { name: 'Velg forholdet.' });
    const forholdet = screen.getByRole('group', { name: /^Forholdet du påberoper/ });
    expect(lenken.getAttribute('href')).toBe(`#${forholdet.id}`);
    expect(forholdet.getAttribute('tabindex')).toBe('-1');
  });

  it('#3065: «Se brevet før sending» står nederst i skjemaet, og panelet ved siden av viser forholdet når det er valgt', async () => {
    aapne();
    const panel = screen.getByRole('region', { name: 'Hovedlinjene i påberopelsen' });
    expect(within(panel).getByText('Velg forholdet, så vises påberopelsen.')).toBeTruthy();
    expect(within(panel).queryByRole('button', { name: 'Se brevet før sending' })).toBeNull();
    expect(
      within(screen.getByRole('form')).getByRole('button', { name: 'Se brevet før sending' })
    ).toBeTruthy();
    await velgForhold(ENDRINGER, /^Irregulær endring/);
    expect(within(panel).getByText(/^Irregulær endring, punkt 32\.1$/)).toBeTruthy();
    // GR-U31: der punkt 32.2 gjelder, sier brevet at TE varsler etter bestemmelsen.
    expect(within(panel).getByText('Brevet varsler etter punkt 32.2')).toBeTruthy();
    expect(within(panel).getByText('Ingen vedlegg')).toBeTruthy();
  });

  it('#2813: panelet får kontraktsforkortelsen fra merkingen før sendingen, som i skissen for U-13 i BF-05 (LV-U46)', async () => {
    const { onpanel } = aapne(undefined, {
      hentMerking: async () => ({ ...DEMOMERKING, kontraktsforkortelse: 'K305' }),
    });
    await vi.waitFor(() =>
      expect(onpanel).toHaveBeenLastCalledWith({
        tittel: '',
        forhold: null,
        kontraktsforkortelse: 'K305',
      })
    );
  });

  it('#1533: velgeren viser punktet slik brevet skriver det, «33.1 c», og kontraktens regel står', async () => {
    aapne();
    await velgForhold('Andre forhold byggherren har risikoen for', /^Annet forhold byggherren/);
    const panel = screen.getByRole('region', { name: 'Hovedlinjene i påberopelsen' });
    expect(
      within(panel).getByText(/^Annet forhold byggherren har risikoen for, punkt 33\.1 c$/)
    ).toBeTruthy();
    expect(screen.getByText(/som ikke faller inn under endringer eller svikt/)).toBeTruthy();
  });

  it('#1845: hvert forhold i velgeren har kontraktens regel for punktet kjernen skriver i brevet', () => {
    const utenRegel = FORHOLDENE.flatMap((g) => g.forhold)
      .filter((f) => !f.regel)
      .map((f) => `${f.navn} (${f.punkt})`);
    expect(utenRegel).toEqual([]);
  });

  it('F-1/GR-U31: ved svikt sier panelet ikke at brevet varsler etter punkt 32.2', async () => {
    aapne();
    await velgForhold(SVIKT, /^Svikt i byggherrens prosjektering/);
    const panel = screen.getByRole('region', { name: 'Hovedlinjene i påberopelsen' });
    expect(within(panel).queryByText('Brevet varsler etter punkt 32.2')).toBeNull();
  });

  it('tidslinja viser datoene TE fyller ut og dagen påberopelsen sendes (oppdragsgiver 02.11, #1492)', async () => {
    aapne();
    const tidslinja = () => within(screen.getByRole('region', { name: 'Tidslinje' }));
    expect(tidslinja().getByText('Påberopelsen sendes')).toBeTruthy();
    expect(tidslinja().queryByText('Mottok pålegget')).toBeNull();
    await fyllIrregulaerEndring();
    expect(tidslinja().getByText('15. september 2026')).toBeTruthy();
    expect(tidslinja().getByText('Mottok pålegget')).toBeTruthy();
  });

  it('#1508: skjemaet gir det som er skrevet mens TE skriver, når forholdet er valgt, og åpnes fra utkastet', async () => {
    const { onendret } = aapne();
    await fireEvent.input(screen.getByLabelText('Tittel på saken'), {
      target: { value: 'Før forholdet' },
    });
    expect(onendret).not.toHaveBeenCalled();
    await fyllIrregulaerEndring();
    const sist: Utfylling = onendret.mock.lastCall![0];
    expect(sist).toEqual({
      forhold: { gruppe: 'ENDRING', kode: 'IRREG' },
      tittel: 'Teglforblending på fasaden',
      beskrivelse: BESKRIVELSE,
      dato: '2026-09-15',
      endringsordre: '',
      vedlegg: [],
    });
    cleanup();
    aapne(undefined, { utkast: sist });
    expect((screen.getByLabelText('Tittel på saken') as HTMLInputElement).value).toBe(
      'Teglforblending på fasaden'
    );
    expect((screen.getByLabelText('Beskrivelse av pålegget') as HTMLTextAreaElement).value).toBe(
      BESKRIVELSE
    );
  });

  it('U-6: brevkontrollen viser brevet fra kjernen, og «Tilbake» beholder det som er skrevet', async () => {
    aapne();
    await fyllIrregulaerEndring();
    await seBrevet();
    const panel = await screen.findByRole('region', { name: 'Sending' });
    expect(within(panel).getByText('Kontroller og send')).toHaveAttribute('aria-current', 'step');
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Påberopelse av irregulær endring i sak KOE-17',
      })
    ).toBeTruthy();
    // Beskrivelsen står i avsnittene kjernen lager, slik brevet sendes (LV-U2, #1856).
    expect(
      within(screen.getByRole('article', { name: /Påberopelse av irregulær endring/ })).getByText(
        BESKRIVELSE
      )
    ).toBeTruthy();
    await fireEvent.click(screen.getByRole('button', { name: 'Tilbake til skjemaet' }));
    // WCAG 2.4.3 (#3301).
    await waitFor(() => expect(document.activeElement).toHaveClass('tittel'));
    expect((screen.getByLabelText('Tittel på saken') as HTMLInputElement).value).toBe(
      'Teglforblending på fasaden'
    );
  });

  it('LV-U44: brevkontrollen viser merkingen kjernen fryser for påberopelsen, med brev 1 og ikke versjonen, og sakstittelen, og brevet svarer ikke på noe (BL-14)', async () => {
    aapne();
    await fyllIrregulaerEndring();
    await seBrevet();
    await screen.findByRole('region', { name: 'Sending' });
    expect(hodefeltet('Brev')).toBe('K201-KOE-017-01');
    expect(hodefeltet('Sak')).toBe('KOE-17 Teglforblending på fasaden');
    expect(screen.queryByText('Svarer på', { selector: 'dt' })).toBeNull();
  });

  it('F-4: feilen for endringsordren forsvinner når feltet fylles ut', async () => {
    aapne();
    await velgForhold(ENDRINGER, /^Endringsordre/);
    await seBrevet();
    const felt = screen.getByLabelText('Endringsordrens nummer eller dato');
    expect(felt.getAttribute('aria-invalid')).toBe('true');
    await fireEvent.input(felt, { target: { value: 'EO-012' } });
    expect(felt.getAttribute('aria-invalid')).toBeNull();
    expect(screen.queryAllByText('Oppgi endringsordren.').length).toBe(0);
  });

  it('KT-U11: sendingen går gjennom grensen med opprettelsen og påberopelsen samlet', async () => {
    const { send, onsendt } = aapne();
    await fyllIrregulaerEndring();
    await seBrevet();
    await fireEvent.click(
      await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
    );
    await fireEvent.click(screen.getByRole('button', { name: 'Send til byggherren' }));
    await vi.waitFor(() => expect(onsendt).toHaveBeenCalledWith('ny-sak'));
    const sendt = send.mock.calls[0][0];
    expect(sendt.sakId).toBe('ny-sak');
    expect(sendt.opprettelse).toEqual({
      type: 'opprett_sak',
      sakstittel: 'Teglforblending på fasaden',
    });
    expect(sendt.paaberopelse.innhold).toMatchObject({
      hovedkategori: 'endring',
      underkategori: 'irregulaer_endring',
      paalegg_mottatt: '2026-09-15',
    });
    expect(sendt.paaberopelse.utdypning).toBe(BESKRIVELSE);
    expect(sendt).toMatchObject({
      brev: {
        brevtittel: screen.getByRole('article').getAttribute('aria-label'),
        merking: 'K201-KOE-017-01',
        deres_ref: [],
        brevtekst: expect.arrayContaining([expect.stringContaining('irregulær endring')]),
      },
    });
    expect(screen.getByRole('article')).toHaveTextContent('K201-KOE-017-01');
  });

  it('#1037: vedleggene lastes opp før saken finnes, og påberopelsen og brevet binder dem', async () => {
    const { send, onsendt, vedleggForNySak } = aapne();
    await fyllIrregulaerEndring();
    await velgFiler(new File(['tegning'], 'tegning.pdf'), new File(['referat'], 'referat.pdf'));
    await screen.findByRole('button', { name: 'Fjern referat.pdf' });
    expect(vedleggForNySak.lastOpp).toHaveBeenCalledTimes(2);
    await sendBrevet();
    await vi.waitFor(() => expect(onsendt).toHaveBeenCalled());
    const sendt = send.mock.calls[0][0];
    const ider = (await Promise.all(vedleggForNySak.lastOpp.mock.results.map((r) => r.value))).map(
      (v) => v.vedlegg_id
    );
    expect(sendt.paaberopelse.dokumentasjon).toEqual(ider);
    // Brevet kjernen lager, oppgir vedleggene (LV-U14).
    expect(sendt.brev.blankettramme?.vedlegg?.verdier).toEqual(['1 tegning.pdf', '2 referat.pdf']);
    // #3164: serveren får også inndelingen avsenderen kontrollerte, ett ledd per avsnitt.
    expect(sendt.brev.inndeling).toHaveLength(sendt.brev.brevtekst.length);
    expect(sendt.brev.inndeling[0].gjelder).toBe('#1');
    expect(sendt.utkast.vedlegg.map((v) => v.filnavn)).toEqual(['tegning.pdf', 'referat.pdf']);
  });

  it('#1037: et fjernet vedlegg slettes fra mellomlageret og står ikke i påberopelsen', async () => {
    const { send, onsendt, vedleggForNySak } = aapne();
    await fyllIrregulaerEndring();
    await velgFiler(new File(['tegning'], 'tegning.pdf'));
    await fireEvent.click(await screen.findByRole('button', { name: 'Fjern tegning.pdf' }));
    expect(vedleggForNySak.slett).toHaveBeenCalledWith('00000000-0000-4000-8000-000000000001');
    expect(screen.queryByText('tegning.pdf')).toBeNull();
    // Knappen forsvant med raden, så fokus står på velgeren og ikke på siden (WCAG 2.4.3).
    expect(document.activeElement).toBe(screen.getByLabelText(/Vedlegg/));
    await sendBrevet();
    await vi.waitFor(() => expect(onsendt).toHaveBeenCalled());
    expect(send.mock.calls[0][0].paaberopelse).not.toHaveProperty('dokumentasjon');
  });

  it('#1037: velgerens navn har knappeteksten «Velg filer» (WCAG 2.5.3)', () => {
    aapne();
    expect(screen.getByLabelText(/Vedlegg/).getAttribute('type')).toBe('file');
    expect(screen.getByLabelText('Vedlegg, Valgfri Velg filer')).toBeTruthy();
  });

  it('#1037: en fil over 15 MB lastes ikke opp, og feilen står ved feltet', async () => {
    const { vedleggForNySak } = aapne();
    const stor = new File(['x'], 'modell.ifc');
    Object.defineProperty(stor, 'size', { value: 15 * 1024 * 1024 + 1 });
    await velgFiler(stor);
    expect(vedleggForNySak.lastOpp).not.toHaveBeenCalled();
    expect(screen.getByText('modell.ifc er større enn 15 MB. Velg en mindre fil.')).toBeTruthy();
  });

  it('#2088: grensen i skjemaet og tekstene er grensen serveren håndhever', async () => {
    const { STOERSTE_VEDLEGG: iServeren } = await import('../../../../../server/vedlegg');
    expect(STOERSTE_VEDLEGG).toBe(iServeren);
    expect(NYSAK.vedleggHjelp).toContain(`opptil ${iServeren / (1024 * 1024)} MB.`);
  });

  it('#1037: en opplasting som feiler, står ved feltet med serverens melding', async () => {
    const { vedleggForNySak } = aapne();
    vedleggForNySak.lastOpp.mockRejectedValueOnce(new Error('Filen er tom.'));
    await velgFiler(new File([''], 'tom.pdf'));
    expect(await screen.findByText('tom.pdf ble ikke lastet opp. Filen er tom.')).toBeTruthy();
  });

  it('#1037: mens en fil lastes opp, venter brevkontrollen på den', async () => {
    const { vedleggForNySak } = aapne();
    vedleggForNySak.lastOpp.mockReturnValueOnce(new Promise(() => {}));
    await fyllIrregulaerEndring();
    await velgFiler(new File(['tegning'], 'tegning.pdf'));
    await seBrevet();
    const liste = await screen.findByRole('group', {
      name: 'Dette mangler før brevet kan lages:',
    });
    expect(within(liste).getByText('Vent til vedleggene er lastet opp.')).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: 'Jeg har kontrollert brevet' })).toBeNull();
  });

  it('#1526 punkt 1: utkastet fra et forsøk med usikkert utfall gir den samme sendingen', async () => {
    const foerste = aapne();
    await fyllIrregulaerEndring();
    await velgFiler(new File(['tegning'], 'tegning.pdf'));
    await screen.findByRole('button', { name: 'Fjern tegning.pdf' });
    await sendBrevet();
    await vi.waitFor(() => expect(foerste.send).toHaveBeenCalled());
    const forsoek = foerste.send.mock.calls[0][0];
    cleanup();

    // Ny innlasting: skjemaet starter fra utkastet, og TE sender uten å skrive noe på nytt.
    const andre = aapne(undefined, { gjenoppta: { ...forsoek, kontrollertBrev: undefined } });
    await sendBrevet();
    await vi.waitFor(() => expect(andre.send).toHaveBeenCalled());
    const nytt = andre.send.mock.calls[0][0];
    expect(nytt.opprettelse).toEqual(forsoek.opprettelse);
    expect(nytt.paaberopelse).toEqual(forsoek.paaberopelse);
    expect(nySakKropp(nytt, 'id')).toEqual(nySakKropp(forsoek, 'id'));
    expect(andre.vedleggForNySak.lastOpp).not.toHaveBeenCalled();
  });

  it.each([
    [403, SENDEFEIL.ingenTilgang],
    [500, SENDEFEIL.serverfeil],
  ])('viser egen melding ved sikker sendefeil %i i ny sak (#2188)', async (status, tekst) => {
    aapne(
      vi
        .fn<SendNySak>()
        .mockRejectedValue(new ApiError(status, 'Intern feilmelding.', { error: 'INTERNAL_ERROR' }))
    );
    await fyllIrregulaerEndring();
    await sendBrevet();
    await screen.findByText(tekst);
    expect(screen.getByText(SENDEFEIL.tittel)).toBeTruthy();
    expect(screen.queryByText('Intern feilmelding.')).toBeNull();
  });

  it.each([
    ['brudd i forbindelsen', new ApiError(0, 'Fikk ikke svar fra serveren.')],
    ['UTFALL_USIKKERT', new ApiError(503, 'Usikkert.', { error: 'UTFALL_USIKKERT' })],
    ['500 uten feilkode', new ApiError(500, 'Et svar uten feilkode.')],
  ])(
    '#1530: etter %s sier meldingen at saken kan være opprettet, og at et nytt forsøk gir én sak',
    async (_tilfelle, feil) => {
      aapne(vi.fn<SendNySak>().mockRejectedValue(feil));
      await fyllIrregulaerEndring();
      await sendBrevet();
      const melding = (await screen.findByText(NYSAK.usikkert.tittel)).closest('[role="alert"]');
      expect(melding).toHaveTextContent('Saken kan være opprettet og brevet sendt.');
      expect(melding).toHaveTextContent('Det blir bare én sak og ett brev hvis du sender igjen.');
      expect(melding).not.toHaveTextContent(feil.message);
      expect(screen.queryByText('Vi vet ikke om brevet ble sendt')).toBeNull();
      expect(screen.getByRole('button', { name: 'Prøv å sende igjen' })).toBeEnabled();
    }
  );

  it('prøver samme opprettelse igjen etter usikkert utfall (#2188 punkt 3)', async () => {
    const send = vi
      .fn<SendNySak>()
      .mockRejectedValueOnce(new ApiError(0, 'Forbindelsen ble brutt.'))
      .mockResolvedValueOnce({ sakId: 'ny-sak' });
    const { onsendt } = aapne(send);
    await fyllIrregulaerEndring();
    await sendBrevet();
    await screen.findByText(NYSAK.usikkert.tittel);
    await fireEvent.click(screen.getByRole('button', { name: 'Prøv å sende igjen' }));
    await vi.waitFor(() => expect(onsendt).toHaveBeenCalledWith('ny-sak'));
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1]).toEqual(send.mock.calls[0]);
  });

  // Kilde: forventet resultat 1 i #3380.
  it.each([
    [500, 'INTERNAL_ERROR'],
    [403, 'FORBIDDEN'],
  ])(
    'feiler et nytt forsøk med %i, kan saken fortsatt være opprettet, og forsøket venter (#3380)',
    async (status, error) => {
      const send = vi
        .fn<SendNySak>()
        .mockRejectedValueOnce(new ApiError(0, 'Forbindelsen ble brutt.'))
        .mockRejectedValueOnce(new ApiError(status, 'Uventet feil.', { error }));
      aapne(send);
      await fyllIrregulaerEndring();
      await sendBrevet();
      await screen.findByText(NYSAK.usikkert.tittel);
      await fireEvent.click(screen.getByRole('button', { name: 'Prøv å sende igjen' }));
      await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2));
      expect(await screen.findByText(NYSAK.usikkert.tittel)).toBeVisible();
      expect(screen.queryByText(SENDEFEIL.tittel)).toBeNull();
      expect(screen.getByRole('button', { name: 'Prøv å sende igjen' })).toBeEnabled();
    }
  );

  it('gjenopptar samme forhåndsvisning og innhold etter ny montering (#2188 punkt 3)', async () => {
    const foerste = aapne(vi.fn<SendNySak>().mockRejectedValue(new ApiError(0, 'Nettbrudd.')));
    await fyllIrregulaerEndring();
    await sendBrevet();
    await screen.findByText(NYSAK.usikkert.tittel);
    const forsok = foerste.send.mock.calls[0][0];
    cleanup();
    const hentMerking = vi.fn(async () => ({
      ...DEMOMERKING,
      sakskode: { kode: 'koe' as const, loepenummer: 18 },
    }));
    const andre = aapne(undefined, { gjenoppta: forsok, hentMerking });

    expect(hodefeltet('Brev')).toBe('K201-KOE-017-01');
    // Skjemaet er låst, så et nytt forsøk sender samme kropp og ikke gir KOMMANDO_ID_BRUKT (#1530).
    expect(screen.queryByRole('button', { name: 'Tilbake til skjemaet' })).toBeNull();
    expect(screen.getByText(NYSAK.usikkert.tittel)).toBeVisible();
    await fireEvent.click(screen.getByRole('button', { name: 'Prøv å sende igjen' }));
    await vi.waitFor(() => expect(andre.onsendt).toHaveBeenCalledWith('ny-sak'));
    expect(andre.send.mock.calls[0][0]).toEqual(forsok);
    // Merkingen leses bare til panelet (#2813), og brevet og kroppen er forsøkets.
    expect(hentMerking).toHaveBeenCalledTimes(1);
    expect(andre.onpanel).toHaveBeenLastCalledWith(
      expect.objectContaining({ kontraktsforkortelse: 'K201' })
    );
  });

  it('LV-U46: tok en annen sak nummeret, vises brevet med det nye nummeret og sendes med det', async () => {
    let nummer = 17;
    const send = vi
      .fn<SendNySak>()
      .mockImplementationOnce(async () => {
        nummer = 18;
        throw new ApiError(400, 'Teksten er en annen.', {
          error: 'REGELBRUDD',
          rule: 'ANNEN_BREVTEKST',
        });
      })
      .mockResolvedValue({ sakId: 'ny-sak' });
    const hentMerking = async (): Promise<Saksmerking> => ({
      ...DEMOMERKING,
      sakskode: { kode: 'koe' as const, loepenummer: nummer },
    });
    aapne(send, { hentMerking });
    await fyllIrregulaerEndring();
    await sendBrevet();
    await screen.findByText(SENDEFEIL.nyttNummer);
    expect(nySakKropp(send.mock.calls[0][0], 'id')).toMatchObject({
      brevtittel: expect.stringContaining('KOE-17'),
    });
    const avkrysning = screen.getByRole('checkbox', {
      name: 'Jeg har kontrollert brevet',
    }) as HTMLInputElement;
    expect(avkrysning.checked, 'brevet med det nye nummeret er ikke kontrollert').toBe(false);
    expect(screen.getAllByText(/KOE-18/).length).toBeGreaterThan(0);
    await fireEvent.click(screen.getByRole('button', { name: 'Send til byggherren' }));
    expect(send).toHaveBeenCalledTimes(1);
    // Avsenderen kontrollerer brevet med det nye nummeret og sender det.
    await fireEvent.click(avkrysning);
    await fireEvent.click(screen.getByRole('button', { name: 'Send til byggherren' }));
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    expect(nySakKropp(send.mock.calls[1][0], 'id')).toMatchObject({
      brevtittel: expect.stringContaining('KOE-18'),
    });
  });

  it('MM-U58: endres bare kontraktsforkortelsen, står serverens melding om merkingen og ikke meldingen om nummeret, og brevet kontrolleres på nytt', async () => {
    let forkortelse = DEMOMERKING.kontraktsforkortelse;
    const melding = 'Vår ref. (merkingen) har endret seg siden forhåndsvisningen.';
    const send = vi
      .fn<SendNySak>()
      .mockImplementationOnce(async () => {
        forkortelse = 'K305';
        throw new ApiError(400, melding, { error: 'REGELBRUDD', rule: 'ANNEN_BREVTEKST' });
      })
      .mockResolvedValue({ sakId: 'ny-sak' });
    const hentMerking = async (): Promise<Saksmerking> => ({
      ...DEMOMERKING,
      kontraktsforkortelse: forkortelse,
      sakskode: { kode: 'koe' as const, loepenummer: 17 },
    });
    aapne(send, { hentMerking });
    await fyllIrregulaerEndring();
    await sendBrevet();
    await screen.findByText(melding, { exact: false });
    await vi.waitFor(() => expect(hodefeltet('Brev')).toBe('K305-KOE-017-01'));
    expect(screen.queryByText(SENDEFEIL.nyttNummer)).toBeNull();
    const avkrysning = screen.getByRole('checkbox', {
      name: 'Jeg har kontrollert brevet',
    }) as HTMLInputElement;
    expect(avkrysning.checked, 'brevet med den nye merkingen er ikke kontrollert').toBe(false);
  });

  it('LV-U46: er teksten annerledes av en annen grunn, står serverens melding og ikke meldingen om nummeret', async () => {
    const melding = 'Teksten avsenderen har sett, er ikke den serveren lager.';
    const send = vi
      .fn<SendNySak>()
      .mockRejectedValue(
        new ApiError(400, melding, { error: 'REGELBRUDD', rule: 'ANNEN_BREVTEKST' })
      );
    aapne(send);
    await fyllIrregulaerEndring();
    await sendBrevet();
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    await screen.findByText(melding, { exact: false });
    expect(screen.queryByText(SENDEFEIL.nyttNummer)).toBeNull();
  });

  it('kan merkingen ikke hentes etter avvisningen, må avsenderen kontrollere brevet igjen før det sendes (LV-U88 punkt 4)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const melding = 'Saksnummeret er tatt.';
    const send = vi
      .fn<SendNySak>()
      .mockRejectedValue(new ApiError(409, melding, { error: 'LOEPENUMMER_TATT' }));
    const hentMerking = vi.fn(async (): Promise<Saksmerking> => {
      if (send.mock.calls.length) throw new ApiError(503, 'Serveren svarte ikke.');
      return DEMOMERKING;
    });
    aapne(send, { hentMerking });
    await fyllIrregulaerEndring();
    await sendBrevet();
    await screen.findByText(melding, { exact: false });
    const avkrysning = screen.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' });
    expect(avkrysning).not.toBeChecked();
    await fireEvent.click(screen.getByRole('button', { name: 'Send til byggherren' }));
    expect(send, 'brevet er ikke kontrollert på nytt').toHaveBeenCalledTimes(1);
  });

  it('parten blir i brevkontrollen mens brevet sendes, og ser avvisningen med en gang, også når nummeret ikke kan hentes på nytt (8 A i #3670)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    let avvis!: (e: Error) => void;
    let hentet!: (e: Error) => void;
    const send = vi.fn<SendNySak>(() => new Promise((_, feil) => (avvis = feil)));
    const hentMerking = vi.fn(async (): Promise<Saksmerking> => {
      if (send.mock.calls.length) return new Promise((_, feil) => (hentet = feil));
      return DEMOMERKING;
    });
    aapne(send, { hentMerking });
    await fyllIrregulaerEndring();
    await seBrevet();
    const avkrysning = await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' });
    const tilbake = () => screen.queryByRole('button', { name: /^Tilbake til/ });
    await fireEvent.click(avkrysning);
    expect(tilbake(), 'kontrollsak: parten kan gå tilbake før sendingen').toBeVisible();
    await fireEvent.click(screen.getByRole('button', { name: 'Send til byggherren' }));
    await screen.findByRole('button', { name: /Sender/ });
    expect(tilbake()).toBeNull();
    expect(avkrysning).toBeDisabled();

    avvis(new ApiError(409, 'Saksnummeret er tatt.', { error: 'LOEPENUMMER_TATT' }));
    await vi.waitFor(() => expect(hentet).toBeDefined());
    await screen.findByText('Saksnummeret er tatt.', { exact: false });
    hentet(new ApiError(503, 'Serveren svarte ikke.'));
    await new Promise((r) => setTimeout(r));

    expect(screen.getByText('Saksnummeret er tatt.', { exact: false })).toBeVisible();
    expect(tilbake()).toBeVisible();
    expect(avkrysning).toBeEnabled();
    expect(avkrysning).not.toBeChecked();
  });

  /** Merkingen hver henting får, når testen avgjør det. Den første er til panelet. */
  function merkinger() {
    const svar: ((nummer: number) => void)[] = [];
    const hentMerking = vi.fn(
      () =>
        new Promise<Saksmerking>((gi) =>
          svar.push((loepenummer) =>
            gi({ ...DEMOMERKING, sakskode: { kode: 'koe' as const, loepenummer } })
          )
        )
    );
    return { svar, hentMerking };
  }

  it('kommer svaret på en eldre forhåndsvisning sist, står brevet parten ba om sist', async () => {
    const { svar, hentMerking } = merkinger();
    aapne(undefined, { hentMerking });
    await fyllIrregulaerEndring();
    await seBrevet();
    await seBrevet();
    svar[2]!(18);
    await vi.waitFor(() => expect(hodefeltet('Brev')).toBe('K201-KOE-018-01'));
    svar[1]!(17);
    await new Promise((r) => setTimeout(r));
    expect(hodefeltet('Brev')).toBe('K201-KOE-018-01');
  });

  it('går parten tilbake mens nummeret hentes etter avvisningen, kan et nytt brev sendes, og det avviste kommer ikke tilbake', async () => {
    const { svar, hentMerking } = merkinger();
    const send = vi
      .fn<SendNySak>()
      .mockRejectedValueOnce(new ApiError(409, 'Nummeret er tatt.', { error: 'LOEPENUMMER_TATT' }))
      .mockResolvedValue({ sakId: 'ny-sak' });
    const { onsendt } = aapne(send, { hentMerking });
    await fyllIrregulaerEndring();
    await seBrevet();
    svar[1]!(17);
    await fireEvent.click(
      await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
    );
    await fireEvent.click(screen.getByRole('button', { name: 'Send til byggherren' }));
    await vi.waitFor(() => expect(svar).toHaveLength(3));
    await fireEvent.click(await screen.findByRole('button', { name: /^Tilbake til/ }));
    await seBrevet();
    svar[3]!(19);
    const avkrysning = await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' });
    svar[2]!(18);
    await new Promise((r) => setTimeout(r));
    expect(hodefeltet('Brev')).toBe('K201-KOE-019-01');
    expect(avkrysning).toBeEnabled();
    await fireEvent.click(avkrysning);
    await fireEvent.click(screen.getByRole('button', { name: 'Send til byggherren' }));
    await vi.waitFor(() => expect(onsendt).toHaveBeenCalled());
    expect(nySakKropp(send.mock.calls[1]![0], 'id')).toMatchObject({
      brevtittel: expect.stringContaining('KOE-19'),
    });
  });

  it('5a: «Forkast utkast» spør i dialogen, med de samme knappene som de andre dialogene, før det som er skrevet slettes, og sender ingenting (designvalget 17.11 i #2119, oppdragsgiver 17.12 i #3075)', async () => {
    const { send, onavbrutt } = aapne();
    await fireEvent.click(screen.getByRole('button', { name: 'Forkast utkast' }));
    const dialogen = within(screen.getByRole('dialog', { name: 'Forkaste den nye saken?' }));
    expect(dialogen.getByText(/Saken opprettes ikke/)).toBeTruthy();
    expect(dialogen.getAllByRole('button').map((b) => b.textContent?.trim())).toEqual([
      'Behold utkastet',
      'Forkast utkast',
    ]);
    await fireEvent.click(dialogen.getByRole('button', { name: 'Forkast utkast' }));
    expect(onavbrutt).toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });
});

describe('saken i demoruta før opprettelsen (G-1, KT-U11)', () => {
  const forloep = finnForloep('BF-05')!;
  const paaberopelse = {
    type: 'krav' as const,
    spor: 'forhold' as const,
    innhold: {
      hovedkategori: 'endring',
      underkategori: 'irregulaer_endring',
      paalegg_mottatt: '2026-09-15',
    },
  };

  const opprettelse = { type: 'opprett_sak', sakstittel: 'Teglforblending' };
  const sakId = lagDemosak(forloep, 'start', 'TE').sakId;
  // Brevteksten har sakstittelen som navnet på forholdet (LV-U43).
  const vist = kravMotNySak(
    opprettelse,
    { ...paaberopelse, utdypning: BESKRIVELSE },
    'TE',
    demomerking('TE'),
    KJERNE,
    new Map(),
    sakId
  );
  if (!harTekst(vist)) throw new Error('Påberopelsen må kunne forhåndsvises.');
  const brev = brevfeltene(vist);

  it('starter uten sak, og en avvist påberopelse etterlater ingen sak', async () => {
    const demosak = lagDemosak(forloep, 'start', 'TE');
    expect(demosak.journal()).toEqual([]);
    await expect(demosak.opprett({ sakId, opprettelse, paaberopelse, brev })).rejects.toMatchObject(
      {
        data: { rule: 'BESKRIVELSE_MANGLER' },
      }
    );
    expect(demosak.journal()).toEqual([]);
  });

  it('skriver saken og påberopelsen når kjernen godtar dem, til versjonen ved neste kontrollpunkt', async () => {
    const demosak = lagDemosak(forloep, 'start', 'TE');
    expect(brev.brevtekst.length).toBeGreaterThan(0);
    await demosak.opprett({
      sakId,
      opprettelse,
      paaberopelse: { ...paaberopelse, utdypning: BESKRIVELSE },
      brev,
    });
    const journal = demosak.journal();
    expect(journal[0].event_type).toBe('sak_opprettet');
    const neste = forloep.kontrollpunkter.find((k) => k.id === 'paaberopelsen-er-sendt')!;
    expect(journal.at(-1)!.versjon).toBe(neste.versjon);
  });

  it('#1526 punkt 3: demoruta avviser en kropp som serveren avviser, og etterlater ingen sak', async () => {
    const gyldig = { ...paaberopelse, utdypning: BESKRIVELSE };
    const avvist = [
      { sakId, opprettelse: { sakstittel: 'Teglforblending ' }, paaberopelse: gyldig, brev },
      {
        sakId,
        opprettelse,
        paaberopelse: { ...gyldig, innhold: { ...gyldig.innhold, tittel: 'Teglforblending' } },
        brev,
      },
    ];
    for (const kropp of avvist) {
      const demosak = lagDemosak(forloep, 'start', 'TE');
      await expect(demosak.opprett(kropp)).rejects.toMatchObject({
        status: 400,
        data: { error: 'UGYLDIG_FORESPOERSEL' },
      });
      expect(demosak.journal()).toEqual([]);
    }
  });

  it('#1037: demoruta binder vedleggene i minnet til påberopelsen', async () => {
    const demosak = lagDemosak(forloep, 'start', 'TE');
    const vedlegg = await demosak.vedleggForNySak.lastOpp(new File(['tegning'], 'tegning.pdf'));
    const medVedlegg = {
      ...paaberopelse,
      utdypning: BESKRIVELSE,
      dokumentasjon: [vedlegg.vedlegg_id],
    };
    const bundet = {
      vedlegg_id: vedlegg.vedlegg_id,
      filnavn: vedlegg.filnavn,
      innhold_sha256: vedlegg.innhold_sha256,
    };
    const brevet = kravMotNySak(
      opprettelse,
      medVedlegg,
      'TE',
      demomerking('TE'),
      KJERNE,
      new Map([[vedlegg.vedlegg_id, bundet]]),
      sakId
    );
    if (!harTekst(brevet)) expect.fail('Påberopelsen med vedlegg må kunne forhåndsvises.');
    const feltene = brevfeltene(brevet);
    expect(feltene.blankettramme?.vedlegg?.verdier).toEqual(['1 tegning.pdf']);
    await demosak.opprett({ sakId, opprettelse, paaberopelse: medVedlegg, brev: feltene });
    expect(JSON.stringify(demosak.journal().at(-1)!.data)).toContain(vedlegg.vedlegg_id);
  });

  it('LV-U27, MM-U17 (opphevet av MM-U50): brevet viser tittelen som ble frosset, og et registrert brev uten tittel heter «Dokument»', () => {
    const frosset = 'Påberopelse av irregulær endring i sak KOE-17';
    expect(brevtittel({ art: 'krav', brevtittel: frosset })).toBe(frosset);
    expect(brevtittel({ art: 'registrert', brevtittel: null })).toBe('Dokument');
  });
});

describe('programfeil i brevkontrollen for ny sak (#898)', () => {
  it('en kjerne som kaster, gir PROGRAMFEIL og ikke en rå feil', async () => {
    const { brevet } = await import('#lib/components/varden/nysak.ts');
    const { PROGRAMFEIL } = await import('#lib/kjernesak/kontekst.svelte.ts');
    const kjerne = {
      ...KJERNE,
      get regler(): typeof KJERNE.regler {
        throw new Error('programfeil');
      },
    };
    const feil = vi.spyOn(console, 'error').mockImplementation(() => {});
    const utfylling = {
      forhold: { gruppe: 'ENDRING', kode: 'IRREG' },
      tittel: 'Teglforblending',
      beskrivelse: BESKRIVELSE,
      dato: '2026-09-15',
      endringsordre: '',
      vedlegg: [],
    };
    expect(brevet(utfylling, 'ny-sak', DEMOMERKING, kjerne)).toEqual({ programfeil: PROGRAMFEIL });
    expect(brevet(utfylling, 'ny-sak', DEMOMERKING, KJERNE)).toHaveProperty('avsnitt');
    feil.mockRestore();
  });
});
