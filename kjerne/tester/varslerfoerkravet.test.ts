/**
 * Varslene gitt før, oppgitt i kravet om vederlagsjustering (#3224): punkt 34.1.2 og 34.1.3 sammen
 * med varslene for kravpostene (U-8 og D-9–D-11 i BF-51, VS-U34, VS-U96 punkt 22–25, VS-U125).
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { forhaandsvis, forhaandsvistBrev, vurder, vurderTrinnvis } from '../kommandoer/skriving.ts';
import { formfeil } from '../kommandoer/kommando.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { sakenNaa } from '../utledning/rettingen.ts';
import { sisteKunnskapsdato } from '../spor/vederlag/utledning.ts';
import { varseletFoerBrevet } from '../utledning/varslene.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import { KLAR_OVER, PAABEROPELSE, laast, sak, vedlagt, type Data } from './brevsak.ts';
import { mellomlager } from './klient.ts';

const SENDT = '2026-09-28';
const dokument = (sendt = SENDT) => ({ sendt, ...SOM_BREV, dokumentasjon: [randomUUID()] });
type Dokument = ReturnType<typeof dokument>;

const TILBUD = { beskrivelse: 'Riving', oppgjoersform: 'tilbud', beloep: 50000 };
const REGNING = { beskrivelse: 'Pumping', oppgjoersform: 'regningsarbeid' };
const PRODUKTIVITET = {
  saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep: 20000 } },
};
const gittI = (varsel: Dokument | string) => ({ varsel: { art: 'gitt', varsel } });
const krav = (varsler: Data[] | undefined, kravposter: Data[] = [TILBUD], innhold: Data = {}) => ({
  type: 'krav',
  spor: 'vederlag',
  innhold: { kravposter, ...innhold },
  ...(varsler ? { varsler } : {}),
});
const V3412 = (d: Dokument) => ({ hjemmel: '34.1.2', dokument: d });
const V3413 = (d: Dokument, rest: Data = {}) => ({ hjemmel: '34.1.3', dokument: d, ...rest });

function paaberopt() {
  const s = sak();
  s.send('TE', {
    ...PAABEROPELSE,
    innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
  });
  return s;
}
type Sak = ReturnType<typeof paaberopt>;

/** Sender kravet, og gir radene handlingen skrev: varslene og kravet. */
function send(s: Sak, kommando: Data) {
  const foer = s.journal.length;
  const kravet = s.send('TE', kommando);
  expect(s.u().forstaatt, JSON.stringify(s.u().begrensninger)).toBe(true);
  return { kravet, varslene: s.journal.slice(foer, -1) };
}
const hjemlene = (rad: { data: Data }) => (rad.data.utsagn as Data[]).map((x) => x.hjemmel);
const vedleggene = (rad: { data: Data }) =>
  ((rad.data.dokumentasjon ?? []) as Data[]).map((v) => v.vedlegg_id);
const teksten = (rad: Parameters<typeof laast>[0]) =>
  laast(rad).join('\n').replaceAll('\u00a0', ' ');

/** Utfallet når `kopier` er de samme filene som originalene, lastet opp på nytt. */
function medKopier(s: Sak, kommando: Data, kopier: Record<string, string>) {
  const lager = new Map(mellomlager(kommando));
  for (const [kopi, original] of Object.entries(kopier))
    lager.set(kopi, { ...lager.get(kopi)!, innhold_sha256: lager.get(original)!.innhold_sha256 });
  const vist = forhaandsvis(kommando, s.kontekst('TE'), s.journal, KJERNE, lager);
  const brev = vist.godtatt ? forhaandsvistBrev(vist.hendelser.at(-1)!) : null;
  return vurder({ ...brev, ...kommando }, s.kontekst('TE'), s.journal, KJERNE, lager);
}

