// Spiller et forløp (`format.ts`) i dagens kjerne og leser det visningen leser (#3462). Prøvekode.
//
// Oversettelsene:
// - Påberopelsen er av typen svikt, så 34.1.2 gjelder. Varselet A sendes fra løsningen dag 1, og K1 dag 10. Utenom
//   settet `påberopelsen` godkjenner byggherren forholdet dag 2, så enigheten ikke står betinget av forholdet.
// - Brevene etter K1 legges til med sin dato den samme dagen. Trekk har kjernen bare fra løsningen, og de sendes den dagen.
// - Kravpostene er tilbud om fast sum. En innsigelse etter 34.1.2 gjelder i kjernen varselet, og dermed hele
//   vederlagskravet. Den leses her for hver kravpost i kravet. Beløpene leses per kravpost.
// - «For sent» og «i tide» alene er byggherrens svar på varselet. Et svar på beløpet er svaret på kravversjonen, og et
//   nytt svar på den samme versjonen er en revisjon. Sier brevet ikke noe om varselet, er svaret taust om det (VS-U119).
// - «Godtar beløpet» er aksepten av hele svaret. «Godtar innsigelsen» er den samme aksepten, når byggherrens siste svar på
//   kravet som gjelder, også har innsigelsen. Kjernen skiller ikke mellom å godta beløpet og å godta innsigelsen.
// - Endringsordren er henvisningen fra EO-saken (saken inngår i en endringsordre).
// Feltene:
// - `krav` er `gjeldendeKrav`, og `null` når kravet er trukket eller falt bort.
// - `avklart` og `sum` er enigheten om det gjeldende svaret (`enighet`), når visningen ikke viser den uten virkning
//   (`enighetenVises`): beløpet i det første laget, og 0 når innsigelsen er godtatt med svaret. I `påberopelsen` er
//   den betinget av forholdet, og den regnes likevel med. Enigheten om et eldre svar er ikke med.
// - `enigeHvisITide` er beløpet i det samme svaret uten innsigelsen. Kjernen har ingen enighet om beløpet mens innsigelsen
//   står, så feltet er da `null`, også når byggherren har godtatt hele beløpet.
// - `innsigelser` er `innsigelseneFoer`, med dagen den først ble gjort gjeldende. Kjernen viser ikke de senere dagene.
// - `spoersmaal` er varslene skjemaet for svaret på det gjeldende kravet spør om, når byggherren kan svare eller revidere
//   svaret og ikke har et standpunkt fra før. Kjernen spør også når partene er enige, hvis byggherren reviderer.
// Kan ikke uttrykkes, og forløpene med dem hoppes over (`IKKE_I_KJERNEN` i grunnen):
// - 34.1.2 for bare én kravpost (I1, I2, O2, D1, IA1, OB1, OB2), «ikke varslet» som noe annet enn «for sent» (N),
//   innsigelsen mot at innsigelsen kom for sent (sen), aksept av beløpet for én kravpost (aD2), aksept av en
//   innsigelse uten et svar på kravet (aI etter I), og 33.6.1 uten et svar på dagene (D1, O1, D2 i `fristen`).
// - Settet `varsler`: Saken har ett varsel etter 34.1.2 (SK-12), og kravposten viser ikke til det.
// - Settet `følgene`: 34.1.3, 34.3.3 og 34.4 har beregningsregler og særskilte poster i stedet for beløp per kravpost.
import { randomUUID } from 'node:crypto';
import { regnUtSvar } from '../../../../kjerne/frosset/utregning.ts';
import { henvisningsrad } from '../../../../kjerne/kommandoer/henvisning.ts';
import { lagForUtkastet } from '../../../../kjerne/kommandoer/lag.ts';
import { handlinger } from '../../../../kjerne/kommandoer/handlinger.ts';
import { forhaandsvis, forhaandsvistBrev, utledJournal, vurder } from '../../../../kjerne/kommandoer/skriving.ts';
import { dagenSendt, dokumenterI } from '../../../../kjerne/format/leser.ts';
import { kravposterI } from '../../../../kjerne/spor/vederlag/format.ts';
import { innholdIFristen } from '../../../../kjerne/spor/frist/format.ts';
import { SOM_BREV } from '../../../../kjerne/tester/brevet.ts';
import { type Data, EO_BREV, EO_SAK, sak, SAK, svar as svaret } from '../../../../kjerne/tester/brevsak.ts';
import { SVIKT } from '../../../../kjerne/tester/innsigelsessak.ts';
import { mellomlager } from '../../../../kjerne/tester/klient.ts';
import type { Journalrad, Krav, Svar as Kjernesvar } from '../../../../kjerne/typer.ts';
import { innsigelseneFoer, standpunkteneTilVarslene, uavklarteInnsigelser } from '../../../../kjerne/utledning/innsigelser.ts';
import { sakenNaa, sakenPaaDagen } from '../../../../kjerne/utledning/rettingen.ts';
import { enighetenVises, slikDenVises } from '../../../../kjerne/utledning/slikdenvises.ts';
import type { Utledning } from '../../../../kjerne/utledning/typer.ts';
import { betegnelse } from '../../../../kjerne/utledning/visning.ts';
import { KJERNE } from '../../../../kjerne/versjon.ts';
import type { Brev, Forloep, PostSvar, Svar, Utsagn, Varsel } from './format.ts';

