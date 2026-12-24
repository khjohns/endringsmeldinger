/**
 * Siden for forholdet (#1449, kriteriene 1–4). Sakene kjøres gjennom kjernen i minnet med
 * testklienten, så utledningen er kjernens. Kildene er OV-U76–OV-U78 for overskriftene og
 * tittelen, GR-U31 for brevnavnet, MM-U30 for «Svar ikke registrert», OV-U85 for datoen på
 * registrert korrespondanse og GR-U30 for trekket.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { minnebane } from '#kjerne/tester/bane.ts';
import { kjoer, type Forloep } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import Forholdsoversikt from '#lib/components/varden/Forholdsoversikt.svelte';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import { finnForloep, lagDemosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import Skjematidslinje from '#lib/components/varden/Skjematidslinje.svelte';
import {
  brevForLinja,
  brevene,
  brevITraaden,
  oppfoelgingene,
  type Brevet,
  type Brevinnholdet,
} from '#lib/components/varden/lesing.ts';
import { createRawSnippet } from 'svelte';
import { MERKING, linje, skrevet } from '#lib/kjernesak/__tests__/provejournal.ts';
import Brevtraad from '#lib/components/varden/Brevtraad.svelte';
import type { Spor } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { betegnelse } from '#kjerne/utledning/visning.ts';

/** Betegnelsene slik saksbildet gir dem (`betegnelsene`), regnet av kjernen. */
const betegnelserI = (u: Utledning) => ({
  forhold: betegnelse(u, 'forhold'),
  vederlag: betegnelse(u, 'vederlag'),
  frist: betegnelse(u, 'frist'),
});

afterEach(cleanup);

/** Brevet i raden, som siden gir tråden. */
const lestBrev = createRawSnippet((b: () => Brevet) => ({
  render: () => `<p data-brev="${b().id}">Brevet</p>`,
}));

const PAABEROPELSE: Handling = {
  handling: 'krav',
  spor: 'forhold',
  hovedkategori: 'endring',
  underkategori: 'irregulaer_endring',
  navn: 'K-g1',
  utdypning: 'Pålegg om tegl på østfasaden.',
};
const REGISTRERT: Handling = {
  handling: 'registrert_brev',
  part: 'BH',
  navn: 'D-r1',
  sendt: '2026-09-20',
  beskrivelse: 'Foreløpig tilbakemelding om pålegget',
  sporene: ['forhold'],
};
const VEDERLAG: Handling = { handling: 'krav', spor: 'vederlag', belop: 420000, navn: 'K-v1' };
const AVSLAG: Handling = {
  handling: 'brev',
  navn: 'D2',
  svar: [
    {
      spor: 'forhold',
      navn: 'S-g1',
      resultat: 'avslaatt',
      varslet_i_tide: true,
      utdypning: 'Ingen endring.',
    },
  ],
};

async function utledning(steg: Handling[]) {
  const forloep: Forloep = { id: 'forholdssiden', rader: [], start: null, steg, kontroller: [] };
  const k = await kjoer(forloep, minnebane({ sakstittel: 'Fasaden' }));
  return k.utledning();
}

/** Kortet «Tilknyttede krav» er foldet sammen til leseren åpner det (BF-04 i #2910). */
async function aapneTilknyttede() {
  const knappen = await screen.findByRole('button', { name: 'Tilknyttede krav' });
  if (knappen.getAttribute('aria-expanded') === 'false') await fireEvent.click(knappen);
}

/** `ekstra` kan lese utledningen, som når brevet som vises (`vist`), er et brev i saken. */
async function vis(
  steg: Handling[],
  ekstra: Record<string, unknown> | ((u: Utledning) => Record<string, unknown>) = {}
) {
  const u = await utledning(steg);
  const lest: string[] = [];
  const valgt: string[] = [];
  render(Forholdsoversikt, {
    u,
    betegnelser: betegnelserI(u),
    onles: (id: string) => lest.push(id),
    onspor: (s: string) => valgt.push(s),
    ...(typeof ekstra === 'function' ? ekstra(u) : ekstra),
  });
  if (screen.queryByRole('button', { name: 'Tilknyttede krav' })) await aapneTilknyttede();
  return { u, lest, valgt };
}

const traad = () => within(screen.getByRole('list', { name: 'Brevene i saken, nyeste først' }));

/** Kravet i kortet «Tilknyttede krav» med navnet på sporet. */
const kravet = (navn: string) =>
  within(screen.getByRole('region', { name: 'Tilknyttede krav' }))
    .getByRole('heading', { level: 3, name: navn })
    .closest('li')!;

