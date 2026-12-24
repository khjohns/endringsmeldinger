/**
 * Hvilket eldre krav som er varselet for en kravpost, lest i brevet, kommandoen, utledningen og
 * visningen (#2766). Kildene for hva som er riktig, er VS-U96 punkt 22, 23 og 38 (som samler
 * OV-U120), VS-U113, VS-U114, MM-U50, MM-U63 og VS-U137, og arbeidsvalgene A1, A2 og A3 i #2509.
 *
 * Testene prøver riktig utfall, og hver kontrollsak skiller seg bare i ett felt. Punkt 3 og 4 følger
 * VS-U113 og VS-U114. Testene med «fastholder» fastholder dagens utfall.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { kravposterI } from '../spor/vederlag/format.ts';
import { kravposteneSomVarsler } from '../spor/vederlag/kommando.ts';
import {
  eldreKravFoer,
  kravpostvarslene,
  varseletForKravposten,
  varslerIEldreKrav,
} from '../spor/vederlag/utledning.ts';
import { utledJournal } from '../sakstyper/register.ts';
import type { Utledning } from '../utledning/typer.ts';
import { KJERNE } from '../versjon.ts';
import { varsleneIVederlaget } from '../utledning/visning.ts';
import { SOM_BREV } from './brevet.ts';
import { type Data, laast, PAABEROPELSE, sak, svar, vederlagssvar } from './brevsak.ts';
import { sakenNaa, sakenPaaDagen } from '../utledning/rettingen.ts';
import { standpunkteneTilVarslene } from '../utledning/innsigelser.ts';

type Sak = ReturnType<typeof sak>;

const P1 = (oppgjoersform: string, rest: Data = {}) => ({
  betegnelse: 'P1',
  beskrivelse: 'Riving',
  oppgjoersform,
  ...(oppgjoersform === 'tilbud' ? { beloep: 50000 } : {}),
  ...rest,
});
const lagtTil = (sendt: string, post: Data) => ({
  type: 'krav',
  spor: 'vederlag',
  innhold: { kravposter: [post] },
  sendt,
  ...SOM_BREV,
  dokumentasjon: [randomUUID()],
});
const fraLoesningen = (post: Data) => ({
  type: 'krav',
  spor: 'vederlag',
  innhold: { kravposter: [post] },
});
const varselLagtTil = (sendt: string) => ({
  type: 'varsel',
  varsler: [{ hjemmel: '34.4', arbeid: 'Riving' }],
  sendt,
  ...SOM_BREV,
  dokumentasjon: [randomUUID()],
});
const kravet = (rad: { data: Data }) => (rad.data.krav as Data[])[0].id as string;
const rett = (s: Sak, gjelder: string, dato: string) =>
  s.send('TE', { type: 'retting', gjelder, dato });
const kravversjonen = (u: Utledning, id: string) => u.spor.vederlag.krav.find((k) => k.id === id)!;
const postenI = (u: Utledning, id: string) => kravposterI(kravversjonen(u, id))[0].id;
const dokumentet = (u: Utledning, id: string) =>
  [...u.spor.vederlag.krav, ...u.spor.vederlag.kravUtenforRekken].find((k) => k.id === id)!
    .dokument;

/** Brevet eller kravet som er varselet for posten, slik visningen av varslene i vederlaget har det. */
const iVisningen = (u: Utledning) =>
  varsleneIVederlaget(u)
    .filter((v) => v.hjemmel === '34.4')
    .map((v) => [v.id, v.gitt]);

/** Det eldre kravet `varslerIEldreKrav` har som varselet for en kravpost, etter dokumentet. */
const iEldreKrav = (u: Utledning) => varslerIEldreKrav(sakenNaa(u)).map((v) => v.dokument);

const bareVarselet = (gjelder: string, post: string) => ({
  type: 'brev',
  svar: [
    {
      ...svar(
        'vederlag',
        gjelder,
        { kravposter: [{ gjelder: post, varslet_i_tide: false }] },
        {},
        null
      ),
      bare_varselet: true,
    },
  ],
});

const BREVET_26 =
  'Totalentreprenøren varslet i totalentreprenørens brev av 26. september 2026 at arbeidet i P1 utføres som regningsarbeid (punkt\u00a034.4).';
/** Kravet er selv varselet for P1 (VS-U48). */
const VARSLER_NAA =
  'Totalentreprenøren varsler at arbeidet i P1 utføres som regningsarbeid (punkt\u00a034.4).';
