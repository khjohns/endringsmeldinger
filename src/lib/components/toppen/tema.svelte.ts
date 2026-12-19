export type Tema = 'light' | 'dark' | 'system';

function lesTema(): Tema {
  try {
    const lagret = localStorage.getItem('koe-theme');
    if (lagret === 'light' || lagret === 'dark') return lagret;
  } catch {
    // Nettleseren kan ha slått av lokal lagring.
  }
  return 'system';
}

export const tema = $state({ valg: lesTema() });

export function velgTema(valg: Tema) {
  tema.valg = valg;
  try {
    localStorage.setItem('koe-theme', valg);
  } catch {
    // Valget virker fortsatt til siden lastes på nytt.
  }
}

export function foelgTema() {
  const valg = tema.valg;
  const system = window.matchMedia?.('(prefers-color-scheme: dark)');
  function oppdater() {
    document.documentElement.classList.toggle(
      'dark',
      valg === 'dark' || (valg === 'system' && !!system?.matches)
    );
  }
  oppdater();
  if (valg === 'system') {
    system?.addEventListener('change', oppdater);
    return () => system?.removeEventListener('change', oppdater);
  }
}
