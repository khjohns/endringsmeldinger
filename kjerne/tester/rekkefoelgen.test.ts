/**
 * De samme brevene lagt til i ulik rekkefølge gir samme sak (OV-U143, og SL-11 i
 * `docs/vedtaksregister/vurdering-tabeller-til-vedtakene-2026-12-23.md`). Dagen et brev ble sendt,
 * avgjør hva det gjelder.
 *
 * Noen rekkefølger er vedtatt å gi ulik sak, og prøves derfor ikke mot hverandre: et svar lagt til leses
 * med det løsningen kjente ved registreringen (MM-U60 punkt 19), et krav byggherren alt har svart på en
 * senere dag, står når aksepten legges til (OV-U146 punkt 1), og et krav eller en påberopelse sendt før
 * den siste i saken, blir ikke gjeldende når den legges til (OV-U123 punkt 14 og 15).
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { utledJournal } from '../kommandoer/skriving.ts';
import { tilbudteLagtTil } from '../kommandoer/handlinger.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { type Krav, type Kravspor, SPOR, type Spor } from '../typer.ts';
import { kraveneI, paaberopelsenErTrukket, svareneI, varsleneI } from '../utledning/bortfallet.ts';
import { paaberopelsenPaaDagen } from '../utledning/gjeldende.ts';
import { avsluttetAvTe, venterPaaSvar } from '../utledning/predikater.ts';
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
/** ID-en til kravet, svaret eller aksepten i hvert brev som er lagt til, etter navnet på brevet. */
type Ider = Record<string, string>;

interface Brev {
  part: 'TE' | 'BH';
  /** Dagen i oktober brevet ble sendt. */
  dag: number;
  /** Brevene som må stå i saken før dette legges til. */
  etter?: readonly string[];
  kommando: (s: Sak, id: Ider) => Data;
}

const dato = (dag: number) => `2026-10-${String(dag).padStart(2, '0')}`;
const alleKrav = (s: Sak, spor: Spor): Krav[] => {
  const u = s.u();
  return [...kraveneI(u.bortfalt[spor]), ...kraveneI(u.spor[spor])];
};

const vederlagskravet =
  (beloep: number) =>
  (s: Sak): Data => {
    const gjeldende = s.u().spor.vederlag.gjeldendeKrav;
    const [post] = tilbud(beloep).kravposter as Data[];
    const ny = utenFelt(post, 'betegnelse');
    const kravposter = gjeldende ? kravposterI(gjeldende).map(({ id }) => ({ id, ...ny })) : [ny];
    return { type: 'krav', spor: 'vederlag', innhold: { kravposter } };
  };

const svaret = (s: Sak, spor: Spor, krav: Krav, vurderinger: Data, dag: number): Data => {
  const paaberopelse =
    spor === 'forhold' ? krav : paaberopelsenPaaDagen(sakenPaaDagen(s.u(), dato(dag)));
  const utregning = regnUtSvar(spor, vurderinger, { krav, paaberopelse }, KJERNE.regler);
  return { type: 'brev', svar: [svar(spor, krav.id, vurderinger, utregning, null)] };
};

const svaretPaaVederlaget = (s: Sak, krav: string, dag: number): Data => {
  const kravet = alleKrav(s, 'vederlag').find((k) => k.id === krav)!;
  const vurdering = { vurdering: 'delvis', godkjent_beloep: 20000, aksepterer: true };
  const kravposter = kravposterI(kravet).map((p) => ({ gjelder: p.id, ...vurdering }));
  return svaret(s, 'vederlag', kravet, { kravposter }, dag);
};

const svaretPaaFristen = (s: Sak, krav: string, dag: number): Data => {
  const kravet = alleKrav(s, 'frist').find((k) => k.id === krav)!;
  const vurderinger = medFristen({
    frist_varsel_ok: true,
    spesifisert_krav_ok: true,
    vilkar_oppfylt: true,
    dager: 10,
  });
  return svaret(s, 'frist', kravet, vurderinger, dag);
};

const aksepten = (spor: Spor, svaret: string): Data => ({
  type: 'aksept',
  spor,
  svar: svaret,
  regelversjon: KJERNE.regler.versjon,
});

const fristkravet = (): Data => ({ type: 'krav', spor: 'frist', innhold: FRISTKRAV.innhold });

const avslaget: Brev = {
  part: 'BH',
  dag: 5,
  kommando: (s) => {
    const vurderinger = { resultat: 'avslaatt', grunnlag_varslet_i_tide: true };
    return svaret(s, 'forhold', alleKrav(s, 'forhold')[0], vurderinger, 5);
  },
};
const akseptenAvAvslaget: Brev = {
  part: 'TE',
  dag: 6,
  etter: ['avslaget'],
  kommando: (_s, id) => aksepten('forhold', id['avslaget']),
};
const paaberoptPaaNytt: Brev = {
  part: 'TE',
  dag: 10,
  kommando: () => utenFelt(PAABEROPELSE, 'utdypning'),
};