/** VS-U96 punkt 39: innledningen i svaret bare på varselet. */
const IKKE_TATT_STILLING = (kravet: string) =>
  `Byggherren har ikke tatt stilling til totalentreprenørens krav om justering av vederlaget i ${kravet}.`;

/**
 * Hendelsesrekken i punkt 1 i #2766: K1 lagt til, sendt 30.9, med P1 til fast sum, og to eldre krav
 * lagt til med P1 som regningsarbeid, K2 sendt 26.9 og K3 sendt 28.9, utenfor rekken. Så K4 fra
 * løsningen med P1 som regningsarbeid, og etter det totalentreprenørens retting av datoen for K2 til
 * `k2RettesTil`.
 */
function medRettingEtterKravet(k2RettesTil: string) {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', lagtTil('2026-09-30', P1('tilbud')));
  const k2 = kravet(s.send('TE', lagtTil('2026-09-26', P1('regningsarbeid'))));
  const k3 = kravet(s.send('TE', lagtTil('2026-09-28', P1('regningsarbeid'))));
  const rad = s.send('TE', fraLoesningen(P1('regningsarbeid')));
  const k4 = kravet(rad);
  rett(s, k2, k2RettesTil);
  expect(
    s.journal.at(-1)!.tidsstempel.slice(0, 10) > rad.tidsstempel.slice(0, 10),
    'Forutsetning: rettingen er sendt dagen etter K4'
  ).toBe(true);
  return { s, k2, k3, k4, brevet: laast(rad).join(' '), sendt: rad.tidsstempel.slice(0, 10) };
}

describe('punkt 1 i #2766: rekkefølgen mellom de eldre kravene etter en retting sendt etter kravet', () => {
  it('brevet for K4 sier at varselet ble gitt i K2, og står slik etter rettingen (MM-U50)', () => {
    const { brevet } = medRettingEtterKravet('2026-09-29');
    expect(brevet).toContain(BREVET_26);
  });

  it('varselet for P1 er nå K3 i utledningen, visningen og `varseletForKravposten` (A2 i #2509, MM-U63)', () => {
    const { s, k3, k4 } = medRettingEtterKravet('2026-09-29');
    const u = s.u();
    expect(iEldreKrav(u)).toEqual([dokumentet(u, k3)]);
    expect(iVisningen(u)).toEqual([[k3, 'kravet']]);
    expect(varseletForKravposten(sakenNaa(u), kravversjonen(u, k4), postenI(u, k4))).toBe(k3);
  });

  it('på dagen K4 ble sendt, før rettingen, var K2 varselet for P1 (A3 i #2509, MM-U63)', () => {
    const { s, k2, k4, sendt } = medRettingEtterKravet('2026-09-29');
    const u = s.u();
    const paaDagen = sakenPaaDagen(u, sendt);
    expect(varseletForKravposten(paaDagen, kravversjonen(u, k4), postenI(u, k4))).toBe(k2);
    expect(varslerIEldreKrav(paaDagen).map((v) => v.dokument)).toEqual([dokumentet(u, k2)]);
  });

  it('`eldreKravFoer` ordner etter datoen som gjaldt på dagen saken leses (A1 og A2 i #2509)', () => {
    const { s, k2, k3, sendt } = medRettingEtterKravet('2026-09-29');
    const u = s.u();
    expect(eldreKravFoer(sakenPaaDagen(u, sendt), sendt).map((k) => k.id)).toEqual([k2, k3]);
    expect(eldreKravFoer(sakenNaa(u), sendt).map((k) => k.id)).toEqual([k3, k2]);
  });

  it('kontrollsak: rettes K2 til 27.9, før K3, er K2 varselet alle stedene', () => {
    const { s, k2, k4 } = medRettingEtterKravet('2026-09-27');
    const u = s.u();
    expect(iEldreKrav(u)).toEqual([dokumentet(u, k2)]);
    expect(iVisningen(u)).toEqual([[k2, 'kravet']]);
    expect(varseletForKravposten(sakenNaa(u), kravversjonen(u, k4), postenI(u, k4))).toBe(k2);
  });
});

