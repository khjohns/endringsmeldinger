/**
 * Tidslinja i Varden uten oppføringer: det er ingenting å åpne, så hodet er ingen knapp
 * (#1391, funnet fra reviewet av #1373). Like oppføringer gir ikke `each_key_duplicate` (#1393).
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import Tidslinje from '#lib/components/varden/Tidslinje.svelte';
import { brevene, type Brevet } from '#lib/components/varden/lesing.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';

afterEach(cleanup);

describe('Tidslinje', () => {
  it('uten oppføringer kan tidslinja ikke åpnes, og hodet sier at det ikke er noe ennå (#1391)', () => {
    const { container } = render(Tidslinje, { brev: [], datoer: [] });
    expect(container.querySelector('details, summary')).toBeNull();
    expect(screen.getByText('Ingen datoer eller brev ennå.')).toBeInTheDocument();
  });

  it('to like oppgitte datoer i samme brev står begge i tidslinja, uten nøkkelkollisjon (#1393)', () => {
    const d = {
      dato: '2026-10-01',
      hva: 'klar_over_forholdet' as const,
      oppgittAv: 'TE' as const,
      brev: {
        id: 'brev-1',
        nummer: 1,
        registrert: '2026-10-02T10:00:00Z',
        omtale: null,
        art: 'krav' as const,
      },
      spor: [],
    };
    const { container } = render(Tidslinje, { brev: [], datoer: [d, { ...d }], aapen: true });
    expect(container.querySelectorAll('li')).toHaveLength(2);
  });

  describe('lenken til brevet ved et varsel (U-3 i BF-52)', () => {
    const varsel = (avsnitt: string[] | null) => ({
      noekkel: 'v1',
      id: 'v1',
      naar: '2026-10-01',
      hjemmel: '34.4' as const,
      gitt: 'lagt_til' as const,
      arbeid: null,
      brev: {
        id: 'brev-5',
        nummer: 5,
        registrert: '2026-10-02T10:00:00Z',
        omtale: null,
        art: 'registrert',
        avsnitt,
      } as unknown as Brevet,
    });

    it('akseptfristen står utenfor de sammenlagte varslene på sporsiden', () => {
      const { container } = render(Tidslinje, {
        brev: [],
        datoer: [],
        aapen: false,
        fasteFrister: true,
        varsler: [varsel(null)],
        frister: [
          {
            noekkel: 'frist',
            naar: '2026-11-01',
            hva: 'Akseptfrist',
            kilde: 'Brev 2',
            krevd: true,
          },
        ],
      });
      expect(container.querySelector('details')?.open).toBe(false);
      expect(screen.getByText('Akseptfrist')).toBeVisible();
      expect(screen.getByText('1. november 2026').closest('details')).toBeNull();
    });

    it('viser brevet uten å lukke det, også når det alt vises på smal skjerm (som lenken i datolinja i tråden)', async () => {
      const onles = vi.fn();
      render(Tidslinje, { brev: [], datoer: [], varsler: [varsel(['Tekst'])], onles });
      await fireEvent.click(screen.getByRole('button', { name: 'brev 5' }));
      expect(onles).toHaveBeenCalledWith('brev-5', true);
    });

    it('korrespondanse uten brevtekst kan ikke vises, og står uten lenke (OV-U80, D-3)', () => {
      render(Tidslinje, { brev: [], datoer: [], varsler: [varsel(null)], onles: vi.fn() });
      expect(screen.queryByRole('button', { name: 'brev 5' })).toBeNull();
      expect(screen.getByText(/brev 5/)).toBeInTheDocument();
    });
  });

  it.each([
    [
      '34.3.3',
      ['P1 Graving'],
      'varselet etter punkt 34.3.3 kom for sent',
      'For kravpost: P1 Graving',
    ],
    [
      '34.4',
      ['P1 Graving', 'P2 Spunting'],
      'totalentreprenøren ikke varslet før arbeidet ble igangsatt (punkt 34.4)',
      'For kravpostene: P1 Graving og P2 Spunting',
    ],
    [
      '34.4',
      [],
      'totalentreprenøren ikke varslet før arbeidet ble igangsatt (punkt 34.4)',
      'Arbeidet varselet gjelder: Arbeid ved akse D',
    ],
  ] as const)(
    'innsigelsen etter punkt %s mot %j som ikke står mot noen kravpost, står med datoen, det den gjaldt og brevet (IV-32, LV-U109)',
    (hjemmel, kravposter, ordene, gjaldt) => {
      const brev = { id: 'brev-4', nummer: 4, registrert: '2026-10-20', sendt: null, art: 'svar' };
      render(Tidslinje, {
        brev: [],
        datoer: [],
        innsigelser: [
          {
            noekkel: 'i',
            naar: '2026-10-20',
            hjemmel,
            kravposter: [...kravposter],
            uavklartFor: null,
            aarsaker: kravposter.length
              ? [
                  {
                    art: 'annet_varsel',
                    post: null,
                    brev: { ...brev, id: 'b3', nummer: 3 } as unknown as Brevet,
                  },
                ]
              : [
                  {
                    art: 'ingen_kravpost',
                    post: null,
                    brev: { ...brev, id: 'b6', nummer: 6 } as unknown as Brevet,
                  },
                ],
            arbeid: 'Arbeid ved akse D',
            brev: { ...brev, avsnitt: ['Tekst'] } as unknown as Brevet,
          },
        ],
        onles: vi.fn(),
      });
      const raden = screen.getByRole('listitem');
      expect(raden).toHaveTextContent(
        `20. oktober 2026 Byggherren gjorde gjeldende i brev 4 at ${ordene} ${gjaldt} ${kravposter.length ? 'Kravposten viser nå til varselet i brev 3' : 'Ingen kravpost i kravet i brev 6 viser til varselet'}`
      );
      expect(screen.getByRole('button', { name: 'brev 4' })).toBeInTheDocument();
    }
  );

  it('en oppgitt dato står med parten skrevet fullt ut, ikke forkortelsen (språkfila, «Partene»)', () => {
    const d = {
      dato: '2026-10-01',
      hva: 'klar_over_utgiftene' as const,
      oppgittAv: 'TE' as const,
      brev: {
        id: 'brev-5',
        nummer: 5,
        registrert: '2026-10-02T10:00:00Z',
        omtale: null,
        art: 'krav' as const,
      },
      spor: [],
    };
    render(Tidslinje, { brev: [], datoer: [d], aapen: true });
    expect(screen.getByText('Oppgitt av totalentreprenøren i brev 5')).toBeInTheDocument();
  });

  it('LV-U44, LV-U45: brevet etter registrert korrespondanse får brevnummeret, ikke versjonen, og det registrerte brevet får ikke noe nummer', () => {
    const dokument = (id: string, nummer: number | null, tittel: string | null, tid: string) => ({
      art: 'dokument',
      versjon: 0,
      dokument: {
        id,
        avsender: 'TE',
        registrert: tid,
        spor: [],
        krav: [],
        svar: [],
        utsagn: [],
        opplysninger: [],
        dokumentasjon: [],
        brevnummer: nummer,
        merking: nummer === null ? null : `K201-KOE-017-0${nummer}`,
        deresRef: [],
        korrespondansetype: null,
        brevtittel: tittel,
        brevtekst: tittel === null ? null : [{ laast: 'Teksten.' }],
      },
    });
    const journal = [
      {
        ...dokument('brev-a', 1, 'Krav om endring i sak KOE-17', '2026-10-01T08:00:00Z'),
        versjon: 2,
      },
      { ...dokument('registrert', null, null, '2026-10-02T08:00:00Z'), versjon: 3 },
      {
        ...dokument('brev-b', 2, 'Krav om vederlagsjustering i sak KOE-17', '2026-10-03T08:00:00Z'),
        versjon: 4,
      },
    ];
    const tomt = {
      krav: [],
      kravUtenforRekken: [],
      svar: [],
      svarUtenforRekken: [],
      svarPaaVarsler: [],
      varsler: {},
      kravpostvarsler: [],
      tidligereVarsler: [],
      foresporsler: [],
    };
    const u = {
      journal,
      registrerteBrev: [],
      sammeKorrespondanse: [],
      datoopplysninger: [],
      spor: { forhold: tomt, vederlag: tomt, frist: tomt },
      bortfalt: { forhold: tomt, vederlag: tomt, frist: tomt },
    } as unknown as Utledning;
    const brev = brevene(u);
    expect(brev.map((b) => b.nummer)).toEqual([1, null, 2]);

    const { container } = render(Tidslinje, { brev, datoer: [], aapen: true });
    const linjer = [...container.querySelectorAll('li')].map((li) => li.textContent ?? '');
    expect(linjer[1]).toContain('Korrespondanse');
    expect(linjer[1]).not.toMatch(/Brev \d/);
    // LV-U44: kilden har brevets nummer i saken, ikke versjonen i journalen.
    expect(linjer[2]).toContain('Brev 2 sendt av totalentreprenøren');
    expect(container.textContent).not.toMatch(/Brev 4|K201-KOE-017-04/);
  });

  it('brevet står med hva det gjør, ikke merkingen og den frosne tittelen, og nummeret står i kilden (prototypen grunnlagsoversikt.html, oppdragsgiver 06.11)', () => {
    const brevet = (
      id: string,
      nummer: number,
      avsender: 'TE' | 'BH',
      art: Brevet['art'],
      spor: Brevet['spor']
    ): Brevet => ({
      id,
      nummer,
      avsender,
      lagtTilAv: avsender,
      registrert: `2026-10-0${nummer}T08:00:00Z`,
      sendt: null,
      spor,
      art,
      viserTil: null,
      forhold: null,
      merking: `K201-KOE-017-0${nummer}`,
      deresRef: [],
      omtale: null,
      brevtittel: 'Lang tittel i sak KOE-17',
      avsnitt: null,
      beskrivelse: null,
      vedlegg: [],
      varselhjemler: [],
      svarPaaVarselet: {},
      korrespondansetype: null,
      sendemaate: null,
      kategori: null,
      ikkeFyltUt: null,
      retter: null,
      rettetAv: null,
      ogsaaLagtTil: [],
      sammeOppgittAv: [],
      vistI: null,
    });
    const { container } = render(Tidslinje, {
      brev: [
        brevet('a', 1, 'TE', 'krav', ['forhold']),
        brevet('b', 2, 'TE', 'krav', ['vederlag']),
        brevet('c', 3, 'BH', 'svar', ['frist']),
        brevet('d', 4, 'TE', 'trekk', ['forhold', 'vederlag']),
      ],
      datoer: [],
      aapen: true,
    });
    const hva = [...container.querySelectorAll('.hva')].map((p) => p.textContent);
    expect(hva).toEqual([
      'Påberopelse av forholdet',
      'Krav om vederlagsjustering',
      'Svar på kravet om fristforlengelse',
      'Trekk av påberopelsen',
    ]);
    expect(container.textContent).not.toMatch(/K201-KOE|Lang tittel/);
    expect(container.querySelectorAll('.kilde')[2].textContent).toBe(
      'Brev 3 sendt av byggherren kl.\u00a010.00'
    );
  });
});
