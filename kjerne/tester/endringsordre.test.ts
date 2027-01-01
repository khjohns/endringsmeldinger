/**
 * Byggherrens utstedelse av en endringsordre i en EO-sak (#2999, del 1b): saken, brevet og
 * sakene endringsordren omfatter (EO-U49 punkt 1, 5–8, 19 og 20), og at kjernen forstår EO-saken
 * og avviser handlingene i en KOE-sak der. Lukkingen av KOE-saken står i
 * `endringsordresperren.test.ts`, og skrivingen mot SQL Server i `server/tester/`.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { lesJournal } from '../format/leser.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { utstedelse, type LestKoeSak } from '../kommandoer/endringsordre.ts';
import { henvisningsrad } from '../kommandoer/henvisning.ts';
import { forhaandsvistBrev, utledJournal, vurder, type Kontekst } from '../kommandoer/skriving.ts';
import { utled } from '../sakstyper/register.ts';
import type { Journalrad, Sakskode } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import { medKravpostIder } from './klient.ts';
import { type Data, FRISTKRAV, KLAR_OVER, PAABEROPELSE, medFristen, sak, svar } from './brevsak.ts';

const EO_SAK = '6f0c1b7e-2d4a-4c1e-9b8a-3e5f7a9c1d20';
const EO_3: Sakskode = { kode: 'eo', loepenummer: 3 };
const KOE_18: Sakskode = { kode: 'koe', loepenummer: 18 };
const BESKRIVELSE = 'Teknisk rom flyttes fra plan U1 til plan 2 i akse C–F.';

type Sak = ReturnType<typeof sak>;

const kontekst = (part: 'TE' | 'BH' = 'BH'): Kontekst => ({
  sakId: EO_SAK,
  aktoerId: part.toLowerCase(),
  part,
  teamId: null,
  sakskode: EO_3,
  kontraktsforkortelse: 'K201',
  kontraktsfrister: [],
  endringsordren: undefined,
  tidspunkt: () => new Date('2026-10-20T10:00:00Z'),
  nyId: randomUUID,
});

const kommando = (omfatter: string[], mer: Data = {}) => ({
  type: 'utstede_endringsordre',
  sakstittel: 'Flytting av teknisk rom',
  omfatter,
  beskrivelse: BESKRIVELSE,
  ...mer,
});

const lest = (...saker: [string, Sak, Sakskode][]): Map<string, LestKoeSak> =>
  new Map(saker.map(([id, s, sakskode]) => [id, { journal: s.journal, sakskode }]));

/** Forhåndsvisningen klienten viser, og kommandoen med brevet byggherren har sett (MM-U58). */
function sett(k: Data, omfattet: Map<string, LestKoeSak>) {
  const vist = utstedelse(k, kontekst(), omfattet, KJERNE, { sendes: false });
  if (!vist.godtatt) throw new Error(vist.avvisning.melding);
  return { ...k, ...forhaandsvistBrev(vist.brev) };
}

function forholdssvar(
  s: Sak,
  resultat: 'godkjent' | 'avslaatt' | 'paalegg_frafalt',
  varsletITide = true
) {
  const krav = s.u().spor.forhold.gjeldendeKrav!;
  const v = medKravpostIder({ resultat, grunnlag_varslet_i_tide: varsletITide }, krav);
  s.send('BH', {
    type: 'brev',
    svar: [
      svar(
        'forhold',
        krav.id,
        v,
        regnUtSvar('forhold', medFristen(v), { krav, paaberopelse: krav }, KJERNE.regler)
      ),
    ],
  });
}

function paaberopt(innhold: Data = {}, sakskode?: Sakskode): Sak {
  const s = sak(undefined, sakskode);
  s.send('TE', { ...PAABEROPELSE, innhold: { ...PAABEROPELSE.innhold, ...innhold } });
  return s;
}

