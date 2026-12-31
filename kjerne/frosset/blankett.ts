/**
 * Setter sammen et brev i blankettform (#3161): «Forholdet», delene fra hvert spor, forutsetningene
 * mellom dem, sammendraget og «Forbehold». Sporene gir sine deler gjennom `Sporsblankett`, og
 * byggeren i `blankettdeler.ts` gir dem numrene. Et brev er i blankettform bare når hvert element i
 * det kan være det, så ingen brev får to former. Reglene for formen, BL-1 til BL-27, står i
 * `docs/design/prototyper/brevblankett.md`.
 */

import { FEILET_VED_VARSELET, liste, varseltema, unntatteFristerISvaret } from './ordlyd.ts';
import { SAMMENDRAGET } from '../format/blanketten.ts';
import { FORBEHOLDET } from '../format/brevet.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import {
  FORHOLDSPUNKTET,
  forholdetFraByggherren,
  forholdetFraTotalentreprenoeren,
  forutsetningenEtterSvaret,
  forutsetningeneFraForholdet,
  fastholdtOmForholdet,
} from '../spor/forhold/tekst.ts';
import {
  erKravspor,
  SPOR,
  type Avsnitt,
  type Blankettcelle,
  type Blankettledd,
  type Blankettrute,
  type Krav,
  type Spor,
  type Svar,
} from '../typer.ts';
import {
  Blankettbygger,
  type Blankettdel,
  type Delnavn,
  felt,
  ledd,
  type Sporsblankett,
} from './blankettdeler.ts';
import {
  forholdetErUbesvart,
  KanIkkeUttrykkes,
  norskDato,
  svaretPaaForholdet,
  type Tekst,
  type Utdypninger,
} from './brevdeler.ts';
import { iBrevetsRekkefoelge } from './brevtittel.ts';
import { BLANKETTENS_ORDLYD as ORD } from './ordlyd.ts';
import { AKSEPTFRISTEN, FORHOLDET } from './tekst.ts';

/** Blankettformen i sporet, eller `undefined` før sporet har den. */
export type Blankettene = (spor: Spor) => Sporsblankett | undefined;

/** Partens forbehold i et element, og ledeteksten når brevet har flere svar (KA-U87, LV-U81). */
export interface Partsforbehold {
  gjelder: string;
  tekst: string;
  ledetekst?: string;
}

/**
 * En innsigelse forespørselen etter punkt 33.6.2 fastholder (LV-U76, LV-U77): `standpunkt` er
 * standpunktet eller svaret den står i, med varselet den gjelder eller hva svaret avslo.
 */
export type Fastholdelse = { standpunkt: string } & (
  | {
      varsel: { id: string; hjemmel: '33.4' } | { id: string; hjemmel: '32.2'; svar: string };
      avslaget?: undefined;
    }
  | { avslaget: 'endringsordren' | 'risikoen' | 'forholdet'; varsel?: undefined }
);

/** Det som står i brevet ved siden av elementene. */
interface VedSidenAv {
  /** Partens tekster uten forbeholdene. */
  utdypninger: Utdypninger;
  forbeholdene: readonly Partsforbehold[];
  /** Innsigelsene forespørselen fastholder, i rekkefølgen etter OV-U32. */
  fastholdt: readonly Fastholdelse[];
}

/**
 * Brevteksten i `t.nytt` i blankettform, uten vedleggene, eller `null` når et element i brevet ikke
 * har blankettform. `utdypninger` er partens tekster uten forbeholdene, som står i `forbeholdene`.
 */
export function lagBlankett(
  t: Tekst,
  regler: Regelsett,
  { utdypninger, forbeholdene, fastholdt }: VedSidenAv,
  blankettene: Blankettene
): Avsnitt[] | null {
  const { nytt } = t;
  if (nytt.svar.length && nytt.krav.length) return null;
  const b = new Blankettbygger(t, regler, utdypninger);
  const deler = nytt.svar.length ? svarene(b, blankettene) : kravene(b, blankettene);
  if (!deler?.length) return null;
  // GR-U45, BL-10: forbeholdet om ubesvart forhold står foran tallene, også dem i sammendraget.
  const foerst = nytt.svar.some((s) => forholdetErUbesvart(s, t)) ? deler.slice(0, 1) : [];
  return b.avsnittene([
    ...foerst,
    ...sammendraget(deler, b),
    ...deler.slice(foerst.length),
    ...fastholdelsen(fastholdt, b),
    ...forbeholdsdelen(forbeholdene, b),
  ]);
}

