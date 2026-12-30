/**
 * Varslene og datoene i brevene: datoen varslingsplikten løper fra, korrigeringen av datoen,
 * varslene etter § 32.2, § 33.4, § 34.1.2, punkt 34.3.3 og 34.4, også sendt utenfor løsningen,
 * og vedleggene ved påberopelsen.
 * Saken i minnet er `sak()` i `brevsak.ts`.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { lagBrevtekst } from '../frosset/brevtekst.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { handlinger } from '../kommandoer/handlinger.ts';
import { HOVEDKATEGORIER, type Hovedkategori, KATEGORIER } from '../format/koder.ts';
import { lesJournal } from '../format/leser.ts';
import { forhaandsvis, vurder } from '../kommandoer/skriving.ts';
import { innholdssummen, mellomlager } from './klient.ts';
import { type Kommando, formfeil } from '../kommandoer/kommando.ts';
import { oppgittDatoEtterBrevet } from '../kommandoer/nyttelast.ts';
import type { Dokument, Journalrad } from '../typer.ts';
import { GJELDENDE_REGLER } from '../regler/regelsett.ts';
import { venterPaaSvar } from '../utledning/predikater.ts';
import { innsigelseneISporene, uavklarteInnsigelser } from '../utledning/innsigelser.ts';
import { varseletForNyttSvar } from '../utledning/varslene.ts';
import { visning } from '../utledning/visning.ts';
import { KJERNE } from '../versjon.ts';
import { utenAvsnitt } from './formatprove.ts';
import { oppgittDato } from '../spor/forhold/format.ts';
import { SOM_BREV, varselpunktet } from './brevet.ts';
import {
  BEGRUNNELSE,
  BESKRIVELSE,
  type Data,
  FRISTKRAV,
  FRIST_FULLT,
  KLAR_OVER,
  MOTTATT_I_BLANKETTEN,
  PAABEROPELSE,
  PLAN,
  SAK,
  TITTEL,
  VARSELBREVET,
  VEDERLAG_DELVIS,
  fristforlengelse,
  laast,
  sak,
  sakMedKrav,
  svar,
  tekst,
  tilbud,
  utenFelt,
  varseletGitt,
  vedlagt,
} from './brevsak.ts';

/** VS-U87 punkt 27: arbeidet varselet etter punkt 34.3.3 eller 34.4 gjelder. */
const ARBEIDET = 'Graving ved kum 4';

/**
 * VS-U26: datoen varslingsplikten løper fra står i brevteksten som TEs opplysning.
 * At en dato etter brevets dato avvises, er arbeidsvalg 1 i #664, og vurderer ikke
 * rettidigheten. Datoen endres i en korrigering, ikke i en ny kravversjon (punkt 10 i
 * samlevedtaket for retting av sendt brev, MM-U59).
 */
describe('datoen varslingsplikten løper fra (VS-U26)', () => {
  it('en dato etter brevets dato avvises; samme dag godtas (arbeidsvalg 1 i #664)', () => {
    const s = sak();
    // Det første brevet i `sak()` er datert 2. oktober 2026.
    const med = (dato: string) => ({
      ...PAABEROPELSE,
      innhold: { ...PAABEROPELSE.innhold, paalegg_mottatt: dato },
    });
    expect(s.avvisning('TE', med('2026-10-03'))).toEqual({
      regel: 'DATO_ETTER_BREVET',
      melding:
        'Totalentreprenøren har oppgitt at pålegget ble mottatt 3. oktober 2026, etter brevets dato 2. oktober 2026.',
    });
    expect(s.avvist('TE', med('2026-10-02'))).toBeNull();
    const svikt = {
      type: 'krav',
      spor: 'forhold',
      innhold: {
        hovedkategori: 'svikt',
        underkategori: 'grunnforhold',
        klar_over_forholdet: '2026-10-03',
      },
    };
    expect(s.avvisning('TE', svikt)?.melding).toBe(
      'Totalentreprenøren har oppgitt at totalentreprenøren ble klar over forholdet 3. oktober 2026, etter brevets dato 2. oktober 2026.'
    );
  });

  it('en dato for et dokument etter dagen det legges til, avvises; samme dag godtas (#968, arbeidsvalg 1 i #664)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    // Neste rad er datert 3. oktober 2026.
    const varsel = (sendt: string) => ({
      type: 'registrert_brev',
      ...SOM_BREV,
      innhold: [varselpunktet({ hjemmel: '33.4' })],
      sendt,
      dokumentasjon: [VARSELBREVET],
    });
    expect(s.avvisning('TE', varsel('2026-10-04'))).toEqual({
      regel: 'DATO_ETTER_BREVET',
      melding:
        'Dokumentet er oppgitt sendt 4. oktober 2026, etter dagen det legges til, 3. oktober 2026.',
    });
    expect(s.avvist('TE', varsel('2026-10-03')), 'kontrollsak').toBeNull();
  });

  it('en oppgitt dato med klokkeslett samme dag som brevet godtas, og dagen etter avvises (#474)', () => {
    const med = (dato: string) =>
      oppgittDatoEtterBrevet(
        {
          ...PAABEROPELSE,
          innhold: { ...PAABEROPELSE.innhold, paalegg_mottatt: dato },
        } as Kommando,
        '2026-10-02'
      )?.regel ?? null;
    expect(med('2026-10-02T15:00:00Z')).toBeNull();
    expect(med('2026-10-03T08:00:00Z'), 'kontrollsak').toBe('DATO_ETTER_BREVET');
  });

  it('brevets dato er datoen i norsk tid, ikke i UTC (VS-U8)', () => {
    const s = sak();
    // 15. oktober kl. 22.30 UTC er 16. oktober kl. 00.30 i Oslo.
    const kontekst = {
      sakId: s.journal[0].sak_id,
      aktoerId: 'te',
      part: 'TE' as const,
      teamId: null,
      sakskode: { kode: 'koe' as const, loepenummer: 17 },
      kontraktsforkortelse: 'K201',
      kontraktsfrister: [],
      tidspunkt: () => new Date('2026-10-15T22:30:00Z'),
      nyId: randomUUID,
    };
    const med = (dato: string) => ({
      ...utenFelt(PAABEROPELSE, 'utdypning'),
      innhold: { ...PAABEROPELSE.innhold, paalegg_mottatt: dato },
    });
    const regel = (dato: string) => {
      const u = forhaandsvis(med(dato), kontekst, s.journal, KJERNE);
      return u.godtatt ? null : u.avvisning.regel;
    };
    expect(regel('2026-10-16')).toBeNull();
    expect(regel('2026-10-17')).toBe('DATO_ETTER_BREVET');
  });

  it('underkategorien endringsordre har ingen dato i brevet (VS-U26)', () => {
    const s = sak();
    const rad = s.send('TE', {
      type: 'krav',
      spor: 'forhold',
      innhold: { hovedkategori: 'endring', underkategori: 'endringsordre', endringsordre: 'EO 12' },
    });
    expect(laast(rad)[0]).not.toContain('Totalentreprenøren opplyser');
  });
});

/**
 * Punkt 10 og 11 i samlevedtaket for retting av sendt brev (MM-U59), med partene skrevet fullt
 * ut (LV-U35) og henvisningen etter LV-U53. Teksten i en ny grunnlagsversjon etter en
 * korrigering er LV-U56, og korrigeringen i en lukket sak er MM-U51. At korrigeringen avvises
 * når henvisningen er ugyldig, når datoen er uendret og når datoen er etter brevets dato, er
 * arbeidsvalgene i avgrensningen av #1308.
 */
