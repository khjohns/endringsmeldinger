/**
 * Varselet i skjemaene for vederlaget og fristen, med kjernen i minnet: datoene ved spørsmålet om
 * varselet i byggherrens svar (#3284, #3375) og i totalentreprenørens krav (#3429), og varselet etter
 * punkt 34.1.2 i totalentreprenørens krav når saken gjelder en endring (#3298).
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import type { Journalrad, Part } from '#kjerne/typer.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import {
  MERKING,
  SAK,
  linje,
  medGrunnlag,
  opprettet,
  skrevet,
} from '#lib/kjernesak/__tests__/provejournal.ts';
import type { TilBrevkontrollen } from '#lib/components/varden/Brevkontroll.svelte';
import Forholdssvar from '#lib/components/varden/Forholdssvar.svelte';
import Fristkrav from '#lib/components/varden/Fristkrav.svelte';
import Fristsvar from '#lib/components/varden/Fristsvar.svelte';
import Vederlagskrav from '#lib/components/varden/Vederlagskrav.svelte';
import Vederlagssvar from '#lib/components/varden/Vederlagssvar.svelte';
import { utkastgrensen } from './utkastgrensen.ts';

afterEach(cleanup);

async function saken(journal: Journalrad[], part: Part) {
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
      merking: MERKING,
    }),
    lastOppVedlegg: async (_, fil) => ({
      vedlegg_id: '0a1b2c3d-0000-4000-8000-000000000001',
      filnavn: fil.name,
      innhold_sha256: 'a'.repeat(64),
      stoerrelse: 1,
    }),
  });
  await kjernesak.last();
  return kjernesak;
}

/** Varselet eller kravet i `kommando`, sendt utenfor løsningen og lagt til som en e-post. */
function lagtTil(journal: Journalrad[], kommando: Record<string, unknown>, sendt: string) {
  const vedlegg = `v-${journal.length}`;
  return skrevet(
    journal,
    'TE',
    {
      ...kommando,
      korrespondansetype: 'e_post',
      beskrivelse: 'Varsel',
      sendt,
      dokumentasjon: [vedlegg],
    },
    new Map([
      [
        vedlegg,
        {
          vedlegg_id: vedlegg,
          filnavn: 'varsel.eml',
          innhold_sha256: `${journal.length}`.padStart(64, '0'),
        },
      ],
    ])
  );
}

const varslet = (journal: Journalrad[], hjemmel: '33.4' | '34.1.2', sendt = '2026-10-05') =>
  lagtTil(journal, { type: 'varsel', varsler: [{ hjemmel }] }, sendt);

const datorader = () =>
  [...document.querySelectorAll('.datorader .rad')].map((r) =>
    r.textContent!.replace(/\s+/g, ' ').trim()
  );

