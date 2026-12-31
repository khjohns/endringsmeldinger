/**
 * Kunnskapsdatoen etter § 34.1.3 annet ledd: datoen totalentreprenøren oppgir å ha blitt klar over
 * at økte utgifter på grunn av nedsatt produktivitet eller forstyrrelser ville påløpe (BF-48, #2012).
 * Kildene er punkt 9 og 11–16 i samlevedtaket for varslingsdatoen (VS-U86), punkt 12 og 24 i
 * samlevedtaket for retting av sendt brev (MM-U59), VS-U82–VS-U85 og designdelen i VS-U86.
 * Ordlyden i det egne brevet og i tittelen er designvalg (U-5 i BF-48). Saken i minnet er `sak()` i
 * `brevsak.ts`, og forløpet er `kjoer` med testklienten (G-9).
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { kravposterI } from '../spor/vederlag/format.ts';
import { handlinger } from '../kommandoer/handlinger.ts';
import { lesJournal } from '../format/leser.ts';
import { brukteVarsler } from '../utledning/varslene.ts';
import { sisteKunnskapsdato } from '../spor/vederlag/utledning.ts';
import { utledJournal } from '../sakstyper/register.ts';
import { KJERNE } from '../versjon.ts';
import { minnebane } from './bane.ts';
import { SOM_BREV, varselpunktet } from './brevet.ts';
import { kjoer, type Forloep } from './kjoerer.ts';
import type { Handling } from './klient.ts';
import { type Data, laast, PAABEROPELSE, sak, svar, tekst } from './brevsak.ts';

const PRODUKTIVITET = 'økte utgifter på grunn av nedsatt produktivitet eller forstyrrelser';
const VARSELET = `varselet om særskilt vederlagsjustering etter NS 8407 punkt\u00a034.1.3 tredje ledd`;
const OPPGIR = (dato: string) =>
  `Totalentreprenøren oppgir å ha blitt klar over at utgiftene ville påløpe ${dato}.`;

const sendVarsel = (dato?: string) => ({
  type: 'send_varsel',
  varsler: [
    {
      hjemmel: '34.1.3',
      gjelder: PRODUKTIVITET,
      utgifter: 'produktivitet',
      ...(dato ? { klar_over_utgiftene: dato } : {}),
    },
  ],
});
const kravet = (dato?: string, beloep = 40000, varsel?: string) => ({
  type: 'krav',
  spor: 'vederlag',
  innhold: {
    kravposter: [
      {
        betegnelse: 'P1',
        beskrivelse: PRODUKTIVITET,
        saerskilt: 'produktivitet',
        oppgjoersform: 'tilbud',
        beloep,
        varsler: [
          {
            hjemmel: '34.1.3',
            ...(varsel ? { varsel } : { kravet: true }),
            ...(dato ? { klar_over_utgiftene: dato } : {}),
          },
        ],
      },
    ],
  },
});
const kunnskapsdato = (s: ReturnType<typeof sak>, dato: string, gjelder?: string) => ({
  type: 'kunnskapsdato',
  gjelder: gjelder ?? varselet(s),
  klar_over_utgiftene: dato,
});
/** Det første varselet etter § 34.1.3, som handlingen gjelder. */
const varselet = (s: ReturnType<typeof sak>) =>
  handlinger(s.u(), 'TE')
    .find((h) => h.startsWith('oppgi_kunnskapsdato:'))
    ?.slice('oppgi_kunnskapsdato:'.length) ?? 'ingen';
const siste = (s: ReturnType<typeof sak>) => sisteKunnskapsdato(s.u(), varselet(s))?.dato ?? null;

/** Påberopelsen i brev 1 (2. oktober). */
function medPaaberopelsen() {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  return s;
}

