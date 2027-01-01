/**
 * En sak som bestrider en endringsordre uten pålegg, regnes som sakene den endringsordren gjaldt (EO-U87,
 * #3699). Kjeden er bevis-saken F-3699-1: EO-1 gjelder svikt, har ikke noe pålegg og gir 150 000 kr. KOE-18
 * bestrider beløpet og krever 200 000 kr, og EO-2 gjør opp KOE-18. KOE-19 bestrider EO-2, og EO-3 gjør opp KOE-19.
 */

import { describe, expect, it } from 'vitest';
import { lesJournal } from '../format/leser.ts';
import { utled } from '../sakstyper/register.ts';
import type { Journalrad } from '../typer.ts';
import { gjortOpp } from '../utledning/bestridelsen.ts';
import { enighetensVirkning } from '../utledning/predikater.ts';
import { KJERNE } from '../versjon.ts';
import { minnebane } from './bane.ts';
import { sakskodeFra } from './brukerforloep.ts';
import { Forutsetning, kjoer, MAALMODELL, type Forloep } from './kjoerer.ts';

type Steg = Forloep['steg'][number];

const KJEDEN = MAALMODELL.forlop.find((f) => f.id === 'F-3699-1')!;
const [
  SVIKTEN,
  SVIKTKRAVET,
  EO_1,
  KOE_18,
  KRAVET_I_18,
  SVARET_I_18,
  EO_2,
  KOE_19,
  KRAVET_I_19,
  EO_3,
] = KJEDEN.steg;
const EN_ENDRING: Steg = {
  handling: 'krav',
  sak: 'KOE-20',
  spor: 'forhold',
  navn: 'K20-g',
  underkategori: 'irregulaer_endring',
};
const uten = (steg: Steg): Steg => ({ ...steg, paalegger_endring: undefined });

/** Journalene etter sakskoden når stegene er sendt. */
async function etter(...steg: Steg[]): Promise<Map<string, Journalrad[]>> {
  const bane = minnebane();
  const saker = KJEDEN.saker!.map(({ kode, tittel }) => {
    const sakskode = sakskodeFra(kode);
    return minnebane({ sakstittel: tittel, sakskode, tom: sakskode.kode === 'eo' });
  });
  const avvist = await kjoer({ ...KJEDEN, steg, kontroller: [] }, bane, { saker }).then(
    () => null,
    (feil) => {
      if (feil instanceof Forutsetning && feil.message.includes('(utstede_endringsordre) avvist'))
        return feil.message;
      throw feil;
    }
  );
  expect(avvist, 'kjernen godtar endringsordrene').toBeNull();
  return new Map(
    await Promise.all(
      KJEDEN.saker!.map(async ({ kode }, i) => [kode, await saker[i].journal()] as const)
    )
  );
}

const utledet = (journal: Journalrad[]) =>
  utled(lesJournal(journal, KJERNE.leserformat), KJERNE.regler);
const brevet = (journal: Journalrad[]) =>
  (journal.at(-1)!.data.brevtekst as { laast: string }[]).map((a) => a.laast).join('\n');
const bestridelsen = (journal: Journalrad[]) =>
  journal
    .flatMap((r) => (r.data.utsagn ?? []) as { art: string; uten_paalegg?: true }[])
    .find((u) => u.art === 'bestridelse_av_utsagn')!;

const TIL_KRAVET = [SVIKTEN, SVIKTKRAVET, EO_1, KOE_18, KRAVET_I_18];
const PAALEGGET = 'Byggherren pålegger totalentreprenøren endringen';
const FAST_TEKST = (sak: string, eo = 'EO-1') =>
  `I sak ${sak} («Saken ${sak}») påberoper totalentreprenøren endringsordre ${eo}. For dette forholdet gjelder endringsordren vederlagsjustering. Endringsordren innebærer ikke at byggherren mener forholdet er en endring.`;
const ENIG = 'Byggherren er enig i forholdet';

