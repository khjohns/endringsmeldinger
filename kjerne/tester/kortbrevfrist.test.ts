/**
 * NS 8407 punkt 33.4, VS-U163 nr. 2 og 3, VS-U146 nr. 10, 11 og 17,
 * OV-U150 nr. 1 og 3, MM-U60 nr. 1 og 2. Henvisningen i FM-28 gjelder ett fristkrav.
 */
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { handlinger, tilbudte } from '../kommandoer/handlinger.ts';
import { utledJournal } from '../kommandoer/skriving.ts';
import { fristvarslerHenvisningenKanVelge } from '../innganger/varselvalget.ts';
import { kravendringen } from '../utledning/kravendring.ts';
import { varsleneForFristkravet } from '../utledning/varslene.ts';
import { KJERNE } from '../versjon.ts';
import { type Data, FRIST_FULLT, FRISTKRAV, svar, vederlagskrav } from './brevsak.ts';
import { SOM_BREV } from './brevet.ts';
import { dokument, FAST, paaberopt, type Sak, tekst } from './omleggingsforloep.ts';

const tredje = '2026-09-03';
const fjerde = '2026-09-04';
type Valg = ReturnType<typeof dokument>;
const visTil = (...til: Valg[]) => ({ type: 'viser_til_varsel', spor: 'frist', til });
const rett = (v: Valg, til: string) => ({ type: 'retting_av_varseldato', varsel: v.varsel, til });
const kilden = (v: Valg) => ({
  id: v.varsel,
  hjemmel: '33.4',
  henvisning: { dokument: v.dokument, dato: v.dato },
});

function kilder(s: Sak) {
  const u = s.u();
  expect(u.begrensninger).toEqual([]);
  return varsleneForFristkravet(u, u.spor.frist.gjeldendeKrav!);
}

function innsigelse(s: Sak) {
  const forrige = s.u().spor.frist.gjeldendeSvar;
  const nytt = svar(
    'frist',
    s.krav('frist'),
    { ...FRIST_FULLT[0], frist_varsel_ok: false },
    { resultat: 'avslaatt', godkjent_dager: 0 }
  );
  return s.send(
    'BH',
    forrige
      ? { type: 'revisjon', erstatter: forrige.id, svar: nytt }
      : { type: 'brev', svar: [nytt] }
  );
}

function kanGodtas(s: Sak, id: string) {
  expect(s.u().spor.frist.gjeldendeSvar?.id).toBe(id);
  expect(
    s.avvist('TE', { type: 'aksept', spor: 'frist', svar: id, regelversjon: KJERNE.regler.versjon })
  ).toBeNull();
}

function medKrav(henvisning: boolean) {
  const s = paaberopt();
  const v = dokument(s, '33.4', tredje);
  const brev = s.send(
    'TE',
    henvisning ? { ...FRISTKRAV, innhold: { ...FRISTKRAV.innhold, viser_til: [v] } } : FRISTKRAV
  );
  expect(tekst(brev)).toContain('20 dager');
  expect(brev.tidsstempel.slice(0, 10)).toBe('2026-10-04');
  return { s, v, krav: s.krav('frist'), brev };
}

describe('retting av datoen på varselet i dokumentet', () => {
  it.each([true, false])('TE retter 3. til 4. september. Retting før første svar: %s', (foer) => {
    const { s, v, brev } = medKrav(true);
    const gammeltKrav = structuredClone(brev);
    expect(tekst(brev)).toContain(
      'Totalentreprenøren opplyser at krav om fristforlengelse ble varslet i totalentreprenørens brev av 3. september 2026 (punkt 33.4).'
    );
    if (foer) s.send('TE', rett(v, fjerde));
    const svarbrev = innsigelse(s);
    const gammeltSvar = structuredClone(svarbrev);
    const id = s.u().spor.frist.gjeldendeSvar!.id;
    const dag = foer ? 4 : 3;
    expect(tekst(svarbrev)).toContain(
      `Byggherren gjør gjeldende at varselet i totalentreprenørens brev av ${dag}. september 2026 kom for sent.`
    );
    s.send('TE', rett(v, foer ? tredje : fjerde));
    const dato = foer ? tredje : fjerde;
    expect(kilder(s)).toEqual([kilden({ ...v, dato })]);
    kanGodtas(s, id);
    const revisjon = innsigelse(s);
    expect(tekst(revisjon)).toContain(
      `totalentreprenørens brev av ${foer ? 3 : 4}. september 2026`
    );
    expect(s.journal.find((r) => r.event_id === brev.event_id)).toEqual(gammeltKrav);
    expect(s.journal.find((r) => r.event_id === svarbrev.event_id)).toEqual(gammeltSvar);
    expect(s.u().forstaatt).toBe(true);
  });
});

