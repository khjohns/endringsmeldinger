/**
 * Dokumentene i tråden (U-16 i BF-49, OV-U132 til OV-U134): den lukkede raden med hva partene har sagt og
 * avvikene, registreringene i høyre kolonne med «Rett registreringen» ved egen registrering, og
 * dokumentet lagt til på nytt. Og lista over det som ikke er sendt som brev, og det siden sier i
 * stedet for «ikke varslet» og «ikke besvart» (OV-U150 punkt 4).
 */
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import {
  medGrunnlag,
  medVederlag,
  opprettet,
  skrevet,
} from '#lib/kjernesak/__tests__/provejournal.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import type { Journalrad, Part, Spor } from '#kjerne/typer.ts';
import {
  BETEGNELSE,
  DOKUMENTENE,
  FORHOLDET,
  LEGG_TIL,
  VEDERLAGET,
} from '#lib/components/varden/tekster/index.ts';
import { medEposten, tekst, visSaken } from './dokumentsak.ts';
import { sendtDen } from './skjemasak.ts';
import { registrerOppsett } from './vardenOppsett.ts';

registrerOppsett();
afterEach(cleanup);

const TITTEL = 'E-posten om pelingen';
const krav = medVederlag.at(-1)!;
const SVARET = { avsender: 'BH', art: 'svar', spor: 'vederlag' } as const;
const KRAVET = { avsender: 'TE', art: 'krav', spor: 'vederlag' } as const;

const raden = (tittel: string) =>
  screen
    .getAllByRole('heading', { level: 4, name: new RegExp(`^${tittel}`) })
    .map((h) => h.closest('li')!);
const linjene = (rad: Element) => [...rad.querySelectorAll('.om')].map(tekst);
async function aapne(tittel: string, i = 0) {
  await fireEvent.click(
    within(raden(tittel)[i]!).getByRole('button', { name: new RegExp(`^${tittel}`) })
  );
  return within(await screen.findByRole('region', { name: `Registreringene av ${tittel}` }));
}
const vis = async (journal: Journalrad[], part: Part, spor: Spor = 'vederlag') => {
  const s = await visSaken(journal, part, spor);
  await screen.findByRole('heading', { level: 1 });
  return s;
};
/** Lista over det som ikke er sendt som brev, eller `null`. */
const lista = () => screen.queryByRole('region', { name: DOKUMENTENE.tittel });
const punktene = () => [...lista()!.querySelectorAll('.punkter > li')].map(tekst);

