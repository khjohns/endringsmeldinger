/**
 * Vern for reglene i tabellen i #3647: fristen fullmakten i en annen sak regnes fra, forespørselen etter en
 * godtatt innsigelse, brevet om en rettet varseldato, varseldatoen i et bytte og en retting, byggherrens punkt i et
 * dokument og vedleggene.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { forlengetFrist, hverdagerIForlengelsen } from '../regler/hverdager.ts';
import { utledJournal } from '../sakstyper/register.ts';
import { forlengelseneISakene } from '../utledning/forlengelsene.ts';
import type { Journalrad } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import { minnebane } from './bane.ts';
import { type Data, FRISTKRAV, PAABEROPELSE, sak, vederlagskrav, vedlagt } from './brevsak.ts';
import { FORESPORSELEN } from './innsigelsestilfeller.ts';
import { kjoer, type Forloep } from './kjoerer.ts';
import {
  FAST,
  REGNING,
  SAERSKILT,
  type Sak,
  dokument,
  forhold,
  godta,
  paaberopt,
  postene,
  svikt,
  tekst,
  varsle,
} from './omleggingsforloep.ts';

const grunnene = (journal: Journalrad[]) =>
  utledJournal(journal, KJERNE).begrensninger.map((b) => b.grunn);

/** Journalen når `fra` er byttet ut med `til` i det siste lagrede brevet. */
function medSisteBrev(s: Sak, fra: string, til: string): Journalrad[] {
  const journal = structuredClone(s.journal);
  const siste = journal.at(-1)!;
  const foer = JSON.stringify(siste.data);
  expect(foer).toContain(fra);
  siste.data = JSON.parse(foer.replaceAll(fra, til)) as Data;
  return journal;
}
const dagenEtter = (dato: string) => forlengetFrist(dato, 1);

describe('fristen fullmakten i en annen sak regnes fra (GFK-U29 punkt 7 og 8, EO-U77 punkt 4)', () => {
  it('teller dagene byggherren har godkjent, og ikke dagene som bare gjelder hvis innsigelsen etter punkt 33.6.1 ikke fører fram', async () => {
    const forloep: Forloep = {
      id: 'fullmakten',
      rader: [],
      start: null,
      kontroller: [],
      steg: [
        { handling: 'krav', spor: 'forhold', underkategori: 'irregulaer_endring', navn: 'K-g1' },
        { handling: 'krav', spor: 'frist', frister: [{ frist_id: 1, dager: 10 }], navn: 'K-f1' },
        {
          handling: 'brev',
          navn: 'D3',
          svar: [
            { spor: 'forhold', navn: 'S-g1', resultat: 'godkjent', varslet_i_tide: true },
            {
              spor: 'frist',
              navn: 'S-f1',
              varsel_i_tide: true,
              spesifisering_i_tide: false,
              maatte_forstaa: 4,
              hindring: true,
              dager: 10,
            },
          ],
        },
      ],
    };
    const u = await (await kjoer(forloep, minnebane({ sakstittel: 'Fasaden' }))).utledning();
    const { forFullmakten: tattMed } = forlengelseneISakene([{ sakId: 'KOE-1', u }]);
    expect(tattMed).toEqual([{ sakId: 'KOE-1', fristId: 1, dager: 4, grunnlag: 'godkjent' }]);
    // Fristen 18.12.2026 blir 22.12. De 10 dagene i den andre saken er 23.12–1.1, uten 25., 26. og 27.12 og 1.1.
    const fristen = forlengetFrist('2026-12-18', tattMed[0]!.dager);
    expect(fristen).toBe('2026-12-22');
    expect(hverdagerIForlengelsen(fristen, 10)).toBe(6);
  });
});

