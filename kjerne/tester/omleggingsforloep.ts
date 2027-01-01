/** Felles forløp for prøvene av omleggingen i #3631. Brevene sendes fra 2. oktober 2026. */
import { randomUUID } from 'node:crypto';
import { SOM_BREV } from './brevet.ts';
import {
  type Data,
  sak,
  PAABEROPELSE,
  fastSum,
  FRIST_FULLT,
  FRISTKRAV,
  justert,
  vederlagskrav,
  vederlagssvar,
  svar,
  laast,
} from './brevsak.ts';
import { KJERNE } from '../versjon.ts';
import type { Journalrad, Spor } from '../typer.ts';
import { kravposterI } from '../spor/vederlag/format.ts';

export type Sak = ReturnType<typeof sak>;
export const tekst = (rad: Journalrad) => laast(rad).join('\n').replaceAll('\u00a0', ' ');
export const FAST = fastSum('Fundament', 125000);
export const FULLT = { aksepterer: true, vurdering: 'godkjent' };
export const DELVIS = { aksepterer: true, vurdering: 'delvis', godkjent_beloep: 100000 };
export const REGNING = {
  beskrivelse: 'Graving',
  oppgjoersform: 'regningsarbeid',
  kostnadsoverslag: 200000,
};
export const SAERSKILT = { ...FAST, saerskilt: 'produktivitet' };
export const postene = (s: Sak) => kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
export function paaberopt() {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  return s;
}
export function forhold(s: Sak, vurderinger: Data) {
  const nytt = svar('forhold', s.krav('forhold'), vurderinger);
  const forrige = s.u().spor.forhold.gjeldendeSvar;
  return s.send(
    'BH',
    forrige
      ? { type: 'revisjon', erstatter: forrige.id, svar: nytt }
      : { type: 'brev', svar: [nytt] }
  );
}
export function svarVederlag(s: Sak, poster: Record<string, Data>, hele: Data = {}) {
  const nytt = vederlagssvar(s, poster, hele);
  const forrige = s.u().spor.vederlag.gjeldendeSvar;
  return s.send(
    'BH',
    forrige
      ? { type: 'revisjon', erstatter: forrige.id, svar: nytt }
      : { type: 'brev', svar: [nytt] }
  );
}
export function godta(s: Sak, spor: Spor = 'vederlag') {
  return s.send('TE', {
    type: 'aksept',
    spor,
    svar: s.u().spor[spor].sisteSvar!.id,
    regelversjon: KJERNE.regler.versjon,
  });
}
export function dokument(s: Sak, hjemmel: string, dato: string, gjelder?: string) {
  const rad = s.send('TE', {
    type: 'registrert_brev',
    innhold: [
      {
        avsender: 'TE',
        art: 'varsel',
        spor: hjemmel === '32.2' ? 'forhold' : hjemmel === '33.4' ? 'frist' : 'vederlag',
        hjemmel,
        ...(gjelder && { gjelder }),
      },
    ],
    sendt: dato,
    ...SOM_BREV,
    dokumentasjon: [randomUUID()],
  });
  return {
    varsel: (rad.data.innhold as { varsel_id: string }[])[0]!.varsel_id,
    dokument: rad.event_id,
    dato,
  };
}
export function varsle(s: Sak, hjemmel: string, ...gjelder: string[]) {
  return (
    s.send('TE', {
      type: 'send_varsel',
      varsler: gjelder.map((g) =>
        hjemmel === '34.1.3' ? { hjemmel, gjelder: g } : { hjemmel, arbeid: g }
      ),
    }).data.utsagn as { id: string }[]
  ).map((u) => ({ varsel: u.id }));
}