/** Svaret på vederlagskravet der byggherren gjør gjeldende at varselet etter § 34.1.3 kom for sent. */
const forSent = (s: ReturnType<typeof sak>) => ({
  type: 'brev',
  svar: [
    svar(
      'vederlag',
      s.krav('vederlag'),
      {
        kravposter: [
          {
            gjelder: kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0].id,
            aksepterer: true,
            vurdering: 'godkjent',
            saerskilt_varslet_i_tide: false,
            begrenset_beloep: 10000,
          },
        ],
      },
      { resultat: 'delvis_godkjent', godkjent_beloep: 10000 }
    ),
  ],
});

describe('datoen i brevet med varselet (VS-U86 punkt 12 og 13, VS-U82)', () => {
  it('variant A: det særskilte varselet fra løsningen har datoen etter varselet, og den er totalentreprenørens siste opplysning (U-3 i BF-48, designdelen)', () => {
    const s = medPaaberopelsen();
    const rad = s.send('TE', sendVarsel('2026-09-28'));
    const utsagn = (rad.data.utsagn as Data[])[0];
    expect(utsagn.klar_over_utgiftene).toBe('2026-09-28');
    expect(laast(rad)).toEqual([
      '1 Forholdet\n\nI brev 1 av 2. oktober 2026 påberopte totalentreprenøren irregulær endring.',
      `2 Varsel om nedsatt produktivitet eller forstyrrelser\n\nTotalentreprenøren varsler særskilt krav om justering av vederlaget for ${PRODUKTIVITET} på annet arbeid etter NS 8407 punkt\u00a034.1.3 annet og tredje ledd. Varselet gjelder utgiftene «${PRODUKTIVITET}». ${OPPGIR('28. september 2026')}`,
    ]);
    expect(s.u().kunnskapsdatoer).toEqual([
      {
        id: utsagn.id,
        varsel: utsagn.id,
        dokument: rad.event_id,
        dato: '2026-09-28',
        blirSiste: true,
      },
    ]);
  });

  it('kontrollsak: datoen er valgfri, og varselet uten den har ikke setningen (VS-U86 punkt 13)', () => {
    const s = medPaaberopelsen();
    const rad = s.send('TE', sendVarsel());
    expect((rad.data.utsagn as Data[])[0]).not.toHaveProperty('klar_over_utgiftene');
    expect(laast(rad).join('\n')).not.toContain('klar over');
    expect(s.u().kunnskapsdatoer).toEqual([]);
  });

  it('variant B: vederlagskravet som er det første varselet, har datoen i punktet for varselet (VS-U86 punkt 9 og 12)', () => {
    const s = medPaaberopelsen();
    const rad = s.send('TE', kravet('2026-09-28'));
    const krav = s.u().spor.vederlag.gjeldendeKrav!;
    const [post] = kravposterI(krav);
    expect(post).toMatchObject({
      saerskilt: 'produktivitet',
      oppgjoersform: 'tilbud',
      beloep: 40000,
    });
    expect(post.varsler).toEqual([
      expect.objectContaining({ hjemmel: '34.1.3', klar_over_utgiftene: '2026-09-28' }),
    ]);
    expect(laast(rad)[1]).toContain(
      `Totalentreprenøren varsler særskilt krav om justering av vederlaget for ${PRODUKTIVITET} på annet arbeid i P1 (punkt\u00a034.1.3 annet og tredje ledd). ${OPPGIR('28. september 2026')}`
    );
    expect(sisteKunnskapsdato(s.u(), varselet(s))).toMatchObject({
      id: krav.id,
      dato: '2026-09-28',
    });
  });

  it('vederlagskravet kan oppgi kunnskapsdatoen for et tidligere varsel (VS-U146 punkt 17)', () => {
    const s = medPaaberopelsen();
    const rad = s.send('TE', sendVarsel());
    const id = (rad.data.utsagn as Data[])[0].id as string;
    expect(sisteKunnskapsdato(s.u(), id)).toBeNull();
    expect(s.avvist('TE', kravet(undefined, 40000, id))).toBeNull();
    const medDato = kravet('2026-09-28', 40000, id);
    expect(s.avvist('TE', medDato)).toBeNull();
    s.send('TE', medDato);
    expect(sisteKunnskapsdato(s.u(), id)).toMatchObject({
      id: s.krav('vederlag'),
      dato: '2026-09-28',
    });
  });

  it('en ny versjon av vederlagskravet kan ikke endre datoen, og en versjon uten datoen godtas og endrer ikke opplysningen (VS-U85, D-2 og D-7 i BF-48)', () => {
    const s = medPaaberopelsen();
    s.send('TE', kravet('2026-09-28'));
    expect(s.avvisning('TE', kravet('2026-09-20', 50000, varselet(s)))).toEqual({
      regel: 'DATOEN_KAN_IKKE_ENDRES',
      melding:
        'Vederlagskravet kan ikke endre datoen for varselet. Totalentreprenøren har alt oppgitt å ha blitt klar over at utgiftene ville påløpe 28. september 2026. Datoen endres i et eget brev.',
    });
    const ny = s.send('TE', kravet(undefined, 50000, varselet(s)));
    expect(laast(ny).join('\n')).not.toContain('klar over');
    expect(siste(s)).toBe('2026-09-28');
  });

  it('datoen kan være før datoen i påberopelsen (VS-U83, VS-U86 punkt 12a)', () => {
    const s = medPaaberopelsen();
    const rad = s.send('TE', sendVarsel('2026-09-01'));
    expect((rad.data.utsagn as Data[])[0]!.klar_over_utgiftene).toBe('2026-09-01');
    expect(siste(s)).toBe('2026-09-01');
  });

  it('datoen kan ikke være senere enn datoen brevet sendes, og samme dag godtas (VS-U83, U-6 i BF-48)', () => {
    const s = medPaaberopelsen();
    // Brevet fra løsningen sendes 3. oktober.
    expect(s.avvisning('TE', sendVarsel('2026-10-04'))).toEqual({
      regel: 'DATO_ETTER_BREVET',
      melding:
        'Totalentreprenøren har oppgitt å ha blitt klar over at utgiftene ville påløpe 4. oktober 2026, etter datoen brevet sendes, 3. oktober 2026.',
    });
    expect(s.avvist('TE', kravet('2026-10-04')), 'vederlagskravet').toBe('DATO_ETTER_BREVET');
    expect(s.avvist('TE', sendVarsel('2026-10-03')), 'samme dag').toBeNull();
  });

  it('bare varselet etter § 34.1.3 har datoen, og en dato som ikke finnes, avvises av formen (VS-U86 punkt 12)', () => {
    const s = medPaaberopelsen();
    expect(
      s.avvist('TE', {
        ...sendVarsel(),
        varsler: [{ hjemmel: '34.1.2', klar_over_utgiftene: '2026-09-28' }],
      })
    ).toBe('UGYLDIG_FORM');
    expect(s.avvist('TE', sendVarsel('2026-02-30'))).toBe('UGYLDIG_FORM');
    expect(s.avvist('TE', kravet('2026-02-30'))).toBe('UGYLDIG_FORM');
  });
});

