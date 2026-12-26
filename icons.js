// Line icons, emoji and logos by name. Icons and logos are read once from data/icons.json; where they come from: data/CREDITS.md
(function (root) {
  let kept = null; const made = new Map(), load = () => kept || (kept = JSON.parse(require('fs').readFileSync(require('path').join(typeof window === 'undefined' ? __dirname : HERE, 'data', 'icons.json'), 'utf8')));
  const names = () => Object.keys(load().line).filter(n => !SAID[n]), logos = () => Object.keys(load().brand), key = s => String(s).trim().toLowerCase().replace(/[-_]+/g, ' '), isEmoji = s => /\p{Extended_Pictographic}/u.test(s), tight = s => key(s).replace(/ /g, '');
  const SHORT = { twitter: 'X', insta: 'Instagram', ig: 'Instagram', fb: 'Facebook', yt: 'YouTube', shorts: 'YouTube Shorts', chrome: 'Google Chrome', maps: 'Google Maps', drive: 'Google Drive', meet: 'Google Meet' };
  // Everyday words for icons that have another name
  const SAID = {}; `money cash rupee=banknote;idea=lightbulb;love=heart;warning danger careful=triangle exclamation point;student degree graduation education study=graduation cap;time=clock;fire hot=flame;cart buy shopping=shopping cart;shop=store;tick yes right done correct=check;cross no wrong=x;home=house;location place address=map pin;email=mail;call=phone;chat message comment=message circle;photo picture=image;movie=clapperboard;sound volume=volume 2;microphone=mic;win winner=trophy;aim=target;growth rise profit=trending up;loss fall drop=trending down;chart graph=chart column;pc=monitor;mobile=smartphone;internet=wifi;world=globe;travel flight abroad=plane;bike cycle bicycle=person cycling;food restaurant eat=utensils;tea=coffee;water=droplet;rain=cloud rain;snow=snowflake;tree=tree pine;doctor health=stethoscope;medicine=pill;heartbeat=heart pulse;write=pen;document paper=file text;alarm=alarm clock;wait=hourglass;energy electricity fast=zap;light=lightbulb;game=gamepad 2;gym=dumbbell;walk=footprints;team people group family=users;man woman=user;happy=smile;smile laugh=face grinning;happy=face slightly smiling;music song tune=eighth note;phone=phone;sad=face slightly frowning;angry=face angry;like good=thumbs up;dislike bad=thumbs down;delete=trash;safe safety secure=shield check;ai robot=bot;magic=wand sparkles;new=sparkles;king queen=crown;diamond=gem;bank government=landmark;office company=building;work job business=briefcase;deal=handshake;discount sale offer=badge percent;price=tag;pay card=credit card;gold coin=coins;beach=tree palm;delivery=truck;parcel product=package;temperature=thermometer;view views see=eye;clothes=shirt;exam test=clipboard check;question=circle question mark;stop=hand;next=arrow right;subscribe notification=bell;settings=settings;speed=gauge;nature=leaf;party celebrate=party popper;visa passport=stamp;language=languages;calculator maths=calculator;science=flask conical;law=scale;news=newspaper;train=train front`.split(';').forEach(l => { const [said, name] = l.split('='); const w = said.split(' '); w.forEach(k => { SAID[k] = name; }); });
  Object.assign(SAID, { 'building 2': 'building', 'triangle alert': 'triangle exclamation point', 'circle alert': 'circle exclamation point', 'circle help': 'circle question mark' }); // their older names, still in the director's lists and in saved reels
  // The icon somebody means: its name or an everyday word for it, then the shortest name with that word, then one described by it
  function find(s) {
    const k = key(s), L = load().line; if (!k) return null; if (SAID[k] && L[SAID[k]]) return SAID[k]; if (L[k]) return k; const has = f => Object.keys(L).filter(f).sort((a, b) => a.length - b.length)[0];
    return has(n => ` ${n} `.includes(` ${k} `)) || has(n => ` ${L[n][1].toLowerCase()} `.includes(` ${k} `)) || (k.length > 2 && has(n => n.includes(k))) || null;
  }
  const brand = s => { const k = key(s); return logos().find(n => tight(n) === tight(k)) || SHORT[k] || (k.length > 3 ? logos().find(n => n.toLowerCase().startsWith(k)) : null) || null; };
  const logo = s => { const b = brand(s); return b && (tight(b) === tight(s) || SHORT[key(s)] || !find(s)) ? b : null; }; // the logo somebody means, unless a line icon has that word
  const path = (n, d) => { if (!made.has(n)) made.set(n, new Path2D(d)); return made.get(n); };
  const shape = s => { const n = find(s); return n && path('line ' + n, load().line[n][0]); };
  const mark = s => { const n = brand(s); return n && { path: path('brand ' + n, load().brand[n][0]), color: load().brand[n][1], name: n }; };
  const known = s => isEmoji(s) || !!find(s) || !!brand(s);
  // Draws any of them in the middle of x, y. p: how much of a line icon is drawn. Logos keep their own colour unless one is given in own
  function put(c, s, x, y, size, color, { p = 1, line = 2, own = null } = {}) {
    const g = c.g; if (!s || p <= 0) return; g.save();
    if (isEmoji(s)) { g.font = `${size * 0.82}px "Segoe UI Emoji"`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#000'; g.fillText(s, x, y + size * 0.3); }
    else {
      g.translate(x - size / 2, y - size / 2); g.scale(size / 24, size / 24); if (logo(s)) { const m = mark(s); g.fillStyle = own || m.color; g.fill(m.path); } else { const q = shape(s); if (q) { g.lineWidth = line; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = color; if (p < 1) g.setLineDash([72 * p, 200]); g.stroke(q); } }
    } g.restore();
  }
  const api = { SAID, names, logos, find, brand, logo, shape, mark, known, put, isEmoji };
  root.Icons = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? {} : window);