describe('et kort brev om varselet etter punkt 33.4', () => {
  it('utvider grunnlaget for neste svar, mens det sendte svaret fortsatt kan godtas', () => {
    const { s, v, krav, brev } = medKrav(false);
    const eget = {
      id: krav,
      hjemmel: '33.4',
      henvisning: { hendelse: brev.event_id, dato: '2026-10-04' },
    };
    expect(kilder(s)).toEqual([eget]);
    const svarbrev = innsigelse(s);
    expect(tekst(svarbrev)).not.toContain('3. september 2026');
    const foer = structuredClone(s.journal);
    const id = s.u().spor.frist.gjeldendeSvar!.id;
    kanGodtas(s, id);
    const kort = s.send('TE', visTil(v));
    expect(kort.data.utsagn).toMatchObject([
      { art: 'viser_til_varsel', gjelder: krav, til: [kilden(v)] },
    ]);
    expect(kort.data.dokumentasjon).toEqual(
      foer.find((r) => r.event_id === v.dokument)!.data.dokumentasjon
    );
    expect(tekst(kort)).toContain('3. september 2026');
    expect(tekst(kort)).toContain('33.4');
    expect(s.krav('frist')).toBe(krav);
    expect(kilder(s)).toHaveLength(2);
    expect(kilder(s)).toEqual(expect.arrayContaining([eget, kilden(v)]));
    kanGodtas(s, id);
    expect(s.avvist('TE', visTil(v))).toBe('SAMME_VARSEL');
    const nytt = innsigelse(s);
    expect(tekst(nytt)).toContain('3. september 2026');
    expect(tekst(nytt)).toContain('4. oktober 2026');
    expect(s.journal.slice(0, foer.length)).toEqual(foer);
  });

  it('bare TE kan vise til varselet når fristkravet står', () => {
    const s = paaberopt();
    const v = dokument(s, '33.4', tredje);
    expect(s.avvist('TE', visTil(v))).toBe('INGEN_KRAV');
    s.send('TE', FRISTKRAV);
    expect(s.avvist('BH', visTil(v))).toBe('FEIL_PART');
    expect(s.avvist('TE', visTil(v))).toBeNull();
  });

  it.each([
    ['ukjent punkt', 'UKJENT_VARSEL'],
    ['dobbelt valg', 'SAMME_VARSEL'],
    ['senere dato enn kravet', 'VARSEL_ETTER_KRAVET'],
  ])('avviser %s uten å endre journalen', (_, regel) => {
    const { s, v } = medKrav(false);
    const valg = { ...v, dato: '2026-10-04' };
    const feil =
      regel === 'UKJENT_VARSEL'
        ? visTil({ ...valg, varsel: randomUUID() })
        : regel === 'SAMME_VARSEL'
          ? visTil(valg, valg)
          : visTil({ ...valg, dato: '2026-10-05' });
    const foer = structuredClone(s.journal);
    expect(s.avvist('TE', feil)).toBe(regel);
    expect(s.journal).toEqual(foer);
    s.send('TE', visTil(valg));
    expect(kilder(s)).toContainEqual(kilden(valg));
  });
});

