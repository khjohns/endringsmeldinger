/**
 * Kjøreren med flere saker i samme prosjekt (#3057): steg og kontroller med `sak`, og
 * utstedelsen av endringsordren som et steg som skrives i journalen, med forløpet BF-06B.
 */

import { describe, expect, it } from 'vitest';
import { finn, kjoerBrukerforloep, startjournal, type Brukerforloep } from './brukerforloep.ts';
import { minnebane } from './bane.ts';
import { Forutsetning, type Kjoering } from './kjoerer.ts';
import type { Handling } from './klient.ts';

const BF06B = () => structuredClone(finn('BF-06B'));
const utstedelsen = (b: Brukerforloep): Handling =>
  b.steg!.find((h) => h.handling === 'utstede_endringsordre')!;

const journalene = async (k: Kjoering) =>
  Object.fromEntries(
    await Promise.all([...k.saker].map(async ([kode, bane]) => [kode, await bane.journal()]))
  );

describe('kjøreren med flere saker (#3057)', () => {
  // Formen er den serveren skriver (`utstedEndringsordre` i `server/saker.ts`): `sak_opprettet`
  // og brevet i EO-saken, og en henvisningsrad i hver sak endringsordren omfatter (EO-U49 punkt 5).
  it('utstedelsen skriver EO-saken og en henvisning til brevet i hver sak den omfatter', async () => {
    const { k } = await kjoerBrukerforloep(BF06B());
    const eo = await k.sak('EO-14').journal();
    expect(eo.map((r) => r.event_type)).toEqual(['sak_opprettet', 'dokument_registrert']);
    expect(eo[0].data.sakstype).toBe('endringsordre');
    for (const kode of ['KOE-17', 'KOE-18', 'KOE-21']) {
      const siste = (await k.sak(kode).journal()).at(-1)!;
      expect(siste.event_type).toBe('henvisning_fra_sak');
      expect(siste.data).toEqual({
        art: 'inngaar_i_endringsordre',
        fra_sak: k.sak('EO-14').sakId,
        fra_hendelse: eo[1].event_id,
      });
    }
  });

  it('postene får etikettene til kravene som ID-er, og brevet etiketten i steget', async () => {
    const { k } = await kjoerBrukerforloep(BF06B());
    const brevet = (await k.sak('EO-14').journal())[1];
    expect(k.navn.id('EO')).toBe(brevet.event_id);
    const post = (brevet.data.utsagn as { art: string; gjelder?: string[] }[]).find(
      (x) => x.art === 'post'
    )!;
    expect(k.navn.navngi(post.gjelder)).toEqual(['K17-f', 'K18-f', 'K21-f']);
  });

  // EO-U49 punkt 69: hvert gjeldende krav inngår i en post eller avslås.
  it('en endringsordre uten valg for fristkravene avvises, og ingen sak endres', async () => {
    const b = BF06B();
    const uten = { ...utstedelsen(b) };
    delete uten.poster;
    b.kontrollpunkter = [];
    b.steg = b.steg!.slice(0, -1);
    const { k } = await kjoerBrukerforloep(b);
    const foer = await journalene(k);
    const avvist = await k.send(uten);
    expect(avvist?.godtatt).toBe(false);
    expect(!avvist?.godtatt && avvist?.avvisning.regel).toBe('KRAV_UTEN_VALG');
    expect(await journalene(k)).toEqual(foer);
  });

  // EO-U49 punkt 7: en KOE-sak inngår i høyst én endringsordre.
  it('en ny endringsordre for en sak som alt inngår i EO-14, avvises', async () => {
    const b = BF06B();
    b.saker!.push({ kode: 'EO-15', tittel: 'Endringsordren for KOE-18' });
    b.kontrollpunkter = [];
    const { k } = await kjoerBrukerforloep(b);
    const foer = await journalene(k);
    const u = await k.send({
      handling: 'utstede_endringsordre',
      sak: 'EO-15',
      sakstittel: 'Endringsordren for KOE-18',
      omfatter: ['KOE-18'],
      beskrivelse: 'Sjakten for heis B flyttes.',
      avslag: [{ gjelder: 'K18-f' }],
    });
    expect(u?.godtatt).toBe(false);
    expect(await journalene(k)).toEqual(foer);
  });

  it('en kontroll med `sak` leser den saken, og forløpets egen sak ellers', async () => {
    const b = BF06B();
    b.kontrollpunkter = [];
    const { k } = await kjoerBrukerforloep(b);
    expect((await k.iSak('KOE-18', () => k.utledning())).inngaarIEndringsordre).not.toBeNull();
    expect(k.bane).toBe(k.sak('KOE-17'));
  });

  it('et steg i en sak kjøringen ikke har, stopper kjøringen', async () => {
    const b = BF06B();
    b.steg![0] = { ...b.steg![0], sak: 'KOE-99' };
    await expect(kjoerBrukerforloep(b)).rejects.toThrow(Forutsetning);
  });

  it('et forløp med flere saker kjøres ikke mot en bane utenfra', async () => {
    await expect(kjoerBrukerforloep(BF06B(), { bane: minnebane() })).rejects.toThrow(
      /kjøres bare i minnet/
    );
  });

  it('startjournalen har de andre sakene og versjonen deres ved hvert kontrollpunkt', async () => {
    const s = await startjournal(finn('BF-06B'));
    expect(s.saker!.map((x) => x.kode)).toEqual(['KOE-18', 'KOE-21', 'EO-14']);
    expect(s.kontrollpunkter.map((p) => p.saker)).toEqual([
      { 'KOE-18': 4, 'KOE-21': 4, 'EO-14': 0 },
      { 'KOE-18': 5, 'KOE-21': 5, 'EO-14': 2 },
    ]);
  });
});
