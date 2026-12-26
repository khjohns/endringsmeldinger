/**
 * Totalentreprenørens retting av datoen for et varsel eller et krav sendt utenfor løsningen og lagt
 * til som korrespondanse (BF-50, #1309 punkt 8 og 18). Kildene er punkt 8 og 18–24 i samlevedtaket
 * for retting av sendt brev (MM-U59), MM-U63 (rettingen gjelder straks, også til en
 * tidligere dato), VS-U58, VS-U86 og EO-U49 punkt 68. Avvisningene når
 * datoen er etter brevets dato, og når kravdatoen er før datoen i påberopelsen, er arbeidsvalgene i
 * D-7 i BF-50. Brevet med rettingen er U-3 og D-9 i BF-50, og varselsetningen i kravet LV-U83,
 * endret av MM-U63.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { laastTekst } from '../kommandoer/skriving.ts';
import { SOM_BREV, varselpunktet } from './brevet.ts';
import {
  type Data,
  FRISTKRAV,
  fristforlengelse,
  varseletGitt,
  KLAR_OVER,
  PAABEROPELSE,
  sak,
} from './brevsak.ts';

type Sak = ReturnType<typeof sak>;

/** Datoen i påberopelsen er 25. september 2026 (`MOTTATT` i `brevsak.ts`). */
const registrer = (hjemmel: string, sendt: string) => ({
  type: 'registrert_brev',
  ...SOM_BREV,
  innhold: [varselpunktet({ hjemmel })],
  sendt,
  dokumentasjon: [randomUUID()],
});
const retting = (gjelder: string, dato: string) => ({ type: 'retting', gjelder, dato });
/** TE sender rettingen. Gir ID-en til rettingen. */
const rett = (s: Sak, gjelder: string, dato: string): string =>
  utsagnet(s.send('TE', retting(gjelder, dato)));
const utsagnet = (rad: { data: Data }): string => (rad.data.utsagn as Data[])[0].id as string;

/** Påberopelsen i brev 1 og varselet om fristforlengelse lagt til, sendt 28. september. */
function medVarselet() {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const varselet = utsagnet(s.send('TE', registrer('33.4', '2026-09-28')));
  return { s, varselet };
}

describe('rettingen viser til et varsel eller et krav lagt til (MM-U59 punkt 8 og 18, D-1 og D-2 i BF-50)', () => {});

describe('datoen som gjelder (MM-U59 punkt 8 og 18, MM-U63, D-3 og D-4 i BF-50)', () => {});

describe('et svar lagt til før rettingen (MM-U59 punkt 8, OV-U98)', () => {});

describe('et svar lagt til før en retting til en tidligere dato (MM-U59 punkt 8, OV-U98)', () => {});

describe('avvisningene (D-7 i BF-50)', () => {
  it('VS-U58, VS-U98: en retting av datoen for et varsel etter § 34.4 til før datoen i påberopelsen avvises når varselet regnes som varsel etter § 34.1.2 (VS-U117)', () => {
    const s = sak();
    s.send('TE', {
      ...PAABEROPELSE,
      innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
    });
    const varselet = utsagnet(s.send('TE', registrer('34.4', '2026-09-28')));
    expect(s.avvist('TE', retting(varselet, '2026-09-24'))).toBe('VARSEL_FOER_GRUNNLAGSDATOEN');
    expect(s.avvist('TE', retting(varselet, '2026-09-25'))).toBeNull();
  });
});

describe('lukket sak (MM-U59 punkt 24, EO-U49 punkt 68, D-8 i BF-50)', () => {});

describe('brevet med rettingen (U-3 og D-9 i BF-50)', () => {});

/** Fristkravet uten varselet fra kravskjemaet: varselet er lagt til før. */
const FRISTKRAV_FRA_LOESNINGEN = Object.fromEntries(
  Object.entries(FRISTKRAV).filter(([felt]) => felt !== 'varsel')
);

