import { afterEach, expect, it } from 'vitest';
import { render, cleanup, within } from '@testing-library/svelte';
import { vederlagskrav } from '#kjerne/tester/brevsak.ts';
import {
  DELVIS,
  FAST,
  REGNING,
  svikt,
  forhold,
  svarVederlag,
  type Sak,
} from '#kjerne/tester/omleggingsforloep.ts';
import { sakslinjen, betegnelse } from '#kjerne/utledning/visning.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { rapportsvaret } from '#lib/kontroll/rapportsvaret.ts';
import { rapportvisning } from '../rapporten';
import { brevene, tilknyttetKrav } from '../lesing';
import TilknyttedeKrav from '../TilknyttedeKrav.svelte';
import { krevd } from '../saksliste';
import { lagSakslinje } from './sakslinje';

afterEach(cleanup);

function byggherren(s: Sak) {
  const u = s.u();
  expect(u.forstaatt).toBe(true);
  const { container } = render(TilknyttedeKrav, {
    u,
    brev: brevene(u),
    betegnelser: {
      forhold: betegnelse(u, 'forhold'),
      vederlag: betegnelse(u, 'vederlag'),
      frist: null,
    },
  });
  return within(container).getByText('Byggherren').closest('.del')!;
}

const regning = { aksepterer: true, varslet_i_tide: true };
it.each([
  ['godkjent', regning, 1],
  ['avslått', { ...regning, aksepterer: false }, 0],
  ['venter på tilbud', { ...regning, aksepterer: false, krever_tilbud: true }, 0],
] as const)(
  'A2 – regningsarbeid %s ved siden av et godkjent beløp (OV-U115 punkt 5 og 5a, OV-U155)',
  (_, post, antall) => {
    const s = svikt();
    forhold(s, { resultat: 'godkjent' });
    s.send('TE', vederlagskrav([FAST, REGNING]));
    svarVederlag(s, { P1: DELVIS, P2: post }, { hovedkrav_varslet_i_tide: true });
    const rad = byggherren(s);
    expect(rad).toHaveTextContent('100 000 kr');
    expect(tilknyttetKrav(s.u(), 'vederlag').krevd).toMatchObject({ tall: 125000, utenFast: 1 });
    expect(sakslinjen(s.u()).vederlag.svar).toMatchObject({
      beloep: 100000,
      antall_uten_fast_beloep: antall,
    });
    expect(rad.textContent?.includes('1 post uten fast beløp')).toBe(!!antall);
  }
);

const forbehold = 'Svaret gjelder bare dersom forholdet gir grunnlag for kravet.';
it.each([
  ['godkjent', ['Godkjent', '1 kravpost uten beløp']],
  ['ubesvart', ['Godkjent', '1 kravpost uten beløp', forbehold]],
  ['avslaatt', ['Avslått', 'Subsidiært godkjent', '1 kravpost uten beløp', forbehold]],
] as const)(
  'A3 – rapporten skiller %s forhold fra svaret på regningsarbeidet (GR-U34, VS-U169, BF-53 U-6)',
  (resultat, linjer) => {
    const s = svikt();
    if (resultat !== 'ubesvart') forhold(s, { resultat });
    s.send('TE', vederlagskrav([REGNING]));
    svarVederlag(s, { P1: regning }, { hovedkrav_varslet_i_tide: true });
    expect(s.u().forstaatt).toBe(true);
    const v = rapportvisning(
      rapportsvaret(
        [
          {
            sakId: s.journal[0]!.sak_id,
            opprettet: '2026-10-01T08:00:00Z',
            sakskode: { kode: 'koe', loepenummer: 17 },
            journal: s.journal,
          },
        ],
        new Date('2026-10-31'),
        KJERNE
      )
    );
    const celle = v.celle(v.grupper[0]!.rader[0]!, 'svarVederlag', 'alle');
    expect(
      celle
        .flatMap((x) => [x.tekst, ...x.linjer.map((l) => l.tekst)])
        .map((t) => t.replaceAll('\u00a0', ' '))
    ).toEqual(linjer);
  }
);

it.each([
  [true, false],
  [false, false],
  [false, true],
])(
  'A4 – unntatt beløp %s, unntatt regningsarbeid %s (OV-U31, VS-U164, VS-U165, MM-U45)',
  (unntatt, unntattRegning) => {
    const s = svikt();
    forhold(s, { resultat: 'godkjent' });
    s.send('TE', vederlagskrav([FAST, REGNING]));
    svarVederlag(
      s,
      {
        P1: { ...DELVIS, ...(unntatt && { hvis_for_sent: 'gjelder_ikke' }) },
        P2: { ...regning, ...(unntattRegning && { hvis_for_sent: 'gjelder_ikke' }) },
      },
      { hovedkrav_varslet_i_tide: false }
    );
    const rad = lagSakslinje(sakslinjen(s.u()));
    expect(krevd(rad, 'vederlag', false)?.tekst.replaceAll('\u00a0', ' ')).toContain('125 000');
    const kort = byggherren(s);
    expect.soft(kort).toHaveTextContent('1 post uten fast beløp');
    expect
      .soft(kort.querySelector('.delhode')?.textContent?.includes('1 post uten fast beløp'))
      .toBe(unntattRegning);
    if (!unntattRegning)
      expect.soft(kort).toHaveTextContent(/34\.1\.2.*ikke fører frem 1 post uten fast beløp/);
    expect(rad.vederlag.svar).toMatchObject({ beloep: 100000, subsidiaert: !unntatt });
  }
);
