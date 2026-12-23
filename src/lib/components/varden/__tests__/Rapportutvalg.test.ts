/**
 * Utvalget, søket, filtrene, sorteringen og adressen i rapporten (U-5, T-1–T-9 i BF-53, #3101).
 * Rapporten er regnet av kjernen, og beløpene i forventningene er regnet for hånd av
 * `rapportprosjekt.ts` etter MM-U45, EO-U59 og EO-U64.
 */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import Rapport from '#lib/components/varden/Rapport.svelte';
import { rapportvisning, type Rapportrad } from '#lib/components/varden/rapporten.ts';
import { sakeneI, sakeneMed } from '#lib/components/varden/rapportutvalg.ts';
import {
  lesRapportvalg,
  skrivRapportvalg,
  STANDARDVALG,
  UTVALGENE,
  type Filter,
  type Rapportvalg,
  type Utvalg,
} from '#lib/components/varden/rapportvalg.ts';
import type { Rapportsvaret } from '#lib/kontroll/rapport.ts';
import { demorapporten, RAPPORTPROSJEKTET, RAPPORTPUNKTET } from '#lib/kjernesak/demorapport.ts';
import { DEMOPROSJEKT, lagDemosak } from '#lib/kjernesak/demosak.ts';
import { eksempelrapporten } from './rapporten';
import { vindusbredde } from './vardenOppsett';

let rapport: Rapportsvaret;
beforeAll(async () => {
  rapport = await eksempelrapporten();
});
beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const rent = (t: string | null | undefined) => (t ?? '').replace(/\s+/g, ' ').trim();
const koden = (sakId: string) => {
  const s = rapport.saker.find((x) => x.sak_id === sakId)!;
  return `${s.kode!.toUpperCase()}-${s.loepenummer}`;
};
const kodene = (sakene: ReadonlySet<string>) =>
  [...sakene].map(koden).sort((a, b) => a.localeCompare(b, 'nb', { numeric: true }));
const vist = (valg: Partial<Rapportvalg>) => rapportvisning(rapport, { ...STANDARDVALG, ...valg });
const radkodene = (rader: Rapportrad[]) =>
  rader.map((r) => (r.under ? `${r.under} > ${r.kode}` : r.kode));
const setningen = (utvalg: Utvalg, r = rapport) =>
  rent(
    rapportvisning(r, { ...STANDARDVALG, utvalg })
      .regnestykket!.map((l) => (typeof l === 'string' ? l : 'fet' in l ? l.fet : l.kode))
      .join('')
  );
const vis = (over: Record<string, unknown> = {}) =>
  render(Rapport, {
    rapport,
    hentExcel: async () => new Blob(),
    prosjektNavn: 'Skolebygg Nord',
    sakslenke: (id: string) => `/p1/${id}`,
    saksliste: '/p1',
    rapportside: '/p1/rapport',
    ...over,
  });
const knapp = (name: string | RegExp) => screen.getByRole('button', { name });
/** Kodene i radene som er synlige i tabellen. */
const synlige = () =>
  [...document.querySelectorAll('tbody:not([hidden]) .saken .kode')].map((k) => k.textContent);

