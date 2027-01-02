/**
 * Sakslisten i Varden (#1450). Forventningene står i beskrivelsen av #1450 (punkt 2–8), med
 * svarene på M1–M8, og i MM-U37–MM-U39 med prototypen `saksliste-v2.html`: raden viser
 * det TE har krevd. Summene står i rapporten (MM-U72). KT-U9, KT-U10 og EO-U13 gjelder også.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { krevd } from '../saksliste';
import Saksliste from '#lib/components/varden/Saksliste.svelte';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import { ingenting, lagSakslinje } from './sakslinje';
import { finnForloep, lagDemosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { ApiError } from '#lib/api/client.ts';
import { sakslinjen, type Sakslinje } from '#kjerne/utledning/visning.ts';
import { TREKKET, vederlagskrav } from '#kjerne/tester/brevsak.ts';
import { FAST, REGNING, forhold, paaberopt } from '#kjerne/tester/omleggingsforloep.ts';
import { endringsordrerI, sorter } from '#lib/components/varden/saksliste.ts';

afterEach(cleanup);

function vis(over: Partial<Parameters<typeof render<typeof Saksliste>>[1]> = {}) {
  return render(Saksliste, {
    saker: [lagSakslinje()],
    part: 'TE',
    prosjektNavn: 'Skolebygg Nord',
    sakslenke: (sakId: string) => `/p1/${sakId}`,
    nyttKrav: '/p1/ny',
    prosjekter: '/',
    ...over,
  });
}

const fanene = () => screen.getByRole('group', { name: 'Sakstype' });
const rad = (tittel: string) => screen.getByRole('link', { name: tittel }).closest('li')!;

describe('Sakslisten i Varden', () => {
  it('fanene har KOE og EO med antallet lest av sakstypen, og ikke forsering (KT-U9, svaret på M4, #2967 valg 1)', () => {
    vis({
      saker: [
        lagSakslinje({ sak_id: 'A' }),
        lagSakslinje({ sak_id: 'B' }),
        lagSakslinje({ sak_id: 'C', sakstype: 'forsering' }),
      ],
    });
    const valg = within(fanene()).getAllByRole('button');
    expect(valg.map((v) => v.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'Krav om endringsordre 2',
      'Endringsordrer 0',
    ]);
    expect(valg[0].getAttribute('aria-pressed')).toBe('true');
    expect(within(fanene()).queryByText(/Forsering/)).toBeNull();
  });

  it('i en inaktiv kontrakt står meldingen, og ingen av partene får lenken til en ny sak (DL-U17 punkt 10)', () => {
    const melding = 'Kontrakten er inaktiv';
    for (const part of ['TE', 'BH'] as const) {
      const vist = vis({ part, inaktiv: true, nyEndringsordre: '/p1/endringsordre' });
      expect(screen.getByText(melding)).toBeInTheDocument();
      expect(document.querySelector('a.ny')).toBeNull();
      expect(document.querySelector('a[href^="/p1/"]')).not.toBeNull();
      vist.unmount();
    }
    vis();
    expect(screen.queryByText(melding), 'kontrollsak: aktiv kontrakt').toBeNull();
    expect(document.querySelector('a.ny')).not.toBeNull();
  });

  it('saker med en sakstype ingen fane viser, står ikke i fanene, men lista sier hvor mange de er (kravet 02.11 i #1423, #2996)', () => {
    vis({
      saker: [
        lagSakslinje({ sak_id: 'A' }),
        lagSakslinje({ sak_id: 'B', sakstype: 'standard' }),
        lagSakslinje({ sak_id: 'C', sakstype: 'forsering' }),
      ],
    });
    expect(
      within(fanene()).getByRole('button', { name: /Krav om endringsordre/ }).textContent
    ).toContain('1');
    expect(screen.getByText('2 saker til har en sakstype ingen av fanene viser.')).toBeTruthy();
    cleanup();
    vis({
      saker: [lagSakslinje({ sak_id: 'A' }), lagSakslinje({ sak_id: 'B', sakstype: 'standard' })],
    });
    expect(screen.getByText('1 sak til har en sakstype ingen av fanene viser.')).toBeTruthy();
    cleanup();
    vis();
    expect(screen.queryByText(/ingen av fanene viser/)).toBeNull();
  });

  it('valget av EO avgrenser lista og viser den tomme tilstanden når prosjektet ikke har noen endringsordre (#1423)', async () => {
    vis();
    await fireEvent.click(within(fanene()).getByRole('button', { name: /Endringsordrer/ }));
    expect(
      within(fanene())
        .getByRole('button', { name: /Endringsordrer/ })
        .getAttribute('aria-pressed')
    ).toBe('true');
    expect(screen.getByText('Ingen endringsordrer ennå.')).toBeTruthy();
    // Knappen for KOE hører til KOE-fanen (KT-U10), og TE utsteder ikke en endringsordre
    // (EO-U49 punkt 1).
    expect(screen.queryByRole('link', { name: 'Nytt krav om endringsordre' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Ny endringsordre' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Endring i grunnarbeider' })).toBeNull();
  });

  // Kilde: EO-U49 punkt 1 (byggherren utsteder endringsordren) og #3000 (fanen for
  // endringsordrene). Postene om vederlag og frist kommer med del 2 av #2999, så raden har ingen tall.
  it('byggherren har «Ny endringsordre» i EO-fanen, og EO-raden viser koden og ikke kravkolonnene (EO-U49 punkt 1, #3000)', async () => {
    vis({
      part: 'BH',
      nyEndringsordre: '/p1/endringsordre',
      saker: [
        lagSakslinje(),
        lagSakslinje({
          sak_id: 'eo-1',
          sakstype: 'endringsordre',
          sakstittel: 'Flytting av teknisk rom',
          kode: 'eo',
          loepenummer: 3,
        }),
      ],
    });
    expect(screen.queryByRole('link', { name: 'Ny endringsordre' })).toBeNull();
    await fireEvent.click(within(fanene()).getByRole('button', { name: /Endringsordrer/ }));
    expect(screen.getByRole('link', { name: 'Ny endringsordre' }).getAttribute('href')).toBe(
      '/p1/endringsordre'
    );
    const eo = rad('Flytting av teknisk rom');
    expect(within(eo).getByText('EO-3')).toBeTruthy();
    expect(within(eo).queryByText('Ikke krevd')).toBeNull();
    expect(screen.queryByRole('combobox', { name: /Vis/ })).toBeNull();
    // Søket finner EO-saken på koden raden viser.
    await fireEvent.input(screen.getByRole('searchbox', { name: 'Søk i sakene' }), {
      target: { value: 'EO-3' },
    });
    expect(screen.getByRole('link', { name: 'Flytting av teknisk rom' })).toBeTruthy();
  });

  it('lista har en lastetilstand, en feiltilstand med «Prøv igjen» og en tom tilstand (#1450, punkt 3)', async () => {
    vis({ laster: true, saker: [] });
    expect(screen.getByRole('status').textContent).toBe('Laster sakene …');
    cleanup();

    const proevIgjen = vi.fn();
    vis({ feil: true, saker: [], onproevIgjen: proevIgjen });
    const feil = screen.getByRole('alert');
    expect(within(feil).getByRole('heading', { name: 'Sakene kunne ikke hentes' })).toBeTruthy();
    expect(within(feil).getByText(/^Sist forsøkt kl\.\s\d{2}\.\d{2}\.$/)).toBeTruthy();
    await fireEvent.click(within(feil).getByRole('button', { name: 'Prøv igjen' }));
    expect(proevIgjen).toHaveBeenCalledOnce();
    cleanup();

    vis({ saker: [], part: 'BH' });
    expect(screen.getByText('Ingen krav om endringsordre ennå.')).toBeTruthy();
  });

  it('kolonnene er saken, kravene og «Siste brev», og hver rad lenker til saken (prototypen v2)', () => {
    vis({ saker: [lagSakslinje({ sak_id: 'SAK-9', hovedkategori: 'endring' })] });
    const hode = document.querySelector('.radhode')!;
    expect([...hode.children].map((s) => s.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'Sak',
      'Krevd vederlag eks. mva.',
      'Krevd frist',
      'Siste brev',
    ]);
    const lenke = screen.getByRole('link', { name: 'Endring i grunnarbeider' });
    expect(lenke.getAttribute('href')).toBe('/p1/SAK-9');
    const r = rad('Endring i grunnarbeider');
    expect(within(r).getByText('Irregulær endring · pkt. 32.1')).toBeTruthy();
  });

  it('forholdet har navnet og henvisningen fra skjemaet for ny sak, og ellers hovedkategorien (D-1 i BF-05, arbeidsvalg 03.11 i #1450)', () => {
    vis({
      saker: [
        lagSakslinje({
          sak_id: 'A',
          sakstittel: 'Grunnen',
          underkategori: 'grunnforhold',
          hovedkategori: 'svikt',
        }),
        lagSakslinje({ sak_id: 'B', sakstittel: 'Ukjent forhold', underkategori: 'noe_annet' }),
        lagSakslinje({ sak_id: 'C', sakstittel: 'Uten forhold', underkategori: null }),
      ],
    });
    expect(
      within(rad('Grunnen')).getByText('Uforutsette forhold ved grunnen · pkt. 23.1')
    ).toBeTruthy();
    expect(within(rad('Ukjent forhold')).getByText('Endringer')).toBeTruthy();
    expect(within(rad('Uten forhold')).getByText('Endringer')).toBeTruthy();
  });

  it('«Siste brev» viser avsenderen og datoen for sakens siste brev fra serveren, og «Ingen brev» uten brev (#1450, arbeidsvalg 2 02.11)', () => {
    vis({
      saker: [
        lagSakslinje({
          sak_id: 'A',
          sakstittel: 'Med brev',
          siste_hendelse: '2026-11-02T10:00:00Z',
          siste_brev: { avsender: 'BH', dato: '2026-10-30' },
        }),
        lagSakslinje({ sak_id: 'B', sakstittel: 'Uten brev', siste_brev: null }),
      ],
    });
    const brevet = (t: string) =>
      rad(t).querySelector('.brevet')!.textContent?.replace(/\s+/g, ' ').trim();
    expect(brevet('Med brev')).toBe('Fra BH 30. oktober 2026');
    expect(brevet('Uten brev')).toBe('Ingen brev');
  });

  it('kravpostene byggherren har bedt om tilbud for, står under beløpet, unntatt når saken inngår i en endringsordre (OV-U115 punkt 5a og 25)', () => {
    const linje = lagSakslinje({
      vederlag: {
        ...ingenting,
        betegnelse: 'byggherren_har_svart',
        kravet_staar: true,
        varselet_staar: false,
        har_varsel: false,
        krav: { beloep: 420000, antall_uten_fast_beloep: 1 },
        svar: {
          resultat: 'delvis_godkjent',
          beloep: 420000,
          antall_uten_fast_beloep: 1,
          subsidiaert: false,
          venter_paa_tilbud: ['P2', 'P3'],
        },
        enighet: null,
      },
    });
    expect(krevd(linje, 'vederlag', false)?.venterPaaTilbud).toBe('P2 og P3 venter på tilbud');
    expect(krevd(linje, 'vederlag', true)?.venterPaaTilbud).toBeNull();
    vis({ saker: [linje] });
    expect([...document.querySelectorAll('.krevd .uten')].map((x) => x.textContent)).toEqual([
      '1 post uten fast beløp',
      'P2 og P3 venter på tilbud',
    ]);
  });

  it('raden viser det TE har krevd, og ikke byggherrens svar, enigheten eller betegnelsen (MM-U37)', () => {
    const linje: Sakslinje = lagSakslinje({
      forhold: { ...ingenting, betegnelse: 'byggherren_har_svart', svar: { resultat: 'avslaatt' } },
      vederlag: {
        ...ingenting,
        betegnelse: 'byggherren_har_svart',
        svar_ikke_godtatt: true,
        kravet_staar: true,
        varselet_staar: false,
        har_varsel: false,
        krav: { beloep: 420000, antall_uten_fast_beloep: 0 },
        svar: {
          resultat: 'delvis_godkjent',
          beloep: 310000,
          antall_uten_fast_beloep: 0,
          subsidiaert: true,
        },
        enighet: null,
      },
      frist: {
        ...ingenting,
        betegnelse: 'enige',
        kravet_staar: true,
        varselet_staar: false,
        har_varsel: false,
        krav: { frister: [{ betegnelse: 'Sluttfristen', dager: 15 }] },
        svar: {
          resultat: 'godkjent',
          antall_godkjent: 1,
          subsidiaert: false,
          frister: [
            { betegnelse: 'Sluttfristen', resultat: 'godkjent', dager: 15, subsidiaert: false },
          ],
        },
        enighet: { frister: [{ betegnelse: 'Sluttfristen', dager: 15 }], virkning: 'betinget' },
      },
    });
    vis({ saker: [linje] });
    const r = rad('Endring i grunnarbeider');
    const [vederlag, frist] = [...r.querySelectorAll('.krevd')].map((c) =>
      c.querySelector('.verdi')!.textContent?.replace(/\s/g, ' ')
    );
    expect([vederlag, frist]).toEqual(['420 000 kr', '15 dager']);
    for (const ute of [
      '310 000',
      'Svar',
      'subsidiært',
      'Sammenfall',
      'etter appens lesing',
      'Avslått',
      'Byggherren har svart',
    ])
      expect(r.textContent).not.toContain(ute);
  });

  it('et varsel eller et krav i et dokument står i stedet for «Ikke krevd»; uten dokumentet står «Ikke krevd» (OV-U150 punkt 4)', () => {
    const tom = lagSakslinje();
    const I_DOKUMENT = 'Varsel eller krav i et dokument';
    vis({
      saker: [
        lagSakslinje({
          sak_id: 'A',
          sakstittel: 'Med dokument',
          vederlag: {
            ...tom.vederlag,
            i_dokument: { ...ingenting.i_dokument, krav: true },
          },
          frist: { ...tom.frist, i_dokument: { ...ingenting.i_dokument, varsel: true } },
        }),
        lagSakslinje({ sak_id: 'B', sakstittel: 'Uten dokument' }),
        lagSakslinje({
          sak_id: 'C',
          sakstittel: 'Krav i brev',
          vederlag: {
            ...tom.vederlag,
            kravet_staar: true,
            krav: { beloep: 90000, antall_uten_fast_beloep: 0 },
            i_dokument: { ...ingenting.i_dokument, krav: true },
          },
        }),
      ],
    });
    const celler = (t: string) =>
      [...rad(t).querySelectorAll('.krevd .verdi')].map((c) => c.textContent?.replace(/\s+/g, ' '));
    expect(celler('Med dokument')).toEqual([I_DOKUMENT, I_DOKUMENT]);
    expect(celler('Uten dokument')).toEqual(['Ikke krevd', 'Ikke krevd']);
    expect(celler('Krav i brev')).toEqual(['90 000 kr', 'Ikke krevd']);
  });

  it('cellen sier «Ingen poster med fast beløp», «Varslet» eller «Ikke krevd» når det ikke er noe beløp eller dager, og antallet poster uten fast beløp under summen (MM-U37, OV-U43, arbeidsvalget 12.11 i #1779)', () => {
    const vederlag = (krav: Sakslinje['vederlag']['krav'], betegnelse: 'varslet' | null) => ({
      ...ingenting,
      betegnelse,
      kravet_staar: krav !== null,
      varselet_staar: betegnelse === 'varslet',
      har_varsel: betegnelse === 'varslet',
      krav,
      svar: null,
      enighet: null,
    });
    vis({
      saker: [
        lagSakslinje({
          sak_id: 'A',
          sakstittel: 'Regning',
          vederlag: vederlag({ beloep: null, antall_uten_fast_beloep: 1 }, null),
        }),
        lagSakslinje({
          sak_id: 'B',
          sakstittel: 'Enhet',
          vederlag: vederlag({ beloep: null, antall_uten_fast_beloep: 2 }, null),
        }),
        lagSakslinje({
          sak_id: 'C',
          sakstittel: 'Varsel',
          vederlag: vederlag(null, 'varslet'),
          frist: {
            ...ingenting,
            betegnelse: 'varslet',
            kravet_staar: false,
            varselet_staar: true,
            har_varsel: true,
            krav: null,
            svar: null,
            enighet: null,
          },
        }),
        lagSakslinje({ sak_id: 'D', sakstittel: 'Ingenting' }),
        lagSakslinje({
          sak_id: 'E',
          sakstittel: 'Blandet',
          vederlag: vederlag({ beloep: 210000, antall_uten_fast_beloep: 2 }, null),
        }),
      ],
    });
    const celler = (t: string) =>
      [...rad(t).querySelectorAll('.krevd .verdi')].map((c) => c.textContent);
    expect(celler('Regning')).toEqual(['Ingen poster med fast beløp', 'Ikke krevd']);
    // Et anslag ved enhetspriser er ikke et krav om et beløp, så beløpet vises ikke (svaret 02.11).
    expect(celler('Enhet')).toEqual(['Ingen poster med fast beløp', 'Ikke krevd']);
    expect(rad('Regning').querySelector('.krevd .uten')).toBeNull();
    expect(celler('Varsel')).toEqual(['Varslet', 'Varslet']);
    expect(celler('Ingenting')).toEqual(['Ikke krevd', 'Ikke krevd']);
    // Et blandet krav har summen av de faste beløpene og antallet poster uten fast beløp under,
    // som i «Tilknyttede krav» (KA-U61, arbeidsvalget 12.11 i #1779).
    expect(celler('Blandet')[0]?.replace(/\s+/g, ' ')).toBe('210 000 kr');
    expect(rad('Blandet').querySelector('.krevd .uten')?.textContent).toBe(
      '2 poster uten fast beløp'
    );
    // Lest som tekst står summen og antallet med mellomrom mellom.
    expect(rad('Blandet').querySelector('.krevd .celle')?.textContent?.replace(/\s+/g, ' ')).toBe(
      '210 000 kr 2 poster uten fast beløp'
    );
  });

  it.each(['vederlag', 'forhold'] as const)(
    'trekk av %s etter en godkjenning demper beløpet og viser hva som falt bort (MM-U78, VS-U146 punkt 20)',
    (spor) => {
      const s = paaberopt();
      forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
      expect(s.u().endringsordre).not.toBeNull();
      s.send('TE', vederlagskrav([FAST, REGNING]));
      const celle = () => krevd(lagSakslinje(sakslinjen(s.u())), 'vederlag', false);
      expect(celle()).toMatchObject({
        dempet: false,
        merknad: null,
        utenFast: '1 post uten fast beløp',
      });
      s.send('TE', spor === 'forhold' ? TREKKET : { type: 'trekk', spor });
      const sakstittel = 'Graving ved fundamentet';
      const linje = lagSakslinje({ ...sakslinjen(s.u()), sakstittel });
      expect(celle()?.dempet).toBe(true);
      vis({ saker: [linje] });
      const tekst = rad(sakstittel).querySelector('.krevd')!.textContent!.replaceAll('\u00a0', ' ');
      expect(tekst).toContain('125 000 kr');
      expect(tekst).toContain('1 post uten fast beløp');
      expect(tekst).toMatch(spor === 'forhold' ? /falt bort/i : /trukket/i);
    }
  );

  it('tallene i en sak i en endringsordre, et trukket krav og en sak TE har avsluttet, er dempet, og merket sier hva TE har gjort (MM-U38)', () => {
    const krav = (kravet_staar: boolean, betegnelse: 'trukket' | null = null) => ({
      ...ingenting,
      betegnelse,
      kravet_staar,
      varselet_staar: false,
      har_varsel: false,
      krav: { beloep: 100000, antall_uten_fast_beloep: 0 },
      svar: null,
      enighet: null,
    });
    vis({
      saker: [
        lagSakslinje({ sak_id: 'A', sakstittel: 'I EO', vederlag: krav(true) }),
        lagSakslinje({ sak_id: 'B', sakstittel: 'Trukket krav', vederlag: krav(false, 'trukket') }),
        lagSakslinje({
          sak_id: 'C',
          sakstittel: 'Avslag godtatt',
          saksbetegnelse: 'avslaget_paa_forholdet_godtatt',
          avsluttet_av_te: true,
          vederlag: krav(false),
        }),
        lagSakslinje({
          sak_id: 'D',
          sakstittel: 'Påberopelse trukket',
          saksbetegnelse: 'paaberopelsen_trukket',
          avsluttet_av_te: true,
          vederlag: krav(false, 'trukket'),
        }),
        lagSakslinje({ sak_id: 'E', sakstittel: 'Står', vederlag: krav(true) }),
      ],
      endringsordrer: { A: 'EO-03' },
    });
    const vederlaget = (t: string) => rad(t).querySelector('.krevd')!;
    for (const t of ['I EO', 'Trukket krav', 'Avslag godtatt', 'Påberopelse trukket'])
      expect(vederlaget(t).classList.contains('dempet'), t).toBe(true);
    expect(vederlaget('Står').classList.contains('dempet')).toBe(false);
    // Et trukket krav har ordet, ikke bare fargen, også når påberopelsen er trukket etterpå (MM-U80).
    for (const t of ['Trukket krav', 'Påberopelse trukket'])
      expect(vederlaget(t).querySelector('.merknad')!.textContent, t).toBe('trukket');
    expect(
      within(rad('Avslag godtatt')).getByText('Avslaget godtatt av totalentreprenøren')
    ).toBeTruthy();
    expect(within(rad('Påberopelse trukket')).getByText('Påberopelsen trukket')).toBeTruthy();
  });

  it('nøkkeltallene står i rapporten, og lista har fanene «Saker» og «Rapport» over seg (MM-U72, U-1 og U-14 i BF-53)', () => {
    vis({ saksliste: '/p1', rapport: '/p1/rapport' });
    expect(document.body.textContent).not.toMatch(/utenfor EO/);
    const faner = within(screen.getByRole('navigation', { name: 'Prosjektet' }));
    expect(faner.getAllByRole('link').map((l) => [l.textContent, l.getAttribute('href')])).toEqual([
      ['Saker', '/p1'],
      ['Rapport', '/p1/rapport'],
    ]);
    expect(faner.getByRole('link', { name: 'Saker' }).getAttribute('aria-current')).toBe('page');
    expect(faner.getByRole('link', { name: 'Rapport' }).hasAttribute('aria-current')).toBe(false);
  });

  it('«Varslet» står når betegnelsen er en annen: etter en forespørsel etter punkt 33.6.2, og dempet når sporet er trukket (MM-U37)', () => {
    type Betegnelse = 'spesifisert_krav_etterspurt' | 'trukket' | null;
    // Lista leser `varselet_staar` fra serveren. Hvilke saker kjernen gir det, prøves i
    // `kjerne/tester/betegnelse.test.ts` og `server/tester/sakslinje.test.ts`.
    const varsel = (betegnelse: Betegnelse, har_varsel = true) => ({
      ...ingenting,
      betegnelse,
      kravet_staar: false,
      varselet_staar: har_varsel && betegnelse !== 'trukket',
      har_varsel,
      krav: null,
      svar: null,
      enighet: null,
    });
    vis({
      saker: [
        lagSakslinje({
          sak_id: 'A',
          sakstittel: 'Etterspurt',
          frist: varsel('spesifisert_krav_etterspurt'),
        }),
        // Sporet er trukket, og saken er ikke avsluttet av TE.
        lagSakslinje({ sak_id: 'B', sakstittel: 'Trukket', frist: varsel('trukket') }),
        lagSakslinje({
          sak_id: 'C',
          sakstittel: 'Påberopelse trukket',
          saksbetegnelse: 'paaberopelsen_trukket',
          avsluttet_av_te: true,
          frist: varsel('trukket'),
        }),
        lagSakslinje({ sak_id: 'D', sakstittel: 'Uten varsel', frist: varsel(null, false) }),
      ],
    });
    const fristen = (t: string) => rad(t).querySelectorAll('.krevd')[1]!;
    const tekst = (t: string) => fristen(t).querySelector('.verdi')!.textContent;
    expect(tekst('Etterspurt')).toBe('Varslet');
    expect(fristen('Etterspurt').classList.contains('dempet')).toBe(false);
    expect(tekst('Trukket')).toBe('Varslet');
    expect(fristen('Trukket').classList.contains('dempet')).toBe(true);
    expect(fristen('Trukket').textContent).toContain('trukket');
    expect(tekst('Påberopelse trukket')).toBe('Varslet');
    expect(fristen('Påberopelse trukket').classList.contains('dempet')).toBe(true);
    expect(within(rad('Påberopelse trukket')).getByText('Påberopelsen trukket')).toBeTruthy();
    expect(tekst('Uten varsel')).toBe('Ikke krevd');
  });

  it('utvalget, søket og sorteringen avgrenser og ordner lista, og uten treff kan alle sakene vises igjen (prototypen v2)', async () => {
    vis({
      saker: [
        lagSakslinje({
          sak_id: 'A',
          sakstittel: 'Gammel',
          // En senere hendelse som ikke er et brev, flytter ikke saken opp.
          siste_hendelse: '2026-11-01T10:00:00Z',
          siste_brev: { avsender: 'TE', dato: '2026-09-01' },
          opprettet: '2026-09-01T10:00:00Z',
        }),
        lagSakslinje({
          sak_id: 'B',
          sakstittel: 'Ny',
          siste_hendelse: '2026-10-30T10:00:00Z',
          siste_brev: { avsender: 'BH', dato: '2026-10-30' },
          opprettet: '2026-08-01T10:00:00Z',
        }),
        lagSakslinje({
          sak_id: 'C',
          sakstittel: 'Trukket',
          saksbetegnelse: 'paaberopelsen_trukket',
          avsluttet_av_te: true,
          siste_hendelse: '2026-10-01T10:00:00Z',
          siste_brev: null,
          opprettet: '2026-10-01T10:00:00Z',
        }),
      ],
      endringsordrer: { A: 'EO-07' },
    });
    const titler = () => [...document.querySelectorAll('.rader .tittel')].map((l) => l.textContent);
    const vis_ = screen.getByRole('combobox', { name: 'Vis' });
    const velg = (felt: HTMLElement, verdi: string) =>
      fireEvent.change(felt, { target: { value: verdi } });
    expect(titler()).toEqual(['Ny', 'Trukket', 'Gammel']);
    await velg(screen.getByRole('combobox', { name: 'Sorter etter' }), 'opprettet');
    expect(titler()).toEqual(['Trukket', 'Gammel', 'Ny']);

    expect(
      [...vis_.querySelectorAll('option')].map((o) => o.textContent),
      'valgene er de samme som før (#2967 valg 6)'
    ).toEqual(['Alle', 'Inngår i EO', 'Ikke i EO', 'Avsluttet av totalentreprenøren']);
    await velg(vis_, 'eo');
    expect(titler()).toEqual(['Gammel']);
    await velg(vis_, 'avsluttet');
    expect(titler()).toEqual(['Trukket']);
    await velg(vis_, 'alle');

    await fireEvent.input(screen.getByRole('searchbox', { name: 'Søk i sakene' }), {
      target: { value: 'eo-07' },
    });
    expect(titler()).toEqual(['Gammel']);
    // Statusområdet står før det får tekst, så skjermleseren melder endringen (WCAG 4.1.3).
    const status = screen.getByRole('status');
    expect(status.textContent?.trim()).toBe('');
    await fireEvent.input(screen.getByRole('searchbox', { name: 'Søk i sakene' }), {
      target: { value: 'xyz' },
    });
    expect(screen.getByRole('status')).toBe(status);
    expect(screen.getByRole('status').textContent).toContain('Ingen saker passer med «xyz».');
    await fireEvent.click(screen.getByRole('button', { name: 'Vis alle sakene' }));
    expect(titler()).toHaveLength(3);
  });

  it('en sak kjernen ikke forstår, viser ingen tall og ingen egen tekst (MM-U39, MM-U2)', () => {
    vis({
      saker: [
        lagSakslinje({
          forstaatt: false,
          saksbetegnelse: 'ikke_forstaatt',
          hovedkategori: null,
          vederlag: {
            ...ingenting,
            kravet_staar: true,
            varselet_staar: false,
            har_varsel: false,
            krav: { beloep: 1000, antall_uten_fast_beloep: 0 },
            svar: null,
            enighet: null,
          },
        }),
      ],
    });
    const r = rad('Endring i grunnarbeider');
    expect(r.querySelectorAll('.verdi').length).toBe(0);
    expect(r.textContent).not.toContain('Ikke forstått');
  });

  it('merket «Inngår i EO-‹kode›» står på KOE-saken som en sendt endringsordre omfatter (EO-U13)', () => {
    vis({
      saker: [
        lagSakslinje({ sak_id: 'A', sakstittel: 'Med' }),
        lagSakslinje({ sak_id: 'B', sakstittel: 'Uten' }),
      ],
      endringsordrer: { A: 'EO-03' },
    });
    expect(within(rad('Med')).getByText('Inngår i EO-03')).toBeTruthy();
    expect(within(rad('Uten')).queryByText(/Inngår i/)).toBeNull();
  });

  it('TE ser «Nytt krav om endringsordre» til skjemaet ved overskriften «Saker» og ikke i topplinja, BH ser den ikke, og «Ny endringsordre» står ikke (KT-U10, #1450 punkt 7–8, #2992)', () => {
    vis({ part: 'TE' });
    const lenke = screen.getByRole('link', { name: 'Nytt krav om endringsordre' });
    expect(lenke.getAttribute('href')).toBe('/p1/ny');
    expect(lenke.closest('.hode')?.querySelector('h1')?.textContent).toBe('Saker');
    expect(lenke.closest('nav[aria-label="Termino"]')).toBeNull();
    cleanup();

    for (const part of ['BH', null] as const) {
      vis({ part });
      expect(screen.queryByRole('link', { name: 'Nytt krav om endringsordre' })).toBeNull();
      expect(screen.queryByText('Ny endringsordre')).toBeNull();
      cleanup();
    }
  });
});

describe('Saken i Varden etter at skallet er trukket ut', () => {
  it('«Saken finnes ikke» lenker tilbake til sakslisten (#1473, punkt 4)', async () => {
    const demosak = lagDemosak(finnForloep('BF-01')!, 'bh-har-mottatt-vederlagskravet', 'BH');
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'BH',
      hent: vi.fn().mockRejectedValue(new ApiError(404, 'Saken finnes ikke.')),
      send: demosak.send,
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, saksliste: '/p1' });
    const feil = await screen.findByRole('alert');
    expect(
      within(feil).getByRole('heading', {
        name: 'Saken finnes ikke, eller du har ikke tilgang til den',
      })
    ).toBeTruthy();
    expect(within(feil).getByRole('link', { name: 'Til sakslisten' }).getAttribute('href')).toBe(
      '/p1'
    );
  });
});

describe('sorteringen etter «Siste brev»', () => {
  it('en sak uten brev sorteres etter dagen i Oslo for siste hendelse, som brevets dato (#1450)', () => {
    const medBrev = lagSakslinje({
      sak_id: 'med-brev',
      siste_hendelse: '2026-11-03T08:00:00Z',
      siste_brev: { avsender: 'BH', dato: '2026-11-03' },
    });
    // 23.30 UTC 2. november er 3. november i Oslo, og senere enn hendelsen i den andre saken.
    const utenBrev = lagSakslinje({
      sak_id: 'uten-brev',
      siste_hendelse: '2026-11-02T23:30:00Z',
      siste_brev: null,
    });
    expect(sorter([medBrev, utenBrev], 'siste-brev').map((l) => l.sak_id)).toEqual([
      'med-brev',
      'uten-brev',
    ]);
    const senere = { ...medBrev, siste_hendelse: '2026-11-02T22:00:00Z' };
    expect(
      sorter([senere, utenBrev], 'siste-brev').map((l) => l.sak_id),
      'samme dag i Oslo sorteres etter siste hendelse'
    ).toEqual(['uten-brev', 'med-brev']);
  });
});

describe('utkastet til påberopelsen i sakslisten (svaret 2A i #1450, #1508)', () => {
  const utkast = {
    forhold: { gruppe: 'ENDRING', kode: 'IRREG' },
    tittel: 'Teglforblending på fasaden',
    beskrivelse: '',
    dato: '',
    endringsordre: '',
    vedlegg: [],
  };

  const baandet = () => screen.getByRole('link', { name: /Utkast · ikke sendt/ });

  it('i en inaktiv kontrakt sier meldingen til totalentreprenøren at utkastet er lagret (DL-U17 punkt 10, #1508)', () => {
    const lagret = /aktiv igjen\. Utkastet ditt til et nytt krav er lagret/;
    const te = vis({ inaktiv: true, utkast });
    expect(screen.getByText(lagret)).toBeInTheDocument();
    te.unmount();
    vis({ inaktiv: true, utkast, part: 'BH' });
    expect(screen.queryByText(lagret)).toBeNull();
  });

  it('står i et eget bånd med stempelet, tittelen og «Fortsett», åpner skjemaet for ny sak og telles for seg (#2967 valg 4)', () => {
    vis({ utkast });
    expect(baandet().textContent).toContain('Teglforblending på fasaden');
    expect(baandet().textContent).toContain('Fortsett');
    expect(baandet().getAttribute('href')).toBe('/p1/ny');
    // Utkastet har ingen celler for krav, og er ingen rad i lista.
    expect(baandet().closest('li')).toBeNull();
    expect(screen.getByText('1 sak · 1 utkast')).toBeTruthy();
    expect(within(fanene()).getAllByRole('button')[0].textContent).not.toMatch(/utkast/);
  });

  it('står også når prosjektet ikke har noen saker ennå, og uten tittel', () => {
    vis({ saker: [], utkast: { ...utkast, tittel: ' ' } });
    expect(baandet().textContent).toContain('Uten tittel');
  });

  it('står ikke under endringsordrene eller i et utvalg av saker, og følger søket', async () => {
    vis({ utkast });
    await fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'tegl' } });
    expect(screen.getByText('Utkast · ikke sendt')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Vis alle sakene' })).toBeNull();
    // Søket leser tittelen og forholdet, som for en sak.
    await fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'irregulær' } });
    expect(screen.getByText('Utkast · ikke sendt')).toBeTruthy();
    await fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'sprengning' } });
    expect(screen.queryByText('Utkast · ikke sendt')).toBeNull();
    await fireEvent.input(screen.getByRole('searchbox'), { target: { value: '' } });
    await fireEvent.change(screen.getByRole('combobox', { name: 'Vis' }), {
      target: { value: 'eo' },
    });
    expect(screen.queryByText('Utkast · ikke sendt')).toBeNull();
    await fireEvent.click(within(fanene()).getByRole('button', { name: /Endringsordrer/ }));
    expect(screen.queryByText('Utkast · ikke sendt')).toBeNull();
  });

  it('står ikke for byggherren, som knappen for et nytt krav (KT-U10)', () => {
    vis({ part: 'BH', utkast });
    expect(screen.queryByText('Utkast · ikke sendt')).toBeNull();
    expect(within(fanene()).getAllByRole('button')[0].textContent).not.toMatch(/utkast/);
  });

  it('mens lista lastes, står ikke antallet i fanene', () => {
    vis({ laster: true, utkast });
    expect(within(fanene()).getAllByRole('button')[0].textContent?.trim()).toBe(
      'Krav om endringsordre'
    );
  });

  it('uten utkast har tellingen nederst bare antallet saker', () => {
    vis();
    expect(screen.getByText('1 sak')).toBeTruthy();
  });

  // Kilde: EO-U13 og svaret 17.12 i #3000: merket viser koden til EO-saken, slått opp i EO-linja.
  it('merket for KOE-saken får koden fra EO-linja i samme liste, og en EO-sak lista ikke har, gir ikke noe merke (EO-U13, #3000)', () => {
    const linjer = [
      { ...lagSakslinje({ sak_id: 'koe-a' }), inngaar_i_endringsordre: 'eo-1' },
      { ...lagSakslinje({ sak_id: 'koe-b' }), inngaar_i_endringsordre: 'eo-ukjent' },
      { ...lagSakslinje({ sak_id: 'koe-c' }), inngaar_i_endringsordre: null },
      {
        ...lagSakslinje({ sak_id: 'eo-1', sakstype: 'endringsordre', kode: 'eo', loepenummer: 3 }),
        inngaar_i_endringsordre: null,
      },
    ];
    expect(endringsordrerI(linjer)).toEqual({ 'koe-a': 'EO-3' });
  });
});
