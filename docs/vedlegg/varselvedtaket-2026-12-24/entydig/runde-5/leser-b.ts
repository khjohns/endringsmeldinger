import { U, UAVKLART } from './format.ts'
import type {
  Dag, Kravpost, KravSvar, Leser, Oppgjoer, PostSvar, Svar, Ukjent, Utsagn, Varsel,
} from './format.ts'

type Brev<H extends Utsagn['hva']> = Extract<Utsagn, { hva: H }>
type Grunnlag = Brev<'påberoper'>
type Krav = Brev<'krever'>
type Svarbrev = Brev<'svarer'>
type Godtar = Brev<'godtar'>
type Grense = {
  dag: Dag
  til: Grunnlag[]
  trekk: boolean
  usikker: boolean
}
type Sak = {
  grunnlag: Grunnlag[]
  krav: Krav[]
  svar: Svarbrev[]
  godtar: Godtar[]
  trekk: Brev<'trekker'>[]
  rettelser: Brev<'retter datoen'>[]
  grenser: Grense[]
}
type Resultat = Exclude<KravSvar, string | null>
type Innsigelser = Exclude<PostSvar['innsigelser'], string>

// 1–2. Alle utvalg beholder datorekkefølgen. Ta med hele siste dag.
function siste<T extends { dag: Dag }>(liste: T[]): T[] {
  const dag = liste.at(-1)?.dag
  return liste.filter(b => b.dag === dag)
}

function motstrid(svar: Svarbrev[]): boolean {
  return svar.some(b => b.svar !== svar[0].svar)
}

// 3. Finn svaret på godtakelsesdagen, også ved uttrykkelig henvisning
// til et eldre brev. En gjentakelse av samme svar bryter ikke enigheten.
function pekerPaa(g: Godtar, svar: Svarbrev[]): Svarbrev[] {
  return siste(svar.filter(b => b.dag <= g.dag &&
    (g.svaret === undefined || g.svaret === b.brev)))
}

function gjelder(g: Godtar, svar: Svarbrev[], til = Infinity): boolean {
  const valgt = pekerPaa(g, svar)
  if (!valgt.length || motstrid(valgt)) return false
  const b = valgt[0]
  return !svar.some(s => s.dag > b.dag && s.dag <= til && s.svar !== b.svar)
}

// 2–3. TE kan også ha uttalt seg flere ganger om samme spørsmål.
function godtatt(svar: Svarbrev[], godtar: Godtar[]): boolean {
  return siste(godtar).some(g => gjelder(g, svar))
}

function omForhold(sak: Sak, id: string): Svarbrev[] {
  return sak.svar.filter(b => 'forholdet' in b.om && b.om.forholdet === id)
}

// 2–5. Dagens svar på forholdet er uavhengig av tidligere strykninger.
function forhold(sak: Sak): Svar['forholdet'] {
  const sisteP = siste(sak.grunnlag)
  if (!sisteP.length) return 'ikke påberopt'
  if (sisteP.some(p => p.versjon !== sisteP[0].versjon)) return UAVKLART
  const id = sisteP[0].versjon
  if (sak.trekk.some(b => b.versjon === id)) return 'trukket'
  const svar = omForhold(sak, id)
  const naa = siste(svar)
  if (!naa.length) return 'venter på svar'
  if (motstrid(naa)) return UAVKLART
  if (naa[0].svar === 'ja') return 'godkjent'
  if (naa[0].svar === 'frafaller') return 'frafalt'
  const aksept = sak.godtar.filter(g => 'forholdet' in g.om && g.om.forholdet === id)
  return godtatt(svar, aksept) ? 'enige om avslaget' : 'avslått'
}

