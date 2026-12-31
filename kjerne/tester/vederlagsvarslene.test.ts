/**
 * Lesningen av varslene om vederlagsjustering i saken, for tidslinja på siden for vederlaget
 * (G-1 i BF-52, G-10 i BF-51). Forventningene har kildene i navnet.
 */
import { describe, expect, it } from 'vitest';
import { varsleneIVederlaget } from '../utledning/visning.ts';
import { KLAR_OVER, PAABEROPELSE, sak, tilbud, type Data } from './brevsak.ts';

const GRAVING = 'Graving ved kum 4';
const post = {
  beskrivelse: 'Nedsatt produktivitet',
  saerskilt: 'produktivitet',
  oppgjoersform: 'tilbud',
  beloep: 40000,
};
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
    const krav = s.u().spor.vederlag.gjeldendeKrav!;
    const v = (krav.innhold.viser_til as Data[] | undefined)?.[0]?.id;
    const brev3 = s.send(
      'TE',
      vederlagskrav({
        kravposter: [...(tilbud(150000).kravposter as Data[]), post],
        ...(v ? { viser_til: [{ varsel: v }] } : {}),
      })
    );
    expect(kort(s)).toEqual([
      { hjemmel: '34.1.2', gitt: 'kravet', dokument: brev2.event_id },
      {
        hjemmel: '34.1.3',
        gitt: 'kravet',
        dokument: brev3.event_id,
        arbeid: post.beskrivelse,
        kravpost: true,
      },
    ]);
    const [foerste] = varsleneIVederlaget(s.u());
    expect(foerste.sendt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('to varsler sendt i hvert sitt brev står med brevet, og kravet etter dem er ikke varselet (U-3 og D-3 i BF-52, OV-U80, VS-U48)', () => {
    const s = paaberopt();
    const foerste = s.send('TE', {
      type: 'send_varsel',
      varsler: [{ hjemmel: '34.1.2' }],
    });
    const sendt = s.send('TE', {
      type: 'send_varsel',
      varsler: [{ hjemmel: '34.4', arbeid: GRAVING }],
    });
    const varsel = (sendt.data.utsagn as Data[])[0].id;
    s.send('TE', regningsarbeid({ varsler: [{ hjemmel: '34.4', varsel }] }));
    expect(kort(s)).toEqual([
      { hjemmel: '34.1.2', gitt: 'sendt', dokument: foerste.event_id },
      { hjemmel: '34.4', gitt: 'sendt', dokument: sendt.event_id, arbeid: GRAVING },
    ]);
    expect(varsleneIVederlaget(s.u())[0].sendt).toBe('2026-10-03');
  });

  it('kravet er varselet for en kravpost med regningsarbeid uten varsel, med arbeidet i posten (U-3 i BF-52, VS-U48, VS-U87 punkt 22)', () => {
    const s = paaberopt();
    const brev = s.send('TE', regningsarbeid());
    const varsel = (s.u().spor.vederlag.gjeldendeKrav!.innhold.kravposter as Data[])[0]
      .varsler as Data[];
    // Den neste versjonen viser til det samme varselet (VS-U146 punkt 9).
    expect(
      s.avvist(
        'TE',
        regningsarbeid({
          betegnelse: 'P1',
          kostnadsoverslag: 20000,
          varsler: [{ hjemmel: '34.4', varsel: varsel[0].id }],
        })
      )
    ).toBeNull();
    s.send(
      'TE',
      regningsarbeid({
        betegnelse: 'P1',
        kostnadsoverslag: 20000,
        varsler: [{ hjemmel: '34.4', varsel: varsel[0].id }],
      })
    );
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

  it('i en endring der varsel etter punkt 34.1.2 ikke kreves, er kravet ikke et slikt varsel (OV-U15, VS-U86 punkt 8)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', vederlagskrav(tilbud(125000)));
    expect(kort(s)).toEqual([]);
  });

  it('en ny kravversjon som retter valget til at kravet er varselet for posten, er varselet (VS-U87 punkt 23, sjette setning)', () => {
    const s = paaberopt();
    const sendt = s.send('TE', {
      type: 'send_varsel',
      varsler: [{ hjemmel: '34.4', arbeid: GRAVING }],
    });
    const varsel = (sendt.data.utsagn as Data[])[0].id;
    s.send('TE', regningsarbeid({ varsler: [{ hjemmel: '34.4', varsel }] }));
    const k2 = s.send(
      'TE',
      regningsarbeid({
        betegnelse: 'P1',
        kostnadsoverslag: 20000,
        varsler: [{ hjemmel: '34.4', kravet: true }],
      })
    );
    expect(kort(s).filter((v) => v.hjemmel === '34.4')).toEqual([
      { hjemmel: '34.4', gitt: 'sendt', dokument: sendt.event_id, arbeid: GRAVING },
      { hjemmel: '34.4', gitt: 'kravet', dokument: k2.event_id, arbeid: 'Graving', kravpost: true },
    ]);
  });

  it('et spor uten varsel eller krav har ingen varsler (U-6 i BF-52)', () => {
    expect(varsleneIVederlaget(paaberopt().u())).toEqual([]);
  });

  it('kravet er varselet etter punkt 34.1.2 når det ikke viser til et eldre varsel, også etter et varsel etter punkt 34.3.3 (VS-U163, VS-U164)', () => {
    const s = paaberopt();
    const brevet = s.send('TE', {
      type: 'send_varsel',
      varsler: [{ hjemmel: '34.3.3', arbeid: GRAVING }],
    });
    const kravet = s.send('TE', vederlagskrav(tilbud(125000)));
    expect(kort(s)).toEqual([
      { gitt: 'sendt', dokument: brevet.event_id, hjemmel: '34.3.3', arbeid: GRAVING },
      { gitt: 'kravet', dokument: kravet.event_id, hjemmel: '34.1.2' },
    ]);
  });
});