/** Totalentreprenørens krav og varsler, og forespørselen, med «Forholdet» først. */
function kravene(b: Blankettbygger, blankettene: Blankettene): Blankettdel[] | null {
  const { nytt } = b.t;
  const krav = iBrevetsRekkefoelge(nytt.krav);
  const deler: Blankettdel[] = [];
  for (const k of krav) {
    const iSporet = blankettene(k.spor)?.krav?.(k, b);
    if (!iSporet) return null;
    deler.push(...iSporet);
  }
  for (const u of nytt.utsagn) {
    const iSporet = SPOR.map((spor) => blankettene(spor)?.utsagn?.(u, b)).find((d) => d);
    if (!iSporet) return null;
    deler.push(...iSporet);
  }
  const forholdet = forholdetForan(krav, b, blankettene);
  return forholdet ? [forholdet, ...deler] : deler;
}

function forholdetForan(krav: readonly Krav[], b: Blankettbygger, blankettene: Blankettene) {
  const { nytt } = b.t;
  const foerste = krav[0];
  if (!foerste) {
    const varselet = nytt.utsagn.find((u) => u.art === 'varsel');
    return varselet ? forholdetFraTotalentreprenoeren(varselet.id, 'varsel', b) : null;
  }
  if (krav.some((k) => k.spor === 'forhold' || blankettene(k.spor)?.utenForholdet?.(k, b)))
    return null;
  return forholdetFraTotalentreprenoeren(
    foerste.id,
    krav.every((k) => k.erstatter !== null) ? 'nyVersjon' : 'krav',
    b
  );
}

/** Byggherrens svar, forholdet først (LV-U34, BL-10, BL-11). */
function svarene(b: Blankettbygger, blankettene: Blankettene): Blankettdel[] | null {
  const { j, nytt } = b.t;
  if (nytt.utsagn.length) return null;
  const svar = iBrevetsRekkefoelge(nytt.svar);
  const paaKrav = svar.filter((s) => erKravspor(s.spor));
  const iBrevet = svar.find((s) => s.spor === 'forhold');
  const omForholdet = svaretPaaForholdet(b.t);
  const forholdsdelen: Delnavn = iBrevet
    ? { gjelder: iBrevet.id, punkt: FORHOLDSPUNKTET }
    : { gjelder: svar[0]!.id, punkt: FORHOLDET };
  if (omForholdet) b.forholdet.push(...forutsetningeneFraForholdet(omForholdet, forholdsdelen, j));

  const iSporene: { s: Svar; deler: Blankettdel[] }[] = [];
  for (const s of svar) {
    const deler = blankettene(s.spor)?.svar?.(s, b);
    if (!deler?.length) return null;
    const medValg = medSist(deler, valgteSvar(s, b));
    // HF-U36 punkt 2 og 5. Identifiser brevet som rettes uten å gjenta standpunktet.
    iSporene.push({ s, deler: s.erstatter ? medForrigeSvar(s.erstatter, medValg, b) : medValg });
  }
  const neste = iSporene.flatMap(({ s, deler }) => (erKravspor(s.spor) ? deler : []));
  const betingede = neste.filter((d) => !d.ubetinget);
  const felles =
    iBrevet !== undefined ||
    paaKrav.length > 1 ||
    iSporene.some(
      ({ s, deler }) =>
        s.spor === 'frist' && 'frister' in s.utregning && deler.some((d) => d.innsigelse)
    );
  const forholdet = iBrevet ? null : forholdetFraByggherren(paaKrav, neste, b);
  const foran = forholdet
    ? medSist(
        [forholdet],
        felles && b.forholdet.length && betingede.length
          ? [b.forutsetning(betingede, b.forholdet)]
          : []
      )
    : [];
  return [
    ...foran,
    ...iSporene.flatMap(({ s, deler }) => [
      ...(s === iBrevet
        ? medSist(deler, forutsetningenEtterSvaret(s, forholdsdelen, betingede, b))
        : medForutsetningen(deler, felles, b)
      ).map((del, i) =>
        s.beslutningsgrunnlag.maa_godtas_paa_nytt && i === deler.length - 1
          ? { ...del, ruter: [...del.ruter, felt(ledd(ORD.maaGodtasPaaNytt))] }
          : del
      ),
      ...akseptfristen(s),
    ]),
  ];
}

const medSist = (deler: readonly Blankettdel[], ruter: Blankettrute[]): Blankettdel[] =>
  deler.map((d, i) => (i === deler.length - 1 ? { ...d, ruter: [...d.ruter, ...ruter] } : d));

const medForrigeSvar = (
  forrige: string,
  [foerste, ...resten]: Blankettdel[],
  b: Blankettbygger
) => [
  {
    ...foerste!,
    ruter: [felt(ledd(...ORD.forrigeSvar(b.brevetMed(forrige)))), ...foerste!.ruter],
  },
  ...resten,
];

