/**
 * PRØVE (#3425). Kjører et forløp fra `brevsett-1.json` i kjernen, i den rekkefølgen som er oppgitt, og leser
 * ut det fasiten sier noe om. Avvises et brev, prøves de andre måtene parten kan si det samme på først.
 */
import { randomUUID } from 'node:crypto';
import type { Brev, Fasit, Kravspor } from '../../docs/vedlegg/rekkefoelgen-2026-12-24/fasit.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { type Krav, SPOR, type Spor } from '../typer.ts';
import { kraveneI, svareneI } from '../utledning/bortfallet.ts';
import { paaberopelsenPaaDagen } from '../utledning/gjeldende.ts';
import { innsigelseneFoer } from '../utledning/innsigelser.ts';
import { sakenPaaDagen } from '../utledning/rettingen.ts';
import { lesJournal } from '../format/leser.ts';
import { utled } from '../sakstyper/register.ts';
import type { Utledning } from '../utledning/typer.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import { type Data, FRISTKRAV, medFristen, PAABEROPELSE, sak, svar, tilbud, utenFelt } from './brevsak.ts';

// Grenen for #3482 har ikke utgavene.
export const utgaven = (await import('../utledning/etterdagen.ts').catch(() => null)) as
  | typeof import('../utledning/etterdagen.ts')
  | null;

type Sak = ReturnType<typeof sak>;
const dato = (dag: number) => `2026-10-${String(dag).padStart(2, '0')}`;
const alleKrav = (u: Utledning, spor: Spor): Krav[] => [...kraveneI(u.bortfalt[spor]), ...kraveneI(u.spor[spor])];
const alleSvar = (u: Utledning, spor: Spor) => [...svareneI(u.bortfalt[spor]), ...svareneI(u.spor[spor])];

export type Lest = Omit<Fasit, 'aapent' | 'subsidiaert'> & { subsidiaert: Record<string, boolean> };
export type Resultat =
  | { avvist: string; brev: string; utenfor: boolean; saken: Lest | null }
  | { lest: Lest; u: Utledning; s: Sak; id: Record<string, string> };

/** Saken slik kommandoen prøver brevet mot den. */
function sakenFoer(s: Sak, b: Brev, id: Record<string, string>): Utledning {
  if (!b.utenfor || !utgaven?.flytter()) return s.u();
  const rader = utgaven.radeneFoer([...lesJournal(s.journal, KJERNE.leserformat)], {
    dag: dato(b.dag), aksept: b.art === 'aksept', svar: b.art === 'svar', gjelder: b.gjelder ? id[b.gjelder]! : null,
  });
  return utled(rader, KJERNE.regler);
}

