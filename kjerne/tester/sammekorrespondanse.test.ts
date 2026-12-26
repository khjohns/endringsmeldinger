/**
 * Samme korrespondanse lagt til av begge sider (#2506): henvisningen til motpartens registrering
 * (OV-U130, OV-U131), hva den virker på (OV-U132), hvordan den fjernes (OV-U133), og at den står
 * som partens opplysning (OV-U134). Navnet `samme_korrespondanse` er arbeidsvalget 6 A i #2506.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { Journalrad, Part } from '../typer.ts';
import { vurder, type Kontekst } from '../kommandoer/skriving.ts';
import { formfeil } from '../kommandoer/kommando.ts';
import { KJERNE } from '../versjon.ts';
import { lesJournal } from '../format/leser.ts';
import { utled } from '../sakstyper/register.ts';
import { GJELDENDE_REGLER } from '../regler/regelsett.ts';
import { minnebane } from './bane.ts';
import { bygg } from './baner.ts';
import { mellomlager } from './klient.ts';
import { SOM_BREV, varselpunktet } from './brevet.ts';
import { FRISTKRAV, PAABEROPELSE, sak, VARSELBREVET } from './brevsak.ts';

type Data = Record<string, unknown>;

const brevet = '00000000-0000-4000-8000-000000002506';
/** Totalentreprenørens brev, lagt til som dokumentasjon av den som har det. */
const dokumentasjon = (ekstra: Data = {}): Data => ({
  type: 'registrert_brev',
  ...SOM_BREV,
  spor: ['vederlag'],
  sendt: '2026-10-20',
  beskrivelse: 'Varsel om vederlagsjustering',
  dokumentasjon: [brevet],
  ...ekstra,
});
/** Totalentreprenøren legger brevet til som varselet etter punkt 34.4, med virkning. */
const varselet = (ekstra: Data = {}): Data => ({
  type: 'registrert_brev',
  ...SOM_BREV,
  innhold: [varselpunktet({ hjemmel: '34.4' })],
  sendt: '2026-10-19',
  dokumentasjon: [brevet],
  ...ekstra,
});
const kontekst = (part: Part): Kontekst => ({
  sakId: 'SAK-2506',
  aktoerId: part.toLowerCase(),
  part,
  teamId: null,
  sakskode: { kode: 'koe' as const, loepenummer: 17 },
  kontraktsforkortelse: 'K201',
  kontraktsfrister: [],
  tidspunkt: () => new Date('2026-10-21T10:00:00Z'),
  nyId: randomUUID,
});
const prov = (journal: Journalrad[], kommando: Data, part: Part) =>
  vurder(kommando, kontekst(part), journal, KJERNE, mellomlager(kommando));
/** Legger kommandoen til i journalen og gir raden. */
const godtatt = (journal: Journalrad[], kommando: Data, part: Part) => {
  const u = prov(journal, kommando, part);
  if (!u.godtatt)
    throw new Error(`Forutsetning: avvist: ${u.avvisning.regel}: ${u.avvisning.melding}`);
  journal.push(...u.hendelser);
  return u.hendelser[0];
};
/** Avvisningen, `null` når kommandoen godtas, eller feilen når skrivingen kaster. */
const avvisning = (journal: Journalrad[], kommando: Data, part: Part) => {
  try {
    const u = prov(journal, kommando, part);
    return u.godtatt ? null : u.avvisning;
  } catch (e) {
    return { feil: String(e) };
  }
};
const regelen = (journal: Journalrad[], kommando: Data, part: Part) => {
  const a = avvisning(journal, kommando, part);
  return a === null ? null : 'regel' in a ? a.regel : a.feil;
};
const journalen = async () => {
  const bane = minnebane();
  await bygg(bane, ['krav_irreg']);
  return bane.journal();
};
const utledet = (journal: Journalrad[]) =>
  utled(lesJournal(journal, KJERNE.leserformat), GJELDENDE_REGLER);
/** Registreringene i hver gruppe, i journalens rekkefølge. */
const gruppene = (u: ReturnType<typeof utledet>) =>
  u.sammeKorrespondanse.map((g) => g.datoer.map((d) => d.dokument));