// 3 og 5. Prøv godtakelsen slik saken stod den dagen. En senere
// godkjenning fjerner ikke en strykning som allerede har skjedd.
function finnGrenser(sak: Sak): Grense[] {
  const grenser: Grense[] = []
  for (const b of sak.trekk) {
    const til = sak.grunnlag.filter(p => p.versjon === b.versjon)
    if (til.length) grenser.push({ dag: b.dag, til, trekk: true, usikker: false })
  }
  for (const g of sak.godtar) {
    if (!('forholdet' in g.om)) continue
    const svar = omForhold(sak, g.om.forholdet)
    const valgt = pekerPaa(g, svar)
    if (!valgt.some(b => b.svar === 'nei')) continue
    // 2, 3 og 5. Ved motstrid kan selve strykningen være usikker.
    const samtidige = motstrid(siste(svar.filter(b => b.dag <= g.dag)))
    if (svar.some(b => b.dag > valgt[0].dag && b.dag <= g.dag && b.svar !== 'nei')) continue
    // 5. «før den dagen» er strengere enn «sendt da» for kravet.
    let til = g.oppgir === undefined
      ? siste(sak.grunnlag.filter(p => p.dag < g.dag))
      : sak.grunnlag.filter(p => p.versjon === g.oppgir)
    const mangler = !til.length
    if (mangler && g.oppgir === undefined) til = sak.grunnlag.filter(p => p.dag === g.dag)
    if (til.length) grenser.push({ dag: g.dag, til, trekk: false, usikker: samtidige || mangler })
  }
  return grenser.sort((a, b) => a.dag - b.dag || Number(a.trekk) - Number(b.trekk))
}

// 4–5 og 7. Når brevet nevner én av to samtidige påberopelser,
// er den både nevnt i brevet og en av de siste.
function tilhoerer(sak: Sak, k: Krav): Grunnlag[] {
  const da = siste(sak.grunnlag.filter(p => p.dag <= k.dag))
  const nevnt = sak.grunnlag.filter(p => p.versjon === k.under)
  return nevnt.length && da.some(p => p.versjon === k.under) ? nevnt : da.concat(nevnt)
}

// 4–5. Følg samme påberopelse gjennom alle strykningene. En senere
// sikker strykning gjør en tidligere usikker strykning uten betydning.
function strykninger(sak: Sak, k: Krav, p: Grunnlag | undefined): (Grense | null)[] {
  let valg: (Grense | null)[] = [null]
  for (const gr of sak.grenser) {
    if (gr.dag < k.dag) continue
    const treff = gr.til.filter(t => !p || p.dag < t.dag || p.versjon === t.versjon)
    if (!treff.length) continue
    const kanStaa = !p || gr.usikker || treff.length !== gr.til.length
    valg = kanStaa ? [...valg, gr] : [gr]
  }
  return valg
}

// 8 og rad 33.6.1. Formatet oppgir også varsler som er kravet selv.
// For antall dager er hver versjon uttrykkelig et nytt varsel.
function varsler(k: Krav, p: Kravpost): Varsel[] {
  const unike = new Set(p.varsler)
  if (k.spor === 'frist') unike.add('33.6.1:' + k.versjon)
  return [...unike].sort()
}

// 12. Se også på mellomliggende versjoner. Et ubesvart bytte
// forsvinner ikke når TE sender enda en versjon med samme varsel.
function nyttVarsel(sak: Sak, k: Krav, post: string, v: Varsel, dag: Dag): boolean | Ukjent {
  const historikk = sak.krav.filter(b => b.spor === k.spor)
  let kanskje = false
  for (const b of historikk) {
    if (b.dag <= dag) continue
    const p = b.poster.find(x => x.id === post)
    if (!p || !varsler(b, p).includes(v)) continue
    const foer = siste(historikk.filter(h => h.dag < b.dag))
    const medPost = siste(historikk.filter(h => h.dag < b.dag && h.poster.some(x => x.id === post)))
    // 12. «sist» kan vise til forrige krav eller forrige gang posten var med.
    const hadde = medPost.map(h => varsler(h, h.poster.find(x => x.id === post)!).includes(v))
    const mangletPost = foer.some(h => !h.poster.some(x => x.id === post))
    const samtidig = historikk.some(h => h.dag === b.dag &&
      !h.poster.some(x => x.id === post && varsler(h, x).includes(v)))
    if (hadde.length && !hadde.includes(true) && !samtidig) return true
    if (!hadde.length || mangletPost || hadde.includes(false)) kanskje = true
  }
  return kanskje ? U : false
}

// 12. En ny forespørsel opphever ikke svaret (eksemplet om rettet dato).
function spoerIgjen(sak: Sak, k: Krav, post: string, v: Varsel, dag: Dag): boolean | Ukjent {
  const brev = v.slice(v.indexOf(':') + 1)
  if (sak.rettelser.some(b => b.dag > dag && b.varselbrev === brev)) return true
  let mulig = false
  for (const gr of sak.grenser) {
    if (!sak.grunnlag.some(b => b.dag > gr.dag && b.dag > dag)) continue
    if (!gr.usikker) return true
    mulig = true
  }
  const nytt = nyttVarsel(sak, k, post, v, dag)
  return mulig && nytt !== true ? U : nytt
}

