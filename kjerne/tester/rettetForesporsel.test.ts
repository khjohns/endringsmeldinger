/** #3629 C5. OV-U150 nr. 1–3, VS-U156, VS-U163 nr. 4–5 og VS-U167. */
import { expect, it } from 'vitest';
import { foresporsleneIVisningen } from '../spor/frist/visning.ts';
import type { Foresporselshenvisning as Valg } from '../typer.ts';
import { foresporselsvalg } from '../utledning/foresporsler.ts';
import { minnebane } from './bane.ts';
import type { Data } from './brevsak.ts';
import { Kjoering } from './kjoerer.ts';
import type { Handling } from './klient.ts';
import { tekst } from './omleggingsforloep.ts';
import { testklokke } from './testmiljoe.ts';

const gjelder = 'Når kan pelingen begynne?';
const nyere = 'Når kan pelingen i nord begynne?';

async function medKrav(te: 'dager' | 'begrunnelse' | 'uten henvisning') {
  const klokke = testklokke('2026-10-02T08:00:00Z');
  const bane = minnebane({ opprettet: '2026-10-01T08:00:00Z' });
  const k = new Kjoering(bane, undefined, { klokke });
  async function send(dag: string, h: Handling, valg?: (c: Data) => void) {
    klokke.flytt!(new Date(dag + 'T08:00:00Z'));
    const ut = await k.prov(h, valg);
    if (!ut.godtatt) expect.fail(JSON.stringify(ut.avvisning));
    await bane.skriv(ut.hendelser, (await bane.journal()).at(-1)!.versjon);
    const rad = ut.hendelser.at(-1)!;
    expect(rad.tidsstempel.slice(0, 10)).toBe(dag);
    return rad;
  }
  async function epost(dag: string, dato: string, gammel?: Valg): Promise<Valg> {
    const rad = await send(
      dag,
      { handling: 'brev', sendt: dato, korrespondansetype: 'e_post', svar: [] },
      (c) => {
        c.beskrivelse = gammel ? nyere : gjelder;
        c.innhold = [
          {
            avsender: 'BH',
            art: 'foresporsel',
            spor: 'frist',
            ...(gammel && { id: gammel.element }),
          },
        ];
        if (gammel) c.retter = gammel.hendelse;
      }
    );
    const element = (rad.data.innhold as { id: string }[])[0]!.id;
    if (gammel) expect(element).toBe(gammel.element);
    return { hendelse: rad.event_id, element, dato };
  }
  await send('2026-10-03', { handling: 'krav', spor: 'forhold', underkategori: 'endringsordre' });
  const e = await epost('2026-10-06', '2026-10-05');
  const begrunnelse =
    te === 'begrunnelse' &&
    (await send(
      '2026-10-10',
      {
        handling: 'foresporselssvar',
        svarer_paa: [],
        utdypning: 'Tegningene kommer først neste uke.',
      },
      (c) => {
        c.svarer_paa = [e];
      }
    ));
  const brev = await send(
    '2026-10-20',
    {
      handling: 'krav',
      spor: 'frist',
      dager: 14,
      utdypning: 'Tegningene forsinket pelingen med to uker.',
    },
    (c) => {
      if (te === 'dager') (c.innhold as Data).svarer_paa = [e];
    }
  );
  const [krav] = brev.data.krav as { id: string; frister: { id: string }[] }[];
  const svar = begrunnelse ? (begrunnelse.data.utsagn as { id: string }[])[0]!.id : krav!.id;
  async function innsigelse(valg: Valg, revisjon = false) {
    const s = {
      spor: 'frist',
      varsel_i_tide: true,
      hindring: true,
      spesifisering_i_tide: true,
      dager: 14,
    };
    const rad = await send(
      revisjon ? '2026-10-28' : '2026-10-25',
      revisjon ? { handling: 'revisjon', ...s } : { handling: 'brev', svar: [s] },
      (c) => {
        const p = (Array.isArray(c.svar) ? c.svar[0] : c.svar) as Data;
        Object.assign(p.vurderinger as Data, { foresporsel_svar_ok: false, foresporsler: [valg] });
        p.resultat = {
          frister: [{ gjelder: krav!.frister[0]!.id, resultat: 'avslaatt', godkjent_dager: 0 }],
        };
      }
    );
    expect(tekst(rad)).toContain('33.6.2');
    const u = await k.utledning();
    expect(u.begrensninger).toEqual([]);
    expect(u.spor.frist.gjeldendeSvar!.standpunkter).toContainEqual(
      expect.objectContaining({ hjemmel: '33.6.2', foresporsler: [valg] })
    );
    return rad;
  }
  const vis = async () => foresporsleneIVisningen(await k.utledning(), []);
  return { k, e, epost, innsigelse, vis, svar, krav: krav!.id };
}

it.each(['dager', 'begrunnelse'] as const)(
  'BH viser til e-post rettet til 22. oktober. TE svarte med %s på e-posten fra 5. oktober (VS-U156, VS-U163)',
  async (te) => {
    const { k, e, epost, innsigelse, vis, svar, krav } = await medKrav(te);
    const sendt = structuredClone(await k.bane.journal());
    const svardato = te === 'dager' ? '2026-10-20' : '2026-10-10';
    const svaret = { hendelse: e.hendelse, sendt: e.dato, svar, svardato, medKrav: te === 'dager' };
    expect(await vis()).toMatchObject([svaret]);
    const ny = await epost('2026-10-23', '2026-10-22', e);
    expect(await vis()).toMatchObject([svaret]);
    const brev = await innsigelse(ny);
    expect(tekst(brev)).toContain('22. oktober 2026');
    expect((await k.bane.journal()).slice(0, sendt.length)).toEqual(sendt);
    const f = await vis();
    expect.soft(f.some((x) => x.svardato && x.svardato < x.sendt)).toBe(false);
    expect.soft(f).toContainEqual(expect.objectContaining(svaret));
    if (te === 'dager')
      expect
        .soft(f.flatMap((x) => x.etterfoelgendeKrav))
        .toMatchObject([{ id: krav, dato: svardato, frister: [{ dager: 14 }] }]);
  }
);

it.each([false, true])(
  'Revisjon av C5 viser hva den valgte e-posten gjelder. BH velger rettelsen = %s',
  async (bytter) => {
    const { k, e, epost, innsigelse, vis, krav } = await medKrav('uten henvisning');
    await innsigelse(e);
    const foer = structuredClone(await k.bane.journal());
    const ny = await epost('2026-10-26', '2026-10-22', e);
    expect(await vis()).toMatchObject([
      { gjelder, sendt: e.dato, svar: null, etterfoelgendeKrav: [{ id: krav }] },
    ]);
    const u = await k.utledning();
    const behold = foresporselsvalg(u, 'BH', [e]);
    expect(behold).toMatchObject([{ valg: e }]);
    expect.soft(behold[0]!.gjelder).toBe(gjelder);
    const nyttValg = foresporselsvalg(u, 'BH', []);
    expect(nyttValg).toMatchObject([{ valg: ny, gjelder: nyere }]);
    const valg = (bytter ? nyttValg : behold)[0]!.valg;
    await innsigelse(valg, true);
    expect((await k.bane.journal()).slice(0, foer.length)).toEqual(foer);
    expect(await vis()).toMatchObject([
      {
        hendelse: valg.hendelse,
        sendt: valg.dato,
        gjelder: bytter ? nyere : gjelder,
        svar: null,
        etterfoelgendeKrav: bytter ? [] : [{ id: krav }],
      },
    ]);
  }
);
