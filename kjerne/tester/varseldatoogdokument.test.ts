/**
 * Varslene et krav bygger på: datoen når kravet leses (VS-U146 punkt 17, MM-U43 punkt 8), varselet i et trukket
 * krav (VS-U173) og den rettede fila (VS-U174).
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { fristvarslerIDokumenter, varsleneSomKanVelgesEtter } from '../innganger/varselvalget.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { utledJournal } from '../sakstyper/register.ts';
import { tidligereInnsigelser } from '../utledning/innsigelser.ts';
import { varsleneForVederlagskravet } from '../utledning/varslene.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import { type Data, FRISTKRAV, PAABEROPELSE, sak, vederlagskrav } from './brevsak.ts';
import { SVIKT } from './innsigelsessak.ts';
import { svarer, vederlaget } from './innsigelsestilfeller.ts';
import { tekst } from './omleggingsforloep.ts';

type Sak = ReturnType<typeof sak>;
const POST: Record<string, Data> = {
  '34.4': { beskrivelse: 'Graving', oppgjoersform: 'regningsarbeid' },
  '34.1.3': {
    beskrivelse: 'Forstyrrelser',
    saerskilt: 'produktivitet',
    oppgjoersform: 'tilbud',
    beloep: 80000,
  },
  '34.1.2': { beskrivelse: 'Rydding', oppgjoersform: 'tilbud', beloep: 50000 },
};
const posten = (s: Sak) => {
  const krav = s.u().spor.vederlag.gjeldendeKrav;
  return krav ? kravposterI(krav)[0]!.id : undefined;
};
const VEDERLAG = vederlagskrav([{ beskrivelse: 'Graving', oppgjoersform: 'tilbud', beloep: 100 }]);
const SENDT = '2026-09-20';

const nySak = (paaberopelse: Data = SVIKT) => {
  const s = sak();
  s.send('TE', paaberopelse);
  return s;
};

/** Totalentreprenøren legger til et dokument med varselet, eller retter det med en ny fil. */
function dokument(
  s: Sak,
  hjemmel: string,
  filnavn: string,
  rettet?: { hendelse: string; punkt: string },
  korrespondansetype: 'brev' | 'e_post' = 'brev'
) {
  const rad = s.send('TE', {
    type: 'registrert_brev',
    innhold: [
      {
        avsender: 'TE',
        art: 'varsel',
        spor: hjemmel === '33.4' ? 'frist' : 'vederlag',
        hjemmel,
        ...(hjemmel === '33.4' ? {} : { gjelder: 'Graving' }),
        ...(rettet ? { id: rettet.punkt } : {}),
      },
    ],
    sendt: SENDT,
    ...(korrespondansetype === 'brev'
      ? SOM_BREV
      : { korrespondansetype, beskrivelse: SOM_BREV.beskrivelse }),
    dokumentasjon: [randomUUID()],
    ...(rettet ? { retter: rettet.hendelse } : {}),
  });
  (rad.data.dokumentasjon as { filnavn: string }[])[0]!.filnavn = filnavn;
  const punkt = (rad.data.innhold as { id: string; varsel_id: string }[])[0]!;
  return {
    hendelse: rad.event_id,
    punkt: punkt.id,
    valg: { dokument: rad.event_id, varsel: punkt.varsel_id, dato: SENDT },
  };
}

const kravMed = (hjemmel: string, valg: Data, post?: string): Data =>
  hjemmel === '33.4'
    ? { ...FRISTKRAV, innhold: { ...FRISTKRAV.innhold, viser_til: [valg] } }
    : hjemmel === '34.1.2'
      ? vederlagskrav([{ ...POST[hjemmel], ...(post ? { id: post } : {}) }], { viser_til: [valg] })
      : vederlagskrav([
          { ...POST[hjemmel], ...(post ? { id: post } : {}), varsler: [{ hjemmel, ...valg }] },
        ]);