describe('henvisningen til korrespondansen motparten har lagt til (OV-U130, OV-U131)', () => {
  it('totalentreprenøren legger til som varsel det byggherren har lagt til: begge registreringene står, med datoen hver side oppga (OV-U130, OV-U123 punkt 11)', async () => {
    const journal = await journalen();
    const bh = godtatt(journal, dokumentasjon({ avsender: 'TE' }), 'BH');
    const te = godtatt(journal, varselet({ samme_korrespondanse: bh.event_id }), 'TE');
    expect(te.data.samme_korrespondanse).toBe(bh.event_id);
    const u = utledet(journal);
    expect(u.begrensninger).toEqual([]);
    // Henvisningen retter ikke byggherrens registrering (OV-U130).
    expect(u.registrerteBrev.find((b) => b.dokument === bh.event_id)?.rettetAv).toBeNull();
    expect(u.sammeKorrespondanse).toEqual([
      {
        dokument: te.event_id,
        ogsaa: [bh.event_id],
        datoer: [
          { dokument: bh.event_id, sendt: '2026-10-20', oppgittAv: 'BH' },
          { dokument: te.event_id, sendt: '2026-10-19', oppgittAv: 'TE' },
        ],
        henvisningFra: ['TE'],
      },
    ]);
  });

  it('byggherren, som ikke er avsenderen, oppgir at brevet er samme korrespondanse som totalentreprenøren har lagt til (OV-U131)', async () => {
    const journal = await journalen();
    const te = godtatt(journal, varselet(), 'TE');
    const bh = godtatt(
      journal,
      dokumentasjon({ avsender: 'TE', samme_korrespondanse: te.event_id }),
      'BH'
    );
    const u = utledet(journal);
    expect(u.begrensninger).toEqual([]);
    expect(gruppene(u)).toEqual([[te.event_id, bh.event_id]]);
    // OV-U134: visningen sier hvem som oppga det.
    expect(u.sammeKorrespondanse[0]?.henvisningFra).toEqual(['BH']);
    // Tråden viser den ved avsenderens registrering, også når den kom først (U-10 i BF-49).
    expect(u.sammeKorrespondanse.map((k) => [k.dokument, k.ogsaa])).toEqual([
      [te.event_id, [bh.event_id]],
    ]);
  });

  it('en henvisning til egen registrering avvises og viser til rettingen; kontrollsak: til motpartens godtas (OV-U130)', async () => {
    const journal = await journalen();
    const te = godtatt(journal, dokumentasjon(), 'TE');
    expect(avvisning(journal, varselet({ samme_korrespondanse: te.event_id }), 'TE')).toEqual({
      regel: 'FEIL_PART',
      melding:
        'Korrespondansen er lagt til av totalentreprenøren. Er registreringen feil, legges korrespondansen til på nytt med henvisning til den som skal rettes.',
    });
    expect(
      avvisning(journal, dokumentasjon({ avsender: 'TE', samme_korrespondanse: te.event_id }), 'BH')
    ).toBeNull();
  });

  it('registreringer med ulik avsender avvises; kontrollsak: samme avsender godtas (OV-U131)', async () => {
    const journal = await journalen();
    const bh = godtatt(journal, dokumentasjon(), 'BH');
    expect(avvisning(journal, varselet({ samme_korrespondanse: bh.event_id }), 'TE')).toEqual({
      regel: 'ULIK_AVSENDER',
      melding:
        'Korrespondansen motparten har lagt til, er fra byggherren, og kan ikke være samme korrespondanse som korrespondanse fra totalentreprenøren.',
    });
    expect(
      avvisning(journal, dokumentasjon({ samme_korrespondanse: bh.event_id, avsender: 'BH' }), 'TE')
    ).toBeNull();
  });

  it('henvisningen må gjelde korrespondanse lagt til i saken, ikke et brev sendt fra løsningen eller en ukjent ID', async () => {
    const journal = await journalen();
    const fraLoesningen = journal.find((r) => Array.isArray(r.data.krav))!.event_id;
    for (const id of [fraLoesningen, randomUUID()])
      expect(
        regelen(journal, dokumentasjon({ avsender: 'TE', samme_korrespondanse: id }), 'BH')
      ).toBe('INGEN_KORRESPONDANSE');
  });

  it('en registrering som er rettet, avvises; kontrollsak: den siste i kjeden godtas', async () => {
    const journal = await journalen();
    const foerste = godtatt(journal, dokumentasjon(), 'TE');
    const retting = godtatt(journal, dokumentasjon({ retter: foerste.event_id }), 'TE');
    const fraBH = (id: string) => dokumentasjon({ avsender: 'TE', samme_korrespondanse: id });
    expect(regelen(journal, fraBH(foerste.event_id), 'BH')).toBe('REGISTRERINGEN_ER_RETTET');
    expect(regelen(journal, fraBH(retting.event_id), 'BH')).toBeNull();
  });

  it('henvisningen gis bare når korrespondansen legges til, ikke i en aksept eller et krav fra løsningen (OV-U131); kontrollsak: en aksept lagt til', () => {
    const aksepten = { type: 'aksept', spor: 'forhold', svar: 'svar-1', regelversjon: 1 };
    const henvisning = { samme_korrespondanse: brevet };
    const lagtTil = { sendt: '2026-10-20', ...SOM_BREV, dokumentasjon: [brevet] };
    const melding =
      '$.samme_korrespondanse: bare et brev lagt til med datoen det ble sendt (`sendt`), har en henvisning til korrespondansen motparten har lagt til';
    expect(formfeil({ ...aksepten, ...henvisning })).toEqual([melding]);
    expect(
      formfeil({
        type: 'krav',
        spor: 'frist',
        innhold: { frister: [{ navn: 'Sluttfristen', dager: 20 }] },
        ...henvisning,
      })
    ).toEqual([melding]);
    // VS-U38: et krav fra løsningen kan ha vedlegg, så bare henvisningen avvises.
    expect(
      formfeil({
        type: 'krav',
        spor: 'frist',
        innhold: { frister: [{ navn: 'Sluttfristen', dager: 20 }] },
        dokumentasjon: [brevet],
        ...henvisning,
      })
    ).toEqual([melding]);
    expect(formfeil({ ...aksepten, ...lagtTil, ...henvisning })).toEqual([]);
  });
});