// 2, 3, 9 og 10. Et generelt svar gjelder også for denne posten.
// En generell godtakelse må vise til et svar som omfatter posten.
function akseptertInnsigelse(sak: Sak, v: Varsel, post: string, svar: Svarbrev[]): boolean | Ukjent {
  const egne = sak.godtar.filter(g => 'varsel' in g.om && g.om.varsel === v && g.om.post === post)
  const felles = sak.godtar.filter(g => 'varsel' in g.om && g.om.varsel === v && g.om.post === undefined)
  if (!felles.length) return godtatt(svar, egne)
  const generelle = svar.filter(b => 'varsel' in b.om && b.om.post === undefined)
  const alle = sak.svar.filter(b => 'varsel' in b.om && b.om.varsel === v)
  let usikker = false
  for (const g of siste(egne.concat(felles).sort((a, b) => a.dag - b.dag))) {
    if (egne.includes(g) && gjelder(g, svar)) return true
    if (!felles.includes(g)) continue
    const valgt = pekerPaa(g, generelle)
    if (valgt.length) {
      if (gjelder(g, generelle) && gjelder({ ...g, svaret: valgt[0].brev }, svar)) return true
    } else if (pekerPaa(g, alle).some(b => svar.includes(b)) && gjelder(g, svar)) {
      if (g.svaret !== undefined) return true
      usikker = true
    }
  }
  return usikker ? U : false
}

// 9. Beløp for ulike sett med innsigelser kan stå samtidig.
// Oppgjørsformen er et svar for hvert sett, også det tomme.
function sammeSett(a: Varsel[], b: Varsel[]): boolean {
  return a.every(v => b.includes(v)) && b.every(v => a.includes(v))
}

function forSett(svar: Svarbrev[], sett: Varsel[]): Svarbrev[] {
  return svar.filter(b => typeof b.svar !== 'number' ||
    ('versjon' in b.om && sammeSett(b.om.forutsetter ?? [], sett)))
}

// 3 og 9. Finn først det bestemte svaret TE godtok. En godtatt
// oppgjørsform følger med også til et annet sett innsigelser.
function godkjenteSvar(svar: Svarbrev[], godtar: Godtar[]): Godtar[] {
  const resultat: Godtar[] = []
  for (const g of godtar) {
    if (!('versjon' in g.om)) continue
    const sett = g.om.forutsetter
    const kandidater = sett === undefined
      ? svar.filter(b => typeof b.svar !== 'number')
      : forSett(svar, sett)
    const valgt = pekerPaa(g, kandidater)
    if (!valgt.length || motstrid(valgt)) continue
    const b = valgt[0]
    const { versjon, post } = g.om
    resultat.push({ ...g, svaret: b.brev, om: typeof b.svar === 'number' ? g.om : { versjon, post } })
  }
  return resultat
}

function omSett(godtar: Godtar[], sett: Varsel[]): Godtar[] {
  return godtar.filter(g => 'versjon' in g.om &&
    (g.om.forutsetter === undefined || sammeSett(g.om.forutsetter, sett)))
}

// 2–3 og 9–10. Den opprinnelige summen er ikke lenger krevd på en
// post som bare står i kraft av en godtakelse etter punkt 5.
function enige(svar: Svarbrev[], godtar: Godtar[], krevd: Oppgjoer | undefined, sett: Varsel[]): PostSvar['enigeHvisITide'] {
  const aktuelle = forSett(svar, sett)
  const naa = siste(aktuelle)
  if (!naa.length) return null
  if (motstrid(naa)) return UAVKLART
  const verdi = naa[0].svar as Oppgjoer
  if (verdi === krevd) return verdi
  return godtatt(aktuelle, omSett(godtar, sett)) ? verdi : null
}