describe('en sak som bestrider en endringsordre uten pålegg (EO-U87)', () => {
  it('brevet i EO-2 har ikke noe pålegg og har den faste teksten om KOE-18', async () => {
    const brev = brevet((await etter(...TIL_KRAVET, EO_2)).get('EO-2')!);
    expect(brev).not.toContain(PAALEGGET);
    expect(brev).toContain(FAST_TEKST('KOE-18'));
    expect(brev).not.toContain(ENIG);
  });

  it('brevet nevner vederlagsjusteringen også når posten erstatter utsagnet og KOE-18 ikke har noe krav (EO-U49 punkt 19 og 39)', async () => {
    const utenKrav = {
      ...EO_2,
      poster: (EO_2.poster as object[]).map((p) => ({ ...p, gjelder: [], omtale: 'Ventingen.' })),
    } as Steg;
    const brev = brevet((await etter(SVIKTEN, SVIKTKRAVET, EO_1, KOE_18, utenKrav)).get('EO-2')!);
    expect(brev).toContain(FAST_TEKST('KOE-18'));
  });

  it('enigheten i KOE-18 er fortsatt betinget når EO-2 er sendt', async () => {
    const foer = utledet((await etter(...TIL_KRAVET, SVARET_I_18)).get('KOE-18')!);
    expect(enighetensVirkning(foer, 'vederlag')).toBe('betinget');
    const u = utledet((await etter(...TIL_KRAVET, SVARET_I_18, EO_2)).get('KOE-18')!);
    expect(u.inngaarIEndringsordre).not.toBeNull();
    expect(enighetensVirkning(u, 'vederlag')).toBe('betinget');
  });

  it('i tredje ledd har heller ikke EO-3 noe pålegg, og KOE-19 får den faste teksten', async () => {
    const j = await etter(...TIL_KRAVET, EO_2, KOE_19, KRAVET_I_19, EO_3);
    expect(bestridelsen(j.get('KOE-19')!)).toMatchObject({ uten_paalegg: true });
    const brev = brevet(j.get('EO-3')!);
    expect(brev).not.toContain(PAALEGGET);
    expect(brev).toContain(FAST_TEKST('KOE-19', 'EO-2'));
  });

  it('omfatter EO-2 også en sak om en endring, har brevet pålegget, og KOE-18 får den faste teksten', async () => {
    const begge = { ...uten(EO_2), omfatter: ['KOE-18', 'KOE-20'] } as Steg;
    const brev = brevet((await etter(...TIL_KRAVET, EN_ENDRING, begge)).get('EO-2')!);
    expect(brev).toContain(PAALEGGET);
    expect(brev).toContain(FAST_TEKST('KOE-18'));
    expect(brev).toContain(`${ENIG} i sak KOE-20`);
  });

  it('hadde EO-1 et pålegg, har EO-2 pålegget og enigheten om forholdet, og enigheten i KOE-18 er ikke lenger betinget', async () => {
    const medPaalegg = { ...EO_1, paalegger_endring: true } as Steg;
    const j = await etter(
      SVIKTEN,
      SVIKTKRAVET,
      medPaalegg,
      KOE_18,
      KRAVET_I_18,
      SVARET_I_18,
      uten(EO_2)
    );
    expect(bestridelsen(j.get('KOE-18')!)).not.toHaveProperty('uten_paalegg');
    const brev = brevet(j.get('EO-2')!);
    expect(brev).toContain(PAALEGGET);
    expect(brev).toContain(`${ENIG} i sak KOE-18`);
    expect(enighetensVirkning(utledet(j.get('KOE-18')!), 'vederlag')).toBe('virksom');
  });

  it('er avslaget i KOE-18 godtatt med vilkår om forholdet, har EO-2 gjort opp utsagnet, og det kan ikke bestrides igjen (EO-U49 punkt 40)', async () => {
    const avslaget = {
      ...SVARET_I_18,
      svar: [{ spor: 'vederlag', navn: 'S18-v', vurdering: 'avslaatt' }],
    } as Steg;
    const j = await etter(
      SVIKTEN,
      SVIKTKRAVET,
      { ...EO_1, paalegger_endring: true } as Steg,
      KOE_18,
      KRAVET_I_18,
      avslaget,
      { handling: 'aksept', sak: 'KOE-18', spor: 'vederlag', svar: 'S18-v' } as Steg,
      uten(EO_2)
    );
    const u = utledet(j.get('KOE-18')!);
    expect(u.spor.vederlag.enighet, 'forutsetning: avslaget er godtatt').not.toBeNull();
    expect(gjortOpp(u)).toHaveLength(1);
    expect(u.avklartVedEndringsordren).toBe(true);
  });
});
