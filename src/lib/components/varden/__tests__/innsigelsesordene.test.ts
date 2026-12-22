/**
 * Innsigelsen etter § 34.4 i brevet er at totalentreprenøren ikke varslet før arbeidet ble igangsatt,
 * enten varselet er registrert eller ikke (LV-U109). Visningen og aksepten sier da at varselet ikke ble
 * gitt eller kom for sent (MM-U50, #2863). Skjemaet skiller mellom de to tilfellene (VS-U121). Saken bygges med prefikset `krav_irreg`. P1 legges til som
 * regningsarbeid i et brev sendt 21.09, og kravet fra løsningen har P1 med regningsarbeid. Med et
 * krav sendt 20.09 der P1 viser til varselet V etter § 34.3.3, har løsningen ikke registrert noe
 * varsel for P1 etter § 34.4 (OV-U120 vilkår 3). Uten det kravet er brevet 21.09 varselet for P1.
 */

import { describe, expect, it } from 'vitest';
import { minnebane } from '#kjerne/tester/bane.ts';
import { kjoer } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import { dagklokke } from '#kjerne/tester/testmiljoe.ts';
import { utledJournal } from '#kjerne/sakstyper/register.ts';
import { dokumenterI } from '#kjerne/format/leser.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { ikkeGittIBrevet, utenRegistrertVarselForPosten } from '#lib/kjernesak/vederlagskrav.ts';
import { brevet, paaberopteVarsler } from '#lib/components/varden/lesing.ts';
import { STILLING } from '#lib/components/varden/tekster/handlingene.ts';
import { oppgivelsestekst } from '#lib/components/varden/tekster/index.ts';

const medP1 = (oppgjoersform: string, ekstra: Record<string, unknown> = {}): Handling => ({
  handling: 'krav',
  spor: 'vederlag',
  kravposter: [{ post: 'P1', oppgjoersform, ...ekstra }],
});

/** Byggherrens første svar på kravet, som gjør gjeldende innsigelsen mot varselet for P1. */
const innsigelsen: Handling = {
  handling: 'brev',
  svar: [
    { spor: 'vederlag', kravposter: [{ post: 'P1', aksepterer: true, varslet_i_tide: false }] },
  ],
};

/** Et nytt svar som gir opp innsigelsen (VS-U63). */
const oppgivelsen: Handling = {
  handling: 'revisjon',
  spor: 'vederlag',
  kravposter: [{ post: 'P1', aksepterer: true, varslet_i_tide: true }],
};

const GITT = 'ikke ble gitt eller kom for sent';
const SENT = 'kom for sent';

/** Saken etter stegene, med hver sak etter et steg som sendes. */
async function saken(utenVarsel: boolean, etter: Handling[]): Promise<Utledning[]> {
  const bane = minnebane();
  const varselet: Handling = {
    handling: 'varsel',
    spor: 'vederlag',
    hjemmel: '34.3.3',
    sendt: '2026-09-19',
    navn: 'V',
  };
  const k = await kjoer(
    { id: 'innsigelsesordene', rader: [], start: 'krav_irreg', steg: [varselet], kontroller: [] },
    bane,
    { valg: { klokke: dagklokke() } }
  );
  const steg = [
    ...(utenVarsel
      ? [{ ...medP1('enhetspriser', { justert: true, varsel: 'V' }), sendt: '2026-09-20' }]
      : []),
    { ...medP1('regningsarbeid'), sendt: '2026-09-21' },
    medP1('regningsarbeid'),
    ...etter,
  ];
  const sakene: Utledning[] = [];
  for (const h of steg) {
    const utfall = await k.send(h);
    expect(utfall?.godtatt ? null : utfall?.avvisning, 'steget er godtatt').toBeNull();
    sakene.push(utledJournal(await bane.journal(), KJERNE));
  }
  return sakene;
}

const brevteksten = (u: Utledning, dokument: string) =>
  ([...dokumenterI(u.journal)].find((d) => d.id === dokument)?.brevtekst ?? [])
    .map((a) => a.laast)
    .join(' ')
    .replaceAll(' ', ' ');

describe.each([
  { tilfellet: 'uten registrert varsel for P1', utenVarsel: true, ordene: GITT },
  { tilfellet: 'med brevet 21.09 som varselet for P1', utenVarsel: false, ordene: SENT },
])('innsigelsen etter § 34.4 $tilfellet (VS-U121)', ({ utenVarsel, ordene }) => {
  it('skjemaet har ordene for tilfellet, og aksepten gjengir innsigelsen i brevet', async () => {
    const sakene = await saken(utenVarsel, [innsigelsen]);
    const [foer, etter] = sakene.slice(-2) as [Utledning, Utledning];
    const krav = foer.spor.vederlag.gjeldendeKrav!;
    const p1 = kravposterI(krav).find((p) => p.betegnelse === 'P1')!;
    const svaret = etter.spor.vederlag.gjeldendeSvar!;
    expect(brevteksten(etter, svaret.dokument)).toContain(
      'Byggherren gjør gjeldende at totalentreprenøren ikke varslet før arbeidet ble igangsatt.'
    );
    // Skjemaet: ordene før svaret sendes (`Vederlagssvar.svelte`).
    expect(utenRegistrertVarselForPosten(foer, krav, p1.id)).toBe(ordene === GITT);
    // Visningen og oppgivelsen: ordene i brevet som er sendt.
    expect(ikkeGittIBrevet(etter, svaret.dokument, 'P1')).toBe(true);
    // Aksepten (`Sporlesing.svelte`).
    const paaberopt = paaberopteVarsler(svaret, etter.spor.vederlag.krav, etter);
    expect(paaberopt).toEqual([{ hjemmel: '34.4', ikkeGitt: true }]);
    expect(
      STILLING.omfatter(paaberopt[0]!.hjemmel, 'vederlag', paaberopt[0]!.ikkeGitt).replaceAll(
        ' ',
        ' '
      )
    ).toContain(`varselet etter punkt 34.4 ${GITT}.`);
  });

  it('oppgivelsen viser til brevet med innsigelsen, og visningen gjengir den slik den var der (VS-U63, MM-U50)', async () => {
    const sakene = await saken(utenVarsel, [innsigelsen, oppgivelsen]);
    const [medInnsigelsen, etter] = sakene.slice(-2) as [Utledning, Utledning];
    const iBrevet = medInnsigelsen.spor.vederlag.gjeldendeSvar!.dokument;
    const oppgitt = etter.spor.vederlag.gjeldendeSvar!.dokument;
    expect(brevteksten(etter, oppgitt)).toMatch(
      /Byggherren gir opp innsigelsen i brev \d+ av \d+\. \p{L}+ \d{4} mot varselet før oppstart av regningsarbeidet\./u
    );
    const ikkeGitt = ikkeGittIBrevet(medInnsigelsen, iBrevet, 'P1');
    expect(oppgivelsestekst('34.4', brevet(etter, iBrevet)!, true, 'P1', ikkeGitt)).toMatch(
      new RegExp(`for P1 ${GITT}$`)
    );
  });
});