describe('Siden for forholdet', () => {
  it('markerer begge brevene med dobbel ring ved enighet om forholdet, og skjermleseren får «enig» (#3086)', async () => {
    await vis([
      PAABEROPELSE,
      {
        handling: 'brev',
        navn: 'D2',
        svar: [{ spor: 'forhold', navn: 'S-g1', resultat: 'godkjent', varslet_i_tide: true }],
      },
    ]);
    const radene = traad().getAllByRole('listitem');
    expect(radene).toHaveLength(2);
    for (const rad of radene) {
      expect(rad.querySelector('.part')).toHaveClass('enig');
      expect(rad.querySelector('.part')).toHaveAttribute('aria-hidden', 'true');
      expect(within(rad).getByRole('button', { description: /, enig$/ })).toBeInTheDocument();
      expect(rad.textContent).toContain('enig');
    }
  });

  it('hodet viser forholdet og hvem som sendte siste brev (#2180)', async () => {
    await vis([PAABEROPELSE, AVSLAG]);
    const tittel = screen.getByRole('heading', { level: 2, name: 'Irregulær endring' });
    expect(tittel.previousElementSibling).toBeNull();
    expect(screen.queryByText('Endringer, jf. punkt 31 og 32')).toBeNull();
    expect(tittel.nextElementSibling?.textContent).toMatch(
      /^Byggherren sendte siste brev \d+\. \p{L}+ 2026\.$/u
    );
  });

  it('hodet sier når den siste korrespondansen ble lagt til (#2180)', async () => {
    const { u } = await vis([PAABEROPELSE, AVSLAG, REGISTRERT]);
    expect(brevene(u).at(-1)?.art).toBe('registrert');
    const tittel = screen.getByRole('heading', { level: 2, name: 'Irregulær endring' });
    expect(tittel.nextElementSibling?.textContent).toMatch(
      /la til korrespondanse \d+\. \p{L}+ 2026\./u
    );
  });

  it('ingen tekst brukeren ser, sier «grunnlag» (kriterium 1, OV-U76)', async () => {
    const u = await utledning([PAABEROPELSE, REGISTRERT, VEDERLAG, AVSLAG]);
    const { container } = render(Forholdsoversikt, {
      u,
      betegnelser: betegnelserI(u),
      onles: () => {},
    });
    expect(container.textContent).not.toMatch(/grunnlag/i);
  });

  it('ubesvart påberopelse: raden har parten, datoen, hva brevet er og brevnummeret, og datolinja sier at den venter på svar uten en egen rad for svaret (#1898 punkt 3, U-5 i BF-44, MM-U30, #3089)', async () => {
    await vis([PAABEROPELSE]);
    const brev = traad().getAllByRole('listitem');
    expect(brev).toHaveLength(1);
    expect(traad().queryByText(/Svar ikke registrert/)).toBeNull();
    const rad = brev[0];
    expect(rad.querySelector('.part')?.textContent).toBe('TE');
    // Datolinja: brevnummeret, datoen uten årstall og at påberopelsen gjelder (system.md,
    // «Brevtråden, versjon 2»; resultat 1 i #2560). Påberopelsen er ikke et krav (#2566).
    expect(rad.querySelector('.dato')?.textContent?.replace(/\s+/g, ' ').trim()).toMatch(
      /^brev 1 \d+\. \p{L}+\.? \d{4} · gjeldende påberopelse, venter på svar$/u
    );
    expect(rad).toHaveClass('gjeldende');
    expect(rad.querySelector('.part')).not.toHaveClass('enig');
    expect(within(rad).getByRole('heading', { level: 4 }).textContent?.trim()).toBe(
      'Påberopelse av irregulær endring fra totalentreprenøren'
    );
    expect(
      screen.getByText(/^Totalentreprenøren sendte siste brev \d+\. \p{L}+ 2026\.$/u)
    ).toBeTruthy();
  });

  it('tråden har alle brevene i saken nyest først, også kravene og den registrerte korrespondansen, med datoen avsenderen oppgir (#1898 punkt 2, OV-U85)', async () => {
    const { u } = await vis([PAABEROPELSE, REGISTRERT, VEDERLAG, AVSLAG]);
    const brev = traad()
      .getAllByRole('listitem')
      .filter((li) => li.classList.contains('brevrad'));
    expect(brev.map((li) => li.querySelector('.part')?.textContent)).toEqual([
      'BH',
      'TE',
      'BH',
      'TE',
    ]);
    expect(brev[1].querySelector('h4')?.textContent).toMatch(/^Krav om vederlagsjustering/);
    const registrert = brev[2];
    expect(registrert.querySelector('h4')?.textContent).toMatch(
      /^Foreløpig tilbakemelding om pålegget/
    );
    // U-16 i BF-49: hvem som la den til i datolinja, og kategorien, typen, avsenderen, datoen,
    // sendemåten og antall vedlegg i linja under tittelen.
    expect(registrert.querySelector('.dato')?.textContent?.replace(/\s+/g, ' ').trim()).toMatch(
      /^Lagt til \d+\. \S+ 2026 · av byggherren$/
    );
    expect(registrert.querySelector('.om')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Dokumentasjon · brev fra byggherren, sendt 20. september 2026 per post · 1 vedlegg'
    );
    expect(within(registrert).queryByRole('list', { name: /^Vedlegg/ })).toBeNull();
    expect(
      within(registrert).getByRole('button', { name: 'Foreløpig tilbakemelding om pålegget' })
    ).toHaveAttribute('tabindex', '-1'); // #2561: raden kan velges uten at det finnes en brevtekst.
    expect(brev[0].textContent).not.toContain('Svar ikke registrert');
    expect(u.spor.forhold.gjeldendeSvar).not.toBeNull();
  });

  it('den åpne påberopelsen står i raden uten beskrivelsen og uten datoen TE oppgir når den ikke er korrigert (#3107, #3108)', async () => {
    await vis([PAABEROPELSE], (u) => ({ vist: u.spor.forhold.gjeldendeKrav!.dokument }));
    const brev = traad().getAllByRole('listitem')[0];
    expect(brev).toHaveAttribute('aria-current', 'true');
    expect(brev.textContent).not.toMatch(
      /Pålegg om tegl på østfasaden|Beskrivelse av|Pålegget mottatt|ifølge totalentreprenøren/
    );
  });

  it('kortet «Påberopelsen og svaret» viser lagene slik brevet ga dem, prinsipalt varselet og subsidiært avslaget, og verken kortet eller raden har begrunnelsen (OV-U32, MM-U13, #3107)', async () => {
    const forSent: Handling = {
      ...AVSLAG,
      svar: [{ ...(AVSLAG as unknown as { svar: object[] }).svar[0], varslet_i_tide: false }],
    } as Handling;
    await vis([PAABEROPELSE, forSent], (u) => ({ vist: u.spor.forhold.gjeldendeSvar!.dokument }));
    const kortet = screen.getByRole('region', { name: 'Påberopelsen og svaret' });
    expect(kortet).toHaveTextContent('Påberopelsen i brev 1 og svaret i brev 2');
    expect(
      [...kortet.querySelectorAll('section')].map((lag) => [
        lag.querySelector('h3')?.textContent?.replace(/\s+/g, ' ').trim(),
        ...[...lag.querySelectorAll('li')].map((li) => li.textContent?.replace(/\s+/g, ' ').trim()),
      ])
    ).toEqual([
      [
        'Byggherrens standpunkt',
        'Byggherren gjør gjeldende at varselet etter punkt 32.2 i brev 1 kom for sent.',
      ],
      [
        'Hvis varselet etter punkt 32.2 kom i tide',
        'Byggherren avslår kravet på endringsordre (punkt 32.3 første ledd b).',
      ],
    ]);
    expect(traad().getAllByRole('listitem')[0].textContent).not.toMatch(
      /Byggherren gjør gjeldende/
    );
    expect(screen.queryByText(/Ingen endring\./)).toBeNull();
    expect(screen.queryByText('Begrunnelsen')).toBeNull();
    const tittel = screen.getByRole('heading', { level: 2, name: 'Irregulær endring' });
    expect(tittel.nextElementSibling?.textContent).toMatch(
      /^Byggherren sendte siste brev \d+\. \p{L}+ 2026\.$/u
    );
  });

  const I_TIDE_SVAR = {
    spor: 'forhold',
    navn: 'S-g1',
    resultat: 'avslaatt',
    varslet_i_tide: true,
    utdypning: 'Ingen endring.',
  };
  const FOR_SENT_SVAR = { ...I_TIDE_SVAR, navn: 'S-g2', varslet_i_tide: false };
  it.each<[string, Handling[]]>([
    [
      'i en revisjon av svaret',
      [{ handling: 'revisjon', erstatter: 'S-g1', ...FOR_SENT_SVAR } as Handling],
    ],
    [
      'i svaret på en ny versjon av påberopelsen',
      [
        { ...PAABEROPELSE, navn: 'K-g2' },
        { handling: 'brev', navn: 'D4', svar: [FOR_SENT_SVAR] } as Handling,
      ],
    ],
  ])(
    'kortet viser den senere påberopelsen av at varselet kom for sent %s, ikke det tidligere «i tide», og ingenting om hvem som er bundet (MM-U34 punkt 6, HF-U4, #3107)',
    async (_tilfelle, senere) => {
      const steg = [PAABEROPELSE, { handling: 'brev', navn: 'D2', svar: [I_TIDE_SVAR] }, ...senere];
      await vis(steg, (u) => ({ vist: u.spor.forhold.svar[0]!.dokument }));
      const kortet = screen.getByRole('region', { name: 'Påberopelsen og svaret' });
      expect(kortet).toHaveTextContent(
        'Byggherren gjør gjeldende at varselet etter punkt 32.2 i brev 1 kom for sent.'
      );
      expect(kortet).not.toHaveTextContent(/godkjenner at varselet/);
      const tittel = screen.getByRole('heading', { level: 2, name: 'Irregulær endring' });
      expect(tittel.nextElementSibling?.textContent).toMatch(
        /^Byggherren sendte siste brev \d+\. \p{L}+ 2026\.$/u
      );
      expect(document.body.textContent).not.toMatch(/bundet|kan ikke påberope|i strid med/i);
    }
  );

  it('svaret i ett lag står uten etiketter for lagene, med brevets ord for avslaget ved irregulær endring (OV-U32, GR-U32)', async () => {
    await vis([PAABEROPELSE, AVSLAG], (u) => ({ vist: u.spor.forhold.gjeldendeSvar!.dokument }));
    expect(screen.queryByRole('list', { name: 'Standpunktene i svaret' })).toBeNull();
    expect(
      screen.getByText('Byggherren avslår kravet på endringsordre (punkt 32.3 første ledd b).')
    ).toBeTruthy();
    expect(screen.queryByText('Byggherren avslår forholdet.')).toBeNull();
  });

  it('«Les brevet» gir brevet å lese, og navnet på knappen sier hvilket brev (#1898, U-16 i BF-44)', async () => {
    const { lest, u } = await vis([PAABEROPELSE]);
    await fireEvent.click(
      traad().getByRole('button', { name: 'Les brevet: brev 1, Påberopelse av irregulær endring' })
    );
    expect(lest).toEqual([u.spor.forhold.gjeldendeKrav!.dokument]);
  });

  it('brevet som vises til høyre, er merket som det valgte og har ikke knappen «Les brevet» (U-16 i BF-44)', async () => {
    const u = await utledning([PAABEROPELSE, AVSLAG]);
    render(Forholdsoversikt, {
      u,
      betegnelser: betegnelserI(u),
      onles: () => {},
      vist: u.spor.forhold.gjeldendeSvar!.dokument,
    });
    const [svaret, kravet] = traad().getAllByRole('listitem');
    expect(svaret).toHaveAttribute('aria-current', 'true');
    expect(within(svaret).queryByRole('button', { name: /Les brevet/ })).toBeNull();
    expect(kravet).not.toHaveAttribute('aria-current');
  });

  it('raden har ingen standpunkter eller utdrag fra påberopelsen og svaret mens svaret er åpent (#3107)', async () => {
    await vis([PAABEROPELSE, AVSLAG], (u) => ({ vist: u.spor.forhold.gjeldendeSvar!.dokument }));
    const [svar, krav] = traad().getAllByRole('listitem');
    expect(svar).toHaveAttribute('aria-current', 'true');
    expect(svar.textContent).not.toMatch(/Ingen endring|Byggherren avslår/);
    expect(krav.textContent).not.toMatch(/Pålegg om tegl|Pålegget mottatt/);
  });

  it('et brev som ikke er levert ennå, sier det i raden også på siden for forholdet, som ikke har akseptfrist (#3104, HF-U23 punkt 4)', async () => {
    await vis([PAABEROPELSE, AVSLAG], (u) => ({
      vist: u.spor.forhold.gjeldendeSvar!.dokument,
      levering: new Map([
        [u.spor.forhold.gjeldendeKrav!.dokument, { levert: null, stanset: false }],
        [
          u.spor.forhold.gjeldendeSvar!.dokument,
          { levert: new Date().toISOString(), stanset: false },
        ],
      ]),
    }));
    const [svar, krav] = traad().getAllByRole('listitem');
    expect(krav.querySelector('.levering')?.textContent).toMatch(
      /^Sendt kl\.\u00a0\d{2}\.\d{2}\. Ikke bekreftet levert til Catenda ennå\.$/
    );
    expect(svar.querySelector('.levering')).toBeNull();
  });

  it('raden har ingen utdrag før et brev åpnes på smal skjerm (#3107)', async () => {
    await vis([PAABEROPELSE, AVSLAG], { smal: true });
    expect(traad().queryByText(/Ingen endring\.|Pålegg om tegl på østfasaden\./)).toBeNull();
  });

  it('kortet sier at byggherren ikke har svart når svaret gjelder en eldre påberopelse, som «Kravet og svaret» (#3107)', async () => {
    await vis([PAABEROPELSE, AVSLAG, { ...PAABEROPELSE, navn: 'K-g2' } as Handling]);
    const kortet = screen.getByRole('region', { name: 'Påberopelsen og svaret' });
    expect(kortet).toHaveTextContent('Byggherren har ikke svart på denne påberopelsen.');
    expect(kortet).toHaveTextContent(/^Påberopelsen og svaret Påberopelsen i brev 3 Byggherren/);
    expect(kortet).not.toHaveTextContent(/Byggherren avslår/);
  });

  it('holder forholdet kompakt mens en leser vederlagskravet', async () => {
    await vis([PAABEROPELSE, AVSLAG, VEDERLAG], (u) => ({
      vist: u.spor.vederlag.gjeldendeKrav!.dokument,
    }));
    expect(traad().queryByText('«Ingen endring.»')).toBeNull();
    expect(traad().queryByText('«Pålegg om tegl på østfasaden.»')).toBeNull();
  });

  it('under 1181 px står brevet i raden, og knappen lukker det igjen (U-16 i BF-44)', async () => {
    const u = await utledning([PAABEROPELSE]);
    const id = u.spor.forhold.gjeldendeKrav!.dokument;
    render(Forholdsoversikt, {
      u,
      betegnelser: betegnelserI(u),
      onles: () => {},
      vist: id,
      smal: true,
      brevet: lestBrev,
    });
    const knappen = traad().getByRole('button', { name: /^Lukk brevet: brev 1/ });
    expect(knappen).toHaveAttribute('aria-expanded', 'true');
    expect(knappen.closest('li')!.querySelector('[data-brev]')?.getAttribute('data-brev')).toBe(id);
  });

  it('tilknyttede krav står med betegnelsen, det TE krevde med brevet og lenken «Åpne» til kravet (kriterium 3, MM-U30, oppdragsgiver 06.11)', async () => {
    const { valgt } = await vis([PAABEROPELSE, VEDERLAG]);
    const kortet = within(screen.getByRole('region', { name: 'Tilknyttede krav' }));
    const krav = kravet('Vederlagsjustering');
    expect(within(krav).getByText('Svar ikke registrert', { selector: '.merke' })).toBeTruthy();
    expect(krav.textContent?.replace(/\s+/g, ' ')).toMatch(/Krevd brev 2 420 000 kr/);
    // Fristen uten varsel eller krav står med betegnelsen (U-6 i BF-51, OV-U125).
    expect(
      within(kravet('Fristforlengelse')).getByText('Ingen varsel eller krav i saken')
    ).toBeTruthy();
    // Synlig står bare «Åpne»; navnet sier hvor lenken fører (språkfila, WCAG 2.5.3).
    const aapne = kortet.getByRole('button', { name: 'Åpne vederlagsjusteringen' });
    expect(aapne.textContent?.trim()).toBe('Åpne');
    await fireEvent.click(aapne);
    expect(valgt).toEqual(['vederlag']);
  });

  it('når forholdet er avslått, står forholdet med svaret øverst med ordene i statuslinjen, og et ubesvart krav sier at et svar blir subsidiært så lenge byggherren står fast på svaret (vedtaket 05.10, GR-U32, #2040)', async () => {
    await vis([PAABEROPELSE, VEDERLAG, AVSLAG]);
    const kortet = screen.getByRole('region', { name: 'Tilknyttede krav' });
    expect(kortet.querySelector('.rot')?.textContent).toBe(
      'Irregulær endring · Brev 3: byggherren avslår kravet på endringsordre (punkt\u00a032.3 første ledd b)'
    );
    expect(kortet.textContent).toContain(
      'Et svar blir subsidiært så lenge byggherren står fast på brev 3.'
    );
  });

  it('byggherrens beløp står med antallet poster uten fast beløp, uten å nevne posten (#1752 punkt 2, KA-U72, oppdragsgiver 12.11)', async () => {
    await vis([
      PAABEROPELSE,
      {
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v1',
        kravposter: [{ belop: 100000 }, { belop: 40000 }],
      },
      {
        handling: 'brev',
        navn: 'D3',
        svar: [
          { spor: 'forhold', navn: 'S-g1', resultat: 'godkjent', varslet_i_tide: true },
          {
            spor: 'vederlag',
            navn: 'S-v1',
            kravposter: [
              { post: 'P1', vurdering: 'godkjent', godkjent_belop: 100000 },
              { post: 'P2', metode_akseptert: false, oensket_metode: 'regningsarbeid' },
            ],
          },
        ],
      } as Handling,
    ]);
    const krav = kravet('Vederlagsjustering');
    const tekst = krav.textContent?.replace(/\s+/g, ' ');
    expect(tekst).toContain('Krevd brev 2 140 000 kr');
    expect(tekst).toContain('Byggherren brev 3 100 000 kr · 1 post uten fast beløp');
    expect(tekst).not.toMatch(/P2|prinsipalt/);
  });

  it('har ingen kravpost et fast beløp, står «Ingen poster med fast beløp» (#1752 punkt 2, KA-U61, oppdragsgiver 12.11)', async () => {
    await vis([
      PAABEROPELSE,
      {
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v1',
        kravposter: [{ oppgjoersform: 'regningsarbeid' }],
      } as Handling,
    ]);
    const krav = kravet('Vederlagsjustering');
    expect(krav.textContent?.replace(/\s+/g, ' ')).toContain(
      'Krevd brev 2 Ingen poster med fast beløp'
    );
  });

  it('byggherrens svar på kravet står med beløpet og brevet, og vilkåret når forholdet er avslått, uten etiketten for laget (OV-U33, vedtaket 05.10, D1 A 24.11 i #2248)', async () => {
    await vis([
      PAABEROPELSE,
      VEDERLAG,
      AVSLAG,
      {
        handling: 'brev',
        navn: 'D4',
        svar: [{ spor: 'vederlag', navn: 'S-v1', vurdering: 'delvis', godkjent_belop: 310000 }],
      } as Handling,
    ]);
    const krav = kravet('Vederlagsjustering');
    const tekst = krav.textContent?.replace(/\s+/g, ' ');
    expect(tekst).toMatch(/Krevd brev 2 420 000 kr/);
    expect(tekst).toMatch(/Byggherren brev 4 310 000 kr/);
    expect(tekst).toContain('Gjelder hvis forholdet gir grunnlag for kravet.');
  });

  it('uten varsel eller krav om vederlag eller frist står begge sporene med betegnelsen, uten byggherrens svar og uten vilkår (U-6 i BF-51, OV-U125)', async () => {
    await vis([PAABEROPELSE, AVSLAG]);
    for (const navn of ['Vederlagsjustering', 'Fristforlengelse']) {
      const krav = kravet(navn);
      expect(
        within(krav).getByText('Ingen varsel eller krav i saken', { selector: '.merke' })
      ).toBeTruthy();
      expect(krav.textContent).not.toMatch(/Byggherren|Krevd|Gjelder hvis|subsidiært/);
    }
    expect(
      screen.queryByText(/Ingen krav om vederlagsjustering eller fristforlengelse/)
    ).toBeNull();
  });

  it('et brev lagt til som dokumentasjon i et spor uten varsel eller krav står ved betegnelsen, uten tolkning (OV-U125, OV-U4)', async () => {
    await vis([PAABEROPELSE, { ...REGISTRERT, sporene: ['vederlag'] } as Handling]);
    const krav = kravet('Vederlagsjustering');
    expect(within(krav).getByText('Ingen varsel eller krav i saken')).toBeTruthy();
    expect(krav.querySelector('.brev')?.textContent).toBe('byggherrens brev av 20. september 2026');
    expect(kravet('Fristforlengelse').querySelector('.brev')).toBeNull();
  });

  it('trukket påberopelse: trekket står i sporhodet, og kravet står som «Trukket» (kriterium 4, GR-U30, MM-U30)', async () => {
    const { u } = await vis([PAABEROPELSE, VEDERLAG, { handling: 'trekk', spor: 'forhold' }]);
    expect(screen.getByRole('note').textContent).toMatch(/^Påberopelsen er trukket i brev /);
    const kortet = within(screen.getByRole('region', { name: 'Tilknyttede krav' }));
    // Kravet viser til trekket, ikke til siste brev i vederlaget (funnet i saksruta).
    const trekket = u.journal.findLast((h) => h.art === 'dokument')!;
    expect(trekket.art === 'dokument' && trekket.dokument.brevnummer).toBe(3);
    expect(kortet.getByText('Trukket', { selector: '.merke' })).toBeTruthy();
    expect(kortet.getByText('brev 3 fra TE')).toBeTruthy();
    // Et trukket krav har ikke noe vilkår.
    expect(kortet.queryByText(/^Gjelder hvis|^Et svar blir subsidiært/)).toBeNull();
    expect(traad().queryByText(/Svar ikke registrert/)).toBeNull();
  });

  it('tidslinja har den registrerte korrespondansen på datoen avsenderen oppgir, med datoen den ble lagt til i kilden (OV-U85, #1596)', async () => {
    const u = await utledning([PAABEROPELSE, REGISTRERT]);
    const { container } = render(Skjematidslinje, { u, spor: 'forhold', utfylt: [] });
    const linje = [...container.querySelectorAll('li')].find((li) =>
      li.textContent?.includes('Sendt ifølge byggherren')
    );
    expect(linje?.textContent).toContain('20. september 2026');
    expect(linje?.textContent).toMatch(/Lagt til \d+\. \w+ 2026/);
  });
});

