/**
 * Brevhodet, stempelet og meldingen i Varden (#1466, #1467). Kildene er
 * LV-U90 for brevhodet, system.md («Mønstre»,
 * raden Stempel) for stempelet, og `innlogging.html:306` og system.md («Hver farge betyr én ting»)
 * for meldingen.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/svelte';
import Brev from '#lib/components/varden/Brev.svelte';
import {
  HODET,
  SKJEMA,
  brevrefFra,
  type Gjelderlinje,
} from '#lib/components/varden/tekster/index.ts';

const linja = (l: Gjelderlinje) => `${l.foer}${l.lenke ?? ''}${l.etter}`;

afterEach(cleanup);

const brev = (ekstra: Record<string, unknown> = {}) =>
  render(Brev, {
    avsender: 'BH',
    merking: 'K201-KOE-005-06',
    dato: '20. oktober 2026',
    tittel: 'Svar på krav om vederlagsjustering',
    avsnitt: [{ gjelder: 'svar', laast: 'Byggherren svarer.' }],
    ...ekstra,
  });

it('viser hele den låste teksten i et punkt, med overskriften for seg (#1824)', () => {
  brev({
    avsnitt: [
      {
        gjelder: 'endringsordre',
        punkt: 'endringen',
        overskrift: 'Endringen',
        laast: 'Endringen\n\nByggherren pålegger endringen.\n\nDen gjelder kulverten.',
      },
    ],
  });
  expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('Endringen');
  const avsnittene = screen.getByTestId('laast-tekst').querySelectorAll('p');
  expect(Array.from(avsnittene, (p) => p.textContent)).toEqual([
    'Byggherren pålegger endringen.',
    'Den gjelder kulverten.',
  ]);
});

describe('Brevhodet', () => {
  it('viser partene fullt ut og referanser med ledeteksten over verdien (LV-U90, sprak.md «Partene»)', () => {
    brev({ deresRef: ['K201-KOE-005-05'] });
    const hode = screen.getByRole('article').querySelector('header')!;
    const tekst = hode.textContent!.replace(/\s+/g, ' ');
    expect(tekst).toContain('Byggherren');
    expect(tekst).toContain('Totalentreprenøren');
    expect([...hode.querySelectorAll('dt')].map((felt) => felt.textContent)).toEqual([
      'Deres ref.:',
      'Vår ref.:',
      'Dato:',
    ]);
    expect([...hode.querySelectorAll('dd')].map((felt) => felt.textContent?.trim())).toEqual([
      'K201-KOE-005-05',
      'K201-KOE-005-06',
      '20. oktober 2026',
    ]);
    expect(tekst).not.toContain('Sak:');
    expect(tekst).not.toMatch(/\((TE|BH)\)/);
  });

  it('Deres ref. har én kode per linje, i rekkefølgen kjernen frøs dem (LV-U49, U-2 i BF-07)', () => {
    brev({ deresRef: ['K201-KOE-005-03', 'K201-KOE-005-07'] });
    const dd = screen.getByTestId('deres-ref');
    expect(dd.querySelectorAll('br')).toHaveLength(1);
    expect(dd.textContent!.replace(/\s+/g, ' ').trim()).toBe('K201-KOE-005-03K201-KOE-005-07');
  });

  it('uten koder står ledeteksten «Deres ref.:» med tom verdi (LV-U91, U-3 i BF-07)', () => {
    brev();
    const dd = screen.getByTestId('deres-ref');
    expect(dd.previousElementSibling).toHaveTextContent('Deres ref.:');
    expect(dd.textContent!.trim()).toBe('');
  });

  it('arket har ikke stempelet «Sendt …», som står utenfor arket (LV-U102)', () => {
    brev();
    expect(screen.queryByTestId('stempel')).toBeNull();
    expect(screen.getByRole('article')).not.toHaveTextContent('Sendt');
  });

  const hodet = {
    prosjektnavn: null,
    kontraktsnavn: null,
    websak_saksnummer: null,
    avsender: { navn: 'Kari Lund', organisasjon: 'Oslobygg KF' },
    mottaker: { navn: 'Per Moen', stilling: null, organisasjon: 'Eksempelbygg AS' },
    kopi: [],
  };

  it.each(['BH', 'TE'] as const)(
    'avsenderens organisasjon står fet over parten, og mottakerens organisasjon står fet, i brevet fra %s (LV-U102)',
    (avsender) => {
      brev({ avsender, brevhode: hodet });
      const hode = screen.getByRole('article').querySelector('header')!;
      expect(hode.querySelector('.avsender b')).toHaveTextContent('Oslobygg KF');
      expect(hode.querySelector('.avsender .part')).toHaveTextContent(
        avsender === 'BH' ? 'Byggherren' : 'Totalentreprenøren'
      );
      expect(hode.querySelector('.mottaker b')).toHaveTextContent('Eksempelbygg AS');
      expect(hode.querySelector('.mottaker b')?.nextElementSibling).toHaveTextContent(
        'v/ Per Moen'
      );
      expect(hode.querySelector('img') !== null, 'logoen bare hos byggherren').toBe(
        avsender === 'BH'
      );
    }
  );

  it('uten organisasjon står parten én gang, og mottakeren uten organisasjon har ingen fet linje (LV-U102)', () => {
    brev({
      brevhode: {
        ...hodet,
        avsender: { navn: 'Kari Lund', organisasjon: null },
        mottaker: { navn: 'Per Moen', stilling: null, organisasjon: null },
      },
    });
    const hode = screen.getByRole('article').querySelector('header')!;
    expect(hode.querySelector('.avsender')!.textContent).toBe('Byggherren');
    expect(hode.querySelector('.mottaker b')).toBeNull();
  });

  it.each([
    ['BH', ['Oslobygg KF', 'Oslo kommune']],
    ['TE', ['Oslobygg KF']],
  ] as const)(
    'bunnteksten i brevet fra %s har avsenderen og dokumentreferansen (LV-U102)',
    (avsender, fra) => {
      brev({ avsender, brevhode: hodet });
      const bunn = screen.getByRole('article').querySelector('footer')!;
      const [foerste, adressen, siste] = bunn.querySelectorAll('p');
      expect([...foerste.children].map((e) => e.textContent)).toEqual(fra);
      // Hodet har ingen opplysninger om avsenderen, så plassen til postadressen står tom (#2937).
      expect(adressen.children).toHaveLength(0);
      expect(siste).toHaveTextContent('K201-KOE-005-06');
    }
  );
});

describe('Henvisningen til kravbrevet i svarskjemaet', () => {
  const kravbrev = {
    id: 'k1',
    nummer: 2,
    registrert: '2026-10-02T08:00:00Z',
    omtale: 'brev K201-KOE-017-02 av 2. oktober 2026',
    art: 'krav' as const,
    avsender: 'TE' as const,
    sendt: null,
  };
  const epost = {
    ...kravbrev,
    nummer: null,
    registrert: '2026-10-05T08:00:00Z',
    omtale: 'totalentreprenørens e-post av 1. oktober 2026',
    art: 'registrert' as const,
  };

  it('viser til brevet i kortform med nummeret i saken, ikke med merkingen brevteksten bruker (oppdragsgiver 05.11 i #1631)', () => {
    // Linja under tittelen fortsetter den, og brevnummeret er lenken (#3020).
    expect(HODET.svar(kravbrev)).toEqual({
      foer: 'i ',
      lenke: 'brev 2',
      etter: ' av 2. oktober 2026',
    });
    // «gjeldende» står når kravet eller påberopelsen har flere versjoner (#3020, #2566).
    expect(linja(HODET.svar(kravbrev, 'krav'))).toBe('i gjeldende krav, brev 2 av 2. oktober 2026');
    expect(linja(HODET.svar(kravbrev, 'påberopelse'))).toBe(
      'i gjeldende påberopelse, brev 2 av 2. oktober 2026'
    );
    expect(SKJEMA.kravSendt(kravbrev.registrert, kravbrev)).toBe(
      'Kravet om vederlagsjustering ble sendt 2. oktober 2026 (brev 2).'
    );
  });

  it('registrert korrespondanse nevner parten og datoen TE oppgir én gang, som avstanden regnes til (LV-U45, #1596)', () => {
    expect(HODET.svar(epost)).toEqual({
      foer: 'i ',
      lenke: 'totalentreprenørens e-post av 1. oktober 2026',
      etter: '',
    });
    expect(SKJEMA.kravSendt(epost.registrert, epost)).toBe(
      'Kravet om vederlagsjustering står i totalentreprenørens e-post av 1. oktober 2026.'
    );
    expect(brevrefFra(epost, 'TE')).toBe('totalentreprenørens e-post av 1. oktober 2026');
    // G-7 i BF-03: et brev i flere spor gir alle sporene, i sakens rekkefølge (#3067).
    expect(linja(HODET.sporet(['frist', 'vederlag']))).toBe(
      'om vederlagsjusteringen og fristforlengelsen'
    );
    expect(brevrefFra(kravbrev, 'TE')).toBe('brev 2 fra TE');
  });

  it('et brev uten omtale får nummeret, parten og datoen', () => {
    expect(linja(HODET.svar({ ...kravbrev, omtale: null }))).toMatch(/^i brev 2 av /);
  });
});

describe('Punktene i brevet (#1824, prototype v4 i BF-14)', () => {
  it('hvert punkt har overskriften som overskrift, hvert avsnitt for seg, og utdypningen under punktet sitt', () => {
    brev({
      avsender: 'TE',
      avsnitt: [
        {
          punkt: 'innledning',
          laast: 'Kravet erstatter totalentreprenørens krav i brev K201-KOE-005-03.',
        },
        {
          punkt: 'P1',
          overskrift: '1. Vederlagsjustering',
          laast: '1. Vederlagsjustering\n\nP1 Graving.',
          utdypning: 'Begrunnelsen for P1.',
        },
        { punkt: 'P2', laast: 'P2 Rør.' },
        {
          punkt: 'forbehold',
          overskrift: '2. Forbehold',
          laast: '2. Forbehold',
          utdypning: 'Forbeholdet.',
        },
      ],
    });
    const overskrifter = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(overskrifter).toEqual(['1. Vederlagsjustering', '2. Forbehold']);
    const tekst = screen.getByTestId('laast-tekst');
    expect([...tekst.querySelectorAll('p')].map((p) => p.textContent)).toEqual([
      'Kravet erstatter totalentreprenørens krav i brev K201-KOE-005-03.',
      'P1 Graving.',
      'Begrunnelse',
      'Begrunnelsen for P1.',
      'P2 Rør.',
      'Forbeholdet.',
    ]);
    // V4 og V11 i brevform C: ledeteksten «Begrunnelse» bare der punktet har låst tekst. I
    // punktet «Forbehold» er overskriften den.
    const parten = [...tekst.querySelectorAll('.partstekst')];
    expect(parten.map((d) => d.querySelector('.ledetekst')?.textContent ?? null)).toEqual([
      'Begrunnelse',
      null,
    ]);
  });

  it('står overskriften ikke først i den låste delen, vises hele den låste delen, så ingen tekst faller bort', () => {
    brev({
      avsender: 'TE',
      avsnitt: [{ punkt: 'P1', overskrift: '1. Vederlagsjustering', laast: 'P1 Graving.' }],
    });
    const tekst = screen.getByTestId('laast-tekst');
    expect([...tekst.querySelectorAll('p')].map((p) => p.textContent)).toEqual(['P1 Graving.']);
  });

  it('et avsnitt uten punkter står som før, med den låste teksten (kontrollsak)', () => {
    brev();
    expect(screen.queryAllByRole('heading', { level: 3 })).toEqual([]);
    expect(screen.getByTestId('laast-tekst').textContent).toContain('Byggherren svarer.');
  });

  it('viser lagslinjer, kravposter og tabelltekst som vanlige avsnitt i format 1 (#2547)', () => {
    const setning = 'Byggherren godkjenner enhetsprisene.';
    const rader = 'Post\tBeløp\nP1\t10 kr\nSum\t10 kr';
    brev({
      sendt: '2026-10-20T08:12:00Z',
      avsnitt: [
        {
          gjelder: 'svar',
          punkt: 'P1',
          overskrift: 'Spunt',
          laast: `Spunt\n\nP1 Spunt langs nordveggen\n\nPrinsipalt\n\nSubsidiært, hvis innsigelsen fører frem\n\n${setning}`,
        },
        {
          gjelder: 'svar',
          punkt: 'oversikt',
          overskrift: 'Oversikt',
          laast: `Oversikt\n\n${rader}`,
        },
      ],
    });
    const tekst = screen.getByTestId('laast-tekst');
    expect([...tekst.querySelectorAll('p')].map((p) => p.textContent)).toEqual([
      'P1 Spunt langs nordveggen',
      'Prinsipalt',
      'Subsidiært, hvis innsigelsen fører frem',
      setning,
      rader,
    ]);
    expect(tekst.querySelector('table, .postlinje, .lagslinje, b')).toBeNull();
  });

  it('et punkt for en kravpost uten kravposten først har ingen linje for kravposten (kontrollsak)', () => {
    brev({
      avsnitt: [
        {
          gjelder: 'svar',
          punkt: 'P1',
          overskrift: 'Spunt',
          laast: 'Spunt\n\nByggherren godkjenner enhetsprisene.',
        },
      ],
    });
    expect(screen.getByTestId('laast-tekst').querySelector('.postlinje')).toBeNull();
  });
});
