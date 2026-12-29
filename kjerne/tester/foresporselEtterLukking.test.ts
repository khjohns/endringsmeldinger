/** #1141, #1745 og #3629. MM-U30/31, OV-U99/125, VS-U146 nr. 20 og VS-U163 nr. 4. */
import { expect, it } from 'vitest';
import { handlinger, tilbudte } from '../kommandoer/handlinger.ts';
import { utledJournal } from '../kommandoer/skriving.ts';
import { visning } from '../utledning/visning.ts';
import { KJERNE } from '../versjon.ts';
import { FRISTKRAV, TREKKET } from './brevsak.ts';
import { forhold, godta, paaberopt, type Sak } from './omleggingsforloep.ts';

const spoersmaal = {
  type: 'foresporsel',
  spor: 'frist',
  hjemmel: '33.6.2',
  gjelder: 'Pelingen i byggetrinn 2.',
};
function beOmDagene(s: Sak) {
  const rad = s.send('BH', spoersmaal);
  const element = (rad.data.utsagn as { id: string }[])[0]!.id;
  const svarerPaa = [{ hendelse: rad.event_id, element, dato: rad.tidsstempel.slice(0, 10) }];
  const a = { ...FRISTKRAV, innhold: { ...FRISTKRAV.innhold, svarer_paa: svarerPaa } };
  const b = {
    type: 'foresporselssvar',
    svarer_paa: svarerPaa,
    utdypning: 'Vi venter på grunnundersøkelsen.',
  };
  const tilbud = expect.objectContaining({ type: 'svare_paa_foresporsel', gjelder: element });
  return { rad, element, a, b, tilbud };
}
function fristen(s: Sak, brev?: string) {
  const u = utledJournal(structuredClone(s.journal), KJERNE);
  expect(u.begrensninger).toEqual([]);
  return visning(u, KJERNE.regler, brev ? [{ event_id: brev, levert: '2026-10-04T17:00:00Z' }] : [])
    .spor.frist;
}

it('VS-U163 nr. 4: forespørselen viser dagene som var krevd da brevet ble sendt', () => {
  const s = paaberopt();
  s.send('TE', FRISTKRAV);
  const { tilbud } = beOmDagene(s);
  expect(fristen(s).betegnelse).toBe('venter_paa_svar');
  expect(fristen(s).foresporsler).toMatchObject([{ svar: null, venterPaaDagene: false }]);
  expect(tilbudte(s.u(), 'TE')).toContainEqual(tilbud);
  s.send('TE', { ...FRISTKRAV, innhold: { frister: [{ navn: 'Sluttfristen', dager: 21 }] } });
  const [f] = fristen(s).foresporsler!;
  expect(f.svar).toBeNull();
  expect(f.etterfoelgendeKrav).toMatchObject([{ frister: [{ dager: 21 }] }]);
  expect(f.opplysninger).toEqual([
    expect.stringContaining('allerede krevd 20 dager'),
    expect.stringContaining('så lenge totalentreprenøren ikke har fremmet krav'),
  ]);
});

it.each([
  { avslutning: 'trukket påberopelse', varsel: false, betegnelse: null },
  { avslutning: 'godtatt avslag', varsel: false, betegnelse: null },
  { avslutning: 'trukket påberopelse', varsel: true, betegnelse: 'trukket' },
  { avslutning: 'godtatt avslag', varsel: true, betegnelse: 'varslet' },
])(
  'Etter $avslutning står forespørselen i historikken uten at noen venter på dagene. Tidligere varsel = $varsel',
  ({ avslutning, varsel, betegnelse }) => {
    const s = paaberopt();
    if (varsel) s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    const { rad, element, a, b, tilbud } = beOmDagene(s);
    if (avslutning === 'godtatt avslag')
      forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: true });
    const historikk = {
      hendelse: rad.event_id,
      foresporsel: element,
      sendt: rad.tidsstempel.slice(0, 10),
      levert: '2026-10-04',
      svar: null,
    };
    expect(fristen(s, rad.event_id)).toMatchObject({
      betegnelse: 'spesifisert_krav_etterspurt',
      foresporsler: [{ ...historikk, venterPaaDagene: true }],
    });
    expect(tilbudte(s.u(), 'TE')).toContainEqual(tilbud);
    expect(s.avvist('BH', spoersmaal)).toBeNull();
    expect(s.avvist('TE', a)).toBeNull();
    expect(s.avvist('TE', b)).toBeNull();
    const foer = structuredClone(s.journal);
    if (avslutning === 'godtatt avslag') godta(s, 'forhold');
    else s.send('TE', TREKKET);
    const etter = structuredClone(s.journal);
    expect(etter.slice(0, foer.length)).toEqual(foer);
    expect(tilbudte(s.u(), 'TE')).not.toContainEqual(tilbud);
    expect(tilbudte(s.u(), 'BH')).not.toContainEqual(
      expect.objectContaining({ type: 'sende_foresporsel' })
    );
    expect(s.avvist('BH', spoersmaal)).toBe('SAK_AVSLUTTET');
    expect(s.avvist('TE', a)).toBe('SAK_AVSLUTTET');
    expect(s.avvist('TE', b)).toBe('SAK_AVSLUTTET');
    expect(s.journal).toEqual(etter);
    const slutt = fristen(s, rad.event_id);
    expect(slutt.betegnelse).toBe(betegnelse);
    expect(slutt.foresporsler).toMatchObject([{ ...historikk, venterPaaDagene: false }]);
  }
);

it.each(['a', 'b'] as const)(
  'Trukket fristkrav og innlegg om «ingen krav» lar TE svare etter bokstav %s',
  (valg) => {
    const s = paaberopt();
    s.send('TE', FRISTKRAV);
    s.send('TE', { type: 'trekk', spor: 'frist' });
    const { rad, element, a, b, tilbud } = beOmDagene(s);
    const foer = structuredClone(s.journal);
    expect(s.avvist('TE', { type: 'ingen_krav', spor: 'frist' })).toBe('IKKE_I_FOERSTE_VERSJON');
    expect(s.journal).toEqual(foer);
    s.send('TE', {
      type: 'innlegg',
      gjelder: rad.event_id,
      tittel: 'Ingen krav',
      utdypning: 'Vi krever ingen dager.',
    });
    expect(fristen(s)).toMatchObject({
      betegnelse: 'trukket',
      foresporsler: [{ foresporsel: element, svar: null, venterPaaDagene: true }],
    });
    expect(tilbudte(s.u(), 'TE')).toContainEqual(tilbud);
    expect(handlinger(s.u(), 'BH')).not.toContain('svare:frist');
    const svar = s.send('TE', valg === 'a' ? a : b);
    const id = valg === 'a' ? s.krav('frist') : (svar.data.utsagn as { id: string }[])[0]!.id;
    expect(fristen(s)).toMatchObject({
      betegnelse: valg === 'a' ? 'venter_paa_svar' : 'trukket',
      foresporsler: [{ foresporsel: element, svar: id, venterPaaDagene: false }],
    });
    expect(tilbudte(s.u(), 'TE')).not.toContainEqual(tilbud);
    expect(handlinger(s.u(), 'BH').includes('svare:frist')).toBe(valg === 'a');
  }
);
