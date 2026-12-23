/**
 * Brevblanketten i PDF-en og leveringen (#3166). Kilder: BL-1 til BL-27 i
 * `docs/design/prototyper/brevblankett.md` med prototypen, LV-U2 om tro gjengivelse, LV-U112 om
 * skriften og logoen, og LV-U26 om profilen.
 */

import { describe, expect, it, vi } from 'vitest';
import { gjengirTro } from '../../kjerne/frosset/brevtekst.ts';
import type { Avsnitt, Journalrad } from '../../kjerne/typer.ts';
import {
  delen,
  t,
  EKSEMPEL_11,
  EKSEMPEL_3,
  EKSEMPEL_9,
  eksempel11,
  eksempel3,
  eksempel9,
} from '../../kjerne/tester/blankettbrev.ts';
import { laastMedOppbygning } from '../../kjerne/format/brevet.ts';
import { rammetekst } from '../../kjerne/frosset/brevhode.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import {
  type Blankettdel,
  type Blanketthode,
  type Lerret,
  tegnBlanketten,
} from '../blankettpdf.ts';
import * as brevpdf from '../brevpdf.ts';
import { brevprofil, lesBrevPdf, settingForProfil } from '../brevpdf.ts';
import {
  brevdokument,
  deleneIPdf,
  gjengiOppdrag,
  lagOppdrag,
  UgjengivbartBrev,
} from '../levering.ts';
import {
  blankettrad,
  BLANKETTENE,
  FRISTGRUNNER,
  svarMedPoster,
  svarMedToFrister,
  svarMedTreInnsigelser,
  samletBrev,
  svarUtenGrunnlag,
} from './blankettbrev.ts';

const normaliser = (tekst: string) => tekst.replace(/\s+/g, ' ').trim();
const oppdraget = (rad: Journalrad) =>
  lagOppdrag(rad, {} as never, 'sendt' as never, KJERNE, () => 'o1').innhold;
const pdfAv = async (rad: Journalrad) => (await brevdokument(oppdraget(rad), 'n')).innhold;
const skriftene = (pdf: Uint8Array) =>
  new Set(
    [...new TextDecoder('latin1').decode(pdf).matchAll(/\/BaseFont \/([A-Za-z]+-?[A-Za-z]*)/g)].map(
      ([, navn]) => navn
    )
  );
const brevteksten = (rad: Journalrad) => rad.data.brevtekst as Avsnitt[];

describe('PDF-en av et brev i blankettform', () => {
  it.each(BLANKETTENE)('gjengir %s med de frosne ordene og ingen andre', async (_, lag) => {
    const rad = lag();
    const lest = lesBrevPdf(await pdfAv(rad));
    expect(normaliser(lest)).toBe(normaliser(gjengiOppdrag(oppdraget(rad))!));
    expect(gjengirTro(lest, brevteksten(rad))).toBe(true);
  });

  it.each([
    ['3', eksempel3, EKSEMPEL_3],
    ['9', eksempel9, EKSEMPEL_9],
    ['11', eksempel11, EKSEMPEL_11],
  ] as const)(
    'gjengir eksempel %s fra kjernen i rekkefølgen skrevet for hånd etter prototypen',
    async (_, lag, tekst) => {
      expect(normaliser(lesBrevPdf(await pdfAv(lag().brev)))).toContain(normaliser(tekst));
    }
  );

  it('setter hodet, underskriften og kopien fra det frosne brevet (BL-14–BL-16)', async () => {
    const lest = normaliser(lesBrevPdf(await pdfAv(svarMedToFrister())));
    expect(lest).toMatch(
      /^Nye Eksempel skole K201 · Totalentreprise Svar på krav om fristforlengelse i sak KOE-25 Sak KOE-25 Forsinket levering av takelementer Brev K201-KOE-025-05 Dato 8\. oktober 2026 Fra Byggherren KF \(byggherren\) v\/ Ola Berg Til Totalentreprenøren AS \(totalentreprenøren\) v\/ Per Moen Svarer på Krav om fristforlengelse i K201-KOE-025-04 av 12\. oktober 2026 1 Fristforlengelse /
    );
    expect(lest).toMatch(
      /For Byggherren KF Utarbeidet av Kari Lund Prosjektleder Godkjent av Ola Berg Dokumentet er elektronisk godkjent\. Kopi Liv Dahl, Byggherren KF$/
    );
  });

  it('har dokumentkoden og «Side x av y» på hver side, utenfor brevteksten (BL-16)', async () => {
    const pdf = await pdfAv(svarMedPoster());
    const alt = lesBrevPdf(pdf, true);
    expect(alt.match(/K201-KOE-017-04\nSide \d av \d/g)).toEqual([
      'K201-KOE-017-04\nSide 1 av 2',
      'K201-KOE-017-04\nSide 2 av 2',
    ]);
    expect(lesBrevPdf(pdf)).not.toContain('Side 1 av');
  });

  it('gjengir en begrunnelse over flere sider én gang, også med ord som er bredere enn siden', async () => {
    const lang = Array.from(
      { length: 90 },
      (_, i) =>
        `Avsnitt ${i}: ${'pumpene gikk uten tilsyn '.repeat(5)}${i % 9 ? '' : 'æ'.repeat(200)}`
    ).join('\n\n');
    const rad = svarMedPoster(lang);
    const lest = normaliser(lesBrevPdf(await pdfAv(rad)));
    expect(lest).toBe(normaliser(gjengiOppdrag(oppdraget(rad))!));
    expect(lest.split('Avsnitt 45:')).toHaveLength(2);
  });

  it('avviser et brev der ordene rundt blanketten mangler formen (LV-U2)', async () => {
    const rad = svarMedToFrister();
    delete (rad.data.blankettramme as Partial<Blanketthode['ramme']>).til;
    await expect(pdfAv(rad)).rejects.toBeInstanceOf(UgjengivbartBrev);
  });
});

