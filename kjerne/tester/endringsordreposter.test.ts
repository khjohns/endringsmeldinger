/**
 * Postene og avslagene i endringsordren (#2999 del 2): hvert krav i sakene inngår i én post eller
 * avslås (EO-U49 punkt 23, 69 og 70), formen på postene (punkt 21–24, EO-U43, GFK-U37, GFK-U38),
 * og at kjernen avgjør ved utstedelsen om en post om fristen gjengir en enighet (punkt 21 og 25,
 * EO-U52). Lesingen av forlengelsene står i `forlengelser.test.ts`.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { regnUtSvar } from '../frosset/utregning.ts';
import { utstedelse, type LestKoeSak } from '../kommandoer/endringsordre.ts';
import type { Kontekst } from '../kommandoer/skriving.ts';
import type { Journalrad, Endringsordrepost, Sakskode, Utsagn } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import { medKravpostIder } from './klient.ts';
import {
  type Data,
  FRISTKRAV,
  FRIST_FULLT,
  KLAR_OVER,
  PAABEROPELSE,
  medFristen,
  sak,
  sakMedKrav,
  svar,
  tilbud,
} from './brevsak.ts';

type Sak = ReturnType<typeof sak>;

const EO_SAK = '6f0c1b7e-2d4a-4c1e-9b8a-3e5f7a9c1d20';
const KOE_17: Sakskode = { kode: 'koe', loepenummer: 17 };
const KOE_18: Sakskode = { kode: 'koe', loepenummer: 18 };

const kontekst = (): Kontekst => ({
  sakId: EO_SAK,
  aktoerId: 'bh',
  part: 'BH',
  teamId: null,
  sakskode: { kode: 'eo', loepenummer: 3 },
  kontraktsforkortelse: 'K201',
  kontraktsfrister: [{ fristId: 4, nummer: 'F4', navn: 'Ferdigstillelse' }],
  endringsordren: undefined,
  tidspunkt: () => new Date('2026-10-20T10:00:00Z'),
  nyId: randomUUID,
});

const lest = (...saker: [string, Sak, Sakskode][]): Map<string, LestKoeSak> =>
  new Map(saker.map(([id, s, sakskode]) => [id, { journal: s.journal, sakskode }]));

function utsted(omfatter: [string, Sak, Sakskode][], mer: Data = {}) {
  return utstedelse(
    {
      type: 'utstede_endringsordre',
      sakstittel: 'Flytting av teknisk rom',
      omfatter: omfatter.map(([id]) => id),
      beskrivelse: 'Teknisk rom flyttes fra plan U1 til plan 2.',
      ...mer,
    },
    kontekst(),
    lest(...omfatter),
    KJERNE,
    { sendes: false }
  );
}

function godtatt(u: ReturnType<typeof utsted>) {
  if (!u.godtatt) expect.fail(u.avvisning.melding);
  const utsagn = (u.brev.data as { utsagn: Utsagn[] }).utsagn;
  const tekst = (u.brev.data as { brevtekst: { laast: string }[] }).brevtekst
    .map((a) => a.laast)
    .join('\n\n');
  return {
    poster: utsagn.filter((x): x is Endringsordrepost => x.art === 'post'),
    avslag: utsagn.filter((x) => x.art === 'avslag'),
    tekst,
  };
}

const p1 = (s: Sak) =>
  (s.u().spor.vederlag.gjeldendeKrav!.innhold as { kravposter: { id: string }[] }).kravposter[0].id;
const fristkravet = (s: Sak) => s.u().spor.frist.gjeldendeKrav!.id;

const utenUdefinerte = (d: Data): Data =>
  Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined));
const vederlagspost = (gjelder: string[], mer: Data = {}) =>
  utenUdefinerte({ spor: 'vederlag', gjelder, oppgjoersform: 'tilbud', beloep: 100000, ...mer });
const fristpost = (gjelder: string[], dager = 15, mer: Data = {}) => ({
  spor: 'frist',
  gjelder,
  frister: [{ navn: 'Sluttfristen', dager }],
  ...mer,
});

/** Byggherren godkjenner fristen fullt, og svaret og kravet faller sammen (GR-U7). */
function enigOmFristen(s: Sak): Sak {
  const u = s.u();
  const krav = u.spor.frist.gjeldendeKrav!;
  const v = medKravpostIder(FRIST_FULLT[0], krav);
  s.send('BH', {
    type: 'brev',
    svar: [
      svar(
        'frist',
        krav.id,
        v,
        regnUtSvar(
          'frist',
          medFristen(v),
          { krav, paaberopelse: u.spor.forhold.gjeldendeKrav },
          KJERNE.regler
        )
      ),
    ],
  });
  expect(s.u().spor.frist.enighet).not.toBeNull();
  return s;
}

