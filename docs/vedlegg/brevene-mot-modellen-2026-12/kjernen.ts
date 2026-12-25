/**
 * Sender modellens brev gjennom dagens kjerne. `oversett` gir kommandoene for ett brev i JSON-formatet til modellen
 * (`docs/vedlegg/bevis-hele-brev-2026-12-25/` på `claude/bevis-15-3498`), og `Kjernesak` sender dem slik klienten gjør.
 * Prøvekode, ikke produksjon.
 */
import { createHash } from 'node:crypto';
import { kravposterI } from '../../../kjerne/spor/vederlag/format.ts';
import { innholdIFristen } from '../../../kjerne/spor/frist/format.ts';
import { foresporselForFristsvar } from '../../../kjerne/spor/frist/utledning.ts';
import { regnUtSvar } from '../../../kjerne/frosset/utregning.ts';
import { gjengi } from '../../../kjerne/frosset/brevtekst.ts';
import { brevtekstI } from '../../../kjerne/format/leser.ts';
import { UgyldigVurdering } from '../../../kjerne/regler/feil.ts';
import {
  forhaandsvis,
  forhaandsvistBrev,
  utledJournal,
  vurder,
  type Kontekst,
} from '../../../kjerne/kommandoer/skriving.ts';
import type { Journalrad, Krav, Part, Spor } from '../../../kjerne/typer.ts';
import type { Utledning } from '../../../kjerne/utledning/typer.ts';
import { KJERNE } from '../../../kjerne/versjon.ts';

export type Data = Record<string, any>;
const SAK = 'SAK-20261002-001';
export const dagen = (d: number) => new Date(Date.UTC(2026, 9, 1 + d, 10));
export const iso = (d: number) => dagen(d).toISOString().slice(0, 10);

/** Grunnen til at modellens hendelse ikke kan sendes i dagens kjerne eller ikke oversettes. */
export class KanIkkeOversettes extends Error {}
const nei = (grunn: string): never => {
  throw new KanIkkeOversettes(grunn);
};

export class Kjernesak {
  journal: Journalrad[];
  /** Navnet på posten i modellen, og `id` i kjernen, per spor. */
  navn: Record<'vederlag' | 'frist', Map<number, string>>;
  private teller: number;
  constructor(fra?: Kjernesak) {
    this.journal = fra ? [...fra.journal] : [opprettet()];
    this.navn = {
      vederlag: new Map(fra?.navn.vederlag),
      frist: new Map(fra?.navn.frist),
    };
    this.teller = fra?.teller ?? 0;
  }
  u = (): Utledning => utledJournal(this.journal, KJERNE);
  private nyId = () => {
    const h = createHash('sha256').update(`${++this.teller}`).digest('hex');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
  };
  private kontekst(part: Part, dag: number): Kontekst {
    return {
      sakId: SAK,
      aktoerId: part.toLowerCase(),
      part,
      teamId: null,
      sakskode: { kode: 'koe', loepenummer: 17 },
      kontraktsforkortelse: 'K201',
      kontraktsfrister: [],
      tidspunkt: () => dagen(dag),
      nyId: this.nyId,
    } as Kontekst;
  }
  /** Radene kommandoen skrev, eller koden og meldingen når den ble avvist. */
  send(part: Part, k: Data, dag: number): Journalrad[] | { regel: string; melding: string } {
    const foer = this.teller;
    const vist = forhaandsvis(structuredClone(k), this.kontekst(part, dag), this.journal, KJERNE);
    if (!vist.godtatt) {
      this.teller = foer;
      return { regel: vist.avvisning.regel, melding: JSON.stringify(vist.avvisning) };
    }
    const brev = forhaandsvistBrev(vist.hendelser.at(-1)!);
    this.teller = foer;
    const u = vurder({ ...brev, ...k }, this.kontekst(part, dag), this.journal, KJERNE, new Map());
    if (!u.godtatt) {
      this.teller = foer;
      return { regel: u.avvisning.regel, melding: JSON.stringify(u.avvisning) };
    }
    this.journal.push(...u.hendelser);
    return u.hendelser;
  }
}

const opprettet = (): Journalrad =>
  ({
    event_id: '00000000-0000-4000-8000-000000000001',
    sak_id: SAK,
    event_type: 'sak_opprettet',
    versjon: 1,
    tidsstempel: iso(0) + 'T08:00:00.000Z',
    aktor_id: 'te',
    aktor_rolle: 'TE',
    aktor_team_id: null,
    refererer_til_event_id: null,
    format: 1,
    data: { sakstittel: 'Omlegging av fundamenter', sakstype: 'krav_om_endringsordre' },
  }) as unknown as Journalrad;