describe('Brevtråden er felles for sidene, og sporet styrer brevene (#1898 punkt 2)', () => {
  const FRIST: Handling = { handling: 'krav', spor: 'frist', dager: 10, navn: 'K-f1' };
  const titler = () =>
    screen
      .getAllByRole('heading', { level: 4 })
      .map((h) => h.textContent?.replace(/ fra \p{L}+$/u, '').trim());

  it.each([
    [
      'forhold',
      'Brevene i saken, nyeste først',
      [
        'Krav om fristforlengelse',
        'Krav om vederlagsjustering',
        'Påberopelse av irregulær endring',
      ],
    ],
    ['vederlag', 'Brevene, nyeste først', ['Krav om vederlagsjustering']],
    ['frist', 'Brevene, nyeste først', ['Krav om fristforlengelse']],
  ] as const)(
    'på siden for %s viser tråden «%s» med brevene %j (oppdragsgiver 13.11: «forhold viser alle»)',
    async (spor, tittel, forventet) => {
      const u = await utledning([PAABEROPELSE, VEDERLAG, FRIST]);
      render(Brevtraad, {
        brev: brevITraaden(brevene(u), spor),
        spor,
        dokumentasjon: [],
        onles: () => {},
      });
      expect(screen.getByRole('list', { name: tittel })).toBeTruthy();
      expect(titler()).toEqual(forventet);
    }
  );
});

