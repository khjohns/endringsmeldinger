/**
 * Punktet i panelet «Punktene i brevet» for avsnittet du står i (U-15 i BF-14, `aria-current`):
 * det siste avsnittet som har passert en linje 30 % ned i vinduet, eller det siste når rullingen
 * er i bunnen. Rullingen fanges på `document` i capture-fasen, så den teller både når dokumentet
 * ruller og når et indre element med skjemaet gjør det. Lytteren lages på nytt bare når
 * avsnittene endres. Kalles mens komponenten initialiseres, med ID-ene til avsnittene i
 * skjemaets rekkefølge.
 */
export function punktetISyne(avsnitt: () => readonly string[]): { readonly punkt: string | null } {
  const punktider = $derived(avsnitt().join(' '));
  let punkt = $state<string | null>(null);
  $effect(() => {
    const ider = punktider.split(' ');
    let rulleflate: Element | null = document.scrollingElement;
    const finn = () => {
      const linje = window.innerHeight * 0.3;
      let valgt = ider[0] ?? null;
      for (const x of ider) {
        const el = document.getElementById(x);
        if (el && el.getBoundingClientRect().top <= linje) valgt = x;
      }
      const r = rulleflate;
      if (r && r.scrollTop > 0 && r.scrollTop + r.clientHeight >= r.scrollHeight - 1)
        valgt = ider.at(-1) ?? valgt;
      punkt = valgt;
    };
    let ramme = 0;
    // Bare rullingen av en flate som har skjemaet, teller: ikke brevet ved siden av eller et felt.
    const planlegg = (e?: Event) => {
      if (e?.target instanceof Element) {
        const forste = document.getElementById(ider[0] ?? '');
        if (!forste || e.target === forste || !e.target.contains(forste)) return;
        rulleflate = e.target;
      } else if (e?.target === document) rulleflate = document.scrollingElement;
      cancelAnimationFrame(ramme);
      ramme = requestAnimationFrame(finn);
    };
    // Et klikk i panelet som ikke ruller, fordi siden er kort, markerer punktet det fører til.
    const valgtIPanelet = () => {
      let x = location.hash.slice(1);
      try {
        x = decodeURIComponent(x);
      } catch {
        return;
      }
      const maal = document.getElementById(x);
      const treff = maal && ider.find((i) => document.getElementById(i)?.contains(maal));
      if (treff) punkt = treff;
    };
    finn();
    document.addEventListener('scroll', planlegg, { capture: true, passive: true });
    window.addEventListener('resize', planlegg);
    window.addEventListener('hashchange', valgtIPanelet);
    return () => {
      cancelAnimationFrame(ramme);
      document.removeEventListener('scroll', planlegg, { capture: true });
      window.removeEventListener('resize', planlegg);
      window.removeEventListener('hashchange', valgtIPanelet);
    };
  });
  return {
    get punkt() {
      return punkt;
    },
  };
}
