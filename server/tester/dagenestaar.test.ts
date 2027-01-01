/**
 * Brevene som ikke tar `koe_api.laas_godkjenningene`, endrer ikke dagene fullmakten i en annen sak regnes
 * av (GFK-U29 punkt 7 og 8, #3635). Prøvd på hver kommando i bevis-sakene.
 */
import { describe, expect, it, vi } from 'vitest';
import type { Kommando } from '../../kjerne/kommandoer/kommando.ts';
import type { Utfall } from '../../kjerne/kommandoer/skriving.ts';
import { utledJournal } from '../../kjerne/sakstyper/register.ts';
import { forlengelseneISakene } from '../../kjerne/utledning/forlengelsene.ts';
import { minnebane, type Bane } from '../../kjerne/tester/bane.ts';
import { kjoerbare, kjoerBrukerforloep, sakskodeFra } from '../../kjerne/tester/brukerforloep.ts';
import { kjoer, Kjoering, MAALMODELL } from '../../kjerne/tester/kjoerer.ts';
import type { Journalrad } from '../../kjerne/typer.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { dageneStaar, UTEN_VIRKNING_FOR_DAGENE } from '../forlengelser.ts';

type Vurder = (...a: unknown[]) => Promise<{ kommando: Kommando; utfall: Utfall }>;

/** Dagene i saken, eller `null` når kjernen ikke forstår den. */
function dagene(journal: Journalrad[]) {
  const u = utledJournal(journal, KJERNE);
  return u.forstaatt ? forlengelseneISakene([{ sakId: journal[0]!.sak_id, u }]) : null;
}

describe('kommandoene som ikke venter på godkjenningene (#3635)', () => {
  it('endrer ikke dagene i noen av bevis-sakene og brukerforløpene', async () => {
    const proevd = new Set<Kommando['type']>();
    const endret = new Set<Kommando['type']>();
    const vurdert = vi.spyOn(Kjoering.prototype as unknown as { vurder: Vurder }, 'vurder');
    /** Sammenligner dagene før og etter hver rad en kommando i forløpet ga. */
    async function proev(id: string, forloep: () => Promise<Bane[]>) {
      vurdert.mockClear();
      const saker = await forloep();
      const kommandoene = new Map<string, Kommando>();
      for (const r of vurdert.mock.settledResults)
        if (r.type === 'fulfilled' && r.value.utfall.godtatt)
          for (const h of r.value.utfall.hendelser) kommandoene.set(h.event_id, r.value.kommando);
      for (const sak of saker) {
        const journal = await sak.journal();
        for (const [i, rad] of journal.entries()) {
          const kommando = kommandoene.get(rad.event_id);
          if (!kommando || i === 0) continue;
          const [foer, etter] = [journal.slice(0, i), journal.slice(0, i + 1)].map(dagene);
          if (JSON.stringify(foer) !== JSON.stringify(etter)) endret.add(kommando.type);
          if (!dageneStaar(kommando)) continue;
          proevd.add(kommando.type);
          expect(etter, `${id}: ${kommando.type}`).toEqual(foer);
        }
      }
    }
    try {
      for (const forloep of MAALMODELL.forlop)
        await proev(forloep.id, async () => {
          const bane = minnebane();
          const saker = (forloep.saker ?? []).map(({ kode, tittel }) => {
            const sakskode = sakskodeFra(kode);
            return minnebane({ sakstittel: tittel, sakskode, tom: sakskode.kode === 'eo' });
          });
          await kjoer(forloep, bane, { saker, kontroller: false });
          return [bane, ...saker];
        });
      for (const b of kjoerbare())
        await proev(b.id, async () => [...(await kjoerBrukerforloep(b)).k.saker.values()]);
    } finally {
      vurdert.mockRestore();
    }
    // Hver type som slipper å vente, er prøvd, og sammenligningen ser et brev som endrer dagene.
    expect([...proevd].sort()).toEqual([...UTEN_VIRKNING_FOR_DAGENE, 'krav'].sort());
    expect([...endret].sort()).toEqual(['aksept', 'brev', 'revisjon']);
  });

  it.each([
    [{ type: 'krav', spor: 'frist' }],
    [{ type: 'krav', spor: 'forhold' }],
    [{ type: 'krav' }],
    [{ type: 'aksept', spor: 'frist' }],
    [{ type: 'aksept', spor: 'forhold' }],
    [{ type: 'trekk', spor: 'frist' }],
    [{ type: 'brev' }],
    [{ type: 'revisjon' }],
    [{ type: 'bytte_av_varsel' }],
    [{ type: 'en_ny_type' }],
    [{}],
    [null],
    ['innlegg'],
  ])('%j venter på godkjenningene', (kommando) => {
    expect(dageneStaar(kommando)).toBe(false);
  });
});
