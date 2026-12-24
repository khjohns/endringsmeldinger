/**
 * Leser A: reglene i `vedtaket.md` (utkast 9) skrevet som kode, for prøven av om teksten er entydig (#3462).
 *
 * Forløpet regnes ut én gang for hver rekkefølge brev med samme dato kan ha (punkt 4), og én gang for hver
 * rimelige lesning av en uklar setning. Gir rekkefølgene ulikt svar, er feltet `UAVKLART`. Gir lesningene
 * ulikt svar, er feltet `U`. En lesning prøves bare når forløpet kommer til setningen den gjelder.
 */
import { U, UAVKLART } from './format.ts';
import type { Brev, Dag, Forloep, Kravpost, Leser, PostSvar, Punkt, Svar, Utsagn, Varsel } from './format.ts';

type Merke = typeof U | typeof UAVKLART;
type Ting<H extends Utsagn['hva']> = Extract<Utsagn, { hva: H }>;
interface Hendelse {
  u: Utsagn;
  dag: Dag;
  brev: string;
}

// ---------------------------------------------------------------------------------------------------------
// Lesningene. `velg` gir nummeret på lesningen i denne kjøringen. Navnene står igjen i `hull`.

let valg: { navn: string; nr: number; antall: number }[] = [];
function velg(navn: string, antall = 2): number {
  for (const v of valg) if (v.navn === navn) return v.nr;
  valg.push({ navn, nr: 0, antall });
  return 0;
}
function nesteValg(): boolean {
  while (valg.length > 0) {
    const siste = valg[valg.length - 1];
    if (siste.nr + 1 < siste.antall) {
      siste.nr++;
      return true;
    }
    valg.pop();
  }
  return false;
}

const punktAv = (v: Varsel): Punkt => v.slice(0, v.indexOf(':')) as Punkt;
const brevAv = (v: Varsel): string => v.slice(v.indexOf(':') + 1);

// ---------------------------------------------------------------------------------------------------------
// Rekkefølgen (punkt 1 og 4)

/** Om rekkefølgen mellom de to utsagnene kan bety noe. For mye her koster bare tid. */
function avhengige(a: Utsagn, b: Utsagn): boolean {
  return ensidig(a, b) || ensidig(b, a);
}
function ensidig(a: Utsagn, b: Utsagn): boolean {
  switch (a.hva) {
    case 'krever':
      return (
        b.hva === 'krever' ||
        b.hva === 'trekker kravet' ||
        b.hva === 'trekker påberopelsen' ||
        b.hva === 'godtar avslaget på forholdet' ||
        b.hva === 'om varselet'
      );
    case 'trekker påberopelsen':
      return b.hva === 'påberoper på nytt' || b.hva === 'om varselet' || b.hva === 'godtar avslaget på forholdet';
    case 'påberoper på nytt':
      return b.hva === 'godtar avslaget på forholdet' || b.hva === 'om varselet';
    case 'avslår forholdet':
      return b.hva === 'gir endringsordre' || b.hva === 'godtar avslaget på forholdet';
    case 'gir endringsordre':
      return b.hva === 'godtar avslaget på forholdet';
    case 'om varselet':
      return (
        ((b.hva === 'om varselet' || b.hva === 'godtar innsigelsen' || b.hva === 'innsigelsen kom for sent') &&
          b.varsel === a.varsel) ||
        (b.hva === 'retter datoen' && b.brev === brevAv(a.varsel))
      );
    case 'godtar innsigelsen':
      return (b.hva === 'innsigelsen kom for sent' && b.varsel === a.varsel) || b.hva === 'svarer på beløpet';
    case 'svarer på beløpet':
      return b.hva === 'svarer på beløpet' && b.versjon === a.versjon;
    case 'godtar beløpet':
      return b.hva === 'godtar beløpet';
    case 'retter datoen':
      return b.hva === 'retter datoen' && b.brev === a.brev;
    default:
      return false;
  }
}

/** Et brev som viser til et annet brev, ble sendt etter det (formatet, `Brev.utsagn`). */
function viserTil(b: Brev, annet: Brev): boolean {
  const versjon = (v: string) => v === annet.id || annet.utsagn.some((x) => x.hva === 'krever' && x.versjon === v);
  for (const u of b.utsagn) {
    switch (u.hva) {
      case 'trekker kravet':
      case 'svarer på beløpet':
        if (versjon(u.versjon)) return true;
        break;
      case 'godtar beløpet':
        if (u.svar === annet.id) return true;
        break;
      case 'godtar innsigelsen':
      case 'innsigelsen kom for sent':
      case 'om varselet':
        if (brevAv(u.varsel) === annet.id) return true;
        break;
      case 'retter datoen':
        if (u.brev === annet.id) return true;
        break;
      case 'krever':
        for (const p of u.poster) if (p.varsler?.some((v) => brevAv(v) === annet.id)) return true;
        break;
    }
  }
  return false;
}

function permutasjoner<T>(liste: T[]): T[][] {
  if (liste.length < 2) return [liste];
  const ut: T[][] = [];
  liste.forEach((x, i) => {
    for (const rest of permutasjoner([...liste.slice(0, i), ...liste.slice(i + 1)])) ut.push([x, ...rest]);
  });
  return ut;
}

