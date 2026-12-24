/**
 * Bare en endringsordre sperrer saken (OV-U144, OV-U146, #3324). ID-ene er radene i tabellen SL i
 * `docs/vedtaksregister/vurdering-tabeller-til-vedtakene-2026-12-23.md`.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { elementenesSpor, handlinger, tilbudteLagtTil } from '../kommandoer/handlinger.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { KRAVSPOR, type Krav, type Kravspor, type Spor } from '../typer.ts';
import { paaberopelsenErTrukket, varseletMedId } from '../utledning/bortfallet.ts';
import { innsigelseneFoer, uavklarteInnsigelser } from '../utledning/innsigelser.ts';
import { datoenDetBleSendt } from '../utledning/dagene.ts';
import { avsluttetAvTe, kanInngaaIEo, venterPaaSvar } from '../utledning/predikater.ts';
import { sakenNaa, sakenPaaDagen } from '../utledning/rettingen.ts';
import { enighetenVises } from '../utledning/slikdenvises.ts';
import { telling } from '../utledning/telling.ts';
import { kravposteneSomVarsler } from '../spor/vederlag/kommando.ts';
import {
  brevtraaden,
  erTrukket,
  forseringKanVelges,
  slikDenVises,
  varseletStaar,
  varsleneIVederlaget,
  visning,
} from '../utledning/visning.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import {
  type Data,
  FRISTKRAV,
  inngaarIEndringsordre,
  INNLEGGET,
  KLAR_OVER,
  medFristen,
  PAABEROPELSE,
  sak,
  sakMedKrav,
  svar,
  tilbud,
  utenFelt,
  VEDERLAG_DELVIS,
} from './brevsak.ts';
import { idene, kravet, medVarsler, svaretPaaVarselet } from './innsigelsessak.ts';
import { medKravpostIder } from './klient.ts';

type Sak = ReturnType<typeof sak>;

const vederlagskravet = (beloep: number): Data => ({
  type: 'krav',
  spor: 'vederlag',
  innhold: tilbud(beloep),
});

const svaretPaaForholdet = (
  s: Sak,
  resultat: 'avslaatt' | 'godkjent' | 'paalegg_frafalt',
  iTide = true
) => {
  const { gjeldendeKrav: krav } = s.u().spor.forhold;
  const v = { resultat, grunnlag_varslet_i_tide: iTide };
  return svar(
    'forhold',
    krav!.id,
    v,
    regnUtSvar('forhold', v, { krav: krav!, paaberopelse: krav }, KJERNE.regler)
  );
};

/** Svaret på det gjeldende kravet i sporet, med resultatet kjernen regner ut. */
function svaretPaaKravet(s: Sak, spor: Kravspor, vurderinger: Data): Data {
  const u = s.u();
  const krav = u.spor[spor].gjeldendeKrav!;
  const v = medFristen(medKravpostIder(vurderinger, krav));
  return svar(
    spor,
    krav.id,
    v,
    regnUtSvar(spor, v, { krav, paaberopelse: u.spor.forhold.gjeldendeKrav }, KJERNE.regler)
  );
}

const aksepten = (s: Sak, spor: Spor, svaret = s.u().spor[spor].sisteSvar!.id): Data => ({
  type: 'aksept',
  spor,
  svar: svaret,
  regelversjon: KJERNE.regler.versjon,
});

/** Brevet er sendt utenfor løsningen den `dag`. oktober og lagt til. */
const lagtTil = (kommando: Data, dag: number): Data => ({
  ...kommando,
  ...SOM_BREV,
  sendt: `2026-10-${String(dag).padStart(2, '0')}`,
  dokumentasjon: [randomUUID()],
});

/** Dagen går uten at noe i sporene endres. */
const enDagTil = (s: Sak) =>
  s.send('TE', { ...INNLEGGET, gjelder: s.u().journal.find((h) => h.art === 'dokument')!.id });

/**
 * Påberopelsen 2., vederlagskravet på 125 000 kr 3. og fristkravet 4. oktober. Byggherren avslår
 * forholdet 5. oktober.
 */
function medAvslag(): Sak {
  const s = sakMedKrav();
  s.send('BH', { type: 'brev', svar: [svaretPaaForholdet(s, 'avslaatt')] });
  return s;
}

/** Kravene i sporet: de som står, og de som er falt bort. */
const kravene = (s: Sak, spor: Spor): { staar: string[]; bortfalt: string[] } => {
  const u = s.u();
  return {
    staar: u.spor[spor].krav.map((k) => k.id),
    bortfalt: u.bortfalt[spor].krav.map((k) => k.id),
  };
};

/** Vederlagskravet på 125 000 kr og fristkravet er sendt, og avslaget på forholdet er godtatt. */
function medGodtattAvslag(): Sak {
  const s = medAvslag();
  s.send('TE', aksepten(s, 'forhold'));
  expect(avsluttetAvTe(s.u()), 'forutsetning: saken er avsluttet').toBe(true);
  return s;
}

describe('saken tas opp igjen etter et godtatt avslag eller et trekk (OV-U144)', () => {
  it('SL-01, SL-02, SL-05, SL-07: forholdet påberopes på nytt i samme sak, og bare det nye kravet gjelder', () => {
    const s = medGodtattAvslag();
    expect(s.avvist('TE', vederlagskravet(300000)), 'før påberopelsen').toBe('FORHOLD_AVVIST');
    s.send('TE', PAABEROPELSE);
    expect(s.u().spor.vederlag.gjeldendeKrav, 'kravet på 125 000 kr gjelder ikke igjen').toBeNull();
    s.send('TE', vederlagskravet(300000));
    const u = s.u();
    expect(u.forstaatt, JSON.stringify(u.begrensninger)).toBe(true);
    expect(avsluttetAvTe(u)).toBe(false);
    expect(u.spor.forhold.krav).toHaveLength(1);
    expect(u.spor.vederlag.krav).toHaveLength(1);
    expect([venterPaaSvar(u, 'forhold'), venterPaaSvar(u, 'vederlag')]).toEqual([true, true]);
    const [falt] = u.bortfalt.vederlag.krav;
    expect(u.bortfall[falt.id], 'aksepten med datoen').toMatchObject({
      art: 'aksept',
      sendt: '2026-10-06',
    });
  });

  it('en påberopelse sendt fra løsningen samme dag som aksepten, står når den kommer i en ny versjon', () => {
    const s = medAvslag();
    s.send('TE', aksepten(s, 'forhold'), true);
    s.send('TE', PAABEROPELSE);
    const nytt = s.krav('forhold');
    s.send('TE', PAABEROPELSE);
    const u = s.u();
    expect(u.forstaatt, JSON.stringify(u.begrensninger)).toBe(true);
    expect(u.spor.forhold.krav.map((k) => k.id)).toEqual([nytt, s.krav('forhold')]);
    expect(u.bortfall[nytt]).toBeUndefined();
  });

  it('SL-04: en trukket påberopelse kan påberopes på nytt i saken', () => {
    const s = sakMedKrav();
    s.send('TE', { type: 'trekk', spor: 'forhold' });
    expect(paaberopelsenErTrukket(s.u())).toBe(true);
    s.send('TE', PAABEROPELSE);
    const u = s.u();
    expect(u.forstaatt, JSON.stringify(u.begrensninger)).toBe(true);
    expect([paaberopelsenErTrukket(u), venterPaaSvar(u, 'forhold')]).toEqual([false, true]);
  });

  it('SL-13, SL-14: byggherren godkjenner forholdet, så saken er åpen og kan tas med i en endringsordre, og kravene gjelder ikke igjen', () => {
    const s = medGodtattAvslag();
    expect(kanInngaaIEo(s.u()), 'SL-14: mens saken er avsluttet').toBe(false);
    const { gjeldendeSvar } = s.u().spor.forhold;
    s.send('BH', {
      type: 'revisjon',
      erstatter: gjeldendeSvar!.id,
      svar: svaretPaaForholdet(s, 'godkjent'),
    });
    const u = s.u();
    expect([avsluttetAvTe(u), kanInngaaIEo(u)]).toEqual([false, true]);
    expect([u.spor.vederlag.gjeldendeKrav, u.spor.frist.gjeldendeKrav]).toEqual([null, null]);
    expect(s.avvist('TE', vederlagskravet(300000))).toBeNull();
  });

  it('byggherren frafaller pålegget, så saken er åpen igjen, og kravene gjelder ikke igjen (OV-U147)', () => {
    const s = medGodtattAvslag();
    s.send('BH', {
      type: 'revisjon',
      erstatter: s.u().spor.forhold.gjeldendeSvar!.id,
      svar: svaretPaaForholdet(s, 'paalegg_frafalt'),
    });
    const u = s.u();
    expect(u.forstaatt, JSON.stringify(u.begrensninger)).toBe(true);
    expect([u.frafalt, avsluttetAvTe(u), kanInngaaIEo(u)]).toEqual([true, false, true]);
    expect([u.spor.vederlag.gjeldendeKrav, u.spor.frist.gjeldendeKrav]).toEqual([null, null]);
    expect(s.avvist('TE', vederlagskravet(300000))).toBeNull();
  });

  it('SL-19: etter trekket av hele vederlagskravet sendes et nytt krav uten at forholdet påberopes på nytt', () => {
    const s = sakMedKrav();
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    expect(s.u().spor.vederlag.gjeldendeKrav).toBeNull();
    s.send('TE', vederlagskravet(250000));
    const u = s.u();
    expect(u.forstaatt, JSON.stringify(u.begrensninger)).toBe(true);
    expect(u.spor.vederlag.krav).toHaveLength(1);
    expect(u.spor.frist.krav, 'fristkravet står').toHaveLength(1);
  });

  it('SL-26: en trukket påberopelse er ikke noe å svare på', () => {
    const s = sakMedKrav();
    const brevet = { type: 'brev', svar: [svaretPaaForholdet(s, 'godkjent')] };
    expect(s.avvist('BH', brevet), 'kontrollsak: før trekket').toBeNull();
    s.send('TE', { type: 'trekk', spor: 'forhold' });
    expect(s.avvist('BH', brevet)).toBe('KRAV_TRUKKET');
  });
});