describe('EO-U49 punkt 1, 5 og 20: byggherren utsteder endringsordren i en ny EO-sak', () => {
  it('gir sak_opprettet med sakstypen endringsordre og brevet med koden EO og nummer 1', () => {
    const koe = paaberopt();
    const omfattet = lest(['koe-17', koe, { kode: 'koe', loepenummer: 17 }]);
    const u = utstedelse(sett(kommando(['koe-17']), omfattet), kontekst(), omfattet, KJERNE);
    if (!u.godtatt) throw new Error(u.avvisning.melding);
    expect(u.opprettet).toMatchObject({
      sak_id: EO_SAK,
      event_type: 'sak_opprettet',
      versjon: 1,
      aktor_rolle: 'BH',
      data: { sakstittel: 'Flytting av teknisk rom', sakstype: 'endringsordre' },
    });
    expect(u.brev).toMatchObject({
      event_type: 'dokument_registrert',
      versjon: 2,
      data: {
        utsagn: [{ art: 'endringsordre', omfatter: ['koe-17'], beskrivelse: BESKRIVELSE }],
        brevnummer: 1,
        merking: 'K201-EO-003-01',
        brevtittel: 'Endringsordre EO-3',
      },
    });
    expect(u.omfatter).toEqual(['koe-17']);
    // MM-U2: kjernen forstår EO-saken den har skrevet.
    expect(utledJournal([u.opprettet, u.brev], KJERNE).forstaatt).toBe(true);
  });

  it('nevner sakene som referanser med brevet med påberopelsen (LV-U53)', () => {
    const omfattet = lest(
      ['koe-17', paaberopt(), { kode: 'koe', loepenummer: 17 }],
      ['koe-18', paaberopt({}, KOE_18), KOE_18]
    );
    const u = utstedelse(
      sett(kommando(['koe-17', 'koe-18']), omfattet),
      kontekst(),
      omfattet,
      KJERNE
    );
    if (!u.godtatt) throw new Error(u.avvisning.melding);
    const tekst = (u.brev.data.brevtekst as { laast: string }[]).map((a) => a.laast);
    expect(tekst[0]).toBe(
      'Endringen\n\nByggherren pålegger totalentreprenøren endringen som er beskrevet her, etter NS 8407 punkt 31.3.'
    );
    expect(tekst[1]).toContain(
      'Endringsordren omfatter sak KOE-17 («Endret fundamentering»), påberopt i brev K201-KOE-017-01 av 2. oktober 2026.\n\nEndringsordren omfatter sak KOE-18 («Endret fundamentering»), påberopt i brev K201-KOE-018-01 av 2. oktober 2026.'
    );
  });

  it('omtaler en KOE-sak uten kode med tittelen, og finner ikke på et nummer (LV-U47)', () => {
    const omfattet = new Map([['koe-17', { journal: paaberopt().journal, sakskode: null }]]);
    const u = utstedelse(sett(kommando(['koe-17']), omfattet), kontekst(), omfattet, KJERNE);
    if (!u.godtatt) throw new Error(u.avvisning.melding);
    expect((u.brev.data.brevtekst as { laast: string }[])[1].laast).toContain(
      'Endringsordren omfatter saken «Endret fundamentering», påberopt i brev K201-KOE-017-01 av 2. oktober 2026.'
    );
  });

  it('godtar en endringsordre som ikke omfatter noen KOE-sak, uten punktet om sakene', () => {
    const u = utstedelse(sett(kommando([]), new Map()), kontekst(), new Map(), KJERNE);
    if (!u.godtatt) throw new Error(u.avvisning.melding);
    expect((u.brev.data.brevtekst as { punkt: string }[]).map((a) => a.punkt)).toEqual([
      'endringen',
    ]);
  });

  // EO-U79: byggherren skriver følgene i beskrivelsen, og kommandoen har ikke noe eget felt for dem.
  it('godtar følgene for SHA skrevet i beskrivelsen, og avviser et eget felt for konsekvensene (EO-U79)', () => {
    const beskrivelse = 'Rømningsveien flyttes, og SHA-planen må oppdateres.';
    const k = kommando([], { beskrivelse });
    const u = utstedelse(sett(k, new Map()), kontekst(), new Map(), KJERNE);
    if (!u.godtatt) throw new Error(u.avvisning.melding);
    expect(u.brev.data.brevtekst).toMatchObject([
      { punkt: 'endringen', utdypning: beskrivelse, ledetekst: 'Beskrivelse av endringen' },
    ]);

    const medFeltet = { ...k, konsekvenser: { sha: true, kvalitet: false, annet: false } };
    expect(utstedelse(medFeltet, kontekst(), new Map(), KJERNE, { sendes: false })).toMatchObject({
      godtatt: false,
      feil: 'UGYLDIG_FORM',
    });
  });

  it('avviser et brev som ikke stemmer med det byggherren har sett (MM-U58)', () => {
    const k = {
      ...sett(kommando([]), new Map()),
      beskrivelse: 'En annen endring.',
    };
    const u = utstedelse(k, kontekst(), new Map(), KJERNE);
    expect(u).toMatchObject({ godtatt: false, avvisning: { regel: 'ANNEN_BREVTEKST' } });
  });
});