/** Alt i et brev har samme dato. Rekkefølgen i brevet varieres bare når den kan bety noe. */
function innenBrevet(b: Brev): Hendelse[][] {
  const h = b.utsagn.map((u) => ({ u, dag: b.dag, brev: b.id }));
  for (let i = 0; i < h.length; i++)
    for (let j = i + 1; j < h.length; j++) if (avhengige(h[i].u, h[j].u)) return permutasjoner(h);
  return [h];
}

function rekkefoelger(brev: Brev[], dagFor: (b: Brev) => Dag): Hendelse[][] {
  const n = brev.length;
  const sortert = brev.slice().sort((a, b) => dagFor(a) - dagFor(b));
  const varianter = sortert.map(innenBrevet);
  let ut: Hendelse[][] = [[]];
  let i = 0;
  while (i < n) {
    let j = i + 1;
    while (j < n && dagFor(sortert[j]) === dagFor(sortert[i])) j++;
    const gruppe = j - i === 1 ? [[i]] : sammeDag(sortert, i, j);
    if (gruppe.length === 1 && gruppe[0].every((k) => varianter[k].length === 1)) {
      for (const forst of ut) for (const k of gruppe[0]) for (const h of varianter[k][0]) forst.push(h);
    } else {
      const nye: Hendelse[][] = [];
      for (const g of gruppe) {
        let deler: Hendelse[][] = [[]];
        for (const k of g) deler = deler.flatMap((d) => varianter[k].map((v) => [...d, ...v]));
        for (const forst of ut) for (const d of deler) nye.push([...forst, ...d]);
      }
      ut = nye;
    }
    i = j;
  }
  return ut;
}

/** Rekkefølgene brevene fra og med `fra` til `til` kan ha. To naboer som ikke påvirker hverandre, prøves i én rekkefølge. */
function sammeDag(brev: Brev[], fra: number, til: number): number[][] {
  const m = til - fra;
  const foer: boolean[][] = [];
  const avh: boolean[][] = [];
  for (let a = 0; a < m; a++) {
    foer.push([]);
    avh.push([]);
    for (let b = 0; b < m; b++) foer[a][b] = a !== b && viserTil(brev[fra + b], brev[fra + a]);
  }
  for (let a = 0; a < m; a++)
    for (let b = 0; b < m; b++)
      avh[a][b] =
        foer[a][b] ||
        foer[b][a] ||
        brev[fra + a].utsagn.some((x) => brev[fra + b].utsagn.some((y) => avhengige(x, y)));
  const ut: number[][] = [];
  const brukt = new Array<boolean>(m).fill(false);
  const rad: number[] = [];
  const gaa = (): void => {
    if (rad.length === m) {
      ut.push(rad.map((k) => k + fra));
      return;
    }
    const sist = rad[rad.length - 1];
    neste: for (let k = 0; k < m; k++) {
      if (brukt[k]) continue;
      if (sist !== undefined && sist > k && !avh[sist][k]) continue;
      for (let a = 0; a < m; a++) if (!brukt[a] && foer[a][k]) continue neste;
      brukt[k] = true;
      rad.push(k);
      gaa();
      rad.pop();
      brukt[k] = false;
    }
  };
  gaa();
  return ut;
}

// ---------------------------------------------------------------------------------------------------------
// Ett forløp i én rekkefølge

interface Resultat {
  svar: Svar;
  /** Antall utsagn som godtar noe den andre ennå ikke hadde sagt i denne rekkefølgen. */
  tomme: number;
}

function regnUt(f: Forloep, h: Hendelse[]): Resultat {
  let krav: string | null = null;
  let eldre: string[] = [];
  let endringsordre = false;
  let forholdet: 'ingen' | 'avslag' | 'ordre' = 'ingen';
  let avslagSagt = false;
  let paaberopt: 'står' | 'trukket' | 'godtatt avslag' = 'står';
  let borteFra = -1;
  let paaNytt = -1;
  let trukketFoerNytt = -1;
  let tomme = 0;

  for (let i = 0; i < h.length; i++) {
    const u = h[i].u;
    switch (u.hva) {
      case 'krever': // Punkt 4: Det siste totalentreprenøren har sagt om kravet, gjelder.
        krav = u.versjon;
        eldre.push(u.versjon);
        break;
      case 'trekker kravet': {
        eldre = eldre.filter((v) => v !== u.versjon);
        if (krav !== u.versjon) break;
        krav = null;
        // Punkt 3, 4 og 8: Teksten sier ikke om den forrige versjonen gjelder igjen.
        if (eldre.length > 0) {
          if (velg('forrige versjon etter trekk') === 1) krav = eldre[eldre.length - 1];
          else eldre = [];
        }
        break;
      }
      case 'trekker påberopelsen': // Formatet: Kravene er da også trukket.
        krav = null;
        eldre = [];
        paaberopt = 'trukket';
        borteFra = i;
        break;
      case 'godtar avslaget på forholdet':
        // Punkt 4: Å godta noe er å godta det den andre hadde sagt da.
        if (!avslagSagt) {
          tomme++;
          break;
        }
        if (forholdet === 'ordre' && velg('godtar et avslag som ikke står') === 1) break;
        krav = null; // Formatet: Kravene faller da også bort.
        eldre = [];
        paaberopt = 'godtatt avslag';
        borteFra = i;
        break;
      case 'påberoper på nytt': // Punkt 7
        if (paaberopt === 'trukket' || (paaberopt === 'godtatt avslag' && velg('på nytt etter godtatt avslag') === 0)) {
          paaNytt = i;
          trukketFoerNytt = borteFra;
        }
        paaberopt = 'står';
        break;
      case 'avslår forholdet':
        avslagSagt = true;
        // Punkt 4 (det siste byggherren har sagt) mot raden 32.2 («en endringsordre står uansett»).
        if (endringsordre && velg('avslag etter endringsordre') === 1) endringsordre = false;
        forholdet = 'avslag';
        break;
      case 'gir endringsordre': // Raden 32.2. Totalentreprenøren kan ikke endre det (punkt 4).
        endringsordre = true;
        forholdet = 'ordre';
        break;
      case 'godtar innsigelsen': {
        let sagt = false;
        for (let k = 0; k < i && !sagt; k++) {
          const x = h[k].u;
          sagt = x.hva === 'om varselet' && x.varsel === u.varsel && x.sier !== 'i tide';
        }
        if (!sagt) tomme++;
        break;
      }
    }
  }

  const svar: Svar = { krav, poster: {}, sum: 0, endringsordre };
  if (krav === null) return { svar, tomme };

  let sum = 0;
  const versjonen = h.find((x) => x.u.hva === 'krever' && x.u.versjon === krav)!;
  for (const post of (versjonen.u as Ting<'krever'>).poster) {
    const p = lesPost(f, h, krav, versjonen.brev, post, endringsordre, paaNytt, trukketFoerNytt);
    svar.poster[post.id] = p;
    // Punkt 6: Bare det som er avklart, regnes med i summen.
    if (typeof p.avklart === 'number') sum += p.avklart;
  }
  svar.sum = sum;
  return { svar, tomme };
}