export const TILBUDSTILFELLER = [
  {
    navn: 'tapt',
    hele: { hovedkrav_varslet_i_tide: false },
    post: {},
    andre: { hvis_for_sent: 'gjelder_ikke' },
    venter: false,
  },
  {
    navn: 'taket står igjen',
    hele: { hovedkrav_varslet_i_tide: false },
    post: { staar_igjen: 'Arbeidet med taket' },
    andre: { hvis_for_sent: 'gjelder_ikke' },
    venter: true,
  },
  {
    navn: 'innsigelsen gjelder ikke P1',
    hele: { hovedkrav_varslet_i_tide: false },
    post: { hvis_for_sent: 'gjelder_ikke' },
    andre: { hvis_for_sent: 100000 },
    venter: true,
  },
  {
    navn: 'merknad etter punkt 34.4',
    hele: { hovedkrav_varslet_i_tide: true },
    post: { varslet_i_tide: false },
    andre: {},
    venter: true,
  },
];
export function tilbudsforloep(tilfelle: (typeof TILBUDSTILFELLER)[number], medFast = true) {
  const s = svikt();
  forhold(s, { resultat: 'godkjent' });
  s.send('TE', vederlagskrav(medFast ? [REGNING, FAST] : [REGNING]));
  const svarbrev = svarVederlag(
    s,
    {
      P1: { aksepterer: false, krever_tilbud: true, varslet_i_tide: true, ...tilfelle.post },
      ...(medFast && { P2: { ...DELVIS, ...tilfelle.andre } }),
    },
    tilfelle.hele
  );
  return { s, svarbrev };
}

export function varselbytte(mot: 'Betong' | 'Armering') {
  const s = paaberopt();
  s.send(
    'TE',
    vederlagskrav([
      {
        ...SAERSKILT,
        varsler: ['Betong', 'Armering'].map((gjelder) => ({
          hjemmel: '34.1.3',
          kravet: true,
          gjelder,
        })),
      },
    ])
  );
  const [a, b] = postene(s)[0]!.varsler!;
  s.send(
    'TE',
    vederlagskrav([
      {
        ...SAERSKILT,
        betegnelse: 'P1',
        varsler: [{ hjemmel: '34.1.3', kravet: true, gjelder: 'Venting' }],
      },
    ])
  );
  const fra = postene(s)[0]!.varsler![0]!.id;
  s.send('TE', { type: 'bytte_av_varsel', fra, til: [{ varsel: a!.id }, { varsel: b!.id }] });
  const svarbrev = svarVederlag(s, {
    P1: {
      ...DELVIS,
      saerskilt_varslet_i_tide: false,
      begrenset_beloep: 40000,
      saerskilt_mot_varslene: [mot === 'Betong' ? a!.id : b!.id],
    },
  });
  return { s, svarbrev };
}
export function dokumentvarslet(rettet: boolean) {
  const s = svikt();
  const d = dokument(s, '34.1.2', '2026-10-01');
  s.send('TE', vederlagskrav([FAST], { viser_til: [d] }));
  if (rettet) s.send('TE', { type: 'retting_av_varseldato', varsel: d.varsel, til: '2026-10-02' });
  const svarbrev = svarVederlag(s, { P1: DELVIS }, { hovedkrav_varslet_i_tide: false });
  return { s, d, svarbrev };
}
export function etterGodtattInnsigelse() {
  const s = paaberopt();
  s.send('TE', vederlagskrav([FAST]));
  forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: false });
  godta(s, 'forhold');
  s.send('TE', vederlagskrav([FAST]));
  const svarbrev = svarVederlag(s, { [postene(s)[0]!.betegnelse]: DELVIS });
  s.send('TE', { ...PAABEROPELSE, utdypning: 'Utvidet begrunnelse for pålegget.' });
  return { s, svarbrev };
}

