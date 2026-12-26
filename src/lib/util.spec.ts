import assert from 'node:assert/strict';
import { youtube } from './util';
import { sanitize, seed } from './model';

const ID = 'dQw4w9WgXcQ';
it('link YouTube riconosciuti', () => {
  for (const l of [
    `https://www.youtube.com/watch?v=${ID}&list=x`,
    `https://youtu.be/${ID}?si=abc`,
    `https://m.youtube.com/shorts/${ID}`,
    `youtube.com/embed/${ID}`,
    `https://youtube.com/live/${ID}`,
  ])
    assert.deepEqual(youtube(l), { id: ID, inizio: 0 }, l);
  assert.equal(youtube(`https://youtu.be/${ID}?t=1m30s`)?.inizio, 90);
  assert.equal(youtube(`https://youtu.be/${ID}?t=45`)?.inizio, 45);
});
it('altri link rifiutati', () => {
  for (const l of [
    '',
    'ciao',
    'javascript:alert(1)',
    'https://vimeo.com/1',
    `https://youtube.com.finto.it/watch?v=${ID}`,
    'https://youtube.com/watch?v="><b>',
    'https://youtube.com/@canale',
  ])
    assert.equal(youtube(l), null, l);
});
it("il video del passo si conserva; chi non ce l'ha non cambia", () => {
  const d = seed();
  const [a, b] = sanitize({
    ...d,
    passi: [
      { id: 'A', nome: 'A', video: 'https://youtu.be/' + ID },
      { id: 'B', nome: 'B' },
    ],
  }).passi;
  assert.equal(a.video, 'https://youtu.be/' + ID);
  assert.ok(!('video' in b));
});
