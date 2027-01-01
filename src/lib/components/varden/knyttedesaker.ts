/**
 * Radene under «Knyttet til» i saken (#3000): endringsordren som omfatter den, saken den ble
 * opprettet fra, og sakene som er opprettet fra den (GR-U40 punkt 9, VS-U146 punkt 20).
 */
import { sakensKode, type Sakskortet } from '#lib/kjernesak/endringsordre.ts';
import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
import { ENDRINGSORDREN, SAKEN, SAKSLISTE } from './tekster';

type Sakene = Pick<NonNullable<Kjernesakkontekst['sak']>, 'opprettet_fra' | 'nye_saker'>;
type KnyttetSak = NonNullable<Sakene['opprettet_fra']>;

export type Knytning = Sakskortet & {
  /** Hvordan saken er knyttet til denne, og det som har skjedd i den. */
  linjer: string[];
};

const kortet = (s: KnyttetSak): Sakskortet => ({
  sakId: s.sak_id,
  kode: s.sakskode ? sakensKode(s.sakskode) : null,
  tittel: s.sakstittel,
});

/** Det som har skjedd med påberopelsen i saken den nye kommer fra, slik serveren har lest det. */
function hendt({ forstaatt, avslutning }: KnyttetSak): string[] {
  if (!forstaatt) return [SAKEN.knyttetIkkeForstaatt];
  return avslutning ? [SAKEN.avsluttet[avslutning.betegnelse](avslutning.dato)] : [];
}

function utgangspunktet(s: KnyttetSak): Knytning {
  const kort = kortet(s);
  return {
    ...kort,
    linjer: [SAKEN.kommerFra(kort.kode ?? `«${kort.tittel ?? SAKSLISTE.utenTittel}»`), ...hendt(s)],
  };
}

export const fraOpprettelsen = (sak: Sakene | null): Knytning[] => [
  ...(sak?.opprettet_fra ? [utgangspunktet(sak.opprettet_fra)] : []),
  ...(sak?.nye_saker ?? []).map((s) => ({ ...kortet(s), linjer: [SAKEN.opprettetFraDenne] })),
];

export const medEndringsordren = (kort: readonly Sakskortet[]): Knytning[] =>
  kort.map((k) => ({ ...k, linjer: [ENDRINGSORDREN.omfatterDenne] }));