describe('korrigeringen av datoen (punkt 10 i samlevedtaket for retting av sendt brev, MM-U59)', () => {
  /** Korrigeringen med henvisning til TEs siste opplysning om datoen. */
  const korrigering = (
    s: ReturnType<typeof sak>,
    felt: string,
    dato: string,
    gjelder?: string
  ) => ({
    type: 'korrigering',
    gjelder: gjelder ?? s.u().datoopplysninger.at(-1)!.id,
    [felt]: dato,
  });

  it('brevet har teksten i punkt 10 og viser til brevet med opplysningen (LV-U35, LV-U53)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const rad = s.send('TE', korrigering(s, 'paalegg_mottatt', '2026-09-20'));
    expect(laast(rad)).toEqual([
      'Totalentreprenøren oppgir nå at pålegget ble mottatt 20. september 2026. I brev K201-KOE-017-01 av 2. oktober 2026 oppga totalentreprenøren 25. september 2026.',
    ]);
    expect(rad.data.krav, 'punkt\u00a010: ikke en ny kravversjon').toBeUndefined();
    expect(rad.data.svar).toBeUndefined();
  });

  it('brevet har tittelen «Korrigering av datoen pålegget ble mottatt i sak <kode>», og leseren gir den (LV-U93, LV-U27)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const rad = s.send('TE', korrigering(s, 'paalegg_mottatt', '2026-09-20'));
    expect(rad.data.brevtittel).toBe('Korrigering av datoen pålegget ble mottatt i sak KOE-17');
    const lest = lesJournal(s.journal, KJERNE.leserformat).at(-1)!;
    expect(lest.art === 'dokument' && lest.dokument.brevtittel).toBe(
      'Korrigering av datoen pålegget ble mottatt i sak KOE-17'
    );
    // MM-U9: et brev sendt før tittelen fantes, står uten tittel og er forstått.
    const uten = { ...rad, format: 1, data: { ...rad.data } };
    delete uten.data.brevtittel;
    delete uten.data.brevhode;
    delete uten.data.rammetekst;
    delete uten.data.tittelopplysninger;
    delete uten.data.traadtittel;
    expect(lesJournal([...s.journal.slice(0, -1), uten], KJERNE.leserformat).at(-1)!.art).toBe(
      'dokument'
    );
  });

  it('MM-U68: korrigeringen avvises og tilbys ikke etter at totalentreprenøren har trukket påberopelsen', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const kommando = korrigering(s, 'paalegg_mottatt', '2026-09-20');
    const noekkel = `korrigere:${kommando.gjelder}`;
    expect(handlinger(s.u(), 'TE'), 'kontrollsak: før trekket tilbys den').toContain(noekkel);
    expect(s.avvist('TE', kommando), 'kontrollsak: før trekket godtas den').toBeNull();
    s.send('TE', { type: 'trekk', spor: 'forhold' });
    expect(handlinger(s.u(), 'TE')).not.toContain(noekkel);
    expect(s.avvist('TE', kommando)).toBe('KRAV_TRUKKET');
    expect(s.avvisning('TE', kommando)?.melding).toBe(
      'Totalentreprenøren har trukket påberopelsen, så datoen kan ikke korrigeres.'
    );
  });

  it('TEs forklaring står i fritekst under den vedtatte teksten og er valgfri (MM-U53)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const forklaring = 'Datoen i kravet var datoen for byggemøtet, ikke for pålegget.';
    const med = s.send('TE', {
      ...korrigering(s, 'paalegg_mottatt', '2026-09-20'),
      utdypning: forklaring,
    });
    expect(tekst(med)).toEqual([
      {
        gjelder: (med.data.utsagn as { id: string }[])[0].id,
        laast:
          'Totalentreprenøren oppgir nå at pålegget ble mottatt 20. september 2026. I brev K201-KOE-017-01 av 2. oktober 2026 oppga totalentreprenøren 25. september 2026.',
        utdypning: forklaring,
      },
    ]);
    // Forklaringen endrer ikke opplysningen: løsningen tolker den ikke (MM-U53).
    expect(s.u().datoopplysninger.at(-1)!.dato).toBe('2026-09-20');
    const uten = s.send('TE', korrigering(s, 'paalegg_mottatt', '2026-09-22'));
    expect(tekst(uten)[0].utdypning).toBeUndefined();
  });

  it('meldingene ved et annet forhold, en annen dato og en korrigering av et annet felt bruker kontraktens ord for forholdet, ikke «grunnlaget» (GR-U31, OV-U82, #2042)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    // VS-U146 punkt 17: i svikt er det ikke noe pålegg, så korrigeringen kan ikke gjelde det.
    const i = sak();
    i.send('TE', {
      ...PAABEROPELSE,
      innhold: { hovedkategori: 'svikt', underkategori: 'grunnforhold', ...KLAR_OVER },
    });
    const meldinger = [
      s.avvisning('TE', {
        ...PAABEROPELSE,
        innhold: { hovedkategori: 'svikt', underkategori: 'grunnforhold', ...KLAR_OVER },
      }),
      s.avvisning('TE', {
        ...PAABEROPELSE,
        innhold: { ...PAABEROPELSE.innhold, paalegg_mottatt: '2026-09-20' },
      }),
      i.avvisning('TE', korrigering(i, 'paalegg_mottatt', '2026-09-20')),
    ];
    expect(meldinger).toEqual([
      {
        regel: 'ANNEN_HJEMMEL',
        melding:
          'Påberopelsen er sendt, så en oppdatert påberopelse kan ikke endre forholdet eller gruppen det hører til. Et annet forhold påberopes i en ny sak.',
      },
      {
        regel: 'DATOEN_KAN_IKKE_ENDRES',
        melding:
          'En oppdatert påberopelse kan ikke endre datoen pålegget ble mottatt. Totalentreprenørens siste opplysning er 25. september 2026. Datoen korrigeres i et eget brev.',
      },
      {
        regel: 'UGYLDIG_KORRIGERING',
        melding:
          'For forholdet som er påberopt, oppgir totalentreprenøren datoen totalentreprenøren ble klar over forholdet, ikke datoen pålegget ble mottatt.',
      },
    ]);
    for (const m of meldinger) expect(m!.melding).not.toMatch(/grunnlag/i);
  });

  it('i svikt og andre forhold gjelder korrigeringen datoen TE ble klar over forholdet', () => {
    const s = sak();
    s.send('TE', {
      type: 'krav',
      spor: 'forhold',
      innhold: { hovedkategori: 'svikt', underkategori: 'grunnforhold', ...KLAR_OVER },
    });
    expect(
      s.avvist('TE', korrigering(s, 'paalegg_mottatt', '2026-09-20')),
      'feltet kategorien ikke har'
    ).toBe('UGYLDIG_KORRIGERING');
    const rad = s.send('TE', korrigering(s, 'klar_over_forholdet', '2026-09-28'));
    expect(laast(rad)).toEqual([
      'Totalentreprenøren oppgir nå at totalentreprenøren ble klar over forholdet 28. september 2026. I brev K201-KOE-017-01 av 2. oktober 2026 oppga totalentreprenøren 25. september 2026.',
    ]);
  });

  it('den nye opplysningen gjelder straks, også en senere dato, og svaret står og gjaldt den forrige (punkt 10 og 11, designdelen)', () => {
    const s = sakMedKrav();
    const svaret = s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'forhold',
          s.krav('forhold'),
          { resultat: 'godkjent', grunnlag_varslet_i_tide: false },
          {},
          BEGRUNNELSE
        ),
      ],
    });
    const svarId = (svaret.data.svar as { id: string }[])[0].id;
    const kravId = s.krav('forhold');
    const rad = s.send('TE', korrigering(s, 'paalegg_mottatt', '2026-09-28'));
    const korrigeringen = (rad.data.utsagn as { id: string }[])[0].id;
    const u = s.u();
    expect(u.datoopplysninger.map((o) => [o.id, o.dato])).toEqual([
      [kravId, '2026-09-25'],
      [korrigeringen, '2026-09-28'],
    ]);
    expect(u.spor.forhold.gjeldendeSvar?.id, 'svaret står').toBe(svarId);
    expect(u.svar[svarId].datoopplysning, 'svaret gjaldt opplysningen i kravet').toBe(kravId);
    expect(venterPaaSvar(u, 'forhold'), 'punkt\u00a011: sporet venter ikke på et nytt svar').toBe(
      false
    );
  });

  it('en ny grunnlagsversjon kan ikke endre datoen, og gjengir TEs siste opplysning med den opprinnelige datoen og brevet (punkt 10, LV-U56, LV-U119)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    expect(
      s.avvisning('TE', {
        ...PAABEROPELSE,
        innhold: { ...PAABEROPELSE.innhold, paalegg_mottatt: '2026-09-20' },
      })
    ).toEqual({
      regel: 'DATOEN_KAN_IKKE_ENDRES',
      melding:
        'En oppdatert påberopelse kan ikke endre datoen pålegget ble mottatt. Totalentreprenørens siste opplysning er 25. september 2026. Datoen korrigeres i et eget brev.',
    });
    expect(laast(s.send('TE', PAABEROPELSE))[0], 'kontrollsak: samme dato').toContain(
      MOTTATT_I_BLANKETTEN
    );
    s.send('TE', korrigering(s, 'paalegg_mottatt', '2026-09-20'));
    expect(s.avvist('TE', PAABEROPELSE), 'den tidligere datoen').toBe('DATOEN_KAN_IKKE_ENDRES');
    const ny = s.send('TE', {
      ...PAABEROPELSE,
      innhold: { ...PAABEROPELSE.innhold, paalegg_mottatt: '2026-09-20' },
    });
    expect(laast(ny)).toEqual([
      '1 Forholdet\n\nNy versjon av påberopelsen i brev 2 av 3. oktober 2026.\n\nPåberopelsen gjelder irregulær endring (NS 8407 punkt\u00a032.1).\n\nVarselet Påberopelsen bygger på varselet etter punkt\u00a032.2 i brev 1 av 2. oktober 2026.\n\nPålegget ble mottatt 20. september 2026. Totalentreprenøren oppga tidligere 25. september 2026 i brev 1 av 2. oktober 2026.\n\nTotalentreprenørens beskrivelse',
    ]);
    expect(s.u().datoopplysninger, 'gjengivelsen er ikke en ny opplysning').toHaveLength(2);
  });

  it('en ny korrigering viser til den forrige, og en ny grunnlagsversjon nevner hver tidligere dato, den opprinnelige først (punkt 10, LV-U56)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', korrigering(s, 'paalegg_mottatt', '2026-09-20'));
    const krav = s.krav('forhold');
    expect(
      s.avvist('TE', korrigering(s, 'paalegg_mottatt', '2026-09-22', krav)),
      'henvisning til kravet, som ikke har TEs siste opplysning'
    ).toBe('UGYLDIG_KORRIGERING');
    const andre = s.send('TE', korrigering(s, 'paalegg_mottatt', '2026-09-22'));
    expect(laast(andre)).toEqual([
      'Totalentreprenøren oppgir nå at pålegget ble mottatt 22. september 2026. I brev K201-KOE-017-02 av 3. oktober 2026 oppga totalentreprenøren 20. september 2026.',
    ]);
    const ny = s.send('TE', {
      ...PAABEROPELSE,
      innhold: { ...PAABEROPELSE.innhold, paalegg_mottatt: '2026-09-22' },
    });
    expect(laast(ny)[0]).toContain(
      'Pålegget ble mottatt 22. september 2026. Totalentreprenøren oppga tidligere 25. september 2026 i brev 1 av 2. oktober 2026 og 20. september 2026 i brev 2 av 3. oktober 2026.'
    );
  });

  it('en ny grunnlagsversjon nevner datoen i en versjon fra en annen skriver, som utledningen leser (LV-U56, MM-U43 punkt 6)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.rad('TE', {
      krav: [
        {
          id: randomUUID(),
          spor: 'forhold',
          erstatter: s.krav('forhold'),
          hovedkategori: 'endring',
          underkategori: 'irregulaer_endring',
          paalegg_mottatt: '2026-09-18',
        },
      ],
    });
    s.send('TE', korrigering(s, 'paalegg_mottatt', '2026-09-20'));
    expect(
      s.u().datoopplysninger.map((o) => o.dato),
      'forutsetning: utledningen leser datoen i versjonen fra den andre skriveren'
    ).toEqual(['2026-09-25', '2026-09-18', '2026-09-20']);
    const ny = s.send('TE', {
      ...PAABEROPELSE,
      varsler: [{ varsel: s.u().spor.forhold.krav[0].id }],
      innhold: { ...PAABEROPELSE.innhold, paalegg_mottatt: '2026-09-20' },
    });
    expect(laast(ny)[0]).toContain(
      'Pålegget ble mottatt 20. september 2026. Totalentreprenøren oppga tidligere 25. september 2026 i brev 1 av 2. oktober 2026 og 18. september 2026 i brev 2 av 3. oktober 2026.'
    );
  });

  it('korrigeringen avvises når datoen er uendret eller etter brevets dato, og godtas samme dag (arbeidsvalgene i #1308)', () => {
    // I svikt er påberopelsen ikke et varsel etter § 32.2, så VS-U60 avviser ikke en dato etter den.
    const s = sak();
    s.send('TE', {
      ...PAABEROPELSE,
      innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
    });
    expect(s.avvisning('TE', korrigering(s, 'klar_over_forholdet', '2026-09-25'))).toEqual({
      regel: 'DATOEN_ER_UENDRET',
      melding:
        'Totalentreprenøren har alt oppgitt at totalentreprenøren ble klar over forholdet 25. september 2026. Korrigeringen må oppgi en annen dato.',
    });
    // Brevet med korrigeringen er datert 3. oktober 2026.
    expect(s.avvisning('TE', korrigering(s, 'klar_over_forholdet', '2026-10-04'))).toEqual({
      regel: 'DATO_ETTER_BREVET',
      melding:
        'Totalentreprenøren har oppgitt at totalentreprenøren ble klar over forholdet 4. oktober 2026, etter brevets dato 3. oktober 2026.',
    });
    expect(
      s.avvist('TE', korrigering(s, 'klar_over_forholdet', '2026-10-03')),
      'kontrollsak'
    ).toBeNull();
  });

  it('korrigeringen avvises når henvisningen er ugyldig, fra byggherren og før påberopelsen er sendt', () => {
    const s = sak();
    expect(
      s.avvisning('TE', korrigering(s, 'paalegg_mottatt', '2026-09-20', randomUUID()))
    ).toEqual({
      regel: 'PAABEROPELSE_IKKE_SENDT',
      melding: 'Påberopelsen må være sendt før datoen kan korrigeres.',
    });
    s.send('TE', PAABEROPELSE);
    expect(s.avvist('TE', korrigering(s, 'paalegg_mottatt', '2026-09-20', randomUUID()))).toBe(
      'UGYLDIG_KORRIGERING'
    );
    expect(s.avvist('BH', korrigering(s, 'paalegg_mottatt', '2026-09-20'))).toBe('FEIL_PART');
    expect(
      s.avvist('TE', korrigering(s, 'paalegg_mottatt', '2026-09-20')),
      'kontrollsak'
    ).toBeNull();
  });

  it('datoen varslingsplikten løper fra, finnes i endring utenom endringsordre, svikt og andre forhold, men ikke ved force majeure (VS-U26, VS-U86 punkt 1)', () => {
    const forventet: Record<Hovedkategori, string | null> = {
      endring: 'paalegg_mottatt',
      svikt: 'klar_over_forholdet',
      andre_forhold: 'klar_over_forholdet',
      force_majeure: null,
    };
    for (const hoved of HOVEDKATEGORIER)
      for (const under of KATEGORIER[hoved].length ? KATEGORIER[hoved] : [null])
        expect(oppgittDato(hoved, under), `${hoved} ${under}`).toBe(
          under === 'endringsordre' ? null : forventet[hoved]
        );
  });

  it('korrigeringen avvises i underkategorien endringsordre, der TE ikke oppgir noen slik dato (punkt 10)', () => {
    const s = sak();
    const eo = s.send('TE', {
      type: 'krav',
      spor: 'forhold',
      innhold: { hovedkategori: 'endring', underkategori: 'endringsordre', endringsordre: 'EO 12' },
    });
    const kravId = (eo.data.krav as { id: string }[])[0].id;
    expect(s.avvist('TE', korrigering(s, 'paalegg_mottatt', '2026-09-20', kravId))).toBe(
      'INGEN_DATO_I_KATEGORIEN'
    );
    expect(handlinger(s.u(), 'TE').some((h) => h.startsWith('korrigere:'))).toBe(false);
  });

  it('TE får tilbud om korrigeringen med henvisning til TEs siste opplysning (INV-MM-1)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const krav = s.krav('forhold');
    expect(handlinger(s.u(), 'TE')).toContain(`korrigere:${krav}`);
    const rad = s.send('TE', korrigering(s, 'paalegg_mottatt', '2026-09-20'));
    const korrigeringen = (rad.data.utsagn as { id: string }[])[0].id;
    expect(handlinger(s.u(), 'TE')).toContain(`korrigere:${korrigeringen}`);
    expect(handlinger(s.u(), 'TE')).not.toContain(`korrigere:${krav}`);
    expect(handlinger(s.u(), 'BH').some((h) => h.startsWith('korrigere:'))).toBe(false);
  });
});