export const blanketten = (r: Journalrad): string =>
  gjengi(brevtekstI(r)!).replaceAll('\u00a0', ' ');

const FORM = { enhetspriser: 'enhetspriser', regning: 'regningsarbeid' } as Data;
const ARBEID = ['', 'Omprosjektering', 'Utpumping', 'Ekstra armering', 'Spunt', 'Graving'];
const FRIST = ['', 'Ferdigstillelse', 'Tett bygg', 'Overlevering'];
const B_TE = 'Totalentreprenørens begrunnelse.';
const B_BH = 'Byggherrens begrunnelse.';

export type Steg = { part: Part; kommando: Data | ((s: Kjernesak) => Data[]) };

function varselet(p: Data, brevnr: number, punkt: string): Data | undefined {
  const v = (p.varsler as Data[]).filter((x) => x.punkt === punkt);
  if (v.some((x) => !('brev' in x.sted))) nei('varselet står i et dokument');
  return v.some((x) => x.sted.brev === brevnr) ? { art: 'kravet' } : undefined;
}

function kravet(s: Kjernesak, spor: 'vederlag' | 'frist', h: Data, brevnr: number): Data {
  const navn = s.navn[spor];
  for (const p of h.krever as Data[])
    if (p.varsler.some((v: Data) => !('brev' in v.sted))) nei('varselet står i et dokument');
  // Er hele kravet trukket, har kjernen ingen poster å trekke.
  const staar = s.u().spor[spor].gjeldendeKrav;
  const poster = !staar ? [] : spor === 'vederlag' ? kravposterI(staar) : innholdIFristen(staar).frister;
  const trekker = (h.trekkerKravposter as number[])
    .map((n) => navn.get(n) ?? nei('trekker en post saken ikke har hatt'))
    .filter((id) => id === 'saerskilt' || (poster as Data[]).some((p) => p.id === id));
  if (spor === 'frist') {
    return {
      type: 'krav',
      spor,
      innhold: {
        frister: (h.krever as Data[]).map((p) => ({
          ...(navn.has(p.navn) ? { id: navn.get(p.navn) } : {}),
          navn: FRIST[p.navn] ?? `Frist ${p.navn}`,
          dager: p.oppgjoer,
        })),
        ...(trekker.length ? { trekker } : {}),
      },
      utdypning: B_TE,
    };
  }
  const vanlige = (h.krever as Data[]).filter((p) => !p.saerskilt);
  const saerskilte = (h.krever as Data[]).filter((p) => p.saerskilt);
  if (saerskilte.length > 1) nei('to særskilte poster');
  const saerskilt = saerskilte[0];
  if (saerskilt && typeof saerskilt.oppgjoer !== 'number') nei('særskilt post uten beløp');
  if (saerskilt) navn.set(saerskilt.navn, 'saerskilt');
  const trekkes = trekker;
  return {
    type: 'krav',
    spor,
    innhold: {
      ...(vanlige.length
        ? {
            kravposter: vanlige.map((p) => {
              const o = p.oppgjoer;
              const felles = {
                ...(navn.has(p.navn) ? { id: navn.get(p.navn) } : {}),
                beskrivelse: ARBEID[p.navn] ?? `Arbeid ${p.navn}`,
              };
              if (typeof o === 'number')
                return { ...felles, oppgjoersform: 'tilbud', beloep: o * 1000 };
              if (o === 'regning')
                return {
                  ...felles,
                  oppgjoersform: 'regningsarbeid',
                  varsel: varselet(p, brevnr, 'p34_4') ?? { art: 'kravet' },
                };
              if (o === 'justerteEnhetspriser')
                return {
                  ...felles,
                  oppgjoersform: 'enhetspriser',
                  justert: true,
                  varsel: { art: 'kravet' },
                };
              return { ...felles, oppgjoersform: 'enhetspriser' };
            }),
          }
        : {}),
      ...(saerskilt
        ? {
            saerskilt: {
              produktivitet: { oppgjoersform: 'tilbud', beloep: saerskilt.oppgjoer * 1000 },
            },
          }
        : {}),
      ...(trekkes.some((x) => x !== 'saerskilt')
        ? { trekker: trekkes.filter((x) => x !== 'saerskilt') }
        : {}),
      ...(trekkes.includes('saerskilt') ? { trekker_saerskilt: ['produktivitet'] } : {}),
    },
    utdypning: B_TE,
  };
}