describe('svar på krav om fristforlengelse i dokumenter (VS-U97 E6, OV-U150 punkt 6, VS-U146 punkt 18)', () => {
  const punkt = { ...KRAVET, spor: 'frist' } as const;
  const medKrav = medEposten(medGrunnlag, 'TE', [punkt]);
  const id = medKrav.at(-1)!.event_id;
  const medSvar = medEposten(
    medKrav,
    'BH',
    [{ ...SVARET, spor: 'frist', svarer_paa: { hendelse: id, dato: '2026-10-05' } }],
    { sendt: '2026-10-09', beskrivelse: 'Svar om pelingen' }
  );

  it('byggherren kan svare på dokumentet i et innlegg selv om det ligger et nyere brev øverst', async () => {
    const nyere = sendtDen(
      medKrav,
      { type: 'innlegg', gjelder: id, tittel: 'Tegningene', utdypning: 'De er oppdatert.' },
      '2026-10-31'
    );
    await vis(nyere, 'BH', 'frist');
    await aapne(TITTEL);
    const rad = raden(TITTEL)[0]!;
    expect(tekst(rad)).toContain('punkt 33.7');
    await fireEvent.click(within(rad).getByRole('button', { name: /innlegg/i }));
    expect(screen.getByRole('combobox', { name: 'Brevet innlegget viser til' })).toHaveValue(id);
  });

  it('kravet i dokumentet er besvart: veiledningen står ikke, og byggherren kan fortsatt velge dokumentet i et innlegg (#3417)', async () => {
    await vis(medSvar, 'BH', 'frist');
    await aapne(TITTEL);
    expect(tekst(raden(TITTEL)[0])).not.toContain('punkt 33.7');
    expect(tekst(raden('Svar om pelingen')[0])).not.toContain('punkt 5');
    await fireEvent.click(screen.getByRole('button', { name: 'Send innlegg' }));
    const valget = screen.getByRole('combobox', { name: 'Brevet innlegget viser til' });
    await fireEvent.change(valget, { target: { value: id } });
    expect(valget).toHaveValue(id);
  });

  it('totalentreprenøren ser begge oppgitte datoer for svaret, datoen for kravet og snarveien til svaret', async () => {
    const svar = medSvar.at(-1)!.event_id;
    const begge = medEposten(
      medSvar,
      'TE',
      [{ ...SVARET, spor: 'frist', svarer_paa: { hendelse: id, dato: '2026-10-05' } }],
      { sendt: '2026-10-10', beskrivelse: 'Svar om pelingen', samme_korrespondanse: svar }
    );
    await vis(begge, 'TE', 'frist');
    await aapne('Svar om pelingen');
    const rad = raden('Svar om pelingen')[0]!;
    const veiledning = tekst(rad.querySelector('.melding'));
    expect(veiledning).toContain('5. oktober 2026');
    expect(veiledning).toMatch(/9\. oktober 2026 .*?ifølge byggherren/);
    expect(veiledning).toMatch(/10\. oktober 2026 .*?ifølge totalentreprenøren/);
    expect(veiledning).toContain('punkt 5');
    await fireEvent.click(within(rad).getByRole('button', { name: /innlegg/i }));
    expect(screen.getByRole('combobox', { name: 'Brevet innlegget viser til' })).toHaveValue(
      rad.dataset.brevId
    );
  });
});