describe('LV-U88 punkt 9 og LV-U117: brevene med kravene står ved hver sak i endringsordren', () => {
  /** Punktet om sakene i brevet, ett avsnitt per setning. */
  const sakene = (u: ReturnType<typeof utsted>) => {
    if (!u.godtatt) expect.fail(u.avvisning.melding);
    const { brevtekst, deres_ref: deresRef } = u.brev.data as {
      brevtekst: { punkt: string; laast: string }[];
      deres_ref?: string[];
    };
    return {
      avsnitt: brevtekst.find((a) => a.punkt === 'sakene')!.laast.split('\n\n'),
      deresRef,
    };
  };

  /** Påberopelsen er brev 1, vederlagskravet 2, fristkravet 3 og den nye versjonen av vederlagskravet 4. */
  function revidert(): Sak {
    const s = sakMedKrav();
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(150000) });
    return s;
  }

  it('viser brevet med den siste versjonen av vederlagskravet og brevet med fristkravet, som er avslått (#3509)', () => {
    const s = revidert();
    const { avsnitt, deresRef } = sakene(
      utsted([['koe-17', s, KOE_17]], {
        poster: [vederlagspost([p1(s)], { beloep: 120000 })],
        avslag: [{ gjelder: fristkravet(s) }],
      })
    );
    expect(avsnitt[1]).toMatch(
      /^Endringsordren omfatter sak KOE-17 \(«Endret fundamentering»\), påberopt i brev K201-KOE-017-01 av [^.]*\. [^.]* 2026\. Vederlagskravet står i brev K201-KOE-017-04 av [^.]*\. [^.]* 2026, og fristkravet i brev K201-KOE-017-03 av [^.]*\. [^.]* 2026\.$/
    );
    expect(avsnitt.join('\n')).not.toContain('K201-KOE-017-02');
    expect(deresRef ?? []).toEqual([]);
  });

  it('viser hver sak med sine egne krav, og ingen krav for saken som ikke har noen', () => {
    const a = revidert();
    const b = sak(undefined, KOE_18);
    b.send('TE', PAABEROPELSE);
    b.send('TE', FRISTKRAV);
    const c = sak(undefined, { kode: 'koe', loepenummer: 19 });
    c.send('TE', PAABEROPELSE);
    const { avsnitt } = sakene(
      utsted(
        [
          ['koe-17', a, KOE_17],
          ['koe-18', b, KOE_18],
          ['koe-19', c, { kode: 'koe', loepenummer: 19 }],
        ],
        { avslag: [p1(a), fristkravet(a), fristkravet(b)].map((gjelder) => ({ gjelder })) }
      )
    );
    const kodene = avsnitt.slice(1, 4).map((x) => x.match(/K201-KOE-\d{3}-\d{2}/g));
    expect(kodene).toEqual([
      ['K201-KOE-017-01', 'K201-KOE-017-04', 'K201-KOE-017-03'],
      ['K201-KOE-018-01', 'K201-KOE-018-02'],
      ['K201-KOE-019-01'],
    ]);
  });
});

