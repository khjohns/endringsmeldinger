/**
 * Verdiene reglene regner med, med kjernens koder (#335). Python-enumene og
 * `docs/domenetabell/kontrakt.json` har katalogens koder; oversettelsen står i
 * `koder.ts`.
 */

export const FORHOLDSRESULTATER = ['godkjent', 'avslaatt', 'paalegg_frafalt'] as const;
export type Forholdsresultat = (typeof FORHOLDSRESULTATER)[number];
export const VEDERLAGSRESULTATER = ['godkjent', 'delvis_godkjent', 'avslaatt'] as const;
export type Vederlagsresultat = (typeof VEDERLAGSRESULTATER)[number];
export const FRISTRESULTATER = ['godkjent', 'delvis_godkjent', 'avslaatt'] as const;
export type Fristresultat = (typeof FRISTRESULTATER)[number];
export const BELOEPSVURDERINGER = ['godkjent', 'delvis', 'avslaatt'] as const;
export type Beloepsvurdering = (typeof BELOEPSVURDERINGER)[number];
/** Typene særskilte kravposter etter § 34.1.3 (OV-U89, OV-U152). */
export const SAERSKILTE = ['produktivitet', 'rigg_og_drift'] as const;
export type Saerskilt = (typeof SAERSKILTE)[number];
export type Fristvarseltype = 'varsel' | 'spesifisert' | 'begrunnelse_utsatt';

/** Hovedkategoriene (§ 33.1 a–c, § 33.3) med underkategoriene, som kontraktens overskrifter. */
export const KATEGORIER = {
  endring: [
    'endringsordre',
    'irregulaer_endring',
    'valg_av_loesning',
    'svar_paa_varsel',
    'lovendring_gjenstand',
    'lovendring_prosess',
    'gebyrer_og_avgifter',
    'samordning',
  ],
  svikt: ['medvirkning', 'grunnforhold', 'kulturminner', 'prosjektering'],
  andre_forhold: [
    'nektet_kontraktsmedhjelper',
    'skade_fra_byggherren',
    'brukstakelse',
    'stans_ved_betalingsmislighold',
    'annet_forhold',
  ],
  force_majeure: [],
} as const satisfies Record<string, readonly string[]>;

export type Hovedkategori = keyof typeof KATEGORIER;
export type Underkategori = (typeof KATEGORIER)[Hovedkategori][number];

/** Et svar som ikke er gitt: feltet mangler eller er `null`. */
export const mangler = (x: unknown): x is null | undefined => x === null || x === undefined;