/** Varslene kravposten bygger på (punkt 2). */
function bygger(h: Hendelse[], post: Kravpost, brev: string): Varsel[] {
  let liste: Varsel[];
  if (post.varsler !== null && post.varsler.length > 0) {
    liste = post.varsler.filter((v, i, alle) => alle.indexOf(v) === i);
  } else {
    // Punkt 2: «Viser de ikke til noe varsel, er kravet selv varselet.» Versjonen, eller kravet da det først kom?
    let kravet = brev;
    const foerste = h.find((x) => x.u.hva === 'krever' && x.u.poster.some((q) => q.id === post.id));
    if (foerste !== undefined && foerste.brev !== brev && post.punkt !== '33.6.1' && velg('kravet selv') === 1)
      kravet = foerste.brev;
    liste = [`${post.punkt}:${kravet}`];
  }
  // Raden 33.6.1: «Dagene. Hver ny versjon er et nytt varsel.» Gjelder det også når kravet ikke sier det?
  if (post.punkt.startsWith('33.')) {
    const dagene: Varsel = `33.6.1:${brev}`;
    if (!liste.includes(dagene) && velg('dagene er et eget varsel') === 1) liste = [...liste, dagene];
  }
  return liste;
}

interface Innsigelse {
  sier: 'for sent' | 'ikke varslet';
  godtatt: boolean;
  godtattNaar: number;
}

