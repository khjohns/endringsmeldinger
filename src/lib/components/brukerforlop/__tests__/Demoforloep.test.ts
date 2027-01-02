/**
 * Demoruta for brukerforløpet BF-01 (#1330), med den ekte saksvisningen og kjernen i
 * minnet. Forløpet starter fra et kontrollpunkt i startjournalen, BH sender svaret
 * gjennom brevkontrollen, og TE godtar det i visningen. Etter hvert steg kontrolleres
 * forløpets kontroller med kilde mot journalen demoruta skrev (`kontrollerEtter`).
 *
 * BHs skjema for vederlagssvaret i Varden prøves i Varden-testen; her lages svaret med
 * `vederlagssvaret`, som skjemaet bruker, av valgene skjemaet gir, og kjernesaken sender det
 * med den låste teksten BH ser.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { finnForloep, lagDemosak, type Demosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { brevfeltene } from '#lib/kjernesak/brevtekst.ts';
import { tomPost, vederlagssvaret, type Svarvalg } from '#lib/components/varden/kommandoer.ts';
import type { Journalrad } from '#kjerne/typer.ts';
import {
  finn,
  kjoerBrukerforloep,
  kontrollpunkt,
  somForloep,
} from '#kjerne/tester/brukerforloep.ts';
import { kontrollerEtter } from '#kjerne/tester/kjoerer.ts';
import { SAKEN } from '#lib/components/varden/tekster/saken.ts';
import { STILLING } from '#lib/components/varden/tekster/handlingene.ts';
import { dagensDato, dato } from '#lib/components/varden/tekster/format.ts';
import Demoforloep from '../Demoforloep.svelte';

const BF = finn('BF-01');
const START = finnForloep('BF-01')!;
const paastand = (holder: boolean, melding: string) => expect(holder, melding).toBe(true);

/** Svaret i forløpets steg 4, med valgene BHs skjema i Varden gir (`Vederlagssvar.svelte`). */
const BH_SVARER: Svarvalg = {
  omVarselet: 'for_sent',
  poster: { P1: { ...tomPost(), form: 'godtar', beloep: 'deler', delbeloep: '60 000' } },
  begrunnelser: { '34.1.2': 'Varselet kom for sent. Subsidiært godtas 60 000 kr.' },
  forbehold: '',
};

/** Kjøreren til kontrollpunktet, med journalen den skrev, og banen som leser demosaken. */
async function kjoeringTil(punkt: string) {
  const { k, bane } = await kjoerBrukerforloep(BF, { til: punkt, paastand });
  const skrevet = await bane.journal();
  const lesFra = (demosak: Demosak) => (bane.journal = async () => demosak.journal());
  return { k, skrevet, lesFra };
}

const nyeRader = (demosak: Demosak, etter: number): Journalrad[] =>
  demosak.journal().filter((r) => r.versjon > etter);

async function bhSenderSvaret(demosak: Demosak) {
  demosak.part = 'BH';
  const kjernesak = lagKjernesak({
    sakId: demosak.sakId,
    prosjektId: 'demo',
    part: 'BH',
    hent: demosak.hent,
    send: demosak.send,
  });
  await kjernesak.last();
  const kommando = vederlagssvaret(BH_SVARER, kjernesak.utledning!, kjernesak.regler)!;
  const brevet = kjernesak.brev(kommando, undefined, true);
  if (!brevet || !('avsnitt' in brevet) || !brevet.avsnitt)
    throw new Error('Kjernen ga ikke noe brev for svaret.');
  const vist = brevfeltene({ ...brevet, avsnitt: brevet.avsnitt });
  expect(await kjernesak.send(kommando, vist)).toBe(true);
  return vist.brevtekst;
}