describe('PDF-en leveres ikke når den avviker fra blanketten (LV-U2)', () => {
  /** Leverer `rad` med en PDF av den endrede brevteksten, og gir avvisningen. */
  async function medEndretPdf(rad: Journalrad, endre: (deler: Blankettdel[]) => void) {
    const skriv = brevpdf.skrivBrevPdf;
    const feil = vi.spyOn(brevpdf, 'skrivBrevPdf').mockImplementationOnce((innhold, ...resten) => {
      const deler = structuredClone(innhold) as Blankettdel[];
      endre(deler);
      return skriv(deler, ...resten);
    });
    try {
      return await brevdokument(oppdraget(rad), 'n').then(
        () => null,
        (f: unknown) => f
      );
    } finally {
      feil.mockRestore();
    }
  }
  const tabellen = (deler: Blankettdel[]) => {
    const t = deler.flatMap((d) => d.ruter).find((r) => r.art === 'tabell');
    if (t?.art !== 'tabell') throw new Error('brevet har ingen tabell');
    return t;
  };

  it('kontrollsak: den uendrede PDF-en leveres', async () => {
    expect(await medEndretPdf(svarMedTreInnsigelser(), () => {})).toBeNull();
  });

  it.each<[string, (deler: Blankettdel[]) => void]>([
    [
      'to ombyttede svar i en rad',
      (d) => {
        const { celler } = tabellen(d).rader[0]!;
        [celler[2], celler[3]] = [celler[3]!, celler[2]!];
      },
    ],
    ['en manglende fotnote', (d) => void tabellen(d).fotnoter!.pop()],
    [
      'to ombyttede begrunnelser',
      (d) => {
        const r = d.at(-1)!.ruter.find((x) => x.art === 'utdypning');
        if (r?.art !== 'utdypning') throw new Error('brevet har ingen begrunnelse');
        const [a, b] = r.tekster;
        [a!.tekst, b!.tekst] = [b!.tekst, a!.tekst];
      },
    ],
    ['en del som står to ganger', (d) => void d.push(structuredClone(d.at(-1)!))],
    ['en rad som står to ganger', (d) => void tabellen(d).rader.push(tabellen(d).rader[1]!)],
  ])('avviser %s', async (_, endre) => {
    expect(await medEndretPdf(svarMedTreInnsigelser(), endre)).toBeInstanceOf(UgjengivbartBrev);
  });
});