function lesPost(
  f: Forloep,
  h: Hendelse[],
  versjon: string,
  kravbrev: string,
  post: Kravpost,
  endringsordre: boolean,
  paaNytt: number,
  trukketFoerNytt: number,
): PostSvar {
  // --- Hva er beløpet? (punkt 3, 4 og 5). Spørsmålet gjelder denne versjonen.
  let bh: number | undefined;
  let te: number | undefined;
  let hvisForSent: number | undefined;
  let hvisForSentEndret = -1;
  for (let i = 0; i < h.length; i++) {
    const u = h[i].u;
    if (u.hva === 'svarer på beløpet' && u.versjon === versjon) {
      // Punkt 4: Et svar som ikke nevner kravposten eller tilfellet, endrer det ikke.
      const b = u.beloep[post.id];
      if (b !== undefined) bh = b;
      const s = u.hvisForSent?.[post.id];
      if (s !== undefined && s !== hvisForSent) {
        hvisForSent = s;
        hvisForSentEndret = i;
      }
    } else if (u.hva === 'godtar beløpet' && (u.poster === undefined || u.poster.includes(post.id))) {
      for (const x of h) {
        if (x.brev !== u.svar || x.u.hva !== 'svarer på beløpet' || x.u.versjon !== versjon) continue;
        const b = x.u.beloep[post.id];
        if (b !== undefined) te = b;
      }
    }
  }
  let enige: number | null = null;
  if (bh !== undefined) {
    // Punkt 5: Byggherren har godtatt det som er krevd, eller totalentreprenøren har godtatt byggherrens beløp.
    // Punkt 4: De har godtatt det byggherren hadde sagt da. Har byggherren siden sagt noe annet, er de ikke enige.
    if (bh === post.beloep || te === bh) enige = bh;
    else if (bh > post.beloep && velg('mer enn krevd') === 1) enige = post.beloep;
  }

  // --- Kom varselet i tide? (punkt 3 og 4)
  const varsler = bygger(h, post, kravbrev);
  const innsigelser: Exclude<PostSvar['innsigelser'], Merke> = {};
  const spoersmaal: Varsel[] = [];
  const godtatte: { v: Varsel; naar: number }[] = [];
  let aapen = false;

  for (const v of varsler) {
    const punkt = punktAv(v);
    const brevet = brevAv(v);
    let dato: Dag | undefined = f.varselbrev[brevet]?.dag ?? h.find((x) => x.brev === brevet)?.dag;
    let inns: Innsigelse | null = null;
    let godtattFoer = false;
    const datoer: Dag[] = [];
    let forrige: { post: Kravpost; brev: string } | null = null;
    let svaret: { naar: number; dato: Dag | undefined; bygde: { post: Kravpost; brev: string } | null } | null = null;

    for (let i = 0; i < h.length; i++) {
      const u = h[i].u;
      if (u.hva === 'krever') {
        const q = u.poster.find((x) => x.id === post.id);
        if (q !== undefined) forrige = { post: q, brev: h[i].brev };
      } else if (u.hva === 'retter datoen' && u.brev === brevet) {
        dato = u.til;
      } else if (
        u.hva === 'om varselet' &&
        u.varsel === v &&
        // Punkt 4: Nevner byggherren ingen kravposter, gjelder svaret alle som bygger på varselet, også nye.
        (u.poster === undefined || u.poster.includes(post.id))
      ) {
        svaret = { naar: i, dato, bygde: forrige };
        if (u.sier === 'i tide') {
          // Punkt 5: Innsigelsen er åpen til byggherren sier at varselet kom i tide.
          if (inns?.godtatt) godtattFoer = true;
          inns = null;
        } else if (punkt === '34.4' && !u.skriverFoelgen) {
          // Raden 34.4: Bare en merknad. En innsigelse som er sagt før, står etter punkt 5.
          if (inns !== null && velg('merknad etter innsigelsen') === 1) leggTil(datoer, h[i].dag);
        } else {
          // Punkt 3: Mangler eller kom for sent. Punkt 8: Alle datoene vises.
          leggTil(datoer, h[i].dag);
          if (inns === null) {
            const godtatt: boolean = godtattFoer && velg('innsigelsen er gitt opp og sagt på nytt') === 1;
            inns = { sier: u.sier, godtatt, godtattNaar: godtatt ? i : -1 };
          } else {
            if (inns.godtatt && inns.sier !== u.sier && velg('en annen innsigelse etter at den er godtatt') === 1)
              inns.godtatt = false;
            inns.sier = u.sier;
          }
        }
      } else if (u.hva === 'godtar innsigelsen' && u.varsel === v) {
        // Punkt 4 og 5: De godtar det byggherren hadde sagt da, for kravpostene det gjaldt.
        if (inns !== null) {
          inns.godtatt = true;
          inns.godtattNaar = i;
        }
      } else if (u.hva === 'innsigelsen kom for sent' && u.varsel === v) {
        // Punkt 8: Det vises bare. Er innsigelsen alt godtatt, sier teksten ikke om de har ombestemt seg.
        if (inns?.godtatt && velg('kom for sent etter at innsigelsen er godtatt') === 1) inns.godtatt = false;
      }
    }

    if (inns !== null) {
      datoer.sort((a, b) => a - b);
      innsigelser[v] = { status: inns.godtatt ? 'godtatt' : 'åpen', datoer };
      if (inns.godtatt) godtatte.push({ v, naar: inns.godtattNaar });
      else aapen = true;
    }

    // --- Punkt 7: Løsningen spør byggherren.
    let spoer = false;
    if (svaret === null) {
      spoer = true; // Svaret om varselet mangler for kravposten.
    } else if (svaret.dato !== dato) {
      spoer = true; // Datoen for varselet er endret.
    } else if (paaNytt > svaret.naar && (trukketFoerNytt > svaret.naar || velg('svar mens påberopelsen var trukket') === 0)) {
      spoer = true; // Påberopelsen er trukket og sendt på nytt.
    } else if (svaret.bygde !== null && svaret.bygde.brev !== kravbrev) {
      const da = bygger(h, svaret.bygde.post, svaret.bygde.brev);
      if (da.length !== varsler.length || da.some((x) => !varsler.includes(x))) {
        // Varslene kravposten bygger på, er endret: alle på nytt, bare de som er kommet til, eller ingen med svar?
        const lesning = velg('varslene er endret', 3);
        spoer = lesning === 0 || (lesning === 1 && !da.includes(v));
      }
    }
    // Raden 34.1.2: «Ikke når saken gjelder en endring (34.1.1).»
    if (spoer && punkt === '34.1.2' && endringsordre && velg('34.1.2 når saken gjelder en endring') === 1) spoer = false;
    if (spoer) spoersmaal.push(v);
  }

  // --- Punkt 5: Avklart
  let avklart: number | null;
  if (aapen) {
    avklart = null;
  } else {
    let tapt = false;
    let begrenset = false;
    let naar = -1;
    for (const g of godtatte) {
      const punkt = punktAv(g.v);
      // To varsler etter samme bestemmelse, og bare det ene er det godtatt at kom for sent.
      if (
        varsler.some((x) => x !== g.v && punktAv(x) === punkt && !godtatte.some((y) => y.v === x)) &&
        velg('et annet varsel etter samme bestemmelse') === 1
      )
        continue;
      naar = Math.max(naar, g.naar);
      switch (punkt) {
        case '32.2': // Retten er tapt, men «en endringsordre står uansett (31.3)».
          if (!endringsordre || velg('32.2 når endringsordren står') === 0) tapt = true;
          break;
        case '33.4':
        case '33.6.2':
        case '34.1.2': // Kravet er tapt.
          tapt = true;
          break;
        case '34.4': // Kontrakten sier ingen følge. Byggherren har skrevet at kravet er tapt eller begrenset.
          if (hvisForSent === undefined && velg('følgen etter 34.4') === 0) tapt = true;
          else begrenset = true;
          break;
        case '33.6.1':
        case '34.1.3':
        case '34.3.3': // Kravet er begrenset.
          begrenset = true;
          break;
      }
    }
    if (tapt) avklart = 0;
    else if (begrenset) {
      // «Beløpet byggherren har oppgitt for det tilfellet», også når det kom eller ble endret etter godtakelsen?
      if (hvisForSent === undefined) avklart = null;
      else if (hvisForSentEndret > naar && velg('beløpet kom etter at innsigelsen er godtatt') === 1) avklart = null;
      else avklart = hvisForSent;
    } else avklart = enige;
  }

  return { innsigelser, spoersmaal: spoersmaal.sort(), enigeHvisITide: enige, avklart };
}