describe('vedlegget ved et varsel i et dokument', () => {
  it('et vedlegg serveren ikke fant i saken, avvises, og ID-en lagres med små bokstaver (LV-U14, arbeidsvalg 3 i #790)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const vedlegg = randomUUID();
    const kommando = {
      type: 'registrert_brev',
      ...SOM_BREV,
      innhold: [varselpunktet({ hjemmel: '33.4' })],
      sendt: '2026-09-28',
      dokumentasjon: [vedlegg.toUpperCase()],
    };
    const kontekst = {
      sakId: SAK,
      aktoerId: 'te',
      part: 'TE' as const,
      teamId: null,
      sakskode: { kode: 'koe' as const, loepenummer: 17 },
      kontraktsforkortelse: 'K201',
      kontraktsfrister: [],
      tidspunkt: () => new Date('2026-10-07T08:00:00Z'),
      nyId: randomUUID,
    };
    const godtatt = vurder(
      kommando,
      kontekst,
      s.journal,
      KJERNE,
      mellomlager({ dokumentasjon: [vedlegg] })
    );
    expect(godtatt.godtatt && godtatt.hendelser[0].data.dokumentasjon, 'kontrollsak').toEqual([
      { vedlegg_id: vedlegg, filnavn: `${vedlegg}.pdf`, innhold_sha256: innholdssummen(vedlegg) },
    ]);
    const u = vurder(kommando, kontekst, s.journal, KJERNE, new Map());
    expect(u.godtatt ? null : u.avvisning.regel).toBe('VEDLEGG_FINNES_IKKE');
  });
});

