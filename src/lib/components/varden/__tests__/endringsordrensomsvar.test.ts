/**
 * Endringsordren er byggherrens svar på forholdet og på kravene i saken den omfatter (EO-U49 punkt
 * 15, 19, 21, 23 og 69). Teksten: oppdragsgiver 1.1.2027 (#3720).
 */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import {
  EO_SAK,
  FRISTKRAV,
  inngaarIEndringsordre,
  svar,
  vederlagskrav,
} from '#kjerne/tester/brevsak.ts';
import { minnebane } from '#kjerne/tester/bane.ts';
import { kjoer } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import { sakskodeFra } from '#kjerne/tester/brukerforloep.ts';
import { utledJournal } from '#kjerne/sakstyper/register.ts';
import {
  DELVIS,
  FAST,
  forhold,
  FULLT,
  godta,
  paaberopt,
  svarVederlag,
  svikt,
} from '#kjerne/tester/omleggingsforloep.ts';
import type { Part, Spor } from '#kjerne/typer.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import type { Sakskortet } from '#lib/kjernesak/endringsordre.ts';
import { endringsordrenFor } from '../endringsordresvaret';
import Vardensak from '../Vardensak.svelte';
import { medEposten, saken, tekst } from './dokumentsak';

afterEach(cleanup);

type Sak = ReturnType<typeof paaberopt>;
const EO: Sakskortet = { sakId: EO_SAK, kode: 'EO-1', tittel: 'Omlagt peling' };
const KORTET = { forhold: 'Påberopelsen og svaret', vederlag: 'Kravet og svaret' };
const kortnavn = (spor: Spor) => (spor === 'forhold' ? KORTET.forhold : KORTET.vederlag);
const UBESVART = /Byggherren har ikke svart/;
const SVARFRISTEN = 'Byggherren skal svare uten ugrunnet opphold';

/** Saken med begge kravene, der `foer` skjer før kravene sendes. */
function medKravene(s: Sak, foer: (s: Sak) => void = () => {}): Sak {
  foer(s);
  s.send('TE', vederlagskrav([FAST]));
  s.send('TE', FRISTKRAV);
  return s;
}
const ENIG = { resultat: 'godkjent', grunnlag_varslet_i_tide: true };
const avslaa = (s: Sak) => void forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: true });

async function vis(
  journal: Sak['journal'],
  spor: Spor,
  part: Part = 'TE',
  oppslag: (id: string) => Promise<Sakskortet | null> = async () => EO
) {
  const { kjernesak } = await saken(journal, part);
  render(Vardensak, { kjernesak, spor, oppslag, sakslenke: (id: string) => `/p-1/${id}` });
}
const kortet = (spor: Spor) => screen.findByRole('region', { name: kortnavn(spor) });

describe.each([
  ['forhold', 'Endringsordre EO-1 er byggherrens svar på påberopelsen.'],
  ['vederlag', 'Endringsordre EO-1 er byggherrens svar på kravet.'],
  ['frist', 'Endringsordre EO-1 er byggherrens svar på kravet.'],
] as const)('kortet for %s uten et svarbrev', (spor, setningen) => {
  it('sier at byggherren ikke har svart før endringsordren', async () => {
    await vis(medKravene(paaberopt()).journal, spor);
    expect(tekst(await kortet(spor))).toMatch(UBESVART);
  });

  it.each(['TE', 'BH'] as const)(
    'sier til %s at endringsordren er svaret, med lenke til den',
    async (part) => {
      const s = medKravene(paaberopt());
      inngaarIEndringsordre(s);
      await vis(s.journal, spor, part);
      const k = await kortet(spor);
      await waitFor(() => expect(tekst(k)).toContain(setningen));
      expect(tekst(k)).not.toMatch(UBESVART);
      expect(within(k).getByRole('link', { name: 'EO-1' })).toHaveAttribute(
        'href',
        `/p-1/${EO_SAK}`
      );
    }
  );

  it.each([
    ['ikke er hentet', () => new Promise<null>(() => {})],
    ['ikke kan hentes', async () => null],
    ['mangler', async () => ({ ...EO, kode: null })],
  ])('sier det uten nummer og lenke når nummeret %s', async (_, oppslag) => {
    const s = medKravene(paaberopt());
    inngaarIEndringsordre(s);
    await vis(s.journal, spor, 'TE', oppslag);
    const k = await kortet(spor);
    expect(tekst(k)).toContain(setningen.replace('Endringsordre EO-1', 'Endringsordren'));
    expect(within(k).queryByRole('link', { name: /EO|Endringsordre/ })).toBeNull();
  });
});

