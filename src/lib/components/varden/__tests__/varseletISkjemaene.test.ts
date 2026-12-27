/**
 * Varselet i skjemaene for vederlaget og fristen, med kjernen i minnet: datoene ved spørsmålet om
 * varselet i byggherrens svar (#3284, #3375) og i totalentreprenørens krav (#3429), og varselet etter
 * punkt 34.1.2 i totalentreprenørens krav når saken gjelder en endring (#3298).
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import type { Journalrad } from '#kjerne/typer.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { medGrunnlag, opprettet, skrevet } from '#lib/kjernesak/__tests__/provejournal.ts';
import type { TilBrevkontrollen } from '#lib/components/varden/Brevkontroll.svelte';
import Forholdssvar from '#lib/components/varden/Forholdssvar.svelte';
import Fristkrav from '#lib/components/varden/Fristkrav.svelte';
import Fristsvar from '#lib/components/varden/Fristsvar.svelte';
import Vederlagskrav from '#lib/components/varden/Vederlagskrav.svelte';
import Vederlagssvar from '#lib/components/varden/Vederlagssvar.svelte';
import { datorader, sendtDen, saken, varslet } from './skjemasak.ts';

afterEach(cleanup);

const svikt = sendtDen(
  [opprettet],
  {
    type: 'krav',
    spor: 'forhold',
    innhold: {
      hovedkategori: 'svikt',
      underkategori: 'grunnforhold',
      klar_over_forholdet: '2026-10-01',
    },
    utdypning: 'Leire der rapporten sa fjell.',
  },
  '2026-10-01'
);

/** Kravet, eller en ny versjon av det når sporet har et krav. */
function krevet(journal: Journalrad[], spor: 'vederlag' | 'frist'): Journalrad[] {
  const foer = utledJournal(journal, KJERNE).spor[spor].gjeldendeKrav;
  const id = foer && spor === 'vederlag' ? { id: kravposterI(foer)[0]!.id } : {};
  const mengde = foer ? 2 : 1;
  return skrevet(journal, 'TE', {
    type: 'krav',
    spor,
    innhold:
      spor === 'vederlag'
        ? {
            kravposter: [
              { ...id, beskrivelse: 'Pumping', oppgjoersform: 'tilbud', beloep: mengde * 100_000 },
            ],
          }
        : { frister: [{ navn: 'Sluttfristen', dager: mengde * 10 }] },
    utdypning: 'Pumpingen tar tid.',
  });
}

describe.each([
  ['vederlagskravet', 'vederlag', '34.1.2'],
  ['fristkravet', 'frist', '33.4'],
] as const)('datoene ved varselet i svaret på %s (#3284)', (_, spor, hjemmel) => {
  async function radene(journal: Journalrad[]) {
    const kjernesak = await saken(journal, 'BH');
    const props = {
      kjernesak,
      u: kjernesak.utledning!,
      onbrevkontroll: () => {},
      onforkast: () => {},
    };
    if (spor === 'frist') render(Fristsvar, props);
    else render(Vederlagssvar, props);
    return datorader();
  }

  const VARSELET_OG_KRAVET = [
    expect.stringMatching(/^Klar over forholdet 1\. oktober 2026/),
    expect.stringMatching(/^Varslet 5\. oktober 2026 brev 2$/),
    expect.stringMatching(/^Kravet sendt .*brev 3$/),
    expect.stringMatching(/^Tid til varselet 4 kalenderdager$/),
  ];

  it('et eget varsel står som «Varslet» med datoen det ble sendt, og kravet har sin egen rad (VS-U86 punkt 7, 8 og 10, LV-U62)', async () => {
    expect(await radene(krevet(varslet(svikt, hjemmel), spor))).toEqual(VARSELET_OG_KRAVET);
  });

  it('gjelder svaret en ny kravversjon, er den første versjonen varselet (VS-U86 punkt 7 og 8)', async () => {
    expect(await radene(krevet(krevet(svikt, spor), spor))).toEqual([
      expect.stringMatching(/^Klar over forholdet /),
      expect.stringMatching(/^Varslet .*brev 2$/),
      expect.stringMatching(/^Kravet sendt .*brev 3$/),
      expect.stringMatching(/^Tid til varselet \d+ kalenderdager$/),
    ]);
  });

  it('kontrollsak: er kravet varselet, har det én rad', async () => {
    expect(await radene(krevet(svikt, spor))).toEqual([
      expect.stringMatching(/^Klar over forholdet /),
      expect.stringMatching(spor === 'frist' ? /^Kravet sendt .*brev 2$/ : /^Varslet .*brev 2$/),
      expect.stringMatching(
        spor === 'frist' ? /^Tid til kravet \d+ kalenderdager$/ : /^Tid brukt \d+ kalenderdager$/
      ),
    ]);
  });
});