describe('utvalget bak et nøkkeltall (U-5)', () => {
  it('har like mange saker som kjernen har telt', () => {
    const { krevd, frist } = rapport.hele_prosjektet;
    const eo = (utvalg: Utvalg) =>
      kodene(sakeneI(utvalg, rapport)).filter((k) => k.startsWith('EO'));
    expect(sakeneI('krevd', rapport).size).toBe(krevd.krav + krevd.uten_beloep + krevd.varslet);
    expect(kodene(sakeneI('uenighet', rapport)).filter((k) => k.startsWith('KOE'))).toHaveLength(
      krevd.bestrider
    );
    expect(sakeneI('frist', rapport).size).toBe(frist.krav + frist.varslet);
    expect(eo('frist-i-eo')).toHaveLength(frist.endringsordrer);
    expect(eo('i-eo')).toEqual(['EO-1', 'EO-2', 'EO-3', 'EO-4', 'EO-5', 'EO-6']);
  });

  it('kravene som inngår, følger endringsordren, og uenigheten har endringsordrene som er bestridt (U-15)', () => {
    expect(kodene(sakeneI('frist-i-eo', rapport))).toEqual(['EO-1', 'KOE-1', 'KOE-2']);
    expect(kodene(sakeneI('uenighet', rapport))).toEqual([
      'EO-1',
      'EO-5',
      'KOE-3',
      'KOE-14',
      'KOE-17',
    ]);
  });

  it('sumraden står ikke når kolonnen med summen er byttet bort (U-5)', async () => {
    vis({ valg: { ...STANDARDVALG, utvalg: 'krevd' } });
    expect(screen.getByRole('rowheader', { name: 'Hele prosjektet' })).toBeTruthy();
    await fireEvent.click(screen.getByRole('radio', { name: 'Fristforlengelse' }));
    expect(screen.queryByRole('rowheader', { name: 'Hele prosjektet' })).toBeNull();
  });

  it('uenigheten viser kolonnene for vederlaget også når «Alle kolonner» ikke får plass (U-3, U-15)', async () => {
    vindusbredde(1000);
    vis({ valg: { ...STANDARDVALG, kolonner: 'alle' } });
    await fireEvent.click(knapp('Vis kravene som bestrider'));
    expect(screen.getByRole('columnheader', { name: 'I brevet' })).toBeTruthy();
  });

  it('regnestykket nevner sakene etter nummeret, uansett rekkefølgen i svaret', () => {
    const snudd = {
      ...rapport,
      koene: rapport.koene.toReversed(),
      endringsordrene: rapport.endringsordrene.toReversed(),
    };
    for (const utvalg of UTVALGENE)
      expect(setningen(utvalg, snudd)).toBe(setningen(utvalg, rapport));
  });

  it('regnestykket forklarer summen, og det som ikke er med (U-5, D-10, D-11)', () => {
    expect(setningen('krevd')).toBe(
      '9 498 000 kr er summen av 5 krav: KOE-5 (640 000 kr), KOE-8 (1 240 000 kr), KOE-9 (2 750 000 kr), KOE-15 (68 000 kr) og KOE-16 (4 800 000 kr). 1 krav uten beløp vises også, men er ikke med i beløpet: KOE-4 (regningsarbeid).'
    );
    expect(setningen('i-eo')).toBe(
      '1 060 000 kr er summen av 8 poster med beløp i 5 endringsordrer: EO-1 (480 000 kr), EO-2 (285 000 kr), EO-4 (95 000 kr), EO-5 (140 000 kr) og EO-6 (60 000 kr). V3 i EO-5 er uten beløp og er ikke med. Overslaget er 120 000 kr. V2 i EO-6 er et fradrag uten beløp og er ikke trukket fra. Det gjør summen for høy. V1 i EO-3 er erstattet og telles ikke.'
    );
    expect(setningen('uenighet')).toBe(
      '180 000 kr er differansen i KOE-3 (420 000 kr minus 300 000 kr i V1 i EO-1) og KOE-17 (60 000 kr minus 0 kr for avslaget i EO-1). Differansen i KOE-14 kan ikke regnes, fordi V3 i EO-5 er uten beløp. Beløpet legges ikke til noen sum.'
    );
    expect(setningen('frist')).toBe(
      '5 krav om fristforlengelse: KOE-4 (15 dager og 5 dager), KOE-5 (20 dager), KOE-8 (12 dager), KOE-9 (25 dager) og KOE-12 (21 dager). 1 varsel vises også, men er ikke med i antallet: KOE-7. Dagene legges ikke sammen.'
    );
    expect(setningen('frist-i-eo')).toBe(
      '1 endringsordre har fristforlengelse: EO-1 (8 dager). Dagene legges ikke sammen.'
    );
  });

  it('med flere enn seks saker står antallet uten lenker (U-5)', () => {
    const mange = structuredClone(rapport);
    const mal = mange.koene.find((k) => k.vederlag.stilling === 'krevd')!;
    for (let i = 0; i < 2; i++)
      mange.koene.push({ ...structuredClone(mal), sak_id: `kopi-${i}`, sakstittel: 'Kopi' });
    expect(setningen('krevd', mange)).toMatch(/^9 498 000 kr er summen av 7 krav\. 1 krav uten/);
  });

  it('viser sakene, markerer feltet som er med i tallet, og sier at kravet uten beløp ikke er det (T-3)', async () => {
    vis();
    await fireEvent.click(knapp('Vis vederlagskravene'));
    expect(knapp('Vis vederlagskravene').getAttribute('aria-pressed')).toBe('true');
    expect(synlige().sort()).toEqual(['KOE-15', 'KOE-16', 'KOE-4', 'KOE-5', 'KOE-8', 'KOE-9']);
    expect(document.querySelectorAll('td.merket')).toHaveLength(5);
    const uten = screen.getByText('Ikke med i beløpet').closest('tr')!;
    expect(uten.textContent).toContain('KOE-4');
    expect(uten.querySelector('.merket')).toBeNull();
    // Bare summen utvalget forklarer, står i sumraden.
    const sumraden = screen.getByRole('row', { name: /^Hele prosjektet/ });
    const cellene = [...sumraden.querySelectorAll('td')].map((c) => rent(c.textContent));
    expect(cellene.map(Boolean)).toEqual([true, false, false, false]);
  });

  it('regnestykket for uenigheten sier at partene er enige, også når posten er uten beløp (EO-U74)', () => {
    const enige = { ...rapport, koene: rapport.koene.map((k) => ({ ...k })) };
    for (const k of enige.koene)
      if (k.bestrider)
        k.bestrider = {
          ...k.bestrider,
          differansene:
            koden(k.sak_id) === 'KOE-14'
              ? k.bestrider.differansene.map((d) => ({ ...d, differanse: 0, enige: true }))
              : [],
        };
    expect(setningen('uenighet', enige)).toMatch(
      /^180 000 kr er differansen i KOE-14 \(partene er enige om svaret på kravet\)\. /
    );
  });

  it('uenigheten viser kolonnene for vederlaget uten sumrad, og «Fjern utvalget» gir fokus tilbake (U-15)', async () => {
    vis();
    await fireEvent.click(knapp('Vis kravene som bestrider'));
    expect(screen.getByRole('radio', { name: 'Vederlag' })).toBeChecked();
    expect(screen.queryByText('Hele prosjektet')).toBeNull();
    await fireEvent.click(knapp('Fjern utvalget'));
    await vi.waitFor(() => expect(document.activeElement).toBe(knapp('Vis kravene som bestrider')));
    expect(screen.getByText('Hele prosjektet')).toBeTruthy();
  });

  it('en lenke til en sak utenfor utvalget viser alle sakene og går til raden (U-16)', async () => {
    vis({ valg: { ...STANDARDVALG, finn: 'EO-3' } });
    await fireEvent.click(screen.getByText('EO-4', { selector: '.info a' }));
    await vi.waitFor(() => expect(document.activeElement?.textContent).toContain('EO-4'));
    expect(screen.getByRole('searchbox', { name: 'Finn sak' })).toHaveValue('');
  });
});

