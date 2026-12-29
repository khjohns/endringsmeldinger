import { expect, it } from 'vitest';
import { render } from '@testing-library/svelte';
import {
  FRISTKRAV,
  PAABEROPELSE,
  sak,
  svar,
  fastSum,
  vederlagskrav,
  vederlagssvar,
} from '#kjerne/tester/brevsak.ts';
import { forhold, tekst, type Sak } from '#kjerne/tester/omleggingsforloep.ts';
import type { Svarutkast } from '#kjerne/kommandoer/kommando.ts';
import { betegnelse } from '#kjerne/utledning/visning.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { fullmaktsverdi } from '../../../../../server/fullmakt.ts';
import { fullmaktsvisning } from '../../godkjenning/fullmakten.ts';
import Fristoversikt from '../Fristoversikt.svelte';

const frister = new Map([
  [1, { dato: '2026-10-31', dagmulktbelagt: true, sats: 5000, tattMed: [], ikkeTattMed: [] }],
]);

function medKrav(antall = 14) {
  const s = sak(
    undefined,
    undefined,
    undefined,
    undefined,
    [{ fristId: 1, nummer: '2', navn: 'Overtakelse' }],
    9
  );
  s.send('TE', PAABEROPELSE);
  s.send('TE', { ...FRISTKRAV, innhold: { frister: [{ frist_id: 1, dager: antall }] } });
  return s;
}

function sendt(hva: 'godkjent' | 'avslaatt' | 'ubesvart' | '32.2', antall = 14, tabell = frister) {
  const s = medKrav(antall);
  if (hva === 'godkjent') forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
  const dager = {
    ...svar(
      'frist',
      s.krav('frist'),
      {
        frist_varsel_ok: true,
        spesifisert_krav_ok: true,
        vilkar_oppfylt: true,
        frister: [{ dager: antall }],
      },
      { resultat: 'godkjent', godkjent_dager: antall }
    ),
    spor: 'frist' as const,
  };
  const avslag = {
    ...svar('forhold', s.krav('forhold'), {
      resultat: hva === '32.2' ? 'paalegg_frafalt' : 'avslaatt',
      grunnlag_varslet_i_tide: hva !== '32.2',
    }),
    spor: 'forhold' as const,
  };
  const brev = {
    type: 'brev',
    svar: hva === 'avslaatt' || hva === '32.2' ? [avslag, dager] : [dager],
  };
  expect(s.avvisning('BH', brev)).toBeNull();
  const verdi = fullmaktsverdi(brev.svar, s.u(), tabell, KJERNE.regler);

  const visning = fullmaktsvisning(verdi, brev);
  const rad = s.send('BH', brev);
  return { s, visning, rad, verdi };
}

it.each(['avslaatt', '32.2', 'ubesvart', 'godkjent'] as const)(
  'Godkjennerens forklaring av 14 dager ved %s forhold (GFK-U29, BF-56 U-8, VS-U169)',
  (hva) => {
    const { visning, rad, verdi } = sendt(hva);
    expect(verdi).toMatchObject({ beloep: 60000, frister: [{ dager: 14, hverdager: 12 }] });
    expect(tekst(rad)).toContain('14 dager');
    expect(visning.linjer[0]!.under).toContain('14 dager');
    const grunn = [...visning.forklaringer, ...visning.linjer.map((l) => l.under)].join(' ');
    if (hva === 'godkjent') expect(grunn).not.toMatch(/avslag|forbehold|forutsetning|hvis/i);
    else if (hva === 'ubesvart') {
      expect(tekst(rad)).toContain('forholdet gir grunnlag for kravet');
      expect(grunn).toMatch(/ubesvart|forbehold|forutsetning|uavklart|hvis|dersom/i);
    } else {
      expect(tekst(rad)).toMatch(/ikke fører frem/);
      expect(grunn).toMatch(/avslag|avslår|avslått|innsigelsen|32\.2/i);
    }
  }
);

it.each([true, false])(
  'Hvis byggherren er enig i forholdet, teller kravene med. Varslet i tide %s (GFK-U41, B-13)',
  (iTide) => {
    const s = medKrav();
    s.send('TE', vederlagskrav([fastSum('Støp', 100000)]));
    const brev = {
      type: 'brev',
      svar: [
        {
          ...svar('forhold', s.krav('forhold'), {
            resultat: 'godkjent',
            grunnlag_varslet_i_tide: iTide,
          }),
          spor: 'forhold' as const,
        },
      ],
    };
    expect(s.avvisning('BH', brev)).toBeNull();
    const verdi = fullmaktsverdi(brev.svar, s.u(), frister, KJERNE.regler);
    expect(verdi).toMatchObject({ beloep: 160000, frister: [{ dager: 14, hverdager: 12 }] });
    const forklaring = fullmaktsvisning(verdi, brev).forklaringer.join(' ');
    const sendt = tekst(s.send('BH', brev));
    if (iTide) {
      expect(sendt).toContain('endringsordre');
      expect(forklaring).not.toMatch(/innsigels|32\.2|for sent/i);
    } else {
      expect(sendt).toContain('innsigelsen om for sent varsel etter punkt 32.2');
      expect(forklaring).toMatch(/innsigels|32\.2|for sent/i);
    }
  }
);