const forSent = (t: Data, punkt: string): Data | undefined =>
  (t.hvis as Data[]).find((h) => h.innsigelse?.forSent === punkt);
const godtarAlt = (n: number, krevd: number) =>
  n === krevd ? 'godkjent' : n === 0 ? 'avslaatt' : 'delvis';

/** Vurderingene i svaret på vederlaget. Flere forslag når feltet bare kan stå i noen saker. */
function omVederlaget(s: Kjernesak, krav: Krav, ledd: Data[]): Data[] {
  const poster = [...kravposterI(krav)] as Data[];
  const saerskilt = (krav.innhold as Data).saerskilt?.produktivitet;
  const rekke = [...s.navn.vederlag].sort(([a], [b]) => a - b).flatMap(([, id]) =>
    id === 'saerskilt' ? (saerskilt ? ['saerskilt'] : []) : poster.some((p) => p.id === id) ? [id] : []
  );
  if (rekke.length !== ledd.length) nei('svaret har ikke ett ledd for hver post');
  const hoved = ledd.map((t) => !!forSent(t, 'p34_1_2'));
  if (hoved.some((x) => x !== hoved[0])) nei('innsigelsen etter 34.1.2 bare mot noen av postene');
  const v: Data = { kravposter: [] };
  ledd.forEach((t, i) => {
    for (const h of t.hvis) {
      if (h.innsigelse?.bareMot && !(h.innsigelse.forSent === 'p34_1_3'))
        nei('innsigelsen bare mot noen av varslene');
      if (h.innsigelse?.forSent === 'p34_1_2' && h.svar !== 0) nei('beløp når 34.1.2 fører fram');
    }
    if (rekke[i] === 'saerskilt') {
      const f = forSent(t, 'p34_1_3');
      if (typeof t.ellers !== 'number') nei('annen form for den særskilte');
      v.produktivitet_varslet_i_tide = !f;
      if (f) v.produktivitet_begrenset_beloep = f.svar * 1000;
      v.produktivitet_vurdering = godtarAlt(t.ellers * 1000, saerskilt.beloep);
      v.produktivitet_godkjent_beloep = t.ellers * 1000;
      v.produktivitet_aksepterer = true;
      return;
    }
    const p = poster.find((x) => x.id === rekke[i])!;
    const ut: Data = { gjelder: p.id };
    const e = t.ellers;
    if (p.oppgjoersform === 'tilbud') {
      if (t.berOmTilbud) nei('ber om tilbud for et tilbud');
      ut.aksepterer = typeof e === 'number';
      if (typeof e === 'number')
        Object.assign(ut, { vurdering: godtarAlt(e * 1000, p.beloep), godkjent_beloep: e * 1000 });
      else ut.oensket_oppgjoersform = FORM[e] ?? nei('formen i svaret');
    } else {
      const kravets = p.oppgjoersform === 'regningsarbeid' ? 'regning' : p.justert ? 'justerteEnhetspriser' : 'enhetspriser';
      if (p.oppgjoersform === 'regningsarbeid') ut.varslet_i_tide = !t.merknad344;
      if (p.justert) {
        ut.varslet_i_tide = !forSent(t, 'p34_3_3');
        ut.godtar_justering = e === kravets;
      }
      ut.aksepterer = e === kravets || (!!p.justert && e === 'enhetspriser');
      if (t.berOmTilbud) {
        ut.aksepterer = false;
        ut.krever_tilbud = true;
        delete ut.varslet_i_tide;
        delete ut.godtar_justering;
      }
      if (!ut.aksepterer && typeof e === 'string') {
        ut.oensket_oppgjoersform = FORM[e] ?? nei('formen i svaret');
        delete ut.varslet_i_tide;
        delete ut.godtar_justering;
      }
      if (!ut.aksepterer && typeof e === 'number' && !t.berOmTilbud)
        nei('beløp for en post uten beløp');
    }
    v.kravposter.push(ut);
  });
  // «I tide» kan bare sies når byggherren har hatt innsigelsen før, og for 34.1.2 når kravet er varselet.
  const utenTid = {
    ...v,
    kravposter: v.kravposter.map(({ varslet_i_tide: t, ...p }: Data) => (t === false ? { ...p, varslet_i_tide: t } : p)),
  };
  return [v, utenTid].flatMap((x) =>
    hoved[0] ? [{ ...x, hovedkrav_varslet_i_tide: false }] : [{ ...x, hovedkrav_varslet_i_tide: true }, x]
  );
}