describe('varslene etter punkt 34.1.2 og 34.1.3 gitt før, i kravet (D-9 i BF-51, VS-U34)', () => {
  it('varselet etter punkt 34.1.2 registreres før kravet, og kravet sier hvor det er gitt og legger det ved (VS-U96 punkt 25, VS-U125)', () => {
    const s = paaberopt();
    const d = dokument();
    const { kravet, varslene } = send(s, krav([V3412(d)]));
    expect(varslene).toHaveLength(1);
    expect(varslene[0]!.data).toMatchObject({
      ...SOM_BREV,
      utsagn: [{ art: 'varsel', hjemmel: '34.1.2' }],
      opplysninger: [{ hva: 'sendt', dato: SENDT }],
    });
    expect(varslene[0]!.data.brevtekst).toBeUndefined();
    expect(kravet.data).not.toHaveProperty('varsler');
    expect(vedleggene(kravet)).toEqual(d.dokumentasjon);
    expect(vedlagt(kravet)).toEqual([`1 ${d.dokumentasjon[0]}.pdf`]);
    expect(teksten(kravet)).toMatch(
      /Totalentreprenøren varslet i totalentreprenørens brev av 28\. september 2026 .*34\.1\.2.*Brevet er vedlagt\./
    );
  });

  it('varselet etter punkt 34.1.3 har datoen for utgiftene, og kravposten har den ikke (VS-U86 punkt 9 og 12)', () => {
    const s = paaberopt();
    const varsler = [V3413(dokument(), { klar_over_utgiftene: '2026-09-26' })];
    const { kravet, varslene } = send(s, krav(varsler, [TILBUD], PRODUKTIVITET));
    expect(varslene[0]!.data.utsagn).toEqual([
      expect.objectContaining({ hjemmel: '34.1.3', klar_over_utgiftene: '2026-09-26' }),
    ]);
    expect(sisteKunnskapsdato(s.u())?.dato).toBe('2026-09-26');
    expect(teksten(kravet)).toMatch(
      /varslet i totalentreprenørens brev av 28\. september 2026 .*34\.1\.3/
    );

    const iPosten = {
      saerskilt: {
        produktivitet: {
          ...PRODUKTIVITET.saerskilt.produktivitet,
          klar_over_utgiftene: '2026-09-26',
        },
      },
    };
    expect(paaberopt().avvist('TE', krav(varsler, [TILBUD], iPosten))).toBe(
      'DATOEN_KAN_IKKE_ENDRES'
    );
  });

  it('begge varslene i hvert sitt dokument blir to registreringer, og begge ligger ved kravet', () => {
    const s = paaberopt();
    const [a, b] = [dokument('2026-09-27'), dokument()];
    const { kravet, varslene } = send(s, krav([V3412(a), V3413(b)], [TILBUD], PRODUKTIVITET));
    expect(varslene.map(hjemlene)).toEqual([['34.1.2'], ['34.1.3']]);
    expect(vedleggene(kravet)).toEqual([...a.dokumentasjon, ...b.dokumentasjon]);
    expect(teksten(kravet).match(/Brevet er vedlagt\./g)).toHaveLength(2);
  });
});