// 5 og 9. Et varsel kan få et nytt svar selv om kravet er strøket.
// Teksten sier ikke om en slik godtakelse alene får posten til å stå igjen.
function godtokVarselEtter(sak: Sak, gr: Grense, k: Krav, p: Kravpost): boolean {
  for (const g of sak.godtar) {
    if (g.dag <= gr.dag || !('varsel' in g.om)) continue
    const { varsel, post } = g.om
    if (post !== undefined && post !== p.id) continue
    if (!varsler(k, p).includes(varsel)) continue
    const svar = sak.svar.filter(b => 'varsel' in b.om && b.om.varsel === varsel &&
      (b.om.post === undefined || b.om.post === p.id))
    const valgt = pekerPaa(g, svar)
    if (!valgt.length || valgt[0].dag <= gr.dag || !gjelder(g, svar, g.dag)) continue
    if (!gr.trekk || sak.grunnlag.some(b => b.dag > gr.dag && b.dag <= valgt[0].dag)) return true
  }
  return false
}

// 3, 5 og 9. Et godtatt oppgjør gjelder én bestemt versjon og post.
function staarIgjen(sak: Sak, gr: Grense, k: Krav, p: Kravpost, svar: Svarbrev[], godtar: Godtar[]): boolean | Ukjent {
  let mulig = false
  for (const g of godtar) {
    if (!('versjon' in g.om)) continue
    const sett = g.om.forutsetter ?? []
    const aktuelle = forSett(svar, sett)
    const valgt = pekerPaa(g, aktuelle)
    if (!valgt.length || !gjelder(g, aktuelle, g.dag)) continue
    // 5. Etter trekk er det først noe å svare på ved ny påberopelse.
    if (gr.trekk && !sak.grunnlag.some(p => p.dag > gr.dag && p.dag <= valgt[0].dag)) continue
    if (!gr.trekk && gjelder(g, aktuelle) && siste(omSett(godtar, sett)).includes(g)) return true
    mulig = true
  }
  return mulig || godtokVarselEtter(sak, gr, k, p) ? U : false
}

// 10 og tabellen. Tap prøves for alle varsler etter én bestemmelse
// samlet. Begrensningene i 33.6.1, 34.1.3 og 34.3.3 gir ikke null.
// 33.6.2: løsningen sperrer ikke for et faktisk svar etter 33.6.1.
function tapt(alle: Varsel[], inn: Innsigelser, spor: Krav['spor']): boolean | 'ved godtakelse' | Ukjent {
  const tap = spor === 'frist' ? ['33.4', '33.6.2'] : ['34.1.2']
  let mulig = false
  for (const rad of [...tap, '32.2']) {
    const gruppe = alle.filter(v => v.startsWith(rad + ':'))
    if (!gruppe.length || !gruppe.every(v => inn[v] === 'godtatt' || inn[v] === U)) continue
    // 32.2 omtaler retten til å påberope endring, uten å angi postens skjebne.
    if (rad === '32.2') return mulig ? 'ved godtakelse' : U
    if (gruppe.every(v => inn[v] === 'godtatt')) return true
    mulig = true
  }
  return mulig ? 'ved godtakelse' : false
}

type Beregnet = { post: PostSvar; bidrag: number | Ukjent }