describe('punkt 1 i #2766: et eldre krav lagt til etter kravet (A1 og A2 i #2509, VS-U137 punkt 6)', () => {
  /** K1 lagt til med P1 til fast sum, K4 fra løsningen med P1 som regningsarbeid, så K2 lagt til. */
  function medEldreKravEtterKravet() {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', lagtTil('2026-09-30', P1('tilbud')));
    const rad = s.send('TE', fraLoesningen(P1('regningsarbeid')));
    const k4 = kravet(rad);
    const k2 = kravet(s.send('TE', lagtTil('2026-09-26', P1('regningsarbeid'))));
    return { s, k2, k4, brevet: laast(rad).join(' ') };
  }

  it('brevet for K4 sier at kravet er varselet, og kontrollen holder K4 gyldig (A1)', () => {
    const { s, k4, brevet } = medEldreKravEtterKravet();
    expect(brevet).toContain(VARSLER_NAA);
    const u = s.u();
    expect(u.forstaatt).toBe(true);
    expect(u.utenVirkning.map((x) => x.element)).not.toContain(k4);
    expect(u.spor.vederlag.gjeldendeKrav!.id).toBe(k4);
  });

  it('utledningen, visningen og `varseletForKravposten` har K2 som varselet nå (A2, VS-U137 punkt 6)', () => {
    const { s, k2, k4 } = medEldreKravEtterKravet();
    const u = s.u();
    expect(iEldreKrav(u)).toEqual([dokumentet(u, k2)]);
    expect(iVisningen(u)).toEqual([[k2, 'kravet']]);
    expect(varseletForKravposten(sakenNaa(u), kravversjonen(u, k4), postenI(u, k4))).toBe(k2);
  });
});

describe('punkt 2 i #2766: vilkår 3 og 4 i VS-U96 punkt 22', () => {
  it('en senere kravversjon kan ikke vise til et varsel sendt etter kravet som var varselet for posten (VS-U139)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', lagtTil('2026-09-30', P1('tilbud')));
    s.send('TE', lagtTil('2026-09-26', P1('regningsarbeid')));
    s.send('TE', fraLoesningen(P1('regningsarbeid')));
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.4', arbeid: 'Riving' }] });
    const v = s.u().spor.vederlag.kravpostvarsler.at(-1)!.id;
    expect(
      s.avvisning('TE', fraLoesningen(P1('regningsarbeid', { varsel: { art: 'gitt', varsel: v } })))
    ).toMatchObject({
      regel: 'KRAVPOSTVARSELET',
      melding:
        'I kravversjonen kravpost nr. 1 viser til et varsel sendt etter kravet som er varselet for posten.',
    });
  });

  it('et krav utenfor rekken som viser til V for P1, lagt til etter K1: E1 er ikke varselet noe sted, V står i visningen (punkt 22 vilkår 3, punkt 23)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', varselLagtTil('2026-09-20'));
    const v = s.u().spor.vederlag.kravpostvarsler.at(-1)!.id;
    s.send('TE', lagtTil('2026-09-30', P1('tilbud')));
    s.send('TE', lagtTil('2026-09-26', P1('regningsarbeid', { varsel: { art: 'kravet' } })));
    const rad = s.send('TE', fraLoesningen(P1('regningsarbeid')));
    const k1 = kravet(rad);
    expect(laast(rad).join(' ')).toContain(BREVET_26);
    s.send(
      'TE',
      lagtTil('2026-09-28', P1('regningsarbeid', { varsel: { art: 'gitt', varsel: v } }))
    );
    const u = s.u();
    expect(iEldreKrav(u)).toEqual([]);
    expect(iVisningen(u)).toEqual([[v, 'lagt_til']]);
    expect(
      varseletForKravposten(sakenNaa(u), kravversjonen(u, k1), postenI(u, k1))
    ).toBeUndefined();
  });

  /**
   * Vilkår 4: K1 i rekken lagt til, sendt 30.9, og E1 utenfor rekken sendt 26.9, begge med P1 som
   * regningsarbeid. Så rettes datoen for K1 til `k1RettesTil`.
   */
  function medRettetKravversjon(k1RettesTil: string) {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const k1 = kravet(s.send('TE', lagtTil('2026-09-30', P1('regningsarbeid'))));
    const e1 = kravet(s.send('TE', lagtTil('2026-09-26', P1('regningsarbeid'))));
    expect(iEldreKrav(s.u()), 'Forutsetning: E1 er varselet før rettingen').toEqual([
      dokumentet(s.u(), e1),
    ]);
    rett(s, k1, k1RettesTil);
    return { s, k1, e1 };
  }

  it('K1 rettet til før E1 er varselet etter vilkår 4 i utledningen, visningen og `varseletForKravposten` (A2 i #2509, MM-U63)', () => {
    const { s, k1 } = medRettetKravversjon('2026-09-25');
    const u = s.u();
    expect(iEldreKrav(u)).toEqual([]);
    expect(iVisningen(u)).toEqual([[k1, 'kravet']]);
    expect(varseletForKravposten(sakenNaa(u), kravversjonen(u, k1), postenI(u, k1))).toBe(k1);
  });

  it('kontrollsak: K1 rettet til 27.9, etter E1, har E1 som varselet alle stedene', () => {
    const { s, k1, e1 } = medRettetKravversjon('2026-09-27');
    const u = s.u();
    expect(iEldreKrav(u)).toEqual([dokumentet(u, e1)]);
    expect(iVisningen(u)).toEqual([[e1, 'kravet']]);
    expect(varseletForKravposten(sakenNaa(u), kravversjonen(u, k1), postenI(u, k1))).toBe(e1);
  });
});