describe('samme dokument for flere varsler i kravet (D-11 i BF-51, VS-U96 punkt 24)', () => {
  it('blir én registrering med varslene etter punkt 34.1.2, 34.1.3 og for kravposten, og ligger ved kravet én gang', () => {
    const s = paaberopt();
    const d = dokument();
    const { kravet, varslene } = send(
      s,
      krav([V3412(d), V3413(d)], [TILBUD, { ...REGNING, ...gittI(d) }], PRODUKTIVITET)
    );
    expect(varslene.map(hjemlene)).toEqual([['34.1.2', '34.1.3', '34.4']]);
    expect(vedleggene(kravet)).toEqual(d.dokumentasjon);
    expect(teksten(kravet).match(/Brevet er vedlagt\./g)).toHaveLength(3);
    const [, , for344] = varslene[0]!.data.utsagn as { id: string }[];
    expect(kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[1]!.varsel).toEqual({
      art: 'gitt',
      varsel: for344!.id,
    });
  });

  it('er det samme dokumentet når fila er lastet opp på nytt for det andre varselet, og med ulik dato avvises kravet (OV-U80)', () => {
    const s = paaberopt();
    const [d, kopi] = [dokument(), dokument()];
    const kopier = { [kopi.dokumentasjon[0]!]: d.dokumentasjon[0]! };
    const kommando = (varselet: Dokument) => krav([V3412(d)], [{ ...REGNING, ...gittI(varselet) }]);
    const utfall = medKopier(s, kommando(kopi), kopier);
    expect(utfall.godtatt && utfall.hendelser.slice(0, -1).map(hjemlene)).toEqual([
      ['34.1.2', '34.4'],
    ]);
    expect(utfall.godtatt && vedleggene(utfall.hendelser.at(-1)!)).toEqual(d.dokumentasjon);
    expect(medKopier(s, kommando({ ...kopi, sendt: '2026-09-27' }), kopier)).toMatchObject({
      godtatt: false,
      avvisning: { regel: 'UGYLDIG_FORM', melding: expect.stringContaining('ulik dato') },
    });
    expect(
      s.avvist('TE', kommando({ ...dokument(), sendt: '2026-09-27' })),
      'kontrollsak: et annet dokument med en annen dato'
    ).toBeNull();
  });

  it('er ett vedlegg ved kravet, så den samme fila som eget vedlegg avvises med varselet den ligger ved (VS-U125)', () => {
    const s = paaberopt();
    const d = dokument();
    const kopi = randomUUID();
    const kommando = { ...krav([V3412(d)]), dokumentasjon: [kopi] };
    expect(medKopier(s, kommando, { [kopi]: d.dokumentasjon[0]! })).toMatchObject({
      avvisning: {
        regel: 'KRAVPOSTVARSELET',
        melding: expect.stringContaining('ved varselet etter punkt 34.1.2 i dette kravet'),
      },
    });
    expect(medKopier(s, kommando, {}).godtatt, 'kontrollsak: en annen fil').toBe(true);
    expect(
      formfeil({ ...kommando, dokumentasjon: d.dokumentasjon }).join(),
      'samme opplasting'
    ).toContain('$.dokumentasjon: vedlegget ved kravet er også dokumentet med et varsel gitt før');
  });
});

describe('varslene for kravpostene og punkt 34.1.2 i samme krav', () => {
  it('er varselet for P1 gitt før, kan P2 ha varselet i brevet uten et valg (VS-U87 punkt 23)', () => {
    const s = paaberopt();
    const { kravet } = send(
      s,
      krav([V3412(dokument('2026-09-26'))], [{ ...REGNING, ...gittI(dokument()) }, REGNING])
    );
    const tekst = teksten(kravet);
    expect(tekst).toMatch(/varslet i totalentreprenørens brev av 28\. september 2026 .*P1/);
    expect(tekst).toMatch(/Totalentreprenøren varsler .*P2/);
  });

  it('varselet for en kravpost gitt før regnes også som varselet etter punkt 34.1.2 (VS-U98, D-10 i BF-51)', () => {
    const s = paaberopt();
    const { kravet, varslene } = send(s, krav(undefined, [{ ...REGNING, ...gittI(dokument()) }]));
    const [varselet] = varslene[0]!.data.utsagn as { id: string }[];
    expect(varseletFoerBrevet(sakenNaa(s.u()), '34.1.2')).toBe(varselet!.id);
    expect(teksten(kravet)).toMatch(
      /varslet i totalentreprenørens brev av 28\. september 2026 .*34\.1\.2/
    );
  });

  it('et varsel etter punkt 34.1.2 med en tidligere dato er det første, og med en senere dato er varselet for kravposten det (VS-U98)', () => {
    for (const [sendt, forventet] of [
      ['2026-09-26', '26. september'],
      ['2026-09-30', '28. september'],
    ] as const) {
      const { kravet } = send(
        paaberopt(),
        krav([V3412(dokument(sendt))], [{ ...REGNING, ...gittI(dokument()) }])
      );
      expect(teksten(kravet)).toMatch(
        new RegExp(`varslet i totalentreprenørens brev av ${forventet} 2026 [^\\n]*34\\.1\\.2`)
      );
    }
  });
});

