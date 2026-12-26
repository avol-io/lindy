import type { ButtonHTMLAttributes } from 'react';

type Props = ButtonHTMLAttributes<HTMLButtonElement>;

/** Un pulsante che non invia il modulo in cui si trova. */
export const Tasto = (p: Props) => <button type="button" {...p} />;