beforeEach(() => vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Ingen nettverk.'))));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('demoruta for brukerforløpet BF-01', () => {
  it('startjournalen ved hvert kontrollpunkt er journalen kjøreren skriver dit', async () => {
    for (const p of BF.kontrollpunkter!) {
      const { skrevet } = await kjoeringTil(p.id);
      const demosak = lagDemosak(START, p.id, 'TE');
      expect(demosak.journal(), p.id).toEqual(skrevet);
    }
  });

  it('forløpet starter i visningen fra et navngitt kontrollpunkt, med siden som handler i neste steg', async () => {
    let demosak: Demosak | null = null;
    render(Demoforloep, {
      forloep: START,
      punkt: 'bh-har-mottatt-vederlagskravet',
      onpunkt: () => {},
      onstart: (d: Demosak) => (demosak = d),
    });
    expect(await screen.findByRole('heading', { name: BF.tittel })).toBeInTheDocument();
    const panel = within(screen.getByRole('complementary', { name: 'Demo av brukerforløpet' }));
    expect(panel.getByRole('combobox', { name: 'Start fra kontrollpunktet' })).toHaveValue(
      'bh-har-mottatt-vederlagskravet'
    );
    expect(panel.getByRole('radio', { name: 'BH' })).toHaveAttribute('aria-checked', 'true');
    expect(panel.getByText('Neste steg i forløpet: BH svarer på kravet.')).toBeInTheDocument();
    expect(demosak!.journal().at(-1)!.versjon).toBe(
      START.kontrollpunkter.find((p) => p.id === 'bh-har-mottatt-vederlagskravet')!.versjon
    );
  });

  // Oppdragsgiver 30.10 (#1391): panelet starter lukket, og en brukertest viser saken uten det.
  it('demopanelet starter lukket, og uten panelet vises saken alene', async () => {
    render(Demoforloep, { forloep: START, punkt: 'start', onpunkt: () => {} });
    const panel = screen.getByRole('complementary', { name: 'Demo av brukerforløpet' });
    expect(panel.querySelector('details')).not.toHaveAttribute('open');
    cleanup();

    render(Demoforloep, { forloep: START, punkt: 'start', panel: false, onpunkt: () => {} });
    expect(await screen.findByRole('heading', { name: BF.tittel })).toBeInTheDocument();
    expect(screen.queryByRole('complementary', { name: 'Demo av brukerforløpet' })).toBeNull();
  });

  // Oppdragsgiver 02.11 i PR #1492: skjemaet for ny sak står i skallet i Varden, med panelet
  // og topplinja, og bare TE kan sende det (BF-05). Overskriften og stempelet står i brevhodet (#2178).
  it('BF-05: skjemaet for ny sak står i skallet i Varden, og siden kan ikke byttes før saken finnes', async () => {
    const bf05 = finnForloep('BF-05')!;
    render(Demoforloep, {
      forloep: bf05,
      punkt: bf05.kontrollpunkter[0].id,
      onpunkt: () => {},
    });
    const overskrift = await screen.findByRole('heading', {
      level: 1,
      name: 'Nytt krav om endringsordre',
    });
    // På bred skjerm står stempelet i panelet, ikke ved tittelen (system.md, `Panelramme`, #2946).
    expect(within(overskrift.closest('header')!).queryByText('Utkast · ikke sendt')).toBeNull();
    expect(screen.getAllByText('Utkast · ikke sendt')).toHaveLength(1);
    // «Ny sak» har topplinja fra sakslisten, uten stien (#2987, resultat 1).
    expect(screen.getByRole('navigation', { name: 'Termino' })).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Du er her' })).toBeNull();
    expect(screen.queryByRole('radiogroup', { name: 'Du handler som' })).toBeNull();
    expect(screen.queryByText('Du handler som')).toBeNull();
  });

  it('BF-05 U-13: panelet viser saken som blir til, med tittelen og forholdet fra skjemaet, kravene uten handling og uten saksnummer og «Kontrakten»', async () => {
    const bf05 = finnForloep('BF-05')!;
    render(Demoforloep, { forloep: bf05, punkt: bf05.kontrollpunkter[0].id, onpunkt: () => {} });
    await screen.findByRole('heading', { level: 1, name: 'Nytt krav om endringsordre' });
    const panelet = within(screen.getByRole('group', { name: 'Forholdet og kravene i saken' }));
    const omslag = screen.getByText('Uten tittel');
    const forholdet = within(panelet.getByRole('list', { name: 'Kontraktsforhold' }));
    const navn = (l: HTMLElement) => l.querySelector('.navn')?.textContent?.trim();
    expect(forholdet.getAllByRole('listitem').map(navn)).toEqual(['Forholdet']);
    expect(forholdet.getByText('Utkast', { selector: '.merke-utkast' })).toBeTruthy();
    const kravene = within(panelet.getByRole('list', { name: 'Krav' }));
    expect(kravene.getAllByRole('listitem').map(navn)).toEqual([
      'Vederlagsjustering',
      'Fristforlengelse',
    ]);
    expect(panelet.queryAllByRole('button')).toEqual([]);
    expect(screen.queryByRole('heading', { name: 'Kontrakten' })).toBeNull();
    expect(screen.queryByText(/^KOE-\d+$/)).toBeNull();

    // Tittelen speiles før forholdet er valgt (U-13, U-8).
    await fireEvent.input(screen.getByRole('textbox', { name: /^Tittel på saken/ }), {
      target: { value: 'Teglforblending på fasaden' },
    });
    expect(omslag.textContent).toBe('Teglforblending på fasaden');
    await fireEvent.click(
      screen.getByRole('button', { name: 'Endringer, jf. punkt\u00a031 og 32' })
    );
    await fireEvent.click(screen.getByRole('radio', { name: /^Irregulær endring/ }));
    expect(forholdet.getAllByRole('listitem').map(navn)).toEqual(['Irregulær endring']);
    expect(screen.queryByText(/^KOE-\d+$/)).toBeNull();
  });

  it('BH sender svaret i demoruta, kontrollene ved kontrollpunktet holder, og når TE åpner saken, sier panelet at den er endret', async () => {
    const forloep = somForloep(BF);
    const punkt = kontrollpunkt(BF, 'bh-har-mottatt-vederlagskravet');
    const { k, lesFra } = await kjoeringTil(punkt.id);
    const versjon = START.kontrollpunkter.find((p) => p.id === punkt.id)!.versjon;

    let demosak: Demosak | null = null;
    render(Demoforloep, {
      forloep: START,
      punkt: punkt.id,
      onpunkt: () => {},
      onstart: (d: Demosak) => (demosak = d),
    });
    await screen.findByRole('heading', { name: BF.tittel });
    lesFra(demosak!);

    // Steg 4: BH kontrollerer brevet og sender svaret. Kjernen skrev det i journalen i minnet.
    const vist = await bhSenderSvaret(demosak!);
    const [svaret] = nyeRader(demosak!, versjon);
    expect(nyeRader(demosak!, versjon)).toHaveLength(1);
    expect(svaret.aktor_rolle).toBe('BH');
    // LV-U2: teksten BH kontrollerte, er teksten som er frosset i brevet.
    expect((svaret.data.brevtekst as { laast: string }[]).map((a) => a.laast)).toEqual(vist);
    k.registrer(BF.steg![3], [svaret]);
    await kontrollerEtter(forloep, 4, k, paastand);

    // Svaret er demoens eget, ikke svaret i startjournalen.
    const forhaandslaget = START.journal.find((r) => r.versjon === svaret.versjon)!;
    expect(svaret.event_id).not.toBe(forhaandslaget.event_id);
    expect(svaret.event_id.startsWith(START.idhode)).toBe(true);

    // TE åpner saken. Godtakelsen i Varden prøves i Varden-testen for BF-01.
    await fireEvent.click(screen.getByRole('radio', { name: 'TE' }));
    // Panelet sier ikke lenger at BH skal svare, når svaret er sendt.
    const panel = within(screen.getByRole('complementary', { name: 'Demo av brukerforløpet' }));
    expect(await panel.findByText(/Saken er endret etter kontrollpunktet/)).toBeInTheDocument();
    expect(panel.queryByText(/Neste steg i forløpet/)).toBeNull();
  });

  it('et vedlegg i demoruta legges i minnet og lastes ikke opp til serveren (VS-U53, BF-14)', async () => {
    let kjernesak: ReturnType<typeof lagKjernesak> | null = null;
    render(Demoforloep, {
      forloep: START,
      punkt: 'bh-har-mottatt-vederlagskravet',
      onpunkt: () => {},
      onstart: (_d: Demosak, k: ReturnType<typeof lagKjernesak>) => (kjernesak = k),
    });
    await screen.findByRole('heading', { name: BF.tittel });
    const vedlegg = await kjernesak!.lastOppVedlegg(new File(['x'], 'tegning.pdf'));
    expect(vedlegg.filnavn).toBe('tegning.pdf');
    expect(vedlegg.innhold_sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('en omstart fra kontrollpunktet med de samme handlingene gir samme journal', async () => {
    const journaler: Journalrad[][] = [];
    for (let i = 0; i < 2; i++) {
      const demosak = lagDemosak(START, 'bh-har-mottatt-vederlagskravet', 'BH');
      await bhSenderSvaret(demosak);
      journaler.push(demosak.journal());
    }
    expect(journaler[1]).toEqual(journaler[0]);
  });

  it('to forløp som kjører samtidig, deler ikke journal', async () => {
    const a = lagDemosak(START, 'bh-har-mottatt-vederlagskravet', 'BH');
    const b = lagDemosak(START, 'bh-har-mottatt-vederlagskravet', 'BH');
    await bhSenderSvaret(a);
    expect(b.journal()).toEqual(START.journal.filter((r) => r.versjon <= 4));
  });
});

describe('demoruta for brukerforløpet BF-46', () => {
  const BF46 = finnForloep('BF-46')!;
  // Fanen har betegnelsen og siste brev under navnet på sporet (panel B).
  const valgtSpor = () =>
    within(screen.getByRole('navigation', { name: SAKEN.sporene }))
      .getAllByRole('button')
      .find((b) => b.getAttribute('aria-current') === 'page')
      ?.querySelector('.navn')
      ?.textContent?.trim();

  // G-11 og U-9 i BF-46.md: tiden har gått til dagen etter akseptfristen 15. oktober 2026.
  it('panelet viser dagens dato i demoen etter at tiden har gått', async () => {
    render(Demoforloep, { forloep: BF46, punkt: 'te-etter-akseptfristen', onpunkt: () => {} });
    const panel = within(screen.getByRole('complementary', { name: 'Demo av brukerforløpet' }));
    expect(await panel.findByText('16. oktober 2026')).toBeInTheDocument();
    expect(panel.getByText('Dagens dato i demoen')).toBeInTheDocument();
  });

  it('panelet viser dagens dato i demoen også før saken finnes (BF-05)', async () => {
    const bf05 = finnForloep('BF-05')!;
    render(Demoforloep, { forloep: bf05, punkt: 'start', onpunkt: () => {} });
    const panel = within(screen.getByRole('complementary', { name: 'Demo av brukerforløpet' }));
    expect(panel.getByText('Dagens dato i demoen')).toBeInTheDocument();
    expect(panel.getByText(dato(bf05.journal[0].tidsstempel))).toBeInTheDocument();
  });

  // G-12 i BF-46.md: saken åpner i sporet til det siste brevet med et krav eller et svar.
  it.each(['te-etter-akseptfristen', 'bh-har-mottatt-aksepten'])(
    'saken åpner i fristforlengelsen ved %s',
    async (punkt) => {
      render(Demoforloep, { forloep: BF46, punkt, onpunkt: () => {} });
      expect(await screen.findByRole('heading', { name: BF46.tittel })).toBeInTheDocument();
      expect(valgtSpor()).toBe('Fristforlengelse');
    }
  );

  /** Fanen for fristforlengelsen i panelet, med betegnelsen og linja under. */
  const fanen = () =>
    within(screen.getByRole('navigation', { name: SAKEN.sporene }))
      .getAllByRole('button')
      .find((b) => b.textContent?.includes('Fristforlengelse'))!;
  /** Siden som ser saken, med panelet. */
  const somPart = async (part: 'TE' | 'BH') => {
    const panel = within(screen.getByRole('complementary', { name: 'Demo av brukerforløpet' }));
    await fireEvent.click(panel.getByRole('radio', { name: part }));
  };
  /** «Når du sender» i brevkontrollen for aksepten. */
  async function naarDuSender(forloep: string, punkt: string): Promise<string[]> {
    render(Demoforloep, { forloep: finnForloep(forloep)!, punkt, onpunkt: () => {} });
    await screen.findByRole('heading', { name: finnForloep(forloep)!.tittel });
    await somPart('TE');
    await fireEvent.click(await screen.findByRole('button', { name: 'Godta svaret' }));
    const del = (await screen.findByRole('heading', { name: 'Når du sender' })).parentElement!;
    return [...del.querySelectorAll('p')].map((p) => p.textContent!.trim());
  }

  // U-6 og G-5 i BF-46.md: ved kravet står «Sammenfall», og linja under sier at aksepten er sendt
  // etter akseptfristen, for begge sider. Etiketten er kjernens (HF-U23 punkt 7).
  it.each(['TE', 'BH'] as const)(
    'ved kravet står «Sammenfall» og at aksepten er sendt etter akseptfristen, for %s',
    async (part) => {
      render(Demoforloep, { forloep: BF46, punkt: 'bh-har-mottatt-aksepten', onpunkt: () => {} });
      await screen.findByRole('heading', { name: BF46.tittel });
      await somPart(part);
      const tekst = fanen().textContent!;
      expect(tekst).toContain('Sammenfall');
      expect(tekst).toContain('Aksepten er sendt etter akseptfristen 15. oktober 2026');
      expect(tekst).not.toContain('Siste:');
    }
  );

  it('kontrollsak: før aksepten står akseptfristen ved kravet, ikke at aksepten er sendt etter den (U-8, MM-U24)', async () => {
    render(Demoforloep, { forloep: BF46, punkt: 'te-etter-akseptfristen', onpunkt: () => {} });
    await screen.findByRole('heading', { name: BF46.tittel });
    const tekst = fanen().textContent!;
    expect(tekst).toContain('Akseptfrist 15. oktober 2026');
    expect(tekst).not.toContain('Aksepten er sendt etter');
  });

  // U-4 og G-6 i BF-46.md, ordlyden i svar 2 B: linja står i tillegg til virkningen, og datoen er
  // den brevkontrollen lager brevet med (U-5).
  it('«Når du sender» sier at aksepten sendes etter akseptfristen, og at løsningen ikke avgjør bindingen', async () => {
    const linjer = await naarDuSender('BF-46', 'te-etter-akseptfristen');
    expect(linjer.at(-1)).toBe(
      'Akseptfristen i byggherrens svar var 15. oktober 2026. Brevet sier at aksepten er sendt etter fristen.'
    );
    expect(
      screen.getByText(/Aksepten er sendt etter akseptfristen 15\. oktober 2026/)
    ).toBeInTheDocument();
  });

  // #2346: i fristforlengelsen er det subsidiære standpunktet dagene, ikke et beløp. Kontrollsak
  // for U-4: før akseptfristen har «Når du sender» ingen linje om fristen (BF-45).
  it('før akseptfristen sier «Når du sender» de subsidiære dagene og ingenting om fristen (#2346, BF-45)', async () => {
    const linjer = await naarDuSender('BF-45', 'te-har-mottatt-svaret');
    expect(linjer).toContain(
      'Aksepten omfatter også at byggherren gjør gjeldende at varselet etter punkt\u00a033.4 kom for sent, ikke bare de subsidiære dagene.'
    );
    expect(linjer.join(' ')).not.toMatch(/beløpet|Akseptfristen i byggherrens svar/);
  });

  // NS 8407 punkt 33.6.2 gjelder svaret på byggherrens forespørsel, ikke et varsel. Funnet fra
  // /code-review i PR #2382.
  it('innsigelsen mot svaret på forespørselen etter punkt 33.6.2 omtales ikke som et varsel', () => {
    expect(STILLING.omfatter('33.6.2', 'frist', 'for_sent')).toBe(
      'Aksepten omfatter også at byggherren gjør gjeldende at svaret på forespørselen etter punkt\u00a033.6.2 kom for sent, ikke bare de subsidiære dagene.'
    );
  });

  // U-7, D-5 og G-8 i BF-46.md: byggherren kan sende et nytt svar etter aksepten (HF-U29).
  it('«Send nytt svar» etter aksepten viser brev 4 og krever nye valg om varselet og kravet', async () => {
    render(Demoforloep, { forloep: BF46, punkt: 'bh-har-mottatt-aksepten', onpunkt: () => {} });
    await screen.findByRole('heading', { name: BF46.tittel });
    await somPart('BH');
    await fireEvent.click(await screen.findByRole('button', { name: 'Send nytt svar' }));
    expect(
      await screen.findByRole('button', { name: 'Se brevet før sending' })
    ).toBeInTheDocument();
    expect(screen.queryByText(/ikke tilgjengelig ennå/)).toBeNull();
    // VS-U146 punkt 12. Brev 4 viser hva byggherren svarte sist. Hindringen er fortsatt fylt ut.
    for (const name of [
      'Ble det varslet uten ugrunnet opphold?',
      'Ble kravet spesifisert uten ugrunnet opphold?',
    ]) {
      const gruppe = screen.getByRole('group', { name });
      expect(gruppe).toHaveAccessibleDescription(/Brev 4 av .+: For sent\. Kravet i brev \d\./);
      for (const valg of within(gruppe).getAllByRole('radio')) expect(valg).not.toBeChecked();
    }
    expect(
      within(screen.getByRole('group', { name: 'Er fremdriften hindret av forholdet?' })).getByRole(
        'radio',
        { name: 'Ja' }
      )
    ).toBeChecked();
  });

  it('kontrollsak: BF-01 åpner i forholdet når svaret på påberopelsen er siste brev', async () => {
    render(Demoforloep, { forloep: START, punkt: 'forholdet-er-godkjent', onpunkt: () => {} });
    expect(await screen.findByRole('heading', { name: BF.tittel })).toBeInTheDocument();
    // Fanen for forholdet har navnet på forholdet i BF-01.
    expect(valgtSpor()).toBe('Manglende medvirkning eller leveranser fra byggherren');
  });
});

// #3057 og U-10 i BF-06: KOE-saken viser endringsordren under «Knyttet til», og EO-saken viser
// sakene den omfatter, med lenker til de andre sakene i forløpet.
describe('demoruta for brukerforløpet BF-06B, med flere saker', () => {
  const BF06B = finnForloep('BF-06B')!;
  const sakId = (kode: string) => BF06B.saker!.find((s) => s.kode === kode)!.sakId;
  const lenke = (id: string) => `/demo/BF-06B?sak=${id}`;
  // Brevet i EO-saken har et punkt med samme overskrift, så seksjonen i saksomslaget velges.
  const knyttet = async (overskrift: string) =>
    within(
      (await screen.findAllByRole('heading', { name: overskrift }))
        .map((h) => h.closest('section.knyttet'))
        .find((x): x is HTMLElement => x instanceof HTMLElement)!
    );

  it('KOE-saken lenker til EO-saken under «Knyttet til» etter sendingen', async () => {
    render(Demoforloep, {
      forloep: BF06B,
      punkt: 'te-har-mottatt-endringsordren',
      onpunkt: () => {},
      sakslenke: lenke,
    });
    const seksjon = await knyttet('Knyttet til');
    const eo = await seksjon.findByRole('link', { name: /EO-14/ });
    expect(eo).toHaveAttribute('href', lenke(sakId('EO-14')));
    expect(eo).toHaveTextContent('Endringsordren omfatter denne saken');
  });

  it('før sendingen har KOE-saken ingen «Knyttet til»', async () => {
    render(Demoforloep, {
      forloep: BF06B,
      punkt: 'bh-skal-sende-endringsordren',
      onpunkt: () => {},
      sakslenke: lenke,
    });
    expect(await screen.findByRole('heading', { name: BF06B.tittel })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Knyttet til' })).toBeNull();
  });

  it('EO-saken åpnes fra lenken og lenker til hver KOE-sak den omfatter', async () => {
    render(Demoforloep, {
      forloep: BF06B,
      punkt: 'te-har-mottatt-endringsordren',
      sak: sakId('EO-14'),
      onpunkt: () => {},
      sakslenke: lenke,
    });
    const seksjon = await knyttet('Sakene endringsordren omfatter');
    await seksjon.findAllByRole('link');
    const lenkene = seksjon.getAllByRole('link');
    expect(lenkene.map((a) => a.textContent?.match(/KOE-\d+/)?.[0])).toEqual([
      'KOE-17',
      'KOE-18',
      'KOE-21',
    ]);
    expect(lenkene[1]).toHaveAttribute('href', lenke(sakId('KOE-18')));
  });
});

describe('én dato i demoen (#3760)', () => {
  it('tidslinja i skjemaet har dagen i demoen, som det sendte brevet får, og nettleserens dato gjelder igjen når demoen lukkes', async () => {
    const nettleserens = dagensDato();
    let demosak: Demosak | null = null;
    const { unmount } = render(Demoforloep, {
      forloep: START,
      punkt: 'bh-har-mottatt-vederlagskravet',
      onpunkt: () => {},
      onstart: (d: Demosak) => (demosak = d),
    });
    await fireEvent.click(await screen.findByRole('button', { name: 'Svar på kravet' }));
    const linja = (await screen.findByText('Svaret sendes')).closest('li')!;
    const iDemoen = demosak!.klokke().slice(0, 10);
    expect(iDemoen).not.toBe(nettleserens);
    expect(linja).toHaveTextContent(dato(iDemoen));
    await bhSenderSvaret(demosak!);
    expect(demosak!.journal().at(-1)!.tidsstempel.slice(0, 10)).toBe(iDemoen);
    unmount();
    expect(dagensDato()).toBe(nettleserens);
  });
});