describe('kravet viser til hvert varsel det legger ved (VS-U96 punkt 25, VS-U125)', () => {
  /** Brevene kravet sier at varselet etter punktet er gitt i, med dagen i september eller oktober. */
  const gittIBrevet = (rad: Parameters<typeof teksten>[0], punkt: string) =>
    [
      ...teksten(rad).matchAll(
        /varslet i ([^\n]*?20\d\d)[^\n]*?\(punkt ([\d.]+)[^)]*\)\.( Brevet er vedlagt\.)?/g
      ),
    ]
      .filter(([, , p]) => p === punkt)
      .map(([, brevet, , vedlagt]) => `${brevet}${vedlagt ?? ''}`);
  const brevetAv = 'totalentreprenørens brev av';

  it('også når et annet varsel med en tidligere dato er det første etter punkt 34.1.2 (VS-U98)', () => {
    const { kravet } = send(
      paaberopt(),
      krav([V3412(dokument('2026-09-30'))], [{ ...REGNING, ...gittI(dokument()) }])
    );
    expect(gittIBrevet(kravet, '34.1.2')).toEqual([
      `${brevetAv} 28. september 2026 Brevet er vedlagt.`,
      `${brevetAv} 30. september 2026 Brevet er vedlagt.`,
    ]);
  });

  it('også når en tidligere kravversjon er det første varselet (OV-U5)', () => {
    const s = paaberopt();
    s.send('TE', krav(undefined, [TILBUD], PRODUKTIVITET));
    const id = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.id;
    const { kravet } = send(
      s,
      krav(
        [V3412(dokument('2026-10-04')), V3413(dokument('2026-10-04'))],
        [{ ...TILBUD, id }],
        PRODUKTIVITET
      )
    );
    for (const punkt of ['34.1.2', '34.1.3'])
      expect(gittIBrevet(kravet, punkt)).toEqual([
        expect.stringContaining('3. oktober 2026'),
        `${brevetAv} 4. oktober 2026 Brevet er vedlagt.`,
      ]);
  });

  it('også når saken gjelder en endring, der punkt 34.1.2 ikke krever varsel, uten at kravet varsler (OV-U15)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const { kravet } = send(s, krav([V3412(dokument())]));
    expect(gittIBrevet(kravet, '34.1.2')).toEqual([
      `${brevetAv} 28. september 2026 Brevet er vedlagt.`,
    ]);
    expect(teksten(kravet)).not.toContain('Totalentreprenøren varsler');
  });
});