const I_VEDERLAGET: Record<string, Brev> = {
  'første krav': { part: 'TE', dag: 3, kommando: vederlagskravet(125000) },
  avslaget,
  'aksepten av avslaget': akseptenAvAvslaget,
  'andre krav': { part: 'TE', dag: 7, etter: ['første krav'], kommando: vederlagskravet(50000) },
  'svaret på andre krav': {
    part: 'BH',
    dag: 8,
    etter: ['andre krav', 'avslaget'],
    kommando: (s, id) => svaretPaaVederlaget(s, id['andre krav'], 8),
  },
  'aksepten av beløpet': {
    part: 'TE',
    dag: 9,
    etter: ['svaret på andre krav'],
    kommando: (_s, id) => aksepten('vederlag', id['svaret på andre krav']),
  },
  'påberopt på nytt': paaberoptPaaNytt,
};

/** Svaret på det første kravet er sendt før aksepten av avslaget. */
const SVARET_PAA_FOERSTE = (svarPaa: typeof svaretPaaVederlaget): Brev => ({
  part: 'BH',
  dag: 4,
  etter: ['første krav'],
  kommando: (s, id) => svarPaa(s, id['første krav'], 4),
});

const I_FRISTEN: Record<string, Brev> = {
  'første krav': { part: 'TE', dag: 3, kommando: fristkravet },
  avslaget,
  'aksepten av avslaget': akseptenAvAvslaget,
  'andre krav': { part: 'TE', dag: 7, etter: ['første krav'], kommando: fristkravet },
  'svaret på andre krav': {
    part: 'BH',
    dag: 8,
    etter: ['andre krav', 'aksepten av avslaget'],
    kommando: (s, id) => svaretPaaFristen(s, id['andre krav'], 8),
  },
  'påberopt på nytt': paaberoptPaaNytt,
};

const medSvarPaaFoerste = (
  brevene: Record<string, Brev>,
  svarPaa: typeof svaretPaaVederlaget
): Record<string, Brev> => ({
  'første krav': brevene['første krav'],
  'svaret på første krav': SVARET_PAA_FOERSTE(svarPaa),
  avslaget,
  'aksepten av avslaget': akseptenAvAvslaget,
  'andre krav': brevene['andre krav'],
});
const SVART_I_VEDERLAGET = medSvarPaaFoerste(I_VEDERLAGET, svaretPaaVederlaget);
const SVART_I_FRISTEN = medSvarPaaFoerste(I_FRISTEN, svaretPaaFristen);

/** Rekkefølgene brevene kan legges til i. */
function rekkefoelgene(brevene: Record<string, Brev>, lagtTil: string[] = []): string[][] {
  const igjen = Object.keys(brevene).filter((n) => !lagtTil.includes(n));
  if (!igjen.length) return [lagtTil];
  return igjen
    .filter((n) => (brevene[n].etter ?? []).every((e) => lagtTil.includes(e)))
    .flatMap((n) => rekkefoelgene(brevene, [...lagtTil, n]));
}

/** Påberopelsen er sendt fra løsningen 2. oktober, og de andre brevene er sendt og ikke lagt til. */
function sakenFoer(): Sak {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const [, paaberopelsen] = s.journal;
  for (let dag = 3; dag <= 12; dag++)
    s.send('TE', { ...INNLEGGET, gjelder: paaberopelsen.event_id });
  return s;
}

/** Legger til brevene, og gir navnene på radene og på kravet, svaret eller aksepten i hver. */
function leggTil(
  s: Sak,
  brevene: Record<string, Brev>,
  rekken: readonly string[],
  tidligere: Ider = {}
) {
  const id: Ider = { ...tidligere };
  const navn = new Map<string, string>();
  for (const n of rekken) {
    const { part, dag, kommando } = brevene[n];
    const brevet = {
      ...kommando(s, id),
      ...SOM_BREV,
      sendt: dato(dag),
      dokumentasjon: [randomUUID()],
    };
    expect(s.avvisning(part, brevet), `${n} i ${rekken.join(', ')}`).toBeNull();
    const rad = s.send(part, brevet, true);
    const data = rad.data as Record<'krav' | 'svar' | 'utsagn', { id: string }[] | undefined>;
    id[n] = (data.krav?.[0] ?? data.svar?.[0] ?? data.utsagn?.[0])!.id;
    navn.set(rad.event_id, n).set(id[n], n);
  }
  return { id, navn };
}

