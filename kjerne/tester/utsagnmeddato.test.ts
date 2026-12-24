/**
 * PRØVE (#3425): de samme brevene lagt til i ulik rekkefølge, i tilfeldige forløp. Fasiten er saken
 * når brevene legges til i den rekkefølgen de ble sendt.
 *   KJERNEMODUS=av|toklokker|nylest FROE=1 SEKUNDER=45 UT=fil.json npx vitest run <denne>
 */
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { regnUtSvar } from '../frosset/utregning.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { type Krav, SPOR, type Spor } from '../typer.ts';
import { kraveneI, svareneI, varsleneI } from '../utledning/bortfallet.ts';
import { paaberopelsenPaaDagen } from '../utledning/gjeldende.ts';
import { innsigelseneFoer } from '../utledning/innsigelser.ts';
import { avsluttetAvTe } from '../utledning/predikater.ts';
import { sakenPaaDagen } from '../utledning/rettingen.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import {
  type Data,
  FRISTKRAV,
  INNLEGGET,
  medFristen,
  PAABEROPELSE,
  sak,
  svar,
  tilbud,
  utenFelt,
} from './brevsak.ts';

type Sak = ReturnType<typeof sak>;
type Ider = Record<string, string>;
export interface Brev {
  navn: string;
  art: string;
  part: 'TE' | 'BH';
  dag: number;
  maal: string | null;
  herfra: boolean;
}

const env = process.env;
let froe = Number(env.FROE ?? 1) * 7919;
const tilf = () => ((froe = (froe * 1103515245 + 12345) & 0x7fffffff) >>> 8) / (0x7fffffff >>> 8);
const velg = <T>(xs: readonly T[]): T => xs[Math.floor(tilf() * xs.length)]!;
const dato = (dag: number) => `2026-10-${String(dag).padStart(2, '0')}`;
const alleKrav = (s: Sak, spor: Spor): Krav[] => {
  const u = s.u();
  return [...kraveneI(u.bortfalt[spor]), ...kraveneI(u.spor[spor])];
};

/** Brevene som kan følge, etter dem som alt er sendt. Målet er det siste i sporet, som i en vanlig brevveksling. */
function neste(sendt: readonly Brev[]): Omit<Brev, 'dag' | 'navn' | 'herfra'>[] {
  const siste = (f: (b: Brev) => boolean) => sendt.filter(f).at(-1) ?? null;
  const paa = siste((b) => b.art === 'påberopelse');
  const ut: Omit<Brev, 'dag' | 'navn' | 'herfra'>[] = [];
  const te = (art: string, maal: string | null = null) => ut.push({ art, part: 'TE', maal });
  const bh = (art: string, maal: string | null = null) => ut.push({ art, part: 'BH', maal });
  te('vederlagskrav');
  te('fristkrav');
  if (!sendt.some((b) => b.art === 'varsel 33.4')) te('varsel 33.4');
  bh('avslag', paa?.navn ?? 'start');
  bh('godkjenning', paa?.navn ?? 'start');
  const forholdet = siste((b) => b.art === 'avslag' || b.art === 'godkjenning');
  if (forholdet?.art === 'avslag') {
    te('aksept forhold', forholdet.navn);
    te('påberopelse');
  }
  const v = siste((b) => b.art === 'vederlagskrav');
  if (v) bh(velg(['vederlagssvar delvis', 'vederlagssvar helt']), v.navn);
  const f = siste((b) => b.art === 'fristkrav');
  if (f) bh(velg(['fristsvar innsigelse', 'fristsvar taust', 'fristsvar delvis']), f.navn);
  const varselet = siste((b) => b.art === 'varsel 33.4');
  if (varselet) bh('innsigelse mot varselet', varselet.navn);
  const vs = siste((b) => b.art.startsWith('vederlagssvar'));
  if (vs) te('aksept vederlag', vs.navn);
  const fs = siste((b) => b.art.startsWith('fristsvar'));
  if (fs) te('aksept frist', fs.navn);
  return ut;
}