describe('profilen for blanketten (LV-U112, BL-9)', () => {
  const VEKTENE = [
    'IBMPlexSans-Regular.woff',
    'IBMPlexSans-Medium.woff',
    'IBMPlexSans-SemiBold.woff',
  ];

  it('er den samme for begge parter: IBM Plex Sans i tre vekter, reserveskriftene og ingen logo', () => {
    const profil = brevprofil('BH', 'blankett');
    expect(profil).toEqual(brevprofil('TE', 'blankett'));
    expect(profil.skrift).toBe('plexSans');
    expect(Object.keys(profil.filer).sort()).toEqual(
      [...VEKTENE, 'NotoSans-Regular.ttf', 'NotoSansMath-Regular.ttf'].sort()
    );
  });

  it('samme avsender får den ordinære profilen for et ordinært brev og blankettens for en blankett', () => {
    const blankett = svarMedToFrister();
    const ordinaert = {
      ...blankett,
      data: { merking: 'K201-KOE-025-06', brevtekst: [{ gjelder: 'a', laast: 'Tekst.' }] },
    };
    const profilI = (rad: Journalrad) =>
      (oppdraget(rad).brev as { brevprofil: unknown }).brevprofil;
    for (const [rad, form] of [
      [ordinaert, 'ordinaer'],
      [blankett, 'blankett'],
      [ordinaert, 'ordinaer'],
    ] as const)
      expect(profilI(rad)).toEqual(brevprofil('BH', form));
    expect(brevprofil('BH').skrift).toBe('osloSans');
    expect(brevprofil('BH').filer).toHaveProperty('oslologo.svg');
  });

  it.each(['TE', 'BH'] as const)('hører bare til formen den er frosset for, fra %s', (part) => {
    expect(settingForProfil(brevprofil(part, 'blankett'), part, 'blankett')).not.toBeNull();
    expect(settingForProfil(brevprofil(part, 'blankett'), part)).toBeNull();
    expect(settingForProfil(brevprofil(part), part, 'blankett')).toBeNull();
  });

  it('lager ikke PDF-en når en av vektene er endret siden brevet ble sendt (LV-U26)', async () => {
    const innhold = structuredClone(oppdraget(svarMedToFrister()));
    (innhold.brev as { brevprofil: brevpdf.Brevprofil }).brevprofil.filer[VEKTENE[1]!] = '0';
    await expect(brevdokument(innhold, 'n')).rejects.toThrow('endret siden brevet ble sendt');
  });

  it('bygger bare inn IBM Plex Sans i byggherrens blankett', async () => {
    const navn = [...skriftene(await pdfAv(svarMedPoster()))];
    expect(navn.length).toBeGreaterThan(0);
    expect(navn.every((n) => n!.startsWith('IBMPlexSans'))).toBe(true);
  });
});

describe('rutene i et brev med det ordinære hodet', () => {
  it('beholder hodet, skriften og hilsenen til byggherren og gjengir rutene', async () => {
    // Sporene skriver delene i blankettform før hodet og profilen byttes (#3164).
    const data = { ...svarMedPoster().data };
    delete data.blankettramme;
    const brevhode = {
      prosjektnavn: 'Nye Eksempel skole',
      kontraktsnavn: null,
      websak_saksnummer: null,
      avsender: {
        navn: 'Ola Berg',
        organisasjon: 'Byggherren KF',
        opplysninger: {
          organisasjonsnummer: null,
          organisasjonsform: null,
          forretningsadresse: null,
          postadresse: null,
          epost: null,
          telefon: null,
        },
      },
      mottaker: { navn: 'Per Moen', stilling: null, organisasjon: 'Totalentreprenøren AS' },
      kopi: [],
    };
    const merking = data.merking as string;
    const rad = {
      ...svarMedPoster(),
      data: {
        ...data,
        brevhode,
        rammetekst: rammetekst(brevhode, 'BH', merking, [], '8. oktober 2026'),
      },
    };
    const pdf = await pdfAv(rad);
    const lest = lesBrevPdf(pdf);
    expect(normaliser(lest)).toBe(normaliser(gjengiOppdrag(oppdraget(rad))!));
    expect(lest).toContain('Med vennlig hilsen\nOla Berg');
    expect([...skriftene(pdf)].every((n) => n!.startsWith('OsloSans'))).toBe(true);
  });
});