describe('varselet etter punkt 34.1.2 i kravet om vederlagsjustering når saken gjelder en endring (#3298)', () => {
  async function kravskjemaet(journal: Journalrad[]) {
    const kjernesak = await saken(journal, 'TE');
    const sendt: TilBrevkontrollen[] = [];
    render(Vederlagskrav, {
      kjernesak,
      u: kjernesak.utledning!,
      onbrevkontroll: (k: TilBrevkontrollen) => sendt.push(k),
      onforkast: () => {},
    });
    return sendt;
  }
  const skriv = (navn: string, value: string) =>
    fireEvent.input(screen.getByLabelText(navn, { exact: true }), { target: { value } });
  const varslene = () => screen.queryByRole('region', { name: 'Varslene' });
  const panelet = () => within(screen.getByRole('region', { name: 'Punktene i brevet' }));
  const VEDERLAGET = 'Varsel om vederlagsjustering';

  it('med en kravpost med fast sum er det ingen varsler, og delen og punktet i panelet står ikke (OV-U15)', async () => {
    const sendt = await kravskjemaet(medGrunnlag);
    expect(varslene()).toBeNull();
    expect(panelet().queryByText('Varslene')).toBeNull();
    await skriv('Beskrivelse av posten', 'Omlegging av rør');
    await fireEvent.click(screen.getByRole('radio', { name: /^Fast sum/ }));
    await skriv('Beløpet du krever', '210 000');
    await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
    expect(varslene()).toBeNull();
    await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
    expect(sendt).toHaveLength(1);
    expect(JSON.stringify(sendt[0]!.kommando)).not.toContain('34.1.2');
  });

  it('med regningsarbeid har delen bare varselet for kravposten, og tellingen har bare det (VS-U87)', async () => {
    await kravskjemaet(medGrunnlag);
    await skriv('Beskrivelse av posten', 'Omlegging av rør');
    await fireEvent.click(screen.getByRole('radio', { name: /^Regningsarbeid/ }));
    const delen = within(varslene()!);
    expect(delen.getByText('Varsel før regningsarbeidet settes i gang')).toBeInTheDocument();
    expect(delen.queryByText(VEDERLAGET)).toBeNull();
    expect(delen.getAllByText(/^1 varsel · 1 gis i dette brevet$/).length).toBeGreaterThan(0);
  });

  it('har saken et eget varsel etter punkt 34.1.2, står raden med brevet det er gitt i', async () => {
    await kravskjemaet(varslet(medGrunnlag, '34.1.2'));
    const delen = within(varslene()!);
    expect(delen.getByRole('heading', { name: VEDERLAGET })).toBeInTheDocument();
    expect(delen.getByText('Gitt i brev 2.')).toBeInTheDocument();
    expect(delen.queryByText('Gis i dette brevet.')).toBeNull();
    expect(delen.queryByRole('button', { name: 'Varselet er gitt før' })).toBeNull();
  });

  it('en ny kravversjon viser ikke det første kravet som varselet', async () => {
    await kravskjemaet(krevet(medGrunnlag, 'vederlag'));
    expect(varslene()).toBeNull();
  });

  it('kontrollsak: ved svikt gis varselet i brevet (OV-U15)', async () => {
    await kravskjemaet(svikt);
    const delen = within(varslene()!);
    expect(delen.getByRole('heading', { name: VEDERLAGET })).toBeInTheDocument();
    expect(delen.getByText('Gis i dette brevet.')).toBeInTheDocument();
    expect(panelet().getByRole('link', { name: 'Varslene' })).toBeInTheDocument();
  });
});