describe('hva henvisningen virker på (OV-U132)', () => {
  it('når avsenderens registrering har virkning, regnes motpartens ikke lenger blant korrespondansen løsningen ikke vurderer; kontrollsak: uten henvisningen regnes den med', async () => {
    const uten = await journalen();
    const bhUten = godtatt(uten, dokumentasjon({ avsender: 'TE' }), 'BH');
    godtatt(uten, varselet(), 'TE');
    expect(utledet(uten).ikkeVurderteBrev).toEqual([bhUten.event_id]);

    const med = await journalen();
    const bh = godtatt(med, dokumentasjon({ avsender: 'TE' }), 'BH');
    godtatt(med, varselet({ samme_korrespondanse: bh.event_id }), 'TE');
    expect(utledet(med).ikkeVurderteBrev).toEqual([]);
  });

  it('når avsenderens registrering også er dokumentasjon, regnes begge med', async () => {
    const journal = await journalen();
    const bh = godtatt(journal, dokumentasjon({ avsender: 'TE' }), 'BH');
    const te = godtatt(journal, dokumentasjon({ samme_korrespondanse: bh.event_id }), 'TE');
    const u = utledet(journal);
    expect(gruppene(u)).toEqual([[bh.event_id, te.event_id]]);
    expect(u.ikkeVurderteBrev).toEqual([bh.event_id, te.event_id]);
  });

  it('avsenderen retter sin registrering med valget (OV-U99 punkt 2): henvisningen gjelder den siste i kjeden, og motpartens regnes ikke lenger med', async () => {
    const journal = await journalen();
    const te = godtatt(journal, dokumentasjon(), 'TE');
    const bh = godtatt(
      journal,
      dokumentasjon({ avsender: 'TE', samme_korrespondanse: te.event_id }),
      'BH'
    );
    const varsel = godtatt(journal, varselet({ retter: te.event_id }), 'TE');
    const u = utledet(journal);
    expect(u.begrensninger).toEqual([]);
    expect(gruppene(u)).toEqual([[bh.event_id, varsel.event_id]]);
    expect(u.ikkeVurderteBrev).toEqual([]);
  });

  it('henvisningen endrer ikke utledningen av sporene; kontrollsak: samme varsel uten henvisningen', async () => {
    const sporene = async (henvisning: boolean) => {
      const journal = await journalen();
      const bh = godtatt(journal, dokumentasjon({ avsender: 'TE' }), 'BH');
      const te = godtatt(
        journal,
        varselet(henvisning ? { samme_korrespondanse: bh.event_id } : {}),
        'TE'
      );
      const u = utledet(journal);
      return {
        forstaatt: u.forstaatt,
        varslene: u.spor.vederlag.kravpostvarsler.map((v) => [
          v.hjemmel,
          v.dokument === te.event_id,
        ]),
        registrerteBrev: u.registrerteBrev.map((b) => [b.dokument === bh.event_id, b.sendt]),
      };
    };
    const med = await sporene(true);
    expect(med).toEqual(await sporene(false));
    expect(med.varslene).toEqual([['34.4', true]]);
  });
});