describe('det egne brevet som supplerer eller endrer datoen (VS-U86 punkt 14, MM-U59 punkt 12, VS-U82)', () => {
  it('variant D: totalentreprenøren oppgir datoen etter byggherrens svar, og svaret står med opplysningen det hadde (MM-U59 punkt 12, U-5 og U-8 i BF-48)', () => {
    const s = medPaaberopelsen();
    const krav = s.send('TE', kravet());
    s.send('BH', forSent(s));
    const svaret = s.u().spor.vederlag.gjeldendeSvar!;
    expect(laast(s.journal.at(-1)!).join('\n'), 'uten oppgitt dato').not.toContain('klar over');
    const rad = s.send('TE', kunnskapsdato(s, '2026-09-28'));
    expect(rad.data.brevtittel).toBe(
      'Når utgiftene etter punkt\u00a034.1.3 ble kjent i sak KOE-17'
    );
    expect(laast(rad)).toEqual([
      `Totalentreprenøren oppgir nå å ha blitt klar over at utgiftene ville påløpe 28. september 2026. Opplysningen gjelder ${VARSELET} i brev K201-KOE-017-02 av 3. oktober 2026.`,
    ]);
    expect(rad.data.krav, 'ikke en kravversjon').toBeUndefined();
    expect(rad.data.svar).toBeUndefined();
    const u = s.u();
    expect((rad.data.utsagn as Data[])[0].gjelder).toBe(
      kravposterI(u.spor.vederlag.gjeldendeKrav!)[0].varsler![0].id
    );
    expect(u.spor.vederlag.gjeldendeKrav!.dokument).toBe(krav.event_id);
    // Svaret står, og opplysningen som gjaldt da det ble sendt, var ingen.
    expect(u.spor.vederlag.gjeldendeSvar!.id).toBe(svaret.id);
    expect(u.svar[svaret.id].kunnskapsdato).toBeNull();
    expect(siste(s)).toBe('2026-09-28');
  });

  it('en annen dato senere, også en senere dato, nevner den tidligere med brevet den sto i, og et nytt svar viser den siste (VS-U86 punkt 14 og designdelen, MM-U59 punkt 12)', () => {
    const s = medPaaberopelsen();
    s.send('TE', kravet('2026-09-20'));
    const rad = s.send('TE', kunnskapsdato(s, '2026-09-28'));
    expect(laast(rad)).toEqual([
      `Totalentreprenøren oppgir nå å ha blitt klar over at utgiftene ville påløpe 28. september 2026. Opplysningen gjelder ${VARSELET} i brev K201-KOE-017-02 av 3. oktober 2026. I brev K201-KOE-017-02 av 3. oktober 2026 oppga totalentreprenøren 20. september 2026.`,
    ]);
    const tilbake = s.send('TE', kunnskapsdato(s, '2026-09-15'));
    expect(laast(tilbake)[0]).toContain(
      'I brev K201-KOE-017-03 av 4. oktober 2026 oppga totalentreprenøren 28. september 2026.'
    );
    s.send('BH', forSent(s));
    const svaret = s.u().spor.vederlag.gjeldendeSvar!;
    // Designdelen i VS-U86: datoen står ved siden av varselet når byggherren gjør gjeldende at
    // det kom for sent.
    const brevet = laast(s.journal.at(-1)!).join('\n');
    expect(brevet).toContain(OPPGIR('15. september 2026'));
    expect(brevet).not.toMatch(/(?:20|28)\. september 2026/);
    const post = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!;
    const varsel = post.varsler![0]!.id;
    expect((tilbake.data.utsagn as Data[])[0]!.gjelder).toBe(varsel);
    const journal = structuredClone(s.journal);
    const svar = (journal.at(-1)!.data.svar as Data[])[0]!;
    const innsigelse = (svar.standpunkter as Data[]).find((p) => p.hjemmel === '34.1.3')!;
    expect(innsigelse).toMatchObject({ gjelder: post.id, mot_varslene: [varsel] });
    expect(utledJournal(journal, KJERNE).forstaatt).toBe(true);
    innsigelse.mot_varslene = [(tilbake.data.utsagn as Data[])[0]!.id];
    expect(utledJournal(journal, KJERNE).forstaatt).toBe(false);
    // LV-U78 og #3631: Datoen står etter innsigelsen og før beløpet ved posten.
    // Oversikten viser samme beløp med en stjerne som viser til unntaket.
    const stedene = [
      'Særskilt vederlagsjustering for nedsatt produktivitet',
      'Byggherren gjør gjeldende at varselet',
      OPPGIR('15. september 2026'),
      'Godkjent beløp 10\u00a0000\u00a0kr',
      '* 40\u00a0000\u00a0kr hvis varselet etter punkt\u00a034.1.3 kom i tide.',
    ].map((ordene) => brevet.indexOf(ordene));
    expect(stedene).not.toContain(-1);
    expect(stedene).toEqual([...stedene].sort((a, b) => a - b));
    expect(brevet).toContain('10\u00a0000\u00a0kr*');
    expect(brevet.split('10\u00a0000\u00a0kr')).toHaveLength(3);
    expect(s.u().svar[svaret.id].kunnskapsdato).toBe((tilbake.data.utsagn as Data[])[0].id);
    expect(s.u().kunnskapsdatoer.map((o) => [o.dato, o.blirSiste])).toEqual([
      ['2026-09-20', true],
      ['2026-09-28', true],
      ['2026-09-15', true],
    ]);
  });

  it('kontrollsak: når byggherren ikke gjør gjeldende at varselet kom for sent, nevner svaret ikke datoen', () => {
    const s = medPaaberopelsen();
    s.send('TE', kravet('2026-09-20'));
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'vederlag',
          s.krav('vederlag'),
          {
            kravposter: [
              {
                gjelder: kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0].id,
                aksepterer: true,
                vurdering: 'godkjent',
                saerskilt_varslet_i_tide: true,
              },
            ],
          },
          { resultat: 'godkjent', godkjent_beloep: 40000 }
        ),
      ],
    });
    expect(laast(rad).join('\n')).not.toContain('klar over');
  });

  it('TEs forklaring står i fritekst under den faste teksten og er valgfri (D-5 i BF-48, etter MM-U53)', () => {
    const s = medPaaberopelsen();
    s.send('TE', kravet());
    const forklaring = 'Forstyrrelsene ble kjent på byggemøtet.';
    const rad = s.send('TE', { ...kunnskapsdato(s, '2026-09-28'), utdypning: forklaring });
    expect(tekst(rad)[0].utdypning).toBe(forklaring);
    expect(siste(s)).toBe('2026-09-28');
  });

  it('det egne brevet avvises når datoen er uendret, når den er senere enn brevet, og uten varsel å vise til (D-6 i BF-48, VS-U83)', () => {
    const s = medPaaberopelsen();
    expect(s.avvisning('TE', kunnskapsdato(s, '2026-09-28', s.krav('forhold')))).toEqual({
      regel: 'INGEN_VARSEL',
      melding:
        'Totalentreprenøren har ikke varslet særskilt justering etter punkt 34.1.3, så det er ikke noe varsel å oppgi datoen for.',
    });
    s.send('TE', kravet('2026-09-20'));
    expect(s.avvisning('TE', kunnskapsdato(s, '2026-09-20'))).toEqual({
      regel: 'DATOEN_ER_UENDRET',
      melding:
        'Totalentreprenøren har alt oppgitt å ha blitt klar over at utgiftene ville påløpe 20. september 2026. Brevet må oppgi en annen dato.',
    });
    // Brevet sendes 4. oktober.
    expect(s.avvist('TE', kunnskapsdato(s, '2026-10-05'))).toBe('DATO_ETTER_BREVET');
    expect(s.avvist('TE', kunnskapsdato(s, '2026-10-04')), 'samme dag').toBeNull();
    expect(s.avvist('TE', kunnskapsdato(s, '2026-09-21', s.krav('forhold')))).toBe(
      'UGYLDIG_HENVISNING'
    );
    expect(s.avvist('BH', kunnskapsdato(s, '2026-09-21'))).toBe('FEIL_PART');
  });

  it('handlingen tilbys totalentreprenøren ved det første varselet etter § 34.1.3, og ikke byggherren (U-4 i BF-48)', () => {
    const s = medPaaberopelsen();
    expect(varselet(s), 'uten varsel').toBe('ingen');
    const rad = s.send('TE', sendVarsel());
    const id = (rad.data.utsagn as Data[])[0].id as string;
    expect(handlinger(s.u(), 'TE')).toContain(`oppgi_kunnskapsdato:${id}`);
    expect(handlinger(s.u(), 'BH').some((h) => h.startsWith('oppgi_kunnskapsdato'))).toBe(false);
  });
});