describe('kravet avvises, og ingen rad skrives (D-9 i BF-51)', () => {
  it('avvises kravet etter varslene, gir handlingen ingen rad, heller ikke den første (VS-U53)', () => {
    const s = paaberopt();
    const foer = structuredClone(s.journal);
    // Kravposten med tilbud krever ikke varsel, og avvises først i den andre registreringen.
    const kommando = krav([V3412(dokument())], [{ ...TILBUD, ...gittI(dokument()) }]);
    const utfall = vurderTrinnvis(
      kommando,
      s.kontekst('TE'),
      s.journal,
      KJERNE,
      mellomlager(kommando)
    );
    expect(utfall).toMatchObject({ godtatt: false, avvisning: { regel: 'KRAVPOSTVARSELET' } });
    expect(s.journal).toEqual(foer);
  });

  it('er varselet alt registrert, sier avvisningen hvilket varsel det gjelder (VS-U34)', () => {
    const s = paaberopt();
    send(s, krav([V3412(dokument())]));
    const id = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.id;
    const nytt = (varsler?: Data[]) => krav(varsler, [{ ...TILBUD, id }]);
    expect(s.avvisning('TE', nytt([V3412(dokument())]))).toEqual({
      regel: 'VARSEL_REGISTRERT',
      melding: 'Varselet etter punkt 34.1.2: Varselet er registrert og kan ikke flyttes.',
    });
    expect(s.avvist('TE', nytt()), 'kontrollsak uten varselet').toBeNull();
  });

  it.each(['registrert_brev', 'varsel'])(
    'står brevet alt i saken (%s), registreres det ikke på nytt (OV-U80, OV-U84, #2082)',
    (type) => {
      const s = paaberopt();
      const d = dokument();
      s.send('TE', {
        type,
        ...d,
        ...(type === 'varsel' ? { varsler: [{ hjemmel: '34.4' }] } : {}),
      });
      expect(s.avvisning('TE', krav([V3412(d)]))).toMatchObject({
        regel: 'VARSEL_REGISTRERT',
        melding: expect.stringContaining('Velg varselet etter punkt 34.1.2 for det brevet'),
      });
      expect(s.avvist('TE', krav([V3412(dokument())])), 'kontrollsak').toBeNull();
    }
  );

  it('står brevet med varselet etter punkt 34.1.2 i saken, registreres det ikke på nytt for en kravpost, og varselet valgt for brevet kan brukes (OV-U80, OV-U84)', () => {
    const s = paaberopt();
    const d = dokument();
    send(s, krav([V3412(d)]));
    const id = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.id;
    const nytt = (post: Data) =>
      krav(undefined, [
        { ...TILBUD, id },
        { ...REGNING, ...post },
      ]);
    expect(s.avvisning('TE', nytt(gittI(d)))).toMatchObject({
      regel: 'VARSEL_REGISTRERT',
      melding: expect.stringContaining('Velg varselet for kravpost nr. 2 for det brevet'),
    });
    expect(s.avvist('TE', nytt(gittI(dokument()))), 'kontrollsak').toBeNull();
    s.send('TE', { type: 'varsel', ...d, varsler: [{ hjemmel: '34.4' }] });
    expect(s.avvist('TE', nytt(gittI(s.u().spor.vederlag.kravpostvarsler[0]!.id)))).toBeNull();
  });

  const d = dokument();
  it.each<[string, Data, string]>([
    [
      'to varsler etter samme bestemmelse',
      krav([V3412(d), V3412(dokument())]),
      '$.varsler[1].hjemmel',
    ],
    [
      'en bestemmelse for en kravpost',
      krav([{ hjemmel: '34.4', dokument: d }]),
      '$.varsler[0].hjemmel',
    ],
    ['ingen varsler', krav([]), '$.varsler'],
    [
      'datoen for utgiftene etter punkt 34.1.2',
      krav([{ ...V3412(d), klar_over_utgiftene: '2026-09-26' }]),
      '$.varsler[0].klar_over_utgiftene',
    ],
    ['punkt 34.1.3 uten den særskilte posten', krav([V3413(d)]), '$.varsler[0].hjemmel'],
    [
      'fristkravet',
      {
        type: 'krav',
        spor: 'frist',
        innhold: { frister: [{ navn: 'Sluttfristen', dager: 5 }] },
        varsler: [V3412(d)],
      },
      '$.varsler: bare et vederlagskrav',
    ],
    ['et krav lagt til', { ...krav([V3412(d)]), ...dokument() }, '$.varsler: et krav lagt til'],
  ])('%s avvises i formen (VS-U34, OV-U80)', (_, kommando, feil) => {
    expect(formfeil(kommando).join('; ')).toContain(feil);
  });

  it('kontrollsak: formen med begge varslene godtas', () => {
    expect(formfeil(krav([V3412(d), V3413(d)], [TILBUD], PRODUKTIVITET))).toEqual([]);
  });
});