describe('dokumentet i tråden', () => {
  it('raden og høyre kolonne viser begge partene når begge har sagt noe (OV-U150 punkt 2)', async () => {
    await vis(
      medEposten(medVederlag, 'BH', [
        KRAVET,
        { ...SVARET, svarer_paa: { hendelse: krav.event_id, dato: '2026-10-16' } },
      ]),
      'TE'
    );
    expect(linjene(raden(TITTEL)[0]!)[0]).toMatch(
      /^Krav og svar · e-post fra totalentreprenøren og byggherren, sendt 5\. oktober 2026/
    );
    const ark = await aapne(TITTEL);
    expect(ark.getAllByRole('list')[0]!.children).toHaveLength(2);
    expect([...ark.getAllByRole('list')[0]!.children].map(tekst)).toEqual([
      'Krav · vederlagsjustering, fra totalentreprenøren',
      'Svar · vederlagsjustering, fra byggherren svarer på brev 2',
    ]);
  });

  it('«Rett registreringen» åpner skjemaet utfylt for siden som la dokumentet til; kontrollsak: den andre siden får den ikke (OV-U17)', async () => {
    const journal = medEposten(medVederlag, 'TE', [KRAVET, SVARET]);
    await vis(journal, 'BH');
    await aapne(TITTEL);
    expect(screen.queryByRole('button', { name: /^Rett registreringen/ })).toBeNull();
    cleanup();
    const { tilServeren } = await vis(journal, 'TE');
    const ark = await aapne(TITTEL);
    await fireEvent.click(ark.getByRole('button', { name: `Rett registreringen: ${TITTEL}` }));
    expect(screen.getByRole('heading', { name: LEGG_TIL.tittelPaaNytt })).toBeInTheDocument();
    expect(screen.getByLabelText('Datoen det ble sendt')).toHaveValue('2026-10-05');
    expect(screen.getByRole('heading', { name: LEGG_TIL.punkt(2) })).toBeInTheDocument();
    await fireEvent.click(screen.getAllByRole('button', { name: LEGG_TIL.leggTil })[0]!);
    await waitFor(() =>
      expect(tilServeren).toMatchObject([
        { type: 'registrert_brev', retter: journal.at(-1)!.event_id },
      ])
    );
  });

  it('raden sier hvilken registrering den retter, og den gamle at den er erstattet og ikke kan rettes (OV-U17, U-16)', async () => {
    const foer = medEposten(medVederlag, 'TE', [KRAVET]);
    await vis(
      medEposten(foer, 'TE', [KRAVET], {
        beskrivelse: 'E-posten med riktig dato',
        sendt: '2026-10-06',
        retter: foer.at(-1)!.event_id,
      }),
      'TE'
    );
    expect(linjene(raden('E-posten med riktig dato')[0]!)).toContain(
      'Retter registreringen fra 16. okt. 2026'
    );
    expect(linjene(raden(TITTEL)[0]!)).toContain('Erstattet av registreringen fra 16. okt. 2026');
    await aapne(TITTEL);
    expect(screen.queryByRole('button', { name: /^Rett registreringen/ })).toBeNull();
    // Lista har bare dokumentet som gjelder.
    expect(within(lista()!).queryByText(TITTEL)).toBeNull();
    expect(within(lista()!).getByText('E-posten med riktig dato')).toBeInTheDocument();
  });

  describe('dokumentet hører ikke til saken (OV-U150 punkt 2)', () => {
    const lagtTil = medEposten(medVederlag, 'TE', [KRAVET]);
    const KNAPPEN = `Hører ikke til saken: ${TITTEL}`;

    it('siden som la det til, bekrefter i dialogen, og kommandoen sendes; kontrollsak: «Avbryt» sender ingenting', async () => {
      const { tilServeren } = await vis(lagtTil, 'TE');
      const ark = await aapne(TITTEL);
      const aapneDialogen = async () => {
        await fireEvent.click(ark.getByRole('button', { name: KNAPPEN }));
        return within(screen.getByRole('dialog', { name: 'Hører ikke dokumentet til saken?' }));
      };
      await fireEvent.click((await aapneDialogen()).getByRole('button', { name: 'Avbryt' }));
      expect(tilServeren).toEqual([]);
      await fireEvent.click(
        (await aapneDialogen()).getByRole('button', { name: 'Hører ikke til saken' })
      );
      await waitFor(() =>
        expect(tilServeren).toEqual([{ type: 'ikke_i_saken', retter: lagtTil.at(-1)!.event_id }])
      );
      expect(
        await screen.findByText('Dokumentet er merket. Det hører ikke til saken.')
      ).toBeInTheDocument();
    });

    it('den andre siden får ikke knappen', async () => {
      await vis(lagtTil, 'BH');
      const ark = await aapne(TITTEL);
      expect(ark.queryByRole('button', { name: KNAPPEN })).toBeNull();
    });

    it.each(['TE', 'BH'] as const)(
      '%s ser etterpå hvem som sa det og når, og dokumentet kan ikke rettes og står ikke i lista',
      async (part) => {
        const bort = skrevet(lagtTil, 'TE', {
          type: 'ikke_i_saken',
          retter: lagtTil.at(-1)!.event_id,
        });
        await vis(bort, part);
        const MERKET = 'Dokumentet hører ikke til saken, ifølge totalentreprenøren 16. okt. 2026';
        expect(linjene(raden(TITTEL)[0]!)).toContain(MERKET);
        const ark = await aapne(TITTEL);
        expect(ark.getByText(MERKET)).toBeInTheDocument();
        expect(ark.queryByRole('button', { name: /^(Rett|Hører ikke)/ })).toBeNull();
        expect(lista()).toBeNull();
      }
    );
  });

  describe('dokumentet begge sider har lagt til (OV-U132)', () => {
    const bhs = medEposten(medVederlag, 'BH', [KRAVET]);
    const begges = medEposten(bhs, 'TE', [KRAVET], {
      sendt: '2026-10-04',
      samme_korrespondanse: bhs.at(-1)!.event_id,
    });

    it('er én lukket rad med delt ring, «av begge sider» og begge sendedatoene med siden som oppga dem (U-16)', async () => {
      await vis(begges, 'TE');
      expect(raden(TITTEL)).toHaveLength(1);
      const rad = raden(TITTEL)[0]!;
      expect(rad.querySelector('.part')).toHaveClass('begge');
      expect(tekst(rad.querySelector('.dato'))).toMatch(/· av begge sider/);
      expect(linjene(rad)).toEqual([
        'Krav · e-post fra totalentreprenøren · 2 vedlegg',
        'Sendt 4. oktober 2026 ifølge totalentreprenøren, 5. oktober 2026 ifølge byggherren',
      ]);
      // Partene har oppgitt det samme, så kravet står én gang i lista.
      expect(punktene()).toEqual(['Krav · vederlagsjustering, fra totalentreprenøren']);
    });

    it('høyre kolonne har vedleggene per registrering og hvem som oppga at det er samme korrespondanse (OV-U134)', async () => {
      await vis(begges, 'TE');
      const ark = await aapne(TITTEL);
      expect(
        ark.getByText(
          'Lagt til av begge sider. Totalentreprenøren har oppgitt at det er samme korrespondanse.'
        )
      ).toBeInTheDocument();
      expect(ark.getAllByRole('definition').map(tekst)).toEqual(
        expect.arrayContaining(['4. oktober 2026', '5. oktober 2026'])
      );
      for (const side of ['totalentreprenøren', 'byggherren'])
        expect(
          within(ark.getByRole('list', { name: `Vedlegg lagt til av ${side}` })).getAllByRole(
            'listitem'
          )
        ).toHaveLength(1);
      expect(
        screen.getByRole('heading', { level: 2, name: /^Dokument lagt til · \d+ av \d+$/ })
      ).toBeInTheDocument();
    });

    it('byggherren retter sin egen registrering fra den, og den er fortsatt samme korrespondanse (OV-U133)', async () => {
      const { tilServeren } = await vis(begges, 'BH');
      const ark = await aapne(TITTEL);
      const knappene = ark.getAllByRole('button', { name: /^Rett registreringen/ });
      expect(knappene).toHaveLength(1);
      expect(knappene[0]!.closest('[data-registrering]')).toHaveTextContent(/^Byggherren/);
      await fireEvent.click(knappene[0]!);
      expect(screen.getByLabelText('Datoen det ble sendt')).toHaveValue('2026-10-05');
      await fireEvent.click(screen.getAllByRole('button', { name: LEGG_TIL.leggTil })[0]!);
      await waitFor(() => expect(tilServeren).toHaveLength(1));
      expect(tilServeren[0]).toMatchObject({ retter: bhs.at(-1)!.event_id });
    });
  });
});