describe('en sak om svikt (EO-U49 punkt 19)', () => {
  it('sier at endringsordren omfatter saken, og ikke at den er svaret på påberopelsen', async () => {
    const s = medKravene(svikt());
    inngaarIEndringsordre(s);
    await vis(s.journal, 'forhold');
    const k = await kortet('forhold');
    await waitFor(() => expect(tekst(k)).toContain('Endringsordre EO-1 omfatter saken.'));
    expect(tekst(k)).not.toMatch(/Byggherren har ikke svart|svar på påberopelsen/);
  });

  it.each(['vederlag', 'frist'] as const)(
    'sier at endringsordren er svaret på %s',
    async (spor) => {
      const s = medKravene(svikt());
      inngaarIEndringsordre(s);
      await vis(s.journal, spor);
      const k = await kortet(spor);
      await waitFor(() =>
        expect(tekst(k)).toContain('Endringsordre EO-1 er byggherrens svar på kravet.')
      );
    }
  );
});

describe('når byggherren avslo forholdet før endringsordren', () => {
  it.each([
    ['endring', true, paaberopt],
    ['svikt', false, svikt],
  ] as const)('sier kortet at endringsordren er svaret ved %s: %s', async (_, erSvaret, sak) => {
    const s = medKravene(sak(), avslaa);
    inngaarIEndringsordre(s);
    await vis(s.journal, 'forhold');
    const k = await kortet('forhold');
    await screen.findByRole('region', { name: 'Knyttet til' });
    await screen.findAllByRole('link', { name: /EO-1/ });
    expect(tekst(k).includes('Endringsordre EO-1 er byggherrens svar på påberopelsen.')).toBe(
      erSvaret
    );
    expect(tekst(k).includes('og svaret i brev 2')).toBe(!erSvaret);
    // Overskriften sier hvor avslaget står når endringsordren er svaret.
    expect(tekst(k)).toMatch(
      erSvaret ? /Tidligere svar i brev 2 Byggherren/ : /Byggherrens standpunkt Byggherren/
    );
  });
});

it('et dokument med et svar står ikke i stedet for endringsordren', async () => {
  const s = medKravene(paaberopt());
  const journal = medEposten(s.journal, 'BH', [
    { art: 'svar', avsender: 'BH', gjelder: 'forhold' } as never,
  ]);
  s.journal.splice(0, s.journal.length, ...journal);
  inngaarIEndringsordre(s);
  await vis(s.journal, 'forhold');
  await waitFor(async () =>
    expect(tekst(await kortet('forhold'))).toContain('EO-1 er byggherrens svar på påberopelsen.')
  );
});

describe('«Tilknyttede krav»', () => {
  const kravene = async () => {
    const r = await screen.findByRole('region', { name: 'Tilknyttede krav' });
    const knapp = within(r).getByRole('button', { name: /Tilknyttede krav/ });
    if (knapp.getAttribute('aria-expanded') === 'false') await fireEvent.click(knapp);
    return r;
  };

  it.each([
    ['endring', () => medKravene(paaberopt())],
    ['avslått endring', () => medKravene(paaberopt(), avslaa)],
    ['svikt', () => medKravene(svikt())],
    ['avslått svikt', () => medKravene(svikt(), avslaa)],
  ] as const)('viser kravene med endringsordren som svar ved %s', async (navn, sak) => {
    const s = sak();
    inngaarIEndringsordre(s);
    await vis(s.journal, 'forhold');
    const r = await kravene();
    expect(within(r).getAllByRole('heading', { level: 3 })).toHaveLength(2);
    await waitFor(() => expect(within(r).getAllByRole('link', { name: 'EO-1' })).toHaveLength(2));
    expect(tekst(r)).toContain('Byggherren Svar i endringsordre EO-1');
    expect(tekst(r)).not.toMatch(/Svar ikke registrert|blir subsidiært/);
    // Ved svikt er svaret i brev 2 fortsatt byggherrens svar på forholdet.
    expect(tekst(r).includes('· Brev 2:')).toBe(navn === 'avslått svikt');
  });
});