export const IKKE_I_KJERNEN = 'kan ikke uttrykkes: ';
export type Kjernepost = Pick<PostSvar, 'spoersmaal' | 'enigeHvisITide' | 'avklart' | 'innsigelser'>;
export interface Kjernens {
  /** `null` når et brev i forløpet ikke kan uttrykkes i kjernen. */
  svar: (Pick<Svar, 'krav' | 'sum' | 'endringsordre'> & { poster: Record<string, Kjernepost> }) | null;
  avvist: { brev: string; grunn: string }[];
  /** Det visningen viser for sporet, til kontrollen for hånd. */
  vist?: { betegnelse: string | null; virkning: string | null; kilde: string | null; utfall: unknown; eldre: number; maaTaStilling: string[] };
}
type Spor = 'vederlag' | 'frist';

interface Tilstand {
  journal: Journalrad[];
  /** Kravversjonen i forløpet → kravet i kjernen, og svarbrevet → svaret. */
  krav: Record<string, string>;
  svar: Record<string, string>;
  varsel: string;
  /** Kravposten i forløpet → kravposten i kjernen. */
  post: Record<string, string>;
  avvist: Kjernens['avvist'];
}

const dagen = (d: number) => new Date(Date.UTC(2026, 9, 1 + d)).toISOString().slice(0, 10);
const klokke = sak();
const kontekst = (part: 'TE' | 'BH', d: number) => {
  const tid = new Date(`${dagen(d)}T10:00:00Z`);
  return { ...klokke.kontekst(part), tidspunkt: () => tid };
};
const u = (t: Pick<Tilstand, 'journal'>): Utledning => utledJournal(t.journal, KJERNE);

/** Sender kommandoen og gir raden, eller grunnen den ble avvist med. */
function send(t: Tilstand, part: 'TE' | 'BH', d: number, kommando: Data, lagtTil: boolean): Journalrad | string {
  const k = structuredClone(lagtTil ? { ...kommando, ...SOM_BREV, sendt: dagen(d), dokumentasjon: [randomUUID()] } : kommando);
  const vedlegg = mellomlager(k);
  let brev = {};
  if (!lagtTil) {
    const vist = forhaandsvis(structuredClone(k), kontekst(part, d), t.journal, KJERNE, vedlegg);
    if (!vist.godtatt) return `${vist.avvisning.regel}: ${vist.avvisning.melding}`;
    brev = forhaandsvistBrev(vist.hendelser.at(-1)!) ?? {};
  }
  const utfall = vurder({ ...brev, ...k }, kontekst(part, d), t.journal, KJERNE, vedlegg);
  if (!utfall.godtatt) return `${utfall.avvisning.regel}: ${utfall.avvisning.melding}`;
  t.journal = [...t.journal, ...utfall.hendelser];
  return utfall.hendelser.at(-1)!;
}
function maa(r: Journalrad | string): Journalrad {
  if (typeof r === 'string') throw new Error(`Starten ble avvist: ${r}`);
  return r;
}
const foerste = (r: Journalrad, felt: 'krav' | 'svar' | 'utsagn') => (r.data[felt] as { id: string }[])[0].id;

