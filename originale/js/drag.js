// Trascinamento dei blocchetti. Dito: pressione lunga. Mouse: basta muovere.
const ATTESA = 300, SOGLIA = 6;

// trova(el, x) → destinazione o null; mostra(dest) evidenzia; fine(id, dest) applica.
// Elemento sotto il dito; tra una riga e l'altra vale la riga più vicina.
function vicino(x, y) {
  const el = document.elementFromPoint(x, y);
  if (!el || el.closest('.pezzo,.buco,.foglio,nav')) return el;
  let riga = null, min = 60;
  for (const r of document.querySelectorAll('.riga')) {
    const b = r.getBoundingClientRect(), d = Math.max(b.top - y, y - b.bottom, 0);
    if (d < min) { min = d; riga = r; }
  }
  return riga && [...riga.querySelectorAll('.pezzo,.buco')].find(e => { const b = e.getBoundingClientRect(); return x >= b.left && x <= b.right; }) || null;
}

export function trascinabile(root, { trova, mostra, fine }) {
  let g = null, raf = 0, ignora = false;
  const via = () => {
    if (!g) return;
    clearTimeout(g.timer); cancelAnimationFrame(raf);
    g.fant?.remove();
    root.querySelectorAll('.preso').forEach(e => e.classList.remove('preso'));
    if (g.on) mostra(null);
    g = null;
  };
  const muovi = () => {
    g.fant.style.transform = `translate(${g.x - g.dx}px,${g.y - g.dy}px)`;
    const el = vicino(g.x, g.y);
    g.dest = el ? trova(el, g.x, g.id) : null;
    mostra(g.dest);
  };
  const scorri = () => {
    const basso = document.querySelector('.foglio')?.getBoundingClientRect().top ?? innerHeight;
    const v = g.y < 90 ? g.y - 90 : g.y > basso - 60 ? g.y - basso + 60 : 0;
    if (v) { scrollBy(0, Math.max(-14, Math.min(14, v / 4))); muovi(); }
    raf = requestAnimationFrame(scorri);
  };
  const parti = () => {
    g.on = true;
    const r = g.el.getBoundingClientRect();
    g.dx = g.x - r.left; g.dy = g.y - r.top;
    g.fant = g.el.cloneNode(true);
    g.fant.classList.add('fantasma');
    g.fant.style.cssText = `width:${r.width}px;height:${r.height}px`;
    document.body.append(g.fant);
    root.querySelectorAll('.pezzo').forEach(e => e.dataset.id === g.id && e.classList.add('preso'));
    navigator.vibrate?.(15);
    muovi(); scorri();
  };
  root.addEventListener('pointerdown', e => {
    ignora = false;
    const el = e.target.closest('.pezzo');
    if (g || !el || e.button) return;
    g = { el, id: el.dataset.id, pid: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, touch: e.pointerType !== 'mouse' };
    if (g.touch) g.timer = setTimeout(parti, ATTESA);
  });
  addEventListener('pointermove', e => {
    if (e.pointerId !== g?.pid) return;
    g.x = e.clientX; g.y = e.clientY;
    if (g.on) return muovi();
    if (Math.hypot(g.x - g.x0, g.y - g.y0) < SOGLIA) return;
    g.touch ? via() : parti(); // col dito, muoversi subito vuol dire scorrere la pagina
  });
  addEventListener('pointerup', e => {
    if (e.pointerId !== g?.pid) return;
    const { on, id, dest } = g;
    via();
    if (!on) return;
    ignora = true;
    if (dest) fine(id, dest);
  });
  addEventListener('pointercancel', e => e.pointerId === g?.pid && via());
  addEventListener('keydown', e => { if (e.key === 'Escape' && g?.on) { via(); ignora = true; } });
  // Durante il trascinamento la pagina non deve scorrere né aprire menu.
  document.addEventListener('touchmove', e => g?.on && e.preventDefault(), { passive: false });
  root.addEventListener('contextmenu', e => e.target.closest('.pezzo') && e.preventDefault());
  document.addEventListener('click', e => { if (ignora) { ignora = false; e.stopPropagation(); e.preventDefault(); } }, true);
  return () => !!g?.on;
}
