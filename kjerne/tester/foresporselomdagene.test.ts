/**
 * NS 8407 punkt 33.6.2 og 33.7, VS-U163 nr. 4–5, VS-U154, VS-U156, VS-U167,
 * OV-U150 nr. 1 og 3, MM-U60 nr. 1–2. Steg 4 i #3629, resultat 3 og 4 og C5.
 */
import { describe, expect, it } from 'vitest';
import { tilbudte } from '../kommandoer/handlinger.ts';
import { visning } from '../utledning/visning.ts';
import type { Journalrad } from '../typer.ts';
import { minnebane } from './bane.ts';
import { type Data } from './brevsak.ts';
import { Kjoering } from './kjoerer.ts';
import { type Handling } from './klient.ts';
import { tekst } from './omleggingsforloep.ts';
import { testklokke } from './testmiljoe.ts';

const gjelder = 'Forsinket levering av tegninger til fasaden.';
const sendt = '2026-10-05';
const kravdato = '2026-10-20';
const KRAV = {
  handling: 'krav',
  spor: 'frist',
  dager: 14,
  utdypning: 'Fasaden må vente i to uker på tegningene.',
};

async function aapenSak() {
  const klokke = testklokke('2026-10-02T08:00:00Z');
  const bane = minnebane({ opprettet: '2026-10-01T08:00:00Z' });
  const k = new Kjoering(bane, undefined, { klokke });
  const dato = (dag: string) => klokke.flytt!(new Date(dag + 'T08:00:00Z'));
  // Kjøreren lager ikke valgene i FM-27 og FM-41 ennå. De legges på før forhåndsvisning.
  const send = async (h: Handling, valg?: (kommando: Data) => void) => {
    const ut = await k.prov(h, valg);
    if (!ut.godtatt) expect.fail(JSON.stringify(ut.avvisning));
    await bane.skriv(ut.hendelser, (await bane.journal()).at(-1)!.versjon);
    return ut.hendelser.at(-1)!;
  };
  await send({ handling: 'krav', spor: 'forhold', underkategori: 'endringsordre' });
  const beOmDagene = () =>
    send({ handling: 'foresporsel' }, (c) => {
      c.gjelder = gjelder;
    });
  return { k, dato, send, beOmDagene };
}

function kravet(rad: Journalrad) {
  const [krav] = rad.data.krav as { id: string; frister: { id: string; dager: number }[] }[];
  expect(krav.frister).toMatchObject([{ dager: 14 }]);
  expect(rad.tidsstempel.slice(0, 10)).toBe(kravdato);
  return { id: krav.id, dato: kravdato, frister: [{ id: krav.frister[0].id, dager: 14 }] };
}

/** Den felles visningen av forespørselen, også når bare byggherren viser til den. */
async function vedForesporselen(
  k: Kjoering,
  kilde: 'sendt_herfra' | 'dokument',
  element: string,
  krav: ReturnType<typeof kravet>,
  valgt: boolean
) {
  const u = await k.utledning();
  expect(u.begrensninger).toEqual([]);
  const frist = visning(u, k.kjerne.regler).spor.frist;
  expect(frist.betegnelse).not.toBe('spesifisert_krav_etterspurt');
  expect(frist).toMatchObject({
    foresporsler: [
      {
        foresporsel: element,
        kilde,
        sendt,
        svar: valgt ? krav.id : null,
        etterfoelgendeKrav: [krav],
      },
    ],
  });
}