describe('grunnlaget før og etter kortbrevet (VS-U163 nr. 2, MM-U60 nr. 1 og 2)', () => {
  it('skiller handlingene og dokumentpunktene etter spor og binder en felles fil én gang', () => {
    const s = paaberopt();
    const punkt = { avsender: 'TE', art: 'varsel', spor: 'frist', hjemmel: '33.4' };
    const d = s.send('TE', {
      type: 'registrert_brev',
      innhold: [punkt, punkt, { ...punkt, avsender: 'BH' }],
      sendt: tredje,
      ...SOM_BREV,
      dokumentasjon: [randomUUID()],
    });
    expect(d.event_type).toBe('dokument_lagt_til');
    const valg = (d.data.innhold as { varsel_id: string }[]).map((p) => ({
      varsel: p.varsel_id,
      dokument: d.event_id,
      dato: tredje,
    }));
    const vederlag = dokument(s, '34.1.2', tredje);
    const handling = 'vise_til_varsel:frist';
    expect(handlinger(s.u(), 'TE')).not.toContain(handling);
    expect(fristvarslerHenvisningenKanVelge(s.u())).toEqual([]);
    s.send('TE', vederlagskrav([FAST]));
    const kravbrev = s.send('TE', FRISTKRAV);
    expect(handlinger(s.u(), 'BH')).not.toContain(handling);
    expect(handlinger(s.u(), 'TE')).toEqual(expect.arrayContaining([handling, 'vise_til_varsel']));
    expect(fristvarslerHenvisningenKanVelge(s.u())).toMatchObject(
      [valg[0], valg[1], vederlag].map((v) => ({
        valg: v,
        fastDato: false,
        senest: kravbrev.tidsstempel.slice(0, 10),
      }))
    );
    expect(s.avvist('TE', visTil(vederlag))).toBeNull();
    expect(s.avvist('TE', visTil({ ...vederlag, varsel: randomUUID() }))).toBe('UKJENT_VARSEL');
    expect(s.avvist('TE', visTil(valg[2]))).toBe('UKJENT_VARSEL');
    const kort = s.send('TE', visTil(valg[0], valg[1]));
    expect(kort.data.dokumentasjon).toEqual(d.data.dokumentasjon);
    expect(fristvarslerHenvisningenKanVelge(s.u()).map((x) => x.valg)).toEqual([vederlag]);
    expect(tilbudte(s.u(), 'TE')).toContainEqual(
      expect.objectContaining({
        type: 'rette_varseldato',
        gjelder: valg[0].varsel,
        spor: 'frist',
      })
    );
    expect(handlinger(s.u(), 'BH')).not.toContain('svare:' + valg[0].varsel);
    expect(
      s.avvist('BH', {
        type: 'brev',
        svar: [svar('frist', valg[0].varsel, { varslet_i_tide: false }, {}, null)],
      })
    ).toBe('KRAVET_BYGGER_PAA_VARSELET');
    s.send('TE', { type: 'viser_til_varsel', til: [vederlag] });
    expect(kilder(s).map((v) => v.id)).toEqual([s.krav('frist'), valg[0].varsel, valg[1].varsel]);
  });

  it('stopper ventende svar ved henvisning og ved retting, også når datoen rettes tilbake (GFK-U53)', () => {
    const { s, v, krav } = medKrav(false);
    const utkast = svar('frist', krav, ...FRIST_FULLT);
    const leggFram = () => {
      expect(s.avvist('BH', { type: 'brev', svar: [utkast] })).toBeNull();
      const versjon = s.u().versjon;
      return () => kravendringen(s.u(), versjon, [{ ...utkast, spor: 'frist' }]);
    };
    const vedKravet = leggFram();
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    expect(vedKravet()).toBeNull();
    s.send('TE', visTil(v));
    expect(vedKravet()).toEqual({ spor: 'frist', varsel: false, hva: 'endret' });
    const vedBrevet = leggFram();
    s.send('TE', rett(v, fjerde));
    s.send('TE', rett(v, tredje));
    expect(vedBrevet()).toEqual({ spor: 'frist', varsel: false, hva: 'ny_dato' });
  });

  it('leser hvert svar ved sin plass i journalen, også med flere brev samme dag', () => {
    const { s, v, krav } = medKrav(false);
    const a = dokument(s, '33.4', '2026-09-01');
    s.send('TE', visTil(v), true);
    innsigelse(s);
    const foerste = s.u().spor.frist.gjeldendeSvar!.id;
    const da = s.u().varsleneVedSvaret[foerste];
    expect(da).toContainEqual(
      expect.objectContaining({ varsel: v.varsel, sendt: tredje, kilde: 'dokument' })
    );
    s.send('TE', visTil(a), true);
    s.send('TE', rett(v, fjerde), true);
    kanGodtas(s, foerste);
    const revisjon = innsigelse(s);
    const u = s.u();
    expect(u.varsleneVedSvaret[foerste]).toEqual(da);
    const naa = u.varsleneVedSvaret[u.spor.frist.gjeldendeSvar!.id];
    expect(naa.filter((x) => x.hjemmel === '33.4').map((x) => x.varsel)).toEqual([
      krav,
      v.varsel,
      a.varsel,
    ]);
    expect(naa).toContainEqual(expect.objectContaining({ varsel: v.varsel, sendt: fjerde }));
    const p = (revisjon.data.svar as { standpunkter: Data[] }[])[0].standpunkter.find(
      (x) => x.hjemmel === '33.4'
    )!;
    expect(p.gjelder).toBe(a.varsel);
    p.mot_varslene = [krav, a.varsel];
    expect(s.u().forstaatt).toBe(false);
  });

  it('gjelder ett krav, med fast dato ved ny bruk og en øvre grense fra det første kravet', () => {
    const { s, v, krav } = medKrav(false);
    s.send('TE', visTil(v));
    s.send('TE', rett(v, fjerde));
    s.send('TE', { ...FRISTKRAV, innhold: { frister: [{ navn: 'Sluttfristen', dager: 21 }] } });
    expect(kilder(s).map((x) => x.id)).toEqual([krav]);
    expect(fristvarslerHenvisningenKanVelge(s.u())).toMatchObject([
      { valg: { ...v, dato: fjerde }, fastDato: true },
    ]);
    expect(s.avvist('TE', visTil(v))).toBe('VARSELDATOEN_KAN_IKKE_ENDRES');
    s.send('TE', visTil({ ...v, dato: fjerde }));
    expect(s.avvist('TE', rett(v, '2026-10-05'))).toBe('VARSEL_ETTER_KRAVET');
    expect(kilder(s)).toContainEqual(kilden({ ...v, dato: fjerde }));
    const [kort] = s.journal.at(-1)!.data.utsagn as { gjelder: string }[];
    kort.gjelder = krav;
    expect(s.u().forstaatt).toBe(false);
  });

  it('kan ikke bruke et rettet dokument for første gang, men beholder en oppgitt dato (OV-U150 nr. 2)', () => {
    const { s, v } = medKrav(false);
    const annet = dokument(s, '33.4', fjerde);
    s.send('TE', visTil(v));
    for (const valg of [v, annet]) s.send('TE', { type: 'ikke_i_saken', retter: valg.dokument });
    expect(s.avvist('TE', visTil(annet))).toBe('REGISTRERINGEN_ER_RETTET');
    expect(kilder(s)).toContainEqual(kilden(v));
    s.send('TE', rett(v, fjerde));
    expect(kilder(s)).toContainEqual(kilden({ ...v, dato: fjerde }));
  });
});