describe('VS-U115: den tidligere kravversjonen er den som er sendt først etter rettingene', () => {
  /**
   * K1 lagt til, sendt 30.9, E1 utenfor rekken, sendt 26.9, og K2 lagt til, sendt 2.10, alle med P1
   * som regningsarbeid. Så rettes datoen for K2 til `k2RettesTil`.
   */
  function medRettetSenereVersjon(k2RettesTil: string) {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const k1 = kravet(s.send('TE', lagtTil('2026-09-30', P1('regningsarbeid'))));
    const e1 = kravet(s.send('TE', lagtTil('2026-09-26', P1('regningsarbeid'))));
    const k2 = kravet(s.send('TE', lagtTil('2026-10-02', P1('regningsarbeid'))));
    rett(s, k2, k2RettesTil);
    return { s, k1, e1, k2 };
  }

  it('K2 rettet til 25.9, før E1 og K1, er varselet for P1 alle stedene (VS-U115, vilkår 4)', () => {
    const { s, k1, k2 } = medRettetSenereVersjon('2026-09-25');
    const u = s.u();
    expect(iEldreKrav(u)).toEqual([]);
    expect(iVisningen(u)).toEqual([[k2, 'kravet']]);
    for (const k of [k1, k2])
      expect(varseletForKravposten(sakenNaa(u), kravversjonen(u, k), postenI(u, k))).toBe(k2);
  });

  it('kontrollsak: K2 rettet til 27.9, etter E1, gir E1 som varselet alle stedene', () => {
    const { s, k1, e1, k2 } = medRettetSenereVersjon('2026-09-27');
    const u = s.u();
    expect(iEldreKrav(u)).toEqual([dokumentet(u, e1)]);
    expect(iVisningen(u)).toEqual([[e1, 'kravet']]);
    for (const k of [k1, k2])
      expect(varseletForKravposten(sakenNaa(u), kravversjonen(u, k), postenI(u, k))).toBe(e1);
  });
});

describe('VS-U87 punkt 23: en senere kravversjon retter valget til at kravet er varselet', () => {
  /** V registrert. K1 med P1 som viser til V, og K2 med P1 og valget `iK2`. */
  function medRettetValg(iK2: Data) {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', varselLagtTil('2026-09-20'));
    const v = s.u().spor.vederlag.kravpostvarsler.at(-1)!.id;
    s.send('TE', fraLoesningen(P1('regningsarbeid', { varsel: { art: 'gitt', varsel: v } })));
    const k2 = kravet(s.send('TE', fraLoesningen(P1('regningsarbeid', iK2))));
    return { s, v, k2 };
  }

  it('K2 som retter valget til at kravet er varselet, er varselet for P1 (VS-U87 punkt 23 sjette setning)', () => {
    const { s, k2 } = medRettetValg({ varsel: { art: 'kravet' } });
    const u = s.u();
    expect(varseletForKravposten(sakenNaa(u), kravversjonen(u, k2), postenI(u, k2))).toBe(k2);
  });

  it('kontrollsak: uten nytt valg i K2 er V fortsatt varselet', () => {
    const { s, v, k2 } = medRettetValg({});
    const u = s.u();
    expect(varseletForKravposten(sakenNaa(u), kravversjonen(u, k2), postenI(u, k2))).toBe(v);
  });
});