type Krever = Extract<Utsagn, { hva: 'krever' }>;
function kravkommando(t: Tilstand, k: Krever, spor: Spor): Data {
  if (spor === 'frist') return { type: 'krav', spor, innhold: { frister: [{ navn: 'Sluttfristen', dager: k.poster[0].beloep }] } };
  const gjeldende = u(t).spor.vederlag.gjeldendeKrav;
  const iKravet = gjeldende ? kravposterI(gjeldende) : [];
  const trekker = iKravet.filter((p) => !k.poster.some((x) => t.post[x.id] === p.id)).map((p) => p.id);
  return {
    type: 'krav', spor,
    innhold: {
      ...(trekker.length ? { trekker } : {}),
      kravposter: k.poster.map((p) => ({
        ...(iKravet.some((x) => x.id === t.post[p.id]) ? { id: t.post[p.id] } : {}),
        beskrivelse: `Arbeid ${p.id}`, oppgjoersform: 'tilbud', beloep: p.beloep,
      })),
    },
  };
}
function settKravet(t: Tilstand, r: Journalrad, k: Krever, spor: Spor) {
  t.krav = { ...t.krav, [k.versjon]: foerste(r, 'krav') };
  const kravet = alleKrav(u(t), spor).find((x) => x.id === t.krav[k.versjon])!;
  t.post = spor === 'frist'
    ? { F: innholdIFristen(kravet).frister[0].id }
    : { ...t.post, ...Object.fromEntries(k.poster.map((p) => [p.id, kravposterI(kravet).find((x) => navnet(x) === p.id)!.id])) };
}
/** Kravposten i forløpet. Kjernen kan gi kravposten en annen betegnelse. */
const navnet = (p: { beskrivelse?: string }) => p.beskrivelse!.replace('Arbeid ', '');
const alleKrav = (x: Utledning, spor: Spor): Krav[] => [x.spor[spor], x.bortfalt[spor]].flatMap((s) => [...s.krav, ...s.kravUtenforRekken]);
/** Det siste svaret på kravet eller varselet, også et svar utenfor rekken. */
const sisteSvar = (x: Utledning, spor: Spor, gjelder: string): Kjernesvar | undefined =>
  [...x.spor[spor].svar, ...x.spor[spor].svarUtenforRekken, ...x.spor[spor].svarPaaVarsler].filter((s) => s.gjelder === gjelder).at(-1);

function start(f: Forloep, sett: string, spor: Spor): Tilstand {
  const t: Tilstand = { journal: [...klokke.journal], krav: {}, svar: {}, varsel: '', post: {}, avvist: [] };
  const paaberopt = foerste(maa(send(t, 'TE', 1, SVIKT, false)), 'krav');
  t.varsel = foerste(maa(send(t, 'TE', f.varselbrev.A.dag, { type: 'send_varsel', varsler: [{ hjemmel: spor === 'frist' ? '33.4' : '34.1.2' }] }, false)), 'utsagn');
  if (sett !== 'påberopelsen') maa(send(t, 'BH', 2, { type: 'brev', svar: [svaret('forhold', paaberopt, { resultat: 'godkjent' })] }, false));
  const k = f.brev[0].utsagn[0] as Krever;
  settKravet(t, maa(send(t, 'TE', f.brev[0].dag, { ...kravkommando(t, k, spor), utdypning: 'Begrunnelsen.' }, false)), k, spor);
  return t;
}

/** Et svar eller en revisjon av det siste svaret på det samme, lagt til. */
function svarPaa(t: Tilstand, b: Brev, spor: Spor, gjelder: string, v: Data, resultat: Data): string | null {
  const foer = sisteSvar(u(t), spor, gjelder);
  const s = svaret(spor, gjelder, v, resultat, null);
  const r = send(t, 'BH', b.dag, foer ? { type: 'revisjon', erstatter: foer.id, svar: s } : { type: 'brev', svar: [s] }, true);
  if (typeof r === 'string') return r;
  t.svar = { ...t.svar, [b.id]: foerste(r, 'svar') };
  return null;
}

