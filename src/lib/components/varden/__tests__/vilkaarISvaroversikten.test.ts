import { afterEach, expect, it } from 'vitest';
import { cleanup, render, within } from '@testing-library/svelte';
import { justert, fastSum, vederlagskrav } from '#kjerne/tester/brevsak.ts';
import {
  FULLT,
  REGNING,
  svikt,
  forhold,
  svarVederlag,
  godta,
  tekst,
  type Sak,
} from '#kjerne/tester/omleggingsforloep.ts';
import { betegnelse } from '#kjerne/utledning/visning.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { rapportsvaret } from '#lib/kontroll/rapportsvaret.ts';
import { rapportvisning } from '../rapporten';
import { brevene } from '../lesing';
import { kravetOgSvaret } from '../vederlagsoversikt';
import TilknyttedeKrav from '../TilknyttedeKrav.svelte';
import KravetOgSvaret from '../KravetOgSvaret.svelte';

afterEach(cleanup);

function flatene(s: Sak) {
  const u = s.u();
  expect(u.forstaatt).toBe(true);
  const alle = brevene(u);
  const k = kravetOgSvaret(u, alle)!;
  const oversikt = render(KravetOgSvaret, { u, k, alle }).container;
  const kort = render(TilknyttedeKrav, {
    u,
    brev: alle,
    betegnelser: {
      forhold: betegnelse(u, 'forhold'),
      vederlag: betegnelse(u, 'vederlag'),
      frist: null,
    },
  }).container;
  const byggherren = within(kort).getByText('Byggherren').closest('.del')!;
  const r = rapportsvaret(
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
  );
  const v = rapportvisning(r);
  const linjer = v
    .celle(v.grupper[0]!.rader[0]!, 'svarVederlag', 'alle')
    .flatMap((x) => [x.tekst, ...x.linjer.map((l) => l.tekst)])
    .map((t) => t.replaceAll('\u00a0', ' '));
  return { kort, oversikt, byggherren, linjer, vederlag: r.koene[0]!.vederlag };
}

it.each([
  [true, true],
  [false, true],
  [true, false],
  [false, false],
])(
  'F2 – avslått justering, varsel i tide etter 34.3.3 %s og 34.1.3 %s (VS-U158, VS-U160 V30, OV-U115 punkt 5)',
  (v7, v6) => {
    const s = svikt();
    forhold(s, { resultat: 'godkjent' });
    s.send('TE', vederlagskrav([justert('Betong'), fastSum('Spunt', 100000)]));
    const brev = svarVederlag(
      s,
      {
        P1: {
          aksepterer: true,
          godtar_justering: false,
          varslet_i_tide: v7,
          saerskilt_varslet_i_tide: v6,
        },
        P2: FULLT,
      },
      { hovedkrav_varslet_i_tide: true }
    );
    const { byggherren, vederlag, linjer } = flatene(s);
    expect(tekst(brev)).toMatch(/kontraktens enhetspriser/i);
    expect(vederlag.svar?.prinsipalt.beloep).toBe(100000);
    if (!v7 || !v6) {
      expect(vederlag.svar?.prinsipalt).toMatchObject({
        avslaatt_justering: ['P1'],
        antall_uten_fast_beloep: 0,
      });
      expect(linjer.join(' ')).toContain('P1 Kontraktens enhetspriser');
    }
    godta(s);
    expect(s.u().spor.vederlag.enighet!.grunnlag.utfall.uten_fast_beloep).toHaveLength(1);
    expect(byggherren).toHaveTextContent('100 000 kr · 1 post uten fast beløp');
  }
);

