/**
 * Brevene i `docs/design/prototyper/brevblankett.html` skrevet i blankettform (#3165). Prototypen er
 * fasit for ordlyden, så brevene leses av den og er ikke skrevet på nytt her. 6 B er ikke med, for
 * kravet om påløpt beløp venter på #1434.
 */
import prototypen from '../../../../docs/design/prototyper/brevblankett.html?raw';
import {
  SAMMENDRAGET,
  innsigelsesnoekkel,
  laastMedOppbygning,
} from '#kjerne/innganger/blankett.ts';
import type {
  Avsnitt,
  Blankett,
  Blankettcelle,
  Blankettkolonne,
  Blankettledd,
  Blankettrad,
  Blankettradrute,
  Blankettramme,
  Blankettrute,
  Referansefelt,
} from '#kjerne/typer.ts';

export interface Blankettbrevet {
  /** Eksempelet, som «3 krav» eller «12 A». */
  id: string;
  tittel: string;
  /** `null` for utsnittene i eksempel 6, som ikke er hele brev. */
  ramme: Blankettramme | null;
  avsnitt: Avsnitt[];
  /** Arket i prototypen, med delnumrene satt inn. */
  ark: Element;
}

type Tabell = Extract<Blankettrute, { art: 'tabell' }>;

/** Navnet på hvert ark, i rekkefølgen i prototypen. */
const NAVNENE: Record<string, (string | null)[]> = {
  'enkelt-krav': ['1 krav', '1 svar'],
  'vederlag-ubesvart': ['2 krav', '2 svar'],
  'vederlag-felles-innsigelse': ['3 krav', '3 svar'],
  frist: ['4 krav', '4 svar'],
  'samlet-svar': ['5 svar'],
  regningsarbeid: ['6 A krav', '6 A svar', null, null],
  forhold: ['7 påberopelse', '7 svar'],
  'rene-varsler': ['8 A', '8 B'],
  'ny-versjon': ['9 krav'],
  'samlet-krav': ['10 krav'],
  'flere-innsigelser': ['11 svar'],
  foresporsel: ['12 forespørsel', '12 A', '12 B'],
};

const ren = (tekst: string) => tekst.replace(/\u00ad/g, '').replace(/[ \n\t]+/g, ' ');
const teksten = (e: Element | null | undefined) => ren(e?.textContent ?? '').trim();

/** Linjene i et element, delt ved linjeskiftene. */
function linjene(e: Element): string[] {
  const kopi = e.cloneNode(true) as Element;
  kopi.querySelector('.et')?.remove();
  for (const br of kopi.querySelectorAll('br')) br.replaceWith('\n');
  return (kopi.textContent ?? '')
    .split('\n')
    .map((l) => ren(l).trim())
    .filter(Boolean);
}

function leddene(fra: Element, medStandpunkt = true): Blankettledd[] {
  const ut: Blankettledd[] = [];
  const gaa = (n: Node, standpunkt: boolean) => {
    if (n.nodeType === Node.TEXT_NODE || (n as Element).tagName === 'BR') {
      const tekst = n.nodeType === Node.TEXT_NODE ? ren(n.textContent ?? '') : ' ';
      if (tekst) ut.push({ art: 'tekst', tekst, ...(standpunkt ? { standpunkt: true } : {}) });
      return;
    }
    const e = n as Element;
    const med = standpunkt || (medStandpunkt && e.tagName === 'B');
    if (e.matches('[data-vis]'))
      ut.push({
        art: 'delhenvisning',
        del: Number(e.textContent),
        ...(med && { standpunkt: med }),
      });
    else if (e.matches('.brevref'))
      ut.push({
        art: 'brevhenvisning',
        tekst: teksten(e),
        kilde: { dokument: e.getAttribute('title')! },
        ...(med && { standpunkt: med }),
      });
    else e.childNodes.forEach((b) => gaa(b, med));
  };
  fra.childNodes.forEach((n) => gaa(n, false));
  const [foerste, siste] = [ut[0], ut.at(-1)];
  if (foerste?.art === 'tekst') foerste.tekst = foerste.tekst.trimStart();
  if (siste?.art === 'tekst') siste.tekst = siste.tekst.trimEnd();
  return ut.filter((l) => l.art !== 'tekst' || l.tekst !== '');
}