describe('opplysningen fjernes bare ved en retting fra siden som ga den (OV-U133)', () => {
  it('siden som oppga den, legger korrespondansen til på nytt uten henvisningen, og gruppen faller bort; kontrollsak: med henvisningen står den', async () => {
    const journal = await journalen();
    const te = godtatt(journal, varselet(), 'TE');
    const bh = godtatt(
      journal,
      dokumentasjon({ avsender: 'TE', samme_korrespondanse: te.event_id }),
      'BH'
    );
    const medHenvisning = [...journal];
    const rettetMed = godtatt(
      medHenvisning,
      dokumentasjon({ avsender: 'TE', retter: bh.event_id, samme_korrespondanse: te.event_id }),
      'BH'
    );
    expect(gruppene(utledet(medHenvisning))).toEqual([[te.event_id, rettetMed.event_id]]);
    godtatt(journal, dokumentasjon({ avsender: 'TE', retter: bh.event_id }), 'BH');
    expect(utledet(journal).sammeKorrespondanse).toEqual([]);
  });

  it('motparten kan ikke fjerne den: rettingen av byggherrens registrering avvises for totalentreprenøren', async () => {
    const journal = await journalen();
    const te = godtatt(journal, varselet(), 'TE');
    const bh = godtatt(
      journal,
      dokumentasjon({ avsender: 'TE', samme_korrespondanse: te.event_id }),
      'BH'
    );
    expect(regelen(journal, dokumentasjon({ retter: bh.event_id }), 'TE')).toBe('FEIL_PART');
    expect(regelen(journal, { type: 'ikke_i_saken', retter: bh.event_id }, 'TE')).toBe('FEIL_PART');
  });

  it('er motpartens registrering rettet bort fordi brevet ikke hører til saken, faller gruppen bort (OV-U18)', async () => {
    const journal = await journalen();
    const te = godtatt(journal, dokumentasjon(), 'TE');
    godtatt(journal, dokumentasjon({ avsender: 'TE', samme_korrespondanse: te.event_id }), 'BH');
    godtatt(journal, { type: 'ikke_i_saken', retter: te.event_id }, 'TE');
    const u = utledet(journal);
    expect(u.begrensninger).toEqual([]);
    expect(u.sammeKorrespondanse).toEqual([]);
  });
});