const svikt = skrevet([opprettet], 'TE', {
  type: 'krav',
  spor: 'forhold',
  innhold: {
    hovedkategori: 'svikt',
    underkategori: 'grunnforhold',
    klar_over_forholdet: '2026-10-01',
  },
  utdypning: 'Leire der rapporten sa fjell.',
});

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
    expect.stringMatching(/^Varslet 5\. oktober 2026.*e-post/),
    expect.stringMatching(/^Kravet sendt .*brev 2$/),
    expect.stringMatching(/^Tid til varselet 4 kalenderdager$/),
  ];

  it('et eget varsel står som «Varslet» med datoen totalentreprenøren har oppgitt, og kravet har sin egen rad (VS-U86 punkt 7, 8 og 10, LV-U62)', async () => {
    expect(await radene(krevet(varslet(svikt, hjemmel), spor))).toEqual(VARSELET_OG_KRAVET);
  });

  it('et eget varsel lagt til etter kravet og sendt før det, står som «Varslet» (VS-U86 punkt 10, OV-U102)', async () => {
    expect(await radene(varslet(krevet(svikt, spor), hjemmel))).toEqual(VARSELET_OG_KRAVET);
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
      grense: utkastgrensen(kjernesak),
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
    expect(delen.getByText(/^Gitt i .*e-post/)).toBeInTheDocument();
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

  /** Påberopelsen sendt 2. oktober og lagt til, med datoen 29. september. */
  const paaberopt = (felt: Felt) =>
    lagtTil(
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
    journal: Journalrad[],
    svaretSendt: string | null = null
  ) {
    const kjernesak = await saken(journal, 'BH');
    render(skjema as typeof Fristsvar, {
      kjernesak,
      u: kjernesak.utledning!,
      onbrevkontroll: () => {},
      onforkast: () => {},
      lagtTil: svaretSendt
        ? {
            type: 'e_post',
            sendemaate: null,
            dato: svaretSendt,
            vedlegg: [],
            beskrivelse: 'Svar til totalentreprenøren',
          }
        : null,
    });
    return datorader();
  }

  describe('i svaret på påberopelsen', () => {
    const sak = paaberopt('paalegg_mottatt');
    const FOER = [
      expect.stringMatching(/^Pålegget mottatt 29\. september 2026 oppgitt av .*2\. oktober 2026$/),
      expect.stringMatching(/^Varslet 2\. oktober 2026/),
      'Tid brukt 3 kalenderdager',
    ];
    const ETTER = [
      'Pålegget mottatt 24. september 2026 oppgitt av totalentreprenøren i brev 1',
      expect.stringMatching(/^Varslet 2\. oktober 2026/),
      'Tid brukt 8 kalenderdager',
    ];

    it('datoen etter korrigeringen står, med brevet den står i, og dagene regnes fra den (MM-U59 punkt 10)', async () => {
      expect(await radene(Forholdssvar, korrigert(sak, 'paalegg_mottatt'))).toEqual(ETTER);
    });

    it('et svar lagt til viser datoen som gjaldt dagen svaret ble sendt (OV-U98, G-10 i BF-52)', async () => {
      const journal = korrigert(sak, 'paalegg_mottatt');
      expect(await radene(Forholdssvar, journal, '2026-10-15')).toEqual(FOER);
      cleanup();
      expect(await radene(Forholdssvar, journal, '2026-10-16')).toEqual(ETTER);
    });

    it('kontrollsak: uten korrigeringen står datoen fra påberopelsen', async () => {
      expect(await radene(Forholdssvar, sak)).toEqual(FOER);
    });
  });

  it.each([
    ['fristkravet', 'frist', Fristsvar],
    ['vederlagskravet', 'vederlag', Vederlagssvar],
  ] as const)(
    'et svar på %s lagt til viser når totalentreprenøren ble klar over forholdet slik det var oppgitt dagen svaret ble sendt (OV-U98, G-10 i BF-52)',
    async (_, spor, skjema) => {
      const innhold =
        spor === 'frist'
          ? { frister: [{ navn: 'Sluttfristen', dager: 10 }] }
          : { kravposter: [{ beskrivelse: 'Pumping', oppgjoersform: 'tilbud', beloep: 100_000 }] };
      const krav = lagtTil(
        paaberopt('klar_over_forholdet'),
        { type: 'krav', spor, innhold },
        '2026-10-05'
      );
      const journal = korrigert(krav, 'klar_over_forholdet');
      expect((await radene(skjema, journal, '2026-10-15'))[0]).toMatch(
        /^Klar over forholdet 29\. september 2026 oppgitt av .*2\. oktober 2026$/
      );
      cleanup();
      const rettet =
        'Klar over forholdet 24. september 2026 oppgitt av totalentreprenøren i brev 1';
      expect((await radene(skjema, journal, '2026-10-16'))[0]).toBe(rettet);
      cleanup();
      expect((await radene(skjema, journal))[0]).toBe(rettet);
    }
  );
});