describe('aksepten av avslaget er lagt til i ettertid (OV-U144 punkt 4, OV-U146 punkt 1)', () => {
  it('SL-03: et krav sendt en senere dag enn aksepten står og venter på svar', () => {
    const s = medAvslag();
    enDagTil(s);
    s.send('TE', vederlagskravet(300000)); // 7. oktober
    const nytt = s.krav('vederlag');
    s.send('TE', lagtTil(aksepten(s, 'forhold'), 6));
    const u = s.u();
    expect(u.forstaatt, JSON.stringify(u.begrensninger)).toBe(true);
    expect(u.utenVirkning).toEqual([]);
    expect(kravene(s, 'vederlag').staar).toEqual([nytt]);
    expect(kravene(s, 'frist').staar, 'fristkravet er sendt før aksepten').toEqual([]);
    expect(venterPaaSvar(u, 'vederlag')).toBe(true);
    expect(avsluttetAvTe(u)).toBe(false);
  });

  it('SL-08: et krav sendt samme dag som aksepten faller bort', () => {
    const s = medAvslag();
    s.send('TE', vederlagskravet(300000)); // 6. oktober
    s.send('TE', lagtTil(aksepten(s, 'forhold'), 6));
    expect(kravene(s, 'vederlag').staar).toEqual([]);
    expect(avsluttetAvTe(s.u())).toBe(true);
  });

  it('SL-09: datoen for aksepten teller, ikke dagen den legges til', () => {
    const s = medAvslag();
    enDagTil(s);
    s.send('TE', lagtTil(aksepten(s, 'forhold'), 6)); // lagt til 7. oktober
    s.send('TE', lagtTil(vederlagskravet(300000), 7));
    expect(kravene(s, 'vederlag').staar).toHaveLength(1);
    expect(avsluttetAvTe(s.u())).toBe(false);
  });

  it.each([
    ['SL-10: sendt før aksepten, er kravet registrert og falt bort', 5, false],
    ['SL-11: sendt etter aksepten, står kravet og venter på svar', 7, true],
  ])('et krav lagt til etter aksepten. %s', (_navn, dag, staar) => {
    const s = medAvslag();
    s.send('TE', aksepten(s, 'forhold')); // 6. oktober
    for (let i = 0; i < 2; i++) enDagTil(s);
    s.send('TE', lagtTil(vederlagskravet(300000), dag));
    const u = s.u();
    expect(u.forstaatt, JSON.stringify(u.begrensninger)).toBe(true);
    expect(u.utenVirkning).toEqual([]);
    expect(kravene(s, 'vederlag').staar).toHaveLength(staar ? 1 : 0);
    expect(kravene(s, 'vederlag').bortfalt).toHaveLength(staar ? 1 : 2);
    expect([venterPaaSvar(u, 'vederlag'), avsluttetAvTe(u)]).toEqual([staar, !staar]);
  });

  it('SL-12: har byggherren svart på forholdet på nytt etter aksepten, faller ingen krav bort', () => {
    const s = medAvslag();
    const avslaget = s.u().spor.forhold.sisteSvar!.id;
    enDagTil(s);
    s.send('BH', {
      type: 'revisjon',
      erstatter: avslaget,
      svar: svaretPaaForholdet(s, 'godkjent'),
    });
    s.send('BH', { type: 'brev', svar: [svaretPaaKravet(s, 'vederlag', VEDERLAG_DELVIS[0])] });
    const foer = s.u();
    s.send('TE', lagtTil(aksepten(s, 'forhold', avslaget), 6));
    const u = s.u();
    expect(u.utenVirkning).toEqual([]);
    expect(u.bortfall).toEqual({});
    for (const spor of ['vederlag', 'frist'] as const)
      expect(u.spor[spor].gjeldendeKrav).toEqual(foer.spor[spor].gjeldendeKrav);
    expect([u.forholdAvvist, u.forholdAvklart]).toEqual([false, true]);
    expect(u.spor.vederlag.gjeldendeSvar).toEqual(foer.spor.vederlag.gjeldendeSvar);
  });

  it('SL-25: har byggherren bare svart på vederlagskravet, står det med svaret, og fristkravet faller bort', () => {
    const s = medAvslag();
    enDagTil(s);
    s.send('BH', { type: 'brev', svar: [svaretPaaKravet(s, 'vederlag', VEDERLAG_DELVIS[0])] });
    const vederlaget = s.krav('vederlag');
    s.send('TE', lagtTil(aksepten(s, 'forhold'), 6));
    const u = s.u();
    expect(kravene(s, 'vederlag').staar).toEqual([vederlaget]);
    expect(u.spor.vederlag.gjeldendeSvar).not.toBeNull();
    expect(kravene(s, 'frist')).toMatchObject({ staar: [], bortfalt: [expect.any(String)] });
  });

  it('SL-15: er endringsordren sendt, avvises aksepten og kan bare legges til som dokumentasjon', () => {
    const s = medAvslag();
    inngaarIEndringsordre(s);
    enDagTil(s);
    expect(s.avvist('TE', lagtTil(aksepten(s, 'forhold'), 6))).toBe('INNGAAR_I_ENDRINGSORDRE');
    s.send('TE', lagtTil({ type: 'registrert_brev' }, 6));
    const u = s.u();
    expect([u.forstaatt, u.forholdAvvist, avsluttetAvTe(u)]).toEqual([true, false, false]);
    expect(kravene(s, 'vederlag').staar).toHaveLength(1);
  });
});