describe('opplysningen i journalen', () => {
  const rad = (data: Data, part: Part, nr: number): Journalrad => ({
    event_id: randomUUID(),
    sak_id: 'SAK-2506',
    event_type: 'dokument_registrert',
    versjon: nr,
    tidsstempel: '2026-10-21T10:00:00Z',
    aktor_id: part.toLowerCase(),
    aktor_rolle: part,
    aktor_team_id: null,
    refererer_til_event_id: null,
    format: KJERNE.leserformat,
    data,
  });

  it('i et brev fra løsningen er den ikke forstått (MM-U2)', async () => {
    const journal = await journalen();
    const bh = godtatt(journal, dokumentasjon({ avsender: 'TE' }), 'BH');
    const krav = journal.find((r) => Array.isArray(r.data.krav))!;
    const [lest] = lesJournal(
      [{ ...krav, data: { ...krav.data, samme_korrespondanse: bh.event_id } }],
      KJERNE.leserformat
    );
    expect(lest).toMatchObject({ art: 'ukjent', grunn: expect.stringMatching(/OV-U131/) });
  });

  it('en henvisning som ikke viser til motpartens registrering med samme avsender, gjør saken ikke forstått (MM-U2); kontrollsak: den gyldige', async () => {
    const journal = await journalen();
    const te = godtatt(journal, dokumentasjon(), 'TE');
    const gyldig = godtatt(
      [...journal],
      dokumentasjon({ avsender: 'TE', samme_korrespondanse: te.event_id }),
      'BH'
    );
    expect(utledet([...journal, gyldig]).forstaatt).toBe(true);
    const utenAvsender = Object.fromEntries(
      Object.entries(gyldig.data).filter(([felt]) => felt !== 'avsender')
    );
    const grunner = (data: Data, part: Part) =>
      utledet([
        ...journal,
        rad({ ...utenAvsender, ...data }, part, journal.length + 1),
      ]).begrensninger.map((b) => b.grunn);
    // Den ugyldige henvisningen gir ingen gruppe, og lesemodellen for tråden kaster ikke (MM-U2).
    const bhsBrev = godtatt([...journal], dokumentasjon({ avsender: 'BH' }), 'TE');
    const medUgyldig = [
      ...journal,
      bhsBrev,
      rad(
        { ...gyldig.data, avsender: 'BH', samme_korrespondanse: bhsBrev.event_id },
        'TE',
        journal.length + 2
      ),
    ];
    expect(() => utledet(medUgyldig)).not.toThrow();
    const fraSammeSide = utledet(medUgyldig);
    expect(fraSammeSide.forstaatt).toBe(false);
    expect(fraSammeSide.sammeKorrespondanse).toEqual([]);
    expect(grunner({}, 'TE')).toEqual([
      'samme korrespondanse viser til en registrering fra samme side (OV-U130)',
    ]);
    expect(grunner({}, 'BH')).toEqual([
      'samme korrespondanse viser til en registrering med en annen avsender (OV-U131)',
    ]);
    expect(grunner({ avsender: 'TE', samme_korrespondanse: randomUUID() }, 'BH')).toEqual([
      'samme korrespondanse viser ikke til en gjeldende registrering i saken (OV-U131)',
    ]);
  });
});

/**
 * #2609: varselet etter punkt 33.4 i fristkravet og varselet for en kravpost i vederlagskravet
 * skrives som egne registreringer før kravet, og den som legger dem til, kan oppgi at de er samme
 * korrespondanse (OV-U131). Kjernen bruker henvisningen som for de andre registreringene (OV-U132).
 */