/** Det saken sier, med navnene på brevene i stedet for ID-ene. */
function saken(s: Sak, navn: ReadonlyMap<string, string>) {
  const u = s.u();
  expect(u.begrensninger).toEqual([]);
  const brevet = (x: { dokument: string } | null | undefined) =>
    x ? (navn.get(x.dokument) ?? 'påberopelsen') : null;
  const navnet = (id: string | null | undefined) => (id ? (navn.get(id) ?? 'påberopelsen') : null);
  const elementene = (del: typeof u.spor.forhold) =>
    [...kraveneI(del), ...svareneI(del), ...del.svarPaaVarsler, ...varsleneI(del)]
      .map(brevet)
      .sort();
  return {
    forholdAvvist: u.forholdAvvist,
    forholdAvklart: u.forholdAvklart,
    avsluttet: avsluttetAvTe(u),
    utenVirkning: u.utenVirkning.map((x) => navnet(x.element)).sort(),
    sporene: SPOR.map((n) => ({
      staar: elementene(u.spor[n]),
      bortfalt: elementene(u.bortfalt[n]),
      gjeldendeKrav: brevet(u.spor[n].gjeldendeKrav),
      gjeldendeSvar: brevet(u.spor[n].gjeldendeSvar),
      sisteSvar: brevet(u.spor[n].sisteSvar),
      enighet: navnet(u.spor[n].enighet?.grunnlag.svar),
      subsidiaer: u.spor[n].subsidiaer,
    })),
    bortfallet: Object.entries(u.bortfall)
      .map(([id, b]) => `${navnet(id)} ${b.art} ${b.fra}`)
      .sort(),
    svarene: Object.values(u.svar)
      .map(({ svar, virkninger }) => ({
        svaret: brevet(svar),
        paaberopelse: navnet(svar.paaberopelse),
        linje: svar.beslutningsgrunnlag.linje,
        virkninger: virkninger.map((v) => v.virkning),
      }))
      .sort((a, b) => a.svaret!.localeCompare(b.svaret!)),
  };
}

function lagtTilI(brevene: Record<string, Brev>, rekken: readonly string[]) {
  const s = sakenFoer();
  const { navn } = leggTil(s, brevene, rekken);
  return saken(s, navn);
}

describe('de samme brevene lagt til i ulik rekkefølge gir samme sak (OV-U143, SL-11)', () => {
  it.each([
    ['vederlaget', 'vederlag', I_VEDERLAGET],
    ['fristen', 'frist', I_FRISTEN],
  ] as const)(
    '%s',
    (_navn, spor, brevene) => {
      const etterDagen = Object.keys(brevene).sort((a, b) => brevene[a].dag - brevene[b].dag);
      const fasit = lagtTilI(brevene, etterDagen);
      // SL-11 og OV-U144 punkt 2 og 3: kravet sendt etter aksepten står med svaret, og det før er falt bort.
      expect(fasit.sporene[SPOR.indexOf(spor)]).toMatchObject({
        bortfalt: ['første krav'],
        gjeldendeKrav: 'andre krav',
        gjeldendeSvar: 'svaret på andre krav',
      });
      // MM-U60 punkt 1: svaret er regnet mot påberopelsen og avslaget som sto da det ble sendt.
      expect(fasit.svarene).toContainEqual(
        expect.objectContaining({
          svaret: 'svaret på andre krav',
          paaberopelse: 'påberopelsen',
          linje: expect.stringContaining('subsidiært'),
        })
      );
      const rekkene = rekkefoelgene(brevene);
      expect(rekkene.length).toBeGreaterThan(20);
      for (const rekken of rekkene)
        expect(lagtTilI(brevene, rekken), rekken.join(', ')).toEqual(fasit);
    },
    60_000
  );
});