describe('saken er tatt opp igjen (OV-U144 punkt 1 og 3)', () => {
  it('SL-06, SL-16: den kan tas med i en endringsordre, og da er den sperret', () => {
    const s = medGodtattAvslag();
    s.send('TE', PAABEROPELSE);
    expect(kanInngaaIEo(s.u())).toBe(true);
    expect(s.avvist('TE', vederlagskravet(300000)), 'kontrollsak').toBeNull();
    inngaarIEndringsordre(s);
    for (const kommando of [PAABEROPELSE, vederlagskravet(300000)])
      expect(s.avvist('TE', kommando)).toBe('INNGAAR_I_ENDRINGSORDRE');
  });

  it('SL-18: totalentreprenøren kan velge forsering på grunnlag av det nye avslaget', () => {
    const s = medGodtattAvslag();
    s.send('TE', PAABEROPELSE);
    // Varselbrevet i `FRISTKRAV` står alt i saken. Henvisningen til det (OV-U148) bygges i #3326.
    s.send('TE', utenFelt(FRISTKRAV, 'varsel'));
    expect(forseringKanVelges(s.u()), 'kontrollsak: før det nye avslaget').toBe(false);
    const avslaget = {
      frist_varsel_ok: true,
      spesifisert_krav_ok: true,
      vilkar_oppfylt: false,
      dager: 0,
    };
    s.send('BH', { type: 'brev', svar: [svaretPaaKravet(s, 'frist', avslaget)] });
    expect(forseringKanVelges(s.u())).toBe(true);
  });

  it('SL-20: enigheten om vederlaget får ikke virkning igjen', () => {
    const s = medAvslag();
    s.send('BH', { type: 'brev', svar: [svaretPaaKravet(s, 'vederlag', VEDERLAG_DELVIS[0])] });
    s.send('TE', aksepten(s, 'vederlag'));
    expect(s.u().spor.vederlag.enighet, 'forutsetning').not.toBeNull();
    s.send('TE', aksepten(s, 'forhold'));
    expect(enighetenVises(s.u(), 'vederlag')).toBe('uten_virkning');
    s.send('TE', PAABEROPELSE);
    s.send('BH', { type: 'brev', svar: [svaretPaaForholdet(s, 'godkjent')] });
    const u = s.u();
    expect(u.forholdAvklart).toBe(true);
    expect([u.spor.vederlag.enighet, u.spor.vederlag.gjeldendeKrav]).toEqual([null, null]);
  });

  it('SL-24: byggherren tar stilling til det nye varselet, og den tidligere innsigelsen står ikke mot det', () => {
    const s = sakMedKrav();
    s.send('BH', { type: 'brev', svar: [svaretPaaForholdet(s, 'avslaatt', false)] });
    expect(innsigelseneFoer(sakenNaa(s.u()), 'forhold'), 'forutsetning').toHaveLength(1);
    s.send('TE', aksepten(s, 'forhold'));
    s.send('TE', PAABEROPELSE);
    const u = s.u();
    expect(innsigelseneFoer(sakenNaa(u), 'forhold')).toEqual([]);
    expect(u.bortfalt.forhold.svar, 'innsigelsen kan vises').toHaveLength(1);
    expect(handlinger(u, 'BH')).toContain('svare:forhold');
    s.send('BH', { type: 'brev', svar: [svaretPaaForholdet(s, 'godkjent')] });
    expect([s.u().forholdAvklart, s.u().preklusjonGodtatt]).toEqual([true, false]);
  });
});