describe('lista over det som ikke er sendt som brev (OV-U150 punkt 4)', () => {
  const VARSELET = { avsender: 'TE', art: 'varsel', hjemmel: '33.4' } as const;
  const journal = medEposten(medVederlag, 'TE', [VARSELET, SVARET]);

  it.each<[Spor, string[]]>([
    [
      'forhold',
      [
        'Varsel om fristforlengelse · punkt 33.4, fra totalentreprenøren',
        'Svar · vederlagsjustering, fra byggherren',
      ],
    ],
    ['vederlag', ['Svar · vederlagsjustering, fra byggherren']],
    ['frist', ['Varsel om fristforlengelse · punkt 33.4, fra totalentreprenøren']],
  ])('er den samme for begge parter på siden for %s', async (spor, ventet) => {
    for (const part of ['TE', 'BH'] as const) {
      await vis(journal, part, spor);
      expect(punktene(), part).toEqual(ventet);
      expect(lista()).toHaveTextContent(
        'E-post av 5. oktober 2026, lagt til av totalentreprenøren'
      );
      expect(lista()).toHaveTextContent(DOKUMENTENE.om);
      cleanup();
    }
  });

  it('dokumentet åpnes fra lista', async () => {
    await vis(journal, 'BH');
    await fireEvent.click(screen.getByRole('button', { name: DOKUMENTENE.vis(TITTEL) }));
    expect(
      await screen.findByRole('region', { name: `Registreringene av ${TITTEL}` })
    ).toBeInTheDocument();
  });

  it('varselet påberopelsen bygger på, er sendt med brevet og står ikke; det andre i dokumentet står', async () => {
    const foer = medEposten([opprettet], 'TE', [
      { avsender: 'TE', art: 'varsel', hjemmel: '32.2' },
      VARSELET,
    ]);
    const dokumentet = foer.at(-1)!;
    const varselet = (dokumentet.data as { innhold: { varsel_id: string }[] }).innhold[0]!
      .varsel_id;
    await vis(foer, 'BH', 'forhold');
    expect(punktene(), 'kontrollsak: før påberopelsen').toHaveLength(2);
    cleanup();
    const etter = skrevet(foer, 'TE', {
      type: 'krav',
      spor: 'forhold',
      innhold: {
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        paalegg_mottatt: '2026-10-01',
      },
      varsler: [{ varsel: varselet, dokument: dokumentet.event_id, dato: '2026-10-05' }],
    });
    await vis(etter, 'BH', 'forhold');
    expect(punktene()).toEqual(['Varsel om fristforlengelse · punkt 33.4, fra totalentreprenøren']);
  });

  it('kontrollsak: uten dokumenter står ikke lista', async () => {
    await vis(medVederlag, 'TE');
    expect(lista()).toBeNull();
  });
});

