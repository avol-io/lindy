// Le figure della guida: schermate stilizzate, senza testo, con in evidenza il
// punto da toccare. Solo decorative: i passaggi sono scritti accanto.
import type { ReactNode } from 'react';
import { LOGO_URL } from '../../lib/build-info';
import type { Dispositivo } from '../../lib/pwa/installazione';

/** I simboli da riconoscere nel browser, su una griglia 24×24. */
const SIMBOLI = {
  condividi: <path d="M12 15V3M8 7l4-4 4 4M8 10H5v11h14V10h-3" />,
  menu: <path d="M12 5v.1M12 12v.1M12 19v.1" strokeWidth="4" />,
  aggiungi: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <path d="M12 8v8M8 12h8" />
    </>
  ),
  scarica: <path d="M12 3v10M8 9.500l4 4 4-4M10 5H3v12h18v-4M8 21h8" />,
};
type Simbolo = keyof typeof SIMBOLI;

function Punto({ x, y, s }: { x: number; y: number; s: Simbolo }) {
  return (
    <>
      <circle cx={x} cy={y} r="12" className="fig-punto" />
      <g
        transform={`translate(${x - 7.5} ${y - 7.5}) scale(.625)`}
        className="fig-segno"
      >
        {SIMBOLI[s]}
      </g>
    </>
  );
}

const Figura = ({ children }: { children: ReactNode }) => (
  <svg className="figura" viewBox="0 0 112 84" aria-hidden="true">
    {children}
  </svg>
);

/** La barra del browser: in basso su iPhone, in alto altrove. */
function Barra({ d }: { d: Dispositivo }) {
  if (d === 'iphone')
    return (
      <Figura>
        <path d="M24 0V66a14 14 0 0 0 14 14H74a14 14 0 0 0 14-14V0" />
        <path d="M34 12H78M34 22H66M34 32H72" className="fig-riga" />
        <path d="M24 46H88" />
        <Punto x={56} y={62} s="condividi" />
      </Figura>
    );
  if (d === 'android')
    return (
      <Figura>
        <path d="M24 84V18A14 14 0 0 1 38 4H74A14 14 0 0 1 88 18V84" />
        <path d="M33 22H58" className="fig-riga" />
        <path d="M24 38H88" />
        <path d="M34 50H78M34 60H66M34 70H72" className="fig-riga" />
        <Punto x={74} y={22} s="menu" />
      </Figura>
    );
  return (
    <Figura>
      <rect x="4" y="8" width="104" height="68" rx="8" />
      <path d="M14 24H70" className="fig-riga" />
      <path d="M4 40H108" />
      <path d="M14 52H84M14 63H62" className="fig-riga" />
      <Punto x={90} y={24} s="scarica" />
    </Figura>
  );
}

/** Il menu aperto, con la voce giusta in evidenza. */
const Menu = () => (
  <Figura>
    <rect x="10" y="4" width="92" height="76" rx="10" />
    <path d="M22 17H70M22 67H62" className="fig-riga" />
    <rect x="15" y="28" width="82" height="28" rx="8" className="fig-punto" />
    <path d="M24 42H66" className="fig-segno" />
    <g transform="translate(75 34.500) scale(.625)" className="fig-segno">
      {SIMBOLI.aggiungi}
    </g>
  </Figura>
);

/** L'icona dell'app tra le altre. */
const Icona = () => (
  <Figura>
    <rect x="10" y="4" width="92" height="76" rx="12" />
    {[20, 46, 72].flatMap((x) =>
      [14, 48].map((y) =>
        x === 46 && y === 14 ? null : (
          <rect
            key={`${x} ${y}`}
            x={x}
            y={y}
            width="20"
            height="20"
            rx="5"
            className="fig-app"
          />
        ),
      ),
    )}
    <image href={LOGO_URL} x="44" y="12" width="24" height="24" />
  </Figura>
);

/** Le figure dei tre passaggi di ogni dispositivo. */
export const FIGURE: Record<Dispositivo, ReactNode[]> = {
  iphone: [<Barra d="iphone" />, <Menu />, <Icona />],
  android: [<Barra d="android" />, <Menu />, <Icona />],
  computer: [<Barra d="computer" />, <Icona />],
};