/** Begge kravene er besvart i brevet med innsigelsen etter punkt 32.2, og påberopelsen er sendt på nytt (#3706). */
export function nyPaaberopelseEtterInnsigelsen(nyeKrav: boolean) {
  const s = paaberopt();
  s.send('TE', vederlagskrav([FAST]));
  s.send('TE', FRISTKRAV);
  s.send('BH', {
    type: 'brev',
    svar: [
      svar('forhold', s.krav('forhold'), { resultat: 'godkjent', grunnlag_varslet_i_tide: false }),
      vederlagssvar(s, { P1: DELVIS }),
      svar('frist', s.krav('frist'), ...FRIST_FULLT),
    ],
  });
  s.send('TE', { ...PAABEROPELSE, utdypning: 'Pålegget sto også i byggemøtereferatet.' });
  if (nyeKrav) {
    s.send('TE', vederlagskrav([{ ...FAST, id: postene(s)[0]!.id }]));
    s.send('TE', FRISTKRAV);
  }
  return s;
}

/** To varsler etter samme bestemmelse, med en innsigelse for hver sin kravpost. */
export function toPoster() {
  const s = paaberopt();
  forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
  const [a, b] = varsle(s, '34.1.3', 'Betong', 'Armering');
  s.send(
    'TE',
    vederlagskrav([
      { ...SAERSKILT, varsler: [{ hjemmel: '34.1.3', ...a }] },
      {
        ...SAERSKILT,
        beskrivelse: 'Armering',
        beloep: 80000,
        varsler: [{ hjemmel: '34.1.3', ...b }],
      },
    ])
  );
  const med = { ...DELVIS, saerskilt_varslet_i_tide: false, begrenset_beloep: 40000 };
  const uten = { ...FULLT, saerskilt_varslet_i_tide: true };
  const foerste = svarVederlag(s, { P1: med, P2: uten });
  return { s, foerste, med, uten };
}
export function rettingEtterSvar() {
  const s = paaberopt();
  const d = dokument(s, '34.1.3', '2026-10-01', 'Betong');
  s.send('TE', vederlagskrav([{ ...SAERSKILT, varsler: [{ hjemmel: '34.1.3', ...d }] }]));
  const svarbrev = svarVederlag(s, { P1: { ...DELVIS, saerskilt_varslet_i_tide: true } });
  s.send('TE', { type: 'retting_av_varseldato', varsel: d.varsel, til: '2026-10-02' });
  return { s, svarbrev, d };
}
export function samletForholdsvarsel() {
  const s = paaberopt();
  const a = s.krav('forhold');
  s.send('TE', vederlagskrav([FAST]));
  forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: true });
  s.send('TE', { ...PAABEROPELSE, varsler: ['paaberopelsen'] });
  const b = s.krav('forhold');
  forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: false });
  s.send('TE', { ...PAABEROPELSE, varsler: [{ varsel: a }, { varsel: b }] });
  const svarbrev = forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: false });
  return { s, svarbrev };
}

export function toEnhetsprisvarsler(bytt: boolean, forSent = false) {
  const s = paaberopt();
  forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
  const a = dokument(s, '34.3.3', '2026-10-01', 'Transport');
  const b = dokument(s, '34.3.3', '2026-10-02', 'Bergkvalitet');
  s.send(
    'TE',
    vederlagskrav([
      {
        beskrivelse: 'Graving',
        oppgjoersform: 'enhetspriser',
        justert: true,
        enhetspris: '100 kr per enhet',
        anslag: 150000,
        varsler: bytt
          ? [{ hjemmel: '34.3.3', kravet: true, gjelder: 'Graving' }]
          : [a, b].map((v) => ({ hjemmel: '34.3.3', ...v })),
      },
    ])
  );
  const fra = postene(s)[0]!.varsler![0]!.id;
  if (bytt) {
    svarVederlag(s, {
      P1: forSent
        ? { aksepterer: true, godtar_justering: true, varslet_i_tide: false }
        : { aksepterer: false, oensket_oppgjoersform: 'regningsarbeid', varslet_i_tide: true },
    });
  }
  return { s, a, b, fra };
}
export function uavklartOppgjoer() {
  const { s } = toEnhetsprisvarsler(false);
  const svarbrev = svarVederlag(s, {
    P1: { aksepterer: true, godtar_justering: false, varslet_i_tide: false },
  });
  return { s, svarbrev };
}