// ---------- Plasseringen på sidene ----------

interface Tegnet {
  side: number;
  x: number;
  hoeyre: number;
  y: number;
  tekst: string;
  artefakt: boolean;
  vekt: string;
}

/** Tegner brevet på et lerret der hvert tegn er halvparten så bredt som skriftstørrelsen. */
function plassert(rad: Journalrad, bunn = 80): Tegnet[] {
  const ut: Tegnet[] = [];
  let side = 1;
  let artefakt = false;
  const l: Lerret = {
    venstre: 45,
    bredde: 505,
    topp: 800,
    bunn,
    stoerrelse: 10.5,
    maal: (t, stil) => [...t].length * stil.str * 0.5,
    tekst: (tekst, x, y, stil) =>
      void ut.push({
        side,
        x,
        y,
        tekst,
        artefakt,
        hoeyre: x + l.maal(tekst, stil),
        vekt: stil.vekt,
      }),
    flate: () => {},
    strek: () => {},
    skille: () => {},
    delt: (tegn) => tegn(),
    artefakt: (tegn) => {
      artefakt = true;
      tegn();
      artefakt = false;
    },
    nySide: () => void side++,
  };
  const deler = deleneIPdf(brevteksten(rad)) as Blankettdel[];
  const ramme = rad.data.blankettramme as Blanketthode['ramme'];
  tegnBlanketten(l, deler, l.topp, { tittel: rad.data.brevtittel as string, ramme });
  return ut;
}
const finn = (tegnet: Tegnet[], tekst: string) => {
  const treff = tegnet.find((t) => t.tekst.startsWith(tekst));
  if (!treff) throw new Error(`«${tekst}» står ikke i brevet`);
  return treff;
};
const sisteMed = (tegnet: Tegnet[], tekst: string) => tegnet.map((t) => t.tekst).lastIndexOf(tekst);