describe('A3 i #2509: datoen ved et svar leses i saken slik den var da svaret ble sendt', () => {
  /**
   * V registrert. K1 lagt til, sendt 30.9, med P1 som regningsarbeid og kravet som varsel, og E1
   * utenfor rekken, sendt 26.9, med P1. Byggherren svarer at varselet for P1 kom for sent. Så viser
   * `k2` til V for P1 eller ikke, og E1 rettes til 27.9.
   */
  function medSvarFoerK2(k2ViserTilV: boolean) {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', varselLagtTil('2026-09-20'));
    const v = s.u().spor.vederlag.kravpostvarsler.at(-1)!.id;
    s.send('TE', lagtTil('2026-09-30', P1('regningsarbeid', { varsel: { art: 'kravet' } })));
    const e1 = kravet(
      s.send('TE', lagtTil('2026-09-26', P1('regningsarbeid', { varsel: { art: 'kravet' } })))
    );
    s.send('BH', {
      type: 'brev',
      svar: [vederlagssvar(s, { P1: { aksepterer: true, varslet_i_tide: false } })],
    });
    s.send(
      'TE',
      fraLoesningen(P1('regningsarbeid', k2ViserTilV ? { varsel: { art: 'gitt', varsel: v } } : {}))
    );
    rett(s, e1, '2026-09-27');
    return { s, e1 };
  }

  it('en senere kravversjon som viser til V, fjerner ikke datoen E1 hadde da svaret ble sendt (A3, MM-U63)', () => {
    const { s, e1 } = medSvarFoerK2(true);
    const linjer = Object.values(s.u().datoerVedSvar).flat();
    expect(linjer).toEqual([expect.objectContaining({ gjelder: e1, dato: '2026-09-26' })]);
  });

  it('kontrollsak: uten henvisningen til V står samme linje', () => {
    const { s, e1 } = medSvarFoerK2(false);
    const linjer = Object.values(s.u().datoerVedSvar).flat();
    expect(linjer).toEqual([expect.objectContaining({ gjelder: e1, dato: '2026-09-26' })]);
  });
});