function beregnPost(sak: Sak, k: Krav, p: Kravpost, krevd: boolean, svar: Svarbrev[], godtar: Godtar[]): Beregnet {
  const alle = varsler(k, p)
  const inn: Innsigelser = {}
  const spoer: Varsel[] = []
  let usikkertSpoersmaal = false
  for (const v of alle) {
    // 2, 8 og 9. Bruk hele varselidentiteten, på tvers av versjoner og trekk.
    const historikk = sak.svar.filter(b => 'varsel' in b.om && b.om.varsel === v &&
      (b.om.post === undefined || b.om.post === p.id))
    const naa = siste(historikk)
    const konflikt = motstrid(naa)
    // 12. Også en merknad kan være svar på spørsmålet om tid.
    const nytt = !naa.length || konflikt || spoerIgjen(sak, k, p.id, v, naa[0].dag)
    if (nytt === U) usikkertSpoersmaal = true
    else if (nytt) spoer.push(v)
    // 34.4. Manglende eller sent varsel er bare en merknad.
    if (!naa.length || v.startsWith('34.4:')) continue
    if (konflikt) inn[v] = UAVKLART
    else if (naa[0].svar === 'nei') {
      const ok = akseptertInnsigelse(sak, v, p.id, historikk)
      inn[v] = ok === U ? U : ok ? 'godtatt' : 'åpen'
    }
  }
  // 9–10. Vis enigheten uten innsigelser uavhengig av dagens utfall.
  const belop = krevd ? p.krevd : undefined
  const iTide = enige(svar, godtar, belop, [])
  const sett = Object.keys(inn)
  const naa = sett.length ? enige(svar, godtar, belop, sett) : iTide
  const tap = tapt(alle, inn, k.spor)
  // 10. Fullt tap avgjør posten. Ellers hindrer åpne eller
  // motstridende innsigelser avklaring, også ved et godtatt beløp.
  const sperret = sett.some(v => inn[v] === 'åpen' || inn[v] === UAVKLART)
  const usikker = sett.some(v => inn[v] === U)
  const verdi = sperret || naa === UAVKLART ? null : naa
  let avklart: PostSvar['avklart'] = verdi
  if (tap === true) avklart = 0
  else if (tap === 'ved godtakelse' || (tap === U && (verdi !== 0 || usikker))) avklart = U
  else if (usikker && verdi !== null) avklart = U
  // 11. Usikkerhet mellom null kroner, ingen avklaring og oppgjørsform
  // påvirker ikke summen. Bare et mulig beløp ulikt null kan gjøre det.
  const bidrag = typeof avklart === 'number' ? avklart :
    avklart === U && tap !== 'ved godtakelse' && typeof verdi === 'number' && verdi !== 0 ? U : 0
  return {
    post: { krevd, innsigelser: inn, spoer: usikkertSpoersmaal ? U : spoer, enigeHvisITide: iTide, avklart },
    bidrag,
  }
}

// 4, 5 og 11. Ved strykning kan én post stå selv om resten er borte.
function beregnKrav(sak: Sak, k: Krav, gr: Grense | null): KravSvar {
  const poster: Resultat['poster'] = Object.create(null)
  let sum: number | Ukjent = 0
  let sikker = false
  let mulig = false
  for (const p of k.poster) {
    // 5 og 9. Bare svar på oppgjøret strykes her. Varselsvar følger varselet.
    const svar = sak.svar.filter(b => 'versjon' in b.om && b.om.versjon === k.versjon &&
      b.om.post === p.id && (!gr || b.dag > gr.dag))
    const godtar = godkjenteSvar(svar, sak.godtar.filter(b => 'versjon' in b.om &&
      b.om.versjon === k.versjon && b.om.post === p.id && (!gr || b.dag > gr.dag)))
    const med = gr ? staarIgjen(sak, gr, k, p, svar, godtar) : true
    if (!med) continue
    const { post, bidrag } = beregnPost(sak, k, p, gr === null, svar, godtar)
    if (med === U) {
      mulig = true
      poster[p.id] = U
      if (bidrag !== 0) sum = U
    } else {
      sikker = true
      poster[p.id] = post
      sum = typeof sum === 'number' && typeof bidrag === 'number' ? sum + bidrag : U
    }
  }
  if (gr && !sikker) return mulig ? U : null
  return { versjon: k.versjon, poster: { ...poster }, sum }
}

// 5. Behold feltene som følger av alle lesningene, også når et
// annet felt eller en annen post avhenger av hvilken lesning en velger.
function sammenhold(a: KravSvar, b: KravSvar): KravSvar {
  if (a === b) return a
  if (!a || !b || typeof a === 'string' || typeof b === 'string') return U
  const poster: Resultat['poster'] = Object.create(null)
  for (const id of new Set([...Object.keys(a.poster), ...Object.keys(b.poster)])) {
    const x = Object.hasOwn(a.poster, id) ? a.poster[id] : undefined
    const y = Object.hasOwn(b.poster, id) ? b.poster[id] : undefined
    if (!x || !y || x === U || y === U) poster[id] = U
    // 9 og 12. Innsigelser og spørsmål følger samme varsler i begge tilfeller.
    else poster[id] = {
      krevd: x.krevd === y.krevd ? x.krevd : U,
      innsigelser: x.innsigelser,
      spoer: x.spoer,
      enigeHvisITide: x.enigeHvisITide === y.enigeHvisITide ? x.enigeHvisITide : U,
      avklart: x.avklart === y.avklart ? x.avklart : U,
    }
  }
  return { versjon: a.versjon, poster: { ...poster }, sum: a.sum === b.sum ? a.sum : U }
}