function kortet(s: Sak) {
  const u = s.u();
  const betegnelser = {
    forhold: betegnelse(u, 'forhold'),
    frist: betegnelse(u, 'frist'),
    vederlag: betegnelse(u, 'vederlag'),
  };
  const v = render(Fristoversikt, { u, betegnelser, onles: () => {}, vist: null });
  const t = v.getByRole('region', { name: 'Kravet og svaret' }).textContent!;
  v.unmount();
  return t.replace(/\s+/g, ' ');
}

it('Fristkortet skiller utsendt forbehold fra det senere avslaget (GR-U34 nr. 12 og 14)', () => {
  const { s, rad } = sendt('ubesvart');
  const foer = tekst(rad);
  const ubesvart = kortet(s);
  expect(ubesvart).toContain('forholdet gir grunnlag for kravet');
  expect(ubesvart).not.toMatch(/avsl[aå]/i);
  forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: true });
  const etterAvslag = kortet(s);
  expect(etterAvslag).toContain('brev 4');
  expect.soft(etterAvslag).toMatch(/avsl[aå]|subsidiært/i);
  s.send('TE', { ...PAABEROPELSE, utdypning: 'Pålegget sto også i byggemøtereferatet.' });
  expect(s.u().spor.forhold.gjeldendeSvar).toBeNull();
  expect(tekst(s.journal.find((r) => r.event_id === rad.event_id)!)).toBe(foer);
  const ny = kortet(s);
  expect(ny).toContain('forholdet gir grunnlag for kravet');
  expect.soft(ny).toContain('brev 4');
  expect.soft(ny).toMatch(/avsl[aå]|subsidiært/i);
  expect.soft(ny).not.toContain('Svar på forholdet er ikke registrert');
});

it.each([
  ['søndag uten dagmulkt', frister, 0],
  ['ukjent dagmulkt', new Map(), null],
] as const)('Godkjenneren ser forbeholdet også for en dag med %s', (_, tabell, beloep) => {
  const { verdi, visning, rad } = sendt('ubesvart', 1, tabell);
  expect(tekst(rad)).toContain('forholdet gir grunnlag for kravet');
  expect(verdi.beloep).toBe(beloep);
  expect(visning.forklaringer.join(' ')).toContain('forholdet gir grunnlag for kravet');
});

// VS-U169: Et vilkår om forholdet gjelder alle tall. Innsigelsen etter
// punkt 33.4 avgjør i tillegg om fristen gir null eller de oppgitte dagene.
function innsigelse(s: Sak, antall = 14): Svarutkast {
  return {
    ...svar(
      'frist',
      s.krav('frist'),
      {
        frist_varsel_ok: false,
        spesifisert_krav_ok: true,
        vilkar_oppfylt: true,
        frister: [{ dager: antall }],
      },
      { resultat: 'avslaatt', godkjent_dager: 0 }
    ),
    spor: 'frist',
  };
}

function kontrollerBrev(s: Sak, svarene: Svarutkast[], tabell = frister) {
  const brev = { type: 'brev', svar: svarene };
  expect(s.avvisning('BH', brev)).toBeNull();
  const verdi = fullmaktsverdi(svarene, s.u(), tabell, KJERNE.regler);
  const visning = fullmaktsvisning(verdi, brev);
  const sendt = tekst(s.send('BH', brev));
  expect(s.u().begrensninger).toEqual([]);
  return { verdi, visning, sendt, forklaring: visning.forklaringer.join(' ') };
}

it('Bare dagene er subsidiære når byggherren godkjenner vederlaget og gjør innsigelse etter punkt 33.4', () => {
  const s = medKrav();
  s.send('TE', vederlagskrav([fastSum('Støp', 100000)]));
  forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
  const { verdi, sendt, forklaring, visning } = kontrollerBrev(s, [
    innsigelse(s),
    {
      ...vederlagssvar(s, { P1: { aksepterer: true, vurdering: 'godkjent' } }),
      spor: 'vederlag',
    },
  ]);
  expect(sendt).toContain('33.4');
  expect(verdi.beloep).toBe(160000);
  expect(forklaring).toContain('33.4');
  expect(forklaring).not.toMatch(/avslag|vederlag/i);
  expect(visning.linjer).toMatchObject([
    { navn: 'Fristforlengelse', under: expect.stringContaining('14 dager'), beloep: '60 000 kr' },
    { navn: 'Vederlagsjustering', under: 'Beløpet byggherren godkjenner', beloep: '100 000 kr' },
  ]);
});