describe('saken er åpen så lenge noe står (OV-U147)', () => {
  const varselet = { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] };
  const varseletLagtTil = lagtTil({ type: 'varsel', varsler: [{ hjemmel: '34.1.2' }] }, 7);
  const summen = (s: Sak) =>
    telling([{ sakId: 'KOE', lest: s.u().journal, u: s.u() }]).summenAvKravene;
  /** Om saken er åpen, om den kan tas med i en endringsordre, og kravene i summene. */
  const tilstanden = (s: Sak) => {
    const u = s.u();
    expect(u.forstaatt, JSON.stringify(u.begrensninger)).toBe(true);
    return { aapen: !avsluttetAvTe(u), iEo: kanInngaaIEo(u), summen: summen(s) };
  };
  const aapen = { aapen: true, iEo: true, summen: 0n };
  const avsluttet = { aapen: false, iEo: false, summen: 0n };
  const paaNytt = (s: Sak, resultat: 'avslaatt' | 'godkjent' | 'paalegg_frafalt') =>
    s.send('BH', {
      type: 'revisjon',
      erstatter: s.u().spor.forhold.sisteSvar!.id,
      svar: svaretPaaForholdet(s, resultat),
    });

  /** Avslaget uten et krav i saken, godtatt 6. oktober i en e-post lagt til etter at `sendt` er sendt. */
  const medEposten = (...sendt: Data[]): Sak => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    for (let i = 0; i < 2; i++) enDagTil(s);
    s.send('BH', { type: 'brev', svar: [svaretPaaForholdet(s, 'avslaatt')] });
    enDagTil(s);
    for (const k of sendt) s.send('TE', k);
    s.send('TE', lagtTil(aksepten(s, 'forhold'), 6));
    return s;
  };

  it('SL-27: kravet sendt etter aksepten holder saken åpen og er med i summene', () => {
    const s = medEposten(vederlagskravet(300000));
    expect(tilstanden(s)).toEqual({ ...aapen, summen: 30000000n });
    expect(venterPaaSvar(s.u(), 'vederlag')).toBe(true);
  });

  it('SL-28: trekkes det siste kravet etter aksepten, er saken avsluttet', () => {
    const s = medEposten(vederlagskravet(300000));
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    expect(tilstanden(s)).toEqual(avsluttet);
  });

  it('SL-53: et eget varsel etter aksepten holder saken åpen når kravet trekkes', () => {
    const s = medEposten(varselet, vederlagskravet(300000));
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    expect(tilstanden(s)).toEqual(aapen);
  });

  it('SL-29: trekkes påberopelsen, faller kravet sendt etter aksepten bort', () => {
    const s = medEposten(vederlagskravet(300000));
    s.send('TE', { type: 'trekk', spor: 'forhold' });
    expect(tilstanden(s)).toEqual(avsluttet);
    expect(kravene(s, 'vederlag').staar).toEqual([]);
  });

  it('SL-30: er avslaget ikke godtatt, holder påberopelsen saken åpen når kravene trekkes', () => {
    const s = medAvslag();
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    s.send('TE', { type: 'trekk', spor: 'frist' });
    expect(tilstanden(s)).toEqual(aapen);
  });

  it('SL-31: et varsel sendt etter aksepten holder saken åpen, uten beløp i summene', () => {
    const s = medEposten(varselet);
    expect(varseletStaar(s.u(), 'vederlag')).toBe(true);
    expect(tilstanden(s)).toEqual(aapen);
  });

  it('SL-32: et varsel sendt før aksepten holder ikke saken åpen', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', varselet);
    s.send('BH', { type: 'brev', svar: [svaretPaaForholdet(s, 'avslaatt')] });
    s.send('TE', aksepten(s, 'forhold'));
    expect(tilstanden(s)).toEqual(avsluttet);
  });

  it('SL-33: et varsel fra løsningen sendes først når forholdet er påberopt på nytt', () => {
    const s = medGodtattAvslag();
    expect(s.avvist('TE', varselet)).toBe('FORHOLD_AVVIST');
    s.send('TE', PAABEROPELSE);
    s.send('TE', varselet);
    expect(tilstanden(s)).toEqual(aapen);
  });

  it('påberopelsen før aksepten står til dagen forholdet påberopes på nytt, og innsigelsen etter § 32.2 leses med den til da (OV-U144 punkt 3 og 4, OV-U146 punkt 2)', () => {
    const s = sakMedKrav();
    s.send('BH', { type: 'brev', svar: [svaretPaaForholdet(s, 'avslaatt', false)] });
    s.send('TE', aksepten(s, 'forhold'));
    enDagTil(s);
    const dagen = s.journal.at(-1)!.tidsstempel.slice(0, 10);
    enDagTil(s);
    const paaDagen = () =>
      innsigelseneFoer(sakenPaaDagen(s.u(), dagen), 'forhold').map((i) => i.hjemmel);
    expect(paaDagen(), 'forutsetning: før forholdet er påberopt på nytt').toEqual(['32.2']);
    s.send('TE', PAABEROPELSE);
    expect(paaDagen()).toEqual(['32.2']);
    expect(innsigelseneFoer(sakenNaa(s.u()), 'forhold'), 'nå').toEqual([]);
  });

  it('SL-34: et varsel sendt etter aksepten og lagt til, åpner saken med datoen det ble sendt', () => {
    const s = medGodtattAvslag(); // aksepten 6. oktober
    for (let i = 0; i < 2; i++) enDagTil(s);
    s.send('TE', varseletLagtTil);
    expect(tilstanden(s)).toEqual(aapen);
    const [varselet] = varsleneIVederlaget(s.u());
    expect(datoenDetBleSendt(s.u(), varselet)).toBe('2026-10-07');
  });

  it('SL-35, SL-36: godkjenningen åpner saken, og et nytt avslag avslutter den først når det godtas', () => {
    const s = medGodtattAvslag();
    paaNytt(s, 'godkjent');
    expect(tilstanden(s), 'SL-35').toEqual(aapen);
    paaNytt(s, 'avslaatt');
    expect(tilstanden(s), 'SL-36').toEqual(aapen);
    s.send('TE', aksepten(s, 'forhold'));
    expect(tilstanden(s), 'SL-36: det nye avslaget er godtatt').toEqual(avsluttet);
  });

  it('SL-37: et nytt avslag etter aksepten tas imot, og saken er fortsatt avsluttet', () => {
    const s = medGodtattAvslag();
    const godtatt = s.u().spor.forhold.sisteSvar!.id;
    paaNytt(s, 'avslaatt');
    expect(s.u().spor.forhold.sisteSvar!.id, 'svaret er tatt imot').not.toBe(godtatt);
    expect(tilstanden(s)).toEqual(avsluttet);
    s.send('TE', PAABEROPELSE);
    expect(kravene(s, 'forhold'), 'forholdet er påberopt på nytt').toMatchObject({
      staar: { length: 1 },
      bortfalt: { length: 1 },
    });
  });

  it('var det nye avslaget alt sendt da aksepten av det forrige ble lagt til, faller ingen krav bort (OV-U146 punkt 1)', () => {
    const s = medAvslag();
    const avslaget = s.u().spor.forhold.sisteSvar!.id;
    enDagTil(s);
    paaNytt(s, 'avslaatt');
    s.send('TE', lagtTil(aksepten(s, 'forhold', avslaget), 6));
    expect(s.u().bortfall).toEqual({});
    expect([s.u().forholdAvvist, avsluttetAvTe(s.u())]).toEqual([false, false]);
  });

  it('SL-38: godkjenningen av en trukket påberopelse holder ikke saken åpen', () => {
    const s = sak();
    s.send('TE', {
      ...PAABEROPELSE,
      innhold: { hovedkategori: 'svikt', underkategori: 'grunnforhold', ...KLAR_OVER },
    });
    const krav = s.u().spor.forhold.gjeldendeKrav!;
    const v = { resultat: 'godkjent' };
    const godkjenningen = regnUtSvar('forhold', v, { krav, paaberopelse: krav }, KJERNE.regler);
    s.send('BH', { type: 'brev', svar: [svar('forhold', krav.id, v, godkjenningen)] });
    s.send('TE', { type: 'trekk', spor: 'forhold' });
    expect(tilstanden(s)).toEqual(avsluttet);
  });

  it('SL-39: frafallet av pålegget åpner saken for krav uten en ny påberopelse', () => {
    const s = medGodtattAvslag();
    paaNytt(s, 'paalegg_frafalt');
    expect(tilstanden(s)).toEqual(aapen);
    s.send('TE', vederlagskravet(300000));
    expect(tilstanden(s)).toEqual({ ...aapen, summen: 30000000n });
  });
});

describe('trekket (OV-U144 punkt 2 og 3, OV-U123 punkt 3)', () => {
  it('SL-21: et trekk i en e-post er dokumentasjon, og påberopelsen står', () => {
    const s = sakMedKrav();
    enDagTil(s);
    s.rad('TE', {
      utsagn: [{ id: randomUUID(), art: 'trekk', gjelder: s.krav('forhold') }],
      opplysninger: [{ id: randomUUID(), hva: 'sendt', dato: '2026-10-05' }],
      ...SOM_BREV,
    });
    const u = s.u();
    expect(u.forstaatt, JSON.stringify(u.begrensninger)).toBe(true);
    expect(paaberopelsenErTrukket(u)).toBe(false);
    expect(u.bortfall).toEqual({});
  });

  it.each([
    ['sendt før trekket, er kravet registrert og falt bort (DT-08, SL-10)', 5, null],
    ['sendt etter trekket, må forholdet være påberopt på nytt først', 7, 'PAABEROPELSE_IKKE_SENDT'],
  ])('et krav lagt til etter trekket av påberopelsen: %s', (_navn, dag, regel) => {
    const s = sakMedKrav();
    enDagTil(s);
    s.send('TE', { type: 'trekk', spor: 'forhold' }); // 6. oktober
    for (let i = 0; i < 2; i++) enDagTil(s);
    const kravet = lagtTil(vederlagskravet(300000), dag);
    expect(s.avvist('TE', kravet)).toBe(regel);
    if (regel) return;
    s.send('TE', kravet);
    expect(s.u().utenVirkning).toEqual([]);
    expect(kravene(s, 'vederlag')).toMatchObject({ staar: [], bortfalt: { length: 2 } });
    expect(avsluttetAvTe(s.u())).toBe(true);
  });
});

