import {
  useEffect,
  useRef,
  type FormEvent,
  type InputHTMLAttributes,
} from 'react';

type Input = InputHTMLAttributes<HTMLInputElement>;

/**
 * Campo di un modulo. Non è controllato da React: vale ciò che c'è scritto
 * quando si invia, e il valore iniziale serve a capire se è stato modificato.
 */
export const Campo = ({
  testo,
  val,
  ...p
}: Input & { testo: string; name: string; val?: string | number }) => (
  <label>
    {testo}
    <input defaultValue={val} autoComplete="off" {...p} />
  </label>
);

/**
 * Campo che si salva da solo quando si finisce di scrivere. onChange di React
 * scatta a ogni tasto: qui serve l'evento `change` del browser.
 */
export function CampoDiretto({
  val,
  onSalva,
  ...p
}: Input & {
  val: string;
  onSalva: (valore: string, el: HTMLInputElement) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const salva = useRef(onSalva);
  useEffect(() => {
    salva.current = onSalva;
  });
  useEffect(() => {
    const el = ref.current!;
    const cambia = () => salva.current(el.value.trim(), el);
    el.addEventListener('change', cambia);
    return () => el.removeEventListener('change', cambia);
  }, []);
  // Se il valore cambia da fuori (annulla, sincronizzazione) il campo lo segue.
  useEffect(() => {
    ref.current!.value = val;
  }, [val]);
  return <input ref={ref} defaultValue={val} {...p} />;
}

/** onSubmit che passa i valori del modulo, senza spazi ai lati. */
export const invio =
  (f: (v: Record<string, string>) => void) =>
  (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const dati = new FormData(e.currentTarget);
    f(Object.fromEntries([...dati].map(([k, x]) => [k, String(x).trim()])));
  };