describe('«ikke varslet» og «ikke besvart» (OV-U150 punkt 4)', () => {
  const siden = () => tekst(document.querySelector('main'));
  const navigasjonen = () =>
    tekst(screen.getByRole('navigation', { name: 'Forholdet og kravene i saken' }));

  it('et varsel fra totalentreprenøren i et dokument står i stedet for «Ingen varsel eller krav i saken»; kontrollsak: uten dokumentet står betegnelsen', async () => {
    await vis(medGrunnlag, 'TE', 'frist');
    expect(siden()).toContain(BETEGNELSE.ingen_varsel_eller_krav);
    cleanup();
    await vis(
      medEposten(medGrunnlag, 'BH', [{ avsender: 'TE', art: 'varsel', hjemmel: '33.4' }]),
      'BH',
      'frist'
    );
    const { betegnelse, linje } = DOKUMENTENE.sier.varslet;
    expect(siden()).toContain(betegnelse);
    expect(siden()).toContain(linje);
    expect(navigasjonen()).toContain(betegnelse);
    // Vederlaget har ikke noe dokument.
    expect(navigasjonen()).toContain(BETEGNELSE.ingen_varsel_eller_krav);
  });

  it('et svar fra byggherren i et dokument står i stedet for at byggherren ikke har svart; kontrollsak: noe annet fra byggherren gjør det ikke', async () => {
    await vis(medEposten(medVederlag, 'TE', [{ ...SVARET, art: 'annet' }]), 'TE');
    expect(siden()).toContain(VEDERLAGET.ikkeSvart);
    expect(siden()).toContain('venter på svar');
    cleanup();
    await vis(medEposten(medVederlag, 'TE', [SVARET]), 'TE');
    expect(siden()).not.toContain(VEDERLAGET.ikkeSvart);
    expect(siden()).toContain(DOKUMENTENE.sier.besvart.linje);
    expect(siden()).not.toContain('venter på svar');
    expect(navigasjonen()).toContain(DOKUMENTENE.sier.besvart.betegnelse);
  });

  it('et svar på påberopelsen i et dokument står på siden for forholdet', async () => {
    await vis(medEposten(medGrunnlag, 'BH', [{ ...SVARET, spor: 'forhold' }]), 'TE', 'forhold');
    expect(siden()).not.toContain(FORHOLDET.ikkeBesvart);
    expect(siden()).toContain(DOKUMENTENE.sier.besvart.linje);
  });

  it('et svar på et eldre krav er ikke et svar på det gjeldende', async () => {
    const posten = kravposterI(utledJournal(medVederlag, KJERNE).spor.vederlag.gjeldendeKrav!)[0]!
      .id;
    const nytt = skrevet(medVederlag, 'TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: {
        kravposter: [
          { id: posten, beskrivelse: 'Kravposten', oppgjoersform: 'tilbud', beloep: 300000 },
        ],
      },
    });
    await vis(
      medEposten(nytt, 'BH', [
        { ...SVARET, svarer_paa: { hendelse: krav.event_id, dato: '2026-10-16' } },
      ]),
      'TE'
    );
    expect(siden()).toContain(VEDERLAGET.ikkeSvart);
  });
});