function omFristen(krav: Krav, ledd: Data[]): Data[] {
  const frister = innholdIFristen(krav).frister as Data[];
  if (frister.length !== ledd.length) nei('svaret har ikke ett ledd for hver post');
  const finnes = (f: (t: Data) => boolean) => {
    const x = ledd.map(f);
    if (x.some((y) => y !== x[0])) nei('innsigelsen bare mot noen av fristene');
    return x[0]!;
  };
  const v334 = finnes((t) => !!forSent(t, 'p33_4'));
  const v3362 = finnes((t) => !!forSent(t, 'p33_6_2'));
  const v3361 = finnes((t) => !!forSent(t, 'p33_6_1'));
  const hindret = !finnes((t) => t.hvis.some((h: Data) => h.innsigelse === 'ikkeHindret'));
  const grunn: Data = {
    vilkar_oppfylt: hindret,
    frister: ledd.map((t) => ({
      dager: t.ellers,
      ...(v3361 ? { dager_maatte_forstaa: forSent(t, 'p33_6_1')!.svar } : {}),
    })),
  };
  const valg = (felt: string, sent: boolean): Data[] => (sent ? [{ [felt]: false }] : [{ [felt]: true }, {}]);
  return valg('frist_varsel_ok', v334).flatMap((a) =>
    valg('spesifisert_krav_ok', v3361).flatMap((b) =>
      valg('foresporsel_svar_ok', v3362).map((c) => ({ ...grunn, ...a, ...b, ...c }))
    )
  );
}

/** Forslagene til svaret på ett spor. Det første kjernen tar imot, sendes. */
function svarene(s: Kjernesak, spor: Spor, innhold: Data): Data[] {
  const u = s.u();
  const krav = u.spor[spor].gjeldendeKrav ?? nei('intet krav som står');
  if (spor === 'forhold') {
    const sent = forSent(innhold, 'p32_2');
    const r = innhold.ellers === 'frafalt' ? 'paalegg_frafalt' : innhold.ellers;
    const felles = {
      spor,
      gjelder: krav.id,
      regelversjon: KJERNE.regler.versjon,
      resultat: {},
      utdypninger: { forhold: B_BH },
    };
    return (sent ? [{ grunnlag_varslet_i_tide: false }] : [{ grunnlag_varslet_i_tide: true }, {}]).map(
      (v) => ({ ...felles, vurderinger: { resultat: r, ...v } })
    );
  }
  const forslag =
    spor === 'vederlag'
      ? omVederlaget(s, krav, innhold as Data[])
      : omFristen(krav, innhold as Data[]);
  return forslag.map((v) => {
    let resultat: Data = {};
    try {
      resultat = regnUtSvar(
        spor,
        v,
        {
          krav,
          paaberopelse: u.spor.forhold.gjeldendeKrav,
          ...(spor === 'frist' ? { foresporsel: foresporselForFristsvar(u) } : {}),
        },
        KJERNE.regler
      );
      if (spor === 'frist')
        resultat = { frister: (resultat.frister as Data[]).map(({ lag: _, ...r }) => r) };
    } catch (e) {
      if (!(e instanceof UgyldigVurdering)) throw e;
    }
    return { spor, gjelder: krav.id, regelversjon: KJERNE.regler.versjon, vurderinger: v, resultat };
  });
}

const PUNKT: Data = { p32_2: '32.2', p33_4: '33.4', p34_1_2: '34.1.2', p34_1_3: '34.1.3' };
export type Resultat =
  | { art: 'sendt'; rader: Journalrad[] }
  | { art: 'avvist'; regel: string; melding: string };