describe('punkt 3 i #2766: svaret bare på varselet i en kravversjon som ikke selv er varselet (VS-U113)', () => {
  /** K0 lagt til med P1 til fast sum, E1 lagt til med P1 i `oppgjoersform`, og K1 fra løsningen. */
  function medEldreKrav(oppgjoersform: string) {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', lagtTil('2026-09-30', P1('tilbud')));
    const e1 = kravet(s.send('TE', lagtTil('2026-09-26', P1(oppgjoersform))));
    const rad = s.send('TE', fraLoesningen(P1('regningsarbeid')));
    return { s, e1, k1: kravet(rad), brevet: laast(rad).join(' ') };
  }

  it('E1 er varselet for P1 i K1: byggherren kan svare bare på varselet, og brevet sier at det ble gitt i E1 (VS-U113)', () => {
    const { s, e1, k1, brevet } = medEldreKrav('regningsarbeid');
    expect(brevet).toContain(BREVET_26);
    const u = s.u();
    const p = postenI(u, k1);
    expect(varseletForKravposten(sakenNaa(u), kravversjonen(u, k1), p)).toBe(e1);
    expect(kravposteneSomVarsler(u, k1)).toEqual([{ id: p, hjemmel: '34.4' }]);
    const tekst = laast(s.send('BH', bareVarselet(k1, p))).join(' ');
    expect(tekst).toContain(
      `Byggherren svarer bare på varselet for P1, som ble gitt i totalentreprenørens brev av 26. september 2026. ${IKKE_TATT_STILLING('brev 2 av 5. oktober 2026')}`
    );
  });

  it('P1 med varselet i E1 og P2 med varselet i K1: brevet sier hvor hvert varsel ble gitt (VS-U113)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', lagtTil('2026-09-30', P1('tilbud')));
    s.send('TE', lagtTil('2026-09-26', P1('regningsarbeid')));
    const k1 = kravet(
      s.send('TE', {
        type: 'krav',
        spor: 'vederlag',
        innhold: {
          kravposter: [
            P1('regningsarbeid'),
            { betegnelse: 'P2', beskrivelse: 'Bortkjøring', oppgjoersform: 'regningsarbeid' },
          ],
        },
      })
    );
    const [p1, p2] = kravposterI(kravversjonen(s.u(), k1)).map((p) => p.id);
    const tekst = laast(
      s.send('BH', {
        type: 'brev',
        svar: [
          {
            ...svar(
              'vederlag',
              k1,
              {
                kravposter: [
                  { gjelder: p1, varslet_i_tide: false },
                  { gjelder: p2, varslet_i_tide: false },
                ],
              },
              {},
              null
            ),
            bare_varselet: true,
          },
        ],
      })
    ).join(' ');
    expect(tekst).toContain(
      `Byggherren svarer bare på varselet for P1, som ble gitt i totalentreprenørens brev av 26. september 2026, og varselet for P2, som ble gitt i kravet. ${IKKE_TATT_STILLING('brev 2 av 5. oktober 2026')}`
    );
  });

  it('svaret bare på varselet i K2 med bare standpunktet til justeringen sier at varselet ble gitt i K1 (VS-U113, VS-U110)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const justert = (beskrivelse: string) => ({
      type: 'krav',
      spor: 'vederlag',
      innhold: {
        kravposter: [
          { betegnelse: 'P1', beskrivelse, oppgjoersform: 'enhetspriser', justert: true },
        ],
      },
    });
    s.send('TE', justert('Riving'));
    const k2 = kravet(s.send('TE', justert('Riving og bortkjøring')));
    const p = postenI(s.u(), k2);
    const tekst = laast(
      s.send('BH', {
        type: 'brev',
        svar: [
          {
            ...svar(
              'vederlag',
              k2,
              { kravposter: [{ gjelder: p, godtar_justering: true }] },
              {},
              null
            ),
            bare_varselet: true,
          },
        ],
      })
    ).join(' ');
    expect(tekst).toContain(
      `Byggherren svarer bare på varselet for P1, som ble gitt i brev 2 av 3. oktober 2026. ${IKKE_TATT_STILLING('brev 3 av 4. oktober 2026')}`
    );
  });

  it('kontrollsak: med P1 til fast sum i E1 er K1 varselet, og svaret bare på varselet godtas', () => {
    const { s, k1, brevet } = medEldreKrav('tilbud');
    expect(brevet).toContain(VARSLER_NAA);
    const u = s.u();
    const p = postenI(u, k1);
    expect(varseletForKravposten(sakenNaa(u), kravversjonen(u, k1), p)).toBe(k1);
    expect(kravposteneSomVarsler(u, k1)).toEqual([{ id: p, hjemmel: '34.4' }]);
    expect(s.avvisning('BH', bareVarselet(k1, p))).toBeNull();
  });

  /** K1 fra løsningen med P1 i `iK1`, ubesvart, og K2 med P1 som regningsarbeid. */
  function medToVersjoner(iK1 = 'regningsarbeid') {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const k1 = kravet(s.send('TE', fraLoesningen(P1(iK1))));
    const k2 = kravet(
      s.send('TE', fraLoesningen(P1('regningsarbeid', { beskrivelse: 'Riving og bortkjøring' })))
    );
    return { s, k1, k2 };
  }

  it('K1 er varselet for P1: byggherren kan svare bare på varselet i K2, og brevet sier at det ble gitt i K1 (VS-U113)', () => {
    const { s, k1, k2 } = medToVersjoner();
    const u = s.u();
    const p = postenI(u, k2);
    const tidligere = [kravversjonen(u, k1)];
    expect(kravpostvarslene(kravversjonen(u, k2), tidligere, [])).toEqual({});
    expect(varseletForKravposten(sakenNaa(u), kravversjonen(u, k2), p)).toBe(k1);
    expect(kravposteneSomVarsler(u, k2)).toEqual([{ id: p, hjemmel: '34.4' }]);
    const rad = s.send('BH', bareVarselet(k2, p));
    const tekst = laast(rad).join(' ');
    expect(tekst).toContain(
      `Byggherren svarer bare på varselet for P1, som ble gitt i brev 2 av 3. oktober 2026. ${IKKE_TATT_STILLING('brev 3 av 4. oktober 2026')}`
    );
    // LV-U49: «Deres ref.» viser også til brevet med varselet.
    expect(rad.data.deres_ref).toEqual(['K201-KOE-017-02', 'K201-KOE-017-03']);
  });

  it('kontrollsak: med P1 til fast sum i K1 er K2 varselet, og svaret bare på varselet i K2 godtas', () => {
    const { s, k2 } = medToVersjoner('tilbud');
    const u = s.u();
    const p = postenI(u, k2);
    expect(varseletForKravposten(sakenNaa(u), kravversjonen(u, k2), p)).toBe(k2);
    expect(kravposteneSomVarsler(u, k2)).toEqual([{ id: p, hjemmel: '34.4' }]);
    expect(s.avvisning('BH', bareVarselet(k2, p))).toBeNull();
  });

  it('fastholder: svaret bare på varselet i K1 avvises når K2 er sendt (`FEIL_KRAVREFERANSE`)', () => {
    const { s, k1 } = medToVersjoner();
    const u = s.u();
    expect(s.avvisning('BH', bareVarselet(k1, postenI(u, k1)))).toEqual({
      regel: 'FEIL_KRAVREFERANSE',
      melding: 'Svaret må gjelde den gjeldende versjonen av kravet.',
    });
  });
});