export function svikt(s = sak(), sammeDag = false) {
  s.send(
    'TE',
    {
      ...PAABEROPELSE,
      innhold: {
        hovedkategori: 'svikt',
        underkategori: 'medvirkning',
        klar_over_forholdet: '2026-10-01',
      },
    },
    sammeDag
  );
  return s;
}
export function brevEllerDokument(iDokument: boolean) {
  const s = sak(undefined, undefined, undefined, undefined, [], iDokument ? 2 : 1);
  svikt(s, !iDokument);
  const varsel = iDokument
    ? dokument(s, '34.1.2', '2026-10-01')
    : {
        varsel: (
          s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] }).data.utsagn as {
            id: string;
          }[]
        )[0]!.id,
      };
  s.send('TE', vederlagskrav([FAST], { viser_til: [varsel] }));
  const svarbrev = svarVederlag(s, { P1: DELVIS }, { hovedkrav_varslet_i_tide: false });
  return { s, svarbrev };
}
export function frafallFoerAvslag() {
  const s = paaberopt();
  s.send('TE', vederlagskrav([FAST]));
  forhold(s, { resultat: 'paalegg_frafalt', grunnlag_varslet_i_tide: true });
  const svarbrev = forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: true });
  svarVederlag(s, { P1: DELVIS });
  return { s, svarbrev };
}

export function flereInnsigelser() {
  const s = svikt();
  s.send('TE', vederlagskrav([SAERSKILT, { ...FAST, beskrivelse: 'Spunt', beloep: 80000 }]));
  const svarbrev = svarVederlag(
    s,
    {
      P1: { ...DELVIS, saerskilt_varslet_i_tide: false, begrenset_beloep: 40000, hvis_for_sent: 0 },
      P2: { ...FULLT, hvis_for_sent: 'gjelder_ikke' },
    },
    { hovedkrav_varslet_i_tide: false }
  );
  return { s, svarbrev };
}

export function svarMedForhold(resultat: string, iTide: boolean) {
  const s = paaberopt();
  if (resultat !== 'ubesvart')
    forhold(s, {
      resultat: resultat === 'for_sent' ? 'godkjent' : resultat,
      grunnlag_varslet_i_tide: resultat !== 'for_sent',
    });
  s.send('TE', vederlagskrav([FAST]));
  const svarbrev = svarVederlag(s, { P1: DELVIS }, { hovedkrav_varslet_i_tide: iTide });
  return { s, svarbrev };
}

/** VS-U164 og VS-U165. Samme vilkår og ordlyd på rapportsiden og i Excel. */
export function betongMedToInnsigelser(medRest: boolean) {
  const s = svikt();
  forhold(s, { resultat: 'godkjent' });
  s.send('TE', vederlagskrav([justert('Betong')]));
  svarVederlag(
    s,
    {
      P1: {
        aksepterer: true,
        varslet_i_tide: false,
        godtar_justering: true,
        ...(medRest ? { staar_igjen: 'Betongen i akse A.' } : {}),
      },
    },
    { hovedkrav_varslet_i_tide: false }
  );
  const begrenset =
    'P1 Justerte enhetspriser, begrenset til justeringen byggherren måtte forstå (punkt 34.3.3)';
  const begge = 'innsigelsene etter punkt 34.1.2 og 34.3.3 fører frem';
  const hoved = medRest
    ? `Hvis ${begge}: ${begrenset}. Følgende står igjen: Betongen i akse A.`
    : `Kravet i P1 er tapt hvis ${begge}`;
  const resten = [
    `${begrenset} hvis innsigelsen etter punkt 34.1.2 ikke fører frem, men innsigelsen etter punkt 34.3.3 gjør det`,
    'P1 Justerte enhetspriser hvis ingen av innsigelsene etter punkt 34.1.2 og 34.3.3 fører frem',
  ];
  return { s, hoved, resten };
}