function leggTil(datoer: Dag[], dag: Dag): void {
  if (!datoer.includes(dag)) datoer.push(dag);
}

// ---------------------------------------------------------------------------------------------------------
// Flere utregninger blir ett svar

function likListe(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  return a.every((x, i) => x === b[i]);
}
function felles<T>(verdier: T[], merke: Merke): T | Merke {
  for (let i = 1; i < verdier.length; i++) if (!likListe(verdier[0], verdier[i])) return merke;
  return verdier[0];
}

function slaaSammen(svar: Svar[], merke: Merke): Svar {
  if (svar.length === 1) return svar[0];
  const krav = felles(svar.map((s) => s.krav), merke);
  const sum = felles(svar.map((s) => s.sum), merke);
  const ut: Svar = {
    krav,
    poster: {},
    // Punkt 4 («ikke avklart hva som gjelder») og punkt 6 («bare det som er avklart, regnes med»): Er summen da
    // også uavklart, eller er den summen av resten? Teksten sier det ikke, så ulike summer blir alltid `U`.
    sum: sum === UAVKLART ? U : sum,
    endringsordre: felles(svar.map((s) => s.endringsordre), merke),
  };
  if (svar.some((s) => s.krav !== svar[0].krav)) return ut;
  for (const id of Object.keys(svar[0].poster)) {
    const p = svar.map((s) => s.poster[id]);
    const innsigelser: Exclude<PostSvar['innsigelser'], Merke> = {};
    const alle = p.map((x) => x.innsigelser as Exclude<PostSvar['innsigelser'], Merke>);
    for (const en of alle) {
      for (const v of Object.keys(en)) {
        if (v in innsigelser) continue;
        innsigelser[v] = alle.every((x) => v in x)
          ? {
              status: felles(alle.map((x) => x[v].status), merke),
              datoer: felles(alle.map((x) => x[v].datoer), merke),
            }
          : { status: merke, datoer: merke };
      }
    }
    ut.poster[id] = {
      innsigelser,
      spoersmaal: felles(p.map((x) => x.spoersmaal), merke),
      enigeHvisITide: felles(p.map((x) => x.enigeHvisITide), merke),
      avklart: felles(p.map((x) => x.avklart), merke),
    };
  }
  return ut;
}

export function les(forloep: Forloep): Svar {
  // Punkt 1: Datoen er dagen avsenderen oppgir. `lagtTil` leses ikke (punkt 6).
  const { brev } = forloep;
  const vanlig = rekkefoelger(brev, (b) => b.dag);
  // «Retter datoen» for et brev med et krav: flytter det også kravet i rekkefølgen?
  let rettet: Map<string, Dag> | null = null;
  for (const b of brev.slice().sort((a, c) => a.dag - c.dag))
    for (const u of b.utsagn)
      if (u.hva === 'retter datoen' && brev.some((x) => x.id === u.brev)) (rettet ??= new Map()).set(u.brev, u.til);
  let flyttet: Hendelse[][] | null = null;

  const lesninger: Svar[] = [];
  valg = [];
  do {
    let orden = vanlig;
    if (rettet !== null && velg('rettet dato for kravbrevet') === 1)
      orden = flyttet ??= rekkefoelger(brev, (b) => rettet!.get(b.id) ?? b.dag);
    const alle = orden.map((h) => regnUt(forloep, h));
    // Punkt 4: Det som er godtatt, må den andre ha sagt først. En rekkefølge der det ikke er sagt, faller bort når
    // en annen rekkefølge gir utsagnet mening.
    const minst = Math.min(...alle.map((r) => r.tomme));
    lesninger.push(slaaSammen(alle.filter((r) => r.tomme === minst).map((r) => r.svar), UAVKLART));
  } while (nesteValg());
  return slaaSammen(lesninger, U);
}