describe('reglene for det som står, sammen med det som er falt bort', () => {
  it('etter trekket av fristkravet som svarte på en forespørsel, er det nok å sende et nytt krav (OV-U144 punkt 3)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2' });
    s.send('TE', FRISTKRAV);
    expect(s.u().spor.frist.foresporsler[0].svar, 'forutsetning').toBe(s.krav('frist'));
    s.send('TE', { type: 'trekk', spor: 'frist' });
    s.send('TE', utenFelt(FRISTKRAV, 'varsel'));
    expect(s.u().spor.frist.krav).toHaveLength(1);
  });

  it('innsigelsen mot varselet etter punkt 33.4 står når bare fristkravet er trukket (VS-U96 punkt 6 og 7)', () => {
    const s = sakMedKrav();
    const forSent = {
      frist_varsel_ok: false,
      spesifisert_krav_ok: true,
      vilkar_oppfylt: true,
      dager: 20,
    };
    s.send('BH', { type: 'brev', svar: [svaretPaaKravet(s, 'frist', forSent)] });
    const hjemlene = () => innsigelseneFoer(sakenNaa(s.u()), 'frist').map((i) => i.hjemmel);
    expect(hjemlene(), 'forutsetning').toEqual(['33.4']);
    s.send('TE', { type: 'trekk', spor: 'frist' });
    s.send('TE', utenFelt(FRISTKRAV, 'varsel'));
    expect(hjemlene()).toEqual(['33.4']);
    s.send('TE', { type: 'trekk', spor: 'forhold' });
    expect(hjemlene(), 'varselet er falt bort').toEqual([]);
  });

  describe('innsigelsen mot varselet for en kravpost når bare vederlagskravet er trukket og sendt på nytt', () => {
    const regningsarbeid = {
      post: { oppgjoersform: 'regningsarbeid' },
      varselet: { hjemmel: '34.4', arbeid: 'Graving' },
      vurdering: { aksepterer: true, varslet_i_tide: false },
    };
    const enhetspriser = {
      post: { oppgjoersform: 'enhetspriser', justert: true },
      varselet: { hjemmel: '34.3.3', arbeid: 'Graving' },
      vurdering: { aksepterer: true, varslet_i_tide: false, godtar_justering: true },
    };
    const kravet = (post: Data, varsel?: Data): Data => ({
      type: 'krav',
      spor: 'vederlag',
      innhold: {
        kravposter: [
          { betegnelse: 'P1', beskrivelse: 'Graving', ...post, ...(varsel ? { varsel } : {}) },
        ],
      },
    });
    const varselMed = (s: Sak, x: Data) => {
      s.send('TE', { type: 'send_varsel', varsler: [x] });
      return s.u().spor.vederlag.kravpostvarsler.at(-1)!.id;
    };
    const mot = (s: Sak) => {
      const post = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0].id;
      return innsigelseneFoer(sakenNaa(s.u()), 'vederlag').filter((i) => i.gjelder === post);
    };
    /** Kravet med P1, som viser til varselet, og innsigelsen mot det. */
    const medInnsigelsen = ({ post, varselet, vurdering }: typeof regningsarbeid) => {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      const varsel = varselMed(s, varselet);
      s.send('TE', kravet(post, { art: 'gitt', varsel }));
      const vurderinger = { kravposter: [{ gjelder: 'P1', ...vurdering }] };
      s.send('BH', { type: 'brev', svar: [svaretPaaKravet(s, 'vederlag', vurderinger)] });
      const [innsigelsen] = mot(s);
      expect(innsigelsen?.hjemmel, 'forutsetning').toBe(varselet.hjemmel);
      s.send('TE', { type: 'trekk', spor: 'vederlag' });
      return { s, varsel, innsigelsen, id: innsigelsen.gjelder };
    };

    it.each([
      ['34.4', regningsarbeid],
      ['34.3.3', enhetspriser],
    ])(
      'IV-31, punkt %s: den står når posten viser til det samme varselet, også i en ny versjon',
      (_h, x) => {
        const { s, varsel, innsigelsen, id } = medInnsigelsen(x);
        s.send('TE', kravet({ ...x.post, id }, { art: 'gitt', varsel }));
        const { hjemmel, dokument } = innsigelsen;
        expect(mot(s)).toMatchObject([{ hjemmel, dokument }]);
        s.send('TE', kravet({ ...x.post, beskrivelse: 'Graving ved porten' }));
        expect(mot(s), 'ny versjon').toMatchObject([{ hjemmel, dokument }]);
      }
    );

    it.each([
      ['34.4', regningsarbeid],
      ['34.3.3', enhetspriser],
    ])('IV-32, SL-49, punkt %s: den står ikke når kravet selv er varselet', (_h, x) => {
      const { s, id } = medInnsigelsen(x);
      s.send('TE', kravet({ ...x.post, id }, { art: 'kravet' }));
      expect(mot(s)).toEqual([]);
    });

    it('SL-49: den står ikke når posten viser til et annet varsel', () => {
      const { s, id } = medInnsigelsen(regningsarbeid);
      const nytt = varselMed(s, regningsarbeid.varselet);
      s.send('TE', kravet({ ...regningsarbeid.post, id }, { art: 'gitt', varsel: nytt }));
      expect(mot(s)).toEqual([]);
    });
  });

  it('en påberopelse sendt før aksepten og lagt til etter at saken er tatt opp igjen, er falt bort (OV-U143, OV-U144 punkt 3)', () => {
    const s = medGodtattAvslag(); // aksepten 6. oktober
    s.send('TE', PAABEROPELSE); // 7. oktober
    const ny = s.krav('forhold');
    s.send('TE', lagtTil(utenFelt(PAABEROPELSE, 'utdypning'), 4));
    const u = s.u();
    expect(u.forstaatt, JSON.stringify(u.begrensninger)).toBe(true);
    expect([...u.spor.forhold.krav, ...u.spor.forhold.kravUtenforRekken].map((k) => k.id)).toEqual([
      ny,
    ]);
  });

  it.each([
    ['trekket', (s: Sak) => s.send('TE', { type: 'trekk', spor: 'forhold' })],
    ['aksepten', (s: Sak) => s.send('TE', aksepten(s, 'forhold'))],
  ])(
    'datoen pålegget ble mottatt, oppgis på nytt når forholdet påberopes på nytt etter %s (OV-U144 punkt 3)',
    (_navn, avslutt) => {
      const s = medAvslag();
      const medDato = {
        ...PAABEROPELSE,
        innhold: { ...PAABEROPELSE.innhold, paalegg_mottatt: '2026-09-30' },
      };
      expect(s.avvist('TE', medDato), 'kontrollsak: en ny versjon').toBe('DATOEN_KAN_IKKE_ENDRES');
      avslutt(s);
      s.send('TE', medDato);
      expect(s.u().datoopplysninger.at(-1)?.dato).toBe('2026-09-30');
    }
  );
});