describe('Brevet linja for et spor viser til (#1631, code-review)', () => {
  const brev = (id: string, art: Brevet['art'], spor: Spor[]): Brevet =>
    ({ id, art, spor, ogsaaLagtTil: [] }) as unknown as Brevet;
  const alle = [
    brev('k', 'krav', ['forhold']),
    brev('v', 'krav', ['vederlag']),
    brev('tv', 'trekk', ['vederlag']),
    brev('tf', 'trekk', ['frist']),
  ];

  it('et trukket spor viser til trekket i sporet, ikke et senere trekk i et annet spor', () => {
    expect(brevForLinja(alle, 'vederlag', true)?.id).toBe('tv');
  });

  it('linja viser til det siste av trekket i sporet og trekket av påberopelsen (GR-U5)', () => {
    const medForhold = [...alle, brev('tp', 'trekk', ['forhold'])];
    expect(brevForLinja(medForhold, 'vederlag', true)?.id).toBe('tp');
    expect(brevForLinja([brev('tp', 'trekk', ['forhold'])], 'frist', true)?.id).toBe('tp');
  });

  it('registrert korrespondanse uten datoen avsenderen oppgir, står ikke som sendt herfra (OV-U85)', () => {
    const r = {
      ...brev('r', 'registrert', ['forhold']),
      avsender: 'BH',
      lagtTilAv: 'BH',
      sendt: null,
      registrert: '2026-11-03T10:00:00Z',
      nummer: null,
      avsnitt: null,
      merking: null,
      brevtittel: null,
    } as Brevet;
    render(Brevtraad, {
      brev: [{ ...r, beskrivelse: null, vedlegg: [] }],
      spor: 'forhold',
      dokumentasjon: [],
      onles: () => {},
    });
    expect(document.querySelector('.om')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Dokumentasjon · korrespondanse fra byggherren'
    );
    expect(document.querySelector('.dato')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Lagt til 3. nov. 2026 · av byggherren'
    );
  });

  it('korrespondanse totalentreprenøren la til fra byggherren, står med byggherren som avsender og totalentreprenøren som la den til (OV-U79, samlevedtaket punkt 11, #2069)', () => {
    const r = {
      ...brev('r', 'registrert', ['forhold']),
      avsender: 'BH',
      lagtTilAv: 'TE',
      sendt: '2026-10-20',
      registrert: '2026-11-03T10:00:00Z',
      nummer: null,
      avsnitt: null,
      merking: null,
      brevtittel: null,
      korrespondansetype: 'e_post',
    } as Brevet;
    render(Brevtraad, {
      brev: [{ ...r, beskrivelse: null, vedlegg: [] }],
      spor: 'forhold',
      dokumentasjon: [],
      onles: () => {},
    });
    expect(document.querySelector('.om')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Dokumentasjon · e-post fra byggherren, sendt 20. oktober 2026'
    );
    expect(document.querySelector('.dato')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Lagt til 3. nov. 2026 · av totalentreprenøren'
    );
    // Ringen viser siden som la til (oppdragsgiver 13.12 i #2931).
    expect(document.querySelector('.brevrad .part')).toHaveTextContent('TE');
  });
});