it.each([true, false])(
  'Godkjenneren ser både hvorfor ubesvart vederlag teller og når 14 dager gjelder. Punkt 32.2 i tide %s (BF-56 U-8, GFK-U41)',
  (iTide) => {
    const s = medKrav();
    s.send('TE', vederlagskrav([fastSum('Støp', 100000)]));
    const { verdi, sendt, forklaring } = kontrollerBrev(s, [
      {
        ...svar('forhold', s.krav('forhold'), {
          resultat: 'godkjent',
          grunnlag_varslet_i_tide: iTide,
        }),
        spor: 'forhold',
      },
      innsigelse(s),
    ]);
    expect(sendt).toContain('33.4');
    expect(sendt).toContain('14 dager');
    expect(verdi).toMatchObject({
      beloep: 160000,
      frister: [{ dager: 14, hverdager: 12, verdi: 60000, innsigelser: ['33.4'] }],
    });
    expect(verdi.deler).toContainEqual(
      expect.objectContaining({ spor: 'vederlag', kilde: 'kravet', beloep: 100000 })
    );
    expect(forklaring).toMatch(/ikke svarer på|ubesvart/i);
    if (iTide) expect(verdi.forhold).toBeUndefined();
    else {
      expect(verdi.forhold).toEqual({ art: 'avvist', grunner: ['prekludert'] });
      expect(sendt).toContain('32.2');
      expect(forklaring).toContain('32.2');
    }
    expect(forklaring).toContain('33.4');
  }
);

it.each(['godkjent', 'avslaatt'] as const)(
  'Vederlagslinjen forklarer når 100 000 kr gjelder etter punkt 34.1.2. Forholdet er tidligere %s',
  (resultat) => {
    const s = medKrav();
    s.send('TE', vederlagskrav([fastSum('Støp', 100000)]));
    forhold(s, { resultat, grunnlag_varslet_i_tide: true });
    const { verdi, sendt, forklaring, visning } = kontrollerBrev(s, [
      {
        ...vederlagssvar(
          s,
          { P1: { aksepterer: true, vurdering: 'godkjent' } },
          { hovedkrav_varslet_i_tide: false }
        ),
        spor: 'vederlag',
      },
    ]);
    expect(sendt).toContain('34.1.2');
    expect(sendt).toContain('100 000');
    expect(verdi).toMatchObject({
      beloep: 100000,
      deler: [{ spor: 'vederlag', beloep: 100000, subsidiaert: true }],
    });
    if (resultat === 'avslaatt') expect(forklaring).toMatch(/avslaget på forholdet/i);
    expect(visning.linjer[0]!.under).toMatch(/hvis|dersom|subsidiært|34\.1\.2/i);
  }
);

it('Avslag på forholdet og innsigelse etter punkt 33.4 i samme brev har to ulike virkninger', () => {
  const s = medKrav();
  const { verdi, sendt, forklaring } = kontrollerBrev(s, [
    {
      ...svar('forhold', s.krav('forhold'), {
        resultat: 'avslaatt',
        grunnlag_varslet_i_tide: true,
      }),
      spor: 'forhold',
    },
    innsigelse(s),
  ]);
  expect(sendt).toContain('33.4');
  expect(sendt).toContain('14 dager');
  expect(verdi).toMatchObject({
    beloep: 60000,
    frister: [{ dager: 14, innsigelser: ['33.4'] }],
    forhold: { art: 'avvist', grunner: ['avslaatt'] },
  });
  expect(forklaring).toMatch(/avslaget på forholdet/i);
  expect(forklaring).toContain('33.4');
});

it.each(['ubesvart', 'godkjent'] as const)(
  'Ukjent dagmulkt for 14 subsidiære dager når forholdet er %s (GFK-U29 nr. 9, BF-56 U-8)',
  (hva) => {
    const s = medKrav();
    if (hva === 'godkjent') forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
    const { verdi, sendt, forklaring, visning } = kontrollerBrev(s, [innsigelse(s)], new Map());
    expect(sendt).toContain('33.4');
    expect(sendt).toContain('14 dager');
    expect(verdi).toMatchObject({
      beloep: null,
      frister: [{ dager: 14, innsigelser: ['33.4'] }],
    });
    expect(visning.fullmakt).toEqual({ art: 'ubegrenset' });
    expect(forklaring).toMatch(/dagmulkt/i);
    expect(forklaring).toContain('33.4');
  }
);

it('Én subsidiær dag på en søndag er verdt 0 kr, men er fortsatt en dag i brevet', () => {
  const kontroll = sendt('godkjent', 1);
  expect(kontroll.verdi).toMatchObject({ beloep: 0, frister: [{ dager: 1, hverdager: 0 }] });
  expect(kontroll.visning.forklaringer.join(' ')).toMatch(/hverdager|dagmulkt/i);
  const s = medKrav(1);
  forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
  const { verdi, sendt: brev, forklaring, visning } = kontrollerBrev(s, [innsigelse(s, 1)]);
  expect(brev).toContain('33.4');
  expect(brev).toContain('1 dag');
  expect(verdi).toMatchObject({
    beloep: 0,
    gulv: 0,
    frister: [{ dager: 1, hverdager: 0, verdi: 0, innsigelser: ['33.4'] }],
  });
  expect(visning.fullmakt).toEqual({ art: 'beloep', beloep: 0 });
  expect(forklaring).toContain('1 dag');
  expect.soft(forklaring).not.toContain('ingen beløp eller dager');
  expect.soft(forklaring).toMatch(/hverdager|dagmulkt/i);
  expect.soft(forklaring).toContain('33.4');
});