describe('varselet i et krav fra løsningen (LV-U83, endret av MM-U63)', () => {
  it('kravet oppgir datoen som gjelder og viser til rettingen, og omtaler korrespondansen med den rettede datoen (LV-U92)', () => {
    const { s, varselet } = medVarselet();
    rett(s, varselet, '2026-10-01');
    expect(laastTekst(s.send('TE', FRISTKRAV_FRA_LOESNINGEN))?.slice(1)).toEqual([
      '2 Varsel om fristforlengelse\n\nTotalentreprenøren varslet krav om fristforlengelse ifølge brev 2 av 4. oktober 2026 i totalentreprenørens brev av 1. oktober 2026 (punkt\u00a033.4).',
      fristforlengelse(3),
    ]);
  });

  it('vederlagskravet i blankettform sier den rettede datoen én gang, med brevet den ble opplyst i (LV-U92)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    rett(s, utsagnet(s.send('TE', registrer('34.1.3', '2026-09-28'))), '2026-10-01');
    const kravet = laastTekst(
      s.send('TE', {
        type: 'krav',
        spor: 'vederlag',
        innhold: {
          kravposter: [{ beskrivelse: 'Graving', oppgjoersform: 'tilbud', beloep: 100000 }],
          saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep: 50000 } },
        },
      })
    )!
      .join(' ')
      .replaceAll('\u00a0', ' ');
    expect(kravet).toContain('i totalentreprenørens brev av 1. oktober 2026');
    expect(kravet).toContain('Totalentreprenøren har opplyst datoen for varselet i brev');
    expect(kravet.split('1. oktober 2026')).toHaveLength(2);
  });

  it('kontrollsak: uten en retting sier kravet datoen som før', () => {
    const { s } = medVarselet();
    expect(laastTekst(s.send('TE', FRISTKRAV_FRA_LOESNINGEN))?.slice(1)).toEqual([
      varseletGitt('totalentreprenørens brev av 28. september 2026'),
      fristforlengelse(3),
    ]);
  });
});

describe('tilbudet (G-7 i BF-50, INV-MM-1)', () => {});

describe('VS-U38: varselet etter punkt 32.2 er ikke senere enn påberopelsen etter rettingen (D-7 i BF-50)', () => {});

describe('varselet i et fristkrav etter en retting (LV-U83, OV-U123 punkt 12)', () => {
  it('er bare ett av varslene i korrespondansen rettet, omtales korrespondansen med datoen den ble lagt til med, og kravet sier den rettede datoen (LV-U92)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const varselet = utsagnet(
      s.send('TE', {
        ...registrer('33.4', '2026-09-28'),
        varsler: [{ hjemmel: '33.4' }, { hjemmel: '34.1.2' }],
      })
    );
    rett(s, varselet, '2026-10-01');
    expect(laastTekst(s.send('TE', FRISTKRAV_FRA_LOESNINGEN))?.[1]).toBe(
      '2 Varsel om fristforlengelse\n\nTotalentreprenøren varslet krav om fristforlengelse i totalentreprenørens brev av 28. september 2026 (punkt\u00a033.4). Totalentreprenøren har i brev 2 av 4. oktober 2026 opplyst at varselet ble sendt 1. oktober 2026.'
    );
  });
});

describe('arbeidet i brevet med rettingen (VS-U87 punkt 27, U-3 i BF-50)', () => {
  it('brevet nevner arbeidet når brevet med varselet har flere varsler etter samme bestemmelse', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const rad = s.send('TE', {
      ...registrer('34.3.3', '2026-09-28'),
      varsler: [
        { hjemmel: '34.3.3', arbeid: 'Graving' },
        { hjemmel: '34.3.3', arbeid: 'Peling' },
      ],
    });
    const graving = utsagnet(rad);
    expect(laastTekst(s.send('TE', retting(graving, '2026-09-30')))).toEqual([
      'Varselet om justering av enhetsprisene etter NS 8407 punkt\u00a034.3.3 første ledd («Graving») ble lagt til i saken 3. oktober 2026 med 28. september 2026 som datoen det ble sendt. Datoen er feil. Varselet ble sendt 30. september 2026.',
    ]);
  });
});