describe('gjenlesing av kortbrevet (MM-U2, FM-28, OV-U150 nr. 3, VS-U146 nr. 17)', () => {
  it('avviser et varselpunkt som står i feil spor', () => {
    const { s, v } = medKrav(false);
    s.send('TE', visTil(v));
    expect(s.u().forstaatt).toBe(true);
    const dokumentet = s.journal.find((rad) => rad.event_id === v.dokument)!;
    (dokumentet.data.innhold as Data[])[0].spor = 'vederlag';
    expect(s.u().forstaatt).toBe(false);
  });

  it.each<[string, (x: { gjelder: string; til: ReturnType<typeof kilden>[] }, data: Data) => void]>(
    [
      ['ukjent krav', (x) => (x.gjelder = randomUUID())],
      ['feil dokument', (x) => (x.til[0].henvisning.dokument = randomUUID())],
      ['ukjent punkt', (x) => (x.til[0].id = randomUUID())],
      ['dobbelt punkt', (x) => x.til.push(x.til[0])],
      ['blandede hjemler', (x) => x.til.push({ ...x.til[0], hjemmel: '34.1.2' })],
      ['senere enn kravet', (x) => (x.til[0].henvisning.dato = '2026-10-05')],
      ['umulig dato', (x) => (x.til[0].henvisning.dato = '2026-02-30')],
      ['manglende fil', (_, data) => delete data.dokumentasjon],
      ['feil fil', (_, data) => ((data.dokumentasjon as Data[])[0].vedlegg_id = randomUUID())],
      [
        'to utsagn',
        (_, data) =>
          (data.utsagn as Data[]).push({ ...(data.utsagn as Data[])[0], id: randomUUID() }),
      ],
    ]
  )('avviser %s', (_, endre) => {
    const { s, v } = medKrav(false);
    const kort = s.send('TE', visTil(v));
    const journal = s.journal.map((rad) => structuredClone(rad));
    expect(utledJournal(journal, KJERNE).begrensninger).toEqual([]);
    const data = journal.at(-1)!.data;
    endre((data.utsagn as Parameters<typeof endre>[0][])[0], data);
    const u = utledJournal(journal, KJERNE);
    expect(u.forstaatt).toBe(false);
    expect(u.begrensninger).toContainEqual(expect.objectContaining({ hendelse: kort.event_id }));
  });
});
