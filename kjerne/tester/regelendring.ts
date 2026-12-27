/**
 * Regelendringen (#304, steg 4; forløp C og E2-3): samme historiske journal
 * lest med regelversjon n og n+1, uten nye hendelser. I n+1 gjelder § 34.1.2
 * ikke svikt; endringen er en kontrollert endring i prøven, ikke et vedtak.
 *
 * - Frosset innhold står: beslutningsgrunnlaget, enighetsgrunnlaget og de
 *   lagrede radene (MM-U3 (opphevet av MM-U50), V-B13-REGELVERSJON, 2.7 regel 4).
 * - Et sendt brev beholder virkningen det hadde da det ble sendt. Dagens regler
 *   vises bare som en merknad i visningen (MM-U9).
 * - TE kan godta svaret slik brevet uttrykte det, også etter regelendringen;
 *   enigheten får brevets standpunkter og regelversjon (MM-U9, MM-U3).
 * - Sakene som endres, listes før utrulling, og bufrede resultater fra n
 *   brukes ikke (B-13, 2.7 regel 2).
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Journalrad, Standpunktsvirkning } from '../typer.ts';
import { virkninger } from '../frosset/standpunkt.ts';
import { paaberopelseFor } from '../utledning/predikater.ts';
import { KJERNE } from '../versjon.ts';
import { utledJournal } from '../kommandoer/skriving.ts';
import type { Utledning } from '../utledning/typer.ts';
import { visning } from '../utledning/visning.ts';
import { endredeSaker, lesSak } from '../utledning/buffer.ts';
import type { Bane } from './bane.ts';
import { bygg, type Baner } from './baner.ts';
import { NESTE_REGLER } from './klient.ts';
import { medRegler, type Kjoering } from './kjoerer.ts';

const N1 = medRegler(NESTE_REGLER);

const frosset = (u: Utledning) => ({
  beslutningsgrunnlag: Object.values(u.svar).map((s) => s.svar.beslutningsgrunnlag),
  enighetsgrunnlag: Object.values(u.spor).map(
    (s) => s.enighet && { grunnlag: s.enighet.grunnlag, holder: s.enighet.holder }
  ),
});

/** Suiten kjøres i minnet her og mot testbasen i `sprakprove/kjernelagring/`. */
export function regelendringen(lagBaner: () => Baner): void {
  describe(`regelendringen ${lagBaner().navn}`, () => {
    const baner = lagBaner();
    const saker: Record<string, { bane: Bane; k: Kjoering; journal: Journalrad[] }> = {};

    beforeAll(async () => {
      await baner.start();
      // Journalen skrevet med regelversjon n.
      const lag = async (navn: string, steg: Parameters<typeof bygg>[1]) => {
        const bane = await baner.bane();
        const k = await bygg(bane, steg);
        saker[navn] = { bane, k, journal: await bane.journal() };
      };
      // Byggherren mener at varselet etter § 34.1.2 kom for sent.
      const medInnsigelse = (hovedkategori: string, underkategori: string) => [
        { handling: 'krav', spor: 'forhold', hovedkategori, underkategori },
        { handling: 'krav', spor: 'vederlag', belop: 100000 },
        {
          handling: 'brev',
          navn: 'D3',
          svar: [
            { spor: 'forhold', resultat: 'godkjent' },
            {
              spor: 'vederlag',
              navn: 'S-v1',
              vurdering: 'delvis',
              godkjent_belop: 60000,
              varslet_i_tide: false,
            },
          ],
        },
      ];
      const svikt = medInnsigelse('svikt', 'medvirkning');
      await lag('ikke godtatt', svikt);
      await lag('til revisjon', svikt);
      await lag('godtatt', [...svikt, { handling: 'aksept', spor: 'vederlag' }]);
      await lag('godtatt innsigelse mot forholdet', [
        'krav_samord',
        {
          handling: 'brev',
          svar: [{ spor: 'forhold', resultat: 'godkjent', varslet_i_tide: false }],
        },
        { handling: 'aksept', spor: 'forhold' },
      ]);
      await lag('utenfor endringen', medInnsigelse('andre_forhold', 'skade_fra_byggherren'));
      await lag('enighet om beløpet', ['forlop_a']);
      for (const s of Object.values(saker))
        await lesSak(s.bane.sakId, s.journal, baner.buffer(), KJERNE);
    });
    afterAll(() => baner.stopp());

    it('lar beslutningsgrunnlag, enighetsgrunnlag og lagrede rader stå', async () => {
      for (const [navn, s] of Object.entries(saker)) {
        const n = utledJournal(s.journal, KJERNE);
        const n1 = utledJournal(s.journal, N1);
        if (!n.forstaatt || !n1.forstaatt)
          throw new Error(`Forutsetning: ${navn} er ikke forstått`);
        expect(frosset(n1), navn).toEqual(frosset(n));
        expect(await s.bane.journal(), navn).toEqual(s.journal);
      }
      const godtatt = utledJournal(saker['godtatt'].journal, N1);
      expect(godtatt.spor.vederlag.enighet?.grunnlag.regelversjon).toBe(KJERNE.regler.versjon);
      // HF-U35 punkt 10: svaret godkjenner forholdet subsidiært, så saken lukkes ikke.
      const forholdet = utledJournal(saker['godtatt innsigelse mot forholdet'].journal, N1);
      expect(forholdet.spor.forhold.enighet?.grunnlag.regelversjon).toBe(KJERNE.regler.versjon);
      expect(forholdet.preklusjonGodtatt).toBe(true);
      expect(forholdet.forholdAvvist).toBe(false);
    });

    it('lar brevet beholde virkningen og viser regelendringen bare som merknad', () => {
      const svarId = saker['ikke godtatt'].k.navn.id('S-v1');
      const n = utledJournal(saker['ikke godtatt'].journal, KJERNE);
      const n1 = utledJournal(saker['ikke godtatt'].journal, N1);
      expect(n1.svar[svarId]).toEqual(n.svar[svarId]);
      expect(
        Object.fromEntries(n1.svar[svarId].virkninger.map((p) => [p.art, p.virkning]))
      ).toMatchObject({ rettidighet: 1, beloep: 2 });
      expect(visning(n, KJERNE.regler).spor.vederlag.etiketter).not.toContain(
        'regel_endret_etter_brevet'
      );
      // VS-U167: innsigelsen kan stå også når varsel ikke kreves.
      expect(visning(n1, N1.regler).spor.vederlag.etiketter).not.toContain(
        'regel_endret_etter_brevet'
      );
      expect(visning(n1, N1.regler).spor.vederlag.etiketter).toContain('varsel_kreves_ikke');
      // Kontrollsak: svaret i en kategori endringen ikke rører, får ingen merknad.
      const kontroll = utledJournal(saker['utenfor endringen'].journal, N1);
      expect(visning(kontroll, N1.regler).spor.vederlag.etiketter).not.toContain(
        'regel_endret_etter_brevet'
      );
    });

    /**
     * HF-U5: oppfordringen gjelder bare en revisjon i TEs favør. Etter dagens regler kan
     * en regelendring bare ta virkningen fra et standpunkt, ikke gi et standpunkt uten
     * virkning en virkning. Gjør en regelendring det motsatte mulig, feiler testen, og
     * hva visningen da skal si, avgjøres i vedtaket om den endringen (MM-U16 (opphevet av MM-U50)).
     */
    it('oppfordrer bare til en revisjon i TEs favør, og den revisjonen godtas (HF-U5, MM-U9)', async () => {
      const s = saker['til revisjon'];
      const n1 = utledJournal(s.journal, N1);
      const g = n1.spor.vederlag.gjeldendeSvar!;
      // VS-U167: innsigelsen kan stå også når varsel ikke kreves.
      expect(visning(n1, N1.regler).spor.vederlag.etiketter).not.toContain(
        'regel_endret_etter_brevet'
      );
      expect(visning(n1, N1.regler).spor.vederlag.etiketter).toContain('varsel_kreves_ikke');
      const medVirkning = (v: Standpunktsvirkning[]) =>
        v.filter((p) => p.virkning !== 'uten_virkning').map((p) => p.standpunkt);
      const naa = medVirkning(virkninger(g, paaberopelseFor(g, n1), N1.regler, 0, []));
      expect(naa.every((id) => medVirkning(n1.svar[g.id].virkninger).includes(id))).toBe(true);
      s.k.kjerne = N1;
      const revidert = await s.k.send({
        handling: 'revisjon',
        spor: 'vederlag',
        vurdering: 'delvis',
        godkjent_belop: 60000,
        varslet_i_tide: true,
        klientregler: 'n+1',
      });
      expect(revidert?.godtatt ? 'godtatt' : revidert?.avvisning.regel).toBe('godtatt');
      const u = await s.k.utledning();
      const aksept = await s.k.send({ handling: 'aksept', spor: 'vederlag', klientregler: 'n+1' });
      expect(aksept?.godtatt).toBe(true);
      expect((await s.k.utledning()).spor.vederlag.enighet?.grunnlag.utfall.beloep).toBe(60000);
      expect(visning(u, N1.regler).spor.vederlag.etiketter).not.toContain(
        'regel_endret_etter_brevet'
      );
    });

    it('godtar en aksept av svaret slik brevet uttrykte det, etter regelendringen', async () => {
      const s = saker['ikke godtatt'];
      s.k.kjerne = N1;
      const godtatt = await s.k.send({ handling: 'aksept', spor: 'vederlag', klientregler: 'n+1' });
      expect(godtatt?.godtatt ? 'godtatt' : godtatt?.avvisning.regel).toBe('godtatt');
      const u = await s.k.utledning();
      expect(u.spor.vederlag.enighet?.grunnlag.regelversjon).toBe(KJERNE.regler.versjon);
      expect(u.spor.vederlag.enighet?.grunnlag.utfall).toMatchObject({ beloep: 0 });
    });

    it('lister sakene som endres før utrulling, og bygger bufferen på nytt (E2-3)', async () => {
      const journaler = new Map(Object.values(saker).map((s) => [s.bane.sakId, s.journal]));
      const navn = new Map(Object.entries(saker).map(([n, s]) => [s.bane.sakId, n]));
      expect(
        endredeSaker(journaler, KJERNE, N1)
          .map((id) => navn.get(id))
          .sort()
      ).toEqual(['godtatt', 'ikke godtatt', 'til revisjon']);
      const s = saker['enighet om beløpet'];
      expect((await lesSak(s.bane.sakId, s.journal, baner.buffer(), KJERNE)).kilde).toBe('buffer');
      expect((await lesSak(s.bane.sakId, s.journal, baner.buffer(), N1)).kilde).toBe('utledet');
      expect((await lesSak(s.bane.sakId, s.journal, baner.buffer(), N1)).kilde).toBe('buffer');
    });
  });
}
