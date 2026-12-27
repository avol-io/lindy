/** Porta una frase al centro dello schermo e la evidenzia, dopo averla disegnata. */
export function vaiAllaFrase(id: string) {
  requestAnimationFrame(() => {
    const v = document.getElementById('v-' + id);
    v?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    v?.animate?.(
      [{ outline: '4px solid #ff7a59' }, { outline: '4px solid transparent' }],
      1400,
    );
  });
}