function kommandoen(b: Brev, s: Sak, id: Ider): Data {
  const svaret = (spor: Spor, vurderinger: Data): Data => {
    const krav = alleKrav(s, spor).find((k) => k.id === id[b.maal!])!;
    const paaberopelse =
      spor === 'forhold' ? krav : paaberopelsenPaaDagen(sakenPaaDagen(s.u(), dato(b.dag)));
    const staar =
      spor === 'forhold' ? [] : innsigelseneFoer(sakenPaaDagen(s.u(), dato(b.dag)), spor);
    const utregning = regnUtSvar(
      spor,
      vurderinger,
      { krav, paaberopelse, staar, lagtTil: true },
      KJERNE.regler
    );
    return {
      type: 'brev',
      svar: [svar(spor, krav.id, vurderinger, utregning, b.herfra ? undefined : null)],
    };
  };
  const poster = (v: Data) => ({
    kravposter: kravposterI(alleKrav(s, 'vederlag').find((k) => k.id === id[b.maal!])!).map(
      (p) => ({ gjelder: p.id, ...v })
    ),
  });
  const frist = (v: Data) => medFristen({ spesifisert_krav_ok: true, vilkar_oppfylt: true, ...v });
  const aksept = (spor: Spor): Data => ({
    type: 'aksept',
    spor,
    svar: id[b.maal!],
    regelversjon: KJERNE.regler.versjon,
  });
  switch (b.art) {
    case 'påberopelse':
      return utenFelt(PAABEROPELSE, 'utdypning');
    case 'vederlagskrav': {
      const gjeldende = s.u().spor.vederlag.gjeldendeKrav;
      const [post] = tilbud(100000 + b.dag * 1000).kravposter as Data[];
      const ny = utenFelt(post, 'betegnelse');
      return {
        type: 'krav',
        spor: 'vederlag',
        innhold: {
          kravposter: gjeldende
            ? kravposterI(gjeldende).map(({ id: x }) => ({ id: x, ...ny }))
            : [ny],
        },
      };
    }
    case 'fristkrav':
      return { type: 'krav', spor: 'frist', innhold: FRISTKRAV.innhold };
    case 'varsel 33.4':
      return { type: 'varsel', varsler: [{ hjemmel: '33.4' }] };
    case 'avslag':
      return svaret('forhold', { resultat: 'avslaatt', grunnlag_varslet_i_tide: true });
    case 'godkjenning':
      return svaret('forhold', { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
    case 'vederlagssvar delvis':
      return svaret(
        'vederlag',
        poster({ vurdering: 'delvis', godkjent_beloep: 20000, aksepterer: true })
      );
    case 'vederlagssvar helt':
      return svaret('vederlag', poster({ vurdering: 'godkjent', aksepterer: true }));
    case 'innsigelse mot varselet':
      return {
        type: 'brev',
        svar: [svar('frist', id[b.maal!]!, { varslet_i_tide: false }, {}, null)],
      };
    case 'fristsvar innsigelse':
      return svaret('frist', frist({ frist_varsel_ok: false, dager: 20 }));
    case 'fristsvar taust':
      return svaret('frist', frist({ dager: 20 }));
    case 'fristsvar delvis':
      return svaret('frist', frist({ frist_varsel_ok: true, dager: 10 }));
    case 'aksept forhold':
      return aksept('forhold');
    case 'aksept vederlag':
      return aksept('vederlag');
    default:
      return aksept('frist');
  }
}

/** Et nytt svar på samme krav sendes som en revisjon av det gjeldende, som i skjemaet. */
function sendBrevet(s: Sak, b: Brev, brevet: Data) {
  try {
    return s.send(b.part, brevet, true);
  } catch (e) {
    // En kravpost som bare står i et senere krav, er ukjent i saken slik den sto dagen kravet ble sendt.
    if ((e as Error).message.includes('KRAVPOSTENE')) {
      const { kravposter } = brevet.innhold as { kravposter: Data[] };
      return s.send(
        b.part,
        { ...brevet, innhold: { kravposter: kravposter.map((p) => utenFelt(p, 'id')) } },
        true
      );
    }
    if (!(e as Error).message.includes('ALLEREDE_SVART')) throw e;
    const [nytt] = brevet.svar as { spor: Spor; gjelder: string }[];
    const u = s.u();
    const paaKravet = [u.spor[nytt!.spor], u.bortfalt[nytt!.spor]]
      .flatMap((x) => [...svareneI(x), ...x.svarPaaVarsler])
      .filter((x) => x.gjelder === nytt!.gjelder);
    // Prøver hvert svar på kravet, så en avvisning ikke skyldes at prøven viste til feil svar.
    let siste: unknown = e;
    for (const { id: erstatter } of paaKravet.reverse())
      try {
        return s.send(b.part, { ...brevet, type: 'revisjon', erstatter, svar: nytt }, true);
      } catch (feil) {
        siste = feil;
      }
    throw siste;
  }
}

type Resultat = { avvist: string } | { sak: Record<string, unknown> };

/** Påberopelsen sendt fra løsningen 2. oktober, og ti dager til. Brukes om igjen med journalen kuttet. */
let saken: Sak | null = null;
function sakenFoer(): Sak {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const paaberopelsen = s.journal[1]!;
  for (let dag = 3; dag <= 12; dag++)
    s.send('TE', { ...INNLEGGET, gjelder: paaberopelsen.event_id });
  return s;
}

export function kjoer(rekken: readonly Brev[]): Resultat {
  const s = (saken ??= sakenFoer());
  s.journal.length = 12;
  const id: Ider = { start: s.u().spor.forhold.gjeldendeKrav!.id };
  const navn = new Map<string, string>([[id.start!, 'start']]);
  for (const b of rekken) {
    const brevet = {
      ...kommandoen(b, s, id),
      ...SOM_BREV,
      sendt: dato(b.dag),
      dokumentasjon: [randomUUID()],
    };
    let rad;
    try {
      rad = sendBrevet(s, b, brevet);
    } catch (e) {
      const m = (e as Error).message;
      const regel = /"regel":"(\w+)"/.exec(m)?.[1];
      return {
        avvist: `${b.art}: ${regel ?? `KASTET ${m.replace(/[0-9a-f]{8}-[0-9a-f-]+/g, '#').slice(0, 130)}`}`,
      };
    }
    const data = rad.data as Record<'krav' | 'svar' | 'utsagn', { id: string }[] | undefined>;
    id[b.navn] = (data.krav?.[0] ?? data.svar?.[0] ?? data.utsagn?.[0])!.id;
    navn.set(rad.event_id, b.navn).set(id[b.navn]!, b.navn);
  }
  const u = s.u();
  if (!u.forstaatt)
    return {
      avvist: `ikke forstått: ${u.begrensninger[0]!.grunn.replace(/[0-9a-f]{8}-[0-9a-f-]+/g, '#')}`,
    };
  const n = (x: string | null | undefined) => (x ? (navn.get(x) ?? '?') : null);
  const per = <T>(f: (spor: Spor) => T) => Object.fromEntries(SPOR.map((x) => [x, f(x)]));
  return {
    sak: {
      forhold: [u.forholdAvvist, u.forholdAvklart, avsluttetAvTe(u)],
      gjeldendeKrav: per((x) => n(u.spor[x].gjeldendeKrav?.id)),
      gjeldendeSvar: per((x) => n(u.spor[x].gjeldendeSvar?.id)),
      enighet: per((x) => n(u.spor[x].enighet?.grunnlag.svar)),
      staar: per((x) =>
        [...kraveneI(u.spor[x]), ...svareneI(u.spor[x]), ...varsleneI(u.spor[x])]
          .map((e) => n(e.id))
          .sort()
      ),
      utenVirkning: u.utenVirkning.map((x) => n(x.element)).sort(),
      subsidiaer: per((x) => u.spor[x].subsidiaer),
      vurderingen: Object.values(u.svar)
        .map(
          ({ svar: x }) =>
            `${n(x.id)} ${x.beslutningsgrunnlag.linje} ${x.beslutningsgrunnlag.sammenfall}`
        )
        .sort(),
    },
  };
}

function rekkefoelgene(brevene: readonly Brev[]): Brev[][] {
  const ut: Brev[][] = [];
  const gaa = (tatt: Brev[]) => {
    if (tatt.length === brevene.length) return void ut.push(tatt);
    for (const b of brevene)
      if (
        !tatt.includes(b) &&
        (b.maal === null || b.maal === 'start' || tatt.some((t) => t.navn === b.maal))
      )
        gaa([...tatt, b]);
  };
  gaa([]);
  return ut;
}

it.runIf(env.UT)(
  'tilfeldige forløp',
  () => {
    const slutt = Date.now() + Number(env.SEKUNDER ?? 45) * 1000;
    const antall = {
      forloep: 0,
      ugyldige: 0,
      ulike: 0,
      rekkefoelger: 0,
      ulikeRekkefoelger: 0,
      enighetUlik: 0,
    };
    const felt: Record<string, number> = {};
    const avvist: Record<string, number> = {};
    const ugyldig: Record<string, number> = {};
    const eksempler: Record<string, unknown> = {};
    const sett = new Set<string>();
    while (Date.now() < slutt) {
      const brevene: Brev[] = [];
      const lengde = velg([4, 5, 5, 6]);
      for (let i = 0, dag = 3; i < lengde; i++, dag += velg(env.SAMMEDAG ? [0, 1, 1] : [1, 1, 2])) {
        const b = velg(neste(brevene));
        brevene.push({
          ...b,
          dag,
          navn: `${b.art} ${dag}.${env.SAMMEDAG ? 'abcdef'[i] : ''}`,
          herfra: false,
        });
      }
      const nokkel = brevene.map((b) => b.navn).join(', ');
      if (sett.has(nokkel)) continue;
      sett.add(nokkel);
      const fasit = kjoer(brevene);
      if ('avvist' in fasit) {
        antall.ugyldige++;
        ugyldig[fasit.avvist] = (ugyldig[fasit.avvist] ?? 0) + 1;
        continue;
      }
      antall.forloep++;
      let ulik = false,
        enighet = false;
      const feltene = new Set<string>();
      const alle = rekkefoelgene(brevene).slice(1);
      const utvalg = alle.length > 8 ? Array.from({ length: 8 }, () => velg(alle)) : alle;
      for (const rekken of utvalg) {
        const r = kjoer(rekken);
        antall.rekkefoelger++;
        const f =
          'avvist' in r
            ? [`avvist`]
            : Object.keys(fasit.sak).filter(
                (k) => JSON.stringify(r.sak[k]) !== JSON.stringify(fasit.sak[k])
              );
        if (!f.length) continue;
        if ('avvist' in r) avvist[r.avvist] = (avvist[r.avvist] ?? 0) + 1;
        ulik = true;
        antall.ulikeRekkefoelger++;
        for (const x of f) {
          feltene.add(x);
          eksempler[x] ??= {
            sendt: nokkel,
            lagtTil: rekken.map((b) => b.navn).join(', '),
            fasit: x === 'avvist' ? null : fasit.sak[x],
            fikk: 'avvist' in r ? r.avvist : r.sak[x],
          };
        }
        if (f.includes('enighet')) enighet = true;
      }
      if (ulik) antall.ulike++;
      if (enighet) antall.enighetUlik++;
      for (const x of feltene) felt[x] = (felt[x] ?? 0) + 1;
    }
    writeFileSync(
      env.UT ?? '/dev/stdout',
      JSON.stringify(
        { modus: env.KJERNEMODUS ?? 'av', antall, felt, avvist, ugyldig, eksempler },
        null,
        1
      )
    );
    expect(antall.forloep).toBeGreaterThan(0);
  },
  200_000
);