describe('EO-U49 punkt 69: hvert krav inngår i en post eller avslås', () => {
  it('stopper uten et valg for hvert krav og sier hvilke krav som mangler (KRAV_UTEN_VALG)', () => {
    const s = sakMedKrav();
    const u = utsted([['koe-17', s, KOE_17]]);
    expect(u).toMatchObject({
      godtatt: false,
      feil: 'REGELBRUDD',
      avvisning: { regel: 'KRAV_UTEN_VALG' },
    });
    if (u.godtatt) return;
    expect(u.avvisning.melding).toContain('kravposten «P1» i sak KOE-17');
    expect(u.avvisning.melding).toContain('fristkravet i sak KOE-17');
  });

  it('godtar en post for kravposten og en for fristkravet, og brevet viser kravene under postene', () => {
    const s = sakMedKrav();
    const { poster, tekst } = godtatt(
      utsted([['koe-17', s, KOE_17]], {
        poster: [vederlagspost([p1(s)]), fristpost([fristkravet(s)])],
      })
    );
    expect(poster).toHaveLength(2);
    expect(poster[1]).toMatchObject({
      art: 'post',
      spor: 'frist',
      frister: [{ navn: 'Sluttfristen', dager: 15 }],
    });
    expect(poster[1]).not.toHaveProperty('gjengir');
    expect(tekst).toContain('V1: 100\u00a0000\u00a0kr som fast sum etter NS 8407 punkt 34.2.1.');
    expect(tekst).toContain('Posten svarer på kravposten «P1» i sak KOE-17');
    expect(tekst).toContain('F1: 15 dager for Sluttfristen.');
    expect(tekst).toContain('Posten svarer på kravet om fristforlengelse i sak KOE-17');
    expect(tekst).toContain('Postene er byggherrens tilbud.');
  });

  it('godtar at byggherren avslår fristkravet, og brevet sier «avslår» (punkt 70, P5)', () => {
    const s = sakMedKrav();
    const { avslag, tekst } = godtatt(
      utsted([['koe-17', s, KOE_17]], {
        poster: [vederlagspost([p1(s)])],
        avslag: [{ gjelder: fristkravet(s) }],
      })
    );
    expect(avslag).toEqual([{ id: expect.any(String), art: 'avslag', gjelder: fristkravet(s) }]);
    expect(tekst).toContain('Byggherren avslår kravet om fristforlengelse i sak KOE-17');
  });

  it('avviser et fristkrav i en post om vederlag (FEIL_SPOR_FOR_POSTEN, punkt 23)', () => {
    const s = sakMedKrav();
    expect(
      utsted([['koe-17', s, KOE_17]], {
        poster: [vederlagspost([p1(s), fristkravet(s)])],
      })
    ).toMatchObject({ godtatt: false, avvisning: { regel: 'FEIL_SPOR_FOR_POSTEN' } });
  });

  it('avviser et krav som både inngår i en post og avslås (INNGAAR_I_FLERE_POSTER, punkt 23)', () => {
    const s = sakMedKrav();
    expect(
      utsted([['koe-17', s, KOE_17]], {
        poster: [vederlagspost([p1(s)]), fristpost([fristkravet(s)])],
        avslag: [{ gjelder: p1(s) }],
      })
    ).toMatchObject({ godtatt: false, avvisning: { regel: 'INNGAAR_I_FLERE_POSTER' } });
  });

  it('avviser et krav som ikke er i sakene endringsordren omfatter (KRAVET_ER_IKKE_I_SAKENE)', () => {
    const s = sakMedKrav();
    expect(
      utsted([['koe-17', s, KOE_17]], {
        poster: [vederlagspost([p1(s)]), fristpost([fristkravet(s)])],
        avslag: [{ gjelder: randomUUID() }],
      })
    ).toMatchObject({ godtatt: false, avvisning: { regel: 'KRAVET_ER_IKKE_I_SAKENE' } });
  });
});

