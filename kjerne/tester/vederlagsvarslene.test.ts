/**
 * Lesningen av varslene om vederlagsjustering i saken, for tidslinja på siden for vederlaget
 * (G-1 i BF-52, G-10 i BF-51). Forventningene har kildene i navnet.
 */
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { varsleneIVederlaget } from '../utledning/visning.ts';
import { KLAR_OVER, PAABEROPELSE, sak, tilbud, type Data } from './brevsak.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { SOM_BREV } from './brevet.ts';

const GRAVING = 'Graving ved kum 4';
const post = { produktivitet: { beloep: 40000 } };
const vederlagskrav = (innhold: Data) => ({ type: 'krav', spor: 'vederlag', innhold });
const regningsarbeid = (h: Data = {}) =>
  vederlagskrav({
    kravposter: [{ beskrivelse: 'Graving', oppgjoersform: 'regningsarbeid', ...h }],
  });

/** Påberopelsen (svikt, så punkt 34.1.2 krever varsel) i brev 1. */
function paaberopt() {
  const s = sak();
  s.send('TE', {
    ...PAABEROPELSE,
    innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
  });
  return s;
}

const kort = (s: ReturnType<typeof sak>) =>
  varsleneIVederlaget(s.u()).map(({ hjemmel, gitt, dokument, arbeid, kravpost }) => ({
    hjemmel,
    gitt,
    dokument,
    ...(arbeid ? { arbeid } : {}),
    ...(kravpost ? { kravpost: true } : {}),
  }));

describe('varslene om vederlagsjustering i saken (G-1 i BF-52)', () => {
  it('kravet er varselet etter punkt 34.1.2, og den nye versjonen med posten etter annet ledd er det særskilte varselet (U-3 i BF-52, OV-U5, OV-U24)', () => {
    const s = paaberopt();
    const brev2 = s.send('TE', vederlagskrav(tilbud(125000)));
    const brev3 = s.send('TE', vederlagskrav(tilbud(150000, { saerskilt: post })));
    expect(kort(s)).toEqual([
      { hjemmel: '34.1.2', gitt: 'kravet', dokument: brev2.event_id },
      { hjemmel: '34.1.3', gitt: 'kravet', dokument: brev3.event_id },
    ]);
    const [foerste] = varsleneIVederlaget(s.u());
    expect(foerste.sendt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('et varsel sendt herfra og et lagt til står med brevet, og kravet etter dem er ikke varselet (U-3 og D-3 i BF-52, OV-U80, VS-U48)', () => {
    const s = paaberopt();
    const lagtTil = s.send('TE', {
      type: 'varsel',
      ...SOM_BREV,
      varsler: [{ hjemmel: '34.1.2' }],
      sendt: '2026-09-28',
      dokumentasjon: [randomUUID()],
    });
    const sendt = s.send('TE', {
      type: 'send_varsel',
      varsler: [{ hjemmel: '34.4', arbeid: GRAVING }],
    });
    const varsel = (sendt.data.utsagn as Data[])[0].id;
    s.send('TE', regningsarbeid({ varsel: { art: 'gitt', varsel } }));
    expect(kort(s)).toEqual([
      { hjemmel: '34.1.2', gitt: 'lagt_til', dokument: lagtTil.event_id },
      { hjemmel: '34.4', gitt: 'sendt', dokument: sendt.event_id, arbeid: GRAVING },
    ]);
    expect(varsleneIVederlaget(s.u())[0].sendt).toBe('2026-09-28');
  });

  it('kravet er varselet for en kravpost med regningsarbeid uten varsel, med arbeidet i posten (U-3 i BF-52, VS-U48, VS-U87 punkt 22)', () => {
    const s = paaberopt();
    const brev = s.send('TE', regningsarbeid());
    // Den neste versjonen med posten er ikke et nytt varsel (VS-U49).
    expect(
      s.avvist('TE', regningsarbeid({ betegnelse: 'P1', kostnadsoverslag: 20000 }))
    ).toBeNull();
    s.send('TE', regningsarbeid({ betegnelse: 'P1', kostnadsoverslag: 20000 }));
    expect(kort(s)).toEqual([
      { hjemmel: '34.1.2', gitt: 'kravet', dokument: brev.event_id },
      {
        hjemmel: '34.4',
        gitt: 'kravet',
        dokument: brev.event_id,
        arbeid: 'Graving',
        kravpost: true,
      },
    ]);
  });

  it('i en irregulær endring er kravet ikke varselet etter punkt 34.1.2, fordi brevet ikke varsler etter det (OV-U15, MM-U50)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const brev = s.send('TE', vederlagskrav(tilbud(125000, { saerskilt: post })));
    expect(kort(s)).toEqual([{ hjemmel: '34.1.3', gitt: 'kravet', dokument: brev.event_id }]);
  });

  it('retter en ny versjon valget for posten fra et varsel til kravet, er den nye versjonen varselet for posten (VS-U87 punkt 23, U-3 i BF-52)', () => {
    const s = paaberopt();
    const sendt = s.send('TE', {
      type: 'send_varsel',
      varsler: [{ hjemmel: '34.4', arbeid: GRAVING }],
    });
    const varsel = (sendt.data.utsagn as Data[])[0].id;
    s.send('TE', regningsarbeid({ varsel: { art: 'gitt', varsel } }));
    const id = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0].id;
    const brev2 = s.send('TE', regningsarbeid({ id, varsel: { art: 'kravet' } }));
    // Varselet etter § 34.4 er også varselet etter § 34.1.2 (VS-U98), så kravet er ikke det.
    expect(kort(s)).toEqual([
      { hjemmel: '34.4', gitt: 'sendt', dokument: sendt.event_id, arbeid: GRAVING },
      {
        hjemmel: '34.4',
        gitt: 'kravet',
        dokument: brev2.event_id,
        arbeid: 'Graving',
        kravpost: true,
      },
    ]);
  });

  it('ett dokument lagt til som varsel for to kravposter gir to varsler med arbeidet i hver post (VS-U87 punkt 23 og 27, VS-U53)', () => {
    const s = paaberopt();
    const varsel = { sendt: '2026-09-26', ...SOM_BREV, dokumentasjon: [randomUUID()] };
    s.send(
      'TE',
      vederlagskrav({
        kravposter: [
          {
            beskrivelse: 'Graving',
            oppgjoersform: 'regningsarbeid',
            varsel: { art: 'gitt', varsel },
          },
          {
            beskrivelse: 'Riving',
            oppgjoersform: 'regningsarbeid',
            varsel: { art: 'gitt', varsel },
          },
        ],
      })
    );
    expect(
      varsleneIVederlaget(s.u())
        .filter((v) => v.hjemmel === '34.4')
        .map((v) => [v.gitt, v.arbeid])
    ).toEqual([
      ['lagt_til', 'Graving'],
      ['lagt_til', 'Riving'],
    ]);
  });

  it('et spor uten varsel eller krav har ingen varsler (U-6 i BF-52)', () => {
    expect(varsleneIVederlaget(paaberopt().u())).toEqual([]);
  });
});