/**
 * VS-U38: har TE alt sendt varselet etter punkt 32.2 utenfor løsningen, legges dokumentet
 * med varselet ved påberopelsen. Et fristkrav har brevet med varselet i `varsel` (OV-U5).
 */
describe('vedleggene ved påberopelsen (VS-U38)', () => {
  it('påberopelsen lagrer vedlegget med ID, filnavn og sum (VS-U38, LV-U14)', () => {
    const s = sak();
    const rad = s.send('TE', { ...PAABEROPELSE, dokumentasjon: [VARSELBREVET] });
    expect(rad.data.dokumentasjon).toEqual([
      {
        vedlegg_id: VARSELBREVET,
        filnavn: `${VARSELBREVET}.pdf`,
        innhold_sha256: innholdssummen(VARSELBREVET),
      },
    ]);
  });

  it('vederlagskravet lagrer vedleggene ved kravet (#1823 punkt 3)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const rad = s.send('TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: tilbud(125000),
      dokumentasjon: [PLAN],
    });
    expect(rad.data.dokumentasjon).toEqual([expect.objectContaining({ vedlegg_id: PLAN })]);
    expect(vedlagt(rad)).toEqual([`1 ${PLAN}.pdf`]);
    expect(s.u().forstaatt).toBe(true);
  });

  it('fristkravet med vedlegg, uten varsel i kravet, lagrer vedleggene', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const rad = s.send('TE', { ...FRISTKRAV, dokumentasjon: [PLAN] });
    expect(rad.data.dokumentasjon).toEqual([expect.objectContaining({ vedlegg_id: PLAN })]);
  });

  it('samme vedlegg to ganger ved påberopelsen avvises i formen', () => {
    const s = sak();
    expect(
      s.avvisning('TE', {
        ...PAABEROPELSE,
        dokumentasjon: [VARSELBREVET, VARSELBREVET.toUpperCase()],
      })?.melding
    ).toBe('$.dokumentasjon: samme vedlegg står to ganger');
  });
});

describe('varselet etter § 33.4 sendt fra appen (VS-U15)', () => {
  const sendVarsel = { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] };
  const medVarsel = () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const varsel = s.send('TE', sendVarsel);
    return { s, varsel, id: (varsel.data.utsagn as Data[])[0].id as string };
  };

  it('brevet er varselet, uten dager og uten en oppgitt dato (VS-U15, eksempel 8 B)', () => {
    const { varsel, id } = medVarsel();
    expect(tekst(varsel).at(-1)).toMatchObject({
      gjelder: id,
      laast:
        '2 Varsel om fristforlengelse\n\nTotalentreprenøren varsler krav om fristforlengelse etter NS 8407 punkt\u00a033.4.',
    });
    expect(laast(varsel).join(' ')).not.toMatch(/dager/);
    // VS-U8: datoen er serverens, så brevet har ingen opplysning om når det ble sendt.
    expect(varsel.data.opplysninger).toBeUndefined();
    expect(utenAvsnitt(varsel)).toEqual([]);
  });

  it('et varsel uten dato i et brev med krav er ikke brevet selv, og kan ikke uttrykkes', () => {
    const dokument: Dokument = {
      id: 'brevet',
      avsender: 'TE',
      registrert: '2026-10-05T10:00:00Z',
      dokumentasjon: [],
      krav: [
        {
          id: 'k',
          spor: 'frist',
          dokument: 'brevet',
          erstatter: null,
          innhold: {
            viser_til: [
              { id: 'k', hjemmel: '33.4', henvisning: { hendelse: 'brevet', dato: '2026-10-05' } },
            ],
            frister: [{ id: 'f1', navn: 'Sluttfristen', dager: 20 }],
          },
        },
      ],
      svar: [],
      utsagn: [{ id: 'v', art: 'varsel', hjemmel: '33.4', dokument: 'brevet' }],
      brevtekst: null,
      brevtittel: null,
      brevhode: null,
      rammetekst: null,
      brevnummer: null,
      merking: null,
      deresRef: [],
    };
    const saken = {
      sakskode: { kode: 'koe' as const, loepenummer: 17 },
      tittel: TITTEL,
      svarPaaPaaberopelsen: null,
      datoopplysninger: [],
      kunnskapsdatoer: {},
      subsidiaer: { vederlag: [], frist: [] },
      avklartVedFrafall: false,
      gjeldendeKrav: { vederlag: null, frist: null },
      harHattInnsigelse: [],
      innsigelseneFoer: { kilder: [], forhold: [], vederlag: [], frist: [], uavklart: [] },
      varselOgsaaEtter3412: undefined,
      kravpostvarsler: {},
      varseletISvaret: {},
      varsletFoer: {},
      paaberopelse: null,
    };
    expect(() => lagBrevtekst(dokument, [], saken, KJERNE.regler)).toThrow(
      'et varsel i et brev fra løsningen står alene i brevet (VS-U15)'
    );
  });

  it('serveren avviser en annen tekst enn den den lager (A1)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    expect(s.avvist('TE', { ...sendVarsel, brevtekst: ['Totalentreprenøren varsler.'] })).toBe(
      'ANNEN_BREVTEKST'
    );
  });

  it('svaret på et senere fristkrav vurderer rettidigheten av varselet (MM-U1)', () => {
    const { s, id } = medVarsel();
    const krav = s.send('TE', FRISTKRAV);
    expect(laast(krav).slice(1)).toEqual([
      varseletGitt('brev 2 av 3. oktober 2026'),
      fristforlengelse(3),
    ]);
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'frist',
          s.krav('frist'),
          { ...FRIST_FULLT[0], frist_varsel_ok: false },
          { resultat: 'avslaatt', godkjent_dager: 0 }
        ),
      ],
    });
    const standpunkt = ((rad.data.svar as Data[])[0].standpunkter as Data[]).find(
      (p) => p.art === 'rettidighet'
    );
    expect(standpunkt?.gjelder).toBe(id);
    expect(laast(rad).join('\n\n')).toContain(
      'Byggherren gjør gjeldende at varselet i brev 2 av 3. oktober 2026 kom for sent.'
    );
  });
});