describe('punkt 4 i #2766: et krav lagt til kan bare vise til et varsel sendt samme dag eller før (VS-U114)', () => {
  /** Varselet V lagt til, sendt 28.9, før kravet i journalen. */
  function medVarselet() {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', varselLagtTil('2026-09-28'));
    return { s, v: s.u().spor.vederlag.kravpostvarsler.at(-1)!.id };
  }
  const viserTil = (sendt: string, v: string) =>
    lagtTil(sendt, P1('regningsarbeid', { varsel: { art: 'gitt', varsel: v } }));

  it('kravet sendt 25.9 kan ikke vise til V sendt 28.9 (VS-U114)', () => {
    const { s, v } = medVarselet();
    expect(s.avvisning('TE', viserTil('2026-09-25', v))).toMatchObject({
      regel: 'KRAVPOSTVARSELET',
    });
  });

  it('kontrollsak: kravet sendt 28.9, samme dag som V, kan vise til V (VS-U114)', () => {
    const { s, v } = medVarselet();
    expect(s.avvisning('TE', viserTil('2026-09-28', v))).toBeNull();
    s.send('TE', viserTil('2026-09-28', v));
    const u = s.u();
    expect(u.forstaatt).toBe(true);
    expect(u.utenVirkning).toEqual([]);
  });

  it('et lagret krav sendt 25.9 som viser til V sendt 28.9, gjør saken ikke forstått (VS-U114, MM-U2)', () => {
    const { s, v } = medVarselet();
    s.send('TE', viserTil('2026-09-28', v));
    expect(s.u().utenVirkning, 'kontrollsak').toEqual([]);
    // Kravet i journalen får datoen 25.9, slik det kunne vært lagt til før VS-U114.
    const sendt = (s.journal.at(-1)!.data.opplysninger as Data[]).find((o) => o.hva === 'sendt')!;
    sendt.dato = '2026-09-25';
    expect(utledJournal(s.journal, KJERNE).begrensninger.map((b) => b.grunn)).toEqual([
      expect.stringContaining('viser til et varsel som ikke er et varsel etter punkt 34.4'),
    ]);
  });

  it('et lagret krav utenfor rekken som viser til et senere varsel, gjør saken ikke forstått (VS-U114, MM-U2)', () => {
    const { s, v } = medVarselet();
    s.send('TE', lagtTil('2026-09-30', P1('tilbud')));
    s.send('TE', viserTil('2026-09-28', v));
    const u = s.u();
    expect(
      u.spor.vederlag.kravUtenforRekken,
      'forutsetning: kravet står utenfor rekken'
    ).toHaveLength(1);
    expect(u.utenVirkning, 'kontrollsak').toEqual([]);
    const sendt = (s.journal.at(-1)!.data.opplysninger as Data[]).find((o) => o.hva === 'sendt')!;
    sendt.dato = '2026-09-25';
    expect(utledJournal(s.journal, KJERNE).begrensninger.map((b) => b.grunn)).toEqual([
      expect.stringContaining('viser til et varsel som ikke er et varsel etter punkt 34.4'),
    ]);
  });

  it('kravet sendt 25.9 uten valg avvises ikke, fordi V er sendt etter kravet (VS-U114)', () => {
    const { s } = medVarselet();
    expect(s.avvisning('TE', lagtTil('2026-09-25', P1('regningsarbeid')))).toBeNull();
  });

  it('kravet sendt 29.9 uten valg avvises, fordi V er sendt før (VS-U87 punkt 23)', () => {
    const { s } = medVarselet();
    expect(s.avvisning('TE', lagtTil('2026-09-29', P1('regningsarbeid')))).toMatchObject({
      regel: 'VARSELVALGET_MANGLER',
    });
  });

  it('V rettet til 24.9 i et brev sendt etter 25.9: et krav sendt 25.9 kan vise til V, fordi datoen etter rettingen gjelder (VS-U114, MM-U70)', () => {
    const { s, v } = medVarselet();
    s.send('TE', { type: 'retting', gjelder: v, dato: '2026-09-24' });
    expect(s.avvisning('TE', viserTil('2026-09-25', v))).toBeNull();
    s.send('TE', viserTil('2026-09-25', v));
    expect(s.u().utenVirkning).toEqual([]);
  });

  it('kravet sendt 28.9 som viser til V står, også når V senere rettes til 29.9 (VS-U116: rekkefølgen avgjør sperren)', () => {
    const { s, v } = medVarselet();
    s.send('TE', viserTil('2026-09-28', v));
    s.send('TE', { type: 'retting', gjelder: v, dato: '2026-09-29' });
    const u = s.u();
    expect(u.forstaatt).toBe(true);
    expect(u.begrensninger).toEqual([]);
  });
});