describe('tråden med alle brevene i saken (/code-review i #1908)', () => {
  const brev = (id: string, nummer: number, art: Brevet['art'], spor: Spor[]): Brevet =>
    ({
      id,
      nummer,
      art,
      spor,
      viserTil: null,
      avsender: art === 'svar' ? 'BH' : 'TE',
      lagtTilAv: art === 'svar' ? 'BH' : 'TE',
      registrert: '2026-10-01T10:00:00Z',
      sendt: null,
      merking: null,
      deresRef: [],
      omtale: null,
      brevtittel: null,
      avsnitt: null,
      forhold: null,
      beskrivelse: null,
      vedlegg: [],
      varselhjemler: [],
      svarPaaVarselet: {},
      korrespondansetype: null,
      sendemaate: null,
      kategori: null,
      ikkeFyltUt: null,
      retter: null,
      rettetAv: null,
      ogsaaLagtTil: [],
      sammeOppgittAv: [],
      vistI: null,
    }) as Brevet;

  it('korrigeringen viser til svaret på forholdet, ikke et senere svar på vederlaget (MM-U59 punkt 10–11)', () => {
    const k = brev('k5', 5, 'annet', ['forhold']);
    const innhold = new Map<string, Brevinnholdet>([
      [
        k.id,
        {
          gjelderPaalegg: false,
          utdypning: null,
          oppgitt: null,
          opplysning: {
            id: 'o2',
            hva: 'klar_over_forholdet',
            dato: '2026-09-20',
            brev: k,
            korrigering: true,
            forrige: null,
            siste: true,
            korrigertI: null,
          },
          sisteOpplysningVedSvaret: null,
          standpunkter: [],
        },
      ],
    ]);
    render(Brevtraad, {
      brev: [
        brev('p1', 1, 'krav', ['forhold']),
        brev('s2', 2, 'svar', ['forhold']),
        brev('v3', 3, 'krav', ['vederlag']),
        brev('sv4', 4, 'svar', ['vederlag']),
        k,
      ],
      spor: 'forhold',
      innhold,
      dokumentasjon: [],
      onles: () => {},
      vist: k.id,
    });
    expect(screen.getByText(/^Svaret i brev 2 står som før\./)).toBeTruthy();
    expect(screen.queryByText(/Svaret i brev 4/)).toBeNull();
  });

  it('innlegget viser til korrespondansen også når registreringen det viser til, står i motpartens i tråden (MM-U47 punkt 2, OV-U132)', () => {
    const r2: Brevet = {
      ...brev('r2', 2, 'registrert', ['vederlag']),
      ogsaaLagtTil: [{ ...ogsaa, id: 'r1', lagtTilAv: 'BH', sendt: '2026-09-30' }],
    };
    render(Brevtraad, {
      brev: [r2, { ...brev('i3', 3, 'innlegg', ['vederlag']), viserTil: 'r1' }],
      spor: 'vederlag',
      dokumentasjon: [],
      onles: () => {},
    });
    // Relasjonen står i datolinja, ikke på egen linje (system.md, «Brevtråden, versjon 3»).
    expect(
      document.querySelector('[data-brev-id="i3"] .dato')?.textContent?.replace(/\s+/g, ' ').trim()
    ).toBe('brev 3 1. okt. 2026 · innlegg, viser til brev 2');
  });

  const ogsaa = {
    registrert: '2026-10-01T10:00:00Z',
    sendemaate: null,
    vedlegg: [],
    retter: null,
  };
  const linjene = () =>
    [...document.querySelectorAll('.om')].map((e) => e.textContent?.replace(/\s+/g, ' ').trim());

  it('et tidspunkt og en dato på samme kalenderdag gir én sendedato i linja under tittelen, uten «ifølge» (U-16 i BF-49, #2624)', () => {
    const r: Brevet = {
      ...brev('r1', 1, 'registrert', ['forhold']),
      korrespondansetype: 'e_post',
      sendt: '2026-09-29T22:30:00Z',
      ogsaaLagtTil: [{ ...ogsaa, id: 'r2', lagtTilAv: 'BH', sendt: '2026-09-30' }],
    };
    render(Brevtraad, {
      brev: [r],
      spor: 'forhold',
      dokumentasjon: [],
      onles: () => {},
    });
    expect(linjene()).toEqual([
      'Dokumentasjon · e-post fra totalentreprenøren, sendt 30. september 2026',
    ]);
    expect(document.querySelector('.dato')?.textContent).toContain('av begge sider');
  });

  it('ulike sendedatoer står med siden som oppga dem, også når en registrering mangler sendedato (U-16 i BF-49, OV-U132, #2624)', () => {
    const r: Brevet = {
      ...brev('r1', 1, 'registrert', ['forhold']),
      korrespondansetype: 'e_post',
      ogsaaLagtTil: [
        { ...ogsaa, id: 'r2', lagtTilAv: 'BH', sendt: '2026-09-29' },
        { ...ogsaa, id: 'r3', lagtTilAv: 'TE', sendt: '2026-09-30' },
      ],
    };
    render(Brevtraad, {
      brev: [r],
      spor: 'forhold',
      dokumentasjon: [],
      onles: () => {},
    });
    expect(linjene()).toEqual([
      'Dokumentasjon · e-post fra totalentreprenøren',
      'Sendt 30. september 2026 ifølge totalentreprenøren, 29. september 2026 ifølge byggherren',
    ]);
    expect(document.querySelector('.dato')?.textContent).toContain(
      '3 registreringer fra begge sider'
    );
  });

  // Kilde: G-19 i BF-49 («én oppgitt dato regnes ikke som felles når den andre mangler») og
  // prototypen `#mangler`.
  it('mangler én registrering sendedato, står den andre med siden som oppga den, ikke som felles (U-16, G-19 i BF-49)', () => {
    const r: Brevet = {
      ...brev('r1', 1, 'registrert', ['forhold']),
      korrespondansetype: 'moetereferat',
      ogsaaLagtTil: [{ ...ogsaa, id: 'r2', lagtTilAv: 'BH', sendt: '2026-09-15' }],
    };
    render(Brevtraad, {
      brev: [r],
      spor: 'forhold',
      dokumentasjon: [],
      onles: () => {},
    });
    expect(linjene()).toEqual([
      'Dokumentasjon · møtereferat fra totalentreprenøren',
      'Sendt 15. september 2026 ifølge byggherren',
    ]);
  });

  // Kilde: U-16 i BF-49 («ulik sendemåte») og prototypen `#ulik-sendemaate` og `#like`.
  it('samme sendedag med ulik sendemåte gir dagen i linja og «Ulik sendemåte oppgitt» under, og lik sendemåte står i linja (U-16, OV-U79)', () => {
    const med = (maate: 'post' | 'pdf_e_post'): Brevet => ({
      ...brev('r1', 1, 'registrert', ['forhold']),
      korrespondansetype: 'brev' as const,
      sendt: '2026-09-14',
      sendemaate: 'post' as const,
      ogsaaLagtTil: [
        { ...ogsaa, id: 'r2', lagtTilAv: 'BH' as const, sendt: '2026-09-14', sendemaate: maate },
      ],
    });
    const vis = (b: Brevet) =>
      render(Brevtraad, {
        brev: [b],
        spor: 'forhold',
        dokumentasjon: [],
        onles: () => {},
      });
    vis(med('pdf_e_post'));
    expect(linjene()).toEqual([
      'Dokumentasjon · brev fra totalentreprenøren, sendt 14. september 2026',
      'Ulik sendemåte oppgitt',
    ]);
    cleanup();
    vis(med('post'));
    expect(linjene()).toEqual([
      'Dokumentasjon · brev fra totalentreprenøren, sendt 14. september 2026 per post',
    ]);
  });

  // Kilde: U-16 i BF-49 («stanset levering med antall filer, og et søketreff i et filnavn») og
  // #2922: motpartens vedlegg hører til raden.
  it('raden teller vedleggene fra begge registreringene, sier hvor mange leveringen er stanset for, og søket finner motpartens fil (U-16, #2922)', async () => {
    const r: Brevet = {
      ...brev('r1', 1, 'registrert', ['forhold']),
      korrespondansetype: 'moetereferat',
      vedlegg: [{ vedlegg_id: 'a', filnavn: 'Referat byggemøte 7.pdf' }],
      ogsaaLagtTil: [
        {
          ...ogsaa,
          id: 'r2',
          lagtTilAv: 'BH',
          sendt: null,
          vedlegg: [{ vedlegg_id: 'b', filnavn: 'Referat byggemøte 7 signert.pdf' }],
        },
      ],
    };
    render(Brevtraad, {
      brev: [r],
      spor: 'forhold',
      dokumentasjon: [],
      onles: () => {},
      vedleggslevering: new Map([['b', { levert: null, stanset: true }]]),
    });
    expect(linjene()).toEqual([
      'Dokumentasjon · møtereferat fra totalentreprenøren · 2 vedlegg',
      'Leveringen av 1 av 2 vedlegg til Catenda er stanset',
    ]);
    await fireEvent.click(screen.getByRole('button', { name: 'Finn i brevene' }));
    await fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'signert' } });
    const utdrag = document.querySelector('[data-brev-id="r1"] .soekeutdrag')!;
    expect(utdrag.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Vedlegg: Referat byggemøte 7 signert.pdf'
    );
    expect(utdrag.querySelector('mark')).toHaveTextContent('signert');
    // Raden har aldri filnavnene, så treffet står der også når korrespondansen er valgt.
    cleanup();
    render(Brevtraad, {
      brev: [r],
      spor: 'forhold',
      dokumentasjon: [],
      onles: () => {},
      vist: 'r1',
    });
    await fireEvent.click(screen.getByRole('button', { name: 'Finn i brevene' }));
    await fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'signert' } });
    expect(document.querySelector('[data-brev-id="r1"] .soekeutdrag mark')).toHaveTextContent(
      'signert'
    );
  });

  it('linja viser til registreringen tråden viser, ikke motpartens som står i den (OV-U132)', () => {
    const vist = brev('r2', 2, 'registrert', ['vederlag']);
    const iDen: Brevet = { ...brev('r3', 3, 'registrert', ['vederlag']), vistI: 'r2' };
    expect(brevForLinja([vist, iDen], 'vederlag', false)?.id).toBe('r2');
  });

  it('et brev med et krav som gjelder i et annet spor, står ikke som fulgt opp (U-5 i BF-44)', () => {
    const alle = [
      brev('b1', 1, 'krav', ['forhold', 'vederlag']),
      brev('b3', 3, 'krav', ['vederlag']),
    ];
    const spor = (krav: string[], gjeldende: string | null) => ({
      krav: krav.map((dokument) => ({ dokument })),
      gjeldendeKrav: gjeldende ? { dokument: gjeldende } : null,
      varsler: {},
      kravpostvarsler: [],
      tidligereVarsler: [],
    });
    const u = (forhold: string | null) =>
      ({
        spor: {
          forhold: spor(forhold ? [forhold] : [], forhold),
          vederlag: spor(['b1', 'b3'], 'b3'),
          frist: spor([], null),
        },
        bortfalt: { forhold: spor([], null), vederlag: spor([], null), frist: spor([], null) },
        bortfall: {},
      }) as unknown as Utledning;
    expect(oppfoelgingene(u('b1'), alle).has('b1')).toBe(false);
    // Kontrollsaken: uten påberopelsen i brevet er brev 1 oppdatert i brev 3.
    expect(oppfoelgingene(u(null), alle).get('b1')?.nummer).toBe(3);
  });
});