describe('henvisningen i varselet i kravskjemaet (OV-U131, #2609)', () => {
  const dokumentet = (ekstra: Data = {}): Data => ({
    sendt: '2026-09-28',
    ...SOM_BREV,
    dokumentasjon: [brevet],
    ...ekstra,
  });
  const fristkrav = (ekstra: Data = {}): Data => ({
    ...FRISTKRAV,
    varsel: { ...FRISTKRAV.varsel, ...ekstra },
  });
  const vederlagskrav = (...varsler: Data[]): Data => ({
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      kravposter: varsler.map((varsel, i) => ({
        beskrivelse: `Post ${i + 1}`,
        oppgjoersform: 'regningsarbeid',
        varsel: { art: 'gitt', varsel },
      })),
    },
  });
  /** Saken med forholdet og byggherrens registrering av totalentreprenørens brev. */
  const saken = (avsender: Part = 'TE') => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const bh = s.send('BH', dokumentasjon({ sendt: '2026-09-28', avsender }));
    return { s, bh: bh.event_id };
  };
  /** Raden med det registrerte varselet handlingen skrev. */
  const varselraden = (s: ReturnType<typeof sak>) =>
    s.journal
      .filter((r) =>
        (r.data.utsagn as { art?: string }[] | undefined)?.some((x) => x.art === 'varsel')
      )
      .at(-1)!;
  const grupperI = (s: ReturnType<typeof sak>) => gruppene(s.u());

  it('varselet etter punkt 33.4 i fristkravet viser til byggherrens registrering, og tråden viser korrespondansen én gang (OV-U131, OV-U132)', () => {
    const { s, bh } = saken();
    s.send('TE', fristkrav({ samme_korrespondanse: bh }));
    const rad = varselraden(s);
    expect(rad.data.samme_korrespondanse).toBe(bh);
    const u = s.u();
    expect(u.begrensninger).toEqual([]);
    expect(u.spor.frist.varsler['33.4']?.dokument).toBe(rad.event_id);
    expect(grupperI(s)).toEqual([[bh, rad.event_id]]);
    expect(u.ikkeVurderteBrev).toEqual([]);
  });

  it('henvisningen i varselet i fristkravet prøves som i et varsel lagt til for seg: ulik avsender avvises; kontrollsak: uten henvisningen godtas kravet', () => {
    const { s, bh } = saken('BH');
    const a = s.avvisning('TE', fristkrav({ samme_korrespondanse: bh }));
    expect([a?.regel, a?.melding]).toEqual([
      'ULIK_AVSENDER',
      'Varselet etter punkt 33.4: Korrespondansen motparten har lagt til, er fra byggherren, og kan ikke være samme korrespondanse som korrespondanse fra totalentreprenøren.',
    ]);
    expect(s.avvist('TE', fristkrav())).toBeNull();
  });

  it('står varselet etter punkt 33.4 alt i saken, avvises henvisningen i kravet; kontrollsak: bare datoen godtas', () => {
    const { s, bh } = saken();
    s.send('TE', {
      type: 'registrert_brev',
      ...SOM_BREV,
      innhold: [varselpunktet({ hjemmel: '33.4' })],
      ...dokumentet({ dokumentasjon: [VARSELBREVET] }),
    });
    const kravet = (varsel: Data): Data => ({
      ...FRISTKRAV,
      varsel: { sendt: '2026-09-28', ...varsel },
    });
    expect(s.avvisning('TE', kravet({ samme_korrespondanse: bh }))).toEqual({
      regel: 'VARSEL_REGISTRERT',
      melding:
        'Varselet etter punkt 33.4 står alt i saken, så kravet kan bare oppgi datoen for det. Fjern en henvisning til korrespondansen motparten har lagt til.',
    });
    expect(s.avvist('TE', kravet({}))).toBeNull();
  });

  it('varselet for en kravpost i vederlagskravet viser til byggherrens registrering (OV-U131, OV-U132)', () => {
    const { s, bh } = saken();
    s.send('TE', vederlagskrav(dokumentet({ samme_korrespondanse: bh })));
    const rad = varselraden(s);
    expect(rad.data.samme_korrespondanse).toBe(bh);
    const u = s.u();
    expect(u.begrensninger).toEqual([]);
    expect(grupperI(s)).toEqual([[bh, rad.event_id]]);
    expect(u.ikkeVurderteBrev).toEqual([]);
  });

  it('henvisningen i varselet for en kravpost prøves med nummeret på kravposten; kontrollsak: uten henvisningen godtas kravet', () => {
    const { s, bh } = saken('BH');
    const a = s.avvisning('TE', vederlagskrav(dokumentet({ samme_korrespondanse: bh })));
    expect([a?.regel, a?.melding]).toEqual([
      'ULIK_AVSENDER',
      'Varselet for kravpost nr. 1: Korrespondansen motparten har lagt til, er fra byggherren, og kan ikke være samme korrespondanse som korrespondanse fra totalentreprenøren.',
    ]);
    expect(s.avvist('TE', vederlagskrav(dokumentet()))).toBeNull();
  });

  it('kravpostene oppgir samme dokument likt, også henvisningen (VS-U53); kontrollsak: lik henvisning godtas', () => {
    const { s, bh } = saken();
    const med = dokumentet({ samme_korrespondanse: bh });
    expect(s.avvist('TE', vederlagskrav(med, dokumentet()))).toBe('UGYLDIG_FORM');
    expect(s.avvist('TE', vederlagskrav(med, med))).toBeNull();
  });
});