/** VS-U178. Henvisningen har ingen standpunktsmerking eller virkning i det nye svaret. */
function valgteSvar(s: Svar, b: Blankettbygger): Blankettrute[] {
  return b.t.saken.henvisninger
    .filter((x) => x.svarId === s.id)
    .map((x) => {
      const brev = { ...b.brevet(x.hendelse, x.element, { sendt: x.dato }), svar_etter: x.hjemmel };
      const innledning = ledd(
        'Byggherren viser til ',
        ...(x.punkt ? ['punkt ' + x.punkt + ' i '] : []),
        brev
      );
      if (!x.tidligere)
        return felt([
          ...innledning,
          ...ledd(x.registrert ? ', lagt til ' + norskDato(x.registrert) + '.' : '.'),
        ]);
      const {
        standpunkt: p,
        svar,
        poster,
        utenInnsigelse,
        varsler,
        unntatteFrister,
        begrunnelser,
      } = x.tidligere;
      const om =
        p.hjemmel === '33.6.1'
          ? 'kravet om antall dager'
          : p.hjemmel === '33.6.2'
            ? 'svaret på forespørselen'
            : 'varselet';
      const mener = p.art === 'rettidighet' ? (p.mener ?? 'for_sent') : 'for_sent';
      const hva =
        p.art === 'ikke_svar'
          ? begrunnelser && begrunnelser.length > 1
            ? 'begrunnelsene ikke var svar på forespørslene'
            : 'begrunnelsen ikke var et svar på forespørselen'
          : p.iTide
            ? 'byggherren hadde ingen innsigelse mot ' + om
            : p.hjemmel === '34.4' && mener === 'for_sent'
              ? 'totalentreprenøren ikke varslet før arbeidet startet'
              : om + ' ' + FEILET_VED_VARSELET[mener];
      const kilde = p.hjemmel === '33.6.2' ? 'forespørsel' : 'varsel';
      const kilder = varsler.flatMap((v) => {
        const tema = varseltema(v.om, v.utgifter);
        const om = tema ? ', ' + tema : '';
        if (!v.sendt || v.varsel === svar.gjelder) return om ? [om] : [];
        if (!v.dokument) return [om + ', ' + kilde + ' av ' + norskDato(v.sendt)];
        // Flere forespørsler eller varsler kan ha samme dato. Behold brev og punkt.
        if (v.kilde === 'dokument' && (v.hjemmel === '32.2' || v.hjemmel === '33.4')) {
          const dokumentpunkt = b.t.j.varselIDokument({
            id: v.element ?? v.varsel,
            hjemmel: v.hjemmel,
            henvisning: { dokument: v.dokument, dato: v.sendt },
          });
          return [om + ', varsel i ', dokumentpunkt];
        }
        const punkt = p.hjemmel === '33.6.2' ? v.element : undefined;
        return [om + ', ' + kilde + ' i ', b.brevet(v.dokument, punkt, { sendt: v.sendt })];
      });
      return felt([
        ...innledning,
        ...ledd(
          ' om punkt ' + p.hjemmel + (poster.length ? ' for ' + liste(poster) : '') + ' (',
          b.brevetMed(svar.gjelder),
          ...(begrunnelser ?? []).flatMap((id) => [', begrunnelse i ', b.brevetMed(id)]),
          ...kilder,
          '). Der skrev byggherren at ' +
            hva +
            '.' +
            unntatteFristerISvaret(unntatteFrister) +
            (utenInnsigelse.length
              ? ' Byggherren hadde ingen innsigelse mot varselet for ' + liste(utenInnsigelse) + '.'
              : '')
        ),
      ]);
    });
}

/**
 * BL-4, BL-27, LV-U107: etter innsigelsene mot hele kravet står det hvilke forutsetninger de neste
 * delene i svaret har, med innsigelsene i rekkefølgen. Er forutsetningen fra svaret på forholdet
 * `felles`, står den alene ved forholdet (VS-U169).
 */
function medForutsetningen(
  deler: readonly Blankettdel[],
  felles: boolean,
  b: Blankettbygger
): readonly Blankettdel[] {
  const innsigelser = deler.flatMap((d) => d.innsigelse ?? []);
  const grunnlag = deler.find((d) => d.vilkaarForBeloep)?.vilkaarForBeloep;
  const fraForholdet = felles
    ? []
    : grunnlag && b.forholdet.length
      ? [{ del: b.forholdet[0]!.del, foer: grunnlag, hvis: grunnlag }]
      : b.forholdet;
  const vilkaarene = [...fraForholdet, ...innsigelser];
  const siste = deler.map((d) => d.innsigelse !== undefined).lastIndexOf(true);
  const neste = deler.filter((d, i) => i > siste && !d.ubetinget);
  if (!neste.length || !vilkaarene.length) return deler;
  const forutsetningen = b.forutsetning(neste, vilkaarene);
  return deler.map((d) => (d === neste[0] ? { ...d, ruter: [forutsetningen, ...d.ruter] } : d));
}

