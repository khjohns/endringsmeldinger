/**
 * Sendingen: om brevet kan sendes, og det det tar opp fra registrerte dokumenter (punkt 10, 12, 13, 18
 * og 25). Det er det eneste stedet et registrert dokument blir del av et brev.
 */

import { kanTasOpp } from './merkene.ts';
import { maaAvklares, type SendtBrev, utfallet } from './siste-ord.ts';
import {
  type Brev,
  dagene,
  type DokId,
  type Dokument,
  type Innsigelse,
  type Linje,
  omfatter,
  type Post,
  type Registrert,
  type TattOpp,
  type Utfall,
  type Utsagn,
  varselet,
} from './typer.ts';

export class Avvist extends Error {}
const krev = (ok: unknown, melding: string): void => {
  if (!ok) throw new Avvist(melding);
};

/** Et svar bærer innsigelsene fra det samme dokumentet, så forutsetningen følger beløpet (punkt 5). */
function medInnsigelsene(u: Utsagn, d: Pick<Registrert, 'utsagn'>, bygger: readonly string[]): Utsagn {
  if (u.art !== 'svarer') return u;
  const linjer: Linje[] = [...u.linjer];
  for (const x of d.utsagn)
    if (
      x.art === 'om_innsigelsen' &&
      x.staar &&
      omfatter(x.for, u.post.id) &&
      bygger.some((v) => varselet(v) === x.innsigelse) &&
      !linjer.some((l) => l.hvis.includes(x.innsigelse))
    )
      linjer.push({ hvis: [x.innsigelse], beloep: null });
  return { ...u, linjer };
}