describe('EO-U49 punkt 21–24: formen på postene', () => {
  it('EO-U42: en post uten krav i en endringsordre uten KOE-sak sier hva den gjelder', () => {
    const { tekst } = godtatt(
      utsted([], {
        poster: [
          vederlagspost([], {
            oppgjoersform: 'regningsarbeid',
            beloep: undefined,
            overslag: 40000,
            omtale: 'Riving av vegg i akse C.',
          }),
          fristpost([], 0, {
            frister: [{ frist_id: 4, dager: 0 }],
            omtale: 'Riving av vegg i akse C.',
          }),
        ],
      })
    );
    expect(tekst).toContain('V1: Gjøres opp som regningsarbeid etter NS 8407 punkt 34.4.');
    expect(tekst).toContain(
      'Overslaget er 40\u00a0000\u00a0kr. Overslaget er en opplysning og ikke et tilbud.'
    );
    expect(tekst).toContain('F1: 0 dager for F4 Ferdigstillelse.');
  });

  it('en post uten krav og uten omtale avvises (arbeidsvalget 18.12 i #2999)', () => {
    expect(utsted([], { poster: [vederlagspost([])] })).toMatchObject({
      godtatt: false,
      feil: 'UGYLDIG_FORM',
    });
  });

  it('OV-U58: et beløp eller overslag med brøkdeler av øre avvises og rundes ikke av', () => {
    for (const mer of [
      { beloep: 100000.005, omtale: 'Tillegg.' },
      {
        oppgjoersform: 'regningsarbeid',
        beloep: undefined,
        overslag: 40000.005,
        omtale: 'Riving.',
      },
    ])
      expect(utsted([], { poster: [vederlagspost([], mer)] })).toMatchObject({
        godtatt: false,
        feil: 'UGYLDIG_FORM',
      });
  });

  it('en post med fast sum uten beløp avvises', () => {
    expect(
      utsted([], { poster: [vederlagspost([], { beloep: undefined, omtale: 'Tillegg.' })] })
    ).toMatchObject({ godtatt: false, feil: 'UGYLDIG_FORM' });
  });

  it('GFK-U38: et fradrag uten beløp gjelder ingen kravpost (FRADRAG_MED_KRAV)', () => {
    const s = sakMedKrav();
    expect(
      utsted([['koe-17', s, KOE_17]], {
        poster: [
          vederlagspost([p1(s)], {
            oppgjoersform: 'enhetspriser',
            beloep: undefined,
            fradrag: true,
          }),
        ],
        avslag: [{ gjelder: fristkravet(s) }],
      })
    ).toMatchObject({ godtatt: false, avvisning: { regel: 'FRADRAG_MED_KRAV' } });
  });

  it('EO-U67: et fradrag uten beløp i den særskilte vederlagsjusteringen avvises, og et med beløp godtas (SAERSKILT_FRADRAG_UTEN_BELOEP)', () => {
    const fradrag = (mer: Data) =>
      utsted([], {
        poster: [
          vederlagspost([], {
            saerskilt: 'produktivitet',
            omtale: 'Nedsatt produktivitet.',
            ...mer,
          }),
        ],
      });
    expect(
      fradrag({ oppgjoersform: 'enhetspriser', beloep: undefined, fradrag: true })
    ).toMatchObject({ godtatt: false, avvisning: { regel: 'SAERSKILT_FRADRAG_UTEN_BELOEP' } });
    expect(fradrag({ beloep: -30000 })).toMatchObject({ godtatt: true });
  });

  it('brevet navngir hver særskilte kravpost, i posten og i avslaget (OV-U152)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const post = (beskrivelse: string) => ({
      beskrivelse,
      oppgjoersform: 'tilbud',
      beloep: 50000,
      saerskilt: 'produktivitet',
    });
    s.send('TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: { kravposter: [post('Forstyrrelser'), post('Omrokering')] },
    });
    const [forstyrrelser, omrokering] = (
      s.u().spor.vederlag.gjeldendeKrav!.innhold as { kravposter: { id: string }[] }
    ).kravposter;
    const { tekst } = godtatt(
      utsted([['koe-17', s, KOE_17]], {
        poster: [vederlagspost([forstyrrelser!.id], { saerskilt: 'produktivitet' })],
        avslag: [{ gjelder: omrokering!.id, saerskilt: 'produktivitet' }],
      })
    );
    expect(tekst.replaceAll('\u00a0', ' ')).toContain(
      'Posten svarer på kravposten «P1» i sak KOE-17'
    );
    expect(tekst.replaceAll('\u00a0', ' ')).toContain(
      'Byggherren avslår kravposten «P2» i sak KOE-17'
    );
  });

  it('GFK-U37 og GFK-U38: fradraget står som fradrag, med og uten beløp', () => {
    const { tekst } = godtatt(
      utsted([], {
        poster: [
          vederlagspost([], { beloep: -30000, omtale: 'Himling som går ut.' }),
          vederlagspost([], {
            oppgjoersform: 'enhetspriser',
            beloep: undefined,
            fradrag: true,
            omtale: '200 m² himling.',
          }),
        ],
      })
    );
    expect(tekst).toContain(
      'V1: Fradrag på 30\u00a0000\u00a0kr for det som går ut av kontraktsarbeidet, som fast sum etter NS 8407 punkt 34.2.1.'
    );
    expect(tekst).toContain(
      'V2: Fradrag for det som går ut av kontraktsarbeidet, etter kontraktens enhetspriser etter NS 8407 punkt 34.3.1.'
    );
  });

  it('en frist som ikke er registrert for prosjektet, avvises (FRIST_IKKE_REGISTRERT)', () => {
    expect(
      utsted([], {
        poster: [fristpost([], 5, { frister: [{ frist_id: 9, dager: 5 }], omtale: 'x' })],
      })
    ).toMatchObject({ godtatt: false, avvisning: { regel: 'FRIST_IKKE_REGISTRERT' } });
  });
});