describe('forespørselen etter en godtatt innsigelse etter punkt 32.2 (VS-U168, VS-U163 punkt 4)', () => {
  it('totalentreprenøren kan svare på forespørselen fra før godtakelsen, for seg eller i et nytt krav', () => {
    const s = paaberopt();
    const rad = s.send('BH', FORESPORSELEN);
    const henvisningen = {
      hendelse: rad.event_id,
      element: (rad.data.utsagn as { id: string }[])[0]!.id,
      dato: rad.tidsstempel.slice(0, 10),
    };
    forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: false });
    godta(s, 'forhold');
    const svaret = {
      type: 'foresporselssvar',
      svarer_paa: [henvisningen],
      utdypning: 'Dagene kan ikke beregnes ennå.',
    };
    const kravet = {
      ...FRISTKRAV,
      innhold: { ...FRISTKRAV.innhold, svarer_paa: [henvisningen] },
    };
    expect(s.avvisning('TE', svaret)).toBeNull();
    expect(s.avvisning('TE', kravet)).toBeNull();
    s.send('TE', kravet);
    expect(s.u().begrensninger).toEqual([]);
    expect(s.u().spor.frist.foresporsler).toMatchObject([{ svar: s.krav('frist') }]);
  });
});

describe('brevet om en rettet varseldato (VS-U146 punkt 11)', () => {
  it('viser til brevet datoen sto i, også når det er sendt andre brev etterpå', () => {
    const s = paaberopt();
    const epost = dokument(s, '33.4', '2026-09-29');
    const krav = s.send('TE', {
      ...FRISTKRAV,
      innhold: { ...FRISTKRAV.innhold, viser_til: [epost] },
    });
    const senere = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    const brev = tekst(
      s.send('TE', { type: 'retting_av_varseldato', varsel: epost.varsel, til: '2026-09-28' })
    );
    expect([krav.data.brevnummer, senere.data.brevnummer]).toEqual([2, 3]);
    expect(brev).toContain(
      'Totalentreprenøren har i brev K201-KOE-017-02 av 4. oktober 2026 oppgitt at varselet etter punkt 33.4 i totalentreprenørens brev av 29. september 2026 ble sendt 29. september 2026. Datoen er feil. Varselet ble sendt 28. september 2026.'
    );
  });

  it('sier hvilket arbeid varselet gjelder, når kravet bygger på flere varsler etter punkt 34.4 (TK-58, VS-U146 punkt 8)', () => {
    const s = svikt();
    const a = dokument(s, '34.4', '2026-09-20', 'Graving ved akse 4');
    const b = dokument(s, '34.4', '2026-09-20', 'Grøft ved akse 9');
    s.send(
      'TE',
      vederlagskrav([
        { ...REGNING, varsler: [{ hjemmel: '34.4', ...a }] },
        { ...REGNING, beskrivelse: 'Grøft', varsler: [{ hjemmel: '34.4', ...b }] },
      ])
    );
    const brev = tekst(
      s.send('TE', { type: 'retting_av_varseldato', varsel: b.varsel, til: '2026-09-18' })
    );
    expect(brev).toContain(
      'oppgitt at varselet etter punkt 34.4 om «Grøft ved akse 9» i totalentreprenørens brev av 20. september 2026 ble sendt 20. september 2026.'
    );
    expect(brev).not.toContain('Graving ved akse 4');
  });
});

