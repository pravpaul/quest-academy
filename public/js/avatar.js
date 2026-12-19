/* Quest Academy: avatar, pet and world drawings shared by every game and the home page.
   Item and pet ids are permanent (they are saved in progress). Add new ones; never rename. */
/* cosmetics: p = price in coins (0 = free), rare = only from the weekly chest */
const ITEMS = [
  {id:'sk-1',k:'skin',n:'Light',p:0,c:'#f3caa6'},{id:'sk-2',k:'skin',n:'Warm',p:0,c:'#d9a47c'},{id:'sk-3',k:'skin',n:'Tan',p:0,c:'#b47b55'},{id:'sk-4',k:'skin',n:'Deep',p:0,c:'#7a4e33'},
  {id:'hs-long',k:'hair',n:'Long',p:0},{id:'hs-short',k:'hair',n:'Short',p:0},{id:'hs-bun',k:'hair',n:'Bun',p:0},{id:'hs-pony',k:'hair',n:'Ponytail',p:0},
  {id:'hc-black',k:'hairc',n:'Black',p:0,c:'#1b1310'},{id:'hc-brown',k:'hairc',n:'Brown',p:0,c:'#4a2a17'},{id:'hc-blonde',k:'hairc',n:'Blonde',p:40,c:'#e8c15a'},{id:'hc-pink',k:'hairc',n:'Pink',p:60,c:'#ff6fb5'},{id:'hc-blue',k:'hairc',n:'Blue',p:60,c:'#3b82f6'},{id:'hc-purple',k:'hairc',n:'Purple',p:60,c:'#8b5cf6'},
  {id:'face-smile',k:'face',n:'Smile',p:0},{id:'face-grin',k:'face',n:'Big grin',p:0},{id:'face-wink',k:'face',n:'Wink',p:40},{id:'face-shades',k:'face',n:'Cool shades',p:80},{id:'face-star',k:'face',n:'Star eyes',p:120},
  {id:'shirt-blue',k:'shirt',n:'Blue tee',p:0,c:'#2f7cf6'},{id:'shirt-red',k:'shirt',n:'Red tee',p:30,c:'#ef4444'},{id:'shirt-mint',k:'shirt',n:'Mint tee',p:30,c:'#22c39a'},{id:'shirt-yellow',k:'shirt',n:'Sunny tee',p:40,c:'#facc15'},{id:'shirt-pink',k:'shirt',n:'Pink hoodie',p:60,c:'#ff6fb5'},{id:'shirt-black',k:'shirt',n:'Ninja black',p:80,c:'#1f2937'},{id:'shirt-gold',k:'shirt',n:'Gold armour',rare:1,c:'#f5b301'},
  {id:'hat-cap',k:'hat',n:'Cap',p:40},{id:'hat-beanie',k:'hat',n:'Beanie',p:50},{id:'hat-bow',k:'hat',n:'Big bow',p:60},{id:'hat-phones',k:'hat',n:'Headphones',p:90},{id:'hat-crown',k:'hat',n:'Crown',rare:1},{id:'hat-wizard',k:'hat',n:'Wizard hat',rare:1},
  {id:'bg-island',k:'bg',n:'Sky island',p:0},{id:'bg-beach',k:'bg',n:'Beach',p:100},{id:'bg-castle',k:'bg',n:'Candy land',p:200},{id:'bg-space',k:'bg',n:'Space',rare:1}
];
const PETDEX = [
  {id:'cat',n:'Kitty',r:'common',c:'#f59e0b',ear:'tri'},{id:'dog',n:'Pup',r:'common',c:'#b7793f',ear:'flop'},{id:'bunny',n:'Bunny',r:'common',c:'#f4f4f5',ear:'long'},{id:'frog',n:'Froggy',r:'common',c:'#4ade80',ear:'bulge'},{id:'bear',n:'Bear',r:'common',c:'#92400e',ear:'round'},
  {id:'penguin',n:'Penguin',r:'rare',c:'#334155',ear:'none',belly:'#f8fafc'},{id:'fox',n:'Fox',r:'rare',c:'#f97316',ear:'tri',belly:'#fff7ed'},{id:'panda',n:'Panda',r:'rare',c:'#f8fafc',ear:'round',earC:'#111827',patch:1},{id:'robot',n:'Robo',r:'rare',c:'#94a3b8',ear:'antenna'},
  {id:'unicorn',n:'Unicorn',r:'legendary',c:'#fdf2f8',ear:'tri',horn:1},{id:'dragon',n:'Dragon',r:'legendary',c:'#22c55e',ear:'horns',wings:'#86efac'},{id:'galaxy',n:'Galaxy Cat',r:'legendary',c:'#4338ca',ear:'tri',stars:1}
];
const item = id => ITEMS.find(x => x.id === id);
const petOf = id => PETDEX.find(p => p.id === id);
const HATS = {
  'hat-cap':'<path d="M30 28q30-30 60 0z" fill="#ef4444" stroke="#1d2440" stroke-width="2.5"/><rect x="58" y="23" width="46" height="7" rx="3" fill="#b91c1c" stroke="#1d2440" stroke-width="2.5"/>',
  'hat-beanie':'<path d="M29 30q0-26 31-26t31 26z" fill="#22c39a" stroke="#1d2440" stroke-width="2.5"/><rect x="27" y="24" width="66" height="10" rx="4" fill="#0f9e78" stroke="#1d2440" stroke-width="2.5"/><circle cx="60" cy="3" r="6" fill="#fff" stroke="#1d2440" stroke-width="2"/>',
  'hat-bow':'<path d="M60 12L38 0v26zM60 12L82 0v26z" fill="#ff6fb5" stroke="#1d2440" stroke-width="2.5" stroke-linejoin="round"/><circle cx="60" cy="12" r="7" fill="#e0418f" stroke="#1d2440" stroke-width="2.5"/>',
  'hat-phones':'<path d="M27 42V30q33-40 66 0v12" stroke="#1d2440" stroke-width="6" fill="none"/><rect x="20" y="34" width="14" height="22" rx="5" fill="#22c39a" stroke="#1d2440" stroke-width="2.5"/><rect x="86" y="34" width="14" height="22" rx="5" fill="#22c39a" stroke="#1d2440" stroke-width="2.5"/>',
  'hat-crown':'<path d="M33 22V0l13 12 14-16 14 16 13-12v22z" fill="#f5b301" stroke="#1d2440" stroke-width="2.5" stroke-linejoin="round"/><circle cx="60" cy="14" r="3.5" fill="#e5484d"/>',
  'hat-wizard':'<path d="M28 24L62-22 92 24z" fill="#2f5bd8" stroke="#1d2440" stroke-width="2.5" stroke-linejoin="round"/><rect x="22" y="19" width="76" height="9" rx="4" fill="#1e3fa0" stroke="#1d2440" stroke-width="2.5"/><circle cx="62" cy="4" r="3.5" fill="#ffd23f"/><circle cx="52" cy="14" r="2.5" fill="#ffd23f"/>'
};
function face(f){
  const E = '#1d2440';
  const eyes = f === 'face-shades' ? `<rect x="38" y="33" width="44" height="6" fill="${E}"/><rect x="39" y="33" width="18" height="13" rx="4" fill="${E}"/><rect x="63" y="33" width="18" height="13" rx="4" fill="${E}"/><rect x="42" y="35" width="5" height="3" fill="#fff" opacity=".7"/>`
    : f === 'face-star' ? [47.5,72.5].map(x => `<path transform="translate(${x} 41)" d="M0-7l2 4.5 5 .6-3.7 3.4 1 5L0 4 -4.3 6.5l1-5L-7-1.9l5-.6z" fill="#ffd23f" stroke="${E}" stroke-width="1.6"/>`).join('')
    : f === 'face-wink' ? `<rect x="44" y="37" width="7" height="9" rx="2" fill="${E}"/><path d="M67 42h10" stroke="${E}" stroke-width="3.5" stroke-linecap="round"/>`
    : `<rect x="44" y="37" width="7" height="9" rx="2" fill="${E}"/><rect x="69" y="37" width="7" height="9" rx="2" fill="${E}"/>`;
  const mouth = f === 'face-grin' ? `<path d="M49 51h22q-2 11-11 11t-11-11z" fill="#fff" stroke="${E}" stroke-width="3" stroke-linejoin="round"/>` : `<path d="M51 53q9 7 18 0" stroke="${E}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  return eyes + `<circle cx="42" cy="53" r="4" fill="#f29b9b" opacity=".6"/><circle cx="78" cy="53" r="4" fill="#f29b9b" opacity=".6"/>` + mouth;
}
function avatar(w){
  const O = 'stroke="#1d2440" stroke-width="2.5"';
  const sh = item(w.shirt)?.c || '#2f7cf6', sk = item(w.skin)?.c || '#d9a47c', hc = item(w.hairc)?.c || '#4a2a17', hs = w.hair || 'hs-long';
  const back = hs === 'hs-long' ? `<rect x="26" y="22" width="10" height="48" rx="4" fill="${hc}" ${O}/><rect x="84" y="22" width="10" height="48" rx="4" fill="${hc}" ${O}/>`
    : hs === 'hs-pony' ? `<path d="M86 24q22 4 16 44q-6-14-14-20z" fill="${hc}" ${O}/>`
    : hs === 'hs-bun' ? `<circle cx="60" cy="9" r="11" fill="${hc}" ${O}/>` : '';
  return `${back}
  <rect x="36" y="118" width="22" height="38" rx="3" fill="#2d3a55" ${O}/><rect x="62" y="118" width="22" height="38" rx="3" fill="#2d3a55" ${O}/>
  <rect x="33" y="150" width="27" height="10" rx="4" fill="#1b1f2a"/><rect x="60" y="150" width="27" height="10" rx="4" fill="#1b1f2a"/>
  <rect x="13" y="70" width="19" height="42" rx="5" fill="${sh}" ${O}/><rect x="88" y="70" width="19" height="42" rx="5" fill="${sh}" ${O}/>
  <rect x="15" y="106" width="15" height="12" rx="4" fill="${sk}" ${O}/><rect x="90" y="106" width="15" height="12" rx="4" fill="${sk}" ${O}/>
  <rect x="52" y="60" width="16" height="12" fill="${sk}"/>
  <rect x="30" y="68" width="60" height="54" rx="6" fill="${sh}" ${O}/>
  <rect x="32" y="18" width="56" height="48" rx="8" fill="${sk}" ${O}/>
  <path d="M30 36V22q0-10 10-10h40q10 0 10 10v14h-6V26q-12 4-36-2-6 2-12 0v12z" fill="${hc}" ${O} stroke-linejoin="round"/>
  ${face(w.face)}
  ${w.hat ? HATS[w.hat]||'' : ''}`;
}
function petSvg(id){
  const p = petOf(id); if (!p) return '';
  const O = 'stroke="#1d2440" stroke-width="2.5"', c = p.c, ec = p.earC || c;
  const ears = {tri:`<path d="M3 16L9 0l10 13zM27 13l10-13 6 16z" fill="${ec}" ${O} stroke-linejoin="round"/>`,
    flop:`<rect x="-4" y="12" width="11" height="22" rx="5" fill="#7c4a1e" ${O}/><rect x="39" y="12" width="11" height="22" rx="5" fill="#7c4a1e" ${O}/>`,
    long:`<rect x="8" y="-14" width="9" height="28" rx="4.5" fill="${c}" ${O}/><rect x="29" y="-14" width="9" height="28" rx="4.5" fill="${c}" ${O}/>`,
    round:`<circle cx="7" cy="12" r="7" fill="${ec}" ${O}/><circle cx="39" cy="12" r="7" fill="${ec}" ${O}/>`,
    bulge:`<circle cx="12" cy="12" r="9" fill="${c}" ${O}/><circle cx="34" cy="12" r="9" fill="${c}" ${O}/>`,
    antenna:'<rect x="21" y="0" width="4" height="12" fill="#64748b"/><circle cx="23" cy="1" r="4.5" fill="#ff5a5f" stroke="#1d2440" stroke-width="2"/>',
    horns:'<path d="M10 14l3-12 6 12zM27 14l6-12 3 12z" fill="#facc15" stroke="#1d2440" stroke-width="2"/>', none:''}[p.ear];
  const wings = p.wings ? `<path d="M4 24L-12 10l4 24zM42 24l16-14-4 24z" fill="${p.wings}" ${O} stroke-linejoin="round"/>` : '';
  const horn = p.horn ? '<path d="M19 12l4-20 4 20z" fill="#ffd23f" stroke="#1d2440" stroke-width="2"/>' : '';
  const stars = p.stars ? '<circle cx="12" cy="40" r="1.6" fill="#fff"/><circle cx="34" cy="20" r="1.4" fill="#fff"/><circle cx="20" cy="43" r="1.2" fill="#fde68a"/>' : '';
  const belly = p.belly ? `<ellipse cx="23" cy="36" rx="12" ry="9" fill="${p.belly}"/>` : '';
  const patch = p.patch ? '<ellipse cx="14" cy="27" rx="6" ry="7" fill="#111827"/><ellipse cx="32" cy="27" rx="6" ry="7" fill="#111827"/>' : '';
  const eye = p.ear === 'antenna' ? '<rect x="8" y="20" width="30" height="13" rx="4" fill="#0f172a"/><rect x="12" y="23" width="7" height="7" rx="2" fill="#22d3ee"/><rect x="27" y="23" width="7" height="7" rx="2" fill="#22d3ee"/>'
    : `<rect x="11" y="23" width="6" height="8" rx="2" fill="${p.patch?'#fff':'#1d2440'}"/><rect x="29" y="23" width="6" height="8" rx="2" fill="${p.patch?'#fff':'#1d2440'}"/>`;
  return `${wings}${ears}<rect x="1" y="10" width="44" height="38" rx="10" fill="${c}" ${O}/>${horn}${belly}${patch}${stars}${eye}<path d="M18 37q5 5 10 0" stroke="#1d2440" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
}
const WORLD = {
  'bg-island':{sky:['#6cc7ff','#c9ecff'],plat:'#4ade80',dirt:'#8b5a2b',deco:'<ellipse cx="70" cy="120" rx="36" ry="12" fill="#fff" opacity=".9"/><ellipse cx="330" cy="40" rx="44" ry="14" fill="#fff" opacity=".9"/>'},
  'bg-beach':{sky:['#7fd6ff','#fff3c4'],plat:'#f4d58d',dirt:'#1e90d6',deco:'<circle cx="340" cy="40" r="24" fill="#ffe066"/><path d="M0 330q100-20 200 0t200 0v30H0z" fill="#1e90d6"/>'},
  'bg-castle':{sky:['#ffc6e0','#fff0f6'],plat:'#ff9ccd',dirt:'#c2407f',deco:'<rect x="320" y="200" width="60" height="120" fill="#fff0f6" stroke="#c2407f" stroke-width="3"/><path d="M314 202l36-40 36 40z" fill="#ff6fb5"/>'},
  'bg-space':{sky:['#0b1330','#2a1f6b'],plat:'#94a3b8',dirt:'#475569',deco:Array.from({length:36},(_,i)=>`<circle cx="${(i*97)%400}" cy="${(i*61)%340}" r="${i%3?1.3:2.2}" fill="#fff"/>`).join('')+'<circle cx="335" cy="60" r="26" fill="#ff8a5b"/><ellipse cx="335" cy="60" rx="44" ry="10" fill="none" stroke="#ffd0b8" stroke-width="4"/>'}
};
function scene(w, pet){
  const W = WORLD[w.bg] || WORLD['bg-island'];
  return `<svg viewBox="0 0 400 260" role="img" aria-label="Your avatar"><defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${W.sky[0]}"/><stop offset="1" stop-color="${W.sky[1]}"/></linearGradient></defs><rect width="400" height="260" fill="url(#sk)"/>${W.deco}
  <path d="M70 214h260q-20 40-130 46Q90 254 70 214z" fill="${W.dirt}" stroke="#1d2440" stroke-width="3"/><ellipse cx="200" cy="214" rx="132" ry="16" fill="${W.plat}" stroke="#1d2440" stroke-width="3"/>
  <g id="me" style="transform-box:fill-box;transform-origin:center"><g transform="translate(140 46) scale(1.05)">${avatar(w)}</g></g>${pet ? `<g transform="translate(268 168)">${petSvg(pet)}</g>` : ''}</svg>`;
}
