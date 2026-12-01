/* ================= Web requests made by the shell (docs/DECISIONS.md D9, D10) =================
   Only for services the learner set up: AI providers, the home server, Google. Modules never reach the internet.
   On Android they go through the app (window.AndroidNet, NetBridge.java): no CORS needed, and plain http:// to a
   Tailscale address works. In a browser they are normal fetch() calls (the server must allow CORS).
   Net.request(method, url, { headers, body, timeout }) -> { status, ok, headers, bytes(), text(), json(), blob() } */
const Net = (() => {
  const waiting = new Map();
  window.__net = (id, status, headers, body, error) => {
    const w = waiting.get(id); if (!w) return; waiting.delete(id); clearTimeout(w.timer);
    if (!status) return w.reject(new Error(error || 'network error'));
    let bin; try { const s = atob(body || ''); bin = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) bin[i] = s.charCodeAt(i); } catch (e) { bin = new Uint8Array(0); }
    let hs = {}; try { hs = JSON.parse(headers || '{}'); } catch (e) { }
    w.resolve(wrap(status, hs, bin));
  };
  const wrap = (status, headers, bin) => ({
    status, ok: status >= 200 && status < 300, headers,
    bytes: async () => bin, text: async () => new TextDecoder().decode(bin),
    json: async () => JSON.parse(new TextDecoder().decode(bin)), blob: async () => new Blob([bin], { type: headers['content-type'] || 'application/octet-stream' })
  });
  async function bodyB64(body) {
    if (body == null) return '';
    const bytes = typeof body === 'string' ? new TextEncoder().encode(body) : body instanceof Blob ? new Uint8Array(await body.arrayBuffer()) : body;
    let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  async function request(method, url, o = {}) {
    if (!/^https?:\/\//i.test(url)) throw new Error('only http:// and https:// addresses');
    const timeout = o.timeout || 120000;
    if (window.AndroidNet && AndroidNet.request) {
      const id = uid(), b64 = await bodyB64(o.body);
      return new Promise((resolve, reject) => {
        waiting.set(id, { resolve, reject, timer: setTimeout(() => { waiting.delete(id); reject(new Error('timeout')); }, timeout + 5000) });
        AndroidNet.request(id, method, url, JSON.stringify(o.headers || {}), b64);
      });
    }
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), timeout);
    try {
      const r = await fetch(url, { method, headers: o.headers || {}, body: o.body == null ? undefined : o.body, signal: ctl.signal });
      const bin = new Uint8Array(await r.arrayBuffer()), hs = {}; r.headers.forEach((v, k) => { hs[k] = v; });
      return wrap(r.status, hs, bin);
    } finally { clearTimeout(tm); }
  }
  return { request, native: () => !!window.AndroidNet };
})();