describe('visningen av det som er falt bort (OV-U144)', () => {
  it('et trukket fristkrav vises som trukket når varselet etter punkt 33.4 står, til et nytt krav er sendt (KA-U51 punkt 2)', () => {
    const s = sakMedKrav();
    expect(s.u().spor.frist.varsler['33.4'], 'forutsetning').toBeDefined();
    s.send('TE', { type: 'trekk', spor: 'frist' });
    const u = s.u();
    expect(u.spor.frist.varsler['33.4'], 'varselet står').toBeDefined();
    expect(erTrukket(u, 'frist')).toBe(true);
    expect(visning(u, KJERNE.regler).spor.frist.betegnelse).toBe('trukket');
    expect(varseletStaar(u, 'frist'), 'teller ikke som varslet uten krav (MM-U38)').toBe(false);
    expect(slikDenVises(u).spor.frist.varsler['33.4']).toBeDefined();
    s.send('TE', utenFelt(FRISTKRAV, 'varsel'));
    expect(visning(s.u(), KJERNE.regler).spor.frist.betegnelse).toBe('venter_paa_svar');
  });

  it('et trukket krav er ikke fulgt opp av det neste, også når det neste er trukket (OV-U144 punkt 3)', () => {
    const s = sak();
    const paaberop = (utdypning: string) => {
      s.send('TE', { ...PAABEROPELSE, utdypning });
      return s.u().spor.forhold.gjeldendeKrav!.dokument;
    };
    const foerste = paaberop('Pålegget om å flytte porten.');
    s.send('TE', { type: 'trekk', spor: 'forhold' });
    const andre = paaberop('Pålegget om å flytte porten.');
    const tredje = paaberop('Pålegget om å flytte porten og gjerdet.');
    s.send('TE', { type: 'trekk', spor: 'forhold' });
    const oppdatertI = (id: string) =>
      brevtraaden(s.u())
        .get(id)!
        .find((d) => d.art === 'krav')!.oppdatertI;
    expect([oppdatertI(foerste), oppdatertI(andre)]).toEqual([null, tredje]);
  });

  it('hvert varsel etter punkt 33.4 har fortsatt sporet når to av dem er falt bort (OV-U144 punkt 3 og 5)', () => {
    const s = sak();
    const varslene: string[] = [];
    for (let i = 0; i < 2; i++) {
      s.send('TE', PAABEROPELSE);
      s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
      varslene.push(s.u().spor.frist.varsler['33.4']!.id);
      s.send('TE', { type: 'trekk', spor: 'forhold' });
    }
    const sporet = elementenesSpor(s.u());
    expect(varslene.map((id) => sporet.get(id))).toEqual(['frist', 'frist']);
    expect(varseletMedId(s.u(), 'frist', varslene[0])?.id).toBe(varslene[0]);
  });

  it('svaret leses med påberopelsen det gjaldt, så et trekk gir ikke etiketten om at regelen er endret (MM-U50)', () => {
    const s = sakMedKrav();
    s.send('BH', { type: 'brev', svar: [svaretPaaForholdet(s, 'avslaatt', false)] });
    const etiketter = () => visning(s.u(), KJERNE.regler).spor.forhold.etiketter;
    expect(etiketter(), 'kontrollsak').not.toContain('regel_endret_etter_brevet');
    s.send('TE', { type: 'trekk', spor: 'forhold' });
    expect(etiketter()).not.toContain('regel_endret_etter_brevet');
  });
});

describe('et brev kontrolleres mot det som sto da det ble sendt (OV-U144 punkt 4)', () => {
  const forstaatt = (s: Sak) => {
    const u = s.u();
    expect(u.begrensninger).toEqual([]);
    expect(u.forstaatt).toBe(true);
    return u;
  };

  it('kravet viser til et varsel som falt bort da aksepten ble lagt til senere', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE); // 2. oktober
    s.send('BH', { type: 'brev', svar: [svaretPaaForholdet(s, 'avslaatt')] });
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.4', arbeid: 'Graving' }] }); // 4.
    const [varselet] = s.u().spor.vederlag.kravpostvarsler;
    s.send('TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: {
        kravposter: [
          {
            betegnelse: 'P1',
            beskrivelse: 'Graving',
            oppgjoersform: 'regningsarbeid',
            varsel: { art: 'gitt', varsel: varselet.id },
          },
        ],
      },
    }); // 5.
    const nytt = s.krav('vederlag');
    s.send('TE', lagtTil(aksepten(s, 'forhold'), 4));
    const u = forstaatt(s);
    expect(u.bortfall[varselet.id]).toMatchObject({ art: 'aksept' });
    expect(kravene(s, 'vederlag').staar).toEqual([nytt]);
    expect(varsleneIVederlaget(u).map((v) => v.id)).toContain(varselet.id);
    expect(kravposteneSomVarsler(u, nytt), 'kravet er ikke selv varselet').toEqual([]);
    expect(handlinger(u, 'BH')).toContain('svare:vederlag');
    s.send('BH', {
      type: 'brev',
      svar: [
        svaretPaaKravet(s, 'vederlag', {
          kravposter: [{ gjelder: 'P1', aksepterer: true, varslet_i_tide: false }],
        }),
      ],
    });
    forstaatt(s);
  });

  it('forløp D i #3294: byggherren må ta stilling til innsigelsen i svaret bare på varselet for kravet som viser til det, også når aksepten legges til senere (VS-U137 punkt 5 og 6, E6)', () => {
    const { s, varsler } = medVarsler('34.4'); // 3. oktober
    const [varsel] = varsler;
    s.send('BH', { type: 'brev', svar: [svaretPaaForholdet(s, 'avslaatt')] }); // 4.
    const { event_id: dokument } = s.send('BH', svaretPaaVarselet('34.4', varsel, 'for sent')); // 5.
    enDagTil(s);
    s.send('TE', kravet('34.4', [{ varsel }])); // 7.
    const [post] = idene(s);
    const forKravposten = () => {
      const p = sakenNaa(s.u());
      const [staar, maa] = [
        innsigelseneFoer(p, 'vederlag'),
        uavklarteInnsigelser(p, 'vederlag'),
      ].map((alle) => alle.filter((i) => i.gjelder === post).map((i) => i.dokument));
      return { staar, maa };
    };
    const maaTaStilling = { staar: [], maa: [dokument] };
    expect(forKravposten(), 'før aksepten').toEqual(maaTaStilling);
    s.send('TE', lagtTil(aksepten(s, 'forhold'), 6));
    expect(forstaatt(s).bortfall[varsel], 'forutsetning').toMatchObject({ art: 'aksept' });
    expect(forKravposten()).toEqual(maaTaStilling);
  });

  it('forespørselen etter punkt 33.6.2 faller bort med påberopelsen, så et nytt fristkrav svarer ikke på den', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2' });
    s.send('TE', { type: 'trekk', spor: 'forhold' });
    s.send('TE', PAABEROPELSE);
    s.send('TE', FRISTKRAV);
    const u = forstaatt(s);
    expect(u.spor.frist.gjeldendeKrav?.gjelder).toBeUndefined();
    expect([u.spor.frist.foresporsler.length, u.bortfalt.frist.foresporsler.length]).toEqual([
      0, 1,
    ]);
  });

  it('varselet etter punkt 33.4 gis på nytt når saken er tatt opp igjen', () => {
    const varsel = { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] };
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', varsel);
    expect(s.avvist('TE', varsel), 'kontrollsak: før trekket').not.toBeNull();
    s.send('TE', { type: 'trekk', spor: 'forhold' });
    s.send('TE', PAABEROPELSE);
    s.send('TE', varsel);
    expect(forstaatt(s).spor.frist.varsler['33.4']).toBeDefined();
  });
});