describe('svaret sendt mellom aksepten av avslaget og en ny påberopelse (#3392, OV-U143)', () => {
  const foerSvaret = ['første krav', 'avslaget', 'aksepten av avslaget', 'andre krav'];
  const tilbudt = (s: Sak, spor: Kravspor, dag: number) =>
    tilbudteLagtTil(s.u(), 'BH', dato(dag), 'BH', KJERNE.regler).some(
      (h) => h.type === 'svare' && h.spor === spor
    );

  it.each([
    ['vederlag', I_VEDERLAGET],
    ['frist', I_FRISTEN],
  ] as const)('tilbys i %s også når forholdet alt er påberopt på nytt', (spor, brevene) => {
    const s = sakenFoer();
    leggTil(s, brevene, [...foerSvaret, 'påberopt på nytt']);
    expect(tilbudt(s, spor, 8)).toBe(true);
    // Kontrollsak: ingen krav var sendt ennå.
    expect(tilbudt(s, spor, 2)).toBe(false);
  });

  it('er ikke forstått når det viser til påberopelsen før den nye og er sendt etter den (MM-U2)', () => {
    const s = sakenFoer();
    leggTil(s, I_VEDERLAGET, [...foerSvaret, 'påberopt på nytt', 'svaret på andre krav']);
    const svaret = s.journal.at(-1)!;
    const grunnene = (opplysninger: unknown[]) => {
      const rad = { ...svaret, data: { ...svaret.data, opplysninger } };
      return utledJournal([...s.journal.slice(0, -1), rad], KJERNE).begrensninger.map(
        (b) => b.grunn
      );
    };
    const opplysningene = svaret.data.opplysninger as Data[];
    expect(grunnene(opplysningene), 'kontrollsak').toEqual([]);
    const grunn = 'svaret viser ikke til en grunnlagsversjon før det';
    const sendtSenere = opplysningene.map((o) =>
      o.hva === 'sendt' ? { ...o, dato: dato(11) } : o
    );
    expect(grunnene(sendtSenere)).toContain(grunn);
  });

  it('regnes mot den nye påberopelsen når det er sendt samme dag som den (OV-U104)', () => {
    const s = sakenFoer();
    const { id } = leggTil(s, I_VEDERLAGET, [...foerSvaret, 'påberopt på nytt']);
    const paaberopelsen = (dag: number) => paaberopelsenPaaDagen(sakenPaaDagen(s.u(), dato(dag)));
    expect(paaberopelsen(10)?.id).toBe(id['påberopt på nytt']);
    expect(paaberopelsen(9)?.id).toBe(alleKrav(s, 'forhold')[0].id);
  });

  it.each([
    ['samme dag som den nye påberopelsen, er rekkefølgen ukjent', 10, true],
    ['dagen før den nye påberopelsen, er rekkefølgen kjent', 9, false],
  ])('sendt %s (OV-U104)', (_navn, dag, ukjent) => {
    const s = sakenFoer();
    const svaretPaaKravet: Brev = {
      part: 'BH',
      dag,
      kommando: (sak, id) => svaretPaaVederlaget(sak, id['andre krav'], dag),
    };
    const { id } = leggTil(s, { ...I_VEDERLAGET, svaret: svaretPaaKravet }, [
      ...foerSvaret,
      'påberopt på nytt',
      'svaret',
    ]);
    const paret = { element: id['svaret'], med: id['påberopt på nytt'] };
    if (ukjent) expect(s.u().sendtSammeDag).toContainEqual(paret);
    else expect(s.u().sendtSammeDag).not.toContainEqual(paret);
  });
});

