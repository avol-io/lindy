import { elementi, scegliAperto } from '../../app/stato';
import { Segno } from '../../app/ui/segno';
import { Tasto } from '../../app/ui/tasto';

/** Scelta della sequenza o del blocco da aprire, e pulsante per crearne uno. */
export const Scegli = ({
  lista,
  id,
  testo,
  nuovo,
}: {
  lista: { id: string; nome: string }[];
  id: string;
  testo: string;
  nuovo: string;
}) => (
  <div className="bar">
    <label className="scegli">
      <span className="sr">{testo}</span>
      <select
        id="pick"
        value={id}
        onChange={(e) => scegliAperto(e.target.value)}
      >
        {lista.map((x) => (
          <option key={x.id} value={x.id}>
            {x.nome}
          </option>
        ))}
      </select>
    </label>
    <Tasto className="main" onClick={elementi.nuovo}>
      <Segno n="piu" />
      {nuovo}
    </Tasto>
  </div>
);