/** Tallet som et eget ledd når cellen bare har et beløp eller et antall dager. */
function verdien(tekst: string): Blankettledd[] {
  if (!tekst) return [];
  const [, tall, enhet] = /^(\d[\d ]*) (kr|dager)$/.exec(tekst.replace(/\u00a0/g, ' ')) ?? [];
  if (tall === undefined) return [{ art: 'tekst', tekst }];
  const verdi = Number(tall.replace(/ /g, ''));
  return [
    enhet === 'kr'
      ? { art: 'beloep', beloep: verdi, tekst }
      : { art: 'dager', dager: verdi, tekst },
  ];
}

function cellen(e: Element): Blankettcelle {
  const kopi = e.cloneNode(true) as Element;
  const ledetekst = kopi.querySelector('.et');
  const tillegg = kopi.querySelector('br + .gr');
  ledetekst?.remove();
  tillegg?.remove();
  for (const br of kopi.querySelectorAll('br')) br.replaceWith(' ');
  const [, tekst = '', merke] = /^(.*?)(\*+)?$/.exec(teksten(kopi))!;
  return {
    ...(ledetekst ? { ledetekst: teksten(ledetekst) } : {}),
    tekst: kopi.querySelector('[data-vis]')
      ? leddene(kopi, false)
      : e.matches('.sammendrag td') && kopi.querySelector('b')
        ? // Tallet er uthevet i prototypen og et eget ledd uten standpunkt i brevet (#3165).
          leddene(kopi).flatMap((l) => {
            const [verdi] = l.art === 'tekst' && l.standpunkt ? verdien(l.tekst) : [];
            return verdi && verdi.art !== 'tekst' ? [verdi] : [l];
          })
        : verdien(tekst),
    ...(merke ? { merke } : {}),
    ...(tillegg ? { tillegg: teksten(tillegg) } : {}),
  };
}

function kolonnen(e: Element): Blankettkolonne {
  const { tekst, merke } = cellen(e);
  const overskrift = tekst.map((l) => ('tekst' in l ? l.tekst : '')).join('');
  return {
    overskrift,
    ...(merke ? { merke, vilkaar: 'fotnoten' as const } : {}),
    ...(!merke && overskrift.startsWith('Hvis') ? { vilkaar: 'overskriften' as const } : {}),
  };
}

/** Rutene i ett ark, samlet i delene. */
class Arket {
  readonly avsnitt: { overskrift?: string; punkt: string; oppbygning: Blankett }[] = [];
  private readonly brukte = new Map<string, number>();
  private tabell: Tabell | null = null;
  private rad: Blankettrad | null = null;

  nyDel(punkt: string, overskrift?: string) {
    const nummer = /^(\d+) /.exec(overskrift ?? '')?.[1];
    this.avsnitt.push({
      punkt,
      ...(overskrift === undefined ? {} : { overskrift }),
      oppbygning: {
        art: 'blankett',
        ...(nummer === undefined ? {} : { del: Number(nummer) }),
        ruter: [],
      },
    });
    this.tabell = null;
    this.rad = null;
  }

  private legg(rute: Blankettrute) {
    if (!this.avsnitt.length) {
      const { rad } = this;
      this.nyDel('utsnittet');
      this.rad = rad;
    }
    this.avsnitt.at(-1)!.oppbygning.ruter.push(rute);
  }

  private leggUnder(rute: Blankettradrute) {
    if (this.rad) (this.rad.ruter ??= []).push(rute);
    else this.legg(rute);
  }

  private noekkel(): string {
    const grunn = this.rad?.noekkel ?? this.avsnitt.at(-1)!.punkt;
    const nr = (this.brukte.get(grunn) ?? 0) + 1;
    this.brukte.set(grunn, nr);
    return nr === 1 ? grunn : innsigelsesnoekkel(grunn, String(nr));
  }

  private felt(e: Element): Blankettradrute {
    const ledetekst = teksten(e.querySelector('.et'));
    const resten = e.cloneNode(true) as Element;
    resten.querySelector('.et')?.remove();
    if (e.matches('.fri, .fri *')) {
      const navnene = [...e.querySelectorAll('dt')];
      return {
        art: 'utdypning',
        ledetekst,
        tekster: navnene.length
          ? navnene.map((dt) => ({
              noekkel: teksten(dt),
              navn: teksten(dt),
              tekst: teksten(dt.nextElementSibling),
            }))
          : [{ noekkel: this.noekkel(), tekst: teksten(resten) }],
      };
    }
    return { art: 'felt', ...(ledetekst ? { ledetekst } : {}), tekst: leddene(resten) };
  }

