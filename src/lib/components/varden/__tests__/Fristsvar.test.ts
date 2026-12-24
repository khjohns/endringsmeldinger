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
import { vedleggskart } from '#lib/components/varden/nysak.ts';
import type { Korrespondansevalg } from '#lib/components/varden/korrespondansen.ts';
import type { TilBrevkontrollen } from '#lib/components/varden/Brevkontroll.svelte';
import { senkningslinjer } from '#lib/components/varden/tidligeresvar.ts';
import {
  tomtFristsvar,
  valgFraFristsvaret,
  type Fristsvarvalg,
} from '#lib/components/varden/fristsvar.ts';
import { reaktiv } from './reaktiv.svelte.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { regnUtSvar } from '#kjerne/frosset/utregning.ts';
import { innholdIFristen } from '#kjerne/spor/frist/format.ts';
import { visning } from '#kjerne/utledning/visning.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { LEGG_TIL } from '#lib/components/varden/tekster/index.ts';
import Fristsvar from '#lib/components/varden/Fristsvar.svelte';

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

/** Kravet om dager svarer på byggherrens forespørsel etter punkt 33.6.2 (HF-U1, LV-U18 punkt 3). */
const medSvarPaaForesporsel = skrevet(
  skrevet(medFristvarsel, 'BH', { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2' }),
  'TE',
  {
    type: 'krav',
    spor: 'frist',
    innhold: { frister: [{ navn: 'Sluttfristen', dager: 10 }] },
    utdypning: 'Pelingen tar to uker lenger.',
  }
);

/** Totalentreprenøren begrunner etter punkt 33.6.2 annet ledd b, og sender så kravet (VS-U88 punkt 8). */
const medForesporsel = skrevet(medFristvarsel, 'BH', {
  type: 'foresporsel',
  spor: 'frist',
  hjemmel: '33.6.2',
});
const medKravEtterBegrunnelsen = skrevet(
  skrevet(medForesporsel, 'TE', {
    type: 'foresporselssvar',
    gjelder: utledJournal(medForesporsel, KJERNE).spor.frist.foresporsler[0]!.foresporsel,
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

/** Svaret på kravet i en e-post fra dagen kravet ble sendt. */
const eposten: Korrespondansevalg = {
  type: 'e_post',
  sendemaate: null,
  dato: '2026-10-16',
  vedlegg: [
    { vedlegg_id: crypto.randomUUID(), filnavn: 'eposten.pdf', innhold_sha256: '0'.repeat(64) },
  ] as unknown as Korrespondansevalg['vedlegg'],
  beskrivelse: 'Svar på kravet',
};

async function svarskjemaet(
  journal: Journalrad[],
  valg: Fristsvarvalg = reaktiv(tomtFristsvar()),
  lagfeil = false,
  lagtTil: Korrespondansevalg | null = null
) {
  const lagtTilSaken: Record<string, unknown>[] = [];
  const kjernesak = lagKjernesak({
    sakId: SAK,
    prosjektId: 'p-1',
    part: 'BH',
    send: async (...a) => {
      lagtTilSaken.push(a[3] as Record<string, unknown>);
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
  if (lagfeil) vi.spyOn(kjernesak, 'lagForUtkastet').mockReturnValue(null);
  const sendt: TilBrevkontrollen[] = [];
  render(Fristsvar, {
    kjernesak,
    u: kjernesak.utledning!,
    valg,
    onbrevkontroll: (k: TilBrevkontrollen) => sendt.push(k),
    onforkast: () => {},
    lagtTil,
  });
  return Object.assign(sendt, { lagtTilSaken });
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
  it('viser feil ved beregning av lagene før byggherren ber om brevet (#2234)', async () => {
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
    fireEvent.click(screen.getByRole('button', { name: 'Godkjenn alle dagene' }));
  const girOpp = () => fireEvent.click(screen.getByRole('button', { name: 'Gi opp innsigelsen' }));
  const titlene = () =>
    [...document.querySelectorAll('h3[id*="-sp-"]')].map((h) => h.textContent?.trim() ?? '');

  it('seksjonene står i brevets rekkefølge, uten brevets nummer, når innsigelsen mot antall dager gis opp og står uten lag foran hindringen (LV-U89, svar A i #2719)', async () => {
    await svarskjemaet(medInnsigelsenMotDagene, nyttSvar(medInnsigelsenMotDagene));
    expect(titlene().slice(0, 3), 'før brevet: skjemaets rekkefølge uten nummer').toEqual([
      expect.stringMatching(/^Varselet/),
      expect.stringMatching(/^Hindringen/),
      expect.stringMatching(/^Spesifiseringen/),
    ]);
    await velg(VARSELET, 'Ja');
    await girOpp();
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
    await girOpp();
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

  it('kontrollsak: med hindringen uten lag står seksjonene i skjemaets rekkefølge (LV-U89)', async () => {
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

  it('«Godkjenn alle dagene» ved overskriften gir én vurdering per frist med de krevde dagene (KA-U74, #3142)', async () => {
    const sendt = await svarskjemaet(medFristkrav);
    await svarPaaHeleKravet('Ja');
    await fireEvent.click(screen.getByRole('button', { name: 'Godkjenn alle dagene' }));
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(vurderingen(sendt)).toEqual({
      frist_varsel_ok: true,
      vilkar_oppfylt: true,
      spesifisert_krav_ok: true,
      frister: [{ dager: 25 }, { dager: 10 }],
    });
  });

  it('kravet spesifisert for sent ber om dagene byggherren måtte forstå i fristen, og de står i vurderingen (D-5)', async () => {
    const sendt = await svarskjemaet(medFristkrav);
    await svarPaaHeleKravet('Nei, dagene begrenses');
    await fireEvent.click(screen.getByRole('button', { name: 'Godkjenn alle dagene' }));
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

  // Lagene før alle spørsmålene er besvart (OV-U33): et ubesvart spørsmål regnes som at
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

  it('kravet spesifisert for sent uten dagene byggherren måtte forstå gir dagene laget etter spesifiseringen (D-5, OV-U33)', async () => {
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

    it('når kravet svarer på forespørselen, står forespørselen, og spesifiseringen er ikke påkrevd (punkt 33.6.2 fjerde ledd)', async () => {
      await svarskjemaet(medSvarPaaForesporsel);
      await seBrevet();
      expect(manglene()).toEqual([
        'Velg om varselet ble gitt uten ugrunnet opphold.',
        'Velg om svaret på forespørselen kom i tide.',
        'Velg om fremdriften er hindret av forholdet.',
        'Velg hvor mange av dagene du godkjenner.',
      ]);
    });
  });

  describe('spørsmålet om spesifiseringen står bare når kjernen stiller det (#2158)', () => {
    const spesifiseringen = () => screen.queryByRole('radio', { name: 'Nei, dagene begrenses' });

    it('når kravet svarer på forespørselen, står ikke spørsmålet om spesifiseringen og ikke dagene byggherren måtte forstå (punkt 33.6.2 fjerde ledd)', async () => {
      await svarskjemaet(
        medSvarPaaForesporsel,
        reaktiv({ ...tomtFristsvar(), spesifisertITide: false })
      );
      expect(spesifiseringen()).toBeNull();
      expect(
        screen.queryByLabelText('Dagene du måtte forstå at totalentreprenøren hadde krav på')
      ).toBeNull();
    });

    it('uten forespørsel står spørsmålet om spesifiseringen (punkt 33.6.1)', async () => {
      await svarskjemaet(medFristkrav);
      expect(spesifiseringen()).toBeInTheDocument();
    });

    it('når kravet svarer på forespørselen, sendes ikke et svar om spesifiseringen som sto i utkastet fra før (punkt 33.6.2 fjerde ledd)', async () => {
      const valg = reaktiv({ ...tomtFristsvar(), spesifisertITide: false });
      const sendt = await svarskjemaet(medSvarPaaForesporsel, valg);
      await velg(VARSELET, 'Ja');
      await radio('Svarte i tide');
      await velg(HINDRINGEN, 'Ja');
      await fireEvent.input(screen.getByLabelText('Godkjente dager'), {
        target: { value: '10' },
      });
      await seBrevet();
      expect(sendt).toHaveLength(1);
      expect(vurderingen(sendt)).not.toHaveProperty('spesifisert_krav_ok');
      expect(vurderingen(sendt).frister).toEqual([{ dager: 10 }]);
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
    expect(ikkeSvar()).toBeInTheDocument();
    // Valget nevner totalentreprenørens begrunnelse og brevet, som brevteksten (VS-U95).
    expect(ikkeSvar()!.closest('label')?.textContent).toMatch(
      /Totalentreprenørens begrunnelse i brev.3 er ikke et svar på forespørselen/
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
    await svarPaaResten();
    await fireEvent.click(ikkeSvar()!);
    await radio('Svarte for sent');
    await seBrevet();
    const v = vurderingen(sendt);
    expect(v.foresporsel_svar_ok).toBe(false);
    expect(v).not.toHaveProperty('begrunnelse_ikke_svar');
  });

  it('står ikke når kravet svarer på forespørselen, og de to svarene står som knapperad (VS-U95, #3067)', async () => {
    await svarskjemaet(medSvarPaaForesporsel);
    expect(screen.getByRole('radio', { name: 'Svarte i tide' })).toBeInTheDocument();
    expect(ikkeSvar()).toBeNull();
    const gruppe = screen.getByRole('group', {
      name: /Kom svaret på forespørselen om dagene i tide/,
    });
    expect(gruppe.querySelector('.spor')).not.toBeNull();
  });

  it('kontrollsak: med «Begrunnelsen er ikke et svar» står de tre svarene under hverandre (#3067)', async () => {
    await svarskjemaet(medKravEtterBegrunnelsen);
    expect(ikkeSvar()!.closest('.spor')).toBeNull();
  });

  it('står ikke i svaret på en senere kravversjon etter begrunnelsen (VS-U88 punkt 9)', async () => {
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
    expect(ikkeSvar()).toBeNull();
    // Valget fra utkastet nullstilles og sendes ikke.
    expect(valg.begrunnelseIkkeSvar).toBe(false);
    await svarPaaResten();
    await radio('Svarte i tide');
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(vurderingen(sendt)).not.toHaveProperty('begrunnelse_ikke_svar');
  });

  it('står i et svar lagt til på det første kravet, også når kravet har fått en ny versjon senere, og er med i svaret (D-7 i BF-49, #3422)', async () => {
    const senere = skrevet(medKravEtterBegrunnelsen, 'TE', {
      type: 'krav',
      spor: 'frist',
      innhold: { frister: [{ navn: 'Sluttfristen', dager: 12 }] },
      utdypning: 'Pelingen tar litt lenger.',
    }).map((rad, i, alle) =>
      i === alle.length - 1 ? { ...rad, tidsstempel: '2026-10-17T08:00:00.000Z' } : rad
    );
    const { lagtTilSaken } = await svarskjemaet(senere, undefined, false, eposten);
    await svarPaaResten();
    await fireEvent.click(ikkeSvar()!);
    await fireEvent.click(screen.getAllByRole('button', { name: LEGG_TIL.leggTilSvaret })[0]!);
    await vi.waitFor(() => expect(lagtTilSaken).toHaveLength(1));
    const { spor } = utledJournal(medKravEtterBegrunnelsen, KJERNE);
    expect(lagtTilSaken[0]).toMatchObject({
      svar: [
        { gjelder: spor.frist.gjeldendeKrav!.id, vurderinger: { begrunnelse_ikke_svar: true } },
      ],
    });
    skrevet(senere, 'BH', lagtTilSaken[0], vedleggskart(eposten.vedlegg));
  });
});

describe('innsigelsen mot varselet etter punkt 33.4 i svaret på fristkravet (VS-U96 punkt 34, #2456)', () => {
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
  // VS-U110: «i tide» i svaret på varselet gir opp påberopelsen i et svar før.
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
  const standpunktet = () =>
    screen.getByText(/^Du har gjort gjeldende i brev.\d+ av .+ at varselet/);

  it('svaret viser innsigelsen fra svaret bare på varselet og gjentar den, uten valget om varselet', async () => {
    const sendt = await svarskjemaet(kravEtter(paaVarselet(false)));
    expect(standpunktet().textContent?.trim()).toMatch(
      /^Du har gjort gjeldende i brev.3 av 1\d. oktober 2026 at varselet kom for sent\.\s*Svaret gjentar innsigelsen\.$/
    );
    expect(screen.queryByRole('group', { name: VARSELET })).toBeNull();
    await svarPaaResten();
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(vurderingen(sendt).frist_varsel_ok).toBe(false);
  });

  it('«Gi opp innsigelsen» sender varselet i tide, og panelet sier at innsigelsen i brevet er gitt opp (punkt 10)', async () => {
    const sendt = await svarskjemaet(kravEtter(paaVarselet(false)));
    const knappen = screen.getByRole('button', { name: 'Gi opp innsigelsen' });
    expect(knappen).toHaveAccessibleDescription(
      /^Varselet om fristforlengelse .*Svaret gjentar innsigelsen\.$/
    );
    await fireEvent.click(knappen);
    expect(standpunktet().textContent?.trim()).toMatch(/Du gir opp innsigelsen\.$/);
    const panelet = within(screen.getByRole('region', { name: 'Punktene i brevet' }));
    const oppgitt =
      /^Du gir opp innsigelsen i brev.3 om at varselet etter punkt.33\.4 kom for sent/;
    expect(panelet.getByText(oppgitt)).toBeInTheDocument();
    await svarPaaResten();
    expect(panelet.getByText(oppgitt)).toBeInTheDocument();
    await seBrevet();
    expect(vurderingen(sendt).frist_varsel_ok).toBe(true);
  });

  it('kontrollsak: når innsigelsen er gitt opp, står punktet i brevet og får begrunnelse før resten er besvart (VS-U108, #2736)', async () => {
    await svarskjemaet(kravEtter(paaVarselet(false)));
    await fireEvent.click(screen.getByRole('button', { name: 'Gi opp innsigelsen' }));
    expect(
      screen.getByRole('textbox', { name: /Varselet om fristforlengelse/ })
    ).toBeInTheDocument();
  });

  it('utgangspunktet står ikke i valgene, så valget er tomt når innsigelsen er gitt opp mens utkastet ligger (U-14)', async () => {
    const valg = reaktiv(tomtFristsvar());
    await svarskjemaet(kravEtter(paaVarselet(false)), valg);
    expect(valg.varselITide).toBeNull();
    cleanup();
    await svarskjemaet(kravEtter(paaVarselet(true)), valg);
    expect(svaret(VARSELET, 'Nei, kravet er tapt')).not.toBeChecked();
  });

  it('kontrollsak: etter at svaret på varselet ga opp innsigelsen, står valget om varselet tomt (S1-A, U-14)', async () => {
    await svarskjemaet(kravEtter(paaVarselet(true)));
    expect(screen.queryByText(/^Du har gjort gjeldende i brev/)).toBeNull();
    expect(svaret(VARSELET, 'Ja')).not.toBeChecked();
    expect(svaret(VARSELET, 'Nei, kravet er tapt')).not.toBeChecked();
  });
});

describe('innsigelsen mot kravet om antall dager etter punkt 33.6.1 i et nytt svar på samme krav (VS-U96 punkt 9 og 12, #3222)', () => {
  const STAAR = /^Du har gjort gjeldende i brev.\d+ av .+ at kravet ble spesifisert for sent\./;
  const GJENTAR = new RegExp(`${STAAR.source} Svaret gjentar innsigelsen\\.$`);
  const knappen = () => screen.getByRole('button', { name: 'Gi opp innsigelsen' });
  const lagtTil = (journal: Journalrad[], valg = reaktiv(tomtFristsvar())) =>
    svarskjemaet(journal, valg, false, eposten);
  const svarene = () =>
    within(screen.getByRole('group', { name: SPESIFISERINGEN })).getAllByRole('radio');
  const leggTil = () =>
    fireEvent.click(screen.getAllByRole('button', { name: LEGG_TIL.leggTilSvaret })[0]!);
  const alleDagene = () =>
    fireEvent.click(screen.getByRole('button', { name: 'Godkjenn alle dagene' }));
  const medEnFrist = skrevet(medGrunnlag, 'TE', {
    type: 'krav',
    spor: 'frist',
    innhold: { frister: [{ navn: 'Sluttfristen', dager: 10 }] },
    utdypning: 'Pelingen tar to uker lenger.',
  });
  const lagtTilVurderingen = (k: Record<string, unknown>[]) =>
    (k[0] as { svar: { vurderinger: Record<string, unknown> }[] }).svar?.[0]?.vurderinger ??
    (k[0] as { svar: { vurderinger: Record<string, unknown> } }).svar.vurderinger;

  it('et svar fra løsningen har innsigelsen som utgangspunkt, og ber om dagene på nytt (punkt 9)', async () => {
    const valg = nyttSvar(medInnsigelsenMotDagene);
    const sendt = await svarskjemaet(medInnsigelsenMotDagene, valg);
    expect(screen.getByText(GJENTAR)).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: SPESIFISERINGEN })).toBeNull();
    expect(valg.spesifisertITide, 'utgangspunktet står ikke i valgene').toBeNull();
    expect(maatteForstaa()).toHaveValue('');
    await velg(VARSELET, 'Ja');
    await velg(HINDRINGEN, 'Ja');
    await alleDagene();
    await seBrevet();
    expect(sendt, 'dagene er påkrevd i et svar fra løsningen').toHaveLength(0);
  });

  it('kontrollsak: uten en innsigelse før er spørsmålet ubesvart (U-14)', async () => {
    await svarskjemaet(medFristkrav);
    expect(screen.queryByText(STAAR)).toBeNull();
    expect(svarene().some((r) => (r as HTMLInputElement).checked)).toBe(false);
  });

  it('«Gi opp innsigelsen» gir den opp, og panelet viser til brevet den sto i (punkt 10)', async () => {
    await svarskjemaet(medInnsigelsenMotDagene, nyttSvar(medInnsigelsenMotDagene));
    await fireEvent.click(knappen());
    const panelet = within(screen.getByRole('region', { name: 'Punktene i brevet' }));
    expect(
      panelet.getByText(/^Du gir opp innsigelsen i brev.3 om at kravet ble spesifisert for sent/)
    ).toBeInTheDocument();
  });

  it('et svar lagt til har ikke noe forhåndsvalg, og nei-svaret viser brevet innsigelsen sto i (VS-U119)', async () => {
    await lagtTil(medInnsigelsenMotDagene, nyttSvar(medInnsigelsenMotDagene));
    expect(screen.getByText(STAAR)).toBeInTheDocument();
    expect(svarene().map((r) => r.closest('label')!.textContent)).toEqual([
      expect.stringMatching(/^\s*Ja\s*$/),
      expect.stringMatching(/Nei, dagene begrenses\s*Som i brev.3/),
      expect.stringContaining(LEGG_TIL.ikkeOmtalt),
    ]);
    expect(svarene().some((r) => (r as HTMLInputElement).checked)).toBe(false);
  });

  it('«Ikke omtalt» sender svaret uten standpunkt til antall dager, og dagene står subsidiært i skjemaet', async () => {
    const { lagtTilSaken } = await lagtTil(
      medInnsigelsenMotDagene,
      nyttSvar(medInnsigelsenMotDagene)
    );
    await velg(VARSELET, 'Ja');
    await velg(HINDRINGEN, 'Ja');
    await velg(SPESIFISERINGEN, LEGG_TIL.ikkeOmtalt);
    expect(
      screen.getByText(/Svarene under er subsidiære/),
      'innsigelsen som står, gjør dagene subsidiære'
    ).toBeInTheDocument();
    await alleDagene();
    await leggTil();
    await vi.waitFor(() => expect(lagtTilSaken).toHaveLength(1));
    const vurderingene = lagtTilVurderingen(lagtTilSaken);
    expect(vurderingene).not.toHaveProperty('spesifisert_krav_ok');
    expect(JSON.stringify(vurderingene)).not.toContain('dager_maatte_forstaa');

    const etter = skrevet(
      medInnsigelsenMotDagene,
      'BH',
      lagtTilSaken[0],
      vedleggskart(eposten.vedlegg)
    );
    const { gjeldendeSvar, gjeldendeKrav, enighet } = utledJournal(etter, KJERNE).spor.frist;
    expect(enighet, 'partene er ikke enige').toBeNull();
    // Senkningen fra dagene i svaret før til ingen tall (HF-U29 punkt 8).
    const linjene = senkningslinjer(
      utledJournal(etter, KJERNE),
      'frist',
      visning(utledJournal(etter, KJERNE), KJERNE.regler).spor.frist.senkning,
      'Svaret'
    ).map((l) => l.replaceAll('\u00a0', ' '));
    expect(linjene[0]).toMatch(
      /^Svaret oppgir ikke antall dager prinsipalt for .+\. Brev 3 godkjente 3 dager\.$/
    );
    // Et nytt svar fra løsningen, fylt ut fra det tause svaret, har innsigelsen (VS-U96 punkt 9).
    cleanup();
    await svarskjemaet(
      etter,
      reaktiv(valgFraFristsvaret(gjeldendeSvar!, gjeldendeKrav!, new Set()))
    );
    expect(screen.getByText(GJENTAR)).toBeInTheDocument();
  });

  it('dagene byggherren måtte forstå kan stå tomme i et svar lagt til, men ikke være noe annet enn et tall (VS-U88 punkt 11)', async () => {
    const { lagtTilSaken } = await lagtTil(medEnFrist);
    await svarPaaHeleKravet('Nei, dagene begrenses');
    await fireEvent.input(screen.getByLabelText('Godkjente dager'), { target: { value: '10' } });
    await fireEvent.input(maatteForstaa(), { target: { value: 'tre' } });
    await leggTil();
    expect(lagtTilSaken, 'teksten «tre»').toHaveLength(0);
    expect(screen.queryByText('Vi kunne ikke beregne vilkårene for svaret.')).toBeNull();
    expect(maatteForstaa()).toHaveAccessibleDescription(/som et helt antall\./);
    await fireEvent.input(maatteForstaa(), { target: { value: '' } });
    expect(maatteForstaa()).toHaveAccessibleDescription(/La feltet stå tomt/);
    const panelet = within(screen.getByRole('region', { name: 'Punktene i brevet' }));
    expect(panelet.getByText(/spesifisert for sent\. Antall dager er ikke oppgitt/)).toBeTruthy();
    await leggTil();
    await vi.waitFor(() => expect(lagtTilSaken).toHaveLength(1));
    expect(lagtTilVurderingen(lagtTilSaken)).toMatchObject({ spesifisert_krav_ok: false });
    expect(JSON.stringify(lagtTilSaken)).not.toContain('dager_maatte_forstaa');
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