describe('varseldatoen i et lagret bytte eller en lagret retting (VS-U146 punkt 17, MM-U43 punkt 8, VT-57, SK-151)', () => {
  const byttet = (hjemmel: string) => {
    const s = svikt();
    const a = dokument(s, hjemmel, '2026-09-20', 'Graving');
    const b = dokument(s, hjemmel, '2026-09-21', 'Graving');
    const krav = s.send(
      'TE',
      vederlagskrav([
        { ...(hjemmel === '34.4' ? REGNING : SAERSKILT), varsler: [{ hjemmel, ...a }] },
      ])
    );
    s.send('TE', { type: 'bytte_av_varsel', fra: a.varsel, til: [b] });
    return { s, kravdato: krav.tidsstempel.slice(0, 10) };
  };

  it.each(['34.4', '34.1.3'])(
    'punkt %s: det nye varselet kan være datert samme dag som kravet, men ikke dagen etter',
    (hjemmel) => {
      const { s, kravdato } = byttet(hjemmel);
      const med = (dato: string) => medSisteBrev(s, '"dato":"2026-09-21"', `"dato":"${dato}"`);
      expect(grunnene(s.journal)).toEqual([]);
      expect(grunnene(med(kravdato))).toEqual([]);
      expect(utledJournal(med(dagenEtter(kravdato)), KJERNE).forstaatt).toBe(false);
    }
  );

  it('det nye varselet kan være et brev sendt samme dag som kravet, men ikke dagen etter', () => {
    const etterKravet = (sammeDag: boolean) => {
      const s = svikt();
      const [foer] = varsle(s, '34.4', 'Graving');
      const a = dokument(s, '34.4', '2026-09-20', 'Graving');
      const krav = vederlagskrav([{ ...REGNING, varsler: [{ hjemmel: '34.4', ...a }] }]);
      s.send('TE', krav, sammeDag);
      const nytt = s.send('TE', {
        type: 'send_varsel',
        varsler: [{ hjemmel: '34.4', arbeid: 'Graving' }],
      });
      return { s, fra: a.varsel, foer: foer!, nytt };
    };
    const lovlig = etterKravet(true);
    const element = (lovlig.nytt.data.utsagn as { id: string }[])[0]!.id;
    lovlig.s.send('TE', { type: 'bytte_av_varsel', fra: lovlig.fra, til: [{ varsel: element }] });
    expect(grunnene(lovlig.s.journal)).toEqual([]);

    const { s, fra, foer, nytt } = etterKravet(false);
    const siste = s.send('TE', { type: 'bytte_av_varsel', fra, til: [foer] });
    expect(grunnene(s.journal)).toEqual([]);
    const [bytte] = siste.data.utsagn as { til: Data[] }[];
    const varselet = (nytt.data.utsagn as { id: string }[])[0]!;
    bytte!.til = [
      {
        ...bytte!.til[0],
        id: varselet.id,
        henvisning: { hendelse: nytt.event_id, dato: nytt.tidsstempel.slice(0, 10) },
      },
    ];
    expect(grunnene(s.journal)).toEqual(['Varselet er sendt etter kravet.']);
  });

  it.each([1, 2])(
    'punkt 32.2: varselet i byttet kan være datert samme dag som påberopelsen i versjon %i, men ikke dagen etter',
    (versjon) => {
      const s = sak();
      const a = dokument(s, '32.2', '2026-09-20');
      const b = dokument(s, '32.2', '2026-09-21');
      const paaberopelsene = [];
      for (let i = 0; i < versjon; i++)
        paaberopelsene.push(
          s.send('TE', { ...PAABEROPELSE, utdypning: `Versjon ${i + 1}.`, varsler: [a] })
        );
      const sendt = paaberopelsene.at(-1)!.tidsstempel.slice(0, 10);
      const bytte = { type: 'bytte_av_varsel', fra: a.varsel };
      expect(s.avvisning('TE', { ...bytte, til: [{ ...b, dato: sendt }] })).toBeNull();
      s.send('TE', { ...bytte, til: [b] });
      const med = (dato: string) => medSisteBrev(s, '"dato":"2026-09-21"', `"dato":"${dato}"`);
      expect(grunnene(med(sendt))).toEqual([]);
      expect(grunnene(med(dagenEtter(sendt)))).toEqual([
        'varselet i byttet er sendt etter påberopelsen',
      ]);
    }
  );

  it('punkt 32.2: et lagret bytte prøves mot påberopelsen det gjelder, også når varselet er et brev', () => {
    const s = sak();
    const a = dokument(s, '32.2', '2026-09-20');
    s.send('TE', { ...PAABEROPELSE, varsler: [a] });
    const foer = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    s.send('TE', { ...PAABEROPELSE, utdypning: 'Versjon 2.', varsler: [a] });
    const nytt = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    const [varselFoer] = foer.data.utsagn as { id: string }[];
    const siste = s.send('TE', {
      type: 'bytte_av_varsel',
      fra: a.varsel,
      til: [{ varsel: varselFoer!.id }],
    });
    expect(grunnene(s.journal)).toEqual([]);
    const [bytte] = siste.data.utsagn as { til: Data[] }[];
    bytte!.til[0]!.henvisning = {
      hendelse: nytt.event_id,
      element: (nytt.data.utsagn as { id: string }[])[0]!.id,
      dato: nytt.tidsstempel.slice(0, 10),
    };
    expect(grunnene(s.journal)).toEqual(['varselet i byttet er sendt etter påberopelsen']);
  });

  it.each(['34.4', '32.2', '33.4'])(
    'punkt %s: den rettede datoen kan være samme dag som kravet, men ikke dagen etter',
    (hjemmel) => {
      const s = hjemmel === '32.2' ? sak() : svikt();
      const a = dokument(s, hjemmel, '2026-09-20', hjemmel === '34.4' ? 'Graving' : undefined);
      const krav = s.send(
        'TE',
        hjemmel === '32.2'
          ? { ...PAABEROPELSE, varsler: [a] }
          : hjemmel === '33.4'
            ? { ...FRISTKRAV, innhold: { ...FRISTKRAV.innhold, viser_til: [a] } }
            : vederlagskrav([{ ...REGNING, varsler: [{ hjemmel, ...a }] }])
      );
      const kravdato = krav.tidsstempel.slice(0, 10);
      s.send('TE', { type: 'retting_av_varseldato', varsel: a.varsel, til: '2026-09-18' });
      const med = (dato: string) => medSisteBrev(s, '"til":"2026-09-18"', `"til":"${dato}"`);
      expect(grunnene(med(kravdato))).toEqual([]);
      expect(grunnene(med(dagenEtter(kravdato)))).toEqual([
        `varselet ${a.varsel} er sendt etter kravet som bygger på det`,
      ]);
    }
  );
});