describe('veiledningen om byggherrens svarfrist ved fristkravet', () => {
  it.each([
    [false, true],
    [true, false],
  ])('når saken inngår i en endringsordre: %s, vises den: %s', async (iEndringsordre, vises) => {
    const s = medKravene(paaberopt());
    if (iEndringsordre) inngaarIEndringsordre(s);
    await vis(s.journal, 'frist', 'BH');
    const brev = await screen.findByRole('list', { name: /^Brevene/ });
    for (const k of within(brev).queryAllByRole('button', { name: /krav om fristforlengelse/i }))
      if (k.getAttribute('aria-expanded') !== 'true') await fireEvent.click(k);
    await waitFor(() => expect(tekst(brev).includes(SVARFRISTEN)).toBe(vises));
  });
});

describe('når byggherren svarte på kravet i et brev før endringsordren (#3728)', () => {
  const besvart = (foer: (s: Sak) => void = () => {}) => {
    const s = medKravene(paaberopt(), foer);
    svarVederlag(s, { P1: DELVIS });
    return s;
  };
  const traaden = async () => tekst(await screen.findByRole('list', { name: /^Brevene/ }));

  it.each(['TE', 'BH'] as const)(
    'sier kortet til %s at endringsordren er svaret, og hvor det tidligere svaret står',
    async (part) => {
      const s = besvart();
      inngaarIEndringsordre(s);
      await vis(s.journal, 'vederlag', part);
      const k = await kortet('vederlag');
      await waitFor(() =>
        expect(tekst(k)).toContain('Endringsordre EO-1 er byggherrens svar på kravet.')
      );
      expect(tekst(k)).toMatch(/er byggherrens svar på kravet\..*Tidligere svar i brev 4 /);
      expect(tekst(k)).toContain('Byggherren godkjente');
      expect(tekst(k)).toMatch(/Per post ?Kravpost ?Krevd ?Godkjent i brev 4/);
      // Forbeholdet om forholdet står én gang, i fortid.
      expect(
        tekst(k).split('Svaret i brev 4 gjaldt bare hvis forholdet ga grunnlag for kravet.')
      ).toHaveLength(2);
      expect(tekst(k)).not.toContain('gis under forutsetning');
      expect(tekst(k)).not.toMatch(
        /og svaret i brev 4|Byggherrens standpunkt|Byggherren godkjenner/
      );
    }
  );

  it.each([
    ['godkjent 5 dager', true, 5, ['Byggherren godkjente 5 dager']],
    [
      'innsigelse mot varselet',
      false,
      0,
      [
        'Hvis innsigelsen etter punkt 33.4 fører frem 0 dager',
        'Hvis ingen av innsigelsene fører frem 5 dager',
      ],
    ],
  ])(
    'står hele svaret per frist under det tidligere svaret: %s',
    async (_, iTide, gitt, linjene) => {
      const s = medKravene(paaberopt());
      s.send('BH', {
        type: 'brev',
        svar: [
          svar(
            'frist',
            s.krav('frist'),
            { frist_varsel_ok: iTide, spesifisert_krav_ok: true, vilkar_oppfylt: true, dager: 5 },
            { resultat: gitt ? 'delvis_godkjent' : 'avslaatt', godkjent_dager: gitt }
          ),
        ],
      });
      inngaarIEndringsordre(s);
      await vis(s.journal, 'frist');
      const k = await kortet('frist');
      await waitFor(() => expect(tekst(k)).toContain('EO-1 er byggherrens svar på kravet.'));
      const perFrist = tekst(k).split('Per frist')[1]!;
      const svaret = perFrist.split('Tidligere svar i brev 4')[1];
      expect(perFrist).toMatch(/Krevd .*Tidligere svar i brev 4/);
      for (const linja of linjene) expect(svaret).toContain(linja);
    }
  );

  it.each([
    ['kom for sent', {}, 'Gjaldt bare hvis varselet etter punkt 34.1.2 kom i tide.'],
    [
      'mangler',
      { mener_om_varselet: 'mangler' },
      'Gjaldt bare hvis det ble varslet i tide etter punkt 34.1.2.',
    ],
  ])(
    'står vilkåret under beløpet når byggherren innvendte at varselet: %s',
    async (_, mener, linja) => {
      const s = medKravene(paaberopt());
      svarVederlag(s, { P1: DELVIS }, { hovedkrav_varslet_i_tide: false, ...mener });
      inngaarIEndringsordre(s);
      await vis(s.journal, 'vederlag');
      const k = await kortet('vederlag');
      expect(tekst(k)).toMatch(/Tidligere svar i brev 4.*Byggherren godkjente 100 000 kr/);
      expect(tekst(k)).toContain(linja);
      expect(tekst(k)).not.toMatch(/Byggherren godkjenner|godkjente hvis/);
    }
  );

  it('sier datolinja både godkjenningen og endringsordren når byggherren godkjente hele kravet (EO-U49 punkt 70)', async () => {
    const s = medKravene(paaberopt());
    svarVederlag(s, { P1: FULLT });
    inngaarIEndringsordre(s);
    await vis(s.journal, 'vederlag');
    await waitFor(async () =>
      expect(await traaden()).toMatch(/godkjent i brev 4, besvart i endringsordre EO-1/)
    );
    expect(await traaden()).toContain('godkjenner kravet i brev 2');
  });

  it('sier datolinja både aksepten og endringsordren når totalentreprenøren godtok svaret', async () => {
    const s = medKravene(paaberopt(), (x) => void forhold(x, ENIG));
    svarVederlag(s, { P1: DELVIS });
    godta(s);
    inngaarIEndringsordre(s);
    await vis(s.journal, 'vederlag');
    await waitFor(async () => expect(await traaden()).toContain('besvart i endringsordre EO-1'));
    expect(await traaden()).toContain('godtatt i brev 6');
  });

  it.each([
    [false, 'Byggherren har svart · brev 4'],
    [true, 'Byggherren har svart'],
  ])(
    'nevner panelet brevet bare når svaret i det er det siste: %s',
    async (iEndringsordre, linja) => {
      const s = besvart();
      if (iEndringsordre) inngaarIEndringsordre(s);
      await vis(s.journal, 'vederlag');
      await kortet('vederlag');
      const rader = [...document.querySelectorAll('.st')].map((x) => tekst(x).replace(/, /g, ''));
      expect(rader.some((r) => r.startsWith('Byggherren har svart'))).toBe(true);
      expect(rader.some((r) => r.includes('brev 4'))).toBe(linja.includes('brev 4'));
    }
  );

  it('står svaret i brevet som byggherrens svar før endringsordren', async () => {
    await vis(besvart().journal, 'vederlag');
    const k = await kortet('vederlag');
    expect(tekst(k)).toMatch(/og svaret i brev 4.*Byggherrens standpunkt/);
    expect(tekst(k)).not.toContain('Tidligere svar');
    expect(await traaden()).toContain('gjeldende svar på brev 2');
  });

  it('sier datolinja hva svarene gjelder, uten å kalle brevet det gjeldende svaret', async () => {
    const s = besvart(avslaa);
    inngaarIEndringsordre(s);
    await vis(s.journal, 'forhold');
    await waitFor(async () =>
      expect(await traaden()).toContain('gjeldende påberopelse, besvart i endringsordre EO-1')
    );
    const t = await traaden();
    expect(t.match(/gjeldende krav, besvart i endringsordre EO-1/g)).toHaveLength(2);
    expect(t).toMatch(/svar på brev 1/);
    expect(t).toMatch(/svar på brev 3/);
    expect(t).not.toContain('gjeldende svar');
  });

  it('ved svikt er avslaget i brevet fortsatt det gjeldende svaret på forholdet', async () => {
    const s = medKravene(svikt(), avslaa);
    inngaarIEndringsordre(s);
    await vis(s.journal, 'forhold');
    await waitFor(async () =>
      expect(await traaden()).toContain('gjeldende krav, besvart i endringsordre EO-1')
    );
    expect(await traaden()).toContain('gjeldende svar på brev 1');
    expect(await traaden()).toContain('gjeldende påberopelse, besvart i brev 2');
  });

  it('viser «Tilknyttede krav» endringsordren først og så beløpet i det tidligere svaret', async () => {
    const s = besvart();
    inngaarIEndringsordre(s);
    await vis(s.journal, 'forhold');
    const r = await screen.findByRole('region', { name: 'Tilknyttede krav' });
    const knapp = within(r).getByRole('button', { name: /Tilknyttede krav/ });
    expect(tekst(knapp.parentElement!.parentElement!)).toContain(
      'Vederlagsjustering og fristforlengelse'
    );
    if (knapp.getAttribute('aria-expanded') === 'false') await fireEvent.click(knapp);
    await waitFor(() =>
      expect(tekst(r)).toMatch(
        /Byggherren Svar i endringsordre EO-1 Tidligere svar brev 4 100 000 kr/
      )
    );
    expect(tekst(r)).not.toMatch(/\bspor\b/);
  });
});