/** Tar brevet inn i `t`, eller gir grunnen til at det ikke gikk. */
function taInn(t: Tilstand, b: Brev, spor: Spor): string | null {
  const ett = <H extends Utsagn['hva']>(hva: H) => b.utsagn.find((x) => x.hva === hva) as Extract<Utsagn, { hva: H }> | undefined;
  const gikk = (r: Journalrad | string) => (typeof r === 'string' ? r : null);
  const x = u(t);
  const om = b.utsagn.filter((y) => y.hva === 'om varselet');
  for (const o of om) {
    if (o.poster) return `${IKKE_I_KJERNEN}${o.varsel.split(':')[0]} for bare én kravpost`;
    if (o.sier === 'ikke varslet') return `${IKKE_I_KJERNEN}«ikke varslet»`;
  }
  const iTide = (punkt: string) => {
    const o = om.find((y) => y.varsel.startsWith(`${punkt}:`));
    return o && o.sier === 'i tide';
  };
  const krever = ett('krever');
  if (krever) {
    const r = send(t, 'TE', b.dag, kravkommando(t, krever, spor), true);
    if (typeof r === 'string') return r;
    settKravet(t, r, krever, spor);
    return null;
  }
  const beloep = ett('svarer på beløpet');
  if (beloep) {
    const kravId = t.krav[beloep.versjon];
    if (!kravId) return 'kravet svaret gjelder, ble avvist';
    const krav = alleKrav(x, spor).find((k) => k.id === kravId)!;
    const sagt = iTide(spor === 'frist' ? '33.4' : '34.1.2');
    const v: Data = spor === 'frist'
      ? {
          vilkar_oppfylt: true,
          ...(sagt === undefined ? {} : { frist_varsel_ok: sagt }),
          ...(iTide('33.6.1') === undefined ? {} : { spesifisert_krav_ok: iTide('33.6.1') }),
          frister: [{ dager: beloep.beloep.F, ...(beloep.hvisForSent ? { dager_maatte_forstaa: beloep.hvisForSent.F } : {}) }],
        }
      : {
          ...(sagt === undefined ? {} : { hovedkrav_varslet_i_tide: sagt }),
          kravposter: kravposterI(krav).flatMap((p) => {
            const id = navnet(p);
            const godtar = beloep.beloep[id];
            return godtar === undefined ? [] : [{ gjelder: p.id, aksepterer: true, ...(godtar === p.beloep ? { vurdering: 'godkjent' } : { vurdering: 'delvis', godkjent_beloep: godtar }) }];
          }),
        };
    let resultat: Data = {};
    try {
      resultat = regnUtSvar(spor, v, { krav, paaberopelse: x.spor.forhold.gjeldendeKrav, staar: innsigelseneFoer(sakenPaaDagen(x, dagen(b.dag)), spor, kravId), lagtTil: true }, KJERNE.regler) as unknown as Data;
    } catch (e) {
      return `utregningen: ${(e as Error).message.replaceAll(/[0-9a-f-]{36}/g, 'kravposten')}`;
    }
    return svarPaa(t, b, spor, kravId, v, resultat);
  }
  if (om.length) {
    if (om[0].varsel.startsWith('33.6.1')) return `${IKKE_I_KJERNEN}33.6.1 uten et svar på dagene`;
    return svarPaa(t, b, spor, t.varsel, { varslet_i_tide: om[0].sier === 'i tide' }, {});
  }
  const aksept = (sporet: Spor | 'forhold', id: string) => gikk(send(t, 'TE', b.dag, { type: 'aksept', spor: sporet, svar: id, regelversjon: KJERNE.regler.versjon }, true));
  const godtar = ett('godtar beløpet');
  if (godtar) {
    if (godtar.poster) return `${IKKE_I_KJERNEN}aksept av beløpet for bare én kravpost`;
    return t.svar[godtar.svar] ? aksept(spor, t.svar[godtar.svar]) : 'svaret som godtas, ble avvist';
  }
  const innsigelse = ett('godtar innsigelsen');
  if (innsigelse) {
    const s = x.spor[spor].gjeldendeSvar;
    return s && harInnsigelsen(s, innsigelse.varsel.split(':')[0]) ? aksept(spor, s.id) : `${IKKE_I_KJERNEN}aksept av en innsigelse uten et svar på kravet`;
  }
  if (ett('innsigelsen kom for sent')) return `${IKKE_I_KJERNEN}at innsigelsen kom for sent`;
  if (ett('retter datoen')) return `${IKKE_I_KJERNEN}retting av et varsel sendt i løsningen`;
  const trekk = ett('trekker kravet');
  if (trekk) return t.krav[trekk.versjon] ? gikk(send(t, 'TE', b.dag, { type: 'trekk', spor }, false)) : 'kravet som trekkes, ble avvist';
  if (ett('trekker påberopelsen')) return gikk(send(t, 'TE', b.dag, { type: 'trekk', spor: 'forhold' }, false));
  if (ett('påberoper på nytt')) return gikk(send(t, 'TE', b.dag, SVIKT, false));
  const forhold = x.spor.forhold;
  if (ett('avslår forholdet')) {
    const k = forhold.gjeldendeKrav;
    if (!k) return 'ingen påberopelse å svare på';
    const s = svaret('forhold', k.id, { resultat: 'avslaatt' }, {}, null);
    return gikk(send(t, 'BH', b.dag, forhold.gjeldendeSvar ? { type: 'revisjon', erstatter: forhold.gjeldendeSvar.id, svar: s } : { type: 'brev', svar: [s] }, true));
  }
  if (ett('godtar avslaget på forholdet')) return forhold.gjeldendeSvar ? aksept('forhold', forhold.gjeldendeSvar.id) : 'ikke noe avslag å godta';
  if (ett('gir endringsordre')) {
    if (x.inngaarIEndringsordre) return 'saken inngår alt i en endringsordre';
    t.journal = [...t.journal, henvisningsrad(
      { sakId: SAK, versjon: t.journal.at(-1)!.versjon, eventId: randomUUID(), tidspunkt: new Date(`${dagen(b.dag)}T10:00:00Z`), aktoerId: 'bh', part: 'BH', teamId: null },
      { art: 'inngaar_i_endringsordre', fraSak: EO_SAK, fraHendelse: EO_BREV }, KJERNE)];
    return null;
  }
  return `${IKKE_I_KJERNEN}${b.utsagn[0].hva}`;
}