describe('varselet etter § 34.1.2 (OV-U5, #1096)', () => {
  const sendVarsel = { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] };
  const vederlagskrav = {
    type: 'krav',
    spor: 'vederlag',
    innhold: tilbud(125000),
  };
  /** Forholdet i brev 2; `hovedkategori` avgjør om § 34.1.2 gjelder (§ 34.1.1, KA-46). */
  const medPaaberopelse = (hovedkategori: 'svikt' | 'endring') => {
    const s = sak();
    s.send(
      'TE',
      hovedkategori === 'svikt'
        ? {
            ...PAABEROPELSE,
            innhold: {
              hovedkategori,
              underkategori: 'medvirkning',
              ...KLAR_OVER,
            },
          }
        : PAABEROPELSE
    );
    return s;
  };
  /** Varselet fra appen i brev 3. */
  const medVarsel = (hovedkategori: 'svikt' | 'endring' = 'svikt') => {
    const s = medPaaberopelse(hovedkategori);
    const varsel = s.send('TE', sendVarsel);
    return { s, varsel, id: (varsel.data.utsagn as Data[])[0].id as string };
  };
  const svarMedPaaberopelse = (s: ReturnType<typeof sak>) =>
    s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), { resultat: 'godkjent' }),
        svar(
          'vederlag',
          s.krav('vederlag'),
          { ...VEDERLAG_DELVIS[0], hovedkrav_varslet_i_tide: false },
          { resultat: 'avslaatt', godkjent_beloep: 0 }
        ),
      ],
    });

  it('brevet er varselet, uten beløp og uten en oppgitt dato, med teksten i LV-U19', () => {
    const { varsel, id } = medVarsel();
    expect(tekst(varsel).map(({ gjelder, laast: ordene }) => ({ gjelder, ordene }))).toEqual([
      {
        gjelder: id,
        ordene:
          '1 Forholdet\n\nI brev 1 av 2. oktober 2026 påberopte totalentreprenøren manglende medvirkning eller leveranser fra byggherren.',
      },
      {
        gjelder: id,
        ordene:
          '2 Varsel om vederlagsjustering\n\nTotalentreprenøren varsler krav om justering av vederlaget etter NS 8407 punkt\u00a034.1.2.',
      },
    ]);
    // VS-U8: datoen er serverens, så brevet har ingen opplysning om når det ble sendt.
    expect(varsel.data.opplysninger).toBeUndefined();
    expect(varsel.data.utsagn).toEqual([{ id, art: 'varsel', hjemmel: '34.1.2' }]);
  });

  it('der TE krever endring, godtas varselet uten virkning (OV-U15)', () => {
    const { s } = medVarsel('endring');
    expect(s.u().spor.vederlag.varsler['34.1.2']?.hjemmel).toBe('34.1.2');
  });

  it('der TE krever endring, sier visningen at varselet ikke kreves, og ved svikt ikke (OV-U15, § 34.1.1)', () => {
    const etiketter = (kategori: 'endring' | 'svikt') =>
      visning(medPaaberopelse(kategori).u(), GJELDENDE_REGLER).spor.vederlag.etiketter;
    expect(etiketter('endring')).toContain('varsel_kreves_ikke');
    expect(etiketter('svikt')).not.toContain('varsel_kreves_ikke');
  });

  it('varselet etter § 34.1.2 står i vederlaget, og varselet etter § 33.4 i fristen (OV-U5)', () => {
    const s = medPaaberopelse('svikt');
    // Sporet følger hjemmelen, og et brev fra løsningen har varsler i ett spor (beslutningsdelen i VS-U87).
    expect(s.avvist('TE', { ...sendVarsel, spor: 'frist' })).toBe('UGYLDIG_FORM');
    expect(
      s.avvisning('TE', {
        type: 'send_varsel',
        varsler: [{ hjemmel: '34.1.2' }, { hjemmel: '33.4' }],
      })?.melding
    ).toContain('varslene i et brev fra løsningen står i ett spor');
    expect(s.avvist('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] })).toBeNull();
  });

  it('et varsel etter punkt 34.1.2 godtas før og etter vederlagskravet (VS-U164)', () => {
    const s = medPaaberopelse('svikt');
    expect(s.avvist('TE', sendVarsel)).toBeNull();
    s.send('TE', vederlagskrav);
    expect(s.avvist('TE', sendVarsel)).toBeNull();
  });

  it('svaret påberoper at varselet før svaret kom for sent, og brevet nevner brevet varselet står i (VS-U20, LV-U21)', () => {
    const { s, id } = medVarsel();
    s.send('TE', vederlagskrav);
    const rad = svarMedPaaberopelse(s);
    const standpunkt = ((rad.data.svar as Data[])[1].standpunkter as Data[]).find(
      (p) => p.art === 'rettidighet'
    );
    expect(standpunkt?.gjelder).toBe(id);
    expect(laast(rad)[2]).toContain(
      'Varselet punkt\u00a034.1.2 annet ledd Byggherren gjør gjeldende at varselet i brev 2 av 3. oktober 2026 kom for sent og at'
    );
  });

  it('uten eget varsel gjelder påberopelsen det første vederlagskravet, og brevet viser ikke til et annet brev for varselet (OV-U5, LV-U21)', () => {
    const s = medPaaberopelse('svikt');
    s.send('TE', vederlagskrav);
    const rad = svarMedPaaberopelse(s);
    const standpunkt = ((rad.data.svar as Data[])[1].standpunkter as Data[]).find(
      (p) => p.art === 'rettidighet'
    );
    expect(standpunkt?.gjelder).toBe(s.krav('vederlag'));
    expect(laast(rad)[2]).toContain(
      'Varselet punkt\u00a034.1.2 annet ledd Byggherren gjør gjeldende at varselet kom for sent og at'
    );
  });
});

describe('varselet etter § 32.2 sendt utenfor løsningen (VS-U34, VS-U38, G-2 i #807)', () => {
  // Påberopelsen er brev K201-KOE-017-01 av 2. oktober 2026, og registreringen er brev K201-KOE-017-02 av 3. oktober.
  const registrering = (sendt = '2026-09-28') => ({
    type: 'registrert_brev',
    ...SOM_BREV,
    innhold: [varselpunktet({ hjemmel: '32.2' })],
    sendt,
    dokumentasjon: [randomUUID()],
  });
  const medPaaberopelse = () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    return s;
  };

  it('står i forholdet og sendes ikke fra løsningen, der påberopelsen er varselet (VS-U34, GR-U31)', () => {
    const s = medPaaberopelse();
    const iSporet = (spor: string) => ({
      ...registrering(),
      innhold: [{ ...varselpunktet({ hjemmel: '32.2' }), spor }],
    });
    expect(s.avvisning('TE', iSporet('frist'))?.melding).toBe(
      '$.innhold[0].spor: varselet etter punkt 32.2 står i et annet spor'
    );
    expect(s.avvisning('TE', iSporet('forhold')), 'kontrollsak').toBeNull();
    expect(s.avvist('TE', { type: 'send_varsel', varsler: [{ hjemmel: '32.2' }] })).toBe(
      'UGYLDIG_FORM'
    );
  });
});

/**
 * VS-U146 punkt 17: en korrigering av datoen avvises ikke fordi den kommer etter et varsel.
 * Påberopelsen er brev K201-KOE-017-01 av 2. oktober 2026, med datoen 25. september.
 */
describe('varselet om forholdet og datoen i grunnlagskravet (VS-U146 punkt 17)', () => {
  const svikt = {
    ...PAABEROPELSE,
    innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
  };
  const korrigering = (s: ReturnType<typeof sak>, felt: string, dato: string) => ({
    type: 'korrigering',
    gjelder: s.u().datoopplysninger.at(-1)!.id,
    [felt]: dato,
  });
  const medForhold = (paaberopelse: Data = PAABEROPELSE) => {
    const s = sak();
    s.send('TE', paaberopelse);
    return s;
  };

  it.each([
    ['varselet etter § 34.1.2', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] }],
    [
      'varselet etter § 34.4',
      { type: 'send_varsel', varsler: [{ hjemmel: '34.4', arbeid: ARBEIDET }] },
    ],
    [
      'den første kravversjonen i vederlaget',
      { type: 'krav', spor: 'vederlag', innhold: tilbud(125000), utdypning: BESKRIVELSE },
    ],
  ])('en korrigering til en dato etter %s godtas (VS-U146 punkt 17)', (_, brevet) => {
    // Påberopelsen er sendt 2. oktober og brevet 3. oktober; korrigeringen sendes 4. oktober.
    const s = medForhold(svikt);
    s.send('TE', brevet);
    expect(s.avvist('TE', korrigering(s, 'klar_over_forholdet', '2026-10-04'))).toBeNull();
  });

  it('i svikt er påberopelsen ikke et varsel etter § 32.2, og en korrigering til en dato etter den godtas (VS-U60, VS-U86 punkt 6)', () => {
    const s = medForhold(svikt);
    expect(s.avvist('TE', korrigering(s, 'klar_over_forholdet', '2026-10-03'))).toBeNull();
  });

  it.each([
    ['varselet, når det er sendt før kravet', true],
    ['det første kravet, når varselet mangler', false],
  ])(
    'innsigelsen etter § 34.1.2 og punktet om varselet i en ny kravversjon gjelder %s',
    (_, varslet) => {
      const s = medForhold(svikt);
      if (varslet) s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
      s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(125000) });
      const forventet = varslet ? s.u().spor.vederlag.varsler['34.1.2']!.id : s.krav('vederlag');
      expect(varseletForNyttSvar(s.u(), '34.1.2')).toBe(forventet);
      const punktene = tekst(
        s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(130000) })
      ).filter((a) => a.punkt === '34.1.2');
      expect(punktene.map((a) => a.laast)).toEqual([
        '2 Vederlagsjustering\n\nTotalentreprenøren varslet i brev 2 av 3. oktober 2026 krav om justering av vederlaget (punkt\u00a034.1.2 annet ledd).',
      ]);
    }
  );

  it('et lagret svar der innsigelsen etter § 34.1.2 viser til påberopelsen i stedet for varselet, gjør saken ikke forstått (MM-U2)', () => {
    const s = medForhold(svikt);
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(125000) });
    const kravet = s.krav('vederlag');
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), { resultat: 'godkjent' }),
        svar(
          'vederlag',
          kravet,
          { ...VEDERLAG_DELVIS[0], hovedkrav_varslet_i_tide: false },
          { resultat: 'avslaatt', godkjent_beloep: 0 }
        ),
      ],
    });
    const rettidighet = (rad.data.svar as Data[])
      .filter((x) => x.spor === 'vederlag')
      .flatMap((x) => x.standpunkter as Data[])
      .find((p) => p.art === 'rettidighet' && p.hjemmel === '34.1.2')!;
    expect(rettidighet.gjelder).toBe(kravet);
    expect(s.u().forstaatt, 'kontrollsak').toBe(true);
    rettidighet.gjelder = s.krav('forhold');
    expect(s.u().forstaatt).toBe(false);
  });
});