describe('plasseringen av rutene på sidene', () => {
  it('avsnittene i samme del står i samme ramme, uten luften mellom delene (#3205)', () => {
    const felt = (ledetekst: string) => ({ art: 'felt' as const, ledetekst, tekst: [t('x')] });
    const rad = blankettrad('BH', 'K201-KOE-017-04', 'Svar', [
      delen('s1', 'vilkaar', '1 Vilkår for fristforlengelse', [felt('Årsakssammenheng')]),
      delen('s1', 'dagene', null, [felt('Kravet om antall dager')]),
      delen('s1', 'frister', '2 Fristforlengelse', [felt('Dagene')]),
    ]);
    const tegnet = plassert(rad);
    const y = (tekst: string) => finn(tegnet, tekst).y;
    const iDelen = y('Årsakssammenheng') - y('Kravet om antall dager');
    const overskriften = y('Vilkår for fristforlengelse') - y('Årsakssammenheng');
    expect(iDelen).toBeGreaterThan(0);
    expect(y('Kravet om antall dager') - y('Dagene') - overskriften).toBeGreaterThan(iDelen);
  });

  it('stiller tallene i en kolonne under hverandre til høyre', () => {
    const tegnet = plassert(svarMedPoster());
    const krevd = ['180 000 kr', '60 000 kr', '75 000 kr', '315 000 kr'].map((t) =>
      finn(tegnet, t)
    );
    expect(new Set(krevd.map((t) => t.hoeyre.toFixed(2))).size).toBe(1);
    expect(finn(tegnet, '140 000 kr').x).toBeGreaterThan(krevd[0]!.hoeyre);
  });

  it('sammendraget av kravene har tallene uthevet til høyre, på linjen til fristen (BL-11, #3165)', () => {
    const tegnet = plassert(samletBrev());
    const [beloepet, dagene] = [finn(tegnet, '36 000 kr'), finn(tegnet, '3 dager')];
    expect(dagene.hoeyre).toBeCloseTo(beloepet.hoeyre);
    expect([beloepet.vekt, dagene.vekt]).toEqual(['halvfet', 'halvfet']);
    const navnet = finn(tegnet, 'Ferdigstillelse');
    expect(navnet.y).toBe(dagene.y);
    expect(navnet.vekt).toBe('normal');
  });

  it('tabellen for fristene i kravet har dagene uthevet, og navnet i vanlig vekt (#3165)', () => {
    const tegnet = plassert(samletBrev());
    const vekten = (tekst: string) => tegnet.filter((t) => t.tekst.startsWith(tekst)).at(-1)!.vekt;
    expect(vekten('3 dager')).toBe('halvfet');
    expect(vekten('Ferdigstillelse')).toBe('normal');
  });

  it('setter hvert svar i raden til fristen, med vilkåret over kolonnen (BL-5)', () => {
    const tegnet = plassert(svarMedToFrister());
    const rad = (navn: string) => {
      const { y } = tegnet.filter((t) => t.tekst === navn)[0]!;
      return tegnet.filter((t) => t.y === y).map((t) => t.tekst);
    };
    expect(rad('Ferdigstillelse')).toEqual(['Ferdigstillelse', '10 dager', '3 dager', '6 dager']);
    expect(rad('Delfrist D2 Tett bygg')).toEqual([
      'Delfrist D2 Tett bygg',
      '6 dager',
      '0 dager',
      '6 dager',
    ]);
    const vilkaaret = finn(tegnet, 'Hvis kravet kom i tide');
    const svarene = tegnet.filter((t) => t.tekst === '6 dager' && t.x > vilkaaret.x);
    expect(svarene).toHaveLength(2);
    expect(svarene.every((t) => Math.abs(t.hoeyre - vilkaaret.hoeyre) < 0.01)).toBe(true);
  });

  it('flytter en rute som ikke får plass, hel til neste side, med innsigelsen, følgen og begrunnelsen', () => {
    const tegnet = plassert(svarMedPoster());
    const sidene = [
      'Særskilt varsel',
      '0 kr',
      'Ventetiden var',
      'Godkjent beløp hvis',
      '30 000 kr',
      'Bare to av',
    ].map((t) => tegnet.filter((x) => x.tekst.startsWith(t)).at(-1)!.side);
    expect(new Set(sidene).size).toBe(1);
    expect(finn(tegnet, 'Del ').side).toBe(1);
  });

  it('holder fotnotene ved tabellen og underskriften ved siste rute, uansett hvor siden slutter', () => {
    for (let bunn = 80; bunn < 420; bunn += 7) {
      const tegnet = plassert(svarMedTreInnsigelser(), bunn);
      const siden = (tekst: string) => finn(tegnet, tekst).side;
      expect(siden('* Hvis byggherren'), `bunn ${bunn}`).toBe(siden('Delfrist D2'));
      expect(siden('** Hvis i tillegg'), `bunn ${bunn}`).toBe(siden('Delfrist D2'));
      const siste = tegnet.filter((t) => t.tekst.startsWith('For Byggherren KF')).at(-1)!;
      const foer = tegnet[tegnet.indexOf(siste) - 1]!;
      expect(foer.side, `bunn ${bunn}`).toBe(siste.side);
      expect(Math.min(...tegnet.map((t) => t.y)), `bunn ${bunn}`).toBeGreaterThan(bunn);
    }
  });

  it('holder navnet på fristen sammen med starten på en begrunnelse som går over sideskiftet (BL-5)', () => {
    for (let ord = 100; ord < 1500; ord += 60) {
      const tegnet = plassert(svarMedTreInnsigelser(['stans '.repeat(ord), FRISTGRUNNER[1]!]));
      const i = sisteMed(tegnet, 'Delfrist D2 Tett bygg');
      expect(tegnet[i + 2]!.side, `${ord} ord`).toBe(tegnet[i]!.side);
      const f = sisteMed(tegnet, 'Ferdigstillelse');
      expect(tegnet[f + 2]!.side, `${ord} ord`).toBe(tegnet[f]!.side);
      expect(tegnet.at(-1)!.side).toBeGreaterThan(1);
    }
  });

  it('gjentar kolonnenavnene som artefakt når en tabell fortsetter på neste side', async () => {
    const rad = svarMedPoster();
    const del = brevteksten(rad)[2]!;
    if (del.oppbygning?.art !== 'blankett') throw new Error('delen er ikke i blankettform');
    const tabellen = del.oppbygning.ruter[1]!;
    if (tabellen.art !== 'tabell') throw new Error('delen har ingen tabell');
    const [foerste] = tabellen.rader;
    for (let i = 5; i < 60; i++)
      tabellen.rader.push({ ...structuredClone(foerste!), noekkel: `P${i}` });
    del.laast = laastMedOppbygning(del)!;
    const tegnet = plassert(rad);
    const navnene = tegnet.filter((t) => t.tekst === 'Subsidiært*');
    expect(navnene.map((t) => t.artefakt)).toEqual([
      false,
      true,
      ...navnene.slice(2).map(() => true),
    ]);
    expect(navnene.map((t) => t.side)).toEqual(navnene.map((_, i) => navnene[0]!.side + i));
    expect(finn(tegnet, 'Sum med fast').side).toBe(navnene.at(-1)!.side);
    // Den leste PDF-en har dem bare én gang.
    expect(lesBrevPdf(await pdfAv(rad)).split('Subsidiært*')).toHaveLength(2);
  });

  type Tabell = Extract<Blankettdel['ruter'][number], { art: 'tabell' }>;
  const medTabellen = (gjelder: Tabell['gjelder'], kolonner: string[], rader: string[][]) =>
    plassert(
      blankettrad('BH', 'K201-KOE-017-04', 'Svar', [
        delen('s', 'sammendrag', 'Tabellen', [
          {
            art: 'tabell',
            gjelder,
            kolonner: kolonner.map((overskrift) => ({ overskrift })),
            rader: rader.map((celler, i) => ({
              noekkel: gjelder === 'kravpost' ? celler[0]! : `r${i}`,
              celler: celler.map((tekst) => ({ tekst: [t(tekst)] })),
            })),
          },
        ]),
      ])
    );
  const LANGT_SVAR = 'Byggherren gjør gjeldende at varselet kom for sent. '.repeat(6).trim();

  it.each<[string, Tabell['gjelder'], string[], string[][]]>([
    [
      'sammendraget',
      'del',
      ['Del', 'Totalentreprenørens krav', 'Byggherrens svar'],
      [
        ['1 Forholdet', 'Irregulær endring (punkt 32.1)', LANGT_SVAR],
        ['2 Fristforlengelse', 'Sluttfristen', 'Byggherren avslår kravet.'],
      ],
    ],
    [
      'kravpostene, i kolonnen med fast bredde',
      'kravpost',
      ['Nr.', 'Kravpost', 'Oppgjør', 'Krevd'],
      [['P1', LANGT_SVAR, 'Kontraktsenhetsprisoppgjør', 'Etter regning']],
    ],
    [
      'fristene, i kolonnen til høyre',
      'frist',
      ['Frist', 'Krevd', 'Godkjent fristforlengelsesberegningsgrunnlag'],
      [[LANGT_SVAR, 'Ti', 'Ti']],
    ],
  ])('deler ingen ord i %s når de får plass (#3321)', (_, gjelder, kolonner, rader) => {
    const tegnede = new Set(
      medTabellen(gjelder, kolonner, rader).flatMap(({ tekst }) => tekst.split(' '))
    );
    const ordene = [...kolonner, ...rader.flat()].flatMap((tekst) => tekst.split(' '));
    expect(ordene.filter((o) => !tegnede.has(o))).toEqual([]);
  });

  it('deler bare ordet som ikke får plass ved siden av de andre, uten å miste tegn (#3321)', () => {
    const langt = 'abcdefghij'.repeat(12);
    const tegnet = medTabellen(
      'del',
      ['Del', 'Krav', 'Byggherrens svar'],
      [['1 Forholdet', langt, 'Fristforlengelsen avslås.']]
    );
    const bitene = tegnet.filter(({ tekst }) => tekst.length > 5 && langt.includes(tekst));
    expect(bitene.map(({ tekst }) => tekst).join('')).toBe(langt);
    expect(tegnet.map(({ tekst }) => tekst)).toContain('Fristforlengelsen');
    expect(Math.max(...bitene.map(({ hoeyre }) => hoeyre))).toBeLessThan(
      finn(tegnet, 'Byggherrens').x
    );
  });

  it('setter et kort brev på én side', () => {
    expect(plassert(svarUtenGrunnlag()).at(-1)!.side).toBe(1);
  });
});