/** Svaret gjør innsigelsen gjeldende selv, eller er lest med den fra et svar før. */
const harInnsigelsen = (s: Kjernesvar, punkt: string): boolean =>
  s.standpunkter.some((p) => (p.art === 'rettidighet' ? p.hjemmel === punkt : p.art === 'spesifisering' && punkt === '33.6.1') && 'iTide' in p && p.iTide === false) ||
  s.beslutningsgrunnlag.innsigelser_lest_med.some((i) => i.hjemmel === punkt);

/** Dagen i forløpet brevet ble sendt, slik kjernen leser den (`dagenSendt`). */
function dagenFor(x: Utledning, dokument: string): number {
  const d = [...dokumenterI(x.journal)].find((y) => y.id === dokument)!;
  return Math.round((Date.parse(dagenSendt({ id: d.svar[0].id, dokument }, d)!) - Date.UTC(2026, 9, 1)) / 86400000);
}

function les(t: Tilstand, spor: Spor): Omit<Kjernens, 'avvist'> {
  const x = u(t);
  if (!x.forstaatt) throw new Error(`Saken er ikke forstått: ${JSON.stringify(x.begrensninger)}`);
  const s = x.spor[spor];
  const krav = s.gjeldendeKrav;
  const e = s.enighet;
  const virkning = enighetenVises(x, spor);
  const virker = e !== null && virkning !== 'uten_virkning';
  const uavklart = uavklarteInnsigelser(sakenNaa(x), spor);
  const vist: NonNullable<Kjernens['vist']> = {
    betegnelse: betegnelse(x, spor), virkning, kilde: slikDenVises(x).spor[spor].enighet?.grunnlag.kilde ?? null,
    utfall: slikDenVises(x).spor[spor].enighet?.grunnlag.utfall ?? null, eldre: s.enigheterOmEldreSvar.length,
    maaTaStilling: uavklart.map((i) => i.hjemmel),
  };
  const endringsordre = x.inngaarIEndringsordre !== null;
  if (!krav) return { svar: { krav: null, sum: 0, endringsordre, poster: {} }, vist };
  const versjon = Object.keys(t.krav).find((k) => t.krav[k] === krav.id)!;
  const varselet = (hjemmel: string): Varsel => (hjemmel === '33.6.1' ? `33.6.1:${versjon}` : `${hjemmel}:A`) as Varsel;
  const enigOm = e && x.svar[e.grunnlag.svar].svar;
  const innsigelser = Object.fromEntries(innsigelseneFoer(sakenNaa(x), spor).map((i) => [varselet(i.hjemmel), {
    status: (virker && enigOm && harInnsigelsen(enigOm, i.hjemmel) ? 'godtatt' : 'åpen') as 'godtatt' | 'åpen',
    datoer: [dagenFor(x, i.dokument)],
  }]));
  // Spørsmålene skjemaet stiller om varselet i et svar på kravet nå, når byggherren kan svare og ikke alt har et standpunkt.
  const kanSvare = handlinger(x, 'BH').some((h) => h === `svare:${spor}` || h === `revidere:${spor}`);
  const tomt = { ...svaret(spor, krav.id, spor === 'frist' ? { frister: innholdIFristen(krav).frister.map(() => ({ dager: null, dager_maatte_forstaa: null })) } : { kravposter: [] }, {}, null) } as unknown as Parameters<typeof lagForUtkastet>[0];
  const staar = standpunkteneTilVarslene(sakenNaa(x), spor);
  const FELT: Record<string, string> = { hovedkrav_varslet_i_tide: '34.1.2', frist_varsel_ok: '33.4', spesifisert_krav_ok: '33.6.1' };
  const spoersmaal = !kanSvare ? [] : lagForUtkastet(tomt, sakenNaa(x), KJERNE.regler).stilt
    .flatMap((q) => FELT[(q as { spoersmaal: string }).spoersmaal] ?? [])
    .filter((h) => !staar.some((p) => p.hjemmel === h)).map(varselet).sort();
  const utfall = e?.grunnlag.utfall;
  const forst = utfall?.frister ? (utfall.frister[0]?.dager ?? null) : null;
  const postene = spor === 'frist' ? innholdIFristen(krav).frister.map((p) => ({ id: p.id, navn: 'F', krevd: p.dager as number })) : kravposterI(krav).map((p) => ({ id: p.id, navn: navnet(p), krevd: p.beloep as number }));
  const poster = Object.fromEntries(postene.map((p): [string, Kjernepost] => [
    p.navn,
    { innsigelser, spoersmaal, avklart: virker ? beloepetI(enigOm!, spor, p.id, p.krevd, forst) : null, enigeHvisITide: virker ? beloepetI(enigOm!, spor, p.id, p.krevd, undefined) : null },
  ]));
  const sum = !virker ? 0 : spor === 'frist' ? (utfall!.frister ?? []).reduce((a, f) => a + (f.dager ?? 0), 0) : (utfall!.beloep ?? 0);
  const lagtSammen = Object.values(poster).reduce((a, p) => a + ((p.avklart as number | null) ?? 0), 0);
  if (lagtSammen !== sum) throw new Error(`Kravpostene er ${lagtSammen}, og enigheten i kjernen er ${sum}`);
  return { svar: { krav: versjon, sum, endringsordre, poster }, vist };
}

