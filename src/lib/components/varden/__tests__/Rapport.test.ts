/**
 * Rapportsiden (BF-53, #3101). Rapporten er regnet av kjernen fra journalene i `rapportprosjekt.ts`,
 * og tallene i forventningene er regnet for hånd av beløpene der etter MM-U45, EO-U59 og EO-U64.
 * U-punktene er kilden for visningen.
 */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { KJERNE } from '#kjerne/versjon.ts';
import Rapport from '#lib/components/varden/Rapport.svelte';
import { rapportvisning, type Kolonne } from '#lib/components/varden/rapporten.ts';
import type { Kolonnevalg } from '#lib/components/varden/rapportvalg.ts';
import { SLIK_LESES_SUMMENE, type Rapportsvaret } from '#lib/kontroll/rapport.ts';
import { rapportsvaret } from '#lib/kontroll/rapportsvaret.ts';
import { eksempelrapporten } from './rapporten';
import { vindusbredde } from './vardenOppsett';

let rapport: Rapportsvaret;
const TOMT = () => rapportsvaret([], new Date('2026-12-22T09:42:00Z'), KJERNE);

beforeAll(async () => {
  rapport = await eksempelrapporten();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const rent = (t: string | null | undefined) => (t ?? '').replace(/\s+/g, ' ').trim();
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
const aapneAlle = () => fireEvent.click(screen.getByRole('button', { name: 'Åpne alle gruppene' }));
/** Raden for saken i tabellen, med teksten i hver celle. */
const raden = (kode: string) => {
  const rad = screen
    .getAllByRole('row')
    .find((r) => r.querySelector('.saken .kode')?.textContent === kode)!;
  return [...rad.children].map((c) => rent([...c.childNodes].map((n) => n.textContent).join(' ')));
};
/** Cellen som tekst: verdien og linjene i hver verdi. */
const cellerFor =
  (r: typeof rapport, kode: string) =>
  (kolonne: Kolonne, valg: Kolonnevalg = 'alle') => {
    const v = rapportvisning(r);
    const rad = v.grupper.flatMap((g) => g.rader).find((x) => x.kode === kode)!;
    return v
      .celle(rad, kolonne, valg)
      .map((x) => [x.tekst, ...x.linjer.map((l) => l.tekst)].map(rent));
  };
const cellen = (kode: string, kolonne: Kolonne, valg?: Kolonnevalg) =>
  cellerFor(rapport, kode)(kolonne, valg);

describe('rapportsiden (BF-53)', () => {
  it('nøkkeltallene er summene fra kjernen, og uenigheten legges ikke til dem (U-2, U-15, D-10, D-11)', () => {
    vis();
    const tekst = rent(screen.getByRole('region', { name: 'Summene for prosjektet' }).textContent);
    expect(tekst).toContain(
      'Vederlag krevd utenfor EO 9 498 000 kr 5 krav med beløp · 1 uten beløp · 3 bestrider en EO'
    );
    expect(tekst).toContain(
      'Vederlag i endringsordrer 1 060 000 kr 8 poster med beløp i 5 endringsordrer'
    );
    expect(tekst).toContain('1 post uten beløp · overslag 120 000 kr');
    expect(tekst).toContain('1 fradrag uten beløp er ikke trukket fra');
    expect(tekst).toContain(
      'Uenighet om endringsordrer 180 000 kr Differansen i 2 krav som bestrider en post · 1 der differansen ikke kan regnes'
    );
    expect(tekst).toContain('Fristforlengelse krevd utenfor EO 5 krav 1 varslet');
    expect(tekst).toContain('Endringsordrer med fristforlengelse 1 endringsordre');
  });

  it('sier når og med hvilken regelversjon rapporten er regnet ut, og har den felles forklaringen med stolpen til slutt (U-1, U-4, U-13, U-17)', () => {
    vis();
    expect(rent(screen.getByText(/Begge parter ser samme rapport/).textContent)).toBe(
      `Sakene slik de står nå. Regnet ut 22. desember 2026 kl. 10.42. Regelversjon ${rapport.regelversjon}. Begge parter ser samme rapport.`
    );
    const spoersmaalene = [...document.querySelectorAll('.forklaring dt')].map(
      (d) => d.textContent
    );
    expect(spoersmaalene).toEqual([
      ...SLIK_LESES_SUMMENE.map((s) => s.spoersmaal),
      'Hva viser stolpen under et krevd beløp?',
    ]);
  });

  it('gruppene er lukket først, delsummene står i kolonnen de summerer, og et forhold uten saker står i én linje (U-2, U-5)', async () => {
    vis();
    const gruppen = screen.getByRole('button', { name: 'Endringer' });
    expect(gruppen.getAttribute('aria-expanded')).toBe('false');
    const rad = [...gruppen.closest('tr')!.children].map((c) =>
      rent([...c.children].map((n) => n.textContent).join(' '))
    );
    expect(rad.slice(1)).toEqual([
      '4 058 000 kr 3 krav · 3 bestrider en EO',
      '575 000 kr 3 med beløp',
      '2 krav',
      '1 endringsordre',
    ]);
    expect(screen.getByText('Ingen saker: Force majeure.')).toBeTruthy();
    await aapneAlle();
    expect(gruppen.getAttribute('aria-expanded')).toBe('true');
  });

  it('kravene som inngår i en endringsordre, står under den, eller har merket når den er i en annen gruppe (U-8, S-3)', () => {
    const v = rapportvisning(rapport);
    const endringer = v.grupper.find((g) => g.gruppe === 'endring')!.rader;
    const koder = endringer.map((r) => (r.under ? `${r.under} > ${r.kode}` : r.kode));
    expect(koder.slice(-6)).toEqual([
      'KOE-18',
      'EO-1',
      'EO-1 > KOE-1',
      'EO-1 > KOE-2',
      'EO-4',
      'EO-4 > KOE-13',
    ]);
    expect(endringer.find((r) => r.kode === 'KOE-10')!.merker).toEqual(['Inngår i EO-2']);
    expect(endringer.find((r) => r.kode === 'KOE-18')!.merker).toEqual(['Påberopelsen trukket']);
  });

  it('en sak uten påberopelse står etter gruppene uten tall (KT-U12 punkt 4)', async () => {
    vis();
    expect(raden('KOE-19').filter(Boolean)).toEqual([
      'KOE-19 Ny dør mot lasterampen Påberopelsen er ikke sendt',
    ]);
    expect(
      rapportvisning(rapport).gruppeFor.has(
        rapport.saker.find((s) => s.kode === 'koe' && s.loepenummer === 19)!.sak_id
      )
    ).toBe(false);
  });

  it('et ukjent beløp står med ordet og aldri som 0, og kravposten uten beløp står ved beløpet (U-7, D-4)', () => {
    expect(cellen('KOE-4', 'krevdVederlag')).toEqual([['Regningsarbeid']]);
    expect(cellen('KOE-5', 'krevdVederlag')).toEqual([['640 000 kr', '1 kravpost uten beløp']]);
    expect(cellen('KOE-7', 'krevdVederlag')).toEqual([['Ikke krevd']]);
    expect(cellen('KOE-7', 'krevdFrist')).toEqual([['Varslet']]);
  });

  it('det subsidiære standpunktet står under det prinsipale, og fristene står hver for seg (U-6, U-7)', () => {
    expect(cellen('KOE-8', 'svarVederlag')).toEqual([['Avslått', 'Subsidiært 860 000 kr']]);
    expect(cellen('KOE-8', 'svarFrist')).toEqual([['Avslått', 'Subsidiært 6 dager']]);
    expect(cellen('KOE-4', 'krevdFrist').map(([dager]) => dager)).toEqual(['15 dager', '5 dager']);
  });

  it('enigheten om et avslag mot en post i en endringsordre viser posten som står, og ikke 0 kr eller 0 dager (EO-U73 ledd 1, #3308)', () => {
    const enighet = { virkning: 'virksom' as const, uten_fast_beloep: [] };
    const v1 = { navn: 'V1', endringsordre: 'EO-14' };
    const rad = rapport.koene.find(
      (k) => k.sak_id === rapport.saker.find((x) => x.kode === 'koe' && x.loepenummer === 5)!.sak_id
    )!;
    const med = (over: Partial<typeof rad>) =>
      cellerFor(
        { ...rapport, koene: rapport.koene.map((k) => (k === rad ? { ...k, ...over } : k)) },
        'KOE-5'
      );
    const vederlag = (e: object) =>
      med({ vederlag: { ...rad.vederlag, enigheter: [{ ...enighet, beloep: null, ...e }] } })(
        'enighetVederlag'
      );
    expect(vederlag({ avslaatt: [{ ...v1, beloep: 180_000 }] })).toEqual([
      ['Avslaget godtatt', 'V1 i EO-14 ble stående på 180 000 kr'],
    ]);
    expect(vederlag({ avslaatt: [{ ...v1, beloep: null }] })).toEqual([
      ['Avslaget godtatt', 'V1 i EO-14 ble stående uten beløp'],
    ]);
    expect(vederlag({ avslaatt: [] }), 'det bestridte er et avslag uten post').toEqual([
      ['Avslaget godtatt'],
    ]);
    expect(vederlag({ beloep: 70_000, avslaatt: [{ ...v1, beloep: 180_000 }] })).toEqual([
      ['70 000 kr', 'Avslaget godtatt: V1 i EO-14 ble stående på 180 000 kr'],
    ]);
    expect(vederlag({ beloep: 0 }), 'posten skal bli 0 kr').toEqual([['0 kr']]);

    const navn = { id: 'x', betegnelse: 'Overtakelse', siste_betegnelse: 'Overtakelse' };
    const frister = [
      {
        ...navn,
        dager: null,
        avslaatt: [
          { ...v1, navn: 'F1', dager: 20 },
          { ...v1, navn: 'F2', dager: 5, frist: 'Tett bygg' },
        ],
      },
    ];
    expect(
      med({
        frist: { ...rad.frist, krav: null, svar: null, enigheter: [{ ...enighet, frister }] },
      })('enighetFrist')
    ).toEqual([
      [
        'Avslaget godtatt',
        'F1 i EO-14 ble stående på 20 dager',
        'F2 i EO-14 ble stående på 5 dager for Tett bygg',
      ],
    ]);
  });

  it.each([
    ['poster', { uten_beloep: 1 }, '1 post uten beløp'],
    ['fradrag', { fradrag_uten_beloep: 1 }, '1 fradrag uten beløp er ikke trukket fra'],
  ])(
    'har endringsordrene bare %s uten beløp, står «Uten beløp» og ikke 0 kr (MM-U45 punkt 2)',
    (_, uten, linja) => {
      const bareUkjent = structuredClone(rapport);
      Object.assign(bareUkjent.hele_prosjektet.i_endringsordrer, {
        sum: 0,
        poster: 0,
        endringsordrer: 0,
        uten_beloep: 0,
        fradrag_uten_beloep: 0,
        overslag: { sum: 0, poster: 0 },
        ...uten,
      });
      vis({ rapport: bareUkjent });
      const tallet = screen.getByText('Vederlag i endringsordrer', {
        selector: 'dt',
      }).parentElement!;
      expect([...tallet.querySelectorAll('dd:not(.vis)')].map((d) => rent(d.textContent))).toEqual([
        'Uten beløp',
        linja,
      ]);
    }
  );

  it.each([
    ['krav', { uten_beloep: 1 }, '1 uten beløp'],
    ['varsler', { varslet: 1 }, '1 varslet'],
  ])(
    'er det bare %s uten beløp utenfor endringsordrene, står «Uten beløp» og ikke 0 kr (MM-U45 punkt 2)',
    (_, uten, linja) => {
      const bareUkjent = structuredClone(rapport);
      Object.assign(bareUkjent.hele_prosjektet.krevd, {
        sum: 0,
        krav: 0,
        uten_beloep: 0,
        varslet: 0,
        bestrider: 0,
        ...uten,
      });
      vis({ rapport: bareUkjent });
      const tallet = screen.getByText('Vederlag krevd utenfor EO', {
        selector: 'dt',
      }).parentElement!;
      expect([...tallet.querySelectorAll('dd:not(.vis)')].map((d) => rent(d.textContent))).toEqual([
        'Uten beløp',
        linja,
      ]);
    }
  );

  it('et krav som er falt bort, står dempet med merket og uten stolpe (VS-U146 punkt 12)', () => {
    const cellene = (stilling: 'krevd' | 'falt_bort') => {
      const r = structuredClone(rapport);
      const koe = r.koene.find(
        (k) =>
          k.vederlag.stilling === 'krevd' &&
          k.vederlag.krav?.beloep &&
          k.frist.stilling === 'krevd' &&
          k.frist.krav?.frister.length === 1
      )!;
      koe.vederlag = { ...koe.vederlag, stilling, uten_svar: null };
      koe.frist = { ...koe.frist, stilling, uten_svar: null };
      const v = rapportvisning(r);
      const rad = v.grupper.flatMap((g) => g.rader).find((x) => x.sakId === koe.sak_id)!;
      return (['krevdVederlag', 'krevdFrist'] as const).map((k) => v.celle(rad, k, 'alle')[0]!);
    };
    const merkene = (c: ReturnType<typeof cellene>) =>
      c.map((x) => JSON.stringify(x.linjer).includes('"Falt bort"'));
    const [krevd, falt] = [cellene('krevd'), cellene('falt_bort')];
    expect(merkene(krevd)).toEqual([false, false]);
    expect(krevd.map((c) => c.dempet)).toEqual([false, false]);
    expect(krevd[0]).toHaveProperty('stolpe');
    expect(merkene(falt)).toEqual([true, true]);
    expect(falt.map((c) => c.dempet)).toEqual([true, true]);
    expect(falt[0]).not.toHaveProperty('stolpe');
    expect(falt.map((c) => c.tekst)).toEqual(krevd.map((c) => c.tekst));
  });

  it('en trukket påberopelse uten krav har merket, også når ingen av sporene sier det (U-8)', () => {
    const uten = structuredClone(rapport);
    const koe = uten.koene.find((k) => k.saksbetegnelse === 'paaberopelsen_trukket')!;
    koe.vederlag = { ...koe.vederlag, stilling: 'ikke_krevd', krav: null };
    const rad = rapportvisning(uten)
      .grupper.flatMap((g) => g.rader)
      .find((r) => r.sakId === koe.sak_id)!;
    expect(rad.merker).toEqual(['Påberopelsen trukket']);
  });

  it('lista på smal skjerm har beløpet i posten og differansen, og ikke svaret som mangler (U-12, U-15)', () => {
    const v = rapportvisning(rapport);
    const rad = v.grupper.flatMap((g) => g.rader).find((r) => r.kode === 'KOE-3')!;
    expect(v.celle(rad, 'krevdVederlag', 'liste')[0]!.linjer.map((l) => rent(l.tekst))).toEqual([
      'Bestrider V1 i EO-1',
      'Posten er på 300 000 kr · differanse 120 000 kr',
    ]);
  });

  it('kravet uten svar har datoen og dagene, og begge datoene med parten når de er ulike (U-9)', () => {
    expect(cellen('KOE-9', 'svarVederlag')).toEqual([
      ['Svar ikke registrert', 'Sendt 20. nov. 2026', '32 dager'],
    ]);
    const to = structuredClone(rapport);
    const koe = to.koene.find((k) => k.vederlag.uten_svar)!;
    koe.vederlag.uten_svar!.sendt = [
      { dato: '2026-11-12', oppgitt_av: 'TE' },
      { dato: '2026-11-14', oppgitt_av: 'BH' },
    ];
    const v = rapportvisning(to);
    const rad = v.grupper.flatMap((g) => g.rader).find((r) => r.sakId === koe.sak_id)!;
    expect(
      v
        .celle(rad, 'svarVederlag', 'alle')[0]!
        .linjer.slice(0, 2)
        .map((l) => rent(l.tekst))
    ).toEqual([
      'Sendt 12. nov. 2026 ifølge totalentreprenøren',
      'Sendt 14. nov. 2026 ifølge byggherren',
    ]);
  });

  it('kravet som bestrider, viser posten og differansen, også mot et avslag og en post uten beløp (U-15, D-10)', () => {
    expect(cellen('KOE-3', 'krevdVederlag', 'samlet')[0]!.slice(0, 3)).toEqual([
      '420 000 kr',
      'Bestrider V1 i EO-1',
      'Posten er på 300 000 kr · differanse 120 000 kr',
    ]);
    expect(cellen('KOE-3', 'iBrevet')).toEqual([['300 000 kr', 'V1 i EO-1']]);
    expect(cellen('KOE-17', 'krevdVederlag')).toEqual([
      ['60 000 kr', 'Bestrider avslaget i EO-1', 'Differanse 60 000 kr'],
    ]);
    expect(cellen('KOE-14', 'krevdVederlag')).toEqual([
      ['160 000 kr', 'Bestrider V3 i EO-5', 'Differansen kan ikke regnes'],
    ]);
  });

  it('endringsordren skiller brevet fra det som telles, og linja forklarer postene (U-16, D-11)', async () => {
    expect([cellen('EO-3', 'iBrevet'), cellen('EO-3', 'telles')]).toEqual([
      [['75 000 kr']],
      [['0 kr']],
    ]);
    expect(cellen('EO-5', 'iBrevet')).toEqual([
      ['140 000 kr', 'V3 uten beløp', 'V3 bestridt i KOE-14'],
    ]);
    expect(cellen('EO-6', 'iBrevet')).toEqual([['60 000 kr', 'Fradrag V2 uten beløp']]);
    vis();
    await aapneAlle();
    expect(raden('EO-3')[0]).toContain(
      'Uten krav om endringsordre · V1 på 75 000 kr er erstattet av V1 i EO-4'
    );
    expect(raden('EO-4')[0]).toContain(
      'Omfatter KOE-13 · V1 erstatter V1 på 75 000 kr i EO-3. Tillegg 20 000 kr'
    );
    expect(raden('EO-5')[0]).toContain('V3 er regningsarbeid uten beløp, overslag 120 000 kr');
    expect(raden('EO-6')[0]).toContain('V2 er et fradrag uten beløp og er ikke trukket fra');
  });

  it('en kode i linja åpner gruppen og setter fokus på saken (U-16)', async () => {
    Element.prototype.scrollIntoView = vi.fn();
    vis();
    await fireEvent.click(screen.getByText('EO-4', { selector: '.info a' }));
    await vi.waitFor(() => expect(document.activeElement?.textContent).toContain('EO-4'));
    expect(screen.getByRole('button', { name: 'Endringer' }).getAttribute('aria-expanded')).toBe(
      'true'
    );
  });

  it('stolpen står bare ved kravene som teller i summen (U-13)', () => {
    const v = rapportvisning(rapport);
    const stolper = v.grupper.flatMap((g) =>
      g.rader.flatMap((r) => {
        const [c] = v.celle(r, 'krevdVederlag', 'samlet');
        return c?.stolpe ? [[r.kode, c.stolpe]] : [];
      })
    );
    expect(stolper).toEqual([
      ['KOE-8', 26],
      ['KOE-9', 57],
      ['KOE-15', 3],
      ['KOE-5', 13],
      ['KOE-16', 100],
    ]);
  });

  it('«Alle kolonner» står fra 1260 px, og under 800 px står sakene som liste uten kolonnevalg (U-3, U-12)', () => {
    const valgene = () =>
      screen.queryAllByRole('radio').map((r) => r.closest('label')!.textContent?.trim());
    vindusbredde(1259);
    vis();
    expect(valgene()).toEqual(['Samlet', 'Vederlag', 'Fristforlengelse']);
    cleanup();
    vindusbredde(1260);
    vis();
    expect(valgene()).toEqual(['Samlet', 'Vederlag', 'Fristforlengelse', 'Alle kolonner']);
    cleanup();
    vindusbredde(799);
    vis();
    expect(valgene()).toEqual([]);
    expect(screen.queryByRole('table')).toBeNull();
    expect(
      within(screen.getByRole('region', { name: 'Hele prosjektet' })).getByText(/9.498.000/)
    ).toBeTruthy();
  });

  it('et prosjekt uten saker har nøkkeltallene med 0 og knappen for Excel (U-11)', () => {
    vis({ rapport: TOMT() });
    expect(screen.getAllByText(/^0.kr$/)).toHaveLength(3);
    expect(screen.getByText('Ingen krav om endringsordre eller endringsordrer ennå.')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByRole('button', { name: 'Last ned som Excel' })).toBeTruthy();
  });

  it('en feil ved nedlastingen står ved knappen, og en feil ved lastingen har «Prøv igjen»', async () => {
    vis({ hentExcel: () => Promise.reject(new Error('nei')) });
    await fireEvent.click(screen.getByRole('button', { name: 'Last ned som Excel' }));
    expect(await screen.findByText(/Excel-fila ble ikke hentet/)).toBeTruthy();
    cleanup();
    const onproevIgjen = vi.fn();
    vis({ rapport: null, feil: true, onproevIgjen });
    await fireEvent.click(screen.getByRole('button', { name: 'Prøv igjen' }));
    expect(onproevIgjen).toHaveBeenCalledOnce();
  });

  // Codex av #3416: spørringen beholdt rapporten, så verken feilen eller forklaringen sto på siden.
  it('hindrer lista over teamene en ny henting, står forklaringen i stedet for den forrige rapporten (DL-U21 punkt 2)', () => {
    const teamhindring = 'Løsningen har ikke fått svar fra Catenda på over 72 timer.';
    vis({ feil: true, teamhindring });
    expect(screen.getByText(teamhindring)).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Summene for prosjektet' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Last ned/ })).toBeNull();
  });
});