function vurderVersjon(sak: Sak, k: Krav): KravSvar {
  // 4. Trekk av siste krav fjerner kravet.
  if (sak.trekk.some(b => b.versjon === k.versjon)) return null
  // 5. En ny kravversjon i perioden uten påberopelse.
  const da = tilhoerer(sak, k)
  const mellom = da.some(p => sak.trekk.some(t => t.versjon === p.versjon && t.dag < k.dag))
  const valg = da.length > 1
    ? [...new Set(da.flatMap(p => strykninger(sak, k, p)))]
    : strykninger(sak, k, da[0])
  let resultat = beregnKrav(sak, k, valg[0])
  for (let i = 1; i < valg.length; i++) {
    resultat = sammenhold(resultat, beregnKrav(sak, k, valg[i]))
  }
  return mellom ? sammenhold(resultat, null) : resultat
}

function kravSvar(sak: Sak, spor: Krav['spor']): KravSvar {
  // 4–5. Ingen tidligere versjon rykker opp. Dersom alt er strøket
  // eller trukket, er det ikke lenger noe valg mellom versjoner.
  const alle = siste(sak.krav.filter(k => k.spor === spor))
  if (!alle.length) return null
  if (alle.some(b => b.versjon !== alle[0].versjon)) {
    return alle.every(k => vurderVersjon(sak, k) === null) ? null : UAVKLART
  }
  return vurderVersjon(sak, alle[0])
}

export function les(utsagn: Utsagn[]): Svar {
  // 6. Endringsordren går foran alle andre utsagn, uavhengig av dato.
  if (utsagn.some(b => b.hva === 'gir endringsordre' && b.fra === 'BH')) {
    return { endringsordre: true, forholdet: null, vederlag: null, frist: null }
  }
  const sak: Sak = {
    grunnlag: [], krav: [], svar: [], godtar: [], trekk: [], rettelser: [], grenser: [],
  }
  // 1 og 7. Sorter en kopi. Bruk avsenderens utsagn uten selv å
  // bedømme frister, binding eller hva løsningen ville latt dem sende.
  for (const b of [...utsagn].sort((a, b) => a.dag - b.dag)) {
    if (b.hva === 'svarer') {
      if (b.fra === 'BH') sak.svar.push(b)
    } else if (b.fra === 'TE') {
      switch (b.hva) {
        case 'påberoper': sak.grunnlag.push(b); break
        case 'krever': sak.krav.push(b); break
        case 'godtar': sak.godtar.push(b); break
        case 'trekker': sak.trekk.push(b); break
        case 'retter datoen': sak.rettelser.push(b); break
      }
    }
  }
  sak.grenser = finnGrenser(sak)
  return {
    endringsordre: false, forholdet: forhold(sak),
    vederlag: kravSvar(sak, 'vederlag'), frist: kravSvar(sak, 'frist'),
  }
}