describe('et svar på et krav som senere falt bort (tilfelle 1 i #3448, OV-U143, OV-U123 punkt 16)', () => {
  const foerSvaret = ['første krav', 'avslaget', 'aksepten av avslaget'];
  const sporene = [
    ['vederlag', SVART_I_VEDERLAGET, svaretPaaVederlaget],
    ['frist', SVART_I_FRISTEN, svaretPaaFristen],
  ] as const;

  it.each(sporene)(
    'er registrert og falt bort med kravet i %s, uansett når det legges til',
    (spor, brevene) => {
      const etterDagen = Object.keys(brevene).sort((a, b) => brevene[a].dag - brevene[b].dag);
      const fasit = lagtTilI(brevene, etterDagen);
      expect(fasit.forholdAvvist).toBe(true);
      expect(fasit.utenVirkning).toEqual([]);
      expect(fasit.sporene[SPOR.indexOf(spor)]).toMatchObject({
        staar: ['andre krav'],
        bortfalt: ['første krav', 'svaret på første krav'],
        gjeldendeKrav: 'andre krav',
        gjeldendeSvar: null,
      });
      const rekkene = rekkefoelgene(brevene);
      expect(rekkene.length).toBeGreaterThan(10);
      for (const rekken of rekkene)
        expect(lagtTilI(brevene, rekken), rekken.join(', ')).toEqual(fasit);
    },
    60_000
  );

  it.each(sporene)('endrer ikke det som står i en avsluttet sak (%s)', (spor, brevene) => {
    const s = sakenFoer();
    const { id, navn } = leggTil(s, brevene, foerSvaret);
    const foer = saken(s, navn);
    expect(foer.avsluttet, 'forutsetning').toBe(true);
    const svaret = leggTil(s, brevene, ['svaret på første krav'], id);
    const etter = saken(s, new Map([...navn, ...svaret.navn]));
    expect(etter).toMatchObject({
      forholdAvvist: foer.forholdAvvist,
      forholdAvklart: foer.forholdAvklart,
      avsluttet: true,
      bortfallet: foer.bortfallet,
    });
    const del = (x: typeof foer) => x.sporene[SPOR.indexOf(spor)];
    expect(del(etter).staar).toEqual(del(foer).staar);
    expect(del(etter).bortfalt).toEqual(['første krav', 'svaret på første krav']);
  });

  it.each(sporene)('tilbys til og med dagen kravet falt bort (%s)', (spor, brevene) => {
    const s = sakenFoer();
    leggTil(s, brevene, foerSvaret);
    const tilbudt = (dag: number) =>
      tilbudteLagtTil(s.u(), 'BH', dato(dag), 'BH', KJERNE.regler).some(
        (h) => h.type === 'svare' && h.spor === spor
      );
    expect([2, 3, 4, 6, 7].map(tilbudt)).toEqual([false, true, true, true, false]);
  });

  it.each(sporene)(
    'godtas samme dag og avvises når det er sendt senere (%s)',
    (_navn, brevene, svarPaa) => {
      const s = sakenFoer();
      const { id } = leggTil(s, brevene, foerSvaret);
      const sendt = (dag: number) =>
        s.avvisning('BH', {
          ...svarPaa(s, id['første krav'], dag),
          ...SOM_BREV,
          sendt: dato(dag),
          dokumentasjon: [randomUUID()],
        })?.regel ?? null;
      expect(sendt(6), 'samme dag, så rekkefølgen er ukjent (OV-U123 punkt 13)').toBeNull();
      expect(sendt(7), 'kontrollsak: sendt etter aksepten (KA-40)').toBe('FORHOLD_AVVIST');
    }
  );

  it('sendt samme dag som aksepten, melder saken at rekkefølgen er ukjent (OV-U104)', () => {
    const s = sakenFoer();
    const sammeDag = {
      ...SVART_I_VEDERLAGET,
      svaret: { ...SVARET_PAA_FOERSTE(svaretPaaVederlaget), dag: 6 },
    };
    const { id } = leggTil(s, sammeDag, [...foerSvaret, 'svaret']);
    expect(s.u().sendtSammeDag).toContainEqual({
      element: id['svaret'],
      med: id['aksepten av avslaget'],
    });
  });

  it('kontrollsak: et svar fra løsningen på kravet som er falt bort, avvises', () => {
    const s = sakenFoer();
    const { id } = leggTil(s, SVART_I_VEDERLAGET, foerSvaret);
    const svaret = svaretPaaVederlaget(s, id['første krav'], 12);
    expect(s.avvisning('BH', svaret)?.regel).toBe('FORHOLD_AVVIST');
  });

  it('er ikke forstått når det står etter bortfallet i et brev fra løsningen (MM-U43 punkt 6)', () => {
    const s = sakenFoer();
    const { id } = leggTil(s, SVART_I_VEDERLAGET, ['første krav', 'avslaget']);
    s.send('BH', svaretPaaVederlaget(s, id['første krav'], 12));
    const svaret = s.journal.at(-1)!;
    leggTil(s, SVART_I_VEDERLAGET, ['aksepten av avslaget'], id);
    const aksepten = s.journal.at(-1)!;
    const grunnene = (rader: typeof s.journal) =>
      utledJournal(rader, KJERNE).begrensninger.map((b) => b.grunn);
    expect(grunnene(s.journal), 'kontrollsak').toEqual([]);
    const plass = s.journal.indexOf(svaret);
    const byttet = s.journal.map((rad, i) =>
      i === plass
        ? { ...aksepten, versjon: rad.versjon }
        : i === s.journal.length - 1
          ? { ...svaret, versjon: rad.versjon }
          : rad
    );
    expect(grunnene(byttet)).toContain('et svar på et krav etter at det er falt bort (OV-U144)');
  });

  it('står utenfor rekken når byggherren svarte igjen før kravet falt bort (OV-U103)', () => {
    const s = sakenFoer();
    const revisjonen: Brev = {
      ...SVARET_PAA_FOERSTE(svaretPaaVederlaget),
      dag: 5,
      kommando: (sak, id) => {
        const [nytt] = svaretPaaVederlaget(sak, id['første krav'], 5).svar as Data[];
        return { type: 'revisjon', erstatter: id['svaret 3. oktober'], svar: nytt };
      },
    };
    const brevene = {
      ...SVART_I_VEDERLAGET,
      'svaret 3. oktober': { ...SVARET_PAA_FOERSTE(svaretPaaVederlaget), dag: 3 },
      'svaret 5. oktober': revisjonen,
    };
    // Det siste er sendt mellom de to svarene.
    const { navn } = leggTil(s, brevene, [
      'første krav',
      'svaret 3. oktober',
      'svaret 5. oktober',
      'avslaget',
      'aksepten av avslaget',
      'svaret på første krav',
    ]);
    const { gjeldendeSvar, svarUtenforRekken } = s.u().bortfalt.vederlag;
    expect(navn.get(gjeldendeSvar!.id)).toBe('svaret 5. oktober');
    expect(svarUtenforRekken.map((x) => navn.get(x.id))).toEqual(['svaret på første krav']);
  });

  it('er registrert og falt bort også når totalentreprenøren trakk bare kravet', () => {
    const s = sakenFoer();
    const { id } = leggTil(s, SVART_I_VEDERLAGET, ['første krav']);
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    leggTil(s, SVART_I_VEDERLAGET, ['svaret på første krav'], id);
    const { spor, bortfalt } = s.u();
    expect(spor.vederlag.svar).toEqual([]);
    expect(bortfalt.vederlag.svar.map((x) => x.gjelder)).toEqual([id['første krav']]);
  });
});