describe('EO-U49 punkt 21 og 25: kjernen avgjør om posten gjengir enigheten', () => {
  it('en post med de samme dagene for fristkravet i én sak gjengir enigheten, og brevet viser til den', () => {
    const s = enigOmFristen(sakMedKrav());
    const { poster, tekst } = godtatt(
      utsted([['koe-17', s, KOE_17]], {
        poster: [vederlagspost([p1(s)]), fristpost([fristkravet(s)], 20)],
      })
    );
    expect(poster[1]).toMatchObject({ gjengir: s.u().spor.frist.enighet!.holder });
    expect(tekst).toContain(
      'Dagene i posten ble avklart i brev K201-KOE-017-04 av 5. oktober 2026.'
    );
    // Punkt 21: den eneste posten om fristen gjengir enigheten, og punktet sier ikke at den er et tilbud.
    expect(tekst.split('Fristforlengelse').at(-1)).not.toContain('tilbud');
  });

  it('en post som gjengir enigheten etter totalentreprenørens aksept, viser til brevet med aksepten (punkt 25)', () => {
    const s = sakMedKrav();
    const u = s.u();
    const krav = u.spor.frist.gjeldendeKrav!;
    const v = medKravpostIder({ ...FRIST_FULLT[0], dager: 12 }, krav);
    s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'frist',
          krav.id,
          v,
          regnUtSvar(
            'frist',
            medFristen(v),
            { krav, paaberopelse: u.spor.forhold.gjeldendeKrav },
            KJERNE.regler
          )
        ),
      ],
    });
    s.send('TE', {
      type: 'aksept',
      spor: 'frist',
      svar: s.u().spor.frist.gjeldendeSvar!.id,
      regelversjon: KJERNE.regler.versjon,
    });
    const aksepten = s.journal.at(-1)!;
    expect(s.u().spor.frist.enighet?.holder).toBe(aksepten.event_id);
    const { poster, tekst } = godtatt(
      utsted([['koe-17', s, KOE_17]], {
        poster: [vederlagspost([p1(s)]), fristpost([fristkravet(s)], 12)],
      })
    );
    expect(poster[1]).toMatchObject({ gjengir: aksepten.event_id });
    expect(tekst).toContain(
      'Dagene i posten ble avklart i brev K201-KOE-017-05 av 6. oktober 2026.'
    );
  });

  it('har bare den ene av to poster dager som er avklart før, sier brevet at den andre er et tilbud (punkt 21)', () => {
    const avklart = enigOmFristen(sakMedKrav());
    const ubesvart = sak(undefined, KOE_18);
    ubesvart.send('TE', PAABEROPELSE);
    ubesvart.send('TE', FRISTKRAV);
    const { poster, tekst } = godtatt(
      utsted(
        [
          ['koe-17', avklart, KOE_17],
          ['koe-18', ubesvart, KOE_18],
        ],
        {
          poster: [
            vederlagspost([p1(avklart)]),
            fristpost([fristkravet(avklart)], 20),
            fristpost([fristkravet(ubesvart)], 15),
          ],
        }
      )
    );
    expect(poster.map((p) => 'gjengir' in p)).toEqual([false, true, false]);
    expect(tekst.split('Fristforlengelse').at(-1)).toContain(
      'Postene er byggherrens tilbud, unntatt der det står at dagene i posten ble avklart i et tidligere brev.'
    );
  });

  it('EO-U52: en post på 0 dager for en annen frist enn enigheten om 0 dager gjengir den ikke', () => {
    const s = sakMedKrav();
    const u = s.u();
    const krav = u.spor.frist.gjeldendeKrav!;
    const v = medKravpostIder({ ...FRIST_FULLT[0], dager: 0 }, krav);
    s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'frist',
          krav.id,
          v,
          regnUtSvar(
            'frist',
            medFristen(v),
            { krav, paaberopelse: u.spor.forhold.gjeldendeKrav },
            KJERNE.regler
          )
        ),
      ],
    });
    s.send('TE', {
      type: 'aksept',
      spor: 'frist',
      svar: s.u().spor.frist.gjeldendeSvar!.id,
      regelversjon: KJERNE.regler.versjon,
    });
    expect(s.u().spor.frist.enighet).not.toBeNull();
    const utstedt = (frister: Data[]) =>
      godtatt(
        utsted([['koe-17', s, KOE_17]], {
          poster: [vederlagspost([p1(s)]), fristpost([fristkravet(s)], 0, { frister })],
        })
      ).poster[1];
    expect(utstedt([{ frist_id: 4, dager: 0 }])).not.toHaveProperty('gjengir');
    // Kontrollsak: 0 dager for fristen enigheten gjelder, gjengir den.
    expect(utstedt([{ navn: 'Sluttfristen', dager: 0 }])).toHaveProperty('gjengir');
  });

  it('kontrollsak: en post med andre dager enn enigheten er et tilbud (punkt 25)', () => {
    const s = enigOmFristen(sakMedKrav());
    const { poster } = godtatt(
      utsted([['koe-17', s, KOE_17]], {
        poster: [vederlagspost([p1(s)]), fristpost([fristkravet(s)], 15)],
      })
    );
    expect(poster[1]).not.toHaveProperty('gjengir');
  });

  it('EO-U52: en samlet post for to saker med enighet gjengir ingen av dem', () => {
    const a = enigOmFristen(sakMedKrav());
    const b = enigOmFristen(sakMedKrav());
    const { poster } = godtatt(
      utsted(
        [
          ['koe-17', a, KOE_17],
          ['koe-18', b, KOE_18],
        ],
        {
          // Dagene er de samme som i enigheten i KOE-17, men posten gjelder to saker.
          poster: [fristpost([fristkravet(a), fristkravet(b)], 20)],
          avslag: [{ gjelder: p1(a) }, { gjelder: p1(b) }],
        }
      )
    );
    expect(poster[0]).not.toHaveProperty('gjengir');
  });
});

