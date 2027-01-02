/**
 * Byggherrens svar på fristkravet i Varden (G-4 i BF-20), med kjernen i minnet: skjemaet spør om
 * hindringen med begge vilkårene (KA-U81), svarer på dagene per frist (KA-U74, U-14) og ber om
 * dagene byggherren måtte forstå per frist når kravet er spesifisert for sent (D-5).
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import type { Journalrad } from '#kjerne/typer.ts';
import {
  MERKING,
  SAK,
  linje,
  medFristvarsel,
  medGrunnlag,
  skrevet,
} from '#lib/kjernesak/__tests__/provejournal.ts';
import type { TilBrevkontrollen } from '#lib/components/varden/Brevkontroll.svelte';
import { tomtFristsvar, type Fristsvarvalg } from '#lib/components/varden/fristsvar.ts';
import { UBESVART_FORHOLD } from '#lib/components/varden/tekster/svaret.ts';
import { reaktiv } from './reaktiv.svelte.ts';
import { henvisningTilForesporselen } from '#kjerne/utledning/foresporsler.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { regnUtSvar } from '#kjerne/frosset/utregning.ts';
import { innholdIFristen } from '#kjerne/spor/frist/format.ts';
import { FRISTKRAV, svar } from '#kjerne/tester/brevsak.ts';
import { forSent } from '#kjerne/tester/innsigelsestilfeller.ts';
import {
  nyPaaberopelseEtterInnsigelsen,
  paaberopt,
  tekst as brevtekst,
} from '#kjerne/tester/omleggingsforloep.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { medEposten, tekst } from './dokumentsak';
import Fristsvar from '#lib/components/varden/Fristsvar.svelte';
import { historikklinjene, historikkradene } from './svarhistorikken';

const medFristkrav = skrevet(medGrunnlag, 'TE', {
  type: 'krav',
  spor: 'frist',
  innhold: {
    frister: [
      { nummer: '5', navn: 'Mekanisk ferdigstillelse', dager: 25 },
      { navn: 'Sluttfristen', dager: 10 },
    ],
  },
  utdypning: 'Pelingen tar fire uker lenger.',
});

/** Totalentreprenøren begrunner etter punkt 33.6.2 annet ledd b, og sender så kravet (VS-U88 punkt 8). */
const medForesporsel = skrevet(medFristvarsel, 'BH', {
  type: 'foresporsel',
  spor: 'frist',
  hjemmel: '33.6.2',
  gjelder: 'Forsinket peling.',
});
const henvisning = henvisningTilForesporselen(
  utledJournal(medForesporsel, KJERNE).spor.frist.foresporsler[0]!
);
const velgForesporsel = () =>
  fireEvent.click(screen.getByRole('checkbox', { name: /Forsinket peling/ }));
/** Kravet om dager svarer på byggherrens forespørsel etter punkt 33.6.2 (HF-U1, LV-U18 punkt 3). */
const medSvarPaaForesporsel = skrevet(medForesporsel, 'TE', {
  type: 'krav',
  spor: 'frist',
  innhold: { svarer_paa: [henvisning], frister: [{ navn: 'Sluttfristen', dager: 10 }] },
  utdypning: 'Pelingen tar to uker lenger.',
});

const medKravEtterBegrunnelsen = skrevet(
  skrevet(medForesporsel, 'TE', {
    type: 'foresporselssvar',
    svarer_paa: [henvisning],
    utdypning: 'Omfanget av omprosjekteringen er ikke kjent ennå.',
  }),
  'TE',
  {
    type: 'krav',
    spor: 'frist',
    innhold: { frister: [{ navn: 'Sluttfristen', dager: 10 }] },
    utdypning: 'Pelingen tar to uker lenger.',
  }
);

/** Byggherrens svar på kravet i `journal` om at kravet om antall dager kom for sent (§ 33.6.1). */
function medInnsigelsenPaa(journal: Journalrad[]): Journalrad[] {
  const { spor } = utledJournal(journal, KJERNE);
  const krav = spor.frist.gjeldendeKrav!;
  const vurderinger = {
    frist_varsel_ok: true,
    spesifisert_krav_ok: false,
    vilkar_oppfylt: true,
    frister: innholdIFristen(krav).frister.map((f) => ({
      dager: f.dager,
      dager_maatte_forstaa: 3,
    })),
  };
  const grunnlag = { krav, paaberopelse: spor.forhold.gjeldendeKrav };
  return skrevet(journal, 'BH', {
    type: 'brev',
    svar: [
      {
        spor: 'frist',
        gjelder: krav.id,
        vurderinger,
        resultat: regnUtSvar('frist', vurderinger, grunnlag, KJERNE.regler),
        regelversjon: KJERNE.regler.versjon,
      },
    ],
  });
}
const medInnsigelsenMotDagene = medInnsigelsenPaa(medFristkrav);
/** Valgene i et nytt svar som erstatter det gjeldende (HF-U29). */
const nyttSvar = (journal: Journalrad[]) =>
  reaktiv({
    ...tomtFristsvar(),
    erstatter: utledJournal(journal, KJERNE).spor.frist.gjeldendeSvar!.id,
  });

async function svarskjemaet(
  journal: Journalrad[],
  valg: Fristsvarvalg = reaktiv(tomtFristsvar()),
  skjemafeil = false
) {
  const kjernesak = lagKjernesak({
    sakId: SAK,
    prosjektId: 'p-1',
    part: 'BH',
    send: async () => {
      throw new Error('Kommandoen sendes ikke i prøven');
    },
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
  });
  await kjernesak.last();
  if (skjemafeil) vi.spyOn(kjernesak, 'skjemaForUtkastet').mockReturnValue(null);
  const sendt: TilBrevkontrollen[] = [];
  render(Fristsvar, {
    kjernesak,
    u: kjernesak.utledning!,
    valg,
    onbrevkontroll: (k: TilBrevkontrollen) => sendt.push(k),
    onforkast: () => {},
  });
  return sendt;
}

const radio = (navn: string) => fireEvent.click(screen.getByRole('radio', { name: navn }));
// Knapperadene for hele kravet har «Ja» og «Nei …», så svaret finnes i spørsmålet det hører til.
const VARSELET = 'Ble det varslet uten ugrunnet opphold?';
const HINDRINGEN = 'Er fremdriften hindret av forholdet?';
const SPESIFISERINGEN = 'Ble kravet spesifisert uten ugrunnet opphold?';
const svaret = (spoersmaal: string, svar: string) =>
  within(screen.getByRole('group', { name: spoersmaal })).getByRole('radio', { name: svar });