describe('totalentreprenørens siste opplysning når datoen står i flere brev (VS-U85, D-7 i BF-48)', () => {
  it('et nytt særskilt varsel etter at kravet har oppgitt datoen, godtas, og datoen for det første kan endres i et eget brev (VS-U146 punkt 8, 9 og 17)', () => {
    const s = medPaaberopelsen();
    s.send('TE', kravet('2026-09-28'));
    expect(s.avvist('TE', sendVarsel('2026-09-20'))).toBeNull();
    expect(s.avvist('TE', sendVarsel())).toBeNull();
    expect(s.avvist('TE', kunnskapsdato(s, '2026-09-20'))).toBeNull();
  });
});

describe('det egne brevet i en sak som er avgjort eller lukket (VS-U84, MM-U59 punkt 24)', () => {
  it('variant E: i en sak lukket etter GR-U27 godtas brevet, og saken står lukket', () => {
    const s = medPaaberopelsen();
    s.send('TE', kravet());
    const avslag = s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), { grunnlag_varslet_i_tide: true, resultat: 'avslaatt' }),
      ],
    });
    s.send('TE', {
      type: 'aksept',
      spor: 'forhold',
      svar: (avslag.data.svar as Data[])[0].id,
      regelversjon: KJERNE.regler.versjon,
    });
    expect(s.u().forholdAvvist, 'forutsetning: saken er lukket').toBe(true);
    expect(s.avvist('TE', kravet(undefined, 50000, varselet(s))), 'kontroll: kravet avvises').toBe(
      'SAK_AVSLUTTET'
    );
    s.send('TE', kunnskapsdato(s, '2026-09-28'));
    expect(s.u().forholdAvvist).toBe(true);
    expect(siste(s)).toBe('2026-09-28');
    // Avvisningen etter VS-U83 gjelder også her.
    expect(s.avvist('TE', kunnskapsdato(s, '2026-12-01'))).toBe('DATO_ETTER_BREVET');
  });

  it('i et spor med enighet godtas brevet, og enigheten står', () => {
    const s = medPaaberopelsen();
    s.send('TE', kravet());
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'vederlag',
          s.krav('vederlag'),
          {
            kravposter: [
              {
                gjelder: kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0].id,
                aksepterer: true,
                vurdering: 'godkjent',
                saerskilt_varslet_i_tide: true,
              },
            ],
          },
          { resultat: 'godkjent', godkjent_beloep: 40000 }
        ),
      ],
    });
    expect(s.u().spor.vederlag.enighet, 'forutsetning: enighet ved sammenfall').not.toBeNull();
    s.send('TE', kunnskapsdato(s, '2026-09-28'));
    expect(s.u().spor.vederlag.enighet?.holder).toBe((rad.data.svar as Data[])[0].id);
  });
});