describe('byggherrens godkjenning av den første påberopelsen (tilfelle 2 i #3448, OV-U143)', () => {
  const godkjenningen = (dag: number): Brev => ({
    part: 'BH',
    dag,
    kommando: (s, id) => {
      const vurderinger = { resultat: 'godkjent', grunnlag_varslet_i_tide: true };
      const [foerste] = alleKrav(s, 'forhold');
      const [nytt] = svaret(s, 'forhold', foerste, vurderinger, dag).svar as Data[];
      return { type: 'revisjon', erstatter: id['avslaget'], svar: nytt };
    },
  });
  const brevene = (dag: number) => ({ ...I_VEDERLAGET, godkjenningen: godkjenningen(dag) });
  const foerGodkjenningen = ['avslaget', 'aksepten av avslaget', 'påberopt på nytt'];

  it('er et svar på den, og den nye påberopelsen venter fortsatt på svar', () => {
    const s = sakenFoer();
    const { navn, id } = leggTil(s, brevene(9), foerGodkjenningen);
    const foer = saken(s, navn);
    const svaret = leggTil(s, brevene(9), ['godkjenningen'], id);
    const etter = saken(s, new Map([...navn, ...svaret.navn]));
    expect(etter.sporene[0]).toEqual({
      ...foer.sporene[0],
      staar: ['påberopt på nytt'],
      bortfalt: ['avslaget', 'godkjenningen', 'påberopelsen'],
      gjeldendeKrav: 'påberopt på nytt',
      gjeldendeSvar: null,
    });
    expect(etter).toMatchObject({
      forholdAvklart: false,
      forholdAvvist: foer.forholdAvvist,
      avsluttet: foer.avsluttet,
      bortfallet: foer.bortfallet,
      utenVirkning: [],
    });
    expect(venterPaaSvar(s.u(), 'forhold')).toBe(true);
    expect(s.u().svar[svaret.id['godkjenningen']].svar.erstatter).toBe(id['avslaget']);
  });

  it('tilbys som et nytt svar for dagen før den nye påberopelsen, og ikke for dagen etter', () => {
    const s = sakenFoer();
    leggTil(s, brevene(9), foerGodkjenningen);
    const tilbudt = (dag: number) =>
      tilbudteLagtTil(s.u(), 'BH', dato(dag), 'BH', KJERNE.regler)
        .filter((h) => h.spor === 'forhold' && (h.type === 'svare' || h.type === 'revidere'))
        .map((h) => h.type);
    expect(tilbudt(9)).toEqual(['revidere']);
    // Den nye påberopelsen er ikke besvart.
    expect(tilbudt(11)).toEqual(['svare']);
  });

  it('kontrollsak: sendt etter den nye påberopelsen, godtas den ikke som et svar på den første', () => {
    const s = sakenFoer();
    const { id } = leggTil(s, brevene(11), foerGodkjenningen);
    const brevet = {
      ...brevene(11).godkjenningen.kommando(s, id),
      ...SOM_BREV,
      sendt: dato(11),
      dokumentasjon: [randomUUID()],
    };
    expect(s.avvisning('BH', brevet)?.regel).toBe('INGEN_SVAR');
  });

  it('sendt samme dag som den nye påberopelsen, er den fortsatt et svar på den første', () => {
    const s = sakenFoer();
    const { id } = leggTil(s, brevene(10), foerGodkjenningen);
    leggTil(s, brevene(10), ['godkjenningen'], id);
    expect(venterPaaSvar(s.u(), 'forhold')).toBe(true);
    expect(s.u().bortfalt.forhold.svar).toHaveLength(2);
  });

  it('sendt før påberopelsen ble trukket, er den registrert og falt bort (SL-26, OV-U146 punkt 2)', () => {
    const s = sakenFoer();
    const { id } = leggTil(s, brevene(9), ['avslaget']);
    s.send('TE', { type: 'trekk', spor: 'forhold' });
    leggTil(s, brevene(9), ['godkjenningen'], id);
    const u = s.u();
    expect(paaberopelsenErTrukket(u)).toBe(true);
    expect(u.forholdAvklart).toBe(false);
    expect(u.bortfalt.forhold.svar).toHaveLength(2);
    expect(u.spor.forhold.svar).toEqual([]);
  });
});