describe('varselet etter § 32.2 er det første grunnlagskravet (VS-U86 punkt 6 og 10, #1489)', () => {
  // Versjon 1 er brev K201-KOE-017-01 av 2. oktober 2026, og versjon 2 er brev K201-KOE-017-02.
  const medToVersjoner = () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', PAABEROPELSE);
    expect(s.u().spor.forhold.krav.length, 'forutsetning: to versjoner').toBe(2);
    return s;
  };
  const svarPaaGjeldende = (s: ReturnType<typeof sak>, iTide: boolean) =>
    s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), {
          resultat: 'avslaatt',
          grunnlag_varslet_i_tide: iTide,
        }),
      ],
    });
  const rettidigheten = (s: ReturnType<typeof sak>, rad: Journalrad) => {
    const { gjeldendeSvar } = s.u().spor.forhold;
    expect(gjeldendeSvar?.id, 'forutsetning').toBe((rad.data.svar as Data[])[0].id);
    const p = gjeldendeSvar!.standpunkter.find((x) => x.art === 'rettidighet');
    expect(p, 'forutsetning: svaret har et standpunkt om rettidigheten').toBeDefined();
    return p!;
  };

  it('svaret på versjon 2 påberoper varselet i den første versjonen, og brevet nevner det brevet (VS-U86 punkt 6 og 10 med designdelen)', () => {
    const s = medToVersjoner();
    const [v1, v2] = s.u().spor.forhold.krav;
    const rad = svarPaaGjeldende(s, false);
    expect((rad.data.svar as Data[])[0].gjelder, 'forutsetning: svaret gjelder versjon 2').toBe(
      v2!.id
    );
    expect(rettidigheten(s, rad).gjelder).toBe(v1!.id);
    expect(laast(rad)[0]).toBe(
      '1 Forholdet\n\nVarselet punkt\u00a032.2 Byggherren gjør gjeldende at varselet i brev 1 av 2. oktober 2026 kom for sent.'
    );
    // LV-U49: brevet rettidigheten gjelder, står under Deres ref.
    expect(rad.data.deres_ref).toContain('K201-KOE-017-01');
    expect(s.u().forstaatt).toBe(true);
  });
});

/**
 * #698 punkt 1: formatet krever datoen pålegget ble mottatt der regelsettet sier at punkt 32.2
 * gjelder, og brevet skriver datosetningen etter setningen om punkt 32.2 (VS-U26). Snevrer et
 * regelsett inn punkt 32.2, må formatet følge med, ellers står datoen uten setningen.
 */
it('datoen pålegget ble mottatt følger varslingsplikten etter punkt 32.2 for hvert par i KATEGORIER (VS-U26, #698)', () => {
  const avvik = HOVEDKATEGORIER.flatMap((h) =>
    (KATEGORIER[h] as readonly string[])
      .filter(
        (u) =>
          (oppgittDato(h, u) === 'paalegg_mottatt') !==
          GJELDENDE_REGLER.gjelderVarslingsplikten(h, u)
      )
      .map((u) => `${h}/${u}`)
  );
  expect(avvik).toEqual([]);
});

describe('varselet etter punkt 34.3.3 og 34.4 som står alene (VS-U48, VS-U52, VS-U55, VS-U87 punkt 23, #1663)', () => {
  const vederlagskrav = (kravposter: Data[]) => ({
    type: 'krav',
    spor: 'vederlag',
    innhold: { kravposter },
  });
  const tilbudspost = { betegnelse: 'P1', beskrivelse: 'Graving', oppgjoersform: 'tilbud' };
  const regning = { beskrivelse: 'Pumping', oppgjoersform: 'regningsarbeid' };
  const justert = {
    beskrivelse: 'Spunt',
    oppgjoersform: 'enhetspriser',
    justert: true,
    enhetspris: '100 kr per enhet',
  };
  const sendVarsel = (hjemmel: '34.1.3' | '34.3.3' | '34.4') => ({
    type: 'send_varsel',
    varsler: [
      hjemmel === '34.1.3'
        ? { hjemmel, gjelder: ARBEIDET, utgifter: 'produktivitet' }
        : { hjemmel, arbeid: ARBEIDET },
    ],
  });
  const varselRegning = 'Totalentreprenøren varsler at arbeidet i P';
  const varselEnhetspriser = 'Totalentreprenøren varsler krav om justering av enhetsprisene for P';
  const paaberopt = () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    return s;
  };

  // Ordlyden er design etter VS-U48 (#1663); at varselet kan sendes alene, er VS-U48.
  it('TE sender varselet etter punkt 34.4 og etter punkt 34.3.3 fra løsningen uten krav (VS-U48)', () => {
    const s = paaberopt();
    expect(laast(s.send('TE', sendVarsel('34.4'))).slice(1)).toEqual([
      `2 Varsel før regningsarbeidet settes i gang\n\nTotalentreprenøren varsler at arbeidet «${ARBEIDET}» utføres som regningsarbeid etter NS 8407 punkt\u00a034.4.`,
    ]);
    expect(laast(s.send('TE', sendVarsel('34.3.3'))).slice(1)).toEqual([
      `2 Varsel om justering av enhetsprisene\n\nTotalentreprenøren varsler krav om justering av enhetsprisene («${ARBEIDET}») etter NS 8407 punkt\u00a034.3.3 første ledd.`,
    ]);
    expect(s.u().spor.vederlag.kravpostvarsler.map((v) => v.hjemmel)).toEqual(['34.4', '34.3.3']);
    expect(s.u().spor.vederlag.varsler, 'ikke et varsel etter SK-12').toEqual({});
  });

  it('saken kan ha flere varsler etter punkt 34.3.3 og 34.4, før og etter kravet, og flere etter punkt 34.1.3 (VS-U146 punkt 8 og 9)', () => {
    const s = paaberopt();
    s.send('TE', sendVarsel('34.4'));
    s.send('TE', sendVarsel('34.4'));
    s.send('TE', sendVarsel('34.1.3'));
    s.send('TE', vederlagskrav([{ ...tilbudspost, beloep: 1000 }]));
    expect(handlinger(s.u(), 'TE')).toEqual(
      expect.arrayContaining(['sende_varsel:34.3.3', 'sende_varsel:34.4'])
    );
    s.send('TE', sendVarsel('34.4'));
    s.send('TE', sendVarsel('34.3.3'));
    expect(s.u().spor.vederlag.kravpostvarsler.map((v) => v.hjemmel)).toEqual([
      '34.4',
      '34.4',
      '34.4',
      '34.3.3',
    ]);
    expect(s.avvist('TE', sendVarsel('34.1.3'))).toBeNull();
  });

  it('et varsel etter punkt 34.4 står ikke i fristen (OV-U5)', () => {
    const s = paaberopt();
    expect(s.avvist('TE', { ...sendVarsel('34.4'), spor: 'frist' })).toBe('UGYLDIG_FORM');
  });

  it('har saken et varsel etter samme bestemmelse som ingen kravpost viser til, avvises kravet der posten mangler valget, og med valget viser kravet til varselet (VS-U87 punkt 23, #2408)', () => {
    const s = paaberopt();
    s.send('TE', sendVarsel('34.4'));
    const varsel = s.u().spor.vederlag.kravpostvarsler[0]!.id;
    const poster = (p2: Data) => [{ ...tilbudspost, beloep: 1000 }, p2, justert];
    expect(s.avvisning('TE', vederlagskrav(poster(regning)))).toEqual({
      regel: 'VARSELVALGET_MANGLER',
      melding:
        'Kravpost nr. 2 sier ikke hvilket varsel etter punkt 34.4 den bygger på. Saken har et slikt varsel. Velg varselet, eller at kravet selv er varselet.',
    });
    const krav = vederlagskrav(poster({ ...regning, varsler: [{ hjemmel: '34.4', varsel }] }));
    expect(s.avvisning('TE', krav), 'valget etter punkt 34.4 gjelder bare P2').toBeNull();
    const tekst = laast(s.send('TE', krav)).join(' ');
    expect(tekst).not.toContain(varselRegning);
    expect(tekst).toContain(
      `Totalentreprenøren varslet i brev 2 av 3. oktober 2026 at arbeidet i P2 utføres som regningsarbeid (punkt\u00a034.4). Varselet gjelder «${ARBEIDET}».`
    );
    // Kontrollsak: varselet etter punkt 34.4 krever ikke valget for justeringen av enhetsprisene.
    expect(tekst).toContain(varselEnhetspriser);
  });

  it('valget «kravet er varselet» gir brevet som sier det, også når saken har et varsel etter samme bestemmelse (VS-U87 punkt 22 og 23, #2408)', () => {
    const s = paaberopt();
    s.send('TE', sendVarsel('34.3.3'));
    expect(s.avvist('TE', vederlagskrav([regning, justert]))).toBe('VARSELVALGET_MANGLER');
    const tekst = laast(
      s.send(
        'TE',
        vederlagskrav([regning, { ...justert, varsler: [{ hjemmel: '34.3.3', kravet: true }] }])
      )
    ).join(' ');
    expect(tekst).toContain(varselEnhetspriser);
    expect(tekst).not.toContain('Totalentreprenøren varslet i ');
    expect(tekst).toContain(varselRegning);
  });

  it('et varsel etter det første kravet som ingen kravpost viser til, krever valget for en ny kravpost i en senere versjon (VS-U87 punkt 23, #2408)', () => {
    const s = paaberopt();
    s.send('TE', vederlagskrav([{ ...tilbudspost, beloep: 1000 }]));
    s.send('TE', sendVarsel('34.4'));
    const krav = (p2: Data) => vederlagskrav([{ ...tilbudspost, beloep: 1000 }, p2]);
    expect(s.avvist('TE', krav(regning))).toBe('VARSELVALGET_MANGLER');
    const tekst = laast(
      s.send('TE', krav({ ...regning, varsler: [{ hjemmel: '34.4', kravet: true }] }))
    ).join(' ');
    expect(tekst).toContain(varselRegning);
  });
});