describe('søket og filtrene (U-5, T-1 og T-2)', () => {
  it.each<[Filter, string[]]>([
    ['uten-beloep', ['EO-5', 'EO-6', 'KOE-4', 'KOE-5']],
    [
      'ikke-med',
      [
        'EO-3',
        'KOE-1',
        'KOE-2',
        'KOE-3',
        'KOE-6',
        'KOE-10',
        'KOE-11',
        'KOE-13',
        'KOE-14',
        'KOE-17',
        'KOE-18',
      ],
    ],
  ])('filteret %s tar med sakene forklaringen sier', (filter, forventet) => {
    expect(kodene(sakeneMed(filter, rapport))).toEqual(forventet);
  });

  it('«Uten registrert svar» følger svarene kjernen har funnet at mangler', () => {
    const uten = rapport.koene.filter(
      (k) => k.forhold.uten_svar || k.vederlag.uten_svar || k.frist.uten_svar
    );
    expect(sakeneMed('uten-svar', rapport)).toEqual(new Set(uten.map((k) => k.sak_id)));
    expect(kodene(sakeneMed('uten-svar', rapport))).not.toContain('KOE-15');
  });

  it('søket treffer koden, tittelen og forholdet', () => {
    const treff = (finn: string) => kodene(vist({ finn }).vises);
    expect(treff('koe-16')).toEqual(['KOE-16']);
    expect(treff(' FJELL ')).toEqual(['KOE-4']);
    expect(treff('ved grunnen')).toEqual(['KOE-4', 'KOE-16']);
  });

  it('et søk avslutter utvalget, åpner gruppene med treff og skjuler delsummene, og gruppene står som før etterpå', async () => {
    vis();
    await fireEvent.click(knapp('Endringer'));
    await fireEvent.click(knapp('Vis fristkravene'));
    const feltet = screen.getByRole('searchbox', { name: 'Finn sak' });
    await fireEvent.input(feltet, { target: { value: 'fjell' } });
    expect(knapp('Vis fristkravene').getAttribute('aria-pressed')).toBe('false');
    expect(synlige()).toEqual(['KOE-4']);
    expect(screen.getByText(/Viser 1 av 25 saker/)).toBeTruthy();
    expect(screen.queryByText('Hele prosjektet')).toBeNull();
    await fireEvent.input(feltet, { target: { value: '' } });
    expect(knapp('Endringer').getAttribute('aria-expanded')).toBe('true');
    expect(knapp('Andre forhold byggherren har risikoen for').getAttribute('aria-expanded')).toBe(
      'false'
    );
  });

  it('uten treff står det, og «Vis alle sakene» fjerner søket', async () => {
    vis();
    const feltet = screen.getByRole('searchbox', { name: 'Finn sak' });
    await fireEvent.input(feltet, { target: { value: 'finnes ikke' } });
    expect(screen.getByText('Ingen saker passer med «finnes ikke».')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
    await fireEvent.click(knapp('Vis alle sakene'));
    expect(feltet).toHaveValue('');
    expect(screen.getByRole('table')).toBeTruthy();
  });

  it('«Uten beløp» viser kolonnene for vederlaget når bare fristen sto (T-2)', async () => {
    vis({ valg: { ...STANDARDVALG, kolonner: 'frist' } });
    await fireEvent.click(knapp('Uten registrert svar 9'));
    expect(screen.getByRole('radio', { name: 'Fristforlengelse' })).toBeChecked();
    await fireEvent.click(knapp('Uten beløp 4'));
    expect(screen.getByRole('radio', { name: 'Vederlag' })).toBeChecked();
  });

  it('brikken har antallet, slås av igjen og sier hvilke saker den tar med (T-2, T-4)', async () => {
    vis();
    await fireEvent.click(knapp('Uten beløp 4'));
    expect(screen.getByText(/der et vederlagskrav, en post eller et fradrag er uten/)).toBeTruthy();
    expect(synlige()).toHaveLength(4);
    await fireEvent.click(knapp('Uten beløp 4'));
    expect(screen.getByText('Hele prosjektet')).toBeTruthy();
  });
});

describe('sorteringen og grupperingen (U-5, T-9)', () => {
  const endringer = (sortering: Rapportvalg['sortering']) =>
    radkodene(vist({ sortering }).grupper.find((g) => g.gruppe === 'endring')!.rader);

  it('etter beløpet står kravene i summen først, størst først, og flatt med merket', () => {
    const rader = endringer({ etter: 'vederlag', synkende: true });
    expect(rader.slice(0, 3)).toEqual(['KOE-9', 'KOE-8', 'KOE-15']);
    expect(rader.slice(-2)).toEqual(['EO-1', 'EO-4']);
    expect(rader.some((k) => k?.includes('>'))).toBe(false);
    const koe1 = vist({ sortering: { etter: 'vederlag', synkende: true } })
      .grupper.flatMap((g) => g.rader)
      .find((r) => r.kode === 'KOE-1')!;
    expect(koe1.merker).toEqual(['Inngår i EO-1']);
  });

  it('et krav uten tall står sist blant kravene som teller, også når de minste står først', () => {
    const svikt = vist({ sortering: { etter: 'vederlag', synkende: false } }).grupper.find(
      (g) => g.gruppe === 'svikt'
    )!;
    const koder = radkodene(svikt.rader);
    expect(koder.indexOf('KOE-16')).toBeLessThan(koder.indexOf('KOE-4'));
  });

  it('kolonnehodene sorterer, størst først ved første klikk', async () => {
    vis();
    const [vederlag] = screen.getAllByRole('button', { name: 'Krevd' });
    await fireEvent.click(vederlag!);
    expect(vederlag!.closest('th')!.getAttribute('aria-sort')).toBe('descending');
    await fireEvent.click(vederlag!);
    expect(vederlag!.closest('th')!.getAttribute('aria-sort')).toBe('ascending');
    // Kolonnen med beløpene står ikke i «Fristforlengelse», så sakene står etter nummeret der.
    await fireEvent.click(screen.getByRole('radio', { name: 'Fristforlengelse' }));
    expect(screen.getByRole('columnheader', { name: 'Sak' })).toHaveAttribute(
      'aria-sort',
      'ascending'
    );
  });

  it('på smal skjerm følger rekkefølgen det nedtrekkslista sier, uansett retningen i adressen (U-5, U-12)', () => {
    vindusbredde(390);
    vis({
      valg: {
        ...STANDARDVALG,
        gruppert: false,
        sortering: { etter: 'vederlag', synkende: false },
      },
    });
    const koder = [...document.querySelectorAll('.saken .kode')].map((k) => k.textContent);
    expect(koder.slice(0, 2)).toEqual(['KOE-16', 'KOE-9']);
  });

  it('uten grupper står kravene etter koden og endringsordrene i en egen del', async () => {
    vis();
    await fireEvent.click(screen.getByRole('checkbox', { name: 'Grupper etter forhold' }));
    const koder = synlige();
    expect(koder.slice(0, 3)).toEqual(['KOE-1', 'KOE-2', 'KOE-3']);
    // KOE-19 er uten påberopelse og er ikke en endringsordre.
    expect(koder.slice(18)).toEqual(['KOE-19', 'EO-1', 'EO-2', 'EO-3', 'EO-4', 'EO-5', 'EO-6']);
    expect(screen.getByRole('rowheader', { name: 'Endringsordrer' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Åpne alle gruppene' })).toBeNull();
  });
});

describe('adressen (T-6)', () => {
  it('har bare valgene som avviker fra standarden, og leses tilbake til de samme valgene', () => {
    expect(skrivRapportvalg(STANDARDVALG)).toBe('');
    const valg: Rapportvalg = {
      kolonner: 'alle',
      utvalg: null,
      filter: 'uten-svar',
      finn: 'dør & vindu',
      sortering: { etter: 'frist', synkende: true },
      gruppert: false,
      aapne: ['endring', 'uten_krav'],
      lukket: ['svikt'],
    };
    expect(lesRapportvalg(new URLSearchParams(skrivRapportvalg(valg)))).toEqual(valg);
    const utvalg = { ...STANDARDVALG, utvalg: 'i-eo' as const };
    expect(skrivRapportvalg(utvalg)).toBe('?utvalg=i-eo');
    expect(lesRapportvalg(new URLSearchParams('?utvalg=i-eo'))).toEqual(utvalg);
  });

  it('en verdi som ikke finnes, gir standardvalget, og et søk går foran et utvalg', () => {
    const les = (adresse: string) => lesRapportvalg(new URLSearchParams(adresse));
    expect(les('utvalg=x&vis=y&kolonner=z&sorter=q&aapne=w,endring')).toEqual({
      ...STANDARDVALG,
      aapne: ['endring'],
    });
    expect(les('utvalg=krevd&finn=fjell').utvalg).toBeNull();
  });

  it('leseren som kommer tilbake fra en sak, står på raden (U-5)', async () => {
    const sakId = rapport.koene.find((k) => koden(k.sak_id) === 'KOE-9')!.sak_id;
    vis({ tilbakeTil: sakId });
    await vi.waitFor(() => expect(document.activeElement?.id).toBe(`rad-${sakId}`));
    expect(knapp('Endringer').getAttribute('aria-expanded')).toBe('true');
  });
});

describe('smal skjerm (U-12)', () => {
  it('«Filter og visning» åpner filtrene, sorteringen og grupperingen', async () => {
    vindusbredde(390);
    vis();
    expect(screen.queryByRole('group', { name: 'Vis bare' })).toBeNull();
    await fireEvent.click(knapp('Filter og visning'));
    await fireEvent.click(
      within(screen.getByRole('group', { name: 'Vis bare' })).getByRole('button', {
        name: 'Uten beløp 4',
      })
    );
    expect(knapp('Filter og visning (1)')).toBeTruthy();
    await fireEvent.change(screen.getByRole('combobox', { name: 'Sorter etter' }), {
      target: { value: 'vederlag' },
    });
    expect(
      [...document.querySelectorAll('ul:not([hidden]) .saken .kode')].map((k) => k.textContent)
    ).toEqual(['KOE-5', 'KOE-4', 'EO-5', 'EO-6']);
  });
});

describe('rapporten i demoruta (#3101)', () => {
  it('kjernen regner de samme summene av journalene i demoen som av prosjektet', () => {
    const demo = demorapporten();
    expect(demo.hele_prosjektet).toEqual(rapport.hele_prosjektet);
    expect(demo.saker).toHaveLength(25);
  });

  it('hver sak i rapporten kan åpnes', async () => {
    for (const { sak_id, kode, loepenummer } of demorapporten().saker) {
      const sak = lagDemosak(RAPPORTPROSJEKTET, RAPPORTPUNKTET.id, 'TE', sak_id);
      expect(sak.sakId).toBe(sak_id);
      expect(sak.journal().length, `${kode}-${loepenummer}`).toBeGreaterThan(0);
      await expect(sak.hent(DEMOPROSJEKT, sak_id)).resolves.toBeTruthy();
    }
  });

  it('sier at Excel-fila ikke er med, uten knappen', () => {
    vis({ hentExcel: null });
    expect(screen.getByText('Excel-fila er ikke med i demoen.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Last ned som Excel' })).toBeNull();
  });
});
