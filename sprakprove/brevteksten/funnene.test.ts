/**
 * Forløpene der brevet er feil i dag (#3486). Hver test sier det riktige resultatet, og `it.fails` er
 * grønn så lenge brevet er feil. Forløpene går gjennom samme kommandosti som løsningen.
 */
import { describe, expect, it } from 'vitest';
import { minnebane } from '../../kjerne/tester/bane.ts';
import {
  type Data,
  FRIST_FULLT,
  FRISTKRAV,
  PAABEROPELSE,
  sak,
  tilbud,
  utenFelt,
} from '../../kjerne/tester/brevsak.ts';
import { sakskodeFra } from '../../kjerne/tester/brukerforloep.ts';
import { kjoer, MAALMODELL, type Forloep } from '../../kjerne/tester/kjoerer.ts';
import { P1 } from '../../kjerne/tester/klient.ts';
import {
  aksept,
  brev,
  brevet,
  dager,
  FORESPORSEL,
  lagtTil,
  paaForholdet,
  paaKravet,
  proev,
} from './oppsett.ts';

const DELVIS = P1({ vurdering: 'delvis', godkjent_beloep: 20000, aksepterer: true }) as Data;
const KRAVET = { type: 'krav', spor: 'vederlag', innhold: tilbud(50000) };

describe('funn 1: forespørselen fastholder en innsigelse mot en påberopelse som er falt bort', () => {
  it.fails.each(['trekk', 'godtatt avslag'])('%s, bare brev fra løsningen', (hvordan) => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', brev(paaForholdet(s, 'avslaatt', false)));
    s.send('TE', hvordan === 'trekk' ? { type: 'trekk', spor: 'forhold' } : aksept(s, 'forhold'));
    s.send('TE', PAABEROPELSE);
    expect(proev(s, 'BH', FORESPORSEL)).not.toContain('fastholder innsigelsen');
  });
});

describe('funn 2: forespørselen leser innsigelsene i rekkefølgen brevene ble lagt til', () => {
  it.fails('innsigelsen er gitt opp, men brevet fastholder den', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const innsigelsen = lagtTil(brev(paaForholdet(s, 'avslaatt', false)), 3);
    const gittOpp = lagtTil(brev(paaForholdet(s, 'avslaatt', true)), 5);
    dager(s, 5);
    s.send('BH', gittOpp);
    s.send('BH', innsigelsen);
    expect(proev(s, 'BH', FORESPORSEL)).not.toContain('fastholder innsigelsen');
  });
  it.fails('innsigelsen står, men brevet nevner den ikke', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const iTide = lagtTil(brev(paaForholdet(s, 'avslaatt', true)), 3);
    dager(s, 3);
    s.send('BH', brev(paaForholdet(s, 'avslaatt', false)));
    s.send('BH', iTide);
    expect(proev(s, 'BH', FORESPORSEL)).toContain('fastholder innsigelsen');
  });
});

describe('funn 3: svaret på kravet mangler forutsetningen om innsigelsen', () => {
  it.fails('innsigelsen legges til etter et senere svar som ikke nevner varselet', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const innsigelsen = lagtTil(brev(paaForholdet(s, 'avslaatt', false)), 3);
    const tier = lagtTil(brev(paaForholdet(s, 'avslaatt', null)), 7);
    dager(s, 7);
    s.send('BH', tier);
    s.send('BH', innsigelsen);
    s.send('TE', KRAVET);
    expect(proev(s, 'BH', brev(paaKravet(s, 'vederlag', DELVIS)))).toContain(
      'innsigelsen om for sent varsel etter punkt 32.2'
    );
  });
});

describe('funn 4: aksepten mangler forbeholdet om forholdet (#3450)', () => {
  it.fails('svaret er gitt mens forholdet var avslått, og forholdet er påberopt på nytt', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', brev(paaForholdet(s, 'avslaatt')));
    dager(s, 1);
    s.send('TE', utenFelt(FRISTKRAV, 'varsel'));
    s.send('TE', lagtTil(aksept(s, 'forhold'), 4));
    s.send('BH', brev(paaKravet(s, 'frist', { ...FRIST_FULLT[0], dager: 10 })));
    const svaret = s.u().spor.frist.sisteSvar!.id;
    s.send('TE', PAABEROPELSE);
    expect(proev(s, 'TE', aksept(s, 'frist', svaret))).toContain(
      'ikke i byggherrens standpunkt til forholdet'
    );
  });
});

describe('funn 5: «mer enn før» teller bare posten som er bestridt', () => {
  it.fails('to poster gir dager for samme frist, og den ene bestrides', async () => {
    const post = (navn: string, antall: number) => ({
      spor: 'frist',
      gjelder: [],
      frister: [{ frist_id: 1, dager: antall }],
      omtale: `Arbeidet i ${navn}.`,
      navn,
    });
    const steg = [
      {
        handling: 'utstede_endringsordre',
        sak: 'EO-1',
        sakstittel: 'EO',
        omfatter: [],
        beskrivelse: 'Endringen.',
        poster: [post('F1', 20), post('F2', 5)],
      },
      {
        handling: 'krav',
        sak: 'KOE-2',
        spor: 'forhold',
        navn: 'g',
        underkategori: 'endringsordre',
        bestrider: { sak: 'EO-1', utsagn: ['F1'] },
      },
      {
        handling: 'krav',
        sak: 'KOE-2',
        navn: 'x',
        spor: 'frist',
        frister: [{ frist_id: 1, dager: 40 }],
      },
    ] as unknown as Forloep['steg'];
    const saker = ['EO-1', 'KOE-2'].map((kode) => ({ kode, tittel: `Saken ${kode}` }));
    const banene = saker.map(({ kode, tittel }) => {
      const sakskode = sakskodeFra(kode);
      return minnebane({ sakstittel: tittel, sakskode, tom: sakskode.kode === 'eo' });
    });
    const kjeden = MAALMODELL.forlop.find((x) => x.id === 'F-3175-1')!;
    await kjoer({ ...kjeden, saker, steg, kontroller: [] } as Forloep, minnebane(), {
      saker: banene,
      til: 3,
    });
    const teksten = (await banene[1]!.journal()).map(brevet).join('\n');
    // Kontrollsak: setningen står i brevet.
    if (!teksten.includes('Med kravet blir fristforlengelsen')) return;
    // Endringsordren ga 25 dager for fristen, og brevet navngir ikke posten forskjellen regnes fra.
    expect(teksten).not.toContain('blir fristforlengelsen 40 dager');
  });
});