describe('A2 og A5: det som hindrer utstedelsen', () => {
  it('EO-U49 punkt 1: totalentreprenøren kan ikke utstede en endringsordre', () => {
    const u = utstedelse(kommando([]), kontekst('TE'), new Map(), KJERNE, { sendes: false });
    expect(u).toMatchObject({ godtatt: false, avvisning: { regel: 'FEIL_PART' } });
  });

  it('avviser samme sak to ganger og en tom beskrivelse', () => {
    const omfattet = lest(['koe-17', paaberopt(), { kode: 'koe', loepenummer: 17 }]);
    expect(
      utstedelse(kommando(['koe-17', 'koe-17']), kontekst(), omfattet, KJERNE, { sendes: false })
    ).toMatchObject({ godtatt: false, feil: 'UGYLDIG_FORM' });
    expect(
      utstedelse(kommando([], { beskrivelse: ' ' }), kontekst(), new Map(), KJERNE, {
        sendes: false,
      })
    ).toMatchObject({ godtatt: false, feil: 'UGYLDIG_FORM' });
  });

  it('EO-U49 punkt 7 og 8: en sak som alt inngår i en endringsordre, avvises og nevner den', () => {
    const koe = paaberopt();
    koe.journal.push(
      henvisningsrad(
        {
          sakId: koe.journal[0].sak_id,
          versjon: koe.journal.at(-1)!.versjon,
          eventId: randomUUID(),
          tidspunkt: new Date('2026-10-10T10:00:00Z'),
          aktoerId: 'bh',
          part: 'BH',
          teamId: null,
        },
        { art: 'inngaar_i_endringsordre', fraSak: 'eo-2', fraHendelse: randomUUID() },
        KJERNE
      )
    );
    const omfattet = lest(['koe-17', koe, { kode: 'koe', loepenummer: 17 }]);
    const u = utstedelse(kommando(['koe-17']), kontekst(), omfattet, KJERNE, {
      sendes: false,
      inngaarI: (id) => (id === 'eo-2' ? { kode: 'eo', loepenummer: 2 } : null),
    });
    expect(u).toMatchObject({
      godtatt: false,
      avvisning: {
        regel: 'INNGAAR_ALLEREDE_I_ENDRINGSORDRE',
        melding: expect.stringContaining('inngår alt i endringsordre EO-2'),
      },
    });
  });

  it('EO-U49 punkt 8, GR-U27: en sak der totalentreprenøren har trukket forholdet, avvises', () => {
    const koe = paaberopt();
    koe.send('TE', { type: 'trekk', spor: 'forhold' });
    const omfattet = lest(['koe-17', koe, { kode: 'koe', loepenummer: 17 }]);
    expect(
      utstedelse(kommando(['koe-17']), kontekst(), omfattet, KJERNE, { sendes: false })
    ).toMatchObject({ godtatt: false, avvisning: { regel: 'KRAV_TRUKKET' } });
  });

  it('MM-U2: en sak kjernen ikke forstår, avvises', () => {
    const koe = paaberopt();
    koe.journal.push({
      ...koe.journal.at(-1)!,
      event_id: randomUUID(),
      event_type: 'ukjent_type',
      versjon: 3,
    });
    const omfattet = lest(['koe-17', koe, { kode: 'koe', loepenummer: 17 }]);
    expect(
      utstedelse(kommando(['koe-17']), kontekst(), omfattet, KJERNE, { sendes: false })
    ).toMatchObject({ godtatt: false, avvisning: { regel: 'SAK_IKKE_FORSTAATT' } });
  });

  it('en sak uten påberopelse avvises', () => {
    const omfattet = lest(['koe-17', sak(), { kode: 'koe', loepenummer: 17 }]);
    expect(
      utstedelse(kommando(['koe-17']), kontekst(), omfattet, KJERNE, { sendes: false })
    ).toMatchObject({ godtatt: false, avvisning: { regel: 'PAABEROPELSE_IKKE_SENDT' } });
  });

  it('#3060: en påberopelse uten merking avvises med en kode, og brevet lages ikke (LV-U53)', () => {
    const koe = sak(undefined, undefined, null);
    koe.send('TE', PAABEROPELSE);
    const omfattet = lest(['koe-17', koe, { kode: 'koe', loepenummer: 17 }]);
    expect(
      utstedelse(kommando(['koe-17']), kontekst(), omfattet, KJERNE, { sendes: false })
    ).toMatchObject({
      godtatt: false,
      feil: 'REGELBRUDD',
      avvisning: { regel: 'BREVET_KAN_IKKE_OMTALES' },
    });
  });

  it('LV-U88 punkt 9: et krav uten merking avvises og nevnes, også når påberopelsen har den', () => {
    const koe = paaberopt();
    koe.endreForkortelse('');
    koe.send('TE', FRISTKRAV);
    const omfattet = lest(['koe-17', koe, { kode: 'koe', loepenummer: 17 }]);
    expect(
      utstedelse(
        kommando(['koe-17'], { avslag: [{ gjelder: koe.krav('frist') }] }),
        kontekst(),
        omfattet,
        KJERNE,
        { sendes: false }
      )
    ).toMatchObject({
      godtatt: false,
      feil: 'REGELBRUDD',
      avvisning: {
        regel: 'BREVET_KAN_IKKE_OMTALES',
        melding: expect.stringContaining('Brevet med fristkravet i sak KOE-17 har ingen merking'),
      },
    });
  });

  it('EO-U49 punkt 19 (EO-U47): en sak om svikt uten krav tas med, med den faste teksten og uten setningen om sporene', () => {
    const koe = sak();
    koe.send('TE', {
      ...PAABEROPELSE,
      innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
    });
    const omfattet = lest(['koe-17', koe, { kode: 'koe', loepenummer: 17 }]);
    const u = utstedelse(
      kommando(['koe-17'], { paalegger_endring: false }),
      kontekst(),
      omfattet,
      KJERNE,
      { sendes: false }
    );
    if (!u.godtatt) throw new Error(u.avvisning.melding);
    const tekst = JSON.stringify(u.brev.data);
    expect(tekst).toContain(
      'Endringsordren innebærer ikke at byggherren mener forholdet er en endring.'
    );
    expect(tekst).not.toContain('For dette forholdet gjelder endringsordren');
    expect(tekst).not.toContain('Byggherren er enig i forholdet');
  });
});