const velg = (spoersmaal: string, svar: string) => fireEvent.click(svaret(spoersmaal, svar));
const maatteForstaa = () =>
  screen.getByRole('textbox', {
    name: /^Dagene du måtte forstå at totalentreprenøren hadde krav på/,
  });
const ferdig = () => fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
const seBrevet = async () => {
  return fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
};
const vurderingen = (sendt: TilBrevkontrollen[]) =>
  (sendt[0]!.kommando as { svar: { vurderinger: Record<string, unknown> }[] }).svar[0]!.vurderinger;

async function svarPaaHeleKravet(spesifisert: 'Ja' | 'Nei, dagene begrenses') {
  await velg(VARSELET, 'Ja');
  await velg(HINDRINGEN, 'Ja');
  await velg(SPESIFISERINGEN, spesifisert);
}

afterEach(cleanup);

describe('byggherrens svar på fristkravet i Varden (G-4 i BF-20)', () => {
  it('viser feil ved beregning av skjemaet før byggherren ber om brevet (#2234)', async () => {
    await svarskjemaet(medFristkrav, undefined, true);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Vi kunne ikke beregne vilkårene for svaret'
    );
  });

  it.each(['-2', '2,5', '0,0', '-0'])(
    'viser feilen ved %s i dagfeltet når raden lukkes (#2234)',
    async (verdi) => {
      await svarskjemaet(medFristkrav);
      const felt = screen.getByLabelText('Godkjente dager');
      await fireEvent.input(felt, { target: { value: verdi } });
      await ferdig();
      expect(felt).toHaveFocus();
      expect(felt).toHaveAccessibleDescription(/Skriv et positivt helt antall dager\./);
    }
  );

  it.each(['abc', '2,5', '-2'])(
    'panelet viser ikke dagene byggherren godkjenner mens dagfeltet har %s (#2234)',
    async (verdi) => {
      await svarskjemaet(medFristkrav);
      await fireEvent.input(screen.getByLabelText('Godkjente dager'), { target: { value: verdi } });
      expect(document.body).not.toHaveTextContent(/NaN|2\.5|-2 av/);
    }
  );

  // Arbeidsvalg 2 i #2507: seksjonene står i brevets rekkefølge (LV-U89), uten brevets nummer
  // (svar A i #2719).
  const godkjennAlle = () =>
    fireEvent.click(screen.getByRole('button', { name: 'Godkjenn dagene som gjenstår' }));
  const titlene = () =>
    [...document.querySelectorAll('h3[id*="-sp-"]')].map((h) => h.textContent?.trim() ?? '');

  it('seksjonene står i brevets rekkefølge, uten brevets nummer, når svaret om antall dager er uten innsigelse og står uten vilkår foran hindringen (LV-U89, svar A i #2719)', async () => {
    await svarskjemaet(medInnsigelsenMotDagene, nyttSvar(medInnsigelsenMotDagene));
    expect(titlene().slice(0, 3), 'før brevet: skjemaets rekkefølge uten nummer').toEqual([
      expect.stringMatching(/^Varselet/),
      expect.stringMatching(/^Hindringen/),
      expect.stringMatching(/^Spesifiseringen/),
    ]);
    await velg(VARSELET, 'Ja');
    await velg(SPESIFISERINGEN, 'Ja');
    await godkjennAlle();
    await velg(HINDRINGEN, 'Ja');
    const hindret = svaret(HINDRINGEN, 'Nei');
    hindret.focus();
    await fireEvent.click(hindret);
    expect(titlene().slice(0, 3)).toEqual([
      expect.stringMatching(/^Varselet/),
      expect.stringMatching(/^Spesifiseringen/),
      expect.stringMatching(/^Hindringen/),
    ]);
    expect(document.activeElement, 'fokus blir på valget som flyttet seksjonen').toBe(hindret);
  });

  it('seksjonene bytter ikke plass når byggherren tømmer «Godkjente dager» for å skrive et nytt tall (arbeidsvalg 2 i #2507)', async () => {
    await svarskjemaet(medInnsigelsenMotDagene, nyttSvar(medInnsigelsenMotDagene));
    await velg(VARSELET, 'Ja');
    await velg(SPESIFISERINGEN, 'Ja');
    await velg(HINDRINGEN, 'Nei');
    await godkjennAlle();
    const iBrevet = [/Varselet/, /Spesifiseringen/, /Hindringen/];
    expect(titlene().slice(0, 3)).toEqual(iBrevet.map((t) => expect.stringMatching(t)));
    const felt = screen.getAllByLabelText('Godkjente dager')[0]!;
    await fireEvent.input(felt, { target: { value: '' } });
    expect(titlene().slice(0, 3), 'mens feltet er tomt').toEqual(
      iBrevet.map((t) => expect.stringMatching(t))
    );
  });

  it('kontrollsak: med hindringen uten vilkår står seksjonene i skjemaets rekkefølge (LV-U89)', async () => {
    await svarskjemaet(medFristkrav);
    await velg(VARSELET, 'Ja');
    await velg(SPESIFISERINGEN, 'Ja');
    await velg(HINDRINGEN, 'Ja');
    await godkjennAlle();
    expect(titlene().slice(0, 3)).toEqual([
      expect.stringMatching(/^Varselet/),
      expect.stringMatching(/^Hindringen/),
      expect.stringMatching(/^Spesifiseringen/),
    ]);
  });

  it('kontrollsak: «Ja» om spesifiseringen uten en innsigelse før står ikke i brevet, så seksjonene står i skjemaets rekkefølge (VS-U119, forventet resultat 7 i #3222)', async () => {
    await svarskjemaet(medFristkrav);
    await velg(VARSELET, 'Ja');
    await velg(SPESIFISERINGEN, 'Ja');
    await velg(HINDRINGEN, 'Nei');
    await godkjennAlle();
    expect(titlene().slice(0, 3)).toEqual([
      expect.stringMatching(/^Varselet/),
      expect.stringMatching(/^Hindringen/),
      expect.stringMatching(/^Spesifiseringen/),
    ]);
    expect(screen.queryByRole('textbox', { name: /Spesifiseringen/ })).toBeNull();
  });

  it('spørsmålet om hindringen nevner hindringen og forholdet den skyldes, og svarene er «Ja» og «Nei» (VS-U88, #3018)', async () => {
    await svarskjemaet(medFristkrav);
    const valgene = within(screen.getByRole('group', { name: HINDRINGEN })).getAllByRole('radio');
    expect(valgene.map((v) => v.getAttribute('value'))).toEqual(['true', 'false']);
    expect(valgene[0]).toHaveAccessibleName('Ja');
    expect(valgene[1]).toHaveAccessibleName('Nei');
  });

  it('varselet og spesifiseringen har vilkåret i spørsmålet og virkningen i nei-svaret, i knapperader (#3018)', async () => {
    await svarskjemaet(medFristkrav);
    for (const [spoersmaal, nei] of [
      [VARSELET, 'Nei, kravet er tapt'],
      [SPESIFISERINGEN, 'Nei, dagene begrenses'],
    ] as const) {
      const gruppe = screen.getByRole('group', { name: spoersmaal });
      expect(gruppe).toHaveClass('knapperad');
      const [ja, neiSvaret] = within(gruppe).getAllByRole('radio');
      expect(ja).toHaveAccessibleName('Ja');
      expect(neiSvaret).toHaveAccessibleName(nei);
    }
  });

  it('henvisningen til NS 8407 står dempet ved overskriften, ikke i den, og datoene ved varselet står som rader (#3018)', async () => {
    await svarskjemaet(medFristkrav);
    const varselet = screen.getByRole('region', { name: /^Varselet om fristforlengelse/ });
    expect(varselet).toHaveAccessibleName(/^Varselet om fristforlengelse pkt\.\s33\.4$/);
    expect(screen.getByRole('region', { name: /^Spesifiseringen av kravet/ })).toHaveAccessibleName(
      /^Spesifiseringen av kravet pkt\.\s33\.6\.1$/
    );
    expect(within(varselet).getByText('Kravet sendt')).toBeInTheDocument();
  });

  it('ingenting er forhåndsvalgt, og brevet lages ikke før dagene for hver frist er besvart (U-14)', async () => {
    const sendt = await svarskjemaet(medFristkrav);
    expect(screen.getAllByRole('radio').filter((r) => (r as HTMLInputElement).checked)).toEqual([]);
    await svarPaaHeleKravet('Ja');
    expect(screen.queryByText('Om kravet ble spesifisert i tide, avgjør partene.')).toBeNull();
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(
      screen.getByRole('link', {
        name: 'Sluttfristen: Velg hvor mange av dagene du godkjenner.',
      })
    ).toBeInTheDocument();
  });

  it('et besvart fristpunkt får begrunnelse før de andre punktene er besvart (#2190)', async () => {
    await svarskjemaet(medFristkrav);
    const varselet = svaret(VARSELET, 'Nei, kravet er tapt');
    const punkt = within(varselet.closest('section')!);
    expect(punkt.queryByRole('textbox')).toBeNull();
    await velg(VARSELET, 'Nei, kravet er tapt');
    const grunn = punkt.getByRole('textbox', { name: /Varselet om fristforlengelse/ });
    await fireEvent.input(grunn, { target: { value: 'Varselet kom tre uker for sent.' } });
    await velg(HINDRINGEN, 'Ja');
    expect(punkt.getByRole('textbox')).toHaveValue('Varselet kom tre uker for sent.');
    expect(screen.queryByRole('textbox', { name: /Spesifiseringen av kravet/ })).toBeNull();
  });

  it('«Ja» om varselet uten påberopelse før står ikke i brevet, og punktet har ikke noe felt for begrunnelsen (VS-U108, #2736)', async () => {
    await svarskjemaet(medFristkrav);
    const punkt = within(svaret(VARSELET, 'Ja').closest('section')!);
    await velg(VARSELET, 'Ja');
    expect(punkt.queryByRole('textbox')).toBeNull();
    await velg(HINDRINGEN, 'Ja');
    expect(punkt.queryByRole('textbox')).toBeNull();
  });

  it('«Godkjenn dagene som gjenstår» ved overskriften gir én vurdering per frist med de krevde dagene (KA-U74, #3142)', async () => {
    const sendt = await svarskjemaet(medFristkrav);
    await svarPaaHeleKravet('Ja');
    await fireEvent.click(screen.getByRole('button', { name: 'Godkjenn dagene som gjenstår' }));
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(vurderingen(sendt)).toEqual({
      frist_varsel_ok: true,
      vilkar_oppfylt: true,
      spesifisert_krav_ok: true,
      frister: [{ dager: 25 }, { dager: 10 }],
    });
  });

  it('«Godkjenn dagene som gjenstår» beholder dagene byggherren alt har svart for en frist, og fyller ut den andre (forventet resultat 1 i #3760)', async () => {
    const sendt = await svarskjemaet(medFristkrav);
    await svarPaaHeleKravet('Ja');
    await fireEvent.click(screen.getAllByRole('radio', { name: 'Noen' })[0]!);
    await fireEvent.input(screen.getByLabelText('Godkjente dager'), { target: { value: '7' } });
    await fireEvent.click(screen.getByRole('button', { name: 'Godkjenn dagene som gjenstår' }));
    expect(screen.queryByRole('button', { name: 'Godkjenn dagene som gjenstår' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Fristforlengelse' })).toHaveFocus();
    await seBrevet();
    expect(vurderingen(sendt).frister).toEqual([{ dager: 7 }, { dager: 10 }]);
  });

  it('kravet spesifisert for sent ber om dagene byggherren måtte forstå i fristen, og de står i vurderingen (D-5)', async () => {
    const sendt = await svarskjemaet(medFristkrav);
    await svarPaaHeleKravet('Nei, dagene begrenses');
    await fireEvent.click(screen.getByRole('button', { name: 'Godkjenn dagene som gjenstår' }));
    const felt = screen.getByLabelText(
      'Dagene du måtte forstå at totalentreprenøren hadde krav på'
    );
    await fireEvent.input(felt, { target: { value: '30' } });
    await seBrevet();
    expect(sendt).toHaveLength(0);
    const oppsummering = screen.getByRole('group', { name: 'Dette mangler før brevet kan lages:' });
    expect(
      within(oppsummering).getByText('5 Mekanisk ferdigstillelse: Skriv høyst 25 dager.')
    ).toBeInTheDocument();
    await fireEvent.input(felt, { target: { value: '15' } });
    await fireEvent.click(screen.getByRole('button', { name: 'Endre svaret på Sluttfristen' }));
    await fireEvent.input(
      screen.getByLabelText('Dagene du måtte forstå at totalentreprenøren hadde krav på'),
      { target: { value: '5' } }
    );
    // U-12, D-5: hovedlinjene og leselinjen har dagene byggherren måtte forstå per frist.
    expect(screen.getByText(/spesifisert for sent: 15 dager for 5 Mekanisk/)).toBeInTheDocument();
    expect(screen.getByText(/15 dager du måtte forstå/)).toBeInTheDocument();
    expect(
      screen.getByRole('group', {
        name: 'Dagene du godkjenner hvis kravet ble spesifisert uten ugrunnet opphold',
      })
    ).toBeInTheDocument();
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(vurderingen(sendt).frister).toEqual([
      { dager: 25, dager_maatte_forstaa: 15 },
      { dager: 10, dager_maatte_forstaa: 5 },
    ]);
  });

  it('«Godkjente dager» står tomt fra start, og tallet velger «Alle», «Noen» eller «Ingen» (U-14, #3018)', async () => {
    await svarskjemaet(medFristkrav);
    const felt = screen.getByLabelText('Godkjente dager');
    expect(felt).toHaveValue('');
    await fireEvent.input(felt, { target: { value: '25' } });
    expect(screen.getByRole('radio', { name: 'Alle' })).toBeChecked();
    await fireEvent.input(felt, { target: { value: '12' } });
    expect(screen.getByRole('radio', { name: 'Noen' })).toBeChecked();
    await radio('Ingen');
    expect(felt).toHaveValue('0');
  });

  it('fristens tre valg står i en knapperad med «Alle» først, og hjelpeteksten om valget er borte (#2183, #3018)', async () => {
    await svarskjemaet(medFristkrav);
    const dager = screen.getByRole('group', { name: 'Hvor mange av dagene godkjenner du?' });
    const valg = within(dager).getAllByRole('radio');
    expect(valg[0]).toHaveAccessibleName('Alle');
    expect(valg[1]).toHaveAccessibleName('Noen');
    expect(valg[2]).toHaveAccessibleName('Ingen');
    expect(dager).toHaveClass('knapperad');
    expect(screen.queryByText('Valget oppdateres når du skriver antall dager.')).toBeNull();
  });

  it('«Ferdig» viser feilen ved feltet når det står tomt etter avslag, og byggherren må selv skrive 0 (#2183)', async () => {
    await svarskjemaet(medFristkrav);
    await svarPaaHeleKravet('Nei, dagene begrenses');
    const felt = maatteForstaa();
    expect(felt).toHaveValue('');
    expect(felt).toHaveAccessibleDescription(/Høyst like mange dager som du godkjenner\./);

    await radio('Ingen');
    expect(felt).toHaveValue('');
    expect(felt).toHaveAccessibleDescription(/Høyst 0 dager\. Det er dagene du godkjenner\./);
    expect(felt).not.toHaveAttribute('aria-invalid');
    await ferdig();
    expect(felt).toHaveFocus();
    expect(felt).toHaveAttribute('aria-invalid', 'true');
    expect(felt).toHaveAccessibleDescription(
      /Skriv dagene du måtte forstå at totalentreprenøren hadde krav på, som et helt antall\./
    );

    await fireEvent.input(felt, { target: { value: '0' } });
    expect(felt).not.toHaveAttribute('aria-invalid');
    await ferdig();
    // «Ferdig» åpner Sluttfristen, den neste ubesvarte fristen (#2862); den første står besvart.
    expect(
      screen.getByRole('button', { name: 'Endre svaret på 5 Mekanisk ferdigstillelse' })
    ).toBeInTheDocument();
    await radio('Ingen');
    await fireEvent.input(maatteForstaa(), { target: { value: '0' } });
    await ferdig();
    expect(screen.getByRole('button', { name: 'Endre svaret på Sluttfristen' })).toHaveFocus();
  });

  it('«Ferdig» holder fristen åpen når dagene byggherren måtte forstå overstiger de godkjente (#2183)', async () => {
    await svarskjemaet(medFristkrav);
    await svarPaaHeleKravet('Nei, dagene begrenses');
    const felt = maatteForstaa();
    await fireEvent.input(screen.getByLabelText('Godkjente dager'), { target: { value: '10' } });
    expect(felt).toHaveAccessibleDescription(/Høyst 10 dager\. Det er dagene du godkjenner\./);
    await fireEvent.input(felt, { target: { value: '11' } });
    await ferdig();
    expect(felt).toHaveFocus();
    expect(felt).toHaveAttribute('aria-invalid', 'true');
    expect(felt).toHaveAccessibleDescription(/Skriv høyst 10 dager\./);

    await fireEvent.input(felt, { target: { value: '10' } });
    await ferdig();
    expect(felt).not.toBeInTheDocument();
  });

  it('«Ferdig» avviser flere dager enn kravet mens byggherrens godkjente dager mangler (#2183, #479)', async () => {
    await svarskjemaet(medFristkrav);
    await svarPaaHeleKravet('Nei, dagene begrenses');
    const felt = maatteForstaa();
    await fireEvent.input(felt, { target: { value: '26' } });
    await ferdig();
    expect(felt).toHaveAttribute('aria-invalid', 'true');
    expect(felt).toHaveAccessibleDescription(/Skriv høyst 25 dager\./);
  });

  it('«Noen» uten gyldig antall dager stopper både «Ferdig» og bytte av frist (#2210)', async () => {
    await svarskjemaet(medFristkrav);
    await svarPaaHeleKravet('Ja');
    await radio('Noen');
    const dager = screen.getByRole('textbox', { name: 'Godkjente dager' });
    const neste = screen.getByRole('button', { name: 'Svar på Sluttfristen' });

    await ferdig();
    expect(dager).toHaveFocus();
    expect(dager).toHaveAttribute('aria-invalid', 'true');
    await fireEvent.click(neste);
    expect(dager).toHaveFocus();
    expect(neste).toBeInTheDocument();

    await fireEvent.input(dager, { target: { value: '10' } });
    expect(dager).not.toHaveAttribute('aria-invalid');
    await fireEvent.click(neste);
    expect(dager).not.toBeInTheDocument();
    expect(neste).not.toBeInTheDocument();
  });

  it('feilen for «Noen» fra «Ferdig» vises ikke igjen før et nytt forsøk når byggherren har valgt et annet svar imellom (review av #2229)', async () => {
    await svarskjemaet(medFristkrav);
    await svarPaaHeleKravet('Ja');
    await radio('Noen');
    await ferdig();
    expect(screen.getByRole('textbox', { name: 'Godkjente dager' })).toHaveAttribute(
      'aria-invalid',
      'true'
    );
    await radio('Ingen');
    await radio('Noen');
    expect(screen.getByRole('textbox', { name: 'Godkjente dager' })).not.toHaveAttribute(
      'aria-invalid'
    );
  });

  it('«Ferdig» på en besvart frist åpner neste ubesvarte frist (#2862)', async () => {
    await svarskjemaet(medFristkrav);
    await radio('Alle');
    await ferdig();
    expect(
      screen.getByRole('button', { name: 'Endre svaret på 5 Mekanisk ferdigstillelse' })
    ).toBeInTheDocument();
    const dager = screen.getByRole('group', { name: 'Hvor mange av dagene godkjenner du?' });
    expect(dager.closest('li')!.querySelector('h4')).toHaveTextContent('Sluttfristen');
    expect(dager).toHaveFocus();
  });

  it('en feil fra «Ferdig» vises ikke igjen før et nytt forsøk når spesifiseringen er byttet (review av #2204)', async () => {
    await svarskjemaet(medFristkrav);
    await svarPaaHeleKravet('Nei, dagene begrenses');
    await fireEvent.input(maatteForstaa(), { target: { value: '26' } });
    await ferdig();
    expect(maatteForstaa()).toHaveAttribute('aria-invalid', 'true');
    await velg(SPESIFISERINGEN, 'Ja');
    await velg(SPESIFISERINGEN, 'Nei, dagene begrenses');
    await fireEvent.input(maatteForstaa(), { target: { value: '26' } });
    expect(maatteForstaa()).not.toHaveAttribute('aria-invalid', 'true');
  });

  it('innsigelsen om varselet etter punkt 33.4 får én setning om at svarene under er subsidiære, ikke en setning over fristene (#3024)', async () => {
    await svarskjemaet(medFristkrav);
    await velg(VARSELET, 'Nei, kravet er tapt');
    expect(screen.getAllByText('Svarene under er subsidiære.')).toHaveLength(1);
    expect(screen.queryByText(/^For hele kravet\./)).toBeNull();
    await velg(VARSELET, 'Ja');
    expect(screen.queryByText('Svarene under er subsidiære.')).toBeNull();
  });

  // Skjemastandpunkt før alle spørsmålene er besvart (OV-U33): et ubesvart spørsmål regnes som at
  // innsigelsen ikke er gjort gjeldende (S1-A i #1411), og kjernen fyller det ut (#1925).
  const gjelderHvisForDagene = () =>
    [...document.querySelectorAll('[id*="-dager-"][id$="-forutsetninger"] li')].map((li) =>
      li.textContent?.trim()
    );

  it('før noe er besvart, står dagene uten «Gjelder hvis» (OV-U33, S1-A)', async () => {
    await svarskjemaet(medFristkrav);
    expect(gjelderHvisForDagene()).toEqual([]);
  });

  it('med bare varselet for sent står dagene subsidiært etter den innsigelsen alene, mens hindringen og spesifiseringen er ubesvart (OV-U33, S1-A)', async () => {
    await svarskjemaet(medFristkrav);
    await velg(VARSELET, 'Nei, kravet er tapt');
    expect(gjelderHvisForDagene()).toEqual([
      'innsigelsen om at varselet etter punkt\u00a033.4 kom for sent ikke fører frem',
    ]);
  });

  it('kravet spesifisert for sent uten dagene byggherren måtte forstå gir dagene vilkåret om spesifiseringen (D-5, OV-U33)', async () => {
    await svarskjemaet(medFristkrav);
    await velg(SPESIFISERINGEN, 'Nei, dagene begrenses');
    expect(screen.getAllByRole('textbox', { name: /måtte forstå/i })[0]).toHaveValue('');
    expect(gjelderHvisForDagene()).toEqual([
      'innsigelsen om at kravet ble spesifisert for sent ikke fører frem',
    ]);
  });

  describe('det som mangler, er det kjernen sier er påkrevd og ubesvart (#2025)', () => {
    const manglene = () =>
      within(screen.getByRole('group', { name: 'Dette mangler før brevet kan lages:' }))
        .getAllByRole('link')
        .map((l) => l.textContent);

    it('uten noe besvart står varselet, hindringen, spesifiseringen og dagene for hver frist (punkt 33.4, 33.1, 33.6.1 og 33.5)', async () => {
      await svarskjemaet(medFristkrav);
      await seBrevet();
      expect(manglene()).toEqual([
        'Velg om varselet ble gitt uten ugrunnet opphold.',
        'Velg om fremdriften er hindret av forholdet.',
        'Velg om kravet ble spesifisert uten ugrunnet opphold.',
        '5 Mekanisk ferdigstillelse: Velg hvor mange av dagene du godkjenner.',
        'Sluttfristen: Velg hvor mange av dagene du godkjenner.',
      ]);
    });

    it('når kravet svarer på forespørselen, er begge vurderingene påkrevd (VS-U154, VS-U167)', async () => {
      await svarskjemaet(medSvarPaaForesporsel);
      await seBrevet();
      expect(manglene()).toEqual([
        'Velg om varselet ble gitt uten ugrunnet opphold.',
        'Velg forespørselen eller forespørslene svaret gjelder.',
        'Velg om svaret på forespørselen kom i tide.',
        'Velg om fremdriften er hindret av forholdet.',
        'Velg om kravet ble spesifisert uten ugrunnet opphold.',
        'Velg hvor mange av dagene du godkjenner.',
      ]);
    });
  });

  describe('spørsmålet om spesifiseringen står bare når kjernen stiller det (#2158)', () => {
    const spesifiseringen = () => screen.queryByRole('radio', { name: 'Nei, dagene begrenses' });

    it('når kravet svarer på forespørselen, står spørsmålet om spesifiseringen og dagene byggherren måtte forstå (VS-U154)', async () => {
      await svarskjemaet(
        medSvarPaaForesporsel,
        reaktiv({ ...tomtFristsvar(), spesifisertITide: false })
      );
      expect(spesifiseringen()).toBeChecked();
      expect(maatteForstaa()).toBeVisible();
      expect(tekst(document.body)).toContain(
        'Byggherren kan da ikke påberope at fristen i punkt 33.6.1 er oversittet.'
      );
    });

    it('uten forespørsel står spørsmålet om spesifiseringen (punkt 33.6.1)', async () => {
      await svarskjemaet(medFristkrav);
      expect(spesifiseringen()).toBeInTheDocument();
    });

    it('når kravet svarer på forespørselen, kan byggherren stå ved innsigelsen om spesifiseringen i utkastet (VS-U154)', async () => {
      const valg = reaktiv({ ...tomtFristsvar(), spesifisertITide: false });
      const sendt = await svarskjemaet(medSvarPaaForesporsel, valg);
      await velg(VARSELET, 'Ja');
      await velgForesporsel();
      await radio('Svarte i tide');
      await velg(HINDRINGEN, 'Ja');
      await fireEvent.input(maatteForstaa(), { target: { value: '6' } });
      await fireEvent.input(screen.getByLabelText('Godkjente dager'), {
        target: { value: '10' },
      });
      await seBrevet();
      expect(sendt).toHaveLength(1);
      expect(vurderingen(sendt)).toMatchObject({
        foresporsler: [henvisning],
        spesifisert_krav_ok: false,
        foresporsel_svar_ok: true,
      });
      expect(vurderingen(sendt).frister).toEqual([{ dager: 10, dager_maatte_forstaa: 6 }]);
    });
  });
});

describe('standpunktet om at begrunnelsen ikke er et svar etter punkt 33.6.2 (VS-U95, #2462)', () => {
  const ikkeSvar = () => screen.queryByRole('radio', { name: /^Begrunnelsen er ikke et svar/ });
  const svarPaaResten = async () => {
    await velg(VARSELET, 'Ja');
    await velg(HINDRINGEN, 'Ja');
    await velg(SPESIFISERINGEN, 'Ja');
    await fireEvent.input(screen.getByLabelText('Godkjente dager'), { target: { value: '10' } });
  };

  it('i svaret på det første kravet etter begrunnelsen sender valget `begrunnelse_ikke_svar` og ikke `foresporsel_svar_ok`', async () => {
    const sendt = await svarskjemaet(medKravEtterBegrunnelsen);
    await velgForesporsel();
    expect(ikkeSvar()).toBeInTheDocument();
    // Valget nevner totalentreprenørens begrunnelse og brevet, som brevteksten (VS-U95).
    expect(ikkeSvar()!.closest('label')?.textContent).toMatch(
      /Totalentreprenørens begrunnelse i brev.4 er ikke et svar på forespørselen/
    );
    expect(
      screen.getByRole('group', {
        name: /Hvordan svarte totalentreprenøren på forespørselen om dagene/,
      })
    ).toBeInTheDocument();
    await svarPaaResten();
    await fireEvent.click(ikkeSvar()!);
    const panelet = within(screen.getByRole('region', { name: 'Punktene i brevet' }));
    expect(
      panelet.getByText(/gjeldende at begrunnelsen ikke er et svar etter punkt.33\.6\.2 annet ledd/)
    ).toBeInTheDocument();
    await seBrevet();
    expect(sendt).toHaveLength(1);
    const v = vurderingen(sendt);
    expect(v.begrunnelse_ikke_svar).toBe(true);
    expect(v).not.toHaveProperty('foresporsel_svar_ok');
  });

  const gjelderHvisForForespoerselen = () =>
    [...document.querySelectorAll('[id$="-foresporsel-forutsetninger"] li')].map((li) =>
      li.textContent?.trim()
    );

  it.each([
    ['standpunktet', 'Begrunnelsen er ikke et svar'],
    ['kontrollsak: «Svarte i tide»', 'Svarte i tide'],
  ])(
    'etter varselet for sent står %s under forespørselen subsidiært etter innsigelsen etter punkt 33.4 (KA-U84, VS-U88 punkt 16)',
    async (_n, valget) => {
      await svarskjemaet(medKravEtterBegrunnelsen);
      await velg(VARSELET, 'Nei, kravet er tapt');
      await fireEvent.click(screen.getByRole('radio', { name: new RegExp(`^${valget}`) }));
      expect(gjelderHvisForForespoerselen()).toEqual([
        'innsigelsen om at varselet etter punkt\u00a033.4 kom for sent ikke fører frem',
      ]);
    }
  );

  it('kontrollsak: «Svarte for sent» etter valget sender `foresporsel_svar_ok` og ikke standpunktet', async () => {
    const sendt = await svarskjemaet(medKravEtterBegrunnelsen);
    await velgForesporsel();
    await svarPaaResten();
    await fireEvent.click(ikkeSvar()!);
    await radio('Svarte for sent');
    await seBrevet();
    const v = vurderingen(sendt);
    expect(v.foresporsel_svar_ok).toBe(false);
    expect(v).not.toHaveProperty('begrunnelse_ikke_svar');
  });

  it('står ikke når kravet svarer på forespørselen, og de tre svarene står som knapperad (VS-U95, #3067)', async () => {
    await svarskjemaet(medSvarPaaForesporsel);
    expect(screen.getByRole('radio', { name: 'Svarte i tide' })).toBeInTheDocument();
    expect(ikkeSvar()).toBeNull();
    const gruppe = screen.getByRole('group', {
      name: /Kom svaret på forespørselen om dagene i tide/,
    });
    expect(gruppe.querySelector('.spor')).not.toBeNull();
  });

  it('kontrollsak: med «Begrunnelsen er ikke et svar» står de fire svarene under hverandre (#3067)', async () => {
    await svarskjemaet(medKravEtterBegrunnelsen);
    expect(ikkeSvar()!.closest('.spor')).toBeNull();
  });

  it('kan også velges ved en senere kravversjon etter begrunnelsen (VS-U146, VS-U167)', async () => {
    const senere = skrevet(medKravEtterBegrunnelsen, 'TE', {
      type: 'krav',
      spor: 'frist',
      innhold: { frister: [{ navn: 'Sluttfristen', dager: 12 }] },
      utdypning: 'Pelingen tar litt lenger.',
    });
    expect(
      utledJournal(senere, KJERNE).spor.frist.gjeldendeKrav!.erstatter,
      'forutsetning'
    ).not.toBeNull();
    const valg = reaktiv({ ...tomtFristsvar(), begrunnelseIkkeSvar: true });
    const sendt = await svarskjemaet(senere, valg);
    expect(screen.getByRole('radio', { name: 'Svarte i tide' })).toBeInTheDocument();
    expect(ikkeSvar()).toBeChecked();
    await velgForesporsel();
    expect(ikkeSvar()).not.toBeChecked();
    expect(valg.begrunnelseIkkeSvar).toBe(false);
    await svarPaaResten();
    await radio('Svarte i tide');
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(vurderingen(sendt)).not.toHaveProperty('begrunnelse_ikke_svar');
  });
});

describe('ny stillingtaking i svaret på kravet (#3638, VS-U146 punkt 12, 13 og 16)', () => {
  it.each(['Ja', 'Kom for sent', 'Mangler'])(
    '33.4, to varsler og «Mangler» mot det andre. Ett nytt valg for begge (VS-U163), %s',
    async (valget) => {
      const s = paaberopt();
      s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
      s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
      const andre = s.u().spor.frist.varsler['33.4']!.id;
      s.send('BH', {
        type: 'brev',
        svar: [
          svar('frist', andre, { varslet_i_tide: false, mener_om_varselet: 'mangler' }, {}, null),
        ],
      });
      s.send('TE', FRISTKRAV);
      const foer = structuredClone(s.journal);
      const sendt = await svarskjemaet(s.journal);
      await velg(HINDRINGEN, 'Ja');
      await velg(SPESIFISERINGEN, 'Ja');
      await radio('Alle');
      await seBrevet();
      expect(sendt).toHaveLength(0);
      const gruppe = screen.getByRole('group', { name: VARSELET });
      expect(gruppe).toHaveAccessibleDescription(
        /Brev 4 av 5\. oktober 2026: Mangler\. Varselet i brev 3\./
      );
      expect(gruppe).toHaveAccessibleDescription(/Velg om varselet ble gitt uten ugrunnet opphold/);
      for (const r of within(gruppe).getAllByRole('radio')) expect(r).not.toBeChecked();
      const iTide = valget === 'Ja';
      await velg(VARSELET, iTide ? 'Ja' : 'Nei, kravet er tapt');
      if (valget === 'Mangler') await radio('Mangler');
      await seBrevet();
      expect(sendt).toHaveLength(1);
      const v = vurderingen(sendt);
      expect(v.frist_varsel_ok).toBe(iTide);
      if (iTide) expect(v).not.toHaveProperty('mener_om_varselet');
      else expect(v.mener_om_varselet).toBe(valget === 'Mangler' ? 'mangler' : 'for_sent');
      const rad = s.send('BH', JSON.parse(JSON.stringify(sendt[0]!.kommando)));
      expect(s.journal.slice(0, -1)).toEqual(foer);
      expect(brevtekst(rad)).toContain(
        iTide
          ? 'Byggherren har ingen innsigelse mot varselet.'
          : valget === 'Mangler'
            ? 'varselet mangler'
            : 'kom for sent'
      );
      expect(brevtekst(rad)).not.toMatch(/gir opp|gjorde først|brev 4 av 5. oktober 2026/);
      expect(s.u().spor.frist.gjeldendeSvar!.utregning.frister).toMatchObject([
        { godkjent_dager: iTide ? 20 : 0 },
      ]);
    }
  );

  it('33.6.2 krever et valg om svaret på forespørselen også etter en ny kravversjon', async () => {
    const { s, nyVersjon } = forSent('33.6.2');
    nyVersjon();
    const sendt = await svarskjemaet(s.journal);
    await fireEvent.click(screen.getByRole('checkbox', { name: /Forsinket levering/ }));
    await svarPaaHeleKravet('Ja');
    await radio('Alle');
    await seBrevet();
    expect(sendt).toHaveLength(0);
    const gruppe = screen.getByRole('group', { name: /Kom svaret på forespørselen/ });
    expect(gruppe).toHaveAccessibleDescription(
      /Brev 4 av 5\. oktober 2026: For sent\. Kravet i brev 3\./
    );
    expect(gruppe).toHaveAccessibleDescription(/Velg om svaret på forespørselen kom i tide/);
    await radio('Svaret mangler');
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(vurderingen(sendt)).toMatchObject({
      foresporsel_svar_ok: false,
      mener_om_svaret: 'mangler',
    });
    s.send('BH', JSON.parse(JSON.stringify(sendt[0]!.kommando)));
  });
});

describe('innsigelsen mot varselet etter punkt 33.4 i svaret på fristkravet (VS-U146 punkt 12 og 16)', () => {
  const medVarselet = skrevet(medGrunnlag, 'TE', {
    type: 'send_varsel',
    varsler: [{ hjemmel: '33.4' }],
  });
  const svarPaaVarselet = (varslet_i_tide: boolean) => ({
    spor: 'frist',
    gjelder: utledJournal(medVarselet, KJERNE).spor.frist.varsler['33.4']!.id,
    vurderinger: { varslet_i_tide },
    resultat: {},
    regelversjon: KJERNE.regler.versjon,
  });
  // VS-U178. Etter en innsigelse må byggherren ta stilling på nytt.
  const paaVarselet = (varslet_i_tide: boolean) => {
    const forSent = skrevet(medVarselet, 'BH', { type: 'brev', svar: [svarPaaVarselet(false)] });
    if (!varslet_i_tide) return forSent;
    return skrevet(forSent, 'BH', {
      type: 'revisjon',
      erstatter: utledJournal(forSent, KJERNE).spor.frist.svarPaaVarsler[0]!.id,
      svar: svarPaaVarselet(true),
    });
  };
  const kravEtter = (journal: Journalrad[]) =>
    skrevet(journal, 'TE', {
      type: 'krav',
      spor: 'frist',
      innhold: { frister: [{ navn: 'Sluttfristen', dager: 10 }] },
      utdypning: 'Pelingen tar to uker lenger.',
    });
  const svarPaaResten = async () => {
    await velg(HINDRINGEN, 'Ja');
    await velg(SPESIFISERINGEN, 'Ja');
    await fireEvent.input(screen.getByLabelText('Godkjente dager'), { target: { value: '10' } });
  };

  it('viser innsigelsen fra svaret bare på varselet og sender den når byggherren velger nei', async () => {
    const sendt = await svarskjemaet(kravEtter(paaVarselet(false)));
    expect(historikklinjene()).toEqual([
      expect.stringMatching(
        /^Brev 3 av 1\d\. oktober 2026: For sent\. Varselet i brev \d( om «[^»]+»)?\.$/
      ),
    ]);
    await svarPaaResten();
    await seBrevet();
    expect(sendt).toHaveLength(0);
    await velg(VARSELET, 'Nei, kravet er tapt');
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(vurderingen(sendt).frist_varsel_ok).toBe(false);
  });

  it('«Ja» sender et uttrykkelig svar uten innsigelse, og panelet viser det nye standpunktet', async () => {
    const sendt = await svarskjemaet(kravEtter(paaVarselet(false)));
    expect(screen.getByRole('group', { name: VARSELET })).toHaveAccessibleDescription(
      /Brev 3 av 1\d\. oktober 2026: For sent\./
    );
    await velg(VARSELET, 'Ja');
    expect(screen.queryByText('Du gir opp innsigelsen.')).toBeNull();
    const panelet = within(screen.getByRole('region', { name: 'Punktene i brevet' }));
    expect(panelet.getByText(/ingen innsigelse/i)).toBeInTheDocument();
    await svarPaaResten();
    expect(
      panelet.getByText(/^Du har ingen innsigelse mot varselet etter punkt.33\.4/)
    ).toBeInTheDocument();
    await seBrevet();
    expect(vurderingen(sendt).frist_varsel_ok).toBe(true);
  });

  it('kontrollsak: ved uttrykkelig svar uten innsigelse, står punktet i brevet og får begrunnelse før resten er besvart (VS-U108, #2736)', async () => {
    await svarskjemaet(kravEtter(paaVarselet(false)));
    await velg(VARSELET, 'Ja');
    expect(
      screen.getByRole('textbox', { name: /Varselet om fristforlengelse/ })
    ).toBeInTheDocument();
  });

  it('valget er tomt når et svar uten innsigelse sendes mens utkastet ligger (U-14)', async () => {
    const valg = reaktiv(tomtFristsvar());
    await svarskjemaet(kravEtter(paaVarselet(false)), valg);
    expect(valg.varselITide).toBeNull();
    cleanup();
    await svarskjemaet(kravEtter(paaVarselet(true)), valg);
    expect(svaret(VARSELET, 'Nei, kravet er tapt')).not.toBeChecked();
  });

  it('kontrollsak: etter et svar uten innsigelse vises begge svar og valget står tomt (S1-A, U-14)', async () => {
    await svarskjemaet(kravEtter(paaVarselet(true)));
    expect(historikkradene().map((x) => x[1])).toEqual(['For sent', 'Ingen innsigelse']);
    expect(svaret(VARSELET, 'Ja')).not.toBeChecked();
    expect(svaret(VARSELET, 'Nei, kravet er tapt')).not.toBeChecked();
  });
});

describe('innsigelsen mot kravet om antall dager etter punkt 33.6.1 i et nytt svar på samme krav (VS-U146 punkt 12)', () => {
  const STAAR = /^Brev \d+ av .+: For sent\. Kravet i brev \d+\./;
  const svarene = () =>
    within(screen.getByRole('group', { name: SPESIFISERINGEN })).getAllByRole('radio');
  const alleDagene = () =>
    fireEvent.click(screen.getByRole('button', { name: 'Godkjenn dagene som gjenstår' }));

  it('krever først svar om spesifiseringen og deretter dagene når innsigelsen gjentas', async () => {
    const valg = nyttSvar(medInnsigelsenMotDagene);
    const sendt = await svarskjemaet(medInnsigelsenMotDagene, valg);
    expect(screen.getByText(STAAR)).toBeInTheDocument();
    expect(valg.spesifisertITide).toBeNull();
    await velg(VARSELET, 'Ja');
    await velg(HINDRINGEN, 'Ja');
    await alleDagene();
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(screen.getByRole('group', { name: SPESIFISERINGEN })).toHaveAccessibleDescription(
      /Velg om kravet ble spesifisert uten ugrunnet opphold/
    );
    await velg(SPESIFISERINGEN, 'Nei, dagene begrenses');
    expect(maatteForstaa()).toHaveValue('');
    await seBrevet();
    expect(sendt, 'dagene er påkrevd i et svar fra løsningen').toHaveLength(0);
  });

  it('kontrollsak: uten en innsigelse før er spørsmålet ubesvart (U-14)', async () => {
    await svarskjemaet(medFristkrav);
    expect(screen.queryByText(STAAR)).toBeNull();
    expect(svarene().some((r) => (r as HTMLInputElement).checked)).toBe(false);
  });

  it('«Ja» viser et nytt svar uten innsigelse, uten automatisk henvisning', async () => {
    await svarskjemaet(medInnsigelsenMotDagene, nyttSvar(medInnsigelsenMotDagene));
    await velg(SPESIFISERINGEN, 'Ja');
    const panelet = within(screen.getByRole('region', { name: 'Punktene i brevet' }));
    expect(panelet.getByText(/ingen innsigelse/i)).toBeInTheDocument();
  });
});

describe('knappen til brevkontrollen nederst i skjemaet (#3020)', () => {
  it('«Se brevet før sending» står én gang, etter forbeholdet, ikke i panelet, og uten linja nederst i vinduet (#3020 punkt 6)', async () => {
    await svarskjemaet(medFristkrav);
    const knappene = screen.getAllByRole('button', { name: 'Se brevet før sending' });
    expect(knappene).toHaveLength(1);
    const panelet = screen.getByRole('heading', { name: 'Punktene i brevet' }).closest('section')!;
    expect(panelet.contains(knappene[0]!)).toBe(false);
    const forbeholdet = screen.getByRole('heading', { name: /^Forbehold/ });
    expect(forbeholdet.compareDocumentPosition(knappene[0]!)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
    expect(screen.getByRole('button', { name: 'Forkast utkast' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Hovedlinjene og brevkontrollen' })).toBeNull();
  });

  it('steget «Kontroller og send» i stegviseren gjør det samme som knappen: feillisten står (#3020 punkt 7)', async () => {
    await svarskjemaet(medFristkrav);
    await fireEvent.click(screen.getByRole('button', { name: 'Kontroller og send' }));
    expect(
      await screen.findByRole('group', { name: 'Dette mangler før brevet kan lages:' })
    ).toBeInTheDocument();
  });
});

it('A3. BH ser først bare punkt 2, deretter også punkt 1 fra henvisningen med hver sin dato', async () => {
  const p = { avsender: 'TE', art: 'varsel', hjemmel: '33.4', spor: 'frist' } as const;
  const journal = medEposten(medGrunnlag, 'BH', [p, p]);
  const d = journal.at(-1)!;
  const valg = (d.data.innhold as { varsel_id: string }[]).map(({ varsel_id }) => ({
    dokument: d.event_id,
    varsel: varsel_id,
    dato: '2026-10-05',
  }));
  const krav = skrevet(journal, 'TE', {
    type: 'krav',
    spor: 'frist',
    innhold: { frister: [{ navn: 'Sluttfristen', dager: 20 }], viser_til: [valg[1]] },
    utdypning: 'Pelingen tar 20 dager.',
  });
  const radene = () => tekst(screen.getByRole('region', { name: /^Varselet om fristforlengelse/ }));
  await svarskjemaet(krav);
  expect(radene()).toContain('punkt 2 i totalentreprenørens e-post av 5. oktober 2026');
  expect(radene()).not.toContain('punkt 1 i ');
  cleanup();
  const begge = skrevet(krav, 'TE', { type: 'viser_til_varsel', spor: 'frist', til: [valg[0]] });
  const rettet = skrevet(begge, 'TE', {
    type: 'retting_av_varseldato',
    varsel: valg[1]!.varsel,
    til: '2026-10-06',
  });
  await svarskjemaet(rettet);
  expect(radene()).toContain('punkt 1 i totalentreprenørens e-post av 5. oktober 2026');
  expect(radene()).toContain('punkt 2 i totalentreprenørens e-post av 6. oktober 2026');
});

it.each([true, false])(
  'etter en ny påberopelse har skjemaet forbeholdet og ikke den gamle innsigelsen, nytt krav = %s (GR-U34 punkt 14, #3706)',
  async (nyttKrav) => {
    await svarskjemaet(nyPaaberopelseEtterInnsigelsen(nyttKrav).journal);
    expect(screen.getByText(UBESVART_FORHOLD.forbeholdet)).toBeVisible();
    expect(document.body).not.toHaveTextContent('punkt 32.2');
  }
);