/** Sender ett brev fra modellen. Kjernen har ett brev for hvert krav, så radene kan være flere. */
export function sendBrevet(s: Kjernesak, b: Data): Resultat {
  const rader: Journalrad[] = [];
  let avvist: { regel: string; melding: string } | null = null;
  const send = (part: Part, ...forslag: Data[]) => {
    if (avvist) return;
    const avvisningene: { regel: string; melding: string }[] = [];
    for (const k of forslag) {
      const r = s.send(part, k, b.dato);
      if (Array.isArray(r)) {
        rader.push(...r);
        return;
      }
      avvisningene.push(r);
    }
    avvist = {
      regel: avvisningene[0]!.regel,
      melding: avvisningene.map((x) => x.melding).join(' | '),
    };
  };
  if (b.foerstGitt?.length) nei('viser til hvor standpunktet først ble gitt');
  if (b.fra === 'TE') {
    const f = b.forholdet;
    if (f === 'trekker') send('TE', { type: 'trekk', spor: 'forhold' });
    else if (f === 'godtarAvslaget') godta(s, 'forhold', send);
    else if (f && 'paaberoper' in f) {
      if (f.paaberoper.varsler.some((v: Data) => !('brev' in v.sted))) nei('varselet står i et dokument');
      const svikt = f.paaberoper.grunn === 'sviktEllerAnnet';
      send('TE', {
        type: 'krav',
        spor: 'forhold',
        innhold: svikt
          ? { hovedkategori: 'svikt', underkategori: 'medvirkning', klar_over_forholdet: iso(f.paaberoper.dato) }
          : { hovedkategori: 'endring', underkategori: 'irregulaer_endring', paalegg_mottatt: iso(f.paaberoper.dato) },
        utdypning: B_TE,
      });
    } else if (f) nei('bytter varselet eller datoen');
    for (const [slag, spor] of [['vederlaget', 'vederlag'], ['fristen', 'frist']] as const) {
      const h = b[slag];
      if (!h) continue;
      if (h === 'trekker') send('TE', { type: 'trekk', spor });
      else if (h === 'godtar') godta(s, spor, send);
      else if ('krever' in h) {
        send('TE', kravet(s, spor, h, b.nr));
        if (!avvist) lagreNavn(s, spor, h);
      } else nei('bytter varselet eller datoen');
    }
    // Kjernen har varslene for hvert spor i sitt eget brev, etter påberopelsen.
    for (const frist of [false, true]) {
      const varsler = (b.varsler as Data[]).filter((v) => (v.punkt === 'p33_4') === frist);
      if (varsler.length)
        send('TE', {
          type: 'send_varsel',
          varsler: varsler.map((v) => ({ hjemmel: PUNKT[v.punkt] ?? nei(`eget varsel etter ${v.punkt}`) })),
        });
    }
    if (b.begrunner) {
      const f = s.u().spor.frist.foresporsler.at(-1);
      if (!f) return { art: 'avvist', regel: 'INGEN_FORESPORSEL', melding: '' };
      send('TE', { type: 'foresporselssvar', gjelder: f.foresporsel, utdypning: B_TE });
    }
  } else {
    if (b.omVarsler.length) nei('svarer bare på varselet');
    if (b.spoer) send('BH', { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2' });
    const nye: Data[][] = [];
    for (const [slag, spor] of [['forholdet', 'forhold'], ['vederlaget', 'vederlag'], ['fristen', 'frist']] as const) {
      if (!b[slag]) continue;
      if (!s.u().spor[spor].gjeldendeKrav && !(spor === 'forhold' && s.u().spor.forhold.sisteSvar))
        return { art: 'avvist', regel: 'INGEN_KRAV', melding: spor };
      const alt = svarene(s, spor, b[slag]);
      const foer = s.u().spor[spor].gjeldendeSvar;
      if (foer) send('BH', ...alt.map((svar) => ({ type: 'revisjon', erstatter: foer.id, svar })));
      else nye.push(alt);
    }
    // Ett brev med svarene, med hver sammensetning av forslagene.
    if (nye.length) {
      const alle = nye.reduce<Data[][]>((ut, alt) => ut.flatMap((x) => alt.map((y) => [...x, y])), [[]]);
      send('BH', ...alle.map((svar) => ({ type: 'brev', svar })));
    }
  }
  return avvist ? { art: 'avvist', ...(avvist as { regel: string; melding: string }) } : { art: 'sendt', rader };
}

function godta(s: Kjernesak, spor: Spor, send: (p: Part, ...k: Data[]) => void) {
  const x = s.u().spor[spor];
  const svar = x.gjeldendeSvar ?? x.sisteSvar;
  if (!svar) return send('TE', { type: 'aksept', spor, svar: '00000000-0000-4000-8000-00000000ffff', regelversjon: KJERNE.regler.versjon });
  send('TE', { type: 'aksept', spor, svar: svar.id, regelversjon: KJERNE.regler.versjon });
}

function lagreNavn(s: Kjernesak, spor: 'vederlag' | 'frist', h: Data) {
  const krav = s.u().spor[spor].gjeldendeKrav!;
  const rader = (spor === 'vederlag' ? kravposterI(krav) : innholdIFristen(krav).frister) as Data[];
  (h.krever as Data[])
    .filter((p) => !p.saerskilt)
    .forEach((p, i) => s.navn[spor].set(p.navn, rader[i]!.id));
}
