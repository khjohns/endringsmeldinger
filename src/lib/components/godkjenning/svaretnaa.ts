/**
 * Svaret som venter på godkjenning, mot saken slik den er nå: om det kan sendes (GFK-U7), og hva som er
 * endret i brevet siden det ble lagt fram (GFK-U49). Serveren avviser det som ikke kan sendes. Brevet som ble lagt
 * fram, kan leses likevel (GFK-U48).
 */
import type { Sakspakke } from '#lib/api/godkjenning.ts';
import { erPostnummer } from '#lib/components/varden/blanketten.ts';
import { GODKJENNINGEN as T } from '#lib/components/varden/tekster/index.ts';
import { brevAvFeltene, harTekst, type Brev, type BrevMedTekst } from '#lib/kjernesak/brevtekst.ts';
import { medMellomrom, tekstenILeddene } from '#kjerne/innganger/blankett.ts';
import type {
  Avsnitt,
  Blankettcelle,
  Blankettkolonne,
  Blankettrad,
  Blankettrute,
} from '#kjerne/typer.ts';
import { brevaarsak, type Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';

/** En del av brevet: en overskrift, et felt, en rad eller partens egen tekst. */
export interface Brevdel {
  /** Ledeteksten i feltet, eller navnet på raden. */
  etikett: string | null;
  tekst: string;
}

/** Delene som bare står i brevet som ble lagt fram, og de som bare står i brevet nå. */
export interface Tekstendring {
  foer: Brevdel[];
  naa: Brevdel[];
}

export interface SvaretNaa {
  /** Hvorfor svaret ikke kan sendes, eller `null`. */
  hindring: string | null;
  /** Det svaret gjelder, står ikke lenger i saken, så det kan ikke legges fram på nytt. */
  bortfalt?: boolean;
  /** `null` når teksten er den samme, eller svaret ikke kan sendes. */
  tekstendring: Tekstendring | null;
}

const utenEtikett = (tekst: string): Brevdel => ({ etikett: null, tekst });

/** Raden med navnet som etikett, og hver av de andre cellene på sin linje med det som står over tallet. */
function delenAvRaden(celler: readonly Blankettcelle[], kolonner: readonly Blankettkolonne[] = []) {
  const navn = erPostnummer(celler[0]) || !celler[0]?.tekst.length ? 2 : 1;
  const teksten = (c: Blankettcelle) =>
    medMellomrom(tekstenILeddene(c.tekst) + (c.merke ?? ''), c.tillegg);
  return {
    etikett: medMellomrom(
      ...celler.slice(0, navn).map((c) => medMellomrom(c.ledetekst, teksten(c)))
    ),
    tekst: celler
      .slice(navn)
      .map((c, i) => medMellomrom(c.ledetekst ?? kolonner[navn + i]?.overskrift, teksten(c)))
      .join('\n'),
  };
}

const deleneAvRaden = (rad: Blankettrad, kolonner?: readonly Blankettkolonne[]): Brevdel[] => [
  delenAvRaden(rad.celler, kolonner),
  ...(rad.ruter ?? []).flatMap(deleneAvRuten),
];

function deleneAvRuten(r: Blankettrute): Brevdel[] {
  switch (r.art) {
    case 'felt':
      return [
        {
          etikett: medMellomrom(r.ledetekst, r.tillegg) || null,
          tekst: [r.tekst, r.verdi ?? []].map(tekstenILeddene).filter(Boolean).join('\n'),
        },
      ];
    case 'tallrad':
      return [{ etikett: medMellomrom(r.ledetekst, r.vilkaar), tekst: tekstenILeddene(r.verdi) }];
    case 'forutsetning':
      return [utenEtikett(tekstenILeddene(r.tekst))];
    case 'utdypning':
      return r.tekster.map((t) => ({
        etikett: [r.ledetekst, t.navn].filter(Boolean).join(', '),
        tekst: t.tekst,
      }));
    case 'post':
      return deleneAvRaden(r.rad);
    case 'tabell':
      return [
        ...r.rader.flatMap((rad) => deleneAvRaden(rad, r.kolonner)),
        ...(r.sum ? [delenAvRaden(r.sum, r.kolonner)] : []),
        ...(r.fotnoter ?? []).map((f) => ({ etikett: f.merke, tekst: tekstenILeddene(f.tekst) })),
      ];
  }
}

const deleneAvAvsnittet = (a: Avsnitt): Brevdel[] =>
  a.oppbygning?.art === 'blankett'
    ? [
        ...(a.overskrift ? [utenEtikett(a.overskrift)] : []),
        ...a.oppbygning.ruter.flatMap(deleneAvRuten),
      ]
    : [
        ...a.laast.split('\n\n').map(utenEtikett),
        ...(a.utdypning ? [{ etikett: a.ledetekst ?? null, tekst: a.utdypning }] : []),
      ];

const delene = (b: BrevMedTekst): Brevdel[] => [
  ...(b.brevtittel ? [utenEtikett(b.brevtittel)] : []),
  ...b.deresRef.map((ref) => utenEtikett(T.deresRef(ref))),
  ...b.avsnitt.flatMap(deleneAvAvsnittet),
];

/** Delene i `a` som ikke står i `b`, også når den samme delen står flere ganger. */
function bareI(a: readonly Brevdel[], b: readonly Brevdel[]): Brevdel[] {
  const igjen = [...b];
  return a.filter((d) => {
    const plass = igjen.findIndex((x) => x.etikett === d.etikett && x.tekst === d.tekst);
    if (plass >= 0) igjen.splice(plass, 1);
    return plass < 0;
  });
}

function tekstendringen(lagtFram: BrevMedTekst, naa: BrevMedTekst): Tekstendring | null {
  const [a, b] = [delene(lagtFram), delene(naa)];
  const endring = { foer: bareI(a, b), naa: bareI(b, a) };
  return endring.foer.length || endring.naa.length ? endring : null;
}

/** `naa` er brevet kjernen lager for svaret i saken nå. */
export function svaretNaa(
  p: Pick<Sakspakke, 'handling' | 'kravendring' | 'brev' | 'saksbehandler'>,
  naa: Brev | { programfeil: string } | null
): SvaretNaa {
  if (p.handling || !p.brev) return { hindring: null, tekstendring: null };
  if (p.kravendring)
    return {
      hindring: T.kravendring(p.kravendring, p.saksbehandler),
      bortfalt: ['trukket', 'falt_bort'].includes(p.kravendring.hva),
      tekstendring: null,
    };
  return harTekst(naa)
    ? { hindring: null, tekstendring: tekstendringen(brevAvFeltene(p.brev), naa) }
    : { hindring: brevaarsak(naa, T.endretEtter(p.saksbehandler)), tekstendring: null };
}

/** Svaret i pakken mot saken, for kortet på siden for saken. */
export const svaretISaken = (kjernesak: Kjernesakkontekst, p: Sakspakke): SvaretNaa =>
  svaretNaa(
    p,
    p.handling
      ? null
      : kjernesak.tilGodkjenning(p.kommando, {
          utarbeidetAv: { navn: p.saksbehandler, stilling: null },
          stilling: null,
          godkjenner: p.godkjenner,
        })
  );