describe('datoen totalentreprenøren har korrigert, i byggherrens svar (#3375)', () => {
  const PAABEROPELSEN = {
    paalegg_mottatt: { hovedkategori: 'endring', underkategori: 'irregulaer_endring' },
    klar_over_forholdet: { hovedkategori: 'svikt', underkategori: 'grunnforhold' },
  } as const;
  type Felt = keyof typeof PAABEROPELSEN;

  /** Påberopelsen sendt 2. oktober, med datoen 29. september. */
  const paaberopt = (felt: Felt) =>
    sendtDen(
      [opprettet],
      { type: 'krav', spor: 'forhold', innhold: { ...PAABEROPELSEN[felt], [felt]: '2026-09-29' } },
      '2026-10-02'
    );
  /** Brevet fra 16. oktober der totalentreprenøren korrigerer datoen til 24. september. */
  const korrigert = (journal: Journalrad[], felt: Felt) =>
    skrevet(journal, 'TE', {
      type: 'korrigering',
      gjelder: utledJournal(journal, KJERNE).spor.forhold.gjeldendeKrav!.id,
      [felt]: '2026-09-24',
    });

  async function radene(
    skjema: typeof Forholdssvar | typeof Fristsvar | typeof Vederlagssvar,
    journal: Journalrad[]
  ) {
    const kjernesak = await saken(journal, 'BH');
    render(skjema as typeof Fristsvar, {
      kjernesak,
      u: kjernesak.utledning!,
      onbrevkontroll: () => {},
      onforkast: () => {},
    });
    return datorader();
  }

  describe('i svaret på påberopelsen', () => {
    const sak = paaberopt('paalegg_mottatt');
    const FOER = [
      expect.stringMatching(
        /^Pålegget mottatt 29\. september 2026 oppgitt av totalentreprenøren i brev 1$/
      ),
      expect.stringMatching(/^Varslet 2\. oktober 2026/),
      'Tid brukt 3 kalenderdager',
    ];
    const ETTER = [
      'Pålegget mottatt 24. september 2026 oppgitt av totalentreprenøren i brev 2',
      expect.stringMatching(/^Varslet 2\. oktober 2026/),
      'Tid brukt 8 kalenderdager',
    ];

    it('datoen etter korrigeringen står, med brevet den står i, og dagene regnes fra den (MM-U59 punkt 10)', async () => {
      expect(await radene(Forholdssvar, korrigert(sak, 'paalegg_mottatt'))).toEqual(ETTER);
    });

    it('kontrollsak: uten korrigeringen står datoen fra påberopelsen', async () => {
      expect(await radene(Forholdssvar, sak)).toEqual(FOER);
    });
  });
});

