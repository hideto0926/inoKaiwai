import { makeStage } from './trial.js';

// 英語の文。日本語は、アプリと同じ文（solid/catalog.json）を使う
const EN = {
  daisen: { title: 'Tomb of Emperor Nintoku', lead: 'A forest today. When new, a hill of shining stone',
    text: 'About 486 m long and ringed by three moats, this is the largest tomb in Japan. Officially it belongs to Emperor Nintoku, but it cannot be excavated and whose tomb it really is remains unconfirmed. Today it looks like a wooded hill. When it was built, its slopes were covered in small stones with rows of clay haniwa on every terrace. The left half shows it when new, the right half as it is now.',
    facts: [['Length', 'about 486 m'], ['Round part', '249 m across, 35.8 m high'], ['Built', '5th century'], ['Labour', 'about 6.8 million worker-days over 15 years 8 months (Obayashi Corporation estimate)'], ['Place', 'Sakai, Osaka. World Heritage Site']],
    note: 'Length, width, height, terraces and moats follow Sakai City’s published data. Haniwa are drawn larger and fewer than in reality. Stone colour and the workers’ village are imagined.',
    labels: ['Tomb of Emperor Nintoku, 486 m', 'When it was new', 'The forest today', 'Rows of haniwa', 'Side platform', 'Three moats', 'Place of worship', 'The town today'] },
  sazae: { title: 'Sazae-do, Aizu', lead: 'A double spiral where no one meets',
    text: 'One ramp goes up, another comes down. Two spirals are nested half a turn apart, so visitors never walk the same stretch twice or meet anyone coming the other way. Thirty-three statues of Kannon once lined the ramps. The red ramp climbs, the blue one descends, and the gold is the arched bridge at the top.',
    facts: [['Height', 'about 16.5 m'], ['Shape', 'hexagonal, three storeys'], ['Built', '1796'], ['Place', 'Aizuwakamatsu, Fukushima']],
    note: 'Height, hexagon, pillars and the two ramps follow published sources. Width and slope are approximate. Ramp colours are for clarity, and the front walls are removed so you can see inside.',
    labels: ['Sazae-do, about 16.5 m', 'Up ramp', 'Down ramp', 'Bridge at the top', 'Entrance'] },
  izumo: { title: 'Ancient Izumo Shrine', lead: 'A shrine said to have stood 48 m high',
    text: 'Tradition says the shrine once rose about 48 m, twice its height today. Few believed it, until excavations from 2000 uncovered pillars made of three great cedars bound together, about 3 m across, just as an old plan had shown. The same plan gives the approach ramp a length of about 109 m.',
    facts: [['Height', 'about 48 m, by tradition'], ['Pillars', 'nine, each three trunks bound to about 3 m'], ['Ramp', 'about 109 m'], ['Pillars found', '2000'], ['Place', 'Izumo, Shimane']],
    note: 'Whether it truly stood 48 m high is still debated. The nine pillars and ramp follow the old plan and the excavation. Roof shape, colours and stairs are imagined from reconstruction studies.',
    labels: ['Ancient shrine, 48 m', 'Three trunks bound as one', 'Ramp, about 109 m', 'People for scale'] },
  kiyomizu: { title: 'The Stage of Kiyomizu-dera', lead: 'A 13 m stage, joined without nails',
    text: 'It is a stage in the true sense, built to offer performances to Kannon. Eighteen thick zelkova pillars stand on the slope, locked together by crossbeams threaded through them. With no nails, the timbers support one another and hold firm in earthquakes. In the Edo period people really did jump from it to make a wish, until it was banned in 1872.',
    facts: [['Stage height', 'about 13 m'], ['Pillars', '18, of zelkova'], ['Present building', 'rebuilt in 1633'], ['Place', 'Kyoto. National Treasure, World Heritage Site']],
    note: 'Stage height, pillar count and hall size follow published figures. Pillar spacing, the number of crossbeams and the cliff are approximate.',
    labels: ['The stage, 13 m', 'Main hall', '18 pillars and crossbeams', 'Side wing'] },
  tsujun: { title: 'Tsujun Bridge', lead: 'A stone bridge that carries water over a valley',
    text: 'The Shiraito plateau was cut off by valleys and had no water. The village head Futa Yasunosuke had an arch built across, with three stone pipes laid on top. Water drops to the bridge, and pressure pushes it back up the other side. It still feeds about 100 hectares of rice fields. The spray in the middle flushes silt from the pipes.',
    facts: [['Built', '1854'], ['Length', 'about 76–78 m'], ['Height', 'about 20 m'], ['Water', 'drops 7.5 m, rises 5.8 m'], ['Place', 'Yamato, Kumamoto. National Treasure']],
    note: 'Length, height, arch and water levels follow published figures. The valley, the number of stones and the cut-away pipe are imagined.',
    labels: ['Tsujun Bridge, 20 m', 'Inlet, slightly higher', 'Outlet', 'Water inside the pipes', 'Spray that flushes silt'] },
};
const order = Object.keys(EN), $ = s => document.querySelector(s), box = $('#stage'), play = $('.play'), end = $('.end'), tell = $('.tell .scroll'), stops = $('.stops');
const word = { ja: { load: '立体を組み立てています', fail: '立体を読みこめませんでした。通信を確かめて、もう一度えらんでください。', none: 'お使いのブラウザでは、立体を表示できません。文章はこのまま読めます。', next: '次は、', last: '体験をおえる', end: 'つづきはアプリで' },
  en: { load: 'Building the model', fail: 'The model could not be loaded. Check your connection and choose it again.', none: 'This browser cannot show the 3D models, but you can still read the text.', next: 'Next: ', last: 'Finish the trial', end: 'More in the app' } };