describe('kommandoen og leseren leser samme sak når kravene er byttet ut (#3448, OV-U123 punkt 13–16)', () => {
  const byttet = {
    vederlag: { kravet: vederlagskravet(125000), svarPaa: svaretPaaVederlaget },
    frist: { kravet: fristkravet, svarPaa: svaretPaaFristen },
  };
  const kravBrevet = (spor: Kravspor, dag: number): Brev => ({
    part: 'TE',
    dag,
    kommando: byttet[spor].kravet,
  });
  const svarBrevet = (spor: Kravspor, navnet: string, dag: number): Brev => ({
    part: 'BH',
    dag,
    kommando: (s, id) => byttet[spor].svarPaa(s, id[navnet], dag),
  });
  /** Kravet `A` er sendt 5. oktober, og trekket 13. oktober. */
  const trukket = (spor: Kravspor, brevene: Record<string, Brev>) => {
    const s = sakenFoer();
    const { id } = leggTil(s, brevene, ['A']);
    s.send('TE', { type: 'trekk', spor }, true);
    return { s, id };
  };

  it.each(['vederlag', 'frist'] as const)(
    'et svar på det nye kravet, sendt samme dag som det gamle falt bort, er gjeldende svar (%s)',
    (spor) => {
      const brevene = {
        A: kravBrevet(spor, 5),
        ny: kravBrevet(spor, 13),
        svaret: svarBrevet(spor, 'ny', 13),
      };
      const { s } = trukket(spor, brevene);
      s.send('TE', { ...byttet[spor].kravet(s), ...(spor === 'frist' ? FRISTKRAV : {}) });
      const id = { ny: s.u().spor[spor].gjeldendeKrav!.id };
      const legg = () => leggTil(s, brevene, ['svaret'], id);
      expect(legg).not.toThrow();
      expect(s.u().spor[spor].gjeldendeSvar?.gjelder).toBe(id.ny);
    }
  );

  it('et svar på den nye påberopelsen, sendt samme dag som den, er gjeldende svar', () => {
    const s = sakenFoer();
    leggTil(s, I_VEDERLAGET, ['avslaget', 'aksepten av avslaget']);
    s.send('TE', PAABEROPELSE, true);
    const ny = s.u().spor.forhold.gjeldendeKrav!;
    const svaretPaaNy: Brev = {
      part: 'BH',
      dag: 13,
      kommando: (sak) =>
        svaret(sak, 'forhold', ny, { resultat: 'avslaatt', grunnlag_varslet_i_tide: true }, 13),
    };
    expect(() => leggTil(s, { svaretPaaNy }, ['svaretPaaNy'])).not.toThrow();
    expect(s.u().spor.forhold.gjeldendeSvar?.gjelder).toBe(ny.id);
  });

  it.each(['vederlag', 'frist'] as const)(
    'et svar gjelder kravet som var gjeldende på dagen, også når et eldre krav er lagt til etter trekket (%s)',
    (spor) => {
      const brevene = {
        A: kravBrevet(spor, 5),
        B: kravBrevet(spor, 3),
        'på A': svarBrevet(spor, 'A', 6),
        'på B': svarBrevet(spor, 'B', 4),
      };
      const { s, id: a } = trukket(spor, brevene);
      const { id: b } = leggTil(s, brevene, ['B'], a);
      const legg = () => leggTil(s, brevene, ['på A', 'på B'], b);
      expect(legg).not.toThrow();
      expect(
        s
          .u()
          .bortfalt[spor].svar.map((x) => x.gjelder)
          .sort()
      ).toEqual([b['A'], b['B']].sort());
    }
  );

  it.each([
    ['vederlag', 'forhold'],
    ['forhold', 'vederlag'],
  ] as Spor[][])(
    'et brev med svar på det første kravet og den første påberopelsen leses likt i begge rekkefølger (%s, %s)',
    (...sporene) => {
      const s = sakenFoer();
      const forste = s.u().spor.forhold.gjeldendeKrav!;
      const { id } = leggTil(s, { A: kravBrevet('vederlag', 5) }, ['A']);
      leggTil(s, { ny: paaberoptPaaNytt }, ['ny']);
      const ny = s.u().spor.forhold.gjeldendeKrav!;
      const avslaa = (krav: Krav) => (sak: Sak) =>
        svaret(sak, 'forhold', krav, { resultat: 'avslaatt', grunnlag_varslet_i_tide: true }, 10);
      leggTil(s, { paaNy: { part: 'BH', dag: 10, kommando: avslaa(ny) } }, ['paaNy']);
      s.send('TE', { type: 'trekk', spor: 'forhold' }, true);
      const svarene = {
        vederlag: () => svaretPaaVederlaget(s, id['A']!, 10),
        forhold: () => avslaa(forste)(s),
      };
      const kommando = () => ({
        type: 'brev',
        svar: sporene.flatMap((n) => svarene[n as 'vederlag' | 'forhold']().svar as Data[]),
      });
      const legg = () => leggTil(s, { brevet: { part: 'BH', dag: 10, kommando } }, ['brevet']);
      expect(ny.id).not.toBe(forste.id);
      expect(legg).not.toThrow();
      expect(s.u().bortfalt.forhold.svar.map((x) => x.gjelder)).toContain(forste.id);
    }
  );

  it('et brev med svar på det gamle vederlagskravet og det nye fristkravet leser varselet i det nye fristkravet (MM-U2)', () => {
    const s = sakenFoer();
    const { id } = leggTil(s, { V: kravBrevet('vederlag', 5), F: kravBrevet('frist', 5) }, [
      'V',
      'F',
    ]);
    s.send('TE', { type: 'trekk', spor: 'vederlag' }, true);
    s.send('TE', { type: 'trekk', spor: 'frist' }, true);
    s.send('TE', utenFelt(FRISTKRAV, 'varsel'), true);
    const ny = s.u().spor.frist.gjeldendeKrav!.id;
    const kommando = () => ({
      type: 'brev',
      svar: [
        ...(svaretPaaVederlaget(s, id['V']!, 13).svar as Data[]),
        ...(svaretPaaFristen(s, ny, 13).svar as Data[]),
      ],
    });
    const legg = () => leggTil(s, { brevet: { part: 'BH', dag: 13, kommando } }, ['brevet']);
    expect(legg).not.toThrow();
    expect(s.u().spor.frist.gjeldendeSvar?.gjelder).toBe(ny);
    expect(s.u().bortfalt.vederlag.svar.map((x) => x.gjelder)).toEqual([id['V']]);
  });

  it('et brev med svar på den første påberopelsen og et krav etter den nye, sendt samme dag, godtas', () => {
    const s = sakenFoer();
    const forste = s.u().spor.forhold.gjeldendeKrav!;
    s.send('TE', { type: 'trekk', spor: 'forhold' }, true);
    s.send('TE', PAABEROPELSE, true);
    s.send('TE', vederlagskravet(125000)(s), true);
    const kravet = s.u().spor.vederlag.gjeldendeKrav!;
    const avslag = { resultat: 'avslaatt', grunnlag_varslet_i_tide: true };
    const vurderinger = {
      kravposter: kravposterI(kravet).map((p) => ({
        gjelder: p.id,
        vurdering: 'delvis',
        godkjent_beloep: 20000,
        aksepterer: true,
      })),
    };
    const kommando = () => ({
      type: 'brev',
      svar: [
        ...(svaret(s, 'forhold', forste, avslag, 13).svar as Data[]),
        svar(
          'vederlag',
          kravet.id,
          vurderinger,
          regnUtSvar(
            'vederlag',
            vurderinger,
            { krav: kravet, paaberopelse: forste },
            KJERNE.regler
          ),
          null
        ),
      ],
    });
    const legg = () => leggTil(s, { brevet: { part: 'BH', dag: 13, kommando } }, ['brevet']);
    expect(legg).not.toThrow();
    expect(s.u().spor.vederlag.gjeldendeSvar?.gjelder).toBe(kravet.id);
    expect(venterPaaSvar(s.u(), 'forhold')).toBe(true);
  });

  it.each(['vederlag', 'frist'] as const)(
    'et svar på et krav lagt til etter et annet krav sendt samme dag, godtas når det er falt bort (%s)',
    (spor) => {
      const s = sakenFoer();
      leggTil(s, I_VEDERLAGET, ['avslaget']);
      const avslaget = s.u().spor.forhold.gjeldendeSvar!.id;
      s.send('TE', aksepten('forhold', avslaget), true);
      s.send('TE', PAABEROPELSE, true);
      s.send('TE', spor === 'frist' ? utenFelt(FRISTKRAV, 'varsel') : byttet[spor].kravet(s), true);
      const brevene = { C: kravBrevet(spor, 13), svaret: svarBrevet(spor, 'C', 13) };
      const { id } = leggTil(s, brevene, ['C']);
      expect(() => leggTil(s, brevene, ['svaret'], id)).not.toThrow();
    }
  );

  it.each([
    ['tidligere', 5, 4],
    ['senere', 4, 5],
    ['samme dag', 5, 5],
  ])(
    'et svar på fristkravet godtas når et annet varsel (%s) er lagt til etter at kravet falt bort (OV-U123 punkt 16)',
    (_navn, foerste, andre) => {
      const s = sakenFoer();
      const varselet = (dag: number): Brev => ({
        part: 'TE',
        dag,
        kommando: () => ({ type: 'varsel', varsler: [{ hjemmel: '33.4' }] }),
      });
      const brevene = {
        ...I_FRISTEN,
        kravet: kravBrevet('frist', 4),
        varselet: varselet(foerste),
        'varselet etterpå': varselet(andre),
        svaret: svarBrevet('frist', 'kravet', 5),
      };
      const { id } = leggTil(s, brevene, [
        'kravet',
        'varselet',
        'avslaget',
        'aksepten av avslaget',
        'varselet etterpå',
      ]);
      expect(() => leggTil(s, brevene, ['svaret'], id)).not.toThrow();
      expect(s.u().bortfalt.frist.svar.map((x) => x.gjelder)).toEqual([id['kravet']]);
    }
  );
});