describe('varselet i totalentreprenørens krav er det kjernen regner med (#3429)', () => {
  describe('kravet om fristforlengelse', () => {
    const KRAVET = {
      type: 'krav',
      spor: 'frist',
      innhold: { frister: [{ navn: 'Sluttfristen', dager: 10 }] },
    };

    async function skjemaet(journal: Journalrad[]) {
      const kjernesak = await saken(journal, 'TE');
      render(Fristkrav, {
        kjernesak,
        u: kjernesak.utledning!,
        onbrevkontroll: () => {},
        onforkast: () => {},
      });
    }
    it('varselet fra 1. oktober er varselet når kravet er fra 2. oktober', async () => {
      const journal = sendtDen(varslet(svikt, '33.4', '2026-10-01'), KRAVET, '2026-10-02');
      await skjemaet(journal);
      expect(datorader()[1]).toMatch(/^Varslet 1\. oktober 2026 brev 2$/);
    });
  });

  describe('det første kravet om vederlagsjustering i en sak om svikt', () => {
    const regningsvarsel = (journal: Journalrad[], sendt: string) =>
      sendtDen(
        journal,
        { type: 'send_varsel', varsler: [{ hjemmel: '34.4', arbeid: 'Pumping' }] },
        sendt
      );
    async function aapne(journal: Journalrad[]) {
      const kjernesak = await saken(journal, 'TE');
      render(Vederlagskrav, {
        kjernesak,
        u: kjernesak.utledning!,
        onbrevkontroll: () => {},
        onforkast: () => {},
      });
    }
    async function raden(journal: Journalrad[]) {
      await aapne(journal);
      return linjene('Varsel om vederlagsjustering');
    }
    const linjene = (navn: string) =>
      [
        ...screen
          .getAllByRole('heading', { name: navn })
          .flatMap((h) => [...h.closest('li')!.querySelectorAll('.brevet p')]),
      ].map((p) => p.textContent!.trim());

    it('det egne varselet etter punkt 34.1.2 er varselet også når et varsel etter punkt 34.4 er sendt før, og datoen er dets (VS-U146 punkt 8)', async () => {
      const journal = varslet(regningsvarsel(svikt, '2026-10-03'), '34.1.2', '2026-10-07');
      expect(await raden(journal)).toEqual(['Gitt i brev 3.', 'Sendt 7. oktober 2026.']);
    });

    it('har saken bare varselet etter punkt 34.4, gis varselet i brevet til totalentreprenøren viser til det andre, og da står datoen for det (VS-U146 punkt 9, VS-U164)', async () => {
      const raden34 = await raden(regningsvarsel(svikt, '2026-10-03'));
      expect(raden34[0]).toBe('Gis i dette brevet.');
      expect(raden34).not.toContain('Sendt 3. oktober 2026.');
      await fireEvent.click(screen.getByRole('button', { name: 'Varselet er gitt før' }));
      await fireEvent.click(screen.getByRole('checkbox', { name: /brev 2/i }));
      expect(linjene('Varsel om vederlagsjustering')).toEqual([
        'Gitt i brev 2.',
        'Sendt 3. oktober 2026.',
      ]);
    });

    it('kontrollsak: er det egne varselet etter punkt 34.1.2 sendt først, står brevet og datoen for det', async () => {
      const journal = regningsvarsel(varslet(svikt, '34.1.2', '2026-10-03'), '2026-10-07');
      expect(await raden(journal)).toEqual(['Gitt i brev 2.', 'Sendt 3. oktober 2026.']);
    });

    const SAKENE = [
      ['svikt', svikt],
      ['endring', medGrunnlag],
    ] as const;

    it.each(SAKENE)(
      'datoen for det særskilte varselet står også etter at den særskilte posten er lagt til, i en sak om %s (U-3 i BF-51)',
      async (_, sak) => {
        await aapne(
          sendtDen(
            sak,
            { type: 'send_varsel', varsler: [{ hjemmel: '34.1.3', gjelder: 'Pumping' }] },
            '2026-10-03'
          )
        );
        const datoen = 'Sendt 3. oktober 2026.';
        expect(linjene('Varsel om særskilt vederlagsjustering')).toContain(datoen);
        await fireEvent.click(
          screen.getByRole('button', { name: 'Legg til særskilt vederlagsjustering' })
        );
        const varselet = 'Varsel om særskilt vederlagsjustering';
        expect(linjene(varselet)).toContain(datoen);
        await fireEvent.click(screen.getByRole('checkbox', { name: /brev 2/i }));
        expect(screen.queryByText('Ingen kravpost viser til det')).toBeNull();
        expect(linjene(varselet).slice(0, 2)).toEqual(['Gitt i brev 2.', datoen]);
      }
    );

    it.each(SAKENE)(
      'velger totalentreprenøren varselet for en kravpost, står datoen for det ved posten, i en sak om %s (U-3 i BF-51)',
      async (_, sak) => {
        await aapne(regningsvarsel(sak, '2026-10-03'));
        const datoen = 'Sendt 3. oktober 2026.';
        const navnet = 'Varsel før regningsarbeidet settes i gang';
        expect(linjene(navnet)).toContain(datoen);
        await fireEvent.input(screen.getByLabelText('Beskrivelse av posten'), {
          target: { value: 'Pumping' },
        });
        await fireEvent.click(screen.getByRole('radio', { name: /^Regningsarbeid/ }));
        await fireEvent.click(screen.getByRole('checkbox', { name: /brev 2/i }));
        expect(screen.queryByText('Ingen kravpost viser til det')).toBeNull();
        expect(linjene(navnet)).toEqual(['Gitt i brev 2.', datoen]);
      }
    );
  });
});
