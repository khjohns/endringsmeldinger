/**
 * Byggherrens svar på påberopelsen av forholdet i Varden (BF-08, #2009), med kjernen i minnet.
 * Forventningene har kilden i bestillingen BF-08 (U- og D-punktene) og vedtakene den viser til.
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { laast } from '#kjerne/tester/brevsak.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import type { Journalrad } from '#kjerne/typer.ts';
import {
  MERKING,
  SAK,
  linje,
  medGrunnlag,
  skrevet,
} from '#lib/kjernesak/__tests__/provejournal.ts';
import type { TilBrevkontrollen } from '#lib/components/varden/Brevkontroll.svelte';
import Forholdssvar from '#lib/components/varden/Forholdssvar.svelte';
import { valgFraForholdssvaret } from '../forholdssvar';
import { varsleneSomVelgesPaaNytt } from '../innsigelser';
import { reaktiv } from './reaktiv.svelte.ts';
import { historikklinjene } from './svarhistorikken';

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

const etterPunkt313 = skrevet(medGrunnlag.slice(0, 1), 'TE', {
  type: 'krav',
  spor: 'forhold',
  innhold: {
    hovedkategori: 'endring',
    underkategori: 'endringsordre',
    endringsordre: 'EO-7',
  },
  utdypning: 'Byggherren ga en endringsordre om ny peling.',
});

/** Påberopelsen med varsler i hvert sitt dokument, med datoene de ble sendt (VS-U146 punkt 10). */
function paaVarslene(...datoene: string[]): Journalrad[] {
  let journal = medGrunnlag.slice(0, 1);
  const varsler = datoene.map((sendt, i) => {
    const id = `v-${i}`;
    journal = skrevet(
      journal,
      'TE',
      {
        type: 'registrert_brev',
        korrespondansetype: 'e_post',
        beskrivelse: 'Varsel om endring',
        innhold: [{ avsender: 'TE', art: 'varsel', spor: 'forhold', hjemmel: '32.2' }],
        sendt,
        dokumentasjon: [id],
      },
      new Map([[id, { vedlegg_id: id, filnavn: `${id}.eml`, innhold_sha256: '0'.repeat(64) }]])
    );
    const rad = journal.at(-1)!;
    const [punktet] = (rad.data as { innhold: { varsel_id: string }[] }).innhold;
    return { dokument: rad.event_id, varsel: punktet!.varsel_id, dato: sendt };
  });
  return skrevet(journal, 'TE', {
    type: 'krav',
    spor: 'forhold',
    innhold: {
      hovedkategori: 'endring',
      underkategori: 'irregulaer_endring',
      paalegg_mottatt: '2026-10-01',
    },
    utdypning: 'BH påla ny peling.',
    varsler,
  });
}

/** Skjemaet for svaret, utfylt med det forrige når byggherren svarer på nytt. */
async function svarskjemaet(journal: Journalrad[]) {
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
  });
  await kjernesak.last();
  const sendt: TilBrevkontrollen[] = [];
  const u = kjernesak.utledning!;
  const forrige = u.spor.forhold.gjeldendeSvar;
  render(Forholdssvar, {
    kjernesak,
    u,
    ...(forrige
      ? {
          valg: reaktiv(
            valgFraForholdssvaret(forrige, varsleneSomVelgesPaaNytt(u, 'forhold', forrige.dokument))
          ),
        }
      : {}),
    onbrevkontroll: (k: TilBrevkontrollen) => sendt.push(k),
    onforkast: () => {},
  });
  return sendt;
}

const radio = (navn: string) => fireEvent.click(screen.getByRole('radio', { name: navn }));
const seBrevet = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
type Sendt = {
  svar: { vurderinger: Record<string, unknown>; utdypninger?: Record<string, string> }[];
};
const svaret = (sendt: TilBrevkontrollen[]) => (sendt[0]!.kommando as Sendt).svar[0]!;

const punktene = () => screen.getByRole('region', { name: 'Punktene i brevet' });
const VARSELET = 'Har du en innsigelse mot varselet?';
const varselgruppen = () =>
  screen.getByRole('group', { name: (navn) => navn.startsWith(VARSELET) });
const svarvalgene = () =>
  within(varselgruppen())
    .getAllByRole('radio')
    .map((r) => r.closest('label')!.textContent!.trim());
/** Begrunnelsen under punktet om forholdet, som innsigelsen og avslaget krever (D-7). */
const begrunn = () =>
  fireEvent.input(
    screen.getByLabelText(/(Byggherrens svar|Forholdet)(, Valgfri)?$/, { selector: 'textarea' }),
    {
      target: { value: 'Begrunnelsen.' },
    }
  );
/** Journalen med kommandoen fra skjemaet, og brevet kjernen lager av den. */
function brevetFra(journal: Journalrad[], sendt: TilBrevkontrollen[]) {
  const etter = skrevet(journal, 'BH', sendt[0]!.kommando);
  return { etter, tekst: laast(etter.at(-1)!).join(' ').replace(/\s+/g, ' ') };
}