  private svarrad(e: Element): Blankettradrute {
    const [spoersmaal, svar, verdi] = [...e.children] as [Element, Element, Element?];
    if (e.matches('.tallrad')) {
      const [, ledetekst = '', vilkaar] = /^(.*?)(?: (hvis .*))?$/.exec(teksten(spoersmaal))!;
      return {
        art: 'tallrad',
        ledetekst,
        ...(vilkaar ? { vilkaar } : {}),
        verdi: verdien(teksten(svar)),
      };
    }
    const [ledetekst, tillegg] = linjene(spoersmaal);
    return {
      art: 'felt',
      ledetekst: ledetekst!,
      ...(tillegg ? { tillegg } : {}),
      tekst: leddene(svar),
      ...(teksten(verdi) ? { verdi: verdien(teksten(verdi)) } : {}),
    };
  }

  private nyRad(e: Element): Blankettrad {
    const celler = [...e.children].map(cellen);
    return { noekkel: teksten(e.children[0]!.querySelector('b') ?? e.children[0]), celler };
  }

  private nyTabell(gjelder: Tabell['gjelder'], hode: Element) {
    this.tabell = { art: 'tabell', gjelder, kolonner: [...hode.children].map(kolonnen), rader: [] };
    this.legg(this.tabell);
  }

  rute(e: Element) {
    if (e.matches('.hode')) this.nyTabell(e.matches('.frist') ? 'frist' : 'kravpost', e);
    else if (e.matches('.sum')) {
      this.tabell!.sum = [...e.children].map(cellen);
      this.rad = null;
    } else if (e.matches('.post, .frist')) {
      this.rad = this.nyRad(e);
      this.tabell!.rader.push(this.rad);
      if (e.matches('.frist')) this.rad = null;
    } else if (e.matches('.under')) {
      const felt = e.children[1]!;
      this.leggUnder(this.felt(felt));
    } else if (e.matches('.ph')) {
      this.rad = this.nyRad(e);
      this.legg({
        art: 'post',
        gjelder: e.matches('.dager') ? 'frist' : 'kravpost',
        rad: this.rad,
      });
    } else if (e.matches('.sv')) this.leggUnder(this.svarrad(e));
    else if (e.matches('.celler')) for (const c of e.children) this.legg(this.felt(c));
    else if (e.matches('.hvis:not(.fri)')) {
      const tekst = leddene(e, false);
      const gjelder = tekst.findIndex((l) => l.art === 'tekst' && l.tekst.includes('gjelder'));
      const deler = tekst
        .slice(0, gjelder)
        .flatMap((l) => (l.art === 'delhenvisning' ? l.del : []));
      this.legg({ art: 'forutsetning', tekst, deler });
    } else if (e.matches('.felt')) this.leggUnder(this.felt(e));
    else if (e.matches('table')) {
      const [hode, ...rader] = [...e.querySelectorAll('tr')];
      const gjelder = e.matches('.fristtabell')
        ? 'frist'
        : e.matches('.sammendrag')
          ? 'del'
          : 'kravpost';
      this.nyTabell(gjelder, hode!);
      for (const r of rader)
        if (r.matches('.sum')) this.tabell!.sum = [...r.children].map(cellen);
        else this.tabell!.rader.push(this.nyRad(r));
    }
  }

  fotnotene(e: Element) {
    const linjer = [document.createElement('p')];
    for (const n of [...e.childNodes])
      if ((n as Element).tagName === 'BR') linjer.push(document.createElement('p'));
      else linjer.at(-1)!.append(n.cloneNode(true));
    this.tabell!.fotnoter = linjer.map((l) => {
      const [foerste, ...resten] = leddene(l, false);
      const [, merke = '', tekst = ''] = /^(\*+) (.*)$/.exec((foerste as { tekst: string }).tekst)!;
      return { merke, tekst: [{ art: 'tekst', tekst }, ...resten] };
    });
  }

  boks(e: Element) {
    this.rad = null;
    for (const barn of e.children) {
      if (barn.matches('.tit')) {
        const navn = teksten(barn);
        this.nyDel(barn.getAttribute('data-del') ?? SAMMENDRAGET, navn);
      } else this.rute(barn);
    }
    this.rad = null;
  }
}