describe('A6, EO-U49 punkt 19: byggherren er enig i forholdet som ikke er besvart eller er avslått', () => {
  const enig = (s: Sak) => {
    const omfattet = lest(['koe-17', s, { kode: 'koe', loepenummer: 17 }]);
    const u = utstedelse(sett(kommando(['koe-17']), omfattet), kontekst(), omfattet, KJERNE);
    if (!u.godtatt) throw new Error(u.avvisning.melding);
    return (u.brev.data.brevtekst as { laast: string }[])[1].laast.includes(
      'Byggherren er enig i forholdet i sak KOE-17 («Endret fundamentering»), slik endringsordren beskriver og omfatter det.'
    );
  };

  it('sier det når forholdet ikke er besvart', () => expect(enig(paaberopt())).toBe(true));

  it('sier det når byggherren har avslått forholdet', () => {
    const s = paaberopt();
    forholdssvar(s, 'avslaatt');
    expect(enig(s)).toBe(true);
  });

  it('sier det ikke når byggherren har frafalt pålegget, også med en ny påberopelse som venter på svar (GR-U41 punkt 3)', () => {
    const s = paaberopt();
    forholdssvar(s, 'paalegg_frafalt');
    expect(enig(s)).toBe(false);
    s.send('TE', { ...PAABEROPELSE, utdypning: 'Ny versjon av påberopelsen.' });
    expect(s.u().spor.forhold.gjeldendeSvar).toBeNull();
    expect(enig(s)).toBe(false);
  });

  it('sier det ikke når byggherren har godkjent forholdet', () => {
    const s = paaberopt();
    forholdssvar(s, 'godkjent');
    expect(enig(s)).toBe(false);
  });

  it.each(['godkjent', 'avslaatt', 'paalegg_frafalt'] as const)(
    'sier det når byggherren har gjort innsigelsen etter punkt 32.2 gjeldende og subsidiært svart «%s», også når innsigelsen er godtatt (EO-U80, EO-U86)',
    (resultat) => {
      const s = paaberopt();
      forholdssvar(s, resultat, false);
      expect(enig(s), 'ikke godtatt').toBe(true);
      if (resultat === 'avslaatt') return;
      s.send('TE', {
        type: 'aksept',
        spor: 'forhold',
        svar: s.u().spor.forhold.gjeldendeSvar!.id,
        regelversjon: KJERNE.regler.versjon,
      });
      expect(enig(s), 'godtatt').toBe(true);
      s.send('TE', FRISTKRAV);
      const omfattet = lest(['koe-17', s, { kode: 'koe', loepenummer: 17 }]);
      const avslag = [{ gjelder: s.u().spor.frist.gjeldendeKrav!.id }];
      const u = utstedelse(kommando(['koe-17'], { avslag }), kontekst(), omfattet, KJERNE, {
        sendes: false,
      });
      expect(JSON.stringify(u), 'et nytt krav etter godtakelsen').toContain(
        'Byggherren er enig i forholdet i sak KOE-17'
      );
    }
  );

  it('sier det når en ny påberopelse venter på svar etter innsigelsen', () => {
    const s = paaberopt();
    forholdssvar(s, 'godkjent', false);
    s.send('TE', { ...PAABEROPELSE, utdypning: 'Ny versjon av påberopelsen.' });
    expect(enig(s)).toBe(true);
  });
});