afterEach(cleanup);

describe('byggherrens svar på påberopelsen av forholdet i Varden (BF-08)', () => {
  it('#2181: forutsetningene fra kjernen følger innsigelsen og beskriver spørsmålet om forholdet', async () => {
    await svarskjemaet(medGrunnlag);
    const gruppe = screen.getByRole('group', { name: 'Hva svarer du på påberopelsen?' });
    expect(document.querySelector('.subsidiaert .innhold')).toBeNull();
    await radio('Varselet kom for sent');
    const liste = document.querySelector('.subsidiaert .innhold')!;
    expect(liste.textContent).toContain('32.2');
    expect(gruppe).toHaveAttribute('aria-describedby', liste.id);
    expect(liste.querySelector('a')).toHaveAttribute('href', expect.stringMatching(/-varsel$/));
    await radio('Ingen innsigelse');
    expect(document.querySelector('.subsidiaert .innhold')).toBeNull();
    expect(gruppe).not.toHaveAttribute('aria-describedby');
  });

  it('#3024: innsigelsen etter punkt 32.2 får setningen om at svarene under er subsidiære, og spørsmålet om forholdet ordet «Subsidiært» med lista bak', async () => {
    await svarskjemaet(medGrunnlag);
    expect(screen.queryByText('Svarene under er subsidiære.')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Subsidiært' })).toBeNull();
    await radio('Varselet kom for sent');
    expect(screen.getByText('Svarene under er subsidiære.')).toBeInTheDocument();
    const ordet = screen.getByRole('button', { name: 'Subsidiært' });
    const liste = document.getElementById(ordet.getAttribute('aria-controls')!)!;
    expect(ordet).toHaveAttribute('aria-expanded', 'false');
    expect(liste).not.toBeVisible();
    // Skjermleseren får forutsetningene med spørsmålet også når lista er lukket.
    expect(
      screen.getByRole('group', { name: 'Hva svarer du på påberopelsen?' })
    ).toHaveAccessibleDescription(
      'Gjelder hvis innsigelsen om at varselet etter punkt\u00a032.2 kom for sent ikke fører frem'
    );
    await fireEvent.click(ordet);
    expect(ordet).toHaveAttribute('aria-expanded', 'true');
    expect(liste).toBeVisible();
    expect(
      within(liste).getByRole('link', {
        name: 'innsigelsen om at varselet etter punkt\u00a032.2 kom for sent',
      })
    ).toBeInTheDocument();
    await radio('Ingen innsigelse');
    expect(screen.queryByText('Svarene under er subsidiære.')).toBeNull();
  });

  it('#2181: et forhold uten varslingsplikt har ingen forutsetning etter 32.2', async () => {
    await svarskjemaet(vedGrunnen);
    expect(document.querySelector('.subsidiaert .innhold')).toBeNull();
  });

  it('irregulær endring har punktet om varselet med datoene, og ingenting er forhåndsvalgt (U-2, U-3)', async () => {
    await svarskjemaet(medGrunnlag);
    // Oppdragsgiver 17.12 i #3067: «Varselet om endring», med henvisningen dempet ved siden av.
    expect(screen.getByRole('heading', { name: 'Varselet om endring' })).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: /^Varselet om endring pkt\.\s32\.2$/ })
    ).toBeInTheDocument();
    // #3067: datoene står som rader med navn, dato og kilde, som i vederlagssvaret.
    const rad = document.querySelector('.datorader .rad')!;
    expect(rad).toHaveTextContent(/^Pålegget mottatt/);
    expect(rad).toHaveTextContent(/1\. oktober.*oppgitt av totalentreprenøren i brev/);
    expect(screen.getByText('Tid brukt')).toBeInTheDocument();
    expect(screen.getAllByRole('radio').filter((r) => (r as HTMLInputElement).checked)).toEqual([]);
  });

  it('viser datoen totalentreprenøren ble klar over forholdet når de ikke har mottatt et pålegg (VS-U146 punkt 17)', async () => {
    await svarskjemaet(
      skrevet(medGrunnlag.slice(0, 1), 'TE', {
        type: 'krav',
        spor: 'forhold',
        innhold: {
          hovedkategori: 'endring',
          underkategori: 'irregulaer_endring',
          klar_over_forholdet: '2026-10-01',
        },
        utdypning: 'Byggherren endret fremdriften.',
      })
    );
    expect(document.querySelector('.datorader .rad')).toHaveTextContent(/1\. oktober/);
    expect(screen.getByText('Tid brukt')).toBeInTheDocument();
  });

  it('datoen for et varsel i et dokument står som varslet, og påberopelsen har sin egen rad (VS-U86 punkt 6 og 10, LV-U62)', async () => {
    const medVarsel = paaVarslene('2026-10-05');
    const radene = () =>
      [...document.querySelectorAll('.datorader .rad')].map((r) =>
        r.textContent!.replace(/\s+/g, ' ').trim()
      );
    await svarskjemaet(medGrunnlag);
    expect(radene(), 'kontrollsak: påberopelsen er varselet').toEqual([
      expect.stringMatching(/^Pålegget mottatt/),
      expect.stringMatching(/^Varslet .*brev 1/),
      expect.stringMatching(/^Tid brukt/),
    ]);
    cleanup();
    await svarskjemaet(medVarsel);
    expect(radene()).toEqual([
      expect.stringMatching(/^Pålegget mottatt/),
      expect.stringMatching(/^Varslet .*5\. oktober 2026/),
      expect.stringMatching(/^Påberopelsen sendt .*brev 1/),
      expect.stringMatching(/^Tid til varselet 4 kalenderdager$/),
    ]);
  });

  it('begrunnelsen vises under hvert punkt når det er besvart (#2190)', async () => {
    await svarskjemaet(medGrunnlag);
    // #2178: tittelen og brevnummeret står fra start. På bred skjerm står stempelet i panelet,
    // ikke i hodet (system.md, `Panelramme`, #2945).
    const overskrift = screen.getByRole('heading', {
      level: 2,
      name: 'Svar på forholdet',
    });
    const hode = within(overskrift.closest('header')!);
    expect(hode.queryByText('Utkast · ikke sendt')).toBeNull();
    expect(screen.getAllByText('Utkast · ikke sendt')).toHaveLength(1);
    // #3020: nummeret over tittelen, mottakeren bare for skjermleseren, og referansen og datoen
    // står i brevkontrollen.
    expect(hode.getByText('Brev 2')).toBeInTheDocument();
    expect(overskrift.closest('header')).toHaveTextContent(/Brev 2 til totalentreprenøren/);
    expect(overskrift.closest('header')).not.toHaveTextContent(
      /Vår ref\.|Datoen settes ved sending/
    );
    const varselet = screen.getByRole('heading', { name: 'Varselet om endring' });
    const varselpunktet = within(varselet.closest('section')!);
    const forholdet = screen.getByRole('heading', { name: 'Forholdet' });
    const forholdspunktet = within(forholdet.closest('section')!);
    expect(varselpunktet.queryByRole('textbox')).toBeNull();
    expect(forholdspunktet.queryByRole('textbox')).toBeNull();
    // Forbeholdet står også før brevet kan lages, så teksten ikke blir borte, med ordet brevet
    // bruker (#2359). Tomt er det foldet sammen (#3142).
    expect(
      screen.getByRole('textbox', { name: 'Forbehold, Valgfri', hidden: true })
    ).toBeInTheDocument();
    // VS-U108: «i tide» uten påberopelse før står ikke i brevet, så punktet har ikke noe felt,
    // heller ikke før brevet kan lages (#2736).
    await radio('Ingen innsigelse');
    expect(varselpunktet.queryByRole('textbox')).toBeNull();
    expect(forholdspunktet.queryByRole('textbox')).toBeNull();
    await radio('Enig. Svaret er en endringsordre');
    expect(overskrift).toHaveTextContent(/^Svar på forholdet$/);
    expect(varselpunktet.queryByRole('textbox')).toBeNull();
    expect(forholdspunktet.getByRole('textbox', { name: /Forholdet/ })).toBeInTheDocument();
    expect(
      screen.getByRole('textbox', { name: 'Forbehold, Valgfri', hidden: true })
    ).toBeInTheDocument();
    // Hjemmelen står til høyre på linja med overskriften, som tekst og ikke som merke («Høyst tre
    // nivåer» i `system.md`, oppdragsgiver 16.11).
    expect(forholdet.parentElement).toHaveTextContent(/pkt\. 32\.3$/);
  });

  it('kontrollsak: «Varselet kom for sent» står i brevet, og punktet får begrunnelse før forholdet er besvart (VS-U108, #2190, #2736)', async () => {
    await svarskjemaet(medGrunnlag);
    const varselet = screen.getByRole('heading', { name: 'Varselet om endring' });
    const varselpunktet = within(varselet.closest('section')!);
    await radio('Varselet kom for sent');
    const grunn = varselpunktet.getByRole('textbox', { name: /Varselet punkt\s32\.2/ });
    await fireEvent.input(grunn, { target: { value: 'Varselet kom tre uker etter pålegget.' } });
    await radio('Enig');
    expect(screen.getByRole('textbox', { name: /Varselet punkt\s32\.2/ })).toHaveValue(
      'Varselet kom tre uker etter pålegget.'
    );
  });

  it('brevet vises ikke før varselet og forholdet er besvart, og oppsummeringen sier hva som mangler (MM-U32)', async () => {
    const sendt = await svarskjemaet(medGrunnlag);
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(
      screen.getByRole('link', { name: 'Svar på om du har en innsigelse mot varselet.' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Velg hva du svarer på påberopelsen.' })
    ).toBeInTheDocument();
  });

  it('lenken i «Dette mangler» flytter fokus til valggruppen for varselet (#2183)', async () => {
    await svarskjemaet(medGrunnlag);
    await seBrevet();
    const lenke = screen.getByRole('link', {
      name: 'Svar på om du har en innsigelse mot varselet.',
    });
    await fireEvent.click(lenke);
    expect(
      screen.getByRole('radio', { name: 'Varselet kom for sent' }).closest('fieldset')
    ).toHaveFocus();
  });

  it('godkjenning uten påberopt preklusjon er en endringsordre, og skjemaet viser setningen med sitatet før sending (D-3, U-5)', async () => {
    const sendt = await svarskjemaet(medGrunnlag);
    await radio('Ingen innsigelse');
    await radio('Enig. Svaret er en endringsordre');
    expect(
      screen.getByText('Svaret er en endringsordre', { ignore: 'script, style, small' })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/punkt 32\.3 første ledd a.*«BH påla ny peling\.»/s)
    ).toBeInTheDocument();
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(svaret(sendt).vurderinger).toEqual({
      grunnlag_varslet_i_tide: true,
      resultat: 'godkjent',
    });
  });

  it('endres svaret om varselet etter «Enig», tas valget bort, så svaret ikke blir en endringsordre byggherren ikke har valgt (U-4, D-3, D-4)', async () => {
    const sendt = await svarskjemaet(medGrunnlag);
    await radio('Varselet kom for sent');
    await radio('Enig');
    await radio('Ingen innsigelse');
    expect(
      screen.getByRole('radio', { name: 'Enig. Svaret er en endringsordre' })
    ).not.toBeChecked();
    expect(
      screen.queryByText('Svaret er en endringsordre', { ignore: 'script, style, small' })
    ).not.toBeInTheDocument();
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(
      screen.getByRole('link', { name: 'Velg hva du svarer på påberopelsen.' })
    ).toBeInTheDocument();
  });

  it('svarer byggherren på forholdet før varselet, står «Enig. Svaret er en endringsordre» når svaret om varselet er «Ingen innsigelse» (U-4)', async () => {
    await svarskjemaet(medGrunnlag);
    await radio('Enig. Svaret er en endringsordre');
    await radio('Ingen innsigelse');
    expect(screen.getByRole('radio', { name: 'Enig. Svaret er en endringsordre' })).toBeChecked();
  });

  it('påberopes varselet for sent, kreves en begrunnelse under punktet om varselet eller forholdet (D-7)', async () => {
    const sendt = await svarskjemaet(medGrunnlag);
    await radio('Varselet kom for sent');
    await radio('Enig');
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(
      screen.getByRole('link', { name: 'Skriv en begrunnelse for svaret på forholdet.' })
    ).toBeInTheDocument();
    // Ett av de to feltene holder, så ingen av dem er påkrevd alene, og begge viser til samme
    // forklaring (design-review i #2031).
    const felt = screen.getByLabelText(/Varselet punkt 32\.2$/, { selector: 'textarea' });
    const forholdet = screen.getByLabelText(/Byggherrens svar$/, { selector: 'textarea' });
    for (const f of [felt, forholdet]) {
      expect(f).not.toHaveAttribute('aria-required');
      const beskrevet = f.getAttribute('aria-describedby')!.split(' ');
      expect(beskrevet.map((id) => document.getElementById(id)?.textContent)).toContain(
        'Kreves fordi du har en innsigelse mot varselet. Skriv begrunnelsen under punktet om varselet eller forholdet.'
      );
    }
    // Feilen står ved punktet om forholdet, det første i kravet (D-7).
    expect(forholdet).toHaveAttribute('aria-invalid', 'true');
    await fireEvent.input(felt, { target: { value: 'Pålegget kom 1. oktober.' } });
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(svaret(sendt).vurderinger).toEqual({
      grunnlag_varslet_i_tide: false,
      mener_om_varselet: 'for_sent',
      resultat: 'godkjent',
    });
    expect(svaret(sendt).utdypninger).toEqual({ '32.2': 'Pålegget kom 1. oktober.' });
  });

  it('#2445: «Varselet kom for sent» med «Enig i at pålegget innebærer en endring» sier at kravene faller bort ved aksept, og at saken er åpen (VS-U146 punkt 12)', async () => {
    await svarskjemaet(medGrunnlag);
    await radio('Varselet kom for sent');
    await radio('Enig');
    const virkning = document.querySelector('.virkning')!.textContent!;
    expect(virkning).toMatch(
      /Totalentreprenøren kan godta at varselet etter punkt\s32\.2 kom for sent\./
    );
    expect(virkning).toContain('Kravene i saken faller da bort, men saken er fortsatt åpen.');
    // KA-U87, designdelen, og U-7 i BF-08.
    expect(virkning).toContain('Valgene i svaret avgjør om det stemmer med påberopelsen');
    expect(virkning).not.toContain('står for seg');
    expect(virkning).not.toContain('da avsluttes saken');
  });

  it('#2445: subsidiært avslag av forholdet sier at saken avsluttes ved aksept (HF-U35 punkt 9, HF-U37)', async () => {
    await svarskjemaet(medGrunnlag);
    await radio('Varselet kom for sent');
    await radio('Avslår');
    const virkning = document.querySelector('.virkning')!.textContent!;
    expect(virkning).toContain('og da avsluttes saken');
    expect(virkning).not.toContain('fortsatt åpen');
  });

  it('avslaget på kravet om endringsordre krever en begrunnelse under punktet om forholdet (D-7)', async () => {
    const sendt = await svarskjemaet(medGrunnlag);
    await radio('Ingen innsigelse');
    await radio('Avslår');
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(screen.getByLabelText(/Forholdet$/, { selector: 'textarea' })).toHaveAttribute(
      'aria-required',
      'true'
    );
    // Feltet som ikke kreves, har «Valgfri» til høyre (system.md, «Et valgfritt felt har
    // «Valgfri» til høyre på linja med labelen», oppdragsgiver 16.11). Punktet om varselet i tide
    // står ikke i brevet og har ikke noe felt (VS-U108).
    expect(
      screen.getByLabelText(/Forbehold, Valgfri$/, { selector: 'textarea' })
    ).not.toHaveAttribute('aria-required');
    expect(
      screen.queryByLabelText(/Varselet etter punkt 32\.2/, { selector: 'textarea' })
    ).toBeNull();
  });

  it('frafallet sendes med standpunktet paalegg_frafalt der pålegget er byggherrens eget (GR-U18)', async () => {
    const sendt = await svarskjemaet(medGrunnlag);
    await radio('Ingen innsigelse');
    await radio('Frafaller pålegget');
    await seBrevet();
    expect(svaret(sendt).vurderinger).toEqual({
      grunnlag_varslet_i_tide: true,
      resultat: 'paalegg_frafalt',
    });
  });

  it('forholdet ved grunnen kan besvares uten svar om varselet, og frafall er ikke et valg (VS-U146 punkt 12, GR-U18)', async () => {
    const sendt = await svarskjemaet(vedGrunnen);
    expect(punktene()).not.toHaveTextContent('Varselet om endring');
    expect(screen.queryByRole('radio', { name: 'Frafaller pålegget' })).not.toBeInTheDocument();
    await radio('Avslår');
    await seBrevet();
    expect(svaret(sendt).vurderinger).toEqual({ resultat: 'avslaatt' });
  });
  it('et tomt forbehold er foldet sammen, åpnes fra panelet og beholder teksten når det lukkes (#3142)', async () => {
    await svarskjemaet(medGrunnlag);
    const hodet = screen.getByRole('button', { name: /^Forbehold/ });
    expect(hodet).toHaveAttribute('aria-expanded', 'false');
    expect(hodet).toHaveAccessibleDescription('Ikke skrevet');
    expect(screen.queryByRole('textbox', { name: 'Forbehold, Valgfri' })).toBeNull();

    const panelet = within(
      screen.getByRole('heading', { name: 'Punktene i brevet' }).closest('section')!
    );
    await fireEvent.click(panelet.getByRole('link', { name: 'Forbehold' }));
    const feltet = screen.getByRole('textbox', { name: 'Forbehold, Valgfri' });
    await fireEvent.input(feltet, { target: { value: 'Med forbehold om grunnforholdene.' } });

    await fireEvent.click(hodet);
    expect(hodet).toHaveAttribute('aria-expanded', 'false');
    expect(hodet).toHaveAccessibleDescription('Skrevet');
    await fireEvent.click(hodet);
    expect(screen.getByRole('textbox', { name: 'Forbehold, Valgfri' })).toHaveValue(
      'Med forbehold om grunnforholdene.'
    );
  });
});