describe('EO-U49 punkt 19 (EO-U47): setningen om sporene for en sak om svikt', () => {
  it('nevner sporet med en post for saken, og ikke et avslag', () => {
    const s = sak();
    s.send('TE', {
      ...PAABEROPELSE,
      innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
    });
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(125000) });
    s.send('TE', FRISTKRAV);
    const { tekst } = godtatt(
      utsted([['koe-17', s, KOE_17]], {
        paalegger_endring: false,
        poster: [vederlagspost([p1(s)])],
        avslag: [{ gjelder: fristkravet(s) }],
      })
    );
    expect(tekst).toContain('For dette forholdet gjelder endringsordren vederlagsjustering.');
  });
});

describe('EO-U71: pålegget når ingen av sakene gjelder en endring (#3288)', () => {
  const paalegget =
    'Byggherren pålegger totalentreprenøren endringen som er beskrevet her, etter NS 8407 punkt 31.3.';
  const fradrag = (mer: Data): Data => ({
    spor: 'vederlag',
    gjelder: [],
    omtale: 'Dør 12 utgår.',
    oppgjoersform: 'enhetspriser',
    ...mer,
  });

  function svikt(sakskode = KOE_17): Sak {
    const s = sak(undefined, sakskode);
    s.send('TE', {
      ...PAABEROPELSE,
      innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
    });
    return s;
  }
  function endring(): Sak {
    const s = sak(undefined, KOE_18);
    s.send('TE', PAABEROPELSE);
    return s;
  }
  /** Punktet «endringen» i brevet, og utsagnet i journalen. */
  function endringen(u: ReturnType<typeof utsted>) {
    if (!u.godtatt) expect.fail(u.avvisning.melding);
    const { brevtekst, utsagn } = u.brev.data as {
      brevtekst: { punkt: string; laast: string; utdypning?: string; ledetekst?: string }[];
      utsagn: Utsagn[];
    };
    return { punktet: brevtekst[0], utsagnet: utsagn[0] };
  }
  const avvist = (u: ReturnType<typeof utsted>) => (u.godtatt ? null : u.avvisning.regel);

  it('uten svaret avvises kommandoen, også med to saker som ikke gjelder en endring', () => {
    expect(avvist(utsted([['koe-17', svikt(), KOE_17]]))).toBe('PAALEGGET_ER_IKKE_BESVART');
    expect(
      avvist(
        utsted([
          ['koe-17', svikt(), KOE_17],
          ['koe-18', svikt(KOE_18), KOE_18],
        ])
      )
    ).toBe('PAALEGGET_ER_IKKE_BESVART');
  });

  it('svaret nei lagres, og brevet har beskrivelsen uten pålegg', () => {
    const { punktet, utsagnet } = endringen(
      utsted([['koe-17', svikt(), KOE_17]], { paalegger_endring: false })
    );
    expect(utsagnet).toMatchObject({ art: 'endringsordre', paalegger_endring: false });
    expect(punktet).toMatchObject({
      punkt: 'endringen',
      laast: 'Beskrivelse',
      utdypning: 'Teknisk rom flyttes fra plan U1 til plan 2.',
    });
    expect(punktet).not.toHaveProperty('ledetekst');
  });

  it('svaret ja lagres, og brevet har pålegget', () => {
    const { punktet, utsagnet } = endringen(
      utsted([['koe-17', svikt(), KOE_17]], { paalegger_endring: true })
    );
    expect(utsagnet).toMatchObject({ paalegger_endring: true });
    expect(punktet.laast).toBe(`Endringen\n\n${paalegget}`);
    expect(punktet.ledetekst).toBe('Beskrivelse av endringen');
  });

  it.each([
    ['uten beløp', { fradrag: true }],
    ['med beløp', { beloep: -20000 }],
  ])('et fradrag %s for arbeid som går ut, krever svaret ja', (_, mer) => {
    const med = (svaret: boolean) =>
      utsted([['koe-17', svikt(), KOE_17]], {
        paalegger_endring: svaret,
        poster: [fradrag(mer)],
      });
    expect(avvist(med(false))).toBe('FRADRAG_UTEN_PAALEGG');
    expect(avvist(med(true))).toBeNull();
  });

  it('et tillegg, og et fradrag i den særskilte vederlagsjusteringen, kan stå uten pålegg (EO-U67)', () => {
    for (const post of [
      fradrag({ oppgjoersform: 'tilbud', beloep: 20000 }),
      fradrag({ oppgjoersform: 'tilbud', beloep: -20000, saerskilt: 'produktivitet' }),
    ])
      expect(
        avvist(utsted([['koe-17', svikt(), KOE_17]], { paalegger_endring: false, poster: [post] }))
      ).toBeNull();
  });

  it('brevet omtaler et fradrag i den særskilte vederlagsjusteringen uten at arbeid går ut (EO-U67)', () => {
    const { tekst } = godtatt(
      utsted([['koe-17', svikt(), KOE_17]], {
        paalegger_endring: false,
        poster: [fradrag({ oppgjoersform: 'tilbud', beloep: -20000, saerskilt: 'produktivitet' })],
      })
    );
    expect(tekst).toContain(
      'V1: Fradrag på 20\u00a0000\u00a0kr i den særskilte vederlagsjusteringen, som fast sum etter NS 8407 punkt 34.2.1.'
    );
    expect(tekst).not.toContain('går ut av kontraktsarbeidet');
  });

  it.each([
    ['ingen saker', () => []],
    [
      'en sak om en endring og en om svikt',
      () => [
        ['koe-17', svikt(), KOE_17],
        ['koe-18', endring(), KOE_18],
      ],
    ],
  ] as [string, () => [string, Sak, Sakskode][]][])(
    'med %s står pålegget, og et svar avvises',
    (_, sakene) => {
      const { punktet, utsagnet } = endringen(utsted(sakene()));
      expect(punktet.laast).toBe(`Endringen\n\n${paalegget}`);
      expect(utsagnet).not.toHaveProperty('paalegger_endring');
      for (const svaret of [true, false])
        expect(avvist(utsted(sakene(), { paalegger_endring: svaret }))).toBe(
          'PAALEGGET_ER_IKKE_ET_VALG'
        );
    }
  );
});

describe('MM-U2: en post eller et avslag i en KOE-sak gjør saken ikke forstått', () => {
  it('kjernen forstår ikke en KOE-sak med en post', () => {
    const s = sakMedKrav();
    const rad: Journalrad = {
      ...s.journal.at(-1)!,
      event_id: randomUUID(),
      versjon: s.journal.length + 1,
      aktor_rolle: 'BH',
      data: {
        utsagn: [{ id: randomUUID(), art: 'avslag', gjelder: fristkravet(s) }],
      },
    };
    s.journal.push(rad);
    expect(s.u().forstaatt).toBe(false);
  });
});
