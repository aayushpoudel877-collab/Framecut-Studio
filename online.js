// Free photos and sounds from the internet: Openverse and Wikimedia Commons. Neither needs an account. Openverse answers about ten searches a day.
// Only the words you search for are sent. Works in the panels and, for the checks, in Node.
(function (root) {
  const plain = html => String(html || '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&#0?39;|&quot;/g, "'").replace(/\s+/g, ' ').trim();
  const nice = title => plain(title).replace(/^File:/, '').replace(/\.[a-z0-9]{2,4}$/i, '').replace(/_/g, ' ').slice(0, 80);
  // Reads an address. Web addresses only, at most five steps further, and never more than `limit` bytes.
  function get(address, limit = 9e7, steps = 5, onPart) {
    return new Promise((ok, no) => {
      const u = new URL(address); if (!/^https?:$/.test(u.protocol)) return no(new Error('That is not a web address.'));
      const away = () => no(new Error('No answer from the internet. Check your connection, then try again.'));
      const q = require(u.protocol.slice(0, -1)).get(u, { headers: { 'User-Agent': 'caption-panel/1.2' }, timeout: 20000 }, r => {
        if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) { r.resume(); return steps ? ok(get(new URL(r.headers.location, u).href, limit, steps - 1, onPart)) : away(); }
        const list = [], all = +r.headers['content-length'] || 0; let n = 0;
        r.on('data', d => { n += d.length; if (n > limit) { q.destroy(); return no(new Error('That file is too large.')); } list.push(d); if (onPart && all) onPart(n / all); });
        r.on('error', away); r.on('end', () => r.statusCode === 200 ? ok(Buffer.concat(list)) : no(Object.assign(new Error(r.statusCode === 429 ? 'That site has had enough searches for now. Try again later.' : `The site answered with error ${r.statusCode}.`), { status: r.statusCode })));
      });
      q.on('timeout', () => q.destroy()); q.on('error', away);
    });
  }
  const LICENCES = { cc0: 'CC0', pdm: 'public domain', pd: 'public domain' };
  // Each site: the address for some words, and its answer as { name, by, licence, credit, link, url, thumb, w, h, length }. credit is empty when none is needed.
  const SITES = {
    openverse: {
      address: (kind, words, free, form) => `https://api.openverse.org/v1/${kind === 'photos' ? 'images' : 'audio'}/?` + new URLSearchParams(Object.assign({ q: words, license: free ? 'cc0,pdm' : 'cc0,pdm,by', page_size: 20 }, kind === 'photos' ? { extension: 'jpg,jpeg,png,webp' } : {}, form ? { aspect_ratio: form } : {})),
      read: d => (d.results || []).filter(x => x.url).map(x => ({ name: nice(x.title || 'Untitled'), by: plain(x.creator) || 'unknown', licence: LICENCES[x.license] || `CC ${x.license.toUpperCase()} ${x.license_version || ''}`.trim(), credit: LICENCES[x.license] ? '' : plain(x.attribution), link: x.foreign_landing_url, url: x.url, thumb: x.thumbnail || x.url, w: x.width || 0, h: x.height || 0, length: (x.duration || 0) / 1000 })),
    },
    commons: {
      address: (kind, words) => 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', formatversion: 2, generator: 'search', gsrnamespace: 6, gsrlimit: 50, gsrsearch: `${words} filetype:${kind === 'photos' ? 'bitmap' : 'audio'}`, prop: 'imageinfo', iiprop: 'url|extmetadata|size|mime', iiurlwidth: 320, iiextmetadatafilter: 'License|LicenseShortName|Artist' }),
      read: (d, free, form) => {
        if (d.error) throw new Error('Wikimedia Commons is busy.');
        return ((d.query || {}).pages || []).filter(p => p.imageinfo).sort((a, b) => a.index - b.index).map(p => {
          const i = p.imageinfo[0], m = i.extmetadata || {}, code = ((m.License || {}).value || '').toLowerCase(), by = plain((m.Artist || {}).value) || 'unknown', licence = LICENCES[code] || (m.LicenseShortName || {}).value || '', name = nice(p.title);
          return { code, name, by: by.slice(0, 80), licence, credit: LICENCES[code] ? '' : `"${name}" by ${by}, ${licence}, ${i.descriptionurl}`, link: i.descriptionurl, url: i.url, thumb: i.thumburl || i.url, w: i.width || 0, h: i.height || 0, length: i.duration || 0 };
        }).filter(x => (LICENCES[x.code] || !free && /^cc-by-\d/.test(x.code)) && (!form || !x.h || (x.w / x.h > 1.2 ? 'wide' : x.w / x.h < 0.85 ? 'tall' : 'square') === form));
      },
    },
  };
  const kept = new Map(); // the same search is not sent twice
  // Asks both sites at once. One of them may be busy or used up; only when both fail is it an error.
  async function search(kind, words, free, form = '') {
    const key = JSON.stringify([kind, words.toLowerCase(), free, form]); if (kept.has(key)) return kept.get(key);
    const got = await Promise.all(Object.values(SITES).map(async s => { try { return s.read(JSON.parse(await api.get(s.address(kind, words, free, form), 9e6)), free, form); } catch (e) { return e; } }));
    const lists = got.filter(Array.isArray); if (!lists.length) throw got[0].status === 429 ? got[1] : got[0];
    const seen = new Set(), all = lists.flat().filter(x => !(kind === 'photos' && x.w && Math.max(x.w, x.h) < 900) && !seen.has(x.url) && seen.add(x.url)); if (lists.length === got.length) kept.set(key, all);
    return all;
  }
  const api = { SITES, get, search };
  root.Online = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? globalThis : window);