describe('ordlyden i forutsetningene (#2183 G-2)', () => {
  it('forutsetningen etter punkt 32.2 har felles ordlyd med liten forbokstav (#2183 G-2)', async () => {
    await svarskjemaet(medGrunnlag);
    await radio('Varselet kom for sent');
    await fireEvent.click(screen.getByRole('button', { name: 'Subsidiært' }));
    expect(
      screen.getByRole('link', {
        name: 'innsigelsen om at varselet etter punkt\u00a032.2 kom for sent',
      })
    ).toBeInTheDocument();
  });
});

describe('vilkåret i punktene ved skjemaet (#2182, svar B 19.11)', () => {
  it('standpunktet om forholdet etter innsigelsen om varselet begynner med vilkåret i klarspråk, uten lagnavnet fra brevet', async () => {
    await svarskjemaet(medGrunnlag);
    await radio('Varselet kom for sent');
    await radio('Enig');
    const punktene = screen.getByRole('region', { name: 'Punktene i brevet' });
    const linjer = [...punktene.querySelectorAll('.status')].map((p) =>
      [...p.children].map((c) => c.textContent!.replaceAll('\u00a0', ' '))
    );
    expect(linjer.slice(0, 2)).toEqual([
      ['Du gjør gjeldende at varselet etter punkt 32.2 kom for sent'],
      [
        'Hvis innsigelsen om at varselet etter punkt 32.2 kom for sent ikke fører frem',
        'Du er enig i at pålegget innebærer en endring',
      ],
    ]);
    expect(punktene.textContent).not.toMatch(/Prinsipalt|Subsidiært/);
  });

  it('standpunktet om forholdet i panelet har ikke henvisningen i parentes, som vederlag og frist (#3061)', async () => {
    await svarskjemaet(medGrunnlag);
    await radio('Ingen innsigelse');
    await radio('Frafaller pålegget');
    const punktene = screen.getByRole('region', { name: 'Punktene i brevet' });
    expect(within(punktene).getByText('Du frafaller pålegget')).toBeInTheDocument();
    expect(punktene.textContent).not.toMatch(/\(punkt/);
    // Punktet om varselet heter «Varselet om endring» også i panelet (oppdragsgiver 17.12 i #3067).
    expect(within(punktene).getByText('Varselet om endring')).toBeInTheDocument();
    expect(punktene.textContent).not.toMatch(/Varselet etter punkt/);
  });
});

describe('svarene på påberopelsen står i knapperaden (#3082 punkt 1, U-4)', () => {
  const svarene = () =>
    within(screen.getByRole('group', { name: 'Hva svarer du på påberopelsen?' }))
      .getAllByRole('radio')
      .map((r) => [
        r.closest('label')!.textContent!.replace(/\s+/g, ' ').trim(),
        r.getAttribute('aria-label'),
      ]);

  it('ved varslingsplikten står «Enig», «Avslår» og «Frafaller pålegget», og «Svaret er en endringsordre» under «Enig» så lenge godkjenningen blir en endringsordre (D-3)', async () => {
    await svarskjemaet(medGrunnlag);
    expect(svarene()).toEqual([
      ['Enig Svaret er en endringsordre', 'Enig. Svaret er en endringsordre'],
      ['Avslår', null],
      ['Frafaller pålegget', null],
    ]);
    // VS-U167: byggherren kan frafalle pålegget også med en innsigelse.
    await radio('Varselet kom for sent');
    expect(svarene()).toEqual([
      ['Enig', null],
      ['Avslår', null],
      ['Frafaller pålegget', null],
    ]);
  });

  it.each([
    ['forholdet ved grunnen (LV-U41)', vedGrunnen],
    ['endringsordren etter punkt 31.3', etterPunkt313],
  ])('%s har «Enig» og «Avslår»', async (_navn, journal) => {
    await svarskjemaet(journal);
    expect(svarene()).toEqual([
      ['Enig', null],
      ['Avslår', null],
    ]);
  });

  it('ved varslingsplikten nullstilles «Enig» når svaret om varselet endrer om godkjenningen blir en endringsordre, og «Avslår» står (forventet resultat 2)', async () => {
    await svarskjemaet(medGrunnlag);
    await radio('Ingen innsigelse');
    await radio('Enig. Svaret er en endringsordre');
    await radio('Varselet kom for sent');
    expect(screen.getByRole('radio', { name: 'Enig' })).not.toBeChecked();
    await radio('Enig');
    await radio('Ingen innsigelse');
    expect(
      screen.getByRole('radio', { name: 'Enig. Svaret er en endringsordre' })
    ).not.toBeChecked();
    await radio('Avslår');
    await radio('Varselet kom for sent');
    expect(screen.getByRole('radio', { name: 'Avslår' })).toBeChecked();
    await radio('Ingen innsigelse');
    expect(screen.getByRole('radio', { name: 'Avslår' })).toBeChecked();
  });
});

/** De fire svarene, med det kommandoen og brevet sier (VS-U146 punkt 12 og 14). */
const SVARENE = [
  ['Ingen innsigelse', { grunnlag_varslet_i_tide: true }, null],
  [
    'Varselet kom for sent',
    { grunnlag_varslet_i_tide: false, mener_om_varselet: 'for_sent' },
    /Byggherren gjør gjeldende at varselet (i brev 1 av 16\. oktober 2026|etter punkt 32\.2) kom for sent\./,
  ],
  [
    'Varselet mangler',
    { grunnlag_varslet_i_tide: false, mener_om_varselet: 'mangler' },
    /Byggherren gjør gjeldende at varselet etter punkt 32\.2 mangler\./,
  ],
  [
    'Varselet mangler, og kom uansett for sent',
    { grunnlag_varslet_i_tide: false, mener_om_varselet: 'for_sent_og_mangler' },
    /Byggherren gjør gjeldende at varselet etter punkt 32\.2 mangler(, og at varselet i brev 1 av 16\. oktober 2026| og) uansett kom for sent\./,
  ],
] as const;

describe('innsigelsen mot varselet (VS-U146 punkt 12 og 14)', () => {
  describe.each([
    ['et pålegg', medGrunnlag],
    ['svikt', vedGrunnen],
    ['endringsordren etter punkt 31.3', etterPunkt313],
  ])('ved %s', (_, journal) => {
    it.each(SVARENE)('«%s» gir kommandoen og brevet', async (svar, vurderinger, setningen) => {
      const sendt = await svarskjemaet(journal);
      expect(svarvalgene()).toEqual(SVARENE.map(([navn]) => navn));
      await radio(svar);
      await radio('Avslår');
      await begrunn();
      await seBrevet();
      expect(svaret(sendt).vurderinger).toEqual({ ...vurderinger, resultat: 'avslaatt' });
      const { tekst } = brevetFra(journal, sendt);
      if (setningen) expect(tekst).toMatch(setningen);
      else expect(tekst).not.toMatch(/gjør gjeldende|innsigelse/);
    });
  });

  it('svaret er valgfritt der punkt 32.2 ikke krever varsel, og kan fjernes igjen (VS-U167)', async () => {
    const sendt = await svarskjemaet(vedGrunnen);
    expect(varselgruppen()).toHaveAccessibleDescription(
      'Svar bare hvis du mener at totalentreprenøren skulle ha varslet etter punkt\u00a032.2.'
    );
    await radio('Varselet mangler');
    expect(punktene()).toHaveTextContent('Varselet om endring');
    await fireEvent.click(screen.getByRole('button', { name: /^Fjern svaret/ }));
    await radio('Enig');
    await seBrevet();
    expect(svaret(sendt).vurderinger).toEqual({ resultat: 'godkjent' });
  });

  it.each(SVARENE.slice(1))(
    'med «%s» gjelder frafallet av pålegget bare hvis innsigelsen ikke fører frem (VS-U167)',
    async (svar, vurderinger, setningen) => {
      const sendt = await svarskjemaet(medGrunnlag);
      await radio('Frafaller pålegget');
      await radio(svar);
      expect(screen.getByRole('radio', { name: 'Frafaller pålegget' })).toBeChecked();
      expect(document.querySelector('.virkning')).toHaveTextContent(
        /^Frafallet av pålegget gjelder bare hvis innsigelsen mot varselet ikke fører frem\./
      );
      await begrunn();
      await seBrevet();
      expect(svaret(sendt).vurderinger).toEqual({ ...vurderinger, resultat: 'paalegg_frafalt' });
      const { etter, tekst } = brevetFra(medGrunnlag, sendt);
      expect(tekst).toMatch(setningen!);
      expect(tekst).toMatch(
        /Svaret på forholdet gjelder bare dersom innsigelsen .* ikke fører frem/
      );
      expect(tekst).toContain('frafaller pålegget');
      expect(utledJournal(etter, KJERNE).frafalt).toBe(false);
    }
  );

  it('skjemaet og panelet bruker ordene for det byggherren mener', async () => {
    await svarskjemaet(medGrunnlag);
    await radio('Varselet mangler');
    await radio('Enig');
    expect(punktene()).toHaveTextContent('Du gjør gjeldende at varselet etter punkt 32.2 mangler');
    expect(punktene()).toHaveTextContent(
      'Hvis innsigelsen om at varselet etter punkt 32.2 mangler ikke fører frem'
    );
    expect(document.querySelector('.virkning')).toHaveTextContent(
      'Totalentreprenøren kan godta at varselet etter punkt 32.2 mangler.'
    );
    expect(document.body.textContent).not.toMatch(/punkt.32\.2 kom for sent/);
  });
});

describe('flere varsler (VS-U166)', () => {
  it('står med hver sin dato, og byggherren svarer samlet', async () => {
    const journal = paaVarslene('2026-10-02', '2026-10-14');
    const sendt = await svarskjemaet(journal);
    expect(
      [...document.querySelectorAll('.datorader .rad')].map((r) =>
        r.textContent!.replace(/\s+/g, ' ').trim()
      )
    ).toEqual([
      expect.stringMatching(/^Pålegget mottatt/),
      expect.stringMatching(/^Varslet .*2\. oktober 2026/),
      expect.stringMatching(/^Varslet .*14\. oktober 2026/),
      expect.stringMatching(/^Påberopelsen sendt/),
      expect.stringMatching(/^Tid til varselet 1 kalenderdag/),
    ]);
    const gruppe = screen.getByRole('group', { name: 'Har du en innsigelse mot varslene?' });
    expect(gruppe).toHaveAccessibleDescription(
      'Du svarer samlet. Mener du at ett av varslene kom i tide, har du ingen innsigelse.'
    );
    await radio('Varslene kom for sent');
    await radio('Avslår');
    await begrunn();
    await seBrevet();
    expect(brevetFra(journal, sendt).tekst).toMatch(
      /gjør gjeldende at varslene i .*2\. oktober 2026.* og .*14\. oktober 2026 kom for sent/
    );
  });
});

describe('et nytt svar etter en innsigelse (VS-U146 punkt 12)', () => {
  /** Journalen etter et svar fra skjemaet. */
  async function besvart(journal: Journalrad[], omVarselet: string) {
    const sendt = await svarskjemaet(journal);
    await radio(omVarselet);
    await radio('Avslår');
    await begrunn();
    await seBrevet();
    cleanup();
    return brevetFra(journal, sendt).etter;
  }
  const FRAFALT = 'Du gir opp innsigelsen. Den er frafalt når svaret er sendt.';

  it('viser begge tidligere svar og fyller ikke ut innsigelsen', async () => {
    const journal = await besvart(
      await besvart(medGrunnlag, 'Varselet kom for sent'),
      'Varselet mangler'
    );
    const sendt = await svarskjemaet(journal);
    expect(historikklinjene()).toEqual([
      expect.stringMatching(/^Brev 2 av \d+\. oktober 2026: For sent\. Påberopelsen i brev 1\.$/),
      expect.stringMatching(/^Brev 3 av \d+\. oktober 2026: Mangler\. Påberopelsen i brev 1\.$/),
    ]);
    expect(screen.queryByText(FRAFALT)).toBeNull();
    for (const [navn] of SVARENE)
      expect(screen.getByRole('radio', { name: navn })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Avslår' })).toBeChecked();
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(
      screen.getByRole('link', { name: 'Svar på om du har en innsigelse mot varselet.' })
    ).toBeInTheDocument();
  });

  it.each([
    ['et pålegg, med «Ingen innsigelse»', medGrunnlag, 'Ingen innsigelse'],
    ['svikt, med «Ingen innsigelse»', vedGrunnen, 'Ingen innsigelse'],
    ['svikt, uten svar om varselet', vedGrunnen, null],
  ])(
    'tidligere innsigelse krever et nytt standpunkt i skjemaet og brevet (VS-U178): %s',
    async (_, foer, svar) => {
      const journal = await besvart(foer, 'Varselet mangler');
      const sendt = await svarskjemaet(journal);
      if (!svar) {
        await radio('Avslår');
        await begrunn();
        await seBrevet();
        expect(sendt).toHaveLength(0);
        expect(
          screen.getByRole('link', { name: 'Svar på om du har en innsigelse mot varselet.' })
        ).toBeInTheDocument();
        return;
      }
      await radio(svar);
      expect(screen.queryByText(FRAFALT)).toBeNull();
      expect(punktene()).toHaveTextContent('Du har ingen innsigelse mot varselet etter punkt 32.2');
      await radio('Varselet kom for sent');
      expect(punktene()).not.toHaveTextContent('Du har ingen innsigelse mot varselet');
      await radio(svar);
      await radio('Avslår');
      await begrunn();
      await seBrevet();
      const { tekst } = brevetFra(journal, sendt);
      expect(tekst).toContain('Byggherren har ingen innsigelse mot varselet.');
      expect(tekst).not.toMatch(/gir opp|frafalt|kom i tide/);
    }
  );
});

it('er endringsordren gitt og beskrivelsen utvidet, sier skjemaet at det nye sendes i en egen sak (GR-U46)', async () => {
  const sendt = await svarskjemaet(medGrunnlag);
  await radio('Ingen innsigelse');
  await radio('Enig. Svaret er en endringsordre');
  await seBrevet();
  cleanup();
  const { etter } = brevetFra(medGrunnlag, sendt);
  const { gjeldendeKrav } = utledJournal(etter, KJERNE).spor.forhold;
  const utvidet = skrevet(etter, 'TE', {
    type: 'krav',
    spor: 'forhold',
    innhold: gjeldendeKrav!.innhold,
    utdypning: 'BH påla ny peling og ny spunt.',
    varsler: [{ varsel: gjeldendeKrav!.id }],
  });
  await svarskjemaet(utvidet);
  await radio('Ingen innsigelse');
  await radio('Enig. Endringsordren i saken står');
  expect(document.querySelector('.virkning')).toHaveTextContent(
    'Endringsordren i saken står. En endringsordre for noe nytt i beskrivelsen av pålegget sendes i en egen sak. Valgene i svaret avgjør om det stemmer med påberopelsen, også når svaret har et forbehold.'
  );
});