/**
 * #2886: innsigelsen mot varselet etter § 34.4 i svaret på kravposten P1, sendt mens saken ikke har
 * noe registrert varsel for P1, og et svar på varselet etter det. Kilden er VS-U63 (bare en
 * innsigelse som står, kan gis opp), LV-U109 (ordene i innsigelsen) og MM-U50 (oppgivelsen viser til
 * brevet den ble gjort gjeldende i). Saken er den i punkt 22 vilkår 3: varselet V er registrert,
 * E2 viser til V for P1, og K1 har ikke noe registrert varsel for P1.
 */
describe('svaret på varselet etter innsigelsen i svaret på kravposten uten registrert varsel (#2886)', () => {
  function medInnsigelsenMotP1() {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', varselLagtTil('2026-09-20'));
    const v = s.u().spor.vederlag.kravpostvarsler.at(-1)!.id;
    s.send('TE', lagtTil('2026-09-30', P1('tilbud')));
    s.send('TE', lagtTil('2026-09-26', P1('regningsarbeid', { varsel: { art: 'kravet' } })));
    const k1 = kravet(s.send('TE', fraLoesningen(P1('regningsarbeid'))));
    s.send(
      'TE',
      lagtTil('2026-09-28', P1('regningsarbeid', { varsel: { art: 'gitt', varsel: v } }))
    );
    const innsigelsen = s.send('BH', {
      type: 'brev',
      svar: [vederlagssvar(s, { P1: { aksepterer: true, varslet_i_tide: false } })],
    });
    expect(laast(innsigelsen).join(' '), 'Forutsetning: innsigelsen står i svaret på P1').toContain(
      'Byggherren gjør gjeldende at totalentreprenøren ikke varslet før arbeidet ble igangsatt.'
    );
    return { s, v, k1, p1: postenI(s.u(), k1), innsigelsen };
  }
  const paaVarselet = (v: string, iTide: boolean) =>
    svar('vederlag', v, { varslet_i_tide: iTide }, {}, null);
  /** Innsigelsene etter § 34.4 som står for `gjelder`, med brevet hver ble gjort gjeldende i. */
  const staar = (s: Sak, gjelder: string) =>
    standpunkteneTilVarslene(sakenNaa(s.u()))
      .filter((x) => x.hjemmel === '34.4' && x.gjelder === gjelder && !x.iTide)
      .map((x) => x.dokument);

  it('svaret på V kan ikke gi opp innsigelsen i svaret på P1, fordi den ikke gjelder V (VS-U63)', () => {
    const { s, v } = medInnsigelsenMotP1();
    expect(s.avvisning('BH', { type: 'brev', svar: [paaVarselet(v, true)] })?.melding).toContain(
      'varselet.varslet_i_tide: byggherren har ikke gjort gjeldende noen innsigelse mot varselet etter punkt 34.4'
    );
  });

  it('kontrollsak: svaret på V som sier at varselet kom for sent, godtas', () => {
    const { s, v } = medInnsigelsenMotP1();
    expect(s.avvisning('BH', { type: 'brev', svar: [paaVarselet(v, false)] })).toBeNull();
  });

  it('svaret bare på varselet i K1 kan ikke gi opp innsigelsen, fordi byggherren har svart på P1 (VS-U96 punkt 33)', () => {
    const { s, k1, p1 } = medInnsigelsenMotP1();
    expect(
      s.avvisning('BH', {
        type: 'brev',
        svar: [
          {
            ...svar(
              'vederlag',
              k1,
              { kravposter: [{ gjelder: p1, varslet_i_tide: true }] },
              {},
              null
            ),
            bare_varselet: true,
          },
        ],
      })
    ).toMatchObject({ regel: 'KRAVET_ER_BESVART' });
  });

  it('det nye svaret på V gir opp innsigelsen i det forrige svaret på V og viser til det, og innsigelsen mot P1 står (MM-U50, LV-U109)', () => {
    const { s, v, p1, innsigelsen } = medInnsigelsenMotP1();
    const forrige = s.send('BH', { type: 'brev', svar: [paaVarselet(v, false)] });
    const tekst = laast(
      s.send('BH', {
        type: 'revisjon',
        erstatter: s.u().spor.vederlag.svarPaaVarsler.at(-1)!.id,
        svar: paaVarselet(v, true),
      })
    ).join(' ');
    expect(tekst).toMatch(
      new RegExp(
        `Byggherren gir opp innsigelsen i brev ${String(forrige.data.brevnummer)} av [^.]+\\. \\S+ \\d{4} mot varselet før oppstart av regningsarbeidet\\.`
      )
    );
    expect(staar(s, p1)).toEqual([innsigelsen.event_id]);
  });
});
