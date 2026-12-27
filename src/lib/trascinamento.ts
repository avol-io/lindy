// Trascinamento dei blocchetti. Dito: pressione lunga. Mouse: basta muovere.
// Lavora sul DOM, senza React: durante il gesto non si ridisegna nulla.
const ATTESA = 300;
const SOGLIA = 6;

export interface Destinazione {
  fid: string;
  t: number;
  /** Davanti a questo elemento, se a `t` ce n'è più di uno. */
  prima?: string;
  el: HTMLElement;
  lato: 'dentro' | 'prima' | 'dopo';
}
interface Opzioni {
  /** Dove cadrebbe il blocchetto `id` lasciandolo su `el`. */
  trova(el: HTMLElement, x: number, id: string): Destinazione | null;
  /** Lasciato su una destinazione. */
  fine(id: string, d: Destinazione): void;
  /** Inizio e fine del trascinamento. */
  attivo(si: boolean): void;
}
interface Gesto {
  el: HTMLElement;
  id: string;
  pid: number;
  x: number;
  y: number;
  x0: number;
  y0: number;
  dx: number;
  dy: number;
  touch: boolean;
  on: boolean;
  timer?: ReturnType<typeof setTimeout>;
  fant?: HTMLElement;
  dest: Destinazione | null;
}

// Elemento sotto il dito; tra una riga e l'altra vale la riga più vicina.
function vicino(x: number, y: number): HTMLElement | null {
  const el = document.elementFromPoint(x, y) as HTMLElement | null;
  if (!el || el.closest('.pezzo,.segnaposto,.buco,.foglio,nav')) return el;
  let riga: Element | null = null;
  let min = 60;
  for (const r of document.querySelectorAll('.riga')) {
    const b = r.getBoundingClientRect();
    const d = Math.max(b.top - y, y - b.bottom, 0);
    if (d < min) {
      min = d;
      riga = r;
    }
  }
  const pezzi = riga?.querySelectorAll<HTMLElement>('.pezzo,.buco') ?? [];
  return (
    [...pezzi].find((e) => {
      const b = e.getBoundingClientRect();
      return x >= b.left && x <= b.right;
    }) ?? null
  );
}

function evidenzia(d: Destinazione | null) {
  document
    .querySelectorAll<HTMLElement>('[data-lato]')
    .forEach((e) => delete e.dataset.lato);
  if (d) d.el.dataset.lato = d.lato;
}

/** Attiva il trascinamento dentro `root`; restituisce la funzione che lo toglie. */
export function trascinabile(root: HTMLElement, o: Opzioni): () => void {
  let g: Gesto | null = null;
  let raf = 0;
  let ignora = false;
  const smonta = new AbortController();
  const { signal } = smonta;

  const via = () => {
    if (!g) return;
    clearTimeout(g.timer);
    cancelAnimationFrame(raf);
    g.fant?.remove();
    root.querySelectorAll('.preso').forEach((e) => e.classList.remove('preso'));
    if (g.on) {
      evidenzia(null);
      o.attivo(false);
    }
    g = null;
  };
  const muovi = (g: Gesto) => {
    g.fant!.style.transform = `translate(${g.x - g.dx}px,${g.y - g.dy}px)`;
    const el = vicino(g.x, g.y);
    g.dest = el ? o.trova(el, g.x, g.id) : null;
    evidenzia(g.dest);
  };
  const scorri = () => {
    if (!g) return;
    const basso =
      document.querySelector('.foglio')?.getBoundingClientRect().top ??
      innerHeight;
    const v = g.y < 90 ? g.y - 90 : g.y > basso - 60 ? g.y - basso + 60 : 0;
    if (v) {
      scrollBy(0, Math.max(-14, Math.min(14, v / 4)));
      muovi(g);
    }
    raf = requestAnimationFrame(scorri);
  };
  const parti = (g: Gesto) => {
    g.on = true;
    o.attivo(true);
    const r = g.el.getBoundingClientRect();
    g.dx = g.x - r.left;
    g.dy = g.y - r.top;
    g.fant = g.el.cloneNode(true) as HTMLElement;
    g.fant.classList.add('fantasma');
    g.fant.style.cssText = `width:${r.width}px;height:${r.height}px`;
    document.body.append(g.fant);
    root
      .querySelectorAll<HTMLElement>('.pezzo,.segnaposto')
      .forEach((e) => e.dataset.id === g.id && e.classList.add('preso'));
    navigator.vibrate?.(15);
    muovi(g);
    scorri();
  };

  root.addEventListener(
    'pointerdown',
    (e) => {
      ignora = false;
      const el = (e.target as Element).closest<HTMLElement>(
        '.pezzo,.segnaposto',
      );
      if (g || !el || e.button) return;
      const nuovo: Gesto = {
        el,
        id: el.dataset.id!,
        pid: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        x0: e.clientX,
        y0: e.clientY,
        dx: 0,
        dy: 0,
        touch: e.pointerType !== 'mouse',
        on: false,
        dest: null,
      };
      g = nuovo;
      if (g.touch) g.timer = setTimeout(() => parti(nuovo), ATTESA);
    },
    { signal },
  );
  addEventListener(
    'pointermove',
    (e) => {
      if (!g || e.pointerId !== g.pid) return;
      g.x = e.clientX;
      g.y = e.clientY;
      if (g.on) return muovi(g);
      if (Math.hypot(g.x - g.x0, g.y - g.y0) < SOGLIA) return;
      if (g.touch)
        via(); // col dito, muoversi subito vuol dire scorrere la pagina
      else parti(g);
    },
    { signal },
  );
  addEventListener(
    'pointerup',
    (e) => {
      if (!g || e.pointerId !== g.pid) return;
      const { on, id, dest } = g;
      via();
      if (!on) return;
      ignora = true;
      if (dest) o.fine(id, dest);
    },
    { signal },
  );
  addEventListener(
    'pointercancel',
    (e) => {
      if (e.pointerId === g?.pid) via();
    },
    { signal },
  );
  addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape' || !g?.on) return;
      via();
      ignora = true;
    },
    { signal },
  );
  // Durante il trascinamento la pagina non deve scorrere né aprire menu.
  document.addEventListener(
    'touchmove',
    (e) => {
      if (g?.on) e.preventDefault();
    },
    { passive: false, signal },
  );
  root.addEventListener(
    'contextmenu',
    (e) => {
      if ((e.target as Element).closest('.pezzo,.segnaposto'))
        e.preventDefault();
    },
    { signal },
  );
  document.addEventListener(
    'click',
    (e) => {
      if (!ignora) return;
      ignora = false;
      e.stopPropagation();
      e.preventDefault();
    },
    { capture: true, signal },
  );
  return () => {
    via();
    smonta.abort();
  };
}