it('EO-U74: endringsordren svarer ikke på kravet der totalentreprenøren har godtatt avslaget', async () => {
  const endringsordre = (n: number, mer: Record<string, unknown>) => ({
    handling: 'utstede_endringsordre',
    sak: `EO-${n}`,
    sakstittel: `Endringsordren EO-${n}`,
    beskrivelse: 'Endringen byggherren pålegger.',
    ...mer,
  });
  const steg = [
    endringsordre(1, {
      omfatter: [],
      poster: [
        {
          spor: 'vederlag',
          gjelder: [],
          oppgjoersform: 'tilbud',
          navn: 'V1',
          omtale: 'Peling.',
          beloep: 180000,
        },
      ],
    }),
    {
      handling: 'krav',
      sak: 'KOE-2',
      spor: 'forhold',
      navn: 'K-g',
      underkategori: 'endringsordre',
      bestrider: { sak: 'EO-1', utsagn: ['V1'] },
    },
    {
      handling: 'krav',
      sak: 'KOE-2',
      spor: 'vederlag',
      navn: 'K-v',
      kravposter: [{ belop: 300000 }],
    },
    {
      handling: 'brev',
      sak: 'KOE-2',
      navn: 'D1',
      svar: [
        { spor: 'forhold', navn: 'S-g', resultat: 'godkjent' },
        { spor: 'vederlag', navn: 'S-v', vurdering: 'avslaatt' },
      ],
    },
    { handling: 'aksept', sak: 'KOE-2', spor: 'vederlag', svar: 'S-v' },
    endringsordre(2, { omfatter: ['KOE-2'] }),
  ] as Handling[];
  const saker = ['EO-1', 'KOE-2', 'EO-2'].map((kode) => {
    const sakskode = sakskodeFra(kode);
    return minnebane({ sakstittel: kode, sakskode, tom: sakskode.kode === 'eo' });
  });
  const k = await kjoer(
    { id: 'eo-u74', rader: [], start: null, steg, kontroller: [] },
    minnebane(),
    { saker }
  );
  const u = utledJournal(await k.saker.get('KOE-2')!.journal(), KJERNE);
  expect(u.inngaarIEndringsordre).not.toBeNull();
  expect(endringsordrenFor(u, 'vederlag')).toBeNull();
});