describe('varselet i totalentreprenørens krav er det kjernen regner med (#3429)', () => {
  const rettet = (journal: Journalrad[], gjelder: string, dato: string) =>
    skrevet(journal, 'TE', { type: 'retting', gjelder, dato });

  describe('kravet om fristforlengelse', () => {
    const KRAVET = {
      type: 'krav',
      spor: 'frist',
      innhold: { frister: [{ navn: 'Sluttfristen', dager: 10 }] },
    };
    const kravetFoerst = varslet(lagtTil(svikt, KRAVET, '2026-10-02'), '33.4', '2026-10-07');
    const frist = (journal: Journalrad[]) => utledJournal(journal, KJERNE).spor.frist;

    async function skjemaet(journal: Journalrad[]) {
      const kjernesak = await saken(journal, 'TE');
      const rettes: string[] = [];
      render(Fristkrav, {
        kjernesak,
        grense: utkastgrensen(kjernesak),
        u: kjernesak.utledning!,
        onbrevkontroll: () => {},
        onforkast: () => {},
        onregistrert: () => {},
        onrett: (gjelder: string) => rettes.push(gjelder),
      });
      return rettes;
    }
    const rettDatoen = () =>
      fireEvent.click(screen.getByRole('button', { name: 'Rett datoen i et eget brev' }));

    it('kravet sendt 2. oktober er varselet når varselet etter punkt 33.4 er fra 7. oktober, og «Rett datoen» gjelder kravet (VS-U20, OV-U102)', async () => {
      const rettes = await skjemaet(kravetFoerst);
      expect(datorader()[1]).toMatch(
        /^Varslet 2\. oktober 2026 totalentreprenørens e-post av 2\. oktober/
      );
      await rettDatoen();
      expect(rettes).toEqual([frist(kravetFoerst).krav[0]!.id]);
    });

    it('etter en retting av datoen for varselet til en dag før kravet er det varselet, og raden viser brevet med rettingen (MM-U63)', async () => {
      const varselet = frist(kravetFoerst).varsler['33.4']!.id;
      const rettes = await skjemaet(rettet(kravetFoerst, varselet, '2026-10-01'));
      expect(datorader()[1]).toMatch(/^Varslet 1\. oktober 2026 rettet i brev \d$/);
      await rettDatoen();
      expect(rettes).toEqual([varselet]);
    });

    it('kontrollsak: varselet fra 1. oktober er varselet når kravet er fra 2. oktober', async () => {
      const journal = varslet(lagtTil(svikt, KRAVET, '2026-10-02'), '33.4', '2026-10-01');
      const rettes = await skjemaet(journal);
      expect(datorader()[1]).toMatch(
        /^Varslet 1\. oktober 2026 totalentreprenørens e-post av 1\. oktober/
      );
      await rettDatoen();
      expect(rettes).toEqual([frist(journal).varsler['33.4']!.id]);
    });
  });

  describe('det første kravet om vederlagsjustering i en sak om svikt', () => {
    const regningsvarsel = (journal: Journalrad[], sendt: string) =>
      lagtTil(
        journal,
        { type: 'varsel', varsler: [{ hjemmel: '34.4', arbeid: 'Pumping' }] },
        sendt
      );
    async function aapne(journal: Journalrad[]) {
      const kjernesak = await saken(journal, 'TE');
      render(Vederlagskrav, {
        kjernesak,
        grense: utkastgrensen(kjernesak),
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
        ...screen.getByRole('heading', { name: navn }).closest('li')!.querySelectorAll('.brevet p'),
      ].map((p) => p.textContent!.trim());

    it('varselet etter punkt 34.4 er varselet også når et eget varsel etter punkt 34.1.2 er sendt senere, og datoen er dets (VS-U98)', async () => {
      const journal = varslet(regningsvarsel(svikt, '2026-10-03'), '34.1.2', '2026-10-07');
      expect(await raden(journal)).toEqual([
        expect.stringMatching(/^Gitt i totalentreprenørens e-post av 3\. oktober/),
        'Sendt 3. oktober 2026 (datoen er oppgitt).',
      ]);
    });

    it('datoen står også når saken bare har varselet etter punkt 34.4 (VS-U98)', async () => {
      expect(await raden(regningsvarsel(svikt, '2026-10-03'))).toEqual([
        expect.stringMatching(/^Gitt i totalentreprenørens e-post av 3\. oktober/),
        'Sendt 3. oktober 2026 (datoen er oppgitt).',
      ]);
    });

    it('er datoen for varselet etter punkt 34.4 rettet, står den rettede datoen med brevet (MM-U63)', async () => {
      const foer = regningsvarsel(svikt, '2026-10-03');
      const varselet = utledJournal(foer, KJERNE).spor.vederlag.kravpostvarsler[0]!.id;
      const journal = varslet(rettet(foer, varselet, '2026-10-04'), '34.1.2', '2026-10-07');
      expect((await raden(journal))[1]).toMatch(
        /^Datoen for varselet er 4\. oktober 2026, rettet i brev \d\.$/
      );
    });

    it('kontrollsak: er det egne varselet etter punkt 34.1.2 sendt først, står brevet og datoen for det', async () => {
      const journal = regningsvarsel(varslet(svikt, '34.1.2', '2026-10-03'), '2026-10-07');
      expect(await raden(journal)).toEqual([
        expect.stringMatching(/^Gitt i totalentreprenørens e-post av 3\. oktober/),
        'Sendt 3. oktober 2026 (datoen er oppgitt).',
      ]);
    });

    const SAKENE = [
      ['svikt', svikt],
      ['endring', medGrunnlag],
    ] as const;

    it.each(SAKENE)(
      'datoen for det særskilte varselet står også etter at den særskilte posten er lagt til, i en sak om %s (U-3 i BF-51)',
      async (_, sak) => {
        await aapne(
          lagtTil(sak, { type: 'varsel', varsler: [{ hjemmel: '34.1.3' }] }, '2026-10-03')
        );
        const datoen = 'Sendt 3. oktober 2026 (datoen er oppgitt).';
        expect(linjene('Varsel om særskilt vederlagsjustering')).toContain(datoen);
        await fireEvent.click(
          screen.getByRole('button', { name: 'Legg til særskilt vederlagsjustering' })
        );
        expect(linjene('Varsel om særskilt vederlagsjustering')).toContain(datoen);
      }
    );

    it.each(SAKENE)(
      'velger totalentreprenøren varselet for en kravpost, står den rettede datoen ved posten, i en sak om %s (U-3 i BF-51, MM-U63)',
      async (_, sak) => {
        const foer = regningsvarsel(sak, '2026-10-03');
        const varselet = utledJournal(foer, KJERNE).spor.vederlag.kravpostvarsler[0]!.id;
        await aapne(rettet(foer, varselet, '2026-10-02'));
        const datoen = expect.stringMatching(
          /^Datoen for varselet er 2\. oktober 2026, rettet i brev \d\.$/
        );
        const navnet = 'Varsel før regningsarbeidet settes i gang';
        expect(linjene(navnet)).toContainEqual(datoen);
        await fireEvent.input(screen.getByLabelText('Beskrivelse av posten'), {
          target: { value: 'Pumping' },
        });
        await fireEvent.click(screen.getByRole('radio', { name: /^Regningsarbeid/ }));
        await fireEvent.click(screen.getByRole('radio', { name: /e-post av 3\. oktober/ }));
        expect(linjene(navnet)).toContainEqual(datoen);
      }
    );

    /** Kravpost P1 med regningsarbeid, og varselet for den gitt i et møtereferat med datoen. */
    async function regningsarbeidVarslet(datoen: string) {
      await fireEvent.input(screen.getByLabelText('Beskrivelse av posten'), {
        target: { value: 'Pumping' },
      });
      await fireEvent.click(screen.getByRole('radio', { name: /^Regningsarbeid/ }));
      const raden = screen
        .getByRole('heading', { name: 'Varsel før regningsarbeidet settes i gang' })
        .closest('li')!;
      await fireEvent.click(within(raden).getByRole('button', { name: 'Varselet er gitt før' }));
      await fireEvent.click(screen.getByRole('radio', { name: 'Møtereferat' }));
      await fireEvent.input(screen.getByLabelText('Datoen det ble sendt'), {
        target: { value: datoen },
      });
      await fireEvent.change(document.querySelector('input[type=file]')!, {
        target: { files: [new File(['x'], 'referat.pdf', { type: 'application/pdf' })] },
      });
      await screen.findByText('referat.pdf');
      await waitFor(() => expect(screen.queryByText(/^Laster opp/)).toBeNull());
    }

    it('oppgir totalentreprenøren et tidligere varsel etter punkt 34.4 i kravet, er det varselet på raden, også når saken har et eget varsel (VS-U98)', async () => {
      await aapne(varslet(svikt, '34.1.2', '2026-10-07'));
      await regningsarbeidVarslet('2026-10-03');
      expect(linjene('Varsel om vederlagsjustering')).toEqual([
        'Gitt i møtereferatet av 3. oktober 2026.',
        'Varselet for P1 regnes også som varsel om vederlagsjustering.',
      ]);
    });

    it('kontrollsak: er dokumentet oppgitt i kravet senere enn det egne varselet, står det egne varselet (VS-U98)', async () => {
      await aapne(varslet(svikt, '34.1.2', '2026-10-07'));
      await regningsarbeidVarslet('2026-10-08');
      expect(linjene('Varsel om vederlagsjustering')).toEqual([
        expect.stringMatching(/^Gitt i totalentreprenørens e-post av 7\. oktober/),
        'Sendt 7. oktober 2026 (datoen er oppgitt).',
      ]);
    });
  });
});
