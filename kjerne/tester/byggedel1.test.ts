/**
 * Formen og lesereglene byggedel 1 av #309 la til: tekst basen ikke kan lagre
 * (#373), påberopelsesversjonen i svaret (#342, HF-U1), sammenfallet (MM-U43 punkt 8, #326),
 * merkingen (KA-U16, KA-U20), og virkningene i et registrert svar
 * (OV-U4). Forløpene gjennom kommandoene står som bevis-saker i domenetabellen.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { KRAVINNHOLD, SVAR } from '../format/format.ts';
import { lesJournal } from '../format/leser.ts';
import { feilI, objekt } from '../format/skjema.ts';
import { forhaandsvis, forhaandsvistBrev, vurder } from '../kommandoer/skriving.ts';
import { mellomlager } from './klient.ts';
import { GJELDENDE_REGLER } from '../regler/regelsett.ts';
import type { Journalrad } from '../typer.ts';
import { utled } from '../sakstyper/register.ts';
import { KJERNE } from '../versjon.ts';
import { minnebane } from './bane.ts';
import { bygg } from './baner.ts';
import type { Kjoering } from './kjoerer.ts';

type Data = Record<string, unknown>;

const forstaatt = (rader: Journalrad[]) =>
  utled(lesJournal(rader, KJERNE.leserformat), GJELDENDE_REGLER).forstaatt;
const grunner = (rader: Journalrad[]) =>
  utled(lesJournal(rader, KJERNE.leserformat), GJELDENDE_REGLER).begrensninger.map((b) => b.grunn);

/** En ny rad etter journalen, fra parten, med `data`. */
const rad = (journal: Journalrad[], part: 'TE' | 'BH', data: Data): Journalrad => {
  const siste = journal.at(-1)!;
  return {
    ...siste,
    event_id: randomUUID(),
    event_type: 'dokument_registrert',
    versjon: siste.versjon + 1,
    aktor_rolle: part,
    data,
  };
};

/** Raden med elementet etiketten viser til, endret i en kopi. */
function endre(rader: Journalrad[], k: Kjoering, navn: string, endring: (e: Data) => void) {
  const id = k.navn.id(navn);
  return structuredClone(rader).map((r) => {
    for (const e of [
      ...((r.data.svar ?? []) as Data[]),
      ...((r.data.krav ?? []) as Data[]),
      ...((r.data.utsagn ?? []) as Data[]),
    ])
      if (e.id === id) {
        endring(e);
        // Tittelen ble frosset av det opprinnelige innholdet, og leseren avviser den (#1533).
        delete r.data.brevtittel;
        delete r.data.tittelopplysninger;
        delete r.data.traadtittel;
      }
    return r;
  });
}

const avslag = [
  'krav_irreg',
  {
    handling: 'brev',
    navn: 'D4',
    svar: [
      { spor: 'forhold', navn: 'S-g1', resultat: 'avslaatt', varslet_i_tide: true },
      { spor: 'vederlag', navn: 'S-v1', vurdering: 'delvis', godkjent_belop: 60000 },
    ],
  },
];

