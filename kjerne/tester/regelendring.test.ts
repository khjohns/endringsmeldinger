import { virkningeneISvaret } from '../frosset/byggeklosser.ts';
import { describe, expect, it } from 'vitest';
import type { Journalrad } from '../typer.ts';
import { utledJournal } from '../kommandoer/skriving.ts';
import { visning } from '../utledning/visning.ts';
import { KJERNE } from '../versjon.ts';
import { minnebane } from './bane.ts';
import { bygg, minnet } from './baner.ts';
import { regelendringen } from './regelendring.ts';

regelendringen(minnet);

/**
 * Et fristsvar frosset med en eldre regel, der innsigelsen etter punkt 33.4 ikke hadde virkning. Raden er
 * skrevet om, fordi ingen regel i `Regelsett` lenger endrer virkningen av et svar (VS-U167).
 */
describe('et fristsvar der dagens regler gir en annen virkning enn brevet (MM-U9)', () => {
  type Frosset = {
    standpunkter: { id: string }[];
    beslutningsgrunnlag: Record<string, unknown>;
  };

  async function sakene() {
    const bane = minnebane();
    const k = await bygg(bane, [
      'godkjent_forhold',
      { handling: 'krav', spor: 'frist', dager: 20 },
      {
        handling: 'brev',
        svar: [
          {
            spor: 'frist',
            navn: 'S-f1',
            varsel_i_tide: false,
            spesifisering_i_tide: true,
            hindring: true,
            dager: 10,
          },
        ],
      },
    ]);
    const slikDetErSendt = await bane.journal();
    const medEldreRegel: Journalrad[] = structuredClone(slikDetErSendt);
    const svar = (medEldreRegel.at(-1)!.data as unknown as { svar: Frosset[] }).svar[0]!;
    const [varselet, ...resten] = svar.standpunkter.map((s) => s.id);
    expect(svar).not.toHaveProperty('utregning');
    Object.assign(svar.beslutningsgrunnlag, {
      regelversjon: KJERNE.regler.versjon - 1,
      virkninger: resten.map((standpunkt) => ({ standpunkt, lag: 1 })),
      uten_virkning: [varselet],
    });
    return { svarId: k.navn.id('S-f1'), slikDetErSendt, medEldreRegel };
  }

  it('beholder virkningen brevet hadde, og viser forskjellen som en merknad', async () => {
    const { svarId, slikDetErSendt, medEldreRegel } = await sakene();
    const lest = (journal: Journalrad[]) => {
      const u = utledJournal(journal, KJERNE);
      expect(u.forstaatt, JSON.stringify(u.begrensninger)).toBe(true);
      const beregning = u.svar[svarId]!;
      expect(beregning.virkninger).toEqual(virkningeneISvaret(beregning.svar));
      return {
        frister: beregning.svar.utregning.frister,
        virkninger: Object.fromEntries(
          virkningeneISvaret(beregning.svar).map((p) => [p.art, p.virkning])
        ),
        etiketter: visning(u, KJERNE.regler).spor.frist.etiketter,
      };
    };
    const eldre = lest(medEldreRegel);
    expect(eldre.frister).toMatchObject([{ godkjent_dager: 10, innsigelser: [] }]);
    expect(eldre.virkninger).toMatchObject({ rettidighet: 'uten_virkning', dager: 1 });
    expect(eldre.etiketter).toContain('regel_endret_etter_brevet');
    // Kontrollsak: brevet frosset med dagens regler har ingen merknad.
    const naa = lest(slikDetErSendt);
    expect(naa.frister).toMatchObject([{ godkjent_dager: 0, subsidiaert_godkjent_dager: 10 }]);
    expect(naa.virkninger).toMatchObject({ rettidighet: 1, dager: 2 });
    expect(naa.etiketter).not.toContain('regel_endret_etter_brevet');
  });
});