export const hull: Leser['hull'] = [
  {
    setning: '2, 3 og 5. «Har parten sagt to ulike ting om det samme dag, vises begge, og spørsmålet er ikke avklart.»',
    forloep: 'Dag 1 påberoper TE A og krever 100 kr. Dag 2 svarer BH både ja og nei på A. Dag 3 godtar TE avslagsbrevet.',
    lesninger: ['Det bestemte avslaget kan godtas og stryker kravet.', 'Det finnes ikke et entydig avslag som kan stryke kravet. Forholdet er uansett uavklart.'],
  },
  {
    setning: '3 og 5. «Godtakelsen gjelder så lenge byggherren ikke har sagt noe annet etter det svaret.»',
    forloep: 'Dag 1 påberoper TE A og krever 100 kr. BH sier nei dag 2 og ja dag 3. Dag 4 godtar TE uttrykkelig brevet fra dag 2.',
    lesninger: ['Jeg følger punkt 3. Avslaget var allerede erstattet da TE godtok det, så kravet står.', 'Selve erklæringen om godtakelse stryker kravet etter punkt 5.'],
  },
  {
    setning: '4. «Er to versjoner sendt samme dag, er det ikke avklart hvilken som gjelder.»',
    forloep: 'Dag 1 krever TE 100 kr i K1 og 120 kr i K2. Dag 2 trekker TE K2.',
    lesninger: ['Jeg prøver siste dato først. Det er fortsatt uavklart hvilken versjon som var sist. Er begge borte, er det ikke noe krav.', 'Trekket løser valget slik at K1 står alene.'],
  },
  {
    setning: '5. «Nevner det ingen, er det den siste som var sendt før den dagen.»',
    forloep: 'Dag 1 påberoper TE A og krever 100 kr. Samme dag avslår BH A, og TE godtar uten å nevne påberopelsen.',
    lesninger: ['Ingen påberopelse var sendt før dag 1, så ingen krav strykes.', 'Godtakelsen av det eneste avslaget stryker også kravet fra samme dag.'],
  },
  {
    setning: '5. «Et krav hører til den siste påberopelsen som var sendt da, og strykes sammen med den.»',
    forloep: 'Dag 1 krever TE 100 kr. Første påberopelse A kommer dag 2. TE trekker A dag 3.',
    lesninger: ['Alle tidligere krav i saken strykes.', 'Kravet kunne ikke høre til A da det ble sendt, og står derfor fortsatt.'],
  },
  {
    setning: '4 og 5. «Den brevet nevner, og alle før den.»',
    forloep: 'Dag 1 påberoper TE både A og B. Dag 2 krever TE 100 kr uten å si under hvilken. Dag 3 trekker TE A.',
    lesninger: ['Kravet hørte til A og strykes.', 'Kravet hørte til B og står. Punkt 4 avgjør ikke hvilken påberopelse kravet fulgte.'],
  },
  {
    setning: '5 og 7. «Et krav hører til den siste påberopelsen som var sendt da, og strykes sammen med den.»',
    forloep: 'TE påberoper A dag 1 og B dag 2. Dag 3 krever TE 100 kr uttrykkelig under A. Dag 4 trekkes A.',
    lesninger: ['Brevet bestemmer tilhørigheten, så kravet strykes med A.', 'Siste påberopelse B bestemmer tilhørigheten, så kravet står.'],
  },
  {
    setning: '5. «Er påberopelsen trukket, er det ikke noe å svare på før forholdet er påberopt på nytt.»',
    forloep: 'TE påberoper A dag 1, trekker A dag 2 og sender et nytt krav på 100 kr dag 3.',
    lesninger: ['Det nye kravet står fordi strykningen sluttet dag 2. BH kan ennå ikke svare.', 'Det finnes ikke noe krav før ny påberopelse.'],
  },
  {
    setning: '5. «Er påberopelsen trukket, er det ikke noe å svare på før forholdet er påberopt på nytt.»',
    forloep: 'Dag 1 påberoper TE A og krever 100 kr. TE trekker A dag 2 og påberoper B dag 3. BH svarer 80 kr på det gamle kravet dag 4. TE godtar dag 5.',
    lesninger: ['Etter ny påberopelse kan også det gamle kravet stå igjen med 80 kr.', 'Bare ved godtatt avslag kan et svar få en strøket post tilbake. Etter trekk må kravet sendes på nytt.'],
  },
  {
    setning: '3 og 5. «Kravet står igjen bare når totalentreprenøren sender det på nytt, eller for de kravpostene der de godtar et svar byggherren har gitt etter den dagen.»',
    forloep: 'Dag 1 påberoper TE A og krever 100 kr. Avslaget godtas dag 2. BH svarer 80 kr dag 3, TE godtar dag 4 og BH endrer til 70 kr dag 5.',
    lesninger: ['Godtakelsen dag 4 fikk posten tilbake. Den står nå uten enighet.', 'Posten står bare så lenge godtakelsen gjelder, og faller bort dag 5.'],
  },
  {
    setning: '5 og 9. «Byggherren svarer på to spørsmål om hver kravpost.»',
    forloep: 'Dag 1 påberoper TE A og krever 100 kr på P. Avslaget godtas dag 2. BH sier dag 3 at varselet for P var sent. TE godtar innsigelsen dag 4.',
    lesninger: ['Også dette er et godtatt svar om P, så posten står igjen.', 'Bare et godtatt svar om oppgjøret kan få P tilbake.'],
  },
  {
    setning: '3 og 9. «Nevner byggherren ingen kravpost, gjelder det alle som bygger på varselet, også nye.»',
    forloep: 'Dag 1 krever TE 100 kr på P. Dag 2 gjør BH innsigelse mot V bare for P. Dag 3 godtar TE et svar om V uten å angi post eller svarbrev.',
    lesninger: ['Det eneste svaret om V identifiserer P, så innsigelsen er godtatt.', 'Godtakelsen uten post krever et generelt svar. Innsigelsen mot P er åpen.'],
  },
  {
    setning: '3, 9 og 10. «Svaret følger varselet til nye versjoner av kravet, også når kravet eller påberopelsen er trukket.»',
    forloep: 'Dag 1 krever TE 100 kr på P med V. BH gjør innsigelse dag 2, TE godtar dag 3 og krever 120 kr på P med V dag 4.',
    lesninger: ['Jeg lar godtakelsen følge samme svar etter punkt 3. BH har ikke sagt noe annet om V.', 'Bare svaret følger med. TE må godta innsigelsen på nytt.'],
  },
  {
    setning: '2 og 9. «En oppgjørsform gjelder uansett.»',
    forloep: 'Dag 1 krever TE regningsarbeid. Dag 2 svarer BH regningsarbeid. Dag 3 svarer BH 80 kr hvis V kom i tide. Dag 4 godtar TE innsigelsen mot V fra dag 3.',
    lesninger: ['Jeg bruker siste svar for hvert sett innsigelser. Med innsigelsen gjelder fortsatt regningsarbeid.', 'Det nye beløpet erstatter hele svaret på oppgjøret, også der beløpet ikke gjelder.'],
  },
  {
    setning: '10 og rad 32.2. «Retten til å påberope pålegget som en endring er tapt.»',
    forloep: 'Dag 1 krever TE 100 kr med varsel V etter 32.2. Dag 2 gjør BH innsigelse mot V. TE godtar dag 3.',
    lesninger: ['Hele posten som bygger på V er tapt og avklart til 0 kr.', 'Bare retten til å påberope endring er omtalt. Posten har fortsatt ikke noe avtalt oppgjør.'],
  },
  {
    setning: '10. «Er hele kravposten tapt etter tabellen, er den avklart til null når innsigelsen er godtatt.»',
    forloep: 'Dag 1 krever TE 100 kr. Dag 2 gjør BH innsigelse etter både 34.1.2 og 34.1.3. Dag 3 godtar TE bare den første.',
    lesninger: ['Jeg følger særregelen om helt tap. Posten er avklart til 0 kr etter 34.1.2.', 'Den åpne innsigelsen etter 34.1.3 hindrer enhver avklaring.'],
  },
  {
    setning: '12. «Den spør også når totalentreprenøren etter svaret har latt kravposten bygge på et varsel den ikke bygde på sist, rettet datoen for varselet eller påberopt forholdet på nytt etter punkt 5.»',
    forloep: 'Dag 1 sier BH at V kom i tide. Dag 2 krever TE for første gang 100 kr på P med V.',
    lesninger: ['Det finnes ingen tidligere P å sammenligne med, så svaret er nok.', 'V er nytt for P, så løsningen spør på nytt.'],
  },
  {
    setning: '12. «Den spør også når totalentreprenøren etter svaret har latt kravposten bygge på et varsel den ikke bygde på sist, rettet datoen for varselet eller påberopt forholdet på nytt etter punkt 5.»',
    forloep: 'Dag 1 krever TE 100 kr på P med V. BH svarer dag 2. Dag 3 krever TE bare 20 kr på Q. Dag 4 er P med V tilbake.',
    lesninger: ['Sist betyr sist P var med. P bygde på V, så løsningen spør ikke.', 'Sist betyr forrige kravversjon. Der manglet P, så løsningen spør.'],
  },
  {
    setning: '4 og 12. «Den spør også når totalentreprenøren etter svaret har latt kravposten bygge på et varsel den ikke bygde på sist, rettet datoen for varselet eller påberopt forholdet på nytt etter punkt 5.»',
    forloep: 'Dag 1 krever TE både 100 kr på P med V og 110 kr på P med W i hver sin versjon. BH svarer på V dag 2. Dag 3 krever TE 120 kr på P med V.',
    lesninger: ['Med første versjon som sammenligningsgrunnlag trengs ikke nytt svar.', 'Med andre versjon som sammenligningsgrunnlag må løsningen spørre om V.'],
  },
]