const forbehold = 'Svaret gjelder bare dersom forholdet gir grunnlag for kravet.';
for (const resultat of ['godkjent', 'ubesvart', 'avslaatt']) {
  it.each([true, false])(
    'F3 – forholdet er ' +
      resultat +
      ', tilbud kreves %s (GR-U34 punkt 9–13, #3631, OV-U115 punkt 5a)',
    (tilbud) => {
      const s = svikt();
      if (resultat !== 'ubesvart') forhold(s, { resultat });
      s.send('TE', vederlagskrav([REGNING]));
      svarVederlag(
        s,
        { P1: { aksepterer: false, varslet_i_tide: true, ...(tilbud && { krever_tilbud: true }) } },
        { hovedkrav_varslet_i_tide: true }
      );
      const { kort, oversikt, linjer, vederlag } = flatene(s);
      expect(vederlag.svar_betinget).toBe(
        resultat === 'godkjent' ? undefined : resultat === 'ubesvart' ? 'ubesvart' : 'avvist'
      );
      expect
        .soft(linjer)
        .toEqual([
          ...(resultat === 'avslaatt' ? ['Avslått'] : []),
          tilbud ? 'P1 venter på tilbud' : 'Oppgjørsformen for P1 er avslått',
          ...(resultat === 'godkjent' ? [] : [forbehold]),
        ]);
      for (const [navn, flate] of Object.entries({ kort, oversikt }))
        expect
          .soft(flate.textContent?.match(/forholdet gir grunnlag for kravet/g) ?? [], navn)
          .toHaveLength(resultat === 'godkjent' ? 0 : 1);
    }
  );
}
it.each([true, false])(
  'F2 og F3 – unntatt enhetsprispost %s ved avvist forhold (VS-U158, VS-U164, #3631)',
  (unntatt) => {
    const s = svikt();
    forhold(s, { resultat: 'avslaatt' });
    s.send('TE', vederlagskrav([justert('Betong'), fastSum('Spunt', 100000)]));
    const unntak = { hvis_for_sent: 'gjelder_ikke' };
    svarVederlag(
      s,
      {
        P1: {
          aksepterer: true,
          godtar_justering: false,
          varslet_i_tide: false,
          ...(unntatt && unntak),
        },
        P2: { ...FULLT, ...(!unntatt && unntak) },
      },
      { hovedkrav_varslet_i_tide: false }
    );
    const { byggherren, linjer, vederlag } = flatene(s);
    expect(vederlag.svar_betinget).toBe('avvist');
    expect.soft(linjer[0]).toBe('Avslått');
    expect(linjer.filter((l) => l === forbehold)).toHaveLength(1);
    expect.soft(byggherren).toHaveTextContent('1 post uten fast beløp');
    expect
      .soft(byggherren.querySelector('.delhode')?.textContent?.includes('1 post uten fast beløp'))
      .toBe(unntatt);
    expect(
      byggherren
        .querySelector('.delhode')
        ?.textContent?.replaceAll('\u00a0', ' ')
        .includes('100 000 kr')
    ).toBe(!unntatt);
  }
);

it.each(['godkjent', 'avslaatt'])(
  'F3 – forholdet blir %s etter tilbudskravet (GR-U34 punkt 5 og 12, MM-U79)',
  (resultat) => {
    const s = svikt();
    s.send('TE', vederlagskrav([REGNING]));
    const brev = svarVederlag(
      s,
      { P1: { aksepterer: false, varslet_i_tide: true, krever_tilbud: true } },
      { hovedkrav_varslet_i_tide: true }
    );
    const sendt = tekst(brev);
    expect(sendt).toContain('forholdet gir grunnlag for kravet');
    forhold(s, { resultat });
    const { kort, oversikt, linjer } = flatene(s);
    expect(tekst(s.journal.find((r) => r.event_id === brev.event_id)!)).toBe(sendt);
    expect(oversikt).toHaveTextContent(/gis under forutsetning.*senere svart på forholdet/);
    expect(oversikt.textContent?.includes('avslaget av forholdet i brev 4')).toBe(
      resultat === 'avslaatt'
    );
    expect(kort.textContent?.includes('forholdet gir grunnlag for kravet')).toBe(
      resultat === 'avslaatt'
    );
    expect(linjer).toEqual(
      resultat === 'avslaatt'
        ? ['Avslått', 'P1 venter på tilbud', forbehold]
        : ['P1 venter på tilbud']
    );
  }
);

it.each([true, false])(
  'uten fast sum skilles ubetinget regningsarbeid fra arbeid som kan gå tapt (%s, #3631)',
  (unntatt) => {
    const s = svikt();
    forhold(s, { resultat: 'godkjent' });
    s.send('TE', vederlagskrav([REGNING, { ...REGNING, beskrivelse: 'Peling' }]));
    const godtatt = { aksepterer: true, varslet_i_tide: true };
    svarVederlag(
      s,
      {
        P1: { ...godtatt, ...(unntatt && { hvis_for_sent: 'gjelder_ikke' }) },
        P2: godtatt,
      },
      { hovedkrav_varslet_i_tide: false }
    );
    const { byggherren } = flatene(s);
    if (unntatt) {
      expect(byggherren.querySelector('.delhode')).toHaveTextContent('1 post uten fast beløp');
      expect(byggherren).toHaveTextContent(/34\.1\.2.*ikke fører frem 1 post uten fast beløp/);
    } else {
      expect(byggherren).toHaveTextContent(/34\.1\.2.*ikke fører frem 2 poster uten fast beløp/);
    }
  }
);