describe('det kjernen leser (MM-U2, DM-06)', () => {
  it('et dokument med utsagnet om datoen er ikke forstått, og kontrollsaken uten utsagnet er forstått (P-1 i BF-48, OV-U150 punkt 1)', () => {
    const s = medPaaberopelsen();
    const kravet34 = (s.send('TE', kravet()).data.krav as Data[])[0]!;
    const dokumentet = s.send('TE', {
      type: 'registrert_brev',
      innhold: [varselpunktet({ hjemmel: '34.1.3' })],
      sendt: '2026-10-03',
      ...SOM_BREV,
      dokumentasjon: [randomUUID()],
    });
    expect(s.u().forstaatt).toBe(true);
    dokumentet.data.utsagn = [
      {
        id: randomUUID(),
        art: 'kunnskapsdato',
        gjelder: kravet34.id,
        klar_over_utgiftene: '2026-09-28',
      },
    ];
    expect(s.u().forstaatt).toBe(false);
  });

  it('en lagret senere kravversjon med datoen gjør saken ikke forstått, og kontrollsaken uten datoen er forstått (D-2 i BF-48)', () => {
    const s = medPaaberopelsen();
    s.send('TE', kravet('2026-09-28'));
    const neste = s.send('TE', kravet(undefined, 50000, varselet(s)));
    const krav = (neste.data.krav as Data[])[0];
    const med = structuredClone(neste);
    (med.data.krav as Data[])[0] = {
      ...krav,
      saerskilt: {
        produktivitet: {
          oppgjoersform: 'tilbud',
          beloep: 50000,
          klar_over_utgiftene: '2026-09-20',
        },
      },
    };
    expect(utledJournal(s.journal, KJERNE).forstaatt).toBe(true);
    expect(utledJournal([...s.journal.slice(0, -1), med], KJERNE).forstaatt).toBe(false);
  });

  it('datoen i et lagret varsel etter en annen bestemmelse er ikke forstått', () => {
    const s = medPaaberopelsen();
    const rad = s.send('TE', sendVarsel());
    const annen = structuredClone(rad);
    (annen.data.utsagn as Data[])[0] = {
      ...(rad.data.utsagn as Data[])[0],
      hjemmel: '34.1.2',
      klar_over_utgiftene: '2026-09-28',
    };
    const lest = lesJournal([...s.journal.slice(0, -1), annen], KJERNE.leserformat).at(-1)!;
    expect(lest.art).toBe('ukjent');
  });
});