describe('«Tilknyttede krav» med lagene i svaret (D1 A 24.11 i #2248)', () => {
  async function forholdet(forloep: string, punkt: string) {
    const demosak = lagDemosak(finnForloep(forloep)!, punkt, 'TE');
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'TE',
      hent: demosak.hent,
      send: demosak.send,
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor: 'forhold' });
    await aapneTilknyttede();
    const kortet = await screen.findByRole('region', { name: 'Tilknyttede krav' });
    return (spor: string) =>
      within(kortet)
        .getByRole('heading', { name: spor })
        .closest('li')!
        .textContent!.replace(/\s+/g, ' ');
  }

  it('fristen står med det første laget for alle fristene og de andre lagene per frist med vilkåret i kortform, som på siden for fristen (BF-45 U-4, #2240)', async () => {
    const kravet = await forholdet('BF-45', 'te-har-mottatt-svaret');
    const tekst = kravet('Fristforlengelse');
    // Byggherren avslår prinsipalt for alle fristene etter innsigelsen om varselet etter punkt 33.4,
    // og godkjenner subsidiært og videre subsidiært dager per frist (startjournalen i BF-45).
    expect(tekst).toContain('Byggherren brev 4 For alle fristene 0 dager');
    expect(tekst).toContain(
      'Frist 2 Overtakelse Hvis varselet kom i tide 8 dager' +
        'Hvis også kravet ble spesifisert i tide 14 dager'
    );
    expect(tekst).not.toMatch(/subsidiært/);
  });

  it('vederlaget står med det første laget på linja med byggherren og de andre lagene med vilkåret i kortform, med punktet for varselet (BF-44 U-2)', async () => {
    const kravet = await forholdet('BF-44', 'te-har-mottatt-svaret');
    const tekst = kravet('Vederlagsjustering');
    expect(tekst).toContain(
      'Byggherren brev 4 0 kr ' +
        'Hvis varselet etter punkt 34.1.2 kom i tide 110 000 kr' +
        'Hvis også varselet etter punkt 34.1.3 kom i tide 130 000 kr'
    );
    expect(tekst).not.toMatch(/subsidiært/);
  });
});