/** Måtene avsenderen kan si dette brevet på i løsningen. */
function kommandoene(b: Brev, s: Sak, id: Record<string, string>): Data[] {
  switch (b.art) {
    case 'påberopelse':
      return [b.utenfor ? utenFelt(PAABEROPELSE, 'utdypning') : PAABEROPELSE];
    case 'trekk':
      return [{ type: 'trekk', spor: b.spor }];
    case 'aksept':
      return [{ type: 'aksept', spor: b.spor, svar: id[b.gjelder!], regelversjon: KJERNE.regler.versjon }];
    case 'krav': {
      if (b.spor === 'frist')
        return [{ type: 'krav', spor: 'frist', innhold: { frister: [{ navn: 'Sluttfristen', dager: b.tall }] }, ...(b.utenfor ? {} : { utdypning: FRISTKRAV.utdypning }) }];
      const [ny] = tilbud(b.tall).kravposter as Data[];
      const uten = utenFelt(ny!, 'betegnelse');
      // Det er samme kravpost i alle versjonene. Første gang har den ingen ID.
      const kjente = [...new Set(alleKrav(s.u(), 'vederlag').flatMap((k) => kravposterI(k).map((p) => p.id)))].reverse();
      return [...kjente.map((x) => ({ id: x, ...uten })), uten].map((p) => ({ type: 'krav', spor: 'vederlag', innhold: { kravposter: [p] } }));
    }
    default: {
      const u = sakenFoer(s, b, id);
      const spor = b.spor;
      const krav = alleKrav(u, spor).find((k) => k.id === id[b.gjelder!]);
      if (!krav) return [];
      const heltGodkjent = (tall: number | undefined) =>
        spor === 'vederlag' && kravposterI(krav).every((p) => (p as { beloep?: number }).beloep === tall);
      const v: Data =
        spor === 'forhold'
          ? { resultat: b.resultat === 'avslått' ? 'avslaatt' : 'godkjent', grunnlag_varslet_i_tide: true }
          : spor === 'vederlag'
            ? {
                kravposter: kravposterI(krav).map((p) => ({
                  gjelder: p.id, aksepterer: true,
                  ...(heltGodkjent(b.tall) ? { vurdering: 'godkjent' } : { vurdering: 'delvis', godkjent_beloep: b.tall }),
                })),
              }
            : medFristen({
                ...(b.varselet === 'taust' ? {} : { frist_varsel_ok: b.varselet === 'i tide' }),
                spesifisert_krav_ok: true, vilkar_oppfylt: true, dager: b.tall,
              });
      const p = sakenPaaDagen(u, b.utenfor ? dato(b.dag) : null);
      const utregning = regnUtSvar(
        spor, v,
        { krav, paaberopelse: spor === 'forhold' ? krav : paaberopelsenPaaDagen(p), staar: spor === 'forhold' ? [] : innsigelseneFoer(p, spor), lagtTil: b.utenfor },
        KJERNE.regler
      );
      const nytt = svar(spor, krav.id, v, utregning, b.utenfor ? null : undefined);
      const paaKravet = alleSvar(u, spor).filter((x) => x.gjelder === krav.id).reverse();
      return [{ type: 'brev', svar: [nytt] }, ...paaKravet.map((x) => ({ type: 'revisjon', erstatter: x.id, svar: nytt }))];
    }
  }
}

const kort = (m: string) => /"regel":"(\w+)"/.exec(m)?.[1] ?? `KASTET ${m.replace(/[0-9a-f]{8}-[0-9a-f-]+/g, '#').slice(0, 600)}`;