export function sendBrevet(
  utkast: Brev,
  sendte: readonly SendtBrev[],
  journal: readonly Dokument[]
): SendtBrev {
  const u = utfallet(sendte);
  krev(!u.stengt || !utkast.utsagn.length, 'saken inngår i en endringsordre');
  const registrert = (id: DokId): Registrert | undefined =>
    journal.find((d): d is Registrert => d.id === id && d.kanal === 'registrert');
  const sagt = (id: DokId) => [
    ...sendte.filter((b) => b.id === id).flatMap((b) => b.utsagn),
    ...sendte.flatMap((b) => b.tarOpp.filter((o) => o.dokument === id).flatMap((o) => o.utsagn)),
  ];
  const tarOpp: TattOpp[] = [];
  const taOpp = (id: DokId, velg: (x: Utsagn) => boolean, hva: string, bare?: Utsagn): Utsagn => {
    const d = registrert(id);
    krev(d, `${hva} finnes ikke`);
    krev(d!.part !== utkast.part, 'parten tar opp sitt eget dokument ved å si det i brevet');
    const x = d!.utsagn.find(velg);
    krev(x, `${hva} står ikke i dokumentet`);
    krev(kanTasOpp(d!, x!, sendte, bare?.art === 'trekker' ? [bare.post] : undefined), `${hva} i dokumentet kan ikke tas opp`);
    const nytt = bare ?? medInnsigelsene(x!, d!, x!.art === 'svarer' ? varsleneI(x!.krav, x!.post.id) : []);
    const finnes = tarOpp.find((o) => o.dokument === id);
    if (finnes) (finnes.utsagn as Utsagn[]).push(nytt);
    else tarOpp.push({ dokument: id, part: d!.part, dag: d!.dag, utsagn: [nytt] });
    return nytt;
  };
  /** Varslene kravet svaret gjelder, bygger på: i utfallet, eller i kravet når det bare er registrert. */
  function varsleneI(krav: DokId, post: string): string[] {
    const p = u.poster[post];
    if (p?.krav === krav) return p.varsler;
    const k = [...sagt(krav), ...(registrert(krav)?.utsagn ?? [])].find(
      (y) => y.art === 'krever' && y.post.id === post
    );
    const forholdet = sagt(u.paaberopt ?? '').find((y) => y.art === 'paaberoper');
    const iPaaberopelsen = forholdet?.art === 'paaberoper' ? (forholdet.varsler ?? []) : [];
    return k?.art === 'krever' ? [...k.varsler, dagene(krav), ...iPaaberopelsen].map((v) => v.id) : [];
  }
  /** Dagen for kravet på posten, når det er i utfallet: i et brev, eller tatt opp for nettopp den posten. */
  const kravDagen = (krav: DokId, post: string): string | undefined =>
    sendte
      .flatMap((b) => [{ ...b, dokument: b.id }, ...b.tarOpp])
      .find((d) => d.dokument === krav && d.utsagn.some((x) => x.art === 'krever' && x.post.id === post))?.dag;

  /** Forholdet er ikke en endring, eller byggherrens innsigelse mot varselet etter punkt 32.2 står. */
  const kanTrekkes = (): boolean => {
    const p = sagt(u.paaberopt ?? '').find((y) => y.art === 'paaberoper');
    if (p?.art === 'paaberoper' && p.ikkeEnEndring) return true;
    const varsler = p?.art === 'paaberoper' ? (p.varsler ?? []).map(varselet) : [];
    const om = sendte.flatMap((b) => b.utsagn).filter((y) => y.art === 'om_innsigelsen' && varsler.includes(y.innsigelse)).at(-1);
    return om?.art === 'om_innsigelsen' && om.staar;
  };

  const kravene = Object.values(u.poster).filter((p) => p.krav);
  const aapenI = (p: Utfall['poster'][string] | undefined, i: Innsigelse) =>
    !!p?.linjer.some((l) => l.hvis.includes(i) || l.hvisIkke.includes(i));
  /** Det siste byggherren sa om innsigelsen i et brev, er at den står. */
  const sistOm = (i: Innsigelse, post: string | null): boolean => {
    const om = sendte
      .flatMap((b) => [...b.tarOpp.flatMap((o) => o.utsagn), ...b.utsagn])
      .filter((y) => y.art === 'om_innsigelsen' && y.innsigelse === i && (post === null ? y.for === 'alle' : omfatter(y.for, post)))
      .at(-1);
    return om?.art === 'om_innsigelsen' && om.staar;
  };

  /** Dagen totalentreprenøren sist krevde eller trakk posten, i et brev eller et dokument som er tatt opp. */
  const sisteDagen = (post: Post): string =>
    sendte
      .flatMap((b) => [...b.tarOpp, b])
      .filter(
        (d) =>
          d.part === 'TE' &&
          d.utsagn.some(
            (y) =>
              ((y.art === 'krever' || y.art === 'trekker') && y.post.id === post.id) ||
              (y.art === 'trekker_alt' && y.slag === post.slag) ||
              y.art === 'trekker_paaberopelsen'
          )
      )
      .map((d) => d.dag)
      .sort()
      .at(-1) ?? '';

  for (const x of utkast.utsagn) {
    krev(FRA[x.art] === utkast.part, 'parten sier bare det de selv mener');
    krev(!utkast.utsagn.some((y) => y !== x && motsier(x, y)), 'brevet sier to ting om det samme');
    const post = 'post' in x && typeof x.post === 'object' ? x.post : null;
    const naa = post ? u.poster[post.id] : undefined;
    // Punkt 14: er påberopelsen trukket, må forholdet påberopes på nytt før et krav kan være i utfallet.
    if (['svarer', 'godtar', 'krever'].includes(x.art))
      krev(
        u.paaberopt || utkast.utsagn.some((y) => y.art === 'paaberoper' || y.art === 'svarer_forholdet'),
        'forholdet er ikke påberopt'
      );
    switch (x.art) {
      case 'trekker':
        // Parten kan også gå fra et krav som bare er registrert (punkt 9).
        krev(
          naa?.krav ||
            journal.some(
              (d) => d.part === 'TE' && d.utsagn.some((y) => y.art === 'krever' && y.post.id === x.post.id)
            ),
          'det er ikke noe krav å trekke'
        );
        break;
      case 'trekker_paaberopelsen':
        krev(u.paaberopt, 'forholdet er ikke påberopt');
        // KA-U51 punkt 7: ikke når byggherren har godkjent pålegget som en endring uten en innsigelse.
        krev(
          !Object.values(u.forholdet).includes('godkjent') || kanTrekkes(),
          'byggherren har godkjent forholdet'
        );
        break;
      case 'godtar': {
        if (!sagt(x.svar).some((y) => y.art === 'svarer' && y.post.id === x.post.id)) {
          const svar = taOpp(x.svar, (y) => y.art === 'svarer' && y.post.id === x.post.id, 'svaret');
          // Et svar på et krav totalentreprenøren selv har registrert, tar med kravet.
          if (svar.art === 'svarer' && !kravDagen(svar.krav, x.post.id)) {
            const k = registrert(svar.krav);
            const krevd = k?.utsagn.find((y) => y.art === 'krever' && y.post.id === x.post.id);
            krev(krevd, 'kravet svaret gjelder, finnes ikke');
            tarOpp.unshift({ dokument: k!.id, part: 'TE', dag: k!.dag, utsagn: [krevd!] });
          }
          if (svar.art === 'svarer') {
            const dag = kravDagen(svar.krav, x.post.id) ?? registrert(svar.krav)!.dag;
            krev(registrert(x.svar)!.dag >= dag, 'svaret er datert før kravet');
          }
        } else {
          const sisteSvar = [...sendte].reverse().find((b) => [...b.utsagn, ...b.tarOpp.flatMap((o) => o.utsagn)].some((y) => y.art === 'svarer' && y.post.id === x.post.id))!;
          const id = sisteSvar.utsagn.some((y) => y.art === 'svarer' && y.post.id === x.post.id)
            ? sisteSvar.id
            : sisteSvar.tarOpp.find((o) => o.utsagn.some((y) => y.art === 'svarer' && y.post.id === x.post.id))!.dokument;
          krev(id === x.svar, 'det er kommet et nyere svar');
        }
        break;
      }
      case 'godtar_innsigelsen':
        krev(x.for === 'alle' || (x.for.length && x.for.every((id) => u.poster[id]?.krav)), 'kravposten er ikke krevd');
        // Innsigelsen må stå for hver kravpost den godtas for, i et brev eller i dokumentet.
        if (x.i) taOpp(x.i, (y) => y.art === 'om_innsigelsen' && y.innsigelse === x.innsigelse && (y.for === 'alle' || (x.for !== 'alle' && x.for.every((p) => omfatter(y.for, p)))), 'innsigelsen');
        else
          krev(
            x.for === 'alle'
              ? sistOm(x.innsigelse, null) || (kravene.length && kravene.every((p) => aapenI(p, x.innsigelse)))
              : x.for.length && x.for.every((id) => aapenI(u.poster[id], x.innsigelse) || sistOm(x.innsigelse, id)),
            'byggherren har ingen slik innsigelse'
          );
        break;
      case 'godtar_avslaget':
        krev(u.paaberopt, 'forholdet er ikke påberopt');
        if (!sagt(x.svar).some((y) => y.art === 'svarer_forholdet'))
          taOpp(x.svar, (y) => y.art === 'svarer_forholdet' && y.svar === 'avslaatt', 'avslaget');
        else {
          const sisteSvar = sendte
            .flatMap((b) => [
              ...b.tarOpp.flatMap((o) => o.utsagn.map((y) => ({ id: o.dokument, y }))),
              ...b.utsagn.map((y) => ({ id: b.id, y })),
            ])
            .filter(({ y }) => y.art === 'svarer_forholdet')
            .at(-1);
          krev(
            sisteSvar?.id === x.svar && sisteSvar.y.art === 'svarer_forholdet' && sisteSvar.y.svar === 'avslaatt',
            'svaret er ikke det siste avslaget på forholdet'
          );
        }
        break;
      case 'bygger_paa':
        krev(x.ting === 'forholdet' ? u.paaberopt : u.poster[x.ting]?.krav, 'det er ikke noe krav som bygger på varselet');
        krev(x.varsler.every((v) => v.gjelder !== null), 'varselet sier ikke hva det gjelder');
        break;
      case 'svarer': {
        krev(!naa?.trukket || sagt(x.krav).length || sisteDagen(x.post) < (registrert(x.krav)?.dag ?? ''), 'kravet er trukket etter dette');
        if (!sagt(x.krav).some((y) => y.art === 'krever' && y.post.id === x.post.id))
          taOpp(x.krav, (y) => y.art === 'krever' && y.post.id === x.post.id, 'kravet');
        const bygger = new Set([...(naa?.varsler ?? []).map(varselet)]);
        for (const i of bygger)
          krev(
            !maaAvklares(sendte, x.post.id, i) || omtaler(utkast, i, x.post.id),
            'byggherren må si om innsigelsen gjelder kravposten'
          );
        break;
      }
      case 'om_innsigelsen': {
        const i = x.innsigelse;
        krev(x.for === 'alle' || (x.for.length && x.for.every((id) => u.poster[id]?.krav)), 'kravposten er ikke krevd');
        // En gjentatt innsigelse har beløpene fra før (F29 e). Bare en ny må stå i et svar (punkt 23).
        const staarAlt = (post: string) => {
          const om = sendte.flatMap((b) =>
            b.utsagn.filter((y) => y.art === 'om_innsigelsen' && y.innsigelse === i && omfatter(y.for, post))
          );
          const forrige = om.at(-1);
          return forrige?.art === 'om_innsigelsen' && forrige.staar;
        };
        for (const [id, p] of Object.entries(u.poster)) {
          if (!x.staar || !omfatter(x.for, id) || !p.svar || staarAlt(id) || !p.varsler.map(varselet).includes(i)) continue;
          krev(
            utkast.utsagn.some((y) => y.art === 'svarer' && y.post.id === id),
            'en ny innsigelse mot en besvart kravpost står i et nytt svar'
          );
        }
        // Raden V4: ingen innsigelse etter 33.6.1 når dagene svarte på forespørselen.
        krev(
          !x.staar ||
            !sendte.some((b) => i === varselet(dagene(b.id)) && b.utsagn.some((y) => y.art === 'krever' && y.svarerPaaForespoerselen)),
          'dagene svarte på forespørselen'
        );
        break;
      }
      case 'svarer_forholdet':
        krev(x.svar !== 'frafalt' || !u.forholdet.vederlag.startsWith('endringsordre'), 'ikke et pålegg');
        if (!sagt(x.paa).some((y) => y.art === 'paaberoper'))
          taOpp(x.paa, (y) => y.art === 'paaberoper', 'påberopelsen');
        break;
      case 'godtar_trekket': {
        const p = x.post;
        krev(
          p === 'paaberopelsen' || sisteDagen(p) <= (registrert(x.dokument)?.dag ?? ''),
          'totalentreprenøren har krevd det på nytt etter trekket'
        );
        taOpp(
          x.dokument,
          (y) =>
            p === 'paaberopelsen'
              ? y.art === 'trekker_paaberopelsen'
              : (y.art === 'trekker' && y.post.id === p.id) || (y.art === 'trekker_alt' && y.slag === p.slag),
          'trekket',
          // Punkt 4: brevet tar bare opp trekket av den kravposten det nevner.
          p === 'paaberopelsen' ? undefined : { art: 'trekker', post: p }
        );
        break;
      }
    }
  }
  return { ...utkast, tarOpp } as unknown as SendtBrev;
}