/** Saken slik den leses når varseldatoen i det siste lagrede brevet er `dato`. */
function medDato(s: Sak, dato: string) {
  const journal = structuredClone(s.journal);
  const siste = journal.at(-1)!;
  const foer = JSON.stringify(siste.data);
  expect(foer).toContain(`"dato":"${SENDT}"`);
  siste.data = JSON.parse(foer.replaceAll(`"dato":"${SENDT}"`, `"dato":"${dato}"`)) as Data;
  return utledJournal(journal, KJERNE);
}
const dagen = (tidsstempel: string, dager: number) => {
  const d = new Date(`${tidsstempel.slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dager);
  return d.toISOString().slice(0, 10);
};

describe('et lagret vederlagskrav som viser til et varsel i et dokument (VS-U146 punkt 17, VT-57, SK-151)', () => {
  it.each(['34.4', '34.1.3', '34.1.2'])(
    'punkt %s: datoen kan være samme dag som kravet, men ikke dagen etter',
    (hjemmel) => {
      const s = nySak();
      const { valg } = dokument(s, hjemmel, 'varsel.pdf');
      const krav = s.send('TE', kravMed(hjemmel, valg));
      expect(medDato(s, dagen(krav.tidsstempel, 0)).begrensninger).toEqual([]);
      const etter = medDato(s, dagen(krav.tidsstempel, 1));
      expect(etter.forstaatt).toBe(false);
      expect(etter.begrensninger.map((b) => b.grunn).join()).toContain(
        'er datert etter vederlagskravet'
      );
    }
  );

  it('i et kort brev etter punkt 34.1.2 gjelder datoen for kravet, ikke for brevet', () => {
    const s = nySak();
    const { valg } = dokument(s, '34.1.2', 'varsel.pdf');
    const krav = s.send('TE', vederlagskrav([POST['34.1.2']!]));
    const brev = s.send('TE', { type: 'viser_til_varsel', til: [valg] });
    expect(dagen(krav.tidsstempel, 1) <= brev.tidsstempel.slice(0, 10)).toBe(true);
    expect(medDato(s, dagen(krav.tidsstempel, 0)).begrensninger).toEqual([]);
    expect(medDato(s, dagen(krav.tidsstempel, 1)).forstaatt).toBe(false);
  });
});

describe('varselet i et trukket krav (VS-U173, VS-U163 punkt 2)', () => {
  it.each([
    ['frist', FRISTKRAV, '33.4'],
    ['vederlag', VEDERLAG, '34.1.2'],
  ] as const)(
    '%s: et nytt krav viser til varselet i det trukne kravet og det senere varselet',
    (spor, krav, hjemmel) => {
      const s = nySak();
      s.send('TE', krav);
      s.send('TE', { type: 'trekk', spor });
      s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel }] });
      const brev = tekst(s.send('TE', krav));
      expect(brev).toContain('brev 2 av 3. oktober 2026');
      expect(brev).toContain('brev 4 av 5. oktober 2026');
    }
  );

  it('uten et senere varsel er det trukne kravet varselet, og det nye kravet er det ikke', () => {
    const s = nySak();
    s.send('TE', VEDERLAG);
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    const nytt = s.send('TE', VEDERLAG);
    expect(tekst(nytt)).toContain('brev 2 av 3. oktober 2026');
    svarer(s, 'vederlag', vederlaget(s, {}, false));
    expect(tekst(s.journal.at(-1)!)).toContain('brev 2 av 3. oktober 2026');
  });

  it.each([1, 2])(
    'et trukket krav i %i versjoner som viste til et dokument, var ikke selv varselet (VS-U163 punkt 2)',
    (versjoner) => {
      const s = nySak();
      const { valg } = dokument(s, '34.1.2', 'varsel.pdf');
      s.send('TE', kravMed('34.1.2', valg));
      if (versjoner === 2)
        s.send('TE', vederlagskrav([{ ...POST['34.1.2']!, id: posten(s), beloep: 60000 }]));
      s.send('TE', { type: 'trekk', spor: 'vederlag' });
      s.send('TE', VEDERLAG);
      expect(varsleneForVederlagskravet(s.u(), s.u().spor.vederlag.gjeldendeKrav!)).toMatchObject([
        { id: s.krav('vederlag') },
      ]);
    }
  );

  it('et svar sendt før VS-U173 leses med varselet det gjaldt (MM-U50)', () => {
    const s = nySak();
    const trukket = s.send('TE', VEDERLAG);
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    const rad = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
    const varsel = (rad.data.utsagn as { id: string }[])[0]!.id;
    s.send('TE', VEDERLAG);
    svarer(s, 'vederlag', vederlaget(s, {}, false));
    const id = (trukket.data.krav as { id: string }[])[0]!.id;
    const svaret = (s.journal.at(-1)!.data.svar as { standpunkter: Data[] }[])[0]!;
    const innsigelsen = svaret.standpunkter.find((p) => p.hjemmel === '34.1.2')!;
    expect(innsigelsen).toMatchObject({ gjelder: id, mot_varslene: [id, varsel] });
    expect(s.u().begrensninger).toEqual([]);

    Object.assign(innsigelsen, {
      gjelder: varsel,
      mot_varslene: [varsel],
      foerst_gitt: (innsigelsen.foerst_gitt as Data[]).filter((f) => f.varsel === varsel),
    });
    expect(s.u().begrensninger).toEqual([]);
    expect(tidligereInnsigelser(s.u(), 'vederlag').map((i) => i.varsel)).toEqual([varsel]);
    Object.assign(innsigelsen, { gjelder: s.krav('vederlag') });
    expect(s.u().forstaatt).toBe(false);
  });

  it('et svar sendt før VS-U173 leses med varslene det gjaldt, også når det første varselet er det samme (MM-U50)', () => {
    const s = nySak();
    const rad = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
    const varsel = (rad.data.utsagn as { id: string }[])[0]!.id;
    s.send('TE', vederlagskrav([POST['34.1.2']!], { viser_til: [{ kravet: true }] }));
    const trukket = varsleneForVederlagskravet(s.u(), s.u().spor.vederlag.gjeldendeKrav!);
    expect(trukket).toHaveLength(2);
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    s.send('TE', VEDERLAG);
    svarer(s, 'vederlag', vederlaget(s, {}, false));
    const svaret = (s.journal.at(-1)!.data.svar as { standpunkter: Data[] }[])[0]!;
    const innsigelsen = svaret.standpunkter.find((p) => p.hjemmel === '34.1.2')!;
    expect(innsigelsen.gjelder).toBe(varsel);
    expect(innsigelsen.mot_varslene).toHaveLength(2);
    expect(s.u().begrensninger).toEqual([]);

    Object.assign(innsigelsen, {
      mot_varslene: [varsel],
      foerst_gitt: (innsigelsen.foerst_gitt as Data[]).filter((f) => f.varsel === varsel),
    });
    expect(s.u().begrensninger).toEqual([]);
    Object.assign(innsigelsen, { mot_varslene: [varsel, s.krav('vederlag')] });
    expect(s.u().forstaatt).toBe(false);
  });
});

describe('dokumentet med varselet er rettet med riktig fil (VS-U174, OV-U150 punkt 2)', () => {
  const vedlegg = (rad: { data: Data }) =>
    ((rad.data.dokumentasjon ?? []) as { filnavn: string }[]).map((v) => v.filnavn);

  it.each([true, false])(
    'punkt 34.1.2: en ny versjon som bygger på varselet uten å vise til det, legger ved fila (VS-U125, rettet: %s)',
    (rettet) => {
      const s = nySak();
      const feil = dokument(s, '34.1.2', 'feil-fil.pdf');
      s.send('TE', kravMed('34.1.2', feil.valg));
      const post = { ...POST['34.1.2']!, id: posten(s), beloep: 60000 };
      if (rettet) dokument(s, '34.1.2', 'riktig-fil.pdf', feil, 'e_post');
      const krav2 = s.send('TE', vederlagskrav([post]));
      expect(vedlegg(krav2)).toEqual([rettet ? 'riktig-fil.pdf' : 'feil-fil.pdf']);
      expect(tekst(krav2)).toMatch(
        rettet ? /e-post av 20\. september 2026/ : /brev av 20\. september 2026/
      );
      expect(s.u().begrensninger).toEqual([]);

      // Svaret omtaler dokumentet slik kravet gjør, også når dokumentet er rettet etter kravet.
      if (!rettet) dokument(s, '34.1.2', 'riktig-fil.pdf', feil, 'e_post');
      svarer(s, 'vederlag', vederlaget(s, {}, false));
      expect(tekst(s.journal.at(-1)!)).toMatch(
        rettet ? /e-post av 20\. september 2026/ : /brev av 20\. september 2026/
      );
      expect(s.u().begrensninger).toEqual([]);

      s.send('TE', { type: 'trekk', spor: 'vederlag' });
      expect(vedlegg(s.send('TE', VEDERLAG))).toEqual([]);
    }
  );

  it('punkt 34.1.2: i en sak om en endring følger fila bare med når brevet viser til varselet (VS-U164)', () => {
    const s = nySak(PAABEROPELSE);
    const { valg } = dokument(s, '34.1.2', 'varsel.pdf');
    const krav1 = s.send('TE', kravMed('34.1.2', valg));
    expect(vedlegg(krav1)).toEqual(['varsel.pdf']);
    expect(tekst(krav1)).toContain('20. september 2026');
    const krav2 = s.send(
      'TE',
      vederlagskrav([{ ...POST['34.1.2']!, id: posten(s), beloep: 60000 }])
    );
    expect(tekst(krav2)).not.toContain('20. september 2026');
    expect(vedlegg(krav2)).toEqual([]);
  });

  it.each(['34.4', '34.1.3', '34.1.2', '33.4'])(
    'punkt %s: et nytt krav legger ved den rettede fila, og varselet og datoen er de samme',
    (hjemmel) => {
      const s = nySak(hjemmel === '34.1.2' ? SVIKT : PAABEROPELSE);
      const feil = dokument(s, hjemmel, 'feil-fil.pdf');
      const krav1 = s.send('TE', kravMed(hjemmel, feil.valg));
      const foer = structuredClone(krav1.data);
      const post = posten(s);
      const riktig = dokument(s, hjemmel, 'riktig-fil.pdf', feil);
      expect(riktig.valg.varsel).toBe(feil.valg.varsel);

      const valgene =
        hjemmel === '33.4'
          ? fristvarslerIDokumenter(s.u()).map((v) => v.valg)
          : varsleneSomKanVelgesEtter(
              s.u(),
              hjemmel as '34.4',
              hjemmel === '34.1.3' ? 'produktivitet' : undefined
            ).map((v) => v.valg);
      expect(valgene.filter((v) => v.varsel === feil.valg.varsel)).toMatchObject([riktig.valg]);

      const antall = s.journal.length;
      for (const valg of [feil.valg, riktig.valg]) {
        s.journal.length = antall;
        const krav2 = s.send('TE', kravMed(hjemmel, valg, post));
        expect(vedlegg(krav2)).toEqual(['riktig-fil.pdf']);
        expect(tekst(krav2)).toContain('20. september 2026');
        const lagret = JSON.stringify(krav2.data.krav);
        expect(lagret).toContain(riktig.hendelse);
        expect(lagret).toContain(feil.valg.varsel);
        expect(lagret).not.toContain(feil.hendelse);
        expect(krav1.data).toEqual(foer);
        expect(s.u().begrensninger).toEqual([]);
      }
    }
  );

  it.each(['34.4', '33.4'])(
    'punkt %s: et lagret krav som viser til det kjente varselet i et annet dokument, er ikke forstått',
    (hjemmel) => {
      const s = nySak();
      const foerste = dokument(s, hjemmel, 'varsel.pdf');
      s.send('TE', kravMed(hjemmel, foerste.valg));
      const post = posten(s);
      const annet = dokument(s, hjemmel, 'annet.pdf');
      s.send('TE', kravMed(hjemmel, foerste.valg, post));
      const journal = structuredClone(s.journal);
      const siste = journal.at(-1)!;
      siste.data.krav = JSON.parse(
        JSON.stringify(siste.data.krav).replaceAll(foerste.hendelse, annet.hendelse)
      ) as Data;
      expect(
        utledJournal(journal, KJERNE)
          .begrensninger.map((b) => b.grunn)
          .join()
      ).toContain('i et annet dokument enn før');
    }
  );
});