describe('byggherrens punkt i et dokument (KO-150, OV-U150 punkt 1 og 2)', () => {
  it('er ikke totalentreprenørens varsel i et lagret vederlagskrav', () => {
    const s = svikt();
    const d = dokument(s, '34.4', '2026-09-20', 'Graving');
    s.send('TE', vederlagskrav([{ ...REGNING, varsler: [{ hjemmel: '34.4', ...d }] }]));
    expect(grunnene(s.journal)).toEqual([]);
    const journal = structuredClone(s.journal);
    const punktet = (journal.find((r) => r.event_id === d.dokument)!.data.innhold as Data[])[0]!;
    punktet.avsender = 'BH';
    expect(grunnene(journal)).toEqual([
      `vederlagskravet viser til varselet ${d.varsel}, som ikke står i et dokument før den`,
    ]);
  });
});

describe('vedleggene i brevet (LF-156)', () => {
  const [forste, andre] = [randomUUID(), randomUUID()];

  it('vedleggene i journalen i en annen rekkefølge enn i den sendte blanketten gjør saken ikke forstått (BL-16)', () => {
    const s = paaberopt();
    const rad = s.send('TE', { ...vederlagskrav([FAST]), dokumentasjon: [forste, andre] });
    expect(vedlagt(rad)).toEqual([`1 ${forste}.pdf`, `2 ${andre}.pdf`]);
    expect(grunnene(s.journal)).toEqual([]);
    (rad.data.dokumentasjon as Data[]).reverse();
    expect(s.u().begrensninger).toEqual([
      { hendelse: rad.event_id, grunn: 'vedleggslisten avviker fra den sendte blanketten (BL-16)' },
    ]);
  });

  it.each([
    ['begge filene', [forste, andre], true],
    ['bare den ene fila', [forste], false],
  ] as const)(
    '«Brevet er vedlagt» om et varsel med to filer, når %s ligger ved kravet',
    (_, ved, vedlagtHelt) => {
      const s = svikt();
      s.send('TE', {
        ...vederlagskrav([{ ...REGNING, varsler: [{ hjemmel: '34.4', kravet: true }] }]),
        dokumentasjon: [forste, andre],
      });
      const [post] = postene(s);
      const krav = s.send('TE', {
        ...vederlagskrav([
          {
            ...REGNING,
            id: post!.id,
            kostnadsoverslag: 250000,
            varsler: [{ hjemmel: '34.4', varsel: post!.varsler![0]!.id }],
          },
        ]),
        dokumentasjon: [...ved],
      });
      expect(tekst(krav).includes('Brevet er vedlagt.')).toBe(vedlagtHelt);
    }
  );
});