export function kjoer(brevene: readonly Brev[], rekke: readonly string[]): Resultat {
  utgaven?.oppgitt.erstattetAv.clear();
  utgaven?.oppgitt.lagret.clear();
  const s = sak();
  const id: Record<string, string> = {};
  const dokument: Record<string, string> = {};
  s.settDagen(2);
  const start = s.send('TE', PAABEROPELSE, true);
  id['start'] = (start.data.krav as { id: string }[])[0]!.id;
  dokument['start'] = start.event_id;
  s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] }, true);
  const alleUtenfor = brevene.every((b) => b.utenfor);
  let klokka = 2;
  const lagtTil: Brev[] = [];
  let foerste: { avvist: string; brev: string; utenfor: boolean } | null = null;
  for (const navnet of rekke) {
    const b = brevene.find((x) => x.navn === navnet)!;
    // Brevet svarer på, godtar eller trekker et brev som ble avvist, og kan ikke legges til.
    if (b.gjelder && !id[b.gjelder]) continue;
    klokka = alleUtenfor ? 30 : Math.max(klokka, b.dag);
    s.settDagen(klokka);
    // c: avsenderen sier hvilket brev som erstattet dette.
    const sammeSpoersmaal = (x: Brev) => x.art === b.art && x.spor === b.spor && (b.art !== 'svar' || x.gjelder === b.gjelder);
    const neste = ['krav', 'påberopelse', 'svar'].includes(b.art)
      ? lagtTil.filter((x) => sammeSpoersmaal(x) && x.dag > b.dag).sort((x, y) => x.dag - y.dag)[0]
      : undefined;
    if (utgaven) utgaven.oppgitt.venter = b.utenfor && neste ? dokument[neste.navn]! : null;
    let feil = 'FANT_IKKE_KRAVET';
    let rad;
    for (const k of kommandoene(b, s, id)) {
      const foer = s.journal.length;
      try {
        rad = s.send(b.part, b.utenfor ? { ...k, ...SOM_BREV, sendt: dato(b.dag), dokumentasjon: [randomUUID()] } : k, true);
        break;
      } catch (e) {
        s.journal.length = foer;
        // Avvisningen av det første forsøket er den parten ser, unntatt når svaret skal være et nytt svar.
        const m = kort((e as Error).message);
        if (feil === 'FANT_IKKE_KRAVET' || feil === 'ALLEREDE_SVART' || feil === 'KRAVPOSTENE') feil = m;
      }
    }
    // Et avvist brev står som dokumentasjon (OV-U143), og partene fortsetter.
    if (!rad) {
      foerste ??= { avvist: `${b.spor} ${b.art}: ${feil}`, brev: navnet, utenfor: b.utenfor };
      if (utgaven) utgaven.oppgitt.venter = null;
      continue;
    }
    if (utgaven?.oppgitt.venter) utgaven.oppgitt.erstattetAv.set(rad.event_id, utgaven.oppgitt.venter);
    if (utgaven) utgaven.oppgitt.venter = null;
    utgaven?.oppgitt.lagret.add(rad.event_id);
    const data = rad.data as Record<'krav' | 'svar' | 'utsagn', { id: string }[] | undefined>;
    id[navnet] = (data.krav?.[0] ?? data.svar?.[0] ?? data.utsagn?.[0])!.id;
    dokument[navnet] = rad.event_id;
    lagtTil.push(b);
  }
  const u = s.u();
  if (!u.forstaatt)
    return { avvist: `ikke forstått: ${u.begrensninger[0]!.grunn}`, brev: rekke.at(-1)!, utenfor: true, saken: null };
  if (foerste) return { ...foerste, saken: les(u, id, brevene) };
  return { lest: les(u, id, brevene), u, s, id };
}

function les(u: Utledning, id: Record<string, string>, brevene: readonly Brev[]): Lest {
  const navn = new Map(Object.entries(id).map(([n, x]) => [x, n]));
  const brevet = (x: string | undefined | null) => (x ? brevene.find((b) => b.navn === navn.get(x)) : undefined);
  const sporet = (spor: Kravspor) => {
    const s = u.spor[spor];
    const utfall = s.enighet?.grunnlag.utfall;
    return {
      krav: s.gjeldendeKrav ? navn.get(s.gjeldendeKrav.id)! : null,
      krevd: brevet(s.gjeldendeKrav?.id)?.tall ?? null,
      svart: brevet(s.gjeldendeSvar?.id)?.tall ?? null,
      enige: utfall ? ((spor === 'vederlag' ? utfall.beloep : utfall.frister?.[0]?.dager) ?? null) : null,
    };
  };
  return {
    vederlag: sporet('vederlag'),
    frist: sporet('frist'),
    forhold: {
      krav: navn.get(u.spor.forhold.gjeldendeKrav?.id ?? '') ?? '-',
      svar: brevet(u.spor.forhold.gjeldendeSvar?.id)?.resultat ?? null,
      avslagetGodtatt: u.forholdAvvist,
    },
    bortfalt: SPOR.flatMap((x) => kraveneI(u.bortfalt[x]).map((k) => navn.get(k.id)!)).sort(),
    subsidiaert: Object.fromEntries(
      Object.values(u.svar)
        .filter(({ svar: x }) => x.spor !== 'forhold' && brevet(x.id)?.utenfor)
        .map(({ svar: x }) => [navn.get(x.id)!, /subsidiært/i.test(x.beslutningsgrunnlag.linje)])
    ),
  };
}