/** HF-U23 punkt 2: akseptfristen, uten å si hva den betyr. */
const akseptfristen = (s: Svar): Blankettdel[] =>
  s.akseptfrist === null
    ? []
    : [
        {
          gjelder: s.id,
          punkt: AKSEPTFRISTEN,
          ruter: [felt(ledd(norskDato(s.akseptfrist)), ORD.akseptfrist)],
        },
      ];

/** Sammendraget i et samlet brev (BL-11, BL-25), med en rad for hver del som er i brevet. */
function sammendraget(deler: readonly Blankettdel[], b: Blankettbygger): Blankettdel[] {
  const { nytt } = b.t;
  const elementer = [...nytt.krav, ...nytt.svar];
  if (elementer.length < 2) return [];
  const utenRad = elementer.find(
    (e) => !deler.some((d) => d.gjelder === e.id && d.sammendrag && d.overskrift)
  );
  if (utenRad) throw new KanIkkeUttrykkes(`${utenRad.id} mangler i sammendraget av brevet`);
  const svar = nytt.svar.length > 0;
  const celle = (tekst: Blankettledd[]): Blankettcelle => ({ tekst });
  return [
    {
      gjelder: nytt.id,
      punkt: SAMMENDRAGET,
      overskrift: ORD.sammendrag.overskrift,
      ruter: [
        {
          art: 'tabell',
          gjelder: 'del',
          kolonner: [
            { overskrift: ORD.sammendrag.del },
            { overskrift: svar ? ORD.sammendrag.kravISvaret : ORD.sammendrag.krav },
            ...(svar ? [{ overskrift: ORD.sammendrag.svar }] : []),
          ],
          rader: deler.flatMap((d, i) =>
            d.sammendrag && d.overskrift
              ? [
                  {
                    noekkel: `del${i + 1}`,
                    celler: [
                      celle([b.delen(d), ...ledd(` ${d.overskrift}`)]),
                      celle(d.sammendrag.krav),
                      ...(svar ? [celle(d.sammendrag.svar ?? [])] : []),
                    ],
                  },
                ]
              : []
          ),
        },
      ],
    },
  ];
}

/** «Forbehold» sist, med partens tekst for hvert element som har et (BL-8, KA-U82, LV-U81). */
const forbeholdsdelen = (
  forbeholdene: readonly Partsforbehold[],
  b: Blankettbygger
): Blankettdel[] =>
  forbeholdene.map(({ gjelder, tekst, ledetekst }, i) => ({
    gjelder,
    punkt: FORBEHOLDET,
    ...(i === 0 ? { overskrift: ORD.forbehold } : {}),
    ruter: [
      {
        art: 'utdypning',
        ledetekst: ledetekst ?? ORD.forbeholdet[b.t.nytt.avsender],
        tekster: [{ noekkel: FORBEHOLDET, tekst }],
      },
    ],
  }));

/**
 * «Forbehold» i forespørselen: innsigelsene byggherren uttrykkelig fastholder, med standpunktet som
 * kilde, og tilfellet forespørselen sendes for (eksempel 12, BL-19, BL-26).
 */
function fastholdelsen(fastholdt: readonly Fastholdelse[], b: Blankettbygger): Blankettdel[] {
  const foresporselen = b.t.nytt.utsagn.find((u) => u.art === 'foresporsel');
  if (!foresporselen || !fastholdt.length) return [];
  return [
    {
      gjelder: foresporselen.id,
      punkt: FORBEHOLDET,
      overskrift: ORD.forbehold,
      ruter: [
        felt([
          ...fastholdt.flatMap((f) => {
            const svaret = b.brevetMed(f.standpunkt, { erklaering: 'fastholder' });
            return ledd(
              ...(!f.varsel
                ? ORD.fastholdt.avslaget(svaret, f.avslaget)
                : f.varsel.hjemmel === '33.4'
                  ? ORD.fastholdt.sentVarsel(svaret, b.brevetMed(f.varsel.id))
                  : fastholdtOmForholdet(svaret, b.t.j.svar(f.varsel.svar), b)),
              ' '
            );
          }),
          ...ledd(ORD.fastholdt.sendesFor(fastholdt.length > 1)),
        ]),
      ],
    },
  ];
}