describe('kravposten viser til varselet for posten (VS-U50, VS-U54, VS-U55, #1663 del 2)', () => {
  const vederlagskrav = (kravposter: Data[]) => ({
    type: 'krav',
    spor: 'vederlag',
    innhold: { kravposter },
  });
  const tilbudspost = { betegnelse: 'P1', beskrivelse: 'Graving', oppgjoersform: 'tilbud' };
  const regning = { beskrivelse: 'Pumping', oppgjoersform: 'regningsarbeid' };
  const justert = {
    beskrivelse: 'Spunt',
    oppgjoersform: 'enhetspriser',
    justert: true,
    enhetspris: '100 kr per enhet',
  };
  const sendVarsel = (hjemmel: '34.3.3' | '34.4') => ({
    type: 'send_varsel',
    varsler: [{ hjemmel, arbeid: ARBEIDET }],
  });
  const varselRegning = 'Totalentreprenøren varsler at arbeidet i P';
  const paaberopt = () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    return s;
  };
  const varslene = (s: ReturnType<typeof sak>) => s.u().spor.vederlag.kravpostvarsler;

  // #1700 punkt 1: varselet er gitt etter det første kravet, før kravposten kommer.
  it('en ny kravpost i en senere kravversjon viser til et varsel sendt etter det første kravet, og kravet sier hvor varselet ble gitt (VS-U50, VS-U55)', () => {
    const s = paaberopt();
    s.send('TE', vederlagskrav([{ ...tilbudspost, beloep: 1000 }]));
    s.send('TE', sendVarsel('34.4'));
    const varsel = varslene(s)[0]!.id;
    const tekst = laast(
      s.send(
        'TE',
        vederlagskrav([
          { ...tilbudspost, beloep: 1000 },
          { ...regning, varsler: [{ hjemmel: '34.4', varsel }] },
        ])
      )
    ).join(' ');
    expect(tekst).not.toContain(varselRegning);
    expect(tekst).toContain(
      `Totalentreprenøren varslet i brev 3 av 4. oktober 2026 at arbeidet i P2 utføres som regningsarbeid (punkt\u00a034.4). Varselet gjelder «${ARBEIDET}».`
    );
    const post = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[1]!;
    expect(post.varsler, 'kravposten viser til varselet (VS-U146 punkt 9)').toEqual([
      expect.objectContaining({ hjemmel: '34.4', id: varsel }),
    ]);
    expect(s.u().forstaatt, JSON.stringify(s.u().begrensninger)).toBe(true);
  });

  it('en kravpost som trekkes og tas med igjen, kan vise til varselet den viste til før trekket (VS-U50, KA-U75)', () => {
    const s = paaberopt();
    s.send('TE', vederlagskrav([{ ...tilbudspost, beloep: 1000 }]));
    s.send('TE', sendVarsel('34.4'));
    const varsel = varslene(s)[0]!.id;
    const p1 = { ...tilbudspost, beloep: 1000 };
    s.send('TE', vederlagskrav([p1, { ...regning, varsler: [{ hjemmel: '34.4', varsel }] }]));
    const p2 = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[1]!.id;
    s.send('TE', { ...vederlagskrav([p1]), innhold: { kravposter: [p1], trekker: [p2] } });
    expect(
      s.avvist(
        'TE',
        vederlagskrav([p1, { ...regning, id: p2, varsler: [{ hjemmel: '34.4', varsel }] }])
      ),
      'samme varsel som før trekket'
    ).toBeNull();
    expect(
      s.avvist(
        'TE',
        vederlagskrav([
          p1,
          { ...regning, id: p2, varsler: [{ hjemmel: '34.4', varsel: randomUUID() }] },
        ])
      ),
      'kontrollsak: ukjent varsel'
    ).toBe('UKJENT_VARSEL');
  });

  it('en kravpost som trekkes og tas med igjen, kan velge et nytt varsel (VS-U146 punkt 9)', () => {
    const s = paaberopt();
    const p1 = { ...tilbudspost, beloep: 1000 };
    s.send('TE', vederlagskrav([p1, regning]));
    const p2 = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[1]!.id;
    s.send('TE', sendVarsel('34.4'));
    const varsel = varslene(s)[0]!.id;
    s.send('TE', { ...vederlagskrav([p1]), innhold: { kravposter: [p1], trekker: [p2] } });
    expect(s.avvist('TE', vederlagskrav([p1, { ...regning, id: p2 }]))).toBe(
      'VARSELVALGET_MANGLER'
    );
    expect(
      s.avvist(
        'TE',
        vederlagskrav([p1, { ...regning, id: p2, varsler: [{ hjemmel: '34.4', varsel }] }])
      )
    ).toBeNull();
  });

  // #1700 punkt 2: TE velger varselet når saken har flere.
  it('har saken flere varsler før det første kravet, viser kravet til det TE velger, ikke det første (VS-U50)', () => {
    const s = paaberopt();
    s.send('TE', sendVarsel('34.3.3'));
    s.send('TE', sendVarsel('34.3.3'));
    const valgt = varslene(s)[1]!.id;
    const gittI = (t: string[] | null) => {
      expect(t, 'forutsetning: kravet godtas').not.toBeNull();
      return t!.join(' ').match(/Totalentreprenøren varslet i (.*?\d{4}) /)?.[1];
    };
    // Kontrollsak: uten valget tas kravet ikke imot (VS-U87 punkt 23).
    expect(s.avvist('TE', vederlagskrav([justert]))).toBe('VARSELVALGET_MANGLER');
    expect(
      gittI(
        laast(
          s.send(
            'TE',
            vederlagskrav([{ ...justert, varsler: [{ hjemmel: '34.3.3', varsel: valgt }] }])
          )
        )
      )
    ).toBe('brev 3 av 4. oktober 2026');
  });

  it('kravposten kan vise til et varsel etter en annen bestemmelse, men ikke et ukjent varsel (VS-U146 punkt 9 og 10)', () => {
    const s = paaberopt();
    s.send('TE', sendVarsel('34.4'));
    const varsel = varslene(s)[0]!.id;
    expect(
      s.avvist(
        'TE',
        vederlagskrav([{ ...tilbudspost, beloep: 1000, varsler: [{ hjemmel: '34.4', varsel }] }])
      )
    ).toBeNull();
    expect(
      s.avvist('TE', vederlagskrav([{ ...justert, varsler: [{ hjemmel: '34.3.3', varsel }] }])),
      'annen bestemmelse'
    ).toBeNull();
    expect(
      s.avvist(
        'TE',
        vederlagskrav([{ ...regning, varsler: [{ hjemmel: '34.4', varsel: randomUUID() }] }])
      )
    ).toBe('UKJENT_VARSEL');
    expect(
      s.avvist('TE', vederlagskrav([{ ...regning, varsler: [{ hjemmel: '34.4', varsel }] }])),
      'kontrollsak'
    ).toBeNull();
    s.send('TE', vederlagskrav([{ ...regning, varsler: [{ hjemmel: '34.4', varsel }] }]));
    // P1 hadde regningsarbeid i forrige versjon og viste til et varsel, så et feil valg rettes
    // (VS-U87 punkt 23).
    s.send('TE', sendVarsel('34.4'));
    const annet = varslene(s).at(-1)!.id;
    expect(
      s.avvist(
        'TE',
        vederlagskrav([
          { ...regning, betegnelse: 'P1', varsler: [{ hjemmel: '34.4', varsel: annet }] },
        ])
      )
    ).toBeNull();
    expect(
      s.avvist('TE', vederlagskrav([{ ...regning, betegnelse: 'P1' }])),
      'kontrollsak: varselvalget må gjentas'
    ).toBe('VARSELVALGET_MANGLER');
  });

  it('en lagret kravpost som viser til noe annet enn et varsel for posten før kravet, gjør saken ikke forstått (VS-U50, MM-U2)', () => {
    const s = paaberopt();
    s.send('TE', sendVarsel('34.4'));
    const varsel = varslene(s)[0]!.id;
    s.send('TE', vederlagskrav([{ ...regning, varsler: [{ hjemmel: '34.4', varsel }] }]));
    expect(s.u().forstaatt, 'kontrollsak').toBe(true);
    const krav = (s.journal.at(-1)!.data.krav as Data[])[0]!;
    const post = (krav.innhold ?? krav) as Data;
    const kravposter = post.kravposter as Data[];
    const varselet = (kravposter[0].varsler as Data[])[0];
    varselet.henvisning = { hendelse: randomUUID(), dato: '2026-10-03' };
    const u = s.u();
    expect(u.forstaatt).toBe(false);
    expect(u.begrensninger.map((b) => b.grunn)).toEqual([
      `vederlagskravet viser til varselet ${varsel}, som ikke står i et brev fra totalentreprenøren 2026-10-03`,
    ]);
    // Også et brev i saken som ikke har varselet.
    const [paaberopelsen] = s.journal;
    varselet.henvisning = { hendelse: paaberopelsen.event_id, dato: '2026-10-02' };
    expect(s.u().begrensninger.map((b) => b.grunn)).toEqual([
      `vederlagskravet viser til varselet ${varsel}, som ikke står i et brev fra totalentreprenøren 2026-10-02`,
    ]);
  });

  it('et varsel i saken som én kravpost viser til, gjelder ikke en annen post i samme krav uten valget, og hver post velger (VS-U87 punkt 23, F-7 i BF-37, #2408)', () => {
    const s = paaberopt();
    s.send('TE', sendVarsel('34.4'));
    const varsel = varslene(s)[0]!.id;
    const gitt = { ...regning, varsler: [{ hjemmel: '34.4', varsel }] };
    expect(s.avvist('TE', vederlagskrav([gitt, regning]))).toBe('VARSELVALGET_MANGLER');
    const tekst = laast(
      s.send(
        'TE',
        vederlagskrav([gitt, { ...regning, varsler: [{ hjemmel: '34.4', kravet: true }] }])
      )
    ).join(' ');
    expect(tekst.match(/Totalentreprenøren varslet i brev 2 av/g)).toHaveLength(1);
    expect(tekst).toContain(varselRegning);
  });

  it('en kravpost i en ny versjon kan gjenta varselet, og et feil valg rettes til et annet varsel og svaret på varselet gis i svaret på kravet som bygger på det (VS-U146 punkt 9 og 16)', () => {
    const s = paaberopt();
    s.send('TE', sendVarsel('34.4'));
    s.send('TE', sendVarsel('34.4'));
    const [foerste, andre] = varslene(s).map((v) => v.id);
    s.send('TE', vederlagskrav([{ ...regning, varsler: [{ hjemmel: '34.4', varsel: foerste }] }]));
    expect(handlinger(s.u(), 'BH'), 'kravet bygger på varselet').not.toContain(`svare:${foerste}`);
    expect(handlinger(s.u(), 'BH')).toContain(`svare:${andre}`);
    // Byggherren svarer på kravversjonen med kravposten, så tidsrommet er over (punkt 33).
    const krav = s.u().spor.vederlag.gjeldendeKrav!;
    const vurderinger = {
      kravposter: kravposterI(krav).map((p) => ({
        gjelder: p.id,
        aksepterer: true,
        varslet_i_tide: true,
      })),
    };
    s.send('BH', {
      type: 'brev',
      svar: [
        svar('vederlag', krav.id, vurderinger, { resultat: 'godkjent', godkjent_beloep: 0 }, null),
      ],
    });
    expect(
      s.avvist(
        'TE',
        vederlagskrav([
          { ...regning, betegnelse: 'P1', varsler: [{ hjemmel: '34.4', varsel: foerste }] },
        ])
      )
    ).toBeNull();
    expect(
      s.avvist(
        'TE',
        vederlagskrav([
          { ...regning, betegnelse: 'P1', varsler: [{ hjemmel: '34.4', varsel: andre }] },
        ])
      )
    ).toBeNull();
    const tekst = laast(
      s.send(
        'TE',
        vederlagskrav([
          { ...regning, betegnelse: 'P1', varsler: [{ hjemmel: '34.4', varsel: andre }] },
        ])
      )
    ).join(' ');
    expect(tekst).toContain('varslet i brev 3 av 4. oktober 2026');
    expect(handlinger(s.u(), 'BH')).not.toContain(`svare:${andre}`);
    expect(handlinger(s.u(), 'BH')).toContain(`svare:${foerste}`);
  });

  it.each([
    ['et annet varsel', true],
    ['det samme varselet', false],
  ])(
    'viser kravposten i en ny versjon til %s, må byggherren ta stilling bare når varselet er et annet, og brevet med ja viser til innsigelsen (VS-U137 punkt 5 og 11)',
    (_, annet) => {
      const s = paaberopt();
      s.send('TE', sendVarsel('34.4'));
      const nyttVarsel = s.send('TE', sendVarsel('34.4'));
      const [foerste, andre] = varslene(s).map((v) => v.id);
      const kravet = (varsel: string, betegnelse?: string) =>
        vederlagskrav([{ ...regning, betegnelse, varsler: [{ hjemmel: '34.4', varsel }] }]);
      const forSent = () => {
        const krav = s.u().spor.vederlag.gjeldendeKrav!;
        const kravposter = kravposterI(krav).map((p) => ({
          gjelder: p.id,
          aksepterer: true,
          varslet_i_tide: false,
        }));
        const resultat = { resultat: 'godkjent', godkjent_beloep: 0 };
        return {
          type: 'brev',
          svar: [svar('vederlag', krav.id, { kravposter }, resultat, null)],
        };
      };
      s.send('TE', kravet(foerste!));
      const innsigelsen = s.send('BH', forSent());
      s.send('TE', kravet(annet ? andre! : foerste!, 'P1'));
      const foer = s.u();
      expect(uavklarteInnsigelser(foer, 'vederlag')).toHaveLength(annet ? 1 : 0);
      const tekst = laast(s.send('BH', forSent())).join(' ');
      const svaret = s.u().spor.vederlag.gjeldendeSvar!;
      expect(innsigelseneISporene(foer, [svaret]).uavklart).toMatchObject(
        annet
          ? [{ hjemmel: '34.4', dokument: innsigelsen.event_id, annetVarsel: nyttVarsel.event_id }]
          : []
      );
      expect(tekst).toContain('ikke varslet før arbeidet ble igangsatt');
      // VS-U146 punkt 13 og #3631 (8149785859). Første svar på B omtaler A separat.
      if (annet) {
        expect(tekst).toContain(
          'Innsigelsen gjelder varselet om «Graving ved kum 4» i brev 3 av 4. oktober 2026.'
        );
        expect(tekst).toMatch(
          /Innsigelsen i brev 5 [^\n]*gjaldt varselet om «Graving ved kum 4» i brev 2 /
        );
        expect(tekst).not.toContain('jf. innsigelsen i brev 5 ');
        const igjen = laast(
          s.send('BH', {
            type: 'revisjon',
            erstatter: s.u().spor.vederlag.gjeldendeSvar!.id,
            svar: forSent().svar[0]!,
          })
        ).join(' ');
        expect(igjen).toContain('jf. innsigelsen i brev 7 ');
        expect(igjen).toMatch(
          /Innsigelsen i brev 5 [^\n]*gjaldt varselet om «Graving ved kum 4» i brev 2 /
        );
      } else expect(tekst).toContain('jf. innsigelsen i brev 5 ');
    }
  );

  it('et innhold med feil form gir feil i formen, også med vedlegg ved kravet, og kaster ikke', () => {
    for (const innhold of [{ kravposter: 5 }, { kravposter: [null] }])
      for (const ved of [{}, { dokumentasjon: [PLAN] }])
        expect(formfeil({ type: 'krav', spor: 'vederlag', innhold, ...ved })).not.toEqual([]);
  });
});