describe('EO-saken i kjernen', () => {
  function eoSak(): Journalrad[] {
    const u = utstedelse(sett(kommando([]), new Map()), kontekst(), new Map(), KJERNE);
    if (!u.godtatt) throw new Error(u.avvisning.melding);
    return [u.opprettet, u.brev];
  }

  it('avviser handlingene i en KOE-sak i en EO-sak med FEIL_SAKSTYPE (EO-U49 punkt 1)', () => {
    const journal = eoSak();
    const k = { ...kontekst('TE'), sakskode: EO_3 };
    for (const kommandoen of [
      PAABEROPELSE,
      { type: 'innlegg', gjelder: journal[1].event_id, tittel: 'Innlegg', utdypning: 'Tekst.' },
    ])
      expect(vurder(kommandoen, k, journal, KJERNE, new Map())).toMatchObject({
        godtatt: false,
        avvisning: { regel: 'FEIL_SAKSTYPE' },
      });
  });

  it('MM-U2: en KOE-sak med en endringsordre i et brev er ikke forstått', () => {
    const [, brev] = eoSak();
    const koe = paaberopt();
    const lestKoe = lesJournal(
      [...koe.journal, { ...brev, sak_id: koe.journal[0].sak_id, versjon: 3 }],
      KJERNE.leserformat
    );
    expect(utled(lestKoe, KJERNE.regler).forstaatt).toBe(false);
  });

  it('MM-U2: en EO-sak med en hendelse etter endringsordren er ikke forstått ennå', () => {
    const journal = eoSak();
    const koe = paaberopt();
    const fremmed = { ...koe.journal[1], sak_id: EO_SAK, versjon: 3 };
    expect(utledJournal([...journal, fremmed], KJERNE).forstaatt).toBe(false);
  });
});