let at = 0, stage = null, catalog = null, broken = false;
const lang = () => document.documentElement.lang === 'en' ? 'en' : 'ja';
const page = id => lang() === 'en' ? EN[id] : { ...catalog?.[id], labels: catalog?.[id]?.labels.map(l => l[0]) ?? [] };

function buttons() {
  stops.replaceChildren(...[...order, 'end'].map((id, i) => {
    const b = document.createElement('button');
    b.role = 'tab'; b.ariaSelected = i === at; b.textContent = id === 'end' ? word[lang()].end : page(id).title ?? '';
    b.onclick = () => go(i); return b;
  }));
  const on = stops.children[at];
  if (on) stops.scrollTo({ left: on.offsetLeft - stops.clientWidth / 2 + on.offsetWidth / 2, behavior: 'smooth' });
}
function write() {
  buttons();
  if (at >= order.length) return;
  const w = page(order[at]), dl = tell.querySelector('dl');
  tell.querySelector('h2').textContent = w.lead ?? ''; tell.querySelector('.main').textContent = w.text ?? ''; tell.querySelector('.small').textContent = w.note ?? '';
  dl.replaceChildren(...(w.facts ?? []).map(([a, b]) => { const d = document.createElement('div'), t = document.createElement('dt'), v = document.createElement('dd'); t.textContent = a; v.textContent = b; d.append(t, v); return d; }));
  $('[data-do=back]').disabled = at === 0;
  $('[data-do=next]').textContent = at === order.length - 1 ? word[lang()].last : word[lang()].next + (page(order[at + 1]).title ?? '');
}
function say(key) { $('.note').textContent = key ? word[lang()][key] : ''; }

async function go(i, first) {
  at = i;
  const isEnd = i >= order.length;
  play.hidden = isEnd; end.hidden = !isEnd;
  if (isEnd) { write(); end.focus({ preventScroll: true }); }
  else {
    tell.classList.add('swap');
    setTimeout(() => { write(); tell.scrollTop = 0; tell.classList.remove('swap'); }, first ? 0 : 200);
    buttons();
    if (stage && !broken) {
      box.classList.remove('fail'); box.classList.add('wait'); say('load');
      try { if (await stage.show(order[i], page(order[i]).labels)) box.classList.remove('wait'); }
      catch (e) { console.error(e); if (at === i) { box.classList.replace('wait', 'fail'); say('fail'); } }
    }
  }
  if (!first) { const top = $('#trial').getBoundingClientRect().top; if (top < -8) $('#trial').scrollIntoView({ block: 'start' }); }
}
document.addEventListener('click', e => {
  const act = e.target.closest('[data-do]')?.dataset.do;
  if (act === 'next') go(at + 1); else if (act === 'back') go(Math.max(at - 1, 0)); else if (act === 'again') go(0);
  else if (act === 'in') stage?.zoom(1.35); else if (act === 'out') stage?.zoom(1 / 1.35); else if (act === 'home') stage?.home();
});
box.tabIndex = 0;
box.addEventListener('keydown', e => {
  const turn = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }[e.key];
  if (turn && e.target === box) { e.preventDefault(); stage?.turn(...turn); }
});
addEventListener('lang', () => { if (!catalog) return; write(); if (stage && at < order.length && !box.classList.contains('wait')) stage.name(page(order[at]).labels); });

say('load');
const broke = () => { broken = true; box.classList.remove('wait'); box.classList.add('fail'); say('none'); };
try {
  const cards = await (await fetch(new URL('./solid/catalog.json', import.meta.url))).json();
  catalog = Object.fromEntries(cards.map(c => [c.id, c]));
  const start = order.indexOf(new URLSearchParams(location.search).get('site'));
  at = Math.max(start, 0); write();
  stage = await makeStage(box, $('.tags'), broke);
} catch (e) { console.error(e); broke(); }
await go(at, true);