describe('et nytt krav leses uten det som er falt bort (OV-U144 punkt 3)', () => {
  const trekket = { type: 'trekk', spor: 'vederlag' };
  const forstaatt = (s: Sak) => expect(s.u().begrensninger).toEqual([]);
  const saerskilt = (rest: Data = {}): Data => ({
    type: 'krav',
    spor: 'vederlag',
    innhold: { saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep: 40000, ...rest } } },
  });

  it.each([
    [
      'vederlag',
      {
        type: 'krav',
        spor: 'vederlag',
        innhold: { kravposter: [{ beskrivelse: 'Graving', oppgjoersform: 'regningsarbeid' }] },
      },
    ],
    ['frist', utenFelt(FRISTKRAV, 'varsel')],
  ] as const)(
    'byggherren svarer bare på varselet i kravet om %s som er sendt på nytt (VS-U96 punkt 33 og 38)',
    (spor, krav) => {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      const vurderingen = (k: Krav): Data =>
        spor === 'frist'
          ? { varslet_i_tide: false }
          : { kravposter: kravposterI(k).map((p) => ({ gjelder: p.id, varslet_i_tide: false })) };
      const svarBarePaaVarselet = () => {
        const { gjeldendeKrav } = s.u().spor[spor];
        s.send('BH', {
          type: 'brev',
          svar: [
            {
              ...svar(spor, gjeldendeKrav!.id, vurderingen(gjeldendeKrav!), {}, null),
              bare_varselet: true,
            },
          ],
        });
      };
      s.send('TE', krav);
      svarBarePaaVarselet();
      s.send('TE', { type: 'trekk', spor });
      s.send('TE', krav);
      svarBarePaaVarselet();
      forstaatt(s);
      expect(s.u().spor[spor].svarPaaVarsler).toHaveLength(1);
    }
  );

  it('datoen for når utgiftene ble kjent, står i det første kravet som ikke er falt bort (VS-U86 punkt 14)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', saerskilt());
    s.send('TE', trekket);
    s.send('TE', saerskilt({ klar_over_utgiftene: '2026-09-28' }));
    forstaatt(s);
    expect(s.u().kunnskapsdatoer.at(-1)?.dato).toBe('2026-09-28');
  });

  it('SL-10: et krav med datoen for når utgiftene ble kjent, sendt før trekket og lagt til etterpå, registreres og er falt bort', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE); // 2. oktober
    enDagTil(s);
    enDagTil(s);
    s.send('TE', vederlagskravet(1000));
    s.send('TE', trekket);
    const krav = saerskilt({ klar_over_utgiftene: '2026-09-28' });
    s.send('TE', lagtTil(krav, 3));
    forstaatt(s);
    expect([kravene(s, 'vederlag').staar.length, kravene(s, 'vederlag').bortfalt.length]).toEqual([
      0, 2,
    ]);
  });

  it('et trukket krav er ikke subsidiært når byggherren godkjente den nye påberopelsen (GR-U1)', () => {
    const s = medGodtattAvslag();
    s.send('TE', PAABEROPELSE);
    s.send('BH', { type: 'brev', svar: [svaretPaaForholdet(s, 'godkjent')] });
    s.send('TE', vederlagskravet(80000));
    const [post] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
    const vurderingen = {
      kravposter: [{ gjelder: post.id, vurdering: 'godkjent', aksepterer: true }],
    };
    s.send('BH', { type: 'brev', svar: [svaretPaaKravet(s, 'vederlag', vurderingen)] });
    expect(s.u().spor.vederlag.subsidiaer, 'forutsetning').toEqual([]);
    s.send('TE', trekket);
    expect(s.u().bortfalt.vederlag.subsidiaer).toEqual([]);
  });

  it('SL-34: varselet etter punkt 32.2 sendt etter aksepten legges til, og bare ett', () => {
    const s = medGodtattAvslag();
    const dag = Number(s.journal.at(-1)!.tidsstempel.slice(8, 10)) + 1;
    enDagTil(s);
    enDagTil(s);
    enDagTil(s);
    const varselet = (d: number) => lagtTil({ type: 'varsel', varsler: [{ hjemmel: '32.2' }] }, d);
    const tilbys = () =>
      tilbudteLagtTil(s.u(), 'TE', `2026-10-0${dag + 1}`, 'TE', KJERNE.regler).some(
        (h) => h.type === 'varsle' && h.hjemmel === '32.2'
      );
    expect(tilbys(), 'før varselet').toBe(true);
    expect(avsluttetAvTe(s.u()), 'før varselet').toBe(true);
    s.send('TE', varselet(dag));
    forstaatt(s);
    expect([avsluttetAvTe(s.u()), kanInngaaIEo(s.u())], 'saken er åpen (OV-U147)').toEqual([
      false,
      true,
    ]);
    expect(tilbys(), 'etter varselet').toBe(false);
    expect(
      s.avvist('TE', vederlagskravet(300000)),
      'forholdet må fortsatt påberopes på nytt (OV-U144 punkt 3)'
    ).toBe('FORHOLD_AVVIST');
    expect(datoenDetBleSendt(s.u(), s.u().spor.forhold.varsler['32.2']!)).toBe(
      `2026-10-${String(dag).padStart(2, '0')}`
    );
    expect(s.avvisning('TE', varselet(dag + 1))).toMatchObject({ regel: 'VARSEL_REGISTRERT' });
  });
});