describe('forespørselen om dagene i en åpen sak', () => {
  it('D-7: BH kan fortsatt be om dagene når TE har krevd 14 dager', async () => {
    const { k, dato, send, beOmDagene } = await aapenSak();
    dato(kravdato);
    kravet(await send(KRAV));
    dato('2026-10-25');
    expect
      .soft(tilbudte(await k.utledning(), 'BH'))
      .toContainEqual(expect.objectContaining({ type: 'sende_foresporsel', spor: 'frist' }));
    const f = await beOmDagene();
    expect(f.data.utsagn).toMatchObject([{ art: 'foresporsel', gjelder }]);
    expect(tekst(f)).toContain(gjelder);
    expect(tekst(f)).toMatch(/Totalentreprenøren har [^.]*krevd 14 dager[^.]*\./);
    expect(tekst(f)).toContain(
      'Svarer ikke totalentreprenøren innen denne fristen, tapes kravet på fristforlengelse.'
    );
    expect((await k.utledning()).forstaatt).toBe(true);
  });

  it('K-4: et trukket krav omtales ikke som dager som allerede er krevd', async () => {
    const { dato, send, beOmDagene } = await aapenSak();
    dato(kravdato);
    kravet(await send(KRAV));
    dato('2026-10-25');
    await send({ handling: 'trekk', spor: 'frist' });
    const f = await beOmDagene();
    expect(tekst(f)).toContain(gjelder);
    expect(tekst(f)).not.toContain('14 dager');
  });

  it.each([false, true])(
    'D-8: TE krever dager etter forespørselen. Valgt som svar: %s',
    async (valgt) => {
      const { k, dato, send, beOmDagene } = await aapenSak();
      dato(sendt);
      const f = await beOmDagene();
      const [punkt] = f.data.utsagn as { id: string }[];
      const henvisning = { hendelse: f.event_id, element: punkt.id, dato: sendt };
      dato(kravdato);
      const rad = await send(KRAV, (c) => {
        if (valgt) (c.innhold as Data).svarer_paa = [henvisning];
      });
      const krav = kravet(rad);
      const [lagret] = rad.data.krav as Data[];
      expect(lagret.gjelder).toBeUndefined();
      expect(lagret.svarer_paa).toEqual(valgt ? [henvisning] : undefined);
      expect(
        tekst(rad).includes(
          'Kravet er svar på byggherrens forespørsel (NS 8407 punkt 33.6.2 annet ledd bokstav a).'
        )
      ).toBe(valgt);
      await vedForesporselen(k, 'sendt_herfra', punkt.id, krav, valgt);
    }
  );
});

async function medEpost() {
  const { k, dato, send } = await aapenSak();
  dato(kravdato);
  const brev = await send(KRAV);
  const krav = kravet(brev);
  expect(tekst(brev)).not.toContain('forespørsel');
  const foer = (await k.utledning()).spor.frist;
  dato('2026-10-25');
  const epost = await send(
    { handling: 'brev', sendt, korrespondansetype: 'e_post', svar: [] },
    (c) => {
      c.innhold = [{ avsender: 'BH', art: 'foresporsel', spor: 'frist' }];
    }
  );
  expect(epost.tidsstempel.slice(0, 10)).toBe('2026-10-25');
  expect(epost.event_type).toBe('dokument_lagt_til');
  const [punkt] = epost.data.innhold as { id: string }[];
  expect((await k.utledning()).spor.frist).toEqual(foer);
  return {
    k,
    send,
    brev,
    krav,
    henvisning: { hendelse: epost.event_id, element: punkt.id, dato: sendt },
  };
}

describe('C5: forespørsel i e-post 5. oktober, krav 20. oktober, BH viser til e-posten 25. oktober', () => {
  it('dokumentet alene endrer ikke kravet og er ingen innsigelse', async () => {
    const { k, krav } = await medEpost();
    const frist = (await k.utledning()).spor.frist;
    expect(frist.gjeldendeKrav?.id).toBe(krav.id);
    expect(frist.gjeldendeSvar).toBeNull();
  });

  it('begge ser de 14 dagene ved forespørselen når BH gjør innsigelse, uten at TE har kalt kravet et svar', async () => {
    const { k, send, brev, krav, henvisning } = await medEpost();
    const rad = await send(
      {
        handling: 'brev',
        svar: [
          {
            spor: 'frist',
            varsel_i_tide: true,
            hindring: true,
            spesifisering_i_tide: true,
            dager: 14,
          },
        ],
      },
      (c) => {
        const [s] = c.svar as Data[];
        Object.assign(s.vurderinger as Data, {
          foresporsel_svar_ok: false,
          foresporsler: [henvisning],
        });
        s.resultat = {
          frister: [{ gjelder: krav.frister[0].id, resultat: 'avslaatt', godkjent_dager: 0 }],
        };
      }
    );
    expect(rad.tidsstempel.slice(0, 10)).toBe('2026-10-25');
    expect(tekst(rad)).toContain('33.6.2');
    expect(tekst(rad)).toMatch(/e-post[^.]*5\. oktober 2026/);
    const u = await k.utledning();
    expect(u.spor.frist.gjeldendeSvar?.dokument).toBe(rad.event_id);
    expect(u.spor.frist.gjeldendeSvar?.utregning.frister).toMatchObject([
      { gjelder: krav.frister[0].id, godkjent_dager: 0, subsidiaert_godkjent_dager: 14 },
    ]);
    expect(u.spor.frist.gjeldendeKrav?.id).toBe(krav.id);
    expect((await k.bane.journal()).find((r) => r.event_id === brev.event_id)).toEqual(brev);
    await vedForesporselen(k, 'dokument', henvisning.element, krav, false);
  });
});