describe('forløpet i minnet med testklienten (G-9 i BF-48)', () => {
  it('variant B og D: kravet uten dato, byggherrens svar og to egne brev', async () => {
    const steg: Handling[] = [
      { handling: 'krav', spor: 'forhold', underkategori: 'irregulaer_endring', navn: 'K-g1' },
      { handling: 'krav', spor: 'vederlag', produktivitet: 40000, navn: 'K-v1' },
      { handling: 'kunnskapsdato', klar_over_utgiftene: '2026-09-01' },
      { handling: 'kunnskapsdato', klar_over_utgiftene: '2026-09-03' },
    ];
    const forloep: Forloep = {
      id: 'kunnskapsdatoen',
      rader: [],
      start: null,
      steg,
      kontroller: [],
    };
    const k = await kjoer(forloep, minnebane({ sakstittel: 'Fasaden' }));
    const u = await k.utledning();
    expect(u.forstaatt).toBe(true);
    expect(u.kunnskapsdatoer.map((o) => o.dato)).toEqual(['2026-09-01', '2026-09-03']);
    expect(
      sisteKunnskapsdato(
        u,
        u.spor.vederlag.varsler['34.1.3']?.id ??
          brukteVarsler(u).find((v) => v.hjemmel === '34.1.3')!.id
      )?.dato
    ).toBe('2026-09-03');
  });

  it('variant A: varselet med datoen', async () => {
    const steg: Handling[] = [
      { handling: 'krav', spor: 'forhold', underkategori: 'irregulaer_endring', navn: 'K-g1' },
      {
        handling: 'varsel',
        spor: 'vederlag',
        hjemmel: '34.1.3',
        klar_over_utgiftene: '2026-09-01',
      },
    ];
    const forloep: Forloep = { id: 'varselet', rader: [], start: null, steg, kontroller: [] };
    const u = await (await kjoer(forloep, minnebane({ sakstittel: 'Fasaden' }))).utledning();
    expect(
      sisteKunnskapsdato(
        u,
        u.spor.vederlag.varsler['34.1.3']?.id ??
          brukteVarsler(u).find((v) => v.hjemmel === '34.1.3')!.id
      )?.dato
    ).toBe('2026-09-01');
  });
});