describe('tekst basen ikke kan lagre, avvises av kjernen (#373)', () => {
  const kontekst = {
    sakId: 'sak',
    aktoerId: 'te',
    part: 'TE' as const,
    teamId: null,
    sakskode: { kode: 'koe' as const, loepenummer: 17 },
    kontraktsforkortelse: 'K201',
    kontraktsfrister: [],
    tidspunkt: () => new Date('2026-10-11T08:00:00Z'),
    nyId: () => randomUUID(),
  };
  const krav = (innhold: Data) => ({
    type: 'krav',
    spor: 'forhold',
    innhold: {
      hovedkategori: 'endring',
      ...(innhold.underkategori === 'endringsordre'
        ? {}
        : { underkategori: 'irregulaer_endring', paalegg_mottatt: '2026-10-01' }),
      ...innhold,
    },
    utdypning: 'Pålegget.',
  });
  /** Kommandoen med den låste teksten fra forhåndsvisningen, slik klienten sender den (A1). */
  const utfall = async (k: Data) => {
    const journal = await minnebane().journal();
    const vist = forhaandsvis(structuredClone(k), kontekst, journal, KJERNE);
    const brev = vist.godtatt ? forhaandsvistBrev(vist.hendelser[0]) : null;
    return vurder({ ...k, ...brev }, kontekst, journal, KJERNE, mellomlager(k));
  };

  it.each([
    ['NUL i en tekst', { underkategori: 'endringsordre', endringsordre: 'a\u0000b' }],
    ['en enslig høy surrogat', { underkategori: 'endringsordre', endringsordre: 'a\ud800' }],
    ['en enslig lav surrogat', { underkategori: 'endringsordre', endringsordre: '\udc00b' }],
    ['NUL i et feltnavn', { 'tit\u0000tel': 'x' }],
  ])('%s gir TEKST_KAN_IKKE_LAGRES', async (_navn, innhold) => {
    const u = await utfall(krav(innhold));
    expect(u.godtatt ? null : u.avvisning.regel).toBe('TEKST_KAN_IKKE_LAGRES');
  });

  it('kontrollsak: et gyldig surrogatpar godtas', async () => {
    // U+1D400, som PDF-en kan sette med reserveskriften (#801).
    expect(
      (await utfall(krav({ underkategori: 'endringsordre', endringsordre: 'Riving \u{1D400}' })))
        .godtatt
    ).toBe(true);
  });

  it('en lagret rad med NUL i teksten er ikke forstått', async () => {
    const bane = minnebane();
    const k = await bygg(bane, ['krav_irreg']);
    const journal = await bane.journal();
    // Kontrollsaken skiller seg bare i NUL i teksten om endringsordren.
    const med = (endringsordre: string) =>
      endre(journal, k, 'K-g1', (e) => {
        e.underkategori = 'endringsordre';
        delete e.paalegg_mottatt;
        e.endringsordre = endringsordre;
      });
    expect(forstaatt(med('x')), 'kontrollsak').toBe(true);
    expect(forstaatt(med('x\u0000'))).toBe(false);
  });
});

describe('svaret på vederlag og frist viser til påberopelsesversjonen (#342, HF-U1)', () => {
  it('kommandoen lagrer påberopelsesversjonen svaret ble regnet mot', async () => {
    const bane = minnebane();
    const k = await bygg(bane, avslag);
    const svar = (await bane.journal())
      .flatMap((r) => (r.data.svar ?? []) as Data[])
      .find((s) => s.id === k.navn.id('S-v1'))!;
    expect(svar.paaberopelse).toBe(k.navn.id('K-g1'));
  });

  it.each<[string, (e: Data, k: Kjoering) => void]>([
    ['uten påberopelsesversjon', (e) => void delete e.paaberopelse],
    [
      'med et vederlagskrav som påberopelsesversjon',
      (e, k) => void (e.paaberopelse = k.navn.id('K-v1')),
    ],
    ['med en påberopelsesversjon som ikke finnes', (e) => void (e.paaberopelse = randomUUID())],
  ])('et lagret svar %s er ikke forstått', async (_navn, endring) => {
    const bane = minnebane();
    const k = await bygg(bane, avslag);
    const journal = await bane.journal();
    expect(forstaatt(journal)).toBe(true);
    expect(forstaatt(endre(journal, k, 'S-v1', (e) => endring(e, k)))).toBe(false);
  });

  it.each([
    ['et vederlagskrav', (k: Kjoering) => k.navn.id('K-v1')],
    ['en ukjent ID', () => randomUUID()],
  ] as const)(
    'et lagret fristsvar med %s som påberopelsesversjon er ikke forstått',
    async (_, id) => {
      const bane = minnebane();
      const k = await bygg(bane, ['forlop_a']);
      const journal = await bane.journal();
      const med = (versjon: string) =>
        endre(journal, k, 'S-f1', (e) => void (e.paaberopelse = versjon));
      expect(forstaatt(med(k.navn.id('K-g1'))), 'kontrollsak').toBe(true);
      const ugyldig = med(id(k));
      expect(forstaatt(ugyldig)).toBe(false);
      expect(grunner(ugyldig)).toContain('svaret viser ikke til en grunnlagsversjon før det');
    }
  );

  it('et svar på forholdet med påberopelsesversjon er ikke forstått', async () => {
    const bane = minnebane();
    const k = await bygg(bane, avslag);
    const journal = await bane.journal();
    const med = endre(journal, k, 'S-g1', (e) => void (e.paaberopelse = k.navn.id('K-g1')));
    expect(forstaatt(med)).toBe(false);
  });
});

/** Avslaget på vederlagskravet, i et brev med svaret på forholdet. */
async function medAvslaget() {
  const bane = minnebane();
  const k = await bygg(bane, avslag);
  return { k, journal: await bane.journal() };
}

