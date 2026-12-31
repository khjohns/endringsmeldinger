/** Forsering etter punkt 33.8. De samme brevene går til kjernen og saksvisningen (#3504). */
import { minnebane } from './bane.ts';
import { kjoer } from './kjoerer.ts';
import type { Handling } from './klient.ts';
import { testklokke } from './testmiljoe.ts';

type Grunn = 'avslag' | '32.2' | 'godkjent';
type Rekkefoelge = 'samme brev' | 'forholdet først' | 'dagene først';

export async function forsering({
  grunn = 'avslag',
  dager = 13,
  rekkefoelge = 'samme brev',
  godtarDagene = false,
  godtarForholdet = false,
  forSent = false,
  bestrider = false,
}: {
  grunn?: Grunn;
  dager?: number;
  rekkefoelge?: Rekkefoelge;
  godtarDagene?: boolean;
  godtarForholdet?: boolean;
  forSent?: boolean;
  bestrider?: boolean;
} = {}) {
  const opprettet = '2026-10-01T08:00:00.000Z';
  const bane = minnebane({ opprettet, sakstittel: 'Fasaden' });
  const forhold = {
    spor: 'forhold',
    navn: 'S-g',
    resultat: grunn === 'avslag' ? 'avslaatt' : 'godkjent',
    varslet_i_tide: grunn !== '32.2',
  };
  const frist = {
    spor: 'frist',
    navn: 'S-f',
    dager,
    varsel_i_tide: !forSent,
    spesifisering_i_tide: true,
    hindring: true,
  };
  const brev = (navn: string, ...svar: object[]): Handling => ({ handling: 'brev', navn, svar });
  const steg: Handling[] = [];
  // LD-9. De 10 dagene i den bestridte posten er allerede gitt.
  if (bestrider)
    steg.push({
      handling: 'utstede_endringsordre',
      sak: 'EO-1',
      sakstittel: 'Endring av fasaden',
      omfatter: [],
      beskrivelse: 'Ny fasade.',
      poster: [
        {
          spor: 'frist',
          gjelder: [],
          navn: 'F1',
          omtale: 'Fasaden.',
          frister: [{ frist_id: 1, dager: 10 }],
        },
      ],
    });
  steg.push(
    {
      handling: 'krav',
      spor: 'forhold',
      navn: 'K-g',
      underkategori: bestrider ? 'endringsordre' : 'irregulaer_endring',
      ...(bestrider && { bestrider: { sak: 'EO-1', utsagn: ['F1'] } }),
    },
    {
      handling: 'krav',
      spor: 'frist',
      navn: 'K-f',
      frister: [{ frist_id: 1, dager: bestrider ? 15 : 14 }],
    },
    { handling: 'tiden_gaar', til: '2026-10-05' }
  );
  if (rekkefoelge === 'samme brev') steg.push(brev('D', forhold, frist));
  else if (rekkefoelge === 'forholdet først') steg.push(brev('D1', forhold), brev('D2', frist));
  else steg.push(brev('D1', frist), brev('D2', forhold));
  if (godtarDagene) steg.push({ handling: 'aksept', spor: 'frist', navn: 'A-f' });
  if (godtarForholdet) steg.push({ handling: 'aksept', spor: 'forhold', navn: 'A-g' });
  const saker = bestrider
    ? [minnebane({ sakskode: { kode: 'eo', loepenummer: 1 }, tom: true })]
    : [];
  const k = await kjoer({ id: 'forsering', rader: [], start: null, steg, kontroller: [] }, bane, {
    valg: { klokke: testklokke(opprettet), velgPaaberopelsenVedVarslingsplikt: true },
    saker,
  });
  return { u: await k.utledning(), journal: await bane.journal() };
}