/** Beløpet svaret har for kravposten: i det første laget (`forst`), eller når varselet kom i tide. */
function beloepetI(s: Kjernesvar, spor: Spor, id: string, krevd: number, forst: number | null | undefined): number | null {
  if (spor === 'frist') {
    if (forst !== undefined) return forst;
    const d = s.standpunkter.find((p) => p.art === 'dager');
    return d?.art === 'dager' ? d.vurdert : krevd;
  }
  if (forst !== undefined && harInnsigelsen(s, '34.1.2')) return 0;
  const b = s.standpunkter.find((p) => p.art === 'beloep' && p.gjelder === id);
  return b?.art === 'beloep' ? (b.godkjent ?? (b.resultat === 'godkjent' ? krevd : 0)) : null;
}

const lager = new Map<string, Tilstand>();
export function kjernen(f: Forloep, sett: string): Kjernens | null {
  if (!['enighet', 'versjoner', 'fristen', 'påberopelsen'].includes(sett)) return null;
  const spor: Spor = sett === 'fristen' ? 'frist' : 'vederlag';
  let noekkel = sett;
  let t = lager.get(noekkel);
  if (!t) lager.set(noekkel, (t = start(f, sett, spor)));
  for (const b of f.brev.slice(1)) {
    noekkel += ` ${b.id}@${b.dag}`;
    const foer = lager.get(noekkel);
    if (foer) t = foer;
    else {
      t = { ...t };
      const grunn = taInn(t, b, spor);
      if (grunn) t.avvist = [...t.avvist, { brev: b.id, grunn }];
      if (lager.size > 20000) lager.clear();
      lager.set(noekkel, t);
    }
    if (t.avvist.at(-1)?.grunn.startsWith(IKKE_I_KJERNEN)) return { svar: null, avvist: t.avvist };
  }
  return { ...les(t, spor), avvist: t.avvist };
}