export const hull: Leser['hull'] = [
  // --- Steder der svaret er `U`
  {
    setning: 'Raden 33.6.1: «Dagene. Hver ny versjon er et nytt varsel», mot punkt 2: «Totalentreprenøren sier i hver versjon av kravet hvilke varsler hver kravpost bygger på.»',
    forloep: 'Dag 1: varsel A. Dag 5: K1 krever 10 dager og viser til 33.4:A. Dag 7: BH sier at 33.4:A kom i tide, at 33.6.1:K1 kom for sent, og godtar 10 dager.',
    lesninger: [
      'Kravposten bygger bare på det totalentreprenøren viser til. Løsningen spør ikke om 33.6.1:K1, innsigelsen gjelder ikke kravposten, og den er avklart til 10.',
      'Et krav på dager er alltid også et varsel etter 33.6.1. Løsningen spør om 33.6.1:K1, innsigelsen er åpen, og kravposten er ikke avklart.',
    ],
  },
  {
    setning: 'Punkt 2: «Viser de ikke til noe varsel, er kravet selv varselet.»',
    forloep: 'Dag 1: K1 krever 100 etter 34.1.2 uten å vise til noe varsel. Dag 3: BH sier at 34.1.2:K1 kom for sent. Dag 5: K2 krever 120, fortsatt uten å vise til noe varsel.',
    lesninger: [
      'Hver versjon er sitt eget varsel. K2 bygger på 34.1.2:K2, som ikke er besvart, og innsigelsen følger ikke med.',
      'Varselet er kravet da det først kom. K2 bygger på 34.1.2:K1, og innsigelsen følger med. At raden 33.6.1 sier «hver ny versjon er et nytt varsel», kan tyde på at det ikke er slik ellers.',
    ],
  },
  {
    setning: 'Punkt 7: «når totalentreprenøren har endret noe svaret bygget på: varslene kravposten bygger på».',
    forloep: 'Dag 5: K1 viser til 34.1.2:A. Dag 6: BH sier at 34.1.2:A kom i tide. Dag 8: K2 viser til 34.1.2:A og 34.1.2:B.',
    lesninger: [
      'Løsningen spør om alle varslene kravposten nå bygger på, både A og B.',
      'Løsningen spør bare om varslene som er kommet til for kravposten (B), også når byggherren alt har svart om dem uten å nevne kravposter.',
      'Løsningen spør bare om varsler uten svar (B). Svaret om A «følger varselet til nye versjoner».',
    ],
  },
  {
    setning: 'Punkt 4: «Det siste en part selv har sagt om et spørsmål, gjelder», og punkt 8: Løsningen avgjør ikke «hva et brev eller et trekk betyr».',
    forloep: 'Dag 1: K1 krever 100. Dag 2: BH godtar 100. Dag 3: K2 krever 120. Dag 5: TE trekker K2.',
    lesninger: ['Det er ikke noe krav.', 'K1 gjelder igjen, med svaret det fikk, og er avklart til 100.'],
  },
  {
    setning: 'Punkt 4: «... og det er ikke avklart hva som gjelder», og punkt 6: «Bare det som er avklart, regnes som avtalt i summer».',
    forloep: 'Dag 1: K1 krever a = 100 og b = 50. Dag 3: BH godtar begge. Dag 4: Ett brev sier at varselet for a kom for sent, og et annet at det kom i tide.',
    lesninger: [
      'Kravposten a er ikke avklart og regnes ikke med. Summen er 50.',
      'Rekkefølgen betyr noe også for summen. Det er ikke avklart om den er 50 eller 150.',
    ],
  },
  {
    setning: 'Punkt 5: «er de enige om beløpet byggherren har oppgitt for det tilfellet», mot punkt 4: «Å godta noe er å godta det den andre hadde sagt da.»',
    forloep: 'Dag 1: K1 krever 100, etter 34.1.3. Dag 3: BH sier at varselet kom for sent. Dag 5: TE godtar innsigelsen. Dag 7: BH svarer 100, og 30 hvis varselet kom for sent.',
    lesninger: ['Avklart til 30.', 'Ikke avklart. Beløpet var ikke oppgitt da innsigelsen ble godtatt. Det samme gjelder når byggherren endrer beløpet etterpå.'],
  },
  {
    setning: 'Punkt 4: «Å godta noe er å godta det den andre hadde sagt da» (innsigelsen er gitt opp og sagt på nytt).',
    forloep: 'Dag 3: BH sier for sent. Dag 4: TE godtar innsigelsen. Dag 5: BH sier i tide. Dag 6: BH sier for sent.',
    lesninger: ['Innsigelsen dag 6 er ny og åpen.', 'Det siste totalentreprenøren har sagt, er at de godtar innsigelsen. Den er godtatt.'],
  },
  {
    setning: 'Punkt 4: «Å godta noe er å godta det den andre hadde sagt da» (fra «for sent» til «ikke varslet»).',
    forloep: 'Dag 3: BH sier at 34.1.2:A kom for sent. Dag 4: TE godtar innsigelsen. Dag 6: BH sier at det ikke er varslet.',
    lesninger: ['Det er den samme innsigelsen mot varselet, og den er godtatt.', 'Det er noe annet enn det som ble godtatt. Innsigelsen er åpen.'],
  },
  {
    setning: 'Punkt 8: «Totalentreprenøren kan si at byggherrens svar eller innsigelse selv kom for sent. Det vises.»',
    forloep: 'Dag 3: BH sier for sent. Dag 4: TE godtar innsigelsen. Dag 6: TE sier at innsigelsen kom for sent.',
    lesninger: ['Det vises bare. Innsigelsen er fortsatt godtatt.', 'Det er det siste totalentreprenøren har sagt om innsigelsen (punkt 4). Den er åpen igjen.'],
  },
  {
    setning: 'Punkt 5: «Er innsigelsen godtatt, er partene enige om null når kravet er tapt etter tabellen» (to varsler etter samme bestemmelse).',
    forloep: 'Dag 5: K1 krever 100 og viser til 34.1.2:A og 34.1.2:B. Dag 6: BH godtar 100, sier at A kom i tide og B for sent. Dag 7: TE godtar innsigelsen mot B.',
    lesninger: ['Avklart til 0. En innsigelse som er godtatt, er nok.', 'Avklart til 100. Varselet A kom i tide, så kravet er ikke tapt.'],
  },
  {
    setning: 'Raden 32.2: «Retten til å påberope pålegget som en endring er tapt. En endringsordre står uansett (31.3).»',
    forloep: 'Dag 5: K1 krever 100 og viser til 32.2:A. Dag 6: BH godtar 100, sier at varselet kom for sent, og gir endringsordre. Dag 7: TE godtar innsigelsen.',
    lesninger: ['Kravet er tapt. Avklart til 0, og bare ordren står.', 'Når ordren står, har innsigelsen ingen følge for kravet. Avklart til 100.'],
  },
  {
    setning: 'Raden 32.2: «En endringsordre står uansett (31.3)», mot punkt 4: «Det siste en part selv har sagt om et spørsmål, gjelder.»',
    forloep: 'Dag 3: BH gir endringsordre. Dag 5: BH avslår forholdet.',
    lesninger: ['Ordren står.', 'Avslaget er det siste byggherren har sagt, og ordren står ikke.'],
  },
  {
    setning: 'Raden 34.1.2: «Totalentreprenøren. Ikke når saken gjelder en endring (34.1.1).»',
    forloep: 'Dag 2: BH gir endringsordre. Dag 5: K1 krever 100 og viser til 34.1.2:A.',
    lesninger: ['Kravposten viser til varselet, og svaret mangler. Løsningen spør.', 'Det trengs ikke noe varsel etter 34.1.2. Løsningen spør ikke. Teksten sier heller ikke når en sak «gjelder en endring».'],
  },
  {
    setning: 'Raden 34.4: «Det er en innsigelse først når byggherren skriver hvilken følge det har», mot punkt 5: «tapt etter tabellen».',
    forloep: 'Dag 5: K1 krever 100, 34.4:A. Dag 6: BH sier for sent og skriver følgen, uten å oppgi et beløp. Dag 7: TE godtar innsigelsen.',
    lesninger: ['Kravet er tapt når byggherren har skrevet det. Avklart til 0.', 'Tabellen sier ikke at kravet er tapt, eller byggherren skrev «begrenset». Uten et beløp er det ikke avklart.'],
  },
  {
    setning: 'Raden 34.4: «... bare en merknad», og punkt 8: «Alle datoene en innsigelse er sagt, vises.»',
    forloep: 'Dag 6: BH sier at 34.4:A kom for sent, og skriver følgen. Dag 8: BH sier for sent uten å skrive følgen.',
    lesninger: ['Datoene er [6].', 'Merknaden gjentar innsigelsen. Datoene er [6, 8].'],
  },
  {
    setning: 'Punkt 5: «når byggherren har godtatt det som er krevd».',
    forloep: 'Dag 1: K1 krever 100. Dag 3: BH svarer 120.',
    lesninger: ['Beløpene er ulike. Partene er ikke enige.', 'Byggherren har godtatt det som er krevd, og mer. De er enige om 100.'],
  },
  {
    setning: 'Punkt 7: «påberopelsen, når den er trukket og sendt på nytt» (svaret kom mens den var trukket).',
    forloep: 'Dag 2: TE trekker påberopelsen. Dag 3: BH sier at 34.1.2:A kom i tide. Dag 4: TE påberoper på nytt. Dag 5: K1 viser til 34.1.2:A.',
    lesninger: ['Løsningen spør. Påberopelsen er sendt på nytt etter svaret.', 'Løsningen spør ikke. Trekket var kjent da byggherren svarte.'],
  },
  {
    setning: 'Punkt 7: «når den er trukket og sendt på nytt» (etter et godtatt avslag).',
    forloep: 'Dag 2: BH sier at 34.1.2:A kom i tide, og avslår forholdet. Dag 3: TE godtar avslaget. Dag 4: TE påberoper på nytt. Dag 5: K1 viser til 34.1.2:A.',
    lesninger: ['Løsningen spør, som etter et trekk.', 'Løsningen spør ikke. Påberopelsen er ikke trukket.'],
  },
  {
    setning: 'Punkt 4: «Å godta noe er å godta det den andre hadde sagt da» (avslaget på forholdet).',
    forloep: 'Dag 1: K1. Dag 2: BH avslår forholdet. Dag 3: BH gir endringsordre. Dag 4: TE godtar avslaget.',
    lesninger: ['Avslaget er godtatt, og kravet faller bort.', 'Avslaget var ikke det byggherren sa da. Kravet står.'],
  },
  {
    setning: 'Punkt 1: «Datoen er dagen avsenderen oppgir at brevet ble sendt» (kravet selv er varselet, og datoen rettes).',
    forloep: 'Dag 3: K1. Dag 5: K2. Dag 6: TE sier at K1 ble sendt dag 7.',
    lesninger: ['Rettingen gjelder varselet. K2 er fortsatt den siste versjonen.', 'Brevet har den nye datoen for alt det sier. K1 er da den siste versjonen.'],
  },

  // --- Steder der jeg har valgt den første lesningen, men ser en annen
  {
    setning: 'Valgt. Punkt 4: «Har utsagn samme dato, og betyr rekkefølgen noe» (innsigelsen og godtakelsen samme dag).',
    forloep: 'Dag 3: BH sier for sent. Dag 3: TE godtar innsigelsen.',
    lesninger: ['Godtakelsen må være sendt etter innsigelsen. Den er godtatt.', 'Rekkefølgen er ikke avklart. Innsigelsen er åpen eller godtatt.'],
  },
  {
    setning: 'Valgt. Punkt 4: «Å godta noe er å godta det den andre hadde sagt da» (byggherren endrer beløpet etterpå).',
    forloep: 'Dag 1: K1 krever 100. Dag 2: BH svarer 60. Dag 3: TE godtar svaret. Dag 4: BH svarer 40.',
    lesninger: ['Byggherrens beløp er nå 40, og det er ikke godtatt. Ikke enige.', 'Totalentreprenøren har godtatt 60, og byggherren kan ikke endre det. Enige om 60.'],
  },
  {
    setning: 'Valgt. Punkt 8: «Alle datoene en innsigelse er sagt, vises» (innsigelsen er gitt opp og sagt på nytt).',
    forloep: 'Dag 3: BH sier for sent. Dag 5: BH sier i tide. Dag 7: BH sier for sent.',
    lesninger: ['Datoene er [3, 7].', 'Innsigelsen dag 3 er gitt opp. Datoene er [7].'],
  },
  {
    setning: 'Valgt. Punkt 5: «En kravpost er avklart når partene er enige om beløpet, og ingen innsigelse ... er åpen» (én innsigelse godtatt, én åpen).',
    forloep: 'K1 krever 100 og viser til 34.1.2:A og 34.1.3:B. BH sier for sent om begge. TE godtar innsigelsen mot A.',
    lesninger: ['Ikke avklart, for innsigelsen mot B er åpen.', 'Avklart til 0, for kravet er tapt uansett hva som gjelder for B.'],
  },
  {
    setning: 'Valgt. Punkt 4: «gjelder svaret alle som bygger på varselet, også nye» (innsigelsen er godtatt før kravposten kom).',
    forloep: 'Dag 3: BH sier at 34.1.2:A kom for sent. Dag 4: TE godtar innsigelsen. Dag 6: K2 har en ny kravpost på 50 som viser til 34.1.2:A.',
    lesninger: ['Innsigelsen er godtatt også for den nye kravposten. Avklart til 0.', 'Godtakelsen gjaldt kravpostene som fantes da. Innsigelsen er åpen for den nye.'],
  },
  {
    setning: 'Valgt. Punkt 2: «Viser de ikke til noe varsel, er kravet selv varselet» (kravposten viser til et varsel, men etter en annen bestemmelse).',
    forloep: 'K1 krever 100 etter 34.1.3 og viser bare til 34.1.2:A.',
    lesninger: ['Kravposten bygger bare på 34.1.2:A.', 'For 34.1.3 er kravet selv varselet, og løsningen spør også om 34.1.3:K1.'],
  },
  {
    setning: 'Valgt. Raden 34.4: «At varselet kom for sent, er da bare en merknad» (byggherren sier at det ikke er varslet).',
    forloep: 'K1 krever 100, 34.4:A. BH sier «ikke varslet» uten å skrive følgen, og godtar 100.',
    lesninger: ['Kolonnen gjelder også når varselet mangler. Det er en merknad, og kravposten er avklart til 100.', 'Setningen nevner bare for sent. Etter punkt 3 er «mangler» en innsigelse.'],
  },
  {
    setning: 'Valgt. Punkt 8: «Om forholdet er avklart, er et eget spørsmål.»',
    forloep: 'K1 krever 100. BH avslår forholdet og godtar 100.',
    lesninger: ['Avslaget endrer ikke om kravposten er avklart. Avklart til 100.', 'Beløpet er bare subsidiært når forholdet er avslått. Kravposten er ikke avklart.'],
  },
  {
    setning: 'Valgt. Punkt 4: «Det siste en part selv har sagt om et spørsmål, gjelder» (et krav etter at påberopelsen er trukket).',
    forloep: 'Dag 2: TE trekker påberopelsen. Dag 4: K2 krever 100, uten at forholdet er påberopt på nytt.',
    lesninger: ['K2 gjelder.', 'Det er ikke noe krav før forholdet er påberopt på nytt.'],
  },
  {
    setning: 'Valgt. Raden 33.6.2: «Byggherren kan da ikke gjøre gjeldende at dagene kom for sent etter 33.6.1. Løsningen viser regelen, men sperrer ikke.»',
    forloep: 'K1 krever 10 dager og viser til 33.6.2:A og 33.6.1:K1. BH sier at 33.6.1:K1 kom for sent.',
    lesninger: ['Løsningen spør om 33.6.1:K1, og innsigelsen er åpen som ellers.', 'Løsningen spør ikke om 33.6.1 når kravposten bygger på 33.6.2.'],
  },
  {
    setning: 'Valgt. Punkt 5: «tapt etter tabellen», for raden 32.2: «Retten til å påberope pålegget som en endring er tapt.»',
    forloep: 'K1 krever 100, 32.2:A. BH sier for sent. TE godtar innsigelsen. Det er ingen endringsordre.',
    lesninger: ['Kravet er da tapt. Avklart til 0.', 'Bare påberopelsen er tapt, ikke kravet. Teksten sier ikke hva kravposten er avklart til.'],
  },
];