describe('sammenfallet må stemme med standpunktene i brevet (MM-U43 punkt 8, #326)', () => {
  it('et avslag lagret med sammenfall er ikke forstått; kontrollsak: slik kjernen skrev det', async () => {
    const { k, journal } = await medAvslaget();
    const med = endre(journal, k, 'S-v1', (e) => {
      e.godkjenner_hele_kravet = true;
    });
    expect(forstaatt(journal)).toBe(true);
    expect(forstaatt(med)).toBe(false);
    expect(grunner(med)).toEqual([
      'sammenfallet stemmer ikke med standpunktene i brevet (GR-U10, MM-U18 (opphevet av MM-U43))',
    ]);
  });
});

describe('formen på merkingen og utsagnene som viser til et annet element', () => {
  async function forhold() {
    const bane = minnebane();
    const k = await bygg(bane, avslag);
    return { k, journal: await bane.journal() };
  }

  it.each<[string, 'TE' | 'BH', string, string, boolean]>([
    // VS-U89, VS-U94, MM-U48: ikke hendelsestyper.
    ['en egen innsigelse fra BH mot TEs krav', 'BH', 'innsigelse', 'K-v1', false],
    ['en egen innsigelse fra TE mot BHs svar', 'TE', 'innsigelse', 'S-g1', false],
    ['en påberopt passivitet mot påberopelsen', 'TE', 'passivitet', 'K-g1', false],
    ['en protest fra TE mot BHs dokument med en påberopelse', 'TE', 'protest', 'D4', false],
    ['en avklaring, som ikke er et utsagn (KA-U45)', 'BH', 'avklaring', 'K-g1', false],
  ])('%s', async (_navn, part, art, gjelder, ventet) => {
    const { k, journal } = await forhold();
    const r = rad(journal, part, {
      utsagn: [{ id: randomUUID(), art, gjelder: k.navn.id(gjelder) }],
    });
    expect(forstaatt([...journal, r])).toBe(ventet);
  });
});

describe('uten_virkning i et registrert svar gjelder en innsigelse i svaret (OV-U4)', () => {
  async function medFristsvaret() {
    const bane = minnebane();
    const k = await bygg(bane, ['forlop_a']);
    return { k, journal: await bane.journal() };
  }
  it.each<[string, (k: Kjoering) => string]>([
    ['et krav', (k) => k.navn.id('K-f1')],
    ['en ID som ikke finnes', () => randomUUID()],
  ])('uten_virkning for %s er ikke forstått', async (_navn, id) => {
    const { k, journal } = await medFristsvaret();
    const med = endre(journal, k, 'S-f1', (e) => {
      e.uten_virkning = [id(k)];
    });
    expect(forstaatt(journal), 'kontrollsak').toBe(true);
    expect(forstaatt(med)).toBe(false);
    expect(grunner(med)).toContainEqual(
      expect.stringContaining('uten_virkning må vise til ulike innsigelser i fristsvaret')
    );
  });
});

/**
 * KA-U22: sperren for trekk dekker en enighet som bygger på et merket brev. Et
 * avtalt fradrag (KA-U9) avvises av formatet fordi KA-U9 ikke er bygget. Bygges
 * fradraget, blir denne testen rød, og sperren må dekke det i samme endring.
 */
describe('formatet har ingen negative beløp ennå (KA-U22, KA-U9)', () => {
  it('negative beløp avvises i kravet og i standpunktet i det sendte brevet', async () => {
    const { properties, required } = KRAVINNHOLD.vederlag;
    const post = { id: 'p1', betegnelse: 'P1', beskrivelse: 'P1', oppgjoersform: 'tilbud' };
    expect(
      feilI({ kravposter: [{ ...post, beloep: -100000 }] }, objekt(properties, required))
    ).not.toEqual([]);
    expect(SVAR.vederlag.properties).not.toHaveProperty('utregning');
    const bane = minnebane();
    const k = await bygg(bane, avslag);
    const journal = await bane.journal();
    expect(forstaatt(journal)).toBe(true);
    const negativt = endre(journal, k, 'S-v1', (e) => {
      const bel = (e.standpunkter as Data[]).find((x) => x.art === 'beloep')!;
      expect(bel.beloep).toBe(60000);
      bel.beloep = -100000;
    });
    expect(forstaatt(negativt)).toBe(false);
    const medUtregning = endre(journal, k, 'S-v1', (e) => {
      e.utregning = { resultat: 'godkjent', godkjent_beloep: -100000 };
    });
    expect(forstaatt(medUtregning)).toBe(false);
  });
});