const referansen = (e: Element): Referansefelt => ({
  etikett: teksten(e.querySelector('.et')),
  verdier: linjene(e),
});

function rammenI(ark: Element): Blankettramme | null {
  const hode = ark.querySelector('.hodefelt');
  if (!hode) return null;
  const [sak, brev, dato, fra, til] = [...hode.querySelectorAll('.celler > div')].map(referansen);
  const underskrift = ark.querySelector('.underskrift')!;
  const fordelt = new Map(
    [...ark.querySelectorAll('.fordeling .felt')].map((e) => {
      const f = referansen(e);
      return [f.etikett, { ...f, verdier: f.verdier.flatMap((v) => v.split(' · ')) }];
    })
  );
  const valgfri = (e: Element | null) => (e ? teksten(e) : null);
  return {
    prosjekt: teksten(ark.querySelector('.prosjekt b')),
    kontrakt: teksten(ark.querySelector('.prosjekt span')),
    merknad: teksten(ark.querySelector('.topp span')) || null,
    sak: sak!,
    brev: brev!,
    dato: dato!,
    fra: fra!,
    til: til!,
    viser_til: [...hode.querySelectorAll(':scope > .felt')].map((e) => ({
      etikett: teksten(e.querySelector('.et')),
      linjer: linjene(e).map((l) => {
        const [, foer = '', ref = ''] = /^(.*? i )(K201-.*)$/.exec(l)!;
        return [
          { art: 'tekst' as const, tekst: foer },
          {
            art: 'brevhenvisning' as const,
            tekst: ref,
            kilde: { dokument: ref.split(' ')[0]! },
          },
        ];
      }),
    })),
    underskrift: {
      overskrift: teksten(underskrift.querySelector('.tit')),
      navn: [...underskrift.querySelectorAll('b')].map((b) => ({
        etikett: valgfri(b.parentElement!.querySelector('.et')),
        navn: teksten(b),
        stilling: valgfri(b.parentElement!.querySelector('.stilling')),
        telefon: valgfri(b.parentElement!.querySelector('.liten')),
      })),
      bekreftelse: valgfri(underskrift.querySelector('.bekreftet')),
    },
    vedlegg: fordelt.get('Vedlegg') ?? null,
    kopi: fordelt.get('Kopi') ?? null,
    bunntekst: [...ark.querySelectorAll('footer > *')].map(teksten),
  };
}

/** Delnumrene slik skriptet i prototypen setter dem i et helt brev. */
function nummerer(ark: Element) {
  if (!ark.querySelector('.hodefelt')) return;
  const nummer = new Map<string | null, number>();
  ark.querySelectorAll('[data-del]').forEach((tittel, i) => {
    tittel.querySelector('.nummer')!.textContent = String(i + 1);
    nummer.set(tittel.getAttribute('data-del'), i + 1);
  });
  for (const ref of ark.querySelectorAll('[data-vis]'))
    ref.textContent = String(nummer.get(ref.getAttribute('data-vis')));
}

function brevet(id: string, ark: Element): Blankettbrevet {
  nummerer(ark);
  const a = new Arket();
  for (const e of ark.children) {
    if (e.matches('.note')) a.fotnotene(e);
    else if (e.matches('.bl:not(.hodefelt), .svarpost')) a.boks(e);
  }
  return {
    id,
    tittel: teksten(ark.querySelector('.topp b')),
    ramme: rammenI(ark),
    avsnitt: a.avsnitt.map((x) => ({ gjelder: 'elementet', ...x, laast: laastMedOppbygning(x)! })),
    ark,
  };
}

/** Brevene i prototypen, i rekkefølgen de står. */
export function blankettbrevene(): Blankettbrevet[] {
  const dokumentet = new DOMParser().parseFromString(prototypen, 'text/html');
  return Object.entries(NAVNENE).flatMap(([seksjon, navn]) => {
    const arkene = [...dokumentet.querySelectorAll(`#${seksjon} .ark`)];
    if (arkene.length !== navn.length)
      throw new Error(`Eksempelet ${seksjon} i prototypen har ${arkene.length} brev`);
    return arkene.flatMap((ark, i) => (navn[i] ? brevet(navn[i], ark) : []));
  });
}