const omtaler = (b: Brev, i: Innsigelse, post: string) =>
  b.utsagn.some((y) => y.art === 'om_innsigelsen' && y.innsigelse === i && omfatter(y.for, post));

const FRA: Record<Utsagn['art'], 'TE' | 'BH'> = {
  paaberoper: 'TE',
  trekker_paaberopelsen: 'TE',
  godtar_avslaget: 'TE',
  krever: 'TE',
  trekker: 'TE',
  trekker_alt: 'TE',
  bygger_paa: 'TE',
  godtar: 'TE',
  godtar_innsigelsen: 'TE',
  varsler: 'TE',
  svarer_forholdet: 'BH',
  svarer: 'BH',
  om_innsigelsen: 'BH',
  godtar_trekket: 'BH',
  endringsordre: 'BH',
};

/** Alt i ett brev virker samtidig, så brevet sier høyst én ting om hver (punkt 4). */
export function motsier(x: Utsagn, y: Utsagn): boolean {
  if ('innsigelse' in x)
    return (
      'innsigelse' in y &&
      x.innsigelse === y.innsigelse &&
      (x.for === 'alle' || y.for === 'alle' || x.for.some((p) => omfatter(y.for, p)))
    );
  if (x.art === 'trekker_paaberopelsen')
    return ['forholdet', 'post'].includes(emnet(y).art) || y.art === 'trekker_alt';
  if (x.art === 'svarer_forholdet' && y.art === 'svarer_forholdet')
    return !x.for || !y.for || x.for === y.for;
  if (x.art === 'trekker_alt') {
    const e = emnet(y);
    return (e.art === 'post' && e.slag === x.slag) || (y.art === 'trekker_alt' && y.slag === x.slag);
  }
  if (x.art === 'bygger_paa' || y.art === 'bygger_paa')
    return x.art === 'bygger_paa' && (y.art === 'bygger_paa' || y.art === 'krever' || y.art === 'trekker' ? tingen(y) === x.ting : y.art === 'paaberoper' && x.ting === 'forholdet');
  const [a, b] = [emnet(x), emnet(y)];
  return a.art !== 'annet' && a.art === b.art && a.id === b.id;
}
const tingen = (u: Utsagn) => ('ting' in u ? u.ting : 'post' in u && typeof u.post === 'object' ? u.post.id : '');
function emnet(u: Utsagn): { art: 'forholdet' | 'post' | 'annet'; id?: string; slag?: string } {
  if (['paaberoper', 'trekker_paaberopelsen', 'godtar_avslaget', 'svarer_forholdet'].includes(u.art))
    return { art: 'forholdet' };
  if (u.art === 'godtar_trekket' && u.post === 'paaberopelsen') return { art: 'forholdet' };
  if ('post' in u && typeof u.post === 'object') return { art: 'post', id: u.post.id, slag: u.post.slag };
  return { art: 'annet' };
}