describe('svaret er subsidiært når påberopelsen det ble regnet mot, er falt bort (GR-U34 punkt 12 og 14, #3450)', () => {
  const tiDager = {
    frist_varsel_ok: true,
    spesifisert_krav_ok: true,
    vilkar_oppfylt: true,
    dager: 10,
  };

  /**
   * Avslaget 5. oktober er godtatt 6. oktober. Kravene er sendt på nytt etter det, og byggherren
   * svarer på dem subsidiært. Så påberopes forholdet på nytt.
   */
  function paaberoptEtterSvaret(iTide = true, fristen: Data = tiDager): Sak {
    const s = sakMedKrav();
    s.send('BH', { type: 'brev', svar: [svaretPaaForholdet(s, 'avslaatt', iTide)] });
    enDagTil(s);
    s.send('TE', vederlagskravet(300000));
    s.send('TE', utenFelt(FRISTKRAV, 'varsel'));
    s.send('TE', lagtTil(aksepten(s, 'forhold'), 6));
    // SL-03: kravene er sendt etter aksepten, så de står når den legges til.
    for (const n of KRAVSPOR)
      expect(s.u().spor[n].gjeldendeKrav, `${n} står etter aksepten`).not.toBeNull();
    s.send('BH', {
      type: 'brev',
      svar: [
        svaretPaaKravet(s, 'vederlag', VEDERLAG_DELVIS[0]),
        svaretPaaKravet(s, 'frist', fristen),
      ],
    });
    for (const n of KRAVSPOR)
      expect(s.u().spor[n].gjeldendeSvar!.beslutningsgrunnlag.linje, 'forutsetning').toContain(
        'subsidiært'
      );
    s.send('TE', PAABEROPELSE);
    expect(s.u().bortfalt.forhold.krav, 'forutsetning').toHaveLength(1);
    return s;
  }
  const grunnene = (s: Sak) => KRAVSPOR.map((n) => s.u().spor[n].subsidiaer);
  const besvar = (s: Sak, resultat: 'avslaatt' | 'godkjent', iTide = true) =>
    s.send('BH', { type: 'brev', svar: [svaretPaaForholdet(s, resultat, iTide)] });

  it.each([
    ['avslått', true, ['avslaatt']],
    ['avslått, og varselet kom for sent', false, ['prekludert', 'avslaatt']],
  ] as const)(
    'mens den nye påberopelsen venter på svar: forholdet var %s',
    (_navn, iTide, ventet) => {
      const s = paaberoptEtterSvaret(iTide);
      expect(grunnene(s)).toEqual([ventet, ventet]);
      const vist = visning(s.u(), KJERNE.regler).spor;
      for (const n of KRAVSPOR) expect(vist[n].etiketter, n).toContain('subsidiaert');
    }
  );

  it('avslår byggherren den nye påberopelsen, er svaret fortsatt subsidiært, også mens en ny versjon venter på svar', () => {
    const s = paaberoptEtterSvaret(false);
    besvar(s, 'avslaatt');
    expect(grunnene(s)).toEqual([['avslaatt'], ['avslaatt']]);
    s.send('TE', PAABEROPELSE);
    expect(grunnene(s), 'etter avslaget som sist gjaldt').toEqual([['avslaatt'], ['avslaatt']]);
  });

  it('godkjenner byggherren den nye påberopelsen, er svaret ikke subsidiært, heller ikke mens en ny versjon venter på svar', () => {
    const s = paaberoptEtterSvaret();
    besvar(s, 'godkjent');
    expect(grunnene(s)).toEqual([[], []]);
    s.send('TE', PAABEROPELSE);
    expect(grunnene(s)).toEqual([[], []]);
    expect(visning(s.u(), KJERNE.regler).spor.vederlag.etiketter).not.toContain('subsidiaert');
  });

  it.each([
    ['avslaatt', 'godkjent', []],
    [null, 'avslaatt', ['avslaatt']],
  ] as const)(
    'svarer byggherren på forholdet etter svaret på kravet, følger svaret det også mens en ny versjon venter på svar (GR-U34 punkt 12): %s, så %s',
    (foerst, etterpaa, ventet) => {
      const s = sakMedKrav();
      if (foerst) besvar(s, foerst);
      s.send('BH', { type: 'brev', svar: [svaretPaaKravet(s, 'vederlag', VEDERLAG_DELVIS[0])] });
      const erstatter = s.u().spor.forhold.gjeldendeSvar?.id;
      if (erstatter)
        s.send('BH', { type: 'revisjon', erstatter, svar: svaretPaaForholdet(s, etterpaa) });
      else besvar(s, etterpaa);
      s.send('TE', PAABEROPELSE);
      expect(s.u().spor.vederlag.subsidiaer).toEqual(ventet);
    }
  );

  it('et krav uten svar er ikke subsidiært til svaret på en tidligere versjon av den nye påberopelsen (GR-U34 punkt 14)', () => {
    const s = medGodtattAvslag();
    s.send('TE', PAABEROPELSE);
    besvar(s, 'avslaatt');
    s.send('TE', PAABEROPELSE);
    s.send('TE', vederlagskravet(50000));
    expect(s.u().spor.vederlag.subsidiaer).toEqual([]);
  });

  it('kommer avslaget i saken etter svaret på kravet, er svaret subsidiært også etter den nye påberopelsen', () => {
    const s = sakMedKrav();
    for (let i = 0; i < 3; i++) enDagTil(s);
    s.send('TE', vederlagskravet(300000)); // 8. oktober
    s.send('BH', { type: 'brev', svar: [svaretPaaKravet(s, 'vederlag', VEDERLAG_DELVIS[0])] });
    const avslaget = utenFelt(svaretPaaForholdet(s, 'avslaatt'), 'utdypninger');
    s.send('BH', lagtTil({ type: 'brev', svar: [avslaget] }, 5));
    s.send('TE', lagtTil(aksepten(s, 'forhold'), 6));
    s.send('TE', PAABEROPELSE);
    expect(s.u().bortfalt.forhold.krav, 'forutsetning').toHaveLength(1);
    expect(s.u().spor.vederlag.subsidiaer).toEqual(['avslaatt']);
  });

  it('har byggherren endret avslaget etter svaret på kravet, gjelder grunnene i det siste avslaget', () => {
    const s = sakMedKrav();
    s.send('BH', { type: 'brev', svar: [svaretPaaForholdet(s, 'avslaatt', false)] });
    enDagTil(s);
    s.send('TE', vederlagskravet(300000));
    s.send('BH', { type: 'brev', svar: [svaretPaaKravet(s, 'vederlag', VEDERLAG_DELVIS[0])] });
    s.send('TE', lagtTil(aksepten(s, 'forhold'), 6));
    const erstatter = s.u().spor.forhold.gjeldendeSvar!.id;
    s.send('BH', { type: 'revisjon', erstatter, svar: svaretPaaForholdet(s, 'avslaatt') });
    s.send('TE', PAABEROPELSE);
    expect(s.u().spor.vederlag.subsidiaer).toEqual(['avslaatt']);
  });

  it('trekkes kravet etter at byggherren har godkjent den nye påberopelsen, er svaret fortsatt ikke subsidiært', () => {
    const s = paaberoptEtterSvaret();
    besvar(s, 'godkjent');
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    expect(s.u().bortfalt.vederlag.subsidiaer).toEqual([]);
    expect(visning(s.u(), KJERNE.regler).spor.vederlag.etiketter).not.toContain('subsidiaert');
  });

  it.each([
    ['er godkjent', true],
    ['venter på svar', false],
  ])(
    'et nytt krav trukket uten svar er ikke subsidiært etter svaret på et krav trukket før det, når den nye påberopelsen %s',
    (_navn, godkjent) => {
      const s = sakMedKrav();
      const svarene = [
        svaretPaaForholdet(s, 'avslaatt'),
        svaretPaaKravet(s, 'vederlag', VEDERLAG_DELVIS[0]),
      ];
      s.send('BH', { type: 'brev', svar: svarene });
      s.send('TE', { type: 'trekk', spor: 'vederlag' });
      expect(s.u().bortfalt.vederlag.subsidiaer, 'kontrollsak').toEqual(['avslaatt']);
      s.send('TE', PAABEROPELSE);
      if (godkjent) besvar(s, 'godkjent');
      s.send('TE', vederlagskravet(300000));
      s.send('TE', { type: 'trekk', spor: 'vederlag' });
      expect(s.u().bortfalt.vederlag.krav, 'forutsetning').toHaveLength(2);
      expect(s.u().bortfalt.vederlag.subsidiaer).toEqual([]);
    }
  );

  it.each(['dagen etter aksepten', 'samme dag som aksepten', 'før aksepten er lagt til'])(
    'et krav som falt bort med avslaget, følger ikke svaret på påberopelsen sendt %s',
    (naar) => {
      const s = sakMedKrav();
      const svarene = [
        svaretPaaForholdet(s, 'avslaatt'),
        svaretPaaKravet(s, 'vederlag', VEDERLAG_DELVIS[0]),
      ];
      s.send('BH', { type: 'brev', svar: svarene }); // 5. oktober
      const aksept = aksepten(s, 'forhold');
      if (naar === 'før aksepten er lagt til') {
        enDagTil(s);
        s.send('TE', PAABEROPELSE); // 7. oktober
        s.send('TE', lagtTil(aksept, 6));
      } else {
        s.send('TE', aksept, naar === 'samme dag som aksepten');
        s.send('TE', PAABEROPELSE);
      }
      besvar(s, 'godkjent', false);
      expect(s.u().bortfalt.vederlag.gjeldendeSvar, 'forutsetning').not.toBeNull();
      expect(s.u().spor.forhold.krav, 'forutsetning').toHaveLength(1);
      expect(s.u().bortfalt.vederlag.subsidiaer).toEqual(['avslaatt']);
    }
  );

  it('forsering kan velges fordi forholdet er avslått, til byggherren godkjenner den nye påberopelsen (FO-U10 punkt 1)', () => {
    // Alle dagene er godkjent i begge lagene, så bare avslaget på forholdet avslår dager prinsipalt.
    const s = paaberoptEtterSvaret(true, {
      frist_varsel_ok: true,
      spesifisert_krav_ok: false,
      vilkar_oppfylt: true,
      dager_maatte_forstaa: 20,
      dager: 20,
    });
    expect(forseringKanVelges(s.u())).toBe(true);
    besvar(s, 'godkjent');
    expect(forseringKanVelges(s.u()), 'kontrollsak').toBe(false);
  });

  it('aksepten sier at totalentreprenøren ikke er enig i standpunktet til forholdet, til det er godkjent (LV-U84 punkt 17)', () => {
    const forbeholdet = 'men ikke i byggherrens standpunkt til forholdet';
    const s = paaberoptEtterSvaret();
    expect(JSON.stringify(s.send('TE', aksepten(s, 'frist')))).toContain(forbeholdet);
    besvar(s, 'godkjent');
    expect(JSON.stringify(s.send('TE', aksepten(s, 'vederlag'))), 'kontrollsak').not.toContain(
      forbeholdet
    );
  });
});