describe('Et krav i vederlaget eller fristen i brevtråden på siden for forholdet (#2860)', () => {
  /**
   * BF-04 der byggherren har avslått forholdet og fått kravet om vederlagsjustering. `fristkrav`
   * legger til et krav om fristforlengelse fra totalentreprenøren.
   */
  async function forholdet(part: 'TE' | 'BH', fristkrav = false) {
    const demosak = lagDemosak(finnForloep('BF-04')!, 'bh-har-mottatt-vederlagskravet', part);
    const journal = fristkrav
      ? skrevet(demosak.journal(), 'TE', {
          type: 'krav',
          spor: 'frist',
          innhold: { frister: [{ navn: 'Sluttfristen', dager: 10 }] },
          utdypning: 'Tegningene forsinket arbeidet.',
        })
      : demosak.journal();
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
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
        merking: MERKING,
      }),
      send: demosak.send,
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor: 'forhold' });
    await screen.findByRole('list', { name: 'Brevene i saken, nyeste først' });
  }
  const lenken = (navn: string) => traad().queryAllByRole('button', { name: navn });

  it('byggherren får lenken til siden for vederlagsjusteringen ved det ubesvarte kravet, og lenken åpner siden der svaret sendes, med fokus på overskriften (WCAG 2.4.3)', async () => {
    await forholdet('BH');
    const [lenke, ...flere] = lenken('Gå til siden for vederlagsjusteringen');
    expect(flere).toHaveLength(0);
    expect(lenke.closest('li')!.textContent).toMatch(/Krav om vederlagsjustering/);
    await fireEvent.click(lenke);
    expect(await screen.findByRole('button', { name: 'Svar på kravet' })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Gå til siden for vederlagsjusteringen' })
    ).toBeNull();
    await waitFor(() => expect(document.activeElement?.tagName).toBe('H2'));
    expect(document.activeElement).toBe(document.querySelector('h2[tabindex="-1"]'));
  });

  it('kravet om fristforlengelse får sin egen lenke ved sitt brev', async () => {
    await forholdet('BH', true);
    const [frist] = lenken('Gå til siden for kravet om fristforlengelse');
    const [vederlag] = lenken('Gå til siden for vederlagsjusteringen');
    expect(frist.closest('li')).not.toBe(vederlag.closest('li'));
    expect(frist.closest('li')!.textContent).toMatch(/Krav om fristforlengelse/);
  });

  it('kontrollsak: totalentreprenøren, som ikke skal svare på sitt eget krav, får ingen lenke', async () => {
    await forholdet('TE', true);
    expect(lenken('Gå til siden for vederlagsjusteringen')).toHaveLength(0);
    expect(lenken('Gå til siden for kravet om fristforlengelse')).toHaveLength(0);
  });
});
