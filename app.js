"use strict";
// Nova AI - iPhone uygulamasi (Safari'den "Ana Ekrana Ekle" ile kurulur).
// Isleri GitHub Actions'taki "Nova AI (telefondan calistir)" is akisiyla (ai.yml) baslatir, canli izler,
// bitince ozeti, ekran goruntulerini ve dosyalari gosterir. Tek sunucu GitHub'dir (api.github.com);
// anahtar sadece bu telefonda (localStorage) durur.
(() => {
  const VERSION = "1.2.0";
  const API = "https://api.github.com";
  const WORKFLOW = "ai.yml";
  const OLD_TITLE = "Nova AI (telefondan calistir)";
  const TOKEN_URL = "https://github.com/settings/personal-access-tokens/new?name=Nova+iPhone&description=Nova+AI+telefon+uygulamasi&expires_in=366&actions=write&contents=write&secrets=write";
  const TOKENS_URL = "https://github.com/settings/personal-access-tokens";
  // Telefondan eklenen dosyalar bu dala yuklenir; is akisi (ai.yml) oradan alip yapay zekaya verir.
  const EKLER_BRANCH = "nova-ekler";
  const MAX_FILE = 25 * 1048576;
  const MAX_TOTAL = 60 * 1048576;
  const MAX_FILES = 10;
  const QUEUED = new Set(["queued", "waiting", "pending", "requested"]);

  const MODES = [
    { key: "do", label: "Her şey", hint: "Ekle, değiştir, sil, hata düzelt", icon: "sparkles",
      value: "her sey - ne istersen yap (ekle, degistir, sil, hata duzelt)", ph: "Nova'ya ne yapmasını istediğini yaz…" },
    { key: "module", label: "Modül", hint: "Nova client'a yeni modül ekler", icon: "box",
      value: "module - Nova'ya yeni modul ekle", ph: "Nasıl bir modül? (ör. menzil ayarlı AutoClicker)" },
    { key: "mod", label: "Yeni mod", hint: "Sıfırdan ayrı bir mod ya da client yapar", icon: "code",
      value: "mod - sifirdan yeni mod/client yap", ph: "Nasıl bir mod? (ör. minimap modu)" },
    { key: "soru", label: "Soru", hint: "Sadece cevap verir, dosyalara dokunmaz", icon: "chat",
      value: "soru - sadece cevap ver (dosyalara dokunmaz)", ph: "Nova'ya bir soru sor…" },
  ];
  const EFFORTS = [
    { key: "xhigh", label: "Çok akıllı", hint: "Önerilen: en iyi sonuç" },
    { key: "max", label: "En güçlü", hint: "En derin düşünme; üyelik sınırını daha hızlı doldurur" },
    { key: "high", label: "Akıllı", hint: "Biraz daha hızlı" },
    { key: "medium", label: "Orta", hint: "Basit işler için" },
    { key: "low", label: "Hızlı", hint: "Çok basit işler ve kısa sorular için" },
  ];
  const SUGGEST = [
    { mode: "do", text: "ClickGUI'yi mor-siyah yap, köşeleri yuvarlat" },
    { mode: "module", text: "KillAura'ya menzil ve vuruş hızı ayarı ekle" },
    { mode: "mod", text: "Sıfırdan bir minimap modu yap" },
    { mode: "soru", text: "Fly modülü nasıl çalışıyor?" },
  ];
  const DURUM = {
    basarili: { cls: "ok", icon: "check", title: "Bitti" },
    hata: { cls: "bad", icon: "x", title: "Bir hata oldu" },
    iptal: { cls: "off", icon: "square", title: "İptal edildi" },
    "anahtar-yok": { cls: "warn", icon: "key", title: "Claude anahtarı eklenmemiş" },
    anahtar: { cls: "warn", icon: "key", title: "Claude anahtarı çalışmadı" },
    sinir: { cls: "warn", icon: "clock", title: "Claude kullanım sınırı" },
    derleme: { cls: "bad", icon: "alert", title: "Derleme başarısız" },
  };
  const THEMES = [
    { key: "", label: "Nova", color: "#35c97a", bg: "#060708" },
    { key: "max", label: "MAX", color: "#a874ff", bg: "#060509" },
    { key: "premium", label: "Premium", color: "#ff4d5e", bg: "#070505" },
  ];

  const ICONS = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    clip: '<path d="m21 11.5-8.8 8.8a5.5 5.5 0 0 1-7.8-7.8l8.8-8.8a3.7 3.7 0 0 1 5.2 5.2l-8.8 8.8a1.8 1.8 0 0 1-2.6-2.6l8.1-8.1"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 20v-4h-4"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    arrow: '<path d="M12 19V5M5 12l7-7 7 7"/>',
    square: '<rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor" stroke="none"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
    file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>',
    terminal: '<path d="m4 17 6-6-6-6M12 19h8"/>',
    box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
    code: '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
    sparkles: '<path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M9 11h.01M12 11h.01M15 11h.01"/>',
    brain: '<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 3 3h1V4z"/><path d="M15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-3 3h-1V4z"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v4M8 21h8"/>',
    volume: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
    key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.3-9.3M16 7l3 3M13.5 9.5l2 2"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 8h4M3 12h4M3 16h4M17 8h4M17 12h4M17 16h4"/>',
    share: '<path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M5 20h14"/>',
    repeat: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
    play: '<path d="M7 4v16l13-8z"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
    git: '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="8" r="2.5"/><path d="M6 8.5v7M18 10.5c0 4-6 3-10.5 6"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11"/>',
  };
  const icon = (name) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ""}</svg>`;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const $ = (s, r = document) => r.querySelector(s);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return String(h); };

  // ---------- kalici veriler (sadece bu telefonda) ----------
  const store = {
    get(k, d = null) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* yer yok: sorun degil */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* yok */ } },
  };
  const idb = (() => {
    let dbp = null;
    const open = () => dbp || (dbp = new Promise((res, rej) => {
      const r = indexedDB.open("nova", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("zips");
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    }));
    const run = async (mode, fn) => {
      const db = await open();
      return new Promise((res, rej) => {
        const t = db.transaction("zips", mode);
        const req = fn(t.objectStore("zips"));
        t.oncomplete = () => res(req ? req.result : undefined);
        t.onerror = () => rej(t.error);
      });
    };
    return {
      get: (k) => run("readonly", (s) => s.get(k)).catch(() => undefined),
      put: (k, v) => run("readwrite", (s) => s.put(v, k)).catch(() => undefined),
      keys: () => run("readonly", (s) => s.getAllKeys()).catch(() => []),
      del: (k) => run("readwrite", (s) => s.delete(k)).catch(() => undefined),
    };
  })();

  const prefs = Object.assign({ mode: "do", effort: "xhigh", devam: true, theme: "", speakDone: false, rate: 1,
    installHidden: false }, store.get("nova.prefs", {}));
  const savePrefs = () => store.set("nova.prefs", prefs);

  const S = {
    token: store.get("nova.token", ""),
    repo: store.get("nova.repo", null), // { full, branch }
    login: store.get("nova.login", ""),
    runs: store.get("nova.runs", []), // eskiden yeniye
    total: 0,
    page: 1,
    jobs: new Map(), // calisma id -> job
    arts: new Map(), // calisma id -> paket listesi
    results: new Map(), // calisma id -> sonuc.json (null: paket yok)
    failed: new Set(),
    local: store.get("nova.local", {}), // bu telefondan gonderilenler: id -> { text, mode, effort, at }
    pending: store.get("nova.pending", []),
    seen: new Map(),
    quiet: new Set(), // uygulamanin kendisinin durdurdugu isler: "iptal edildi" bildirimi gosterilmez
    loading: false,
    sending: false,
    timer: 0,
    fastUntil: 0,
    firstLoad: true,
    speaking: null,
    atts: [], // yazma kutusunda secili dosyalar: { file, name, size, type, url }
    claude: null, // depoda Claude anahtari: "uyelik" | "api" | false (yok) | "izin" (bakma izni yok) | null
  };
  const saveLocal = () => {
    const ids = Object.keys(S.local).sort((a, b) => b - a);
    for (const id of ids.slice(300)) delete S.local[id];
    store.set("nova.local", S.local);
  };
  const savePending = () => store.set("nova.pending", S.pending);

  // ---------- GitHub ----------
  class GhError extends Error {
    constructor(status, message) { super(message); this.status = status; }
  }
  function explain(res, data) {
    const m = (data && data.message) || "";
    if (res.status === 401) return "GitHub anahtarı geçersiz ya da süresi dolmuş.";
    if ((res.status === 403 || res.status === 429) && res.headers.get("x-ratelimit-remaining") === "0") {
      const t = Number(res.headers.get("x-ratelimit-reset")) * 1000;
      return `GitHub istek sınırı doldu; ${t ? clock(new Date(t)) : "biraz sonra"} tekrar dene.`;
    }
    if (res.status === 403 && /not accessible|permission/i.test(m)) {
      return "Anahtarın bu iş için izni yok. GitHub'da anahtara Actions, Contents ve Secrets: Read and write izni ver.";
    }
    if (res.status === 404) return "Bulunamadı: depo, iş akışı ya da anahtarın izni eksik olabilir.";
    if (res.status === 422) return "GitHub isteği kabul etmedi: " + m;
    return m ? `GitHub: ${m}` : `GitHub hata verdi (${res.status}).`;
  }
  async function gh(path, opt = {}) {
    const { method = "GET", body, as = "json", token = S.token } = opt;
    const headers = { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}` };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    let res;
    try {
      res = await fetch(path.startsWith("https://") ? path : API + path, {
        method, headers, body: body === undefined ? undefined : JSON.stringify(body),
        cache: method === "GET" ? "no-cache" : "no-store", referrerPolicy: "no-referrer",
      });
    } catch {
      throw new GhError(0, navigator.onLine === false ? "İnternet bağlantısı yok." : "GitHub'a ulaşılamadı.");
    }
    if (!res.ok) {
      let data = null;
      try { data = await res.json(); } catch { /* json degil */ }
      throw new GhError(res.status, explain(res, data));
    }
    if (as === "raw") return res;
    if (as === "text") return res.text();
    if (as === "buffer") return res.arrayBuffer();
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }
  const repoPath = (p) => `/repos/${S.repo.full}${p}`;

  async function downloadBuffer(path, onProgress) {
    const res = await gh(path, { as: "raw" });
    const total = Number(res.headers.get("content-length")) || 0;
    if (!res.body || !onProgress) return res.arrayBuffer();
    const reader = res.body.getReader();
    const parts = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      got += value.length;
      onProgress(got, total);
    }
    const out = new Uint8Array(got);
    let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out.buffer;
  }

  // GitHub paketleri zip: merkez dizinden okunur, deflate tarayicinin kendi acicisiyla acilir.
  function unzip(buf) {
    const dv = new DataView(buf);
    let end = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { end = i; break; }
    }
    if (end < 0) throw new Error("Paket açılamadı.");
    const count = dv.getUint16(end + 10, true);
    let p = dv.getUint32(end + 16, true);
    const dec = new TextDecoder();
    const files = [];
    for (let n = 0; n < count && dv.getUint32(p, true) === 0x02014b50; n++) {
      const method = dv.getUint16(p + 10, true);
      const csize = dv.getUint32(p + 20, true);
      const size = dv.getUint32(p + 24, true);
      const nlen = dv.getUint16(p + 28, true);
      const elen = dv.getUint16(p + 30, true);
      const clen = dv.getUint16(p + 32, true);
      const off = dv.getUint32(p + 42, true);
      const name = dec.decode(new Uint8Array(buf, p + 46, nlen));
      p += 46 + nlen + elen + clen;
      if (name.endsWith("/")) continue;
      files.push({
        name, size, base: name.split("/").pop(),
        async blob(type = "application/octet-stream") {
          const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
          const data = new Uint8Array(buf, start, csize);
          if (method === 0) return new Blob([data], { type });
          if (method !== 8 || typeof DecompressionStream === "undefined") throw new Error("Bu iOS sürümü paketi açamıyor.");
          const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
          return new Blob([await new Response(stream).arrayBuffer()], { type });
        },
      });
    }
    return files;
  }

  async function artifactsOf(runId) {
    if (S.arts.has(runId)) return S.arts.get(runId);
    const data = await gh(repoPath(`/actions/runs/${runId}/artifacts?per_page=100`));
    const list = (data.artifacts || []).filter((a) => !a.expired);
    S.arts.set(runId, list);
    return list;
  }
  const memZips = new Map();
  async function zipOf(art, onProgress) {
    let buf = memZips.get(art.id);
    if (!buf) {
      const saved = await idb.get("a" + art.id);
      buf = saved && saved.buf;
    }
    if (!buf) {
      buf = await downloadBuffer(repoPath(`/actions/artifacts/${art.id}/zip`), onProgress);
      if (buf.byteLength < 8e6) {
        idb.put("a" + art.id, { buf, at: Date.now() });
        pruneZips();
      }
    }
    memZips.set(art.id, buf);
    return unzip(buf);
  }
  async function pruneZips() {
    const keys = (await idb.keys()).map(String).sort((a, b) => Number(b.slice(1)) - Number(a.slice(1)));
    for (const k of keys.slice(24)) idb.del(k);
  }

  // ---------- yardimcilar ----------
  const MONTHS = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
  const clock = (d) => d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  function when(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diff = Math.round((day(new Date()) - day(d)) / 864e5);
    if (diff === 0) return clock(d);
    if (diff === 1) return "Dün " + clock(d);
    return `${d.getDate()} ${MONTHS[d.getMonth()]} ${clock(d)}`;
  }
  function dur(ms) {
    const s = Math.max(0, Math.round(ms / 1000));
    if (s < 60) return `${s} sn`;
    const m = Math.floor(s / 60);
    if (m < 60) return `${m} dk`;
    return `${Math.floor(m / 60)} sa ${m % 60} dk`;
  }
  const size = (b) => (b < 1024 ? `${b} B` : b < 1048576 ? `${Math.round(b / 1024)} KB` : `${(b / 1048576).toFixed(1)} MB`);
  const modeOf = (k) => MODES.find((m) => m.key === k) || null;
  const effortOf = (k) => EFFORTS.find((e) => e.key === k) || null;

  // Guvenli markdown: once her sey kacisli, sonra sadece bilinen bicimler (https baglantilar dahil).
  function inline(t) {
    const codes = [];
    let s = esc(t).replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
    s = s.replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
      .replace(/(^|[\s(])_([^_\s][^_]*)_(?=[\s).,!?:;]|$)/g, "$1<em>$2</em>")
      .replace(/(^|[^*\w])\*([^*\s][^*]*)\*(?!\*)/g, "$1<i>$2</i>")
      .replace(/\[([^\]]+)\]\((https:\/\/[^\s)"]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
      .replace(/(^|[\s(])(https:\/\/[^\s<)"]+)/g, '$1<a href="$2" target="_blank" rel="noopener noreferrer">$2</a>');
    return s.replace(/\u0000(\d+)\u0000/g, (_, n) => `<code>${codes[Number(n)]}</code>`);
  }
  function md(src) {
    const lines = String(src || "").replace(/\r/g, "").split("\n");
    const out = [];
    let para = [];
    const flush = () => { if (para.length) { out.push(`<p>${inline(para.join(" "))}</p>`); para = []; } };
    const isItem = (l) => /^\s*([-*+]|\d+[.)])\s+/.test(l);
    for (let i = 0; i < lines.length;) {
      const l = lines[i];
      let m;
      if (/^\s*```/.test(l)) {
        flush();
        const buf = [];
        for (i++; i < lines.length && !/^\s*```/.test(lines[i]); i++) buf.push(lines[i]);
        i++;
        out.push(`<pre><code>${esc(buf.join("\n"))}</code></pre>`);
      } else if ((m = /^(#{1,6})\s+(.*)$/.exec(l))) {
        flush();
        const n = Math.min(5, m[1].length + 1);
        out.push(`<h${n}>${inline(m[2])}</h${n}>`);
        i++;
      } else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) {
        flush(); out.push("<hr>"); i++;
      } else if (isItem(l)) {
        flush();
        const ordered = /^\s*\d/.test(l);
        const items = [];
        while (i < lines.length && (isItem(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
          if (isItem(lines[i])) items.push(lines[i].replace(/^\s*([-*+]|\d+[.)])\s+/, ""));
          else items[items.length - 1] += " " + lines[i].trim();
          i++;
        }
        const tag = ordered ? "ol" : "ul";
        out.push(`<${tag}>${items.map((t) => `<li>${inline(t)}</li>`).join("")}</${tag}>`);
      } else if (/^\s*\|.*\|\s*$/.test(l) && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1] || "")) {
        flush();
        const row = (r) => r.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
        const head = row(l);
        i += 2;
        const body = [];
        while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) body.push(row(lines[i++]));
        out.push(`<div class="tbl"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${
          body.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
      } else if (/^\s*>/.test(l)) {
        flush();
        const buf = [];
        while (i < lines.length && /^\s*>/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ""));
        out.push(`<blockquote>${inline(buf.join(" "))}</blockquote>`);
      } else if (!l.trim()) {
        flush(); i++;
      } else {
        para.push(l.trim()); i++;
      }
    }
    flush();
    return out.join("");
  }
  // Sesli okuma ve "kopyala" icin duz metin; alttaki "Claude uyeliginle calisti" satiri atlanir.
  function plain(src) {
    return String(src || "").split(/\n-{3,}\n/)[0]
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/^\s*#+\s*/gm, "")
      .replace(/^\s*[-*+]\s+/gm, "")
      .replace(/[*_>|]+/g, "")
      .replace(/https:\/\/\S+/g, "")
      .replace(/[ \t]+/g, " ")
      .trim();
  }

  // ---------- calismalar ----------
  const normRun = (r) => ({
    id: r.id, no: r.run_number, title: r.display_title || r.name || "", status: r.status, conclusion: r.conclusion,
    created: r.created_at, started: r.run_started_at || r.created_at, updated: r.updated_at, url: r.html_url,
  });
  function infoOf(run) {
    const loc = S.local[run.id] || {};
    const res = S.results.get(run.id) || null;
    let text = (res && res.istek) || loc.text || (run.title === OLD_TITLE ? "" : run.title);
    let cont = 0;
    const m = /^DEVAM (\d+):\s*/.exec(text || "");
    if (m) { cont = Number(m[1]); text = text.slice(m[0].length); }
    text = (text || "").split("\n\n[Ekler]")[0];
    const files = res && Array.isArray(res.ekler) && res.ekler.length ? res.ekler.map((e) => ({ ad: e.ad, boyut: e.boyut }))
      : loc.files || [];
    const ekler = (res && res.ekler_girdi) || loc.ekler || "";
    return { loc, res, text, cont, files, ekler, mode: (res && res.mod) || loc.mode || "", effort: (res && res.efor) || loc.effort || "" };
  }
  function stateOf(run, res) {
    if (run.status !== "completed") return run.status === "in_progress" ? "running" : "queued";
    if (res && res.durum && DURUM[res.durum]) return res.durum;
    return { success: "basarili", cancelled: "iptal", skipped: "iptal", neutral: "basarili" }[run.conclusion] || "hata";
  }
  function stepText(name, mode) {
    const n = String(name || "").toLowerCase();
    if (n.includes("set up job")) return "Sunucu hazırlanıyor";
    if (n.includes("checkout")) return "Kod indiriliyor";
    if (n.includes("anahtar")) return "Claude anahtarı kontrol ediliyor";
    if (n.includes("setup-java")) return "Java kuruluyor";
    if (n.includes("setup-gradle")) return "Gradle hazırlanıyor";
    if (n.includes("setup-python")) return "Python kuruluyor";
    if (n.includes("kurulum")) return "Araçlar kuruluyor";
    if (n.includes("setup-node")) return "Node kuruluyor";
    if (n === "claude code") return "Claude Code kuruluyor";
    if (n.includes("yapay zeka")) return mode === "soru" ? "Düşünüyor, cevabı hazırlıyor" : "Kod yazıyor, derliyor, oyunu test ediyor";
    if (n.includes("ozet")) return "Özet yazılıyor";
    if (n.includes("depoya kaydet")) return "Değişiklikler kaydediliyor";
    if (n.includes("devam")) return "Kaldığı yerden devam ettiriliyor";
    if (n.includes("release")) return "Sürüm güncelleniyor";
    if (n.includes("sonuc")) return "Sonuç hazırlanıyor";
    if (n.startsWith("post ") || n.includes("complete job")) return "Bitiriliyor";
    return "Dosyalar yükleniyor";
  }
  function stepName(name) {
    const n = String(name || "").toLowerCase();
    const map = [["checkout", "Kod indirme"], ["anahtar", "Claude anahtarı"], ["setup-java", "Java"], ["setup-gradle", "Gradle"],
      ["setup-python", "Python"], ["kurulum", "Araçlar ve sanal ekran"], ["setup-node", "Node"], ["yapay zeka", "Nova (yapay zeka)"],
      ["ozet", "Özet"], ["depoya kaydet", "Değişiklikleri kaydetme"], ["devam", "Kaldığı yerden devam"], ["release", "Sürüm (release)"],
      ["client jar", "Client jar"], ["ekran goruntuleri", "Ekran görüntüleri"], ["videolar", "Videolar"], ["web sitesi", "Web sitesi"],
      ["yeni mod jar", "Yeni mod jar'ları"], ["mod jar", "Mod jar"], ["mod kaynak", "Mod kaynak kodu"], ["sonuc paketi", "Sonuç paketi"],
      ["sonuc paketini", "Sonuç yükleme"], ["sonuc resimleri", "Resim yükleme"]];
    let hit = null;
    for (const [k, v] of map) if (n.includes(k)) hit = v;
    return hit || (n === "claude code" ? "Claude Code" : name);
  }
  function progressOf(run, mode) {
    const job = S.jobs.get(run.id);
    if (run.status !== "in_progress") return { phase: -1, what: "Sırada bekliyor" };
    if (!job || !job.steps || !job.steps.length) return { phase: 0, what: "Sunucu hazırlanıyor", since: run.started };
    const steps = job.steps;
    const ai = steps.findIndex((s) => /yapay zeka/i.test(s.name));
    const cur = steps.find((s) => s.status === "in_progress") || steps.find((s) => s.status !== "completed");
    const idx = cur ? steps.indexOf(cur) : steps.length - 1;
    const phase = ai < 0 || idx < ai ? 0 : idx === ai ? 1 : 2;
    return { phase, what: cur ? stepText(cur.name, mode) : "Bitiriliyor", since: run.started };
  }

  async function refresh({ quiet = false } = {}) {
    if (!S.token || !S.repo || S.loading) return;
    S.loading = true;
    if (!quiet) $("#refreshBtn").classList.add("spin");
    const done = [];
    try {
      const per = Math.min(100, 30 * S.page);
      const data = await gh(repoPath(`/actions/workflows/${WORKFLOW}/runs?per_page=${per}`));
      S.total = data.total_count || 0;
      S.runs = (data.workflow_runs || []).map(normRun).reverse();
      for (const r of S.runs) {
        const before = S.seen.get(r.id);
        if (before && before !== "completed" && r.status === "completed") done.push(r);
        S.seen.set(r.id, r.status);
        if (r.status === "completed" && S.jobs.has(r.id) && before !== "completed") S.jobs.delete(r.id);
      }
      store.set("nova.runs", S.runs.slice(-40));
      matchPending();
      await Promise.all(S.runs.filter((r) => r.status !== "completed").map(loadJobs));
      setBanner("");
    } catch (e) {
      onError(e);
    } finally {
      S.loading = false;
      $("#refreshBtn").classList.remove("spin");
      render();
      schedule();
    }
    for (const r of done) finished(r);
  }
  async function loadJobs(run) {
    try {
      const data = await gh(repoPath(`/actions/runs/${run.id}/jobs?filter=latest&per_page=10`));
      const job = (data.jobs || [])[0];
      if (job) S.jobs.set(run.id, job);
    } catch { /* bir sonraki turda */ }
  }
  function matchPending() {
    const now = Date.now();
    const known = new Set(S.runs.map((r) => r.id));
    S.pending = S.pending.filter((p) => {
      if (p.id) return !known.has(p.id) && now - p.at < 10 * 60e3;
      const run = S.runs.find((r) => !S.local[r.id] && r.title === p.text && Date.parse(r.created) > p.at - 120e3);
      if (run) { S.local[run.id] = { text: p.text, mode: p.mode, effort: p.effort, at: p.at, ekler: p.ekler, files: p.files }; saveLocal(); return false; }
      return now - p.at < 10 * 60e3;
    });
    savePending();
  }
  function schedule() {
    clearTimeout(S.timer);
    const active = S.runs.some((r) => r.status !== "completed") || S.pending.length > 0;
    const ms = document.hidden ? 90e3 : active ? (Date.now() < S.fastUntil ? 3000 : 6000) : 30e3;
    S.timer = setTimeout(() => refresh({ quiet: true }), ms);
  }
  async function finished(run) {
    await loadResult(run, true);
    if (S.quiet.has(run.id)) return;
    const { res, text, mode } = infoOf(run);
    const st = stateOf(run, res);
    const title = st === "basarili" && mode === "soru" ? "Cevap hazır" : (DURUM[st] || DURUM.hata).title;
    toast(`${title}: ${text.slice(0, 60)}${text.length > 60 ? "…" : ""}`);
    if (prefs.speakDone && res && res.ozet) speak(run.id, res.ozet);
  }

  const loadingRes = new Set();
  async function loadResult(run, force = false) {
    if (run.status !== "completed" || loadingRes.has(run.id)) return;
    if (S.results.has(run.id) && !force) return;
    const cached = store.get("nova.res." + run.id);
    if (cached && !force) { S.results.set(run.id, cached.v ? cached : null); renderRun(run); maybeThumbs(run); return; }
    if (S.failed.has(run.id) && !force) return;
    loadingRes.add(run.id);
    try {
      const art = (await artifactsOf(run.id)).find((a) => a.name === "nova-sonuc");
      let json = null;
      if (art) {
        const f = (await zipOf(art)).find((x) => x.base === "sonuc.json");
        if (f) json = JSON.parse(await (await f.blob("application/json")).text());
      }
      S.results.set(run.id, json);
      store.set("nova.res." + run.id, json || { v: 0 });
      pruneResults();
    } catch {
      S.failed.add(run.id);
    } finally {
      loadingRes.delete(run.id);
      renderRun(run);
      maybeThumbs(run);
    }
  }
  function pruneResults() {
    const keys = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith("nova.res.")) keys.push(k);
      }
    } catch { return; }
    keys.sort((a, b) => Number(b.slice(9)) - Number(a.slice(9)));
    for (const k of keys.slice(120)) store.del(k);
  }

  // Ekran goruntuleri: "nova-resimler" paketi, sadece kart gorununce indirilir.
  const imgUrls = new Map(); // "id/01.jpg" -> blob url
  const loadingImgs = new Set();
  function maybeThumbs(run) {
    const res = S.results.get(run.id);
    if (res && res.resimler && res.resimler.length) loadImages(run);
  }
  async function loadImages(run) {
    const res = S.results.get(run.id);
    if (!res || !res.resimler || !res.resimler.length || loadingImgs.has(run.id)) return;
    if (res.resimler.every((r) => imgUrls.has(`${run.id}/${r.ad.split("/").pop()}`))) return;
    loadingImgs.add(run.id);
    try {
      const art = (await artifactsOf(run.id)).find((a) => a.name === "nova-resimler");
      if (!art) return;
      for (const f of await zipOf(art)) {
        const key = `${run.id}/${f.base}`;
        if (!imgUrls.has(key)) imgUrls.set(key, URL.createObjectURL(await f.blob(f.base.endsWith(".png") ? "image/png" : "image/jpeg")));
      }
      paintImages(document);
    } catch { /* resimler olmadan da olur */ } finally {
      loadingImgs.delete(run.id);
    }
  }
  function paintImages(root) {
    for (const img of root.querySelectorAll("img[data-src]")) {
      const url = imgUrls.get(img.dataset.src);
      if (url && img.getAttribute("src") !== url) img.src = url;
    }
  }

  // ---------- cizim ----------
  const thread = $("#thread");
  const scroller = $("#scroller");
  const io = "IntersectionObserver" in window ? new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const run = S.runs.find((r) => String(r.id) === e.target.dataset.id);
      if (run && run.status === "completed") { loadResult(run); maybeThumbs(run); }
    }
  }, { root: scroller, rootMargin: "400px 0px" }) : null;

  function fileIcon(name) {
    const n = String(name || "").toLowerCase();
    if (/\.(png|jpe?g|gif|webp|heic|heif|bmp|svg)$/.test(n)) return "image";
    if (/\.(mp3|m4a|wav|aac|ogg|flac)$/.test(n)) return "music";
    if (/\.(mp4|mov|m4v|webm)$/.test(n)) return "film";
    return "file";
  }
  const filesHtml = (files) => files && files.length
    ? `<div class="ek">${files.map((f) => `<span>${icon(fileIcon(f.ad))}${esc(f.ad)}</span>`).join("")}</div>` : "";
  function youHtml(text, cont, mode, effort, at, no, files) {
    const meta = [modeOf(mode)?.label, effortOf(effort)?.label, when(at)].filter(Boolean).join(" · ");
    const body = text ? esc(text) : files && files.length ? "" : `<span class="old">Eski iş #${esc(no || "")}</span>`;
    return `<div class="you"><div class="bubble">${cont ? `<span class="tag">${cont}. devam</span>` : ""}${body}${filesHtml(files)}</div><div class="meta">${esc(meta)}</div></div>`;
  }
  function runHtml(run) {
    const { res, text, cont, mode, effort, files } = infoOf(run);
    const st = stateOf(run, res);
    let card;
    if (st === "running" || st === "queued") {
      const p = progressOf(run, mode);
      const rail = st === "running" ? `<div class="rail">${[0, 1, 2].map((i) => `<i class="${i < p.phase ? "done" : i === p.phase ? "now" : ""}"></i>`).join("")}</div>
        <div class="rail-l">${["Hazırlık", mode === "soru" ? "Düşünüyor" : "Nova çalışıyor", "Kayıt"].map((t, i) => `<span class="${i === p.phase ? "now" : ""}">${t}</span>`).join("")}</div>` : "";
      card = `<div class="head"><span class="orb"></span><b class="${st === "running" ? "shimmer" : ""}">${st === "running" ? (mode === "soru" ? "Nova düşünüyor" : "Nova çalışıyor") : "Sırada"}</b><span class="when"${st === "running" ? ` data-tick="${esc(run.started)}"` : ""}></span></div>
        <p class="what">${esc(p.what)}…</p>${rail}
        <div class="acts"><button class="act danger" data-act="cancel">${icon("stop")}Durdur</button><a class="act" href="${esc(run.url)}" target="_blank" rel="noopener noreferrer">${icon("external")}Canlı kayıt</a></div>`;
    } else {
      const d = DURUM[st] || DURUM.hata;
      const title = st === "basarili" && mode === "soru" ? "Cevap" : d.title;
      const took = Date.parse(run.updated) - Date.parse(run.started);
      const summary = res && res.ozet ? `<div class="md clamp">${md(res.ozet)}</div>` : "";
      const loading = !res && !S.results.has(run.id) && !S.failed.has(run.id) ? `<p class="what">Sonuç yükleniyor…</p>` : "";
      const imgs = res && res.resimler && res.resimler.length ? `<div class="thumbs">${res.resimler.map((r, i) =>
        `<button data-act="img" data-i="${i}" aria-label="Ekran görüntüsü ${i + 1}"><img alt="" data-src="${run.id}/${esc(r.ad.split("/").pop())}"></button>`).join("")}</div>` : "";
      const acts = [];
      if (res && res.ozet) acts.push(`<button class="act" data-act="speak">${icon(S.speaking === run.id ? "stop" : "volume")}${S.speaking === run.id ? "Durdur" : "Oku"}</button>`);
      if (res && res.dosyalar && res.dosyalar.length) acts.push(`<button class="act" data-act="open">${icon("download")}${res.dosyalar.length === 1 ? "Jar" : res.dosyalar.length + " jar"}</button>`);
      if (st === "anahtar-yok" || st === "anahtar") acts.push(`<button class="act primary" data-act="claude">${icon("key")}Claude'u bağla</button>`);
      if (st === "sinir") acts.push(`<button class="act primary" data-act="cont">${icon("repeat")}Devam et</button>`);
      if (st === "hata" || st === "derleme") acts.push(`<button class="act" data-act="log">${icon("terminal")}Kayıt</button>${text ? `<button class="act" data-act="retry">${icon("repeat")}Tekrar dene</button>` : ""}`);
      if (res && res.devam) acts.push(`<span class="act">${icon("repeat")}Devam ediyor</span>`);
      card = `<div class="head"><span class="dot">${icon(d.icon)}</span><b>${esc(title)}</b><span class="when">${took > 0 ? dur(took) : ""}</span></div>
        ${summary || loading}${imgs}${acts.length ? `<div class="acts">${acts.join("")}</div>` : ""}`;
      return youHtml(text, cont, mode, effort, run.created, run.no, files) +
        `<div class="nova ${d.cls}"><div class="av"><img src="icons/nova.svg" alt=""></div><div class="card" data-act="open">${card}</div></div>`;
    }
    return youHtml(text, cont, mode, effort, run.created, run.no, files) +
      `<div class="nova ${st}"><div class="av"><img src="icons/nova.svg" alt=""></div><div class="card" data-act="open">${card}</div></div>`;
  }
  function pendingHtml(p) {
    const what = p.stage ? esc(p.stage) : "GitHub işi başlatıyor…";
    return youHtml(p.text, 0, p.mode, p.effort, new Date(p.at).toISOString(), "", p.files) +
      `<div class="nova queued"><div class="av"><img src="icons/nova.svg" alt=""></div><div class="card"><div class="head"><span class="orb"></span><b>Gönderiliyor</b></div><p class="what">${what}</p></div></div>`;
  }
  function place(key, html, id) {
    let el = thread.querySelector(`[data-key="${key}"]`);
    if (!el) {
      el = document.createElement("article");
      el.className = "turn";
      el.dataset.key = key;
      if (id) { el.dataset.id = id; if (io) io.observe(el); }
    }
    const sig = hash(html);
    if (el.dataset.sig !== sig) {
      el.innerHTML = html;
      el.dataset.sig = sig;
      paintImages(el);
      tick(el);
    }
    return el;
  }
  function renderRun(run) {
    const el = thread.querySelector(`[data-key="r${run.id}"]`);
    if (el) place("r" + run.id, runHtml(run), run.id);
  }
  function render() {
    const nearBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 140;
    const items = [
      ...S.runs.map((r) => ({ key: "r" + r.id, html: runHtml(r), id: r.id })),
      ...S.pending.filter((p) => !p.id || !S.runs.some((r) => r.id === p.id)).map((p) => ({ key: "p" + p.at, html: pendingHtml(p) })),
    ];
    const keep = new Set(items.map((i) => i.key));
    for (const el of [...thread.children]) if (!keep.has(el.dataset.key)) { if (io) io.unobserve(el); el.remove(); }
    let prev = null;
    for (const it of items) {
      const el = place(it.key, it.html, it.id);
      const want = prev ? prev.nextElementSibling : thread.firstElementChild;
      if (el !== want) thread.insertBefore(el, want);
      prev = el;
    }
    $("#empty").hidden = items.length > 0;
    $("#moreBtn").hidden = !(S.total > S.runs.length && S.runs.length >= 30 * S.page);
    const live = S.runs.some((r) => r.status === "in_progress");
    $("#liveBadge").hidden = !live;
    renderInstall();
    if (S.firstLoad && items.length) { S.firstLoad = false; scrollBottom(); } else if (nearBottom) scrollBottom(true);
  }
  function scrollBottom(smooth = false) {
    requestAnimationFrame(() => scroller.scrollTo({ top: scroller.scrollHeight, behavior: smooth ? "smooth" : "auto" }));
  }
  const tick = (root) => {
    for (const el of root.querySelectorAll("[data-tick]")) el.textContent = dur(Date.now() - Date.parse(el.dataset.tick));
  };
  setInterval(() => tick(thread), 1000);

  // ---------- gonderme ----------
  const input = $("#input");
  function autosize() {
    if (!input.offsetParent) return;
    input.style.height = "auto";
    input.style.height = Math.min(168, input.scrollHeight) + "px";
  }
  const updateSend = () => { $("#sendBtn").disabled = (!input.value.trim() && !S.atts.length) || S.sending; };
  function renderComposer() {
    const m = modeOf(prefs.mode) || MODES[0];
    const e = effortOf(prefs.effort) || EFFORTS[0];
    $("#modeBtn").innerHTML = `${icon(m.icon)}<b>${esc(m.label)}</b>${icon("chevron")}`;
    $("#effortBtn").innerHTML = `${icon("brain")}${esc(e.label)}${icon("chevron")}`;
    input.placeholder = m.ph;
  }
  async function submit() {
    const atts = S.atts.slice();
    const text = input.value.trim() || (atts.length ? "Eklediğim dosyalara bak." : "");
    if (!text || S.sending) return;
    if (prefs.mode !== "soru") {
      const waiting = S.runs.find((r) => QUEUED.has(r.status) && infoOf(r).mode !== "soru");
      if (waiting) return askQueue(waiting, text, atts);
    }
    await dispatch(text, { atts });
  }

  // ---------- dosya ekleme ----------
  // Secilen dosyalar once deponun "nova-ekler" dalina yuklenir (Git Data API: blob -> agac -> commit -> dal),
  // is akisi oradan alip ekler/ klasorune koyar. Ana dala ve koda dokunmaz.
  function renderAtts() {
    const box = $("#atts");
    box.hidden = !S.atts.length;
    box.innerHTML = S.atts.map((a, i) => `<div class="att">${a.url ? `<img alt="" src="${a.url}">` : `<span class="ai">${icon(fileIcon(a.name))}</span>`}
      <div><b>${esc(a.name)}</b><small>${size(a.size)}</small></div><button type="button" data-rm="${i}" aria-label="Kaldır">${icon("x")}</button></div>`).join("");
    updateSend();
  }
  function addFiles(list) {
    let total = S.atts.reduce((n, a) => n + a.size, 0);
    for (const file of list) {
      if (S.atts.length >= MAX_FILES) { toast(`En fazla ${MAX_FILES} dosya`); break; }
      if (file.size > MAX_FILE) { toast(`${file.name}: çok büyük (en fazla ${size(MAX_FILE)})`); continue; }
      if (total + file.size > MAX_TOTAL) { toast(`Toplam en fazla ${size(MAX_TOTAL)}`); break; }
      total += file.size;
      const isImg = /^image\/(png|jpe?g|gif|webp)$/i.test(file.type);
      S.atts.push({ file, name: file.name || "dosya", size: file.size, type: file.type || "", url: isImg ? URL.createObjectURL(file) : "" });
    }
    renderAtts();
  }
  function clearAtts(keep = false) {
    if (!keep) for (const a of S.atts) if (a.url) URL.revokeObjectURL(a.url);
    S.atts = [];
    renderAtts();
  }
  function safeName(name, used) {
    let n = String(name || "dosya").normalize("NFC").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-").replace(/\s+/g, "-")
      .replace(/^[.-]+/, "").slice(-80) || "dosya";
    const dot = n.lastIndexOf(".");
    const stem = dot > 0 ? n.slice(0, dot) : n, ext = dot > 0 ? n.slice(dot) : "";
    for (let i = 2; used.has(n.toLowerCase()); i++) n = `${stem}-${i}${ext}`;
    used.add(n.toLowerCase());
    return n;
  }
  const toBase64 = (file) => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).slice(String(r.result).indexOf(",") + 1));
    r.onerror = () => reject(new Error(`${file.name} okunamadı.`));
    r.readAsDataURL(file);
  });
  async function uploadAtts(atts, onStage) {
    const d = new Date();
    const id = d.toISOString().replace(/[-:T]/g, "").slice(0, 14) + "-" + Math.random().toString(36).slice(2, 6);
    const folder = `ekler/${id}`;
    const used = new Set();
    const items = [], files = [];
    for (let i = 0; i < atts.length; i++) {
      const a = atts[i];
      onStage(atts.length > 1 ? `Dosyalar yükleniyor (${i + 1}/${atts.length})…` : "Dosya yükleniyor…");
      const name = safeName(a.name, used);
      const blob = await gh(repoPath("/git/blobs"), { method: "POST", body: { content: await toBase64(a.file), encoding: "base64" } });
      items.push({ path: `${folder}/${name}`, mode: "100644", type: "blob", sha: blob.sha });
      files.push({ ad: name, boyut: a.size });
    }
    onStage("Dosyalar kaydediliyor…");
    await ekCommit(items, `Telefondan ekler: ${files.map((f) => f.ad).join(", ").slice(0, 120)}`);
    return { folder, files };
  }

  // nova-ekler dali: kod yok; telefondan eklenen dosyalar ve Claude baglama dosyalari burada durur.
  async function ekHead() {
    try { return (await gh(repoPath(`/git/ref/heads/${EKLER_BRANCH}`))).object.sha; } catch (e) { if (e.status === 404) return null; throw e; }
  }
  async function ekCommit(items, message) {
    for (let attempt = 0; ; attempt++) {
      const head = await ekHead();
      const tree = items.slice();
      let base = null;
      if (head) base = (await gh(repoPath(`/git/commits/${head}`))).tree.sha;
      else tree.push({ path: "README.md", mode: "100644", type: "blob", content:
        "# Nova ekleri\n\nTelefon uygulamasından isteğe eklenen dosyalar ve Claude bağlama adımları. Bu dalda kod yok.\n" });
      const t = await gh(repoPath("/git/trees"), { method: "POST", body: base ? { base_tree: base, tree } : { tree } });
      const c = await gh(repoPath("/git/commits"), { method: "POST", body: { message: `${message} [skip ci]`, tree: t.sha, parents: head ? [head] : [] } });
      try {
        if (head) await gh(repoPath(`/git/refs/heads/${EKLER_BRANCH}`), { method: "PATCH", body: { sha: c.sha } });
        else await gh(repoPath("/git/refs"), { method: "POST", body: { ref: `refs/heads/${EKLER_BRANCH}`, sha: c.sha } });
        return c.sha;
      } catch (e) {
        if (e.status !== 422 || attempt >= 2) throw e; // ayni anda baska yukleme: tekrar dene
      }
    }
  }
  const bytesB64 = (u8) => { let t = ""; for (let i = 0; i < u8.length; i += 8192) t += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(t); };
  async function ekRead(path) {
    try {
      const d = await gh(repoPath(`/contents/${path}?ref=${EKLER_BRANCH}`));
      return new TextDecoder().decode(Uint8Array.from(atob(String(d.content || "").replace(/\s/g, "")), (c) => c.charCodeAt(0)));
    } catch (e) { if (e.status === 404) return null; throw e; }
  }
  async function ekWrite(path, text, message) {
    await gh(repoPath(`/contents/${path}`), { method: "PUT",
      body: { message: `${message} [skip ci]`, branch: EKLER_BRANCH, content: bytesB64(new TextEncoder().encode(text)) } });
  }

  // GitHub anahtarina izin ekleme (ince ayarli anahtar sonradan duzenlenebilir)
  function permHtml(perms, why) {
    return `<p class="sub2">GitHub anahtarının ${esc(why)} izni yok. Bir kere eklemen yeterli:</p>
      <ol class="plain">
        <li>Aşağıdaki düğmeye bas, <b>Nova iPhone</b> anahtarına dokun.</li>
        <li><b>Edit</b> → <b>Repository permissions</b> → ${perms.map((x) => `<b>${esc(x)}</b>`).join(" ve ")} → <b>Read and write</b>.</li>
        <li>En altta <b>Update</b>; sonra buraya dönüp tekrar dene.</li>
      </ol>`;
  }
  function askPermission(perms, why) {
    sheet(`<h2>İzin gerekiyor</h2>${permHtml(perms, why)}
      <div class="btns two"><button class="btn" data-close>Kapat</button><a class="btn primary" href="${TOKENS_URL}" target="_blank" rel="noopener noreferrer">${icon("key")}Anahtarı düzenle</a></div>`);
  }

  // ---------- Claude'u bagla ----------
  // Telefondan: claude-bagla.yml resmi `claude setup-token`'i GitHub'da calistirir; giris adresi ve kod nova-ekler
  // dalindaki baglan/<calisma>/ dosyalariyla gidip gelir, anahtar deponun acik anahtariyla sifreli doner ve buradan
  // secret olarak kaydedilir. Uygulama anahtarin acik halini hic gormez.
  // Anahtarim var: yapistirilan anahtar burada (seal.js) sifrelenip secret olarak kaydedilir.
  const CONNECT_WORKFLOW = "claude-bagla.yml";
  let sealLoad = null;
  const loadSeal = () => sealLoad || (sealLoad = (async () => {
    for (const src of ["nacl-fast.min.js", "seal.js"]) {
      await new Promise((res, rej) => {
        const el = document.createElement("script");
        el.src = src;
        el.onload = res;
        el.onerror = () => rej(new Error("Şifreleme dosyası yüklenemedi; internete bağlıyken tekrar dene."));
        document.head.appendChild(el);
      });
    }
  })().catch((e) => { sealLoad = null; throw e; }));

  async function checkClaude() {
    try {
      const d = await gh(repoPath("/actions/secrets?per_page=100"));
      const names = new Set((d.secrets || []).map((x) => x.name));
      S.claude = names.has("CLAUDE_CODE_OAUTH_TOKEN") ? "uyelik" : names.has("ANTHROPIC_API_KEY") ? "api" : false;
    } catch (e) {
      if (e.status === 403 || e.status === 404) S.claude = "izin";
    }
    renderClaudeCard();
  }
  function renderClaudeCard() {
    const el = $("#claudeCard");
    const was = el.hidden;
    el.hidden = S.claude !== false;
    if (was && !el.hidden) requestAnimationFrame(() => scrollBottom(true));
    if (!el.hidden && !el.dataset.ready) {
      el.dataset.ready = "1";
      el.innerHTML = `<span class="cc-ic">${icon("key")}</span><div><b>Claude'u bağla</b><small>Nova senin Claude üyeliğinle çalışır. Telefondan 1 dakikada bağlanır, 1 yıl geçerli.</small></div>
        <button class="act primary" type="button" data-cc>Bağla</button>`;
      el.querySelector("[data-cc]").addEventListener("click", () => openClaude());
    }
  }
  const claudeState = () => S.claude === "uyelik" ? "Bağlı: Claude üyeliği" : S.claude === "api" ? "Bağlı: API anahtarı" : "";

  function openClaude() {
    const st = claudeState();
    let flow = null;
    sheet(`<h2>Claude'u bağla</h2>
      <p class="sub2">Nova GitHub'da senin Claude üyeliğinle (Pro ya da Max) çalışır. Bir kere bağlaman yeterli, 1 yıl geçerli.</p>
      ${st ? `<p class="okline">${icon("check")}${esc(st)}</p>` : ""}
      <div data-cl>
        <button class="opt" data-c="phone">${icon("sparkles")}<div><b>Telefondan bağla</b><small>Claude hesabına giriş yap, çıkan kodu buraya yapıştır. Bilgisayar gerekmez.</small></div><em class="rec">Önerilen</em></button>
        <button class="opt" data-c="paste">${icon("key")}<div><b>Anahtarım var</b><small>Bilgisayarda <code>claude setup-token</code> ile aldığın anahtar ya da Anthropic API anahtarı</small></div></button>
      </div>`, (body) => {
      const box = body.querySelector("[data-cl]");
      body.addEventListener("click", (e) => {
        const b = e.target.closest("[data-c]");
        if (!b) return;
        if (b.dataset.c === "phone") { flow = { cancelled: false, done: false, runId: null }; claudePhone(box, flow); }
        else claudePaste(box);
      });
    }, () => {
      if (flow && !flow.done) {
        flow.cancelled = true;
        if (flow.runId) gh(repoPath(`/actions/runs/${flow.runId}/cancel`), { method: "POST" }).catch(() => { /* bitmis olabilir */ });
      }
    });
  }
  const waitHtml = (title, text) => `<div class="cwait"><span class="orb"></span><div><b>${esc(title)}</b><small>${esc(text)}</small></div></div>`;
  function connectError(box, e, again) {
    const perm = e && (e.status === 403 || e.status === 404) && e.perm;
    box.innerHTML = perm ? `${permHtml(["Contents", "Secrets"], "Claude'u bağlamak için gereken")}
        <a class="btn primary wide" href="${TOKENS_URL}" target="_blank" rel="noopener noreferrer">${icon("key")}Anahtarı düzenle</a>`
      : `<p class="msg">${esc((e && e.message) || "Bir şeyler ters gitti.")}</p>`;
    box.insertAdjacentHTML("beforeend", `<button class="btn wide" type="button" data-again>${icon("repeat")}Baştan dene</button>`);
    box.querySelector("[data-again]").addEventListener("click", again);
  }
  async function claudePhone(box, flow) {
    const step = (html) => { if (!flow.cancelled) box.innerHTML = html; };
    const again = () => { Object.assign(flow, { cancelled: false, done: false, runId: null }); claudePhone(box, flow); };
    step(waitHtml("Hazırlanıyor…", "GitHub'da Claude girişi başlatılıyor"));
    try {
      let pk;
      try {
        pk = await gh(repoPath("/actions/secrets/public-key"));
        if (!(await ekHead())) await ekCommit([], "Nova ekleri dalı");
      } catch (e) { e.perm = true; throw e; }
      const started = Date.now();
      const path = repoPath(`/actions/workflows/${CONNECT_WORKFLOW}/dispatches`);
      const body = { ref: S.repo.branch, inputs: { anahtar: pk.key, anahtar_id: String(pk.key_id) }, return_run_details: true };
      let res;
      try {
        res = await gh(path, { method: "POST", body });
      } catch (e) {
        if (e.status === 404) throw new Error("Depoda Claude bağlama iş akışı yok. Claude'a \"iOS uygulamasını main'e at\" de.");
        if (e.status !== 422 || !/return_run_details/i.test(e.message)) throw e;
        delete body.return_run_details;
        res = await gh(path, { method: "POST", body });
      }
      flow.runId = (res && res.workflow_run_id) || await findConnectRun(started, flow);
      step(waitHtml("Claude hazırlanıyor…", "Yaklaşık 1 dakika. Sonra Claude'a giriş yapacaksın."));
      const url = String(await pollFile(`baglan/${flow.runId}/adres.txt`, flow, 6 * 60e3)).trim();
      if (!/^https:\/\/(claude\.ai|platform\.claude\.com|console\.anthropic\.com)\//.test(url)) throw new Error("Claude giriş adresi beklenmedik; baştan dene.");
      const code = await askCode(box, flow, url);
      step(waitHtml("Anahtar oluşturuluyor…", "Claude kodu doğruluyor"));
      await ekWrite(`baglan/${flow.runId}/kod.txt`, code, "Claude giris kodu");
      const out = JSON.parse(await pollFile(`baglan/${flow.runId}/sonuc.json`, flow, 4 * 60e3));
      if (!out.ok) throw new Error(out.hata || "Anahtar oluşturulamadı.");
      if (out.ad !== "CLAUDE_CODE_OAUTH_TOKEN" || !out.encrypted_value) throw new Error("Beklenmedik sonuç; baştan dene.");
      step(waitHtml("Kaydediliyor…", "Anahtar GitHub'a şifreli kaydediliyor"));
      await gh(repoPath("/actions/secrets/CLAUDE_CODE_OAUTH_TOKEN"), { method: "PUT", body: { encrypted_value: out.encrypted_value, key_id: String(out.key_id) } });
      flow.done = true;
      S.claude = "uyelik";
      renderClaudeCard();
      step(`<p class="okline big">${icon("check")}Claude bağlandı</p><p class="sub2">Artık Nova'ya istediğini yazabilirsin. Anahtar 1 yıl geçerli.</p>
        <button class="btn primary wide" type="button" data-close>Tamam</button>`);
      toast("Claude bağlandı");
    } catch (e) {
      if (flow.cancelled) return;
      flow.done = true;
      if (flow.runId) gh(repoPath(`/actions/runs/${flow.runId}/cancel`), { method: "POST" }).catch(() => { /* bitmis */ });
      connectError(box, e, again);
    }
  }
  async function findConnectRun(started, flow) {
    for (let i = 0; i < 20 && !flow.cancelled; i++) {
      await sleep(2000);
      const d = await gh(repoPath(`/actions/workflows/${CONNECT_WORKFLOW}/runs?per_page=5`));
      const r = (d.workflow_runs || []).find((x) => Date.parse(x.created_at) > started - 60e3);
      if (r) return r.id;
    }
    throw new Error("GitHub işi başlatamadı; biraz sonra tekrar dene.");
  }
  async function pollFile(path, flow, limit) {
    const end = Date.now() + limit;
    for (let i = 0; Date.now() < end; i++) {
      if (flow.cancelled) throw new Error("İptal edildi.");
      const v = await ekRead(path).catch((e) => { if (e.status === 0) return null; throw e; });
      if (v) return v;
      if (i % 4 === 3) {
        const r = await gh(repoPath(`/actions/runs/${flow.runId}`)).catch(() => null);
        if (r && r.status === "completed") {
          const last = await ekRead(path).catch(() => null);
          if (last) return last;
          const fin = await ekRead(`baglan/${flow.runId}/sonuc.json`).catch(() => null);
          const out = fin ? JSON.parse(fin) : null;
          throw new Error((out && out.hata) || (r.conclusion === "cancelled" ? "İş durduruldu." : "GitHub'daki iş hata verdi; baştan dene."));
        }
      }
      await sleep(2500);
    }
    throw new Error("Süre doldu; baştan dene.");
  }
  function askCode(box, flow, url) {
    return new Promise((resolve) => {
      if (flow.cancelled) return;
      box.innerHTML = `<ol class="plain">
          <li>Aşağıdaki düğmeyle <b>Claude'a giriş yap</b> (üyeliğin olan hesapla) ve <b>Authorize</b>'a bas.</li>
          <li>Çıkan <b>kodu kopyala</b>.</li>
          <li>Buraya dön, kodu yapıştır, <b>Bağla</b>'ya bas.</li>
        </ol>
        <a class="btn primary wide" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${icon("external")}Claude'a giriş yap</a>
        <div class="row gap"><input data-code autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Kodu yapıştır" aria-label="Claude kodu"><button class="btn" type="button" data-paste>Yapıştır</button></div>
        <button class="btn primary wide" type="button" data-send>${icon("check")}Bağla</button>
        <p class="msg" data-msg></p>`;
      const inp = box.querySelector("[data-code]");
      const msg = box.querySelector("[data-msg]");
      box.querySelector("[data-paste]").addEventListener("click", async () => {
        try { inp.value = (await navigator.clipboard.readText()).trim(); } catch { inp.focus(); msg.textContent = "Uzun basıp Yapıştır'ı seç."; }
      });
      box.querySelector("[data-send]").addEventListener("click", () => {
        const v = inp.value.replace(/\s+/g, "");
        if (!/^[A-Za-z0-9_\-.~#%+=/]{8,2048}$/.test(v)) { msg.textContent = "Bu Claude'un verdiği koda benzemiyor; sayfadaki kodu kopyalayıp yapıştır."; return; }
        resolve(v);
      });
    });
  }
  function claudePaste(box) {
    box.innerHTML = `<p class="sub2">Claude üyelik anahtarı <code>sk-ant-oat01-</code>, API anahtarı <code>sk-ant-api03-</code> ile başlar.
        Anahtar telefonda şifrelenir ve sadece GitHub'a gider; burada saklanmaz.</p>
      <div class="row"><input data-key type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="sk-ant-…" aria-label="Claude anahtarı"><button class="btn" type="button" data-paste>Yapıştır</button></div>
      <button class="btn primary wide" type="button" data-save>${icon("key")}Kaydet</button>
      <p class="msg" data-msg></p>
      <details><summary>Bilgisayardan anahtar alma</summary><div class="md">${md(CLAUDE_HELP_PC)}</div></details>`;
    const inp = box.querySelector("[data-key]");
    const msg = box.querySelector("[data-msg]");
    box.querySelector("[data-paste]").addEventListener("click", async () => {
      try { inp.value = (await navigator.clipboard.readText()).trim(); } catch { inp.focus(); msg.textContent = "Uzun basıp Yapıştır'ı seç."; }
    });
    const save = box.querySelector("[data-save]");
    save.addEventListener("click", async () => {
      const v = inp.value.replace(/\s+/g, "");
      const name = /^sk-ant-oat\d\d-[\w-]{20,}$/.test(v) ? "CLAUDE_CODE_OAUTH_TOKEN" : /^sk-ant-api\d\d-[\w-]{20,}$/.test(v) ? "ANTHROPIC_API_KEY" : "";
      if (!name) { msg.className = "msg"; msg.textContent = "Bu bir Claude anahtarına benzemiyor (sk-ant-oat01-… ya da sk-ant-api03-…)."; return; }
      save.disabled = true;
      msg.className = "msg ok";
      msg.textContent = "Kaydediliyor…";
      try {
        await loadSeal();
        const pk = await gh(repoPath("/actions/secrets/public-key")).catch((e) => { e.perm = true; throw e; });
        const encrypted = window.novaSeal(v, pk.key);
        inp.value = "";
        await gh(repoPath(`/actions/secrets/${name}`), { method: "PUT", body: { encrypted_value: encrypted, key_id: String(pk.key_id) } })
          .catch((e) => { e.perm = true; throw e; });
        S.claude = name === "ANTHROPIC_API_KEY" ? (S.claude === "uyelik" ? "uyelik" : "api") : "uyelik";
        renderClaudeCard();
        box.innerHTML = `<p class="okline big">${icon("check")}${name === "ANTHROPIC_API_KEY" ? "API anahtarı kaydedildi" : "Claude bağlandı"}</p>
          <p class="sub2">${name === "ANTHROPIC_API_KEY" ? "Üyelik anahtarı da varsa önce üyelik kullanılır. API kullanımı istek başına ücretlidir." : "Artık Nova'ya istediğini yazabilirsin."}</p>
          <button class="btn primary wide" type="button" data-close>Tamam</button>`;
        toast("Kaydedildi");
      } catch (e) {
        save.disabled = false;
        msg.className = "msg";
        if (e.perm && (e.status === 403 || e.status === 404)) { msg.innerHTML = ""; box.insertAdjacentHTML("afterbegin", permHtml(["Secrets"], "secret kaydetme")); }
        else msg.textContent = e.message || "Kaydedilemedi.";
      }
    });
  }

  async function dispatch(text, o = {}) {
    const mode = o.mode || prefs.mode;
    const effort = o.effort || prefs.effort;
    const devam = o.devam ?? prefs.devam;
    const m = modeOf(mode) || MODES[0];
    const atts = o.atts || [];
    let ekler = String(o.ekler || "").trim();
    let files = (o.files || []).slice();
    const pend = { text, mode, effort, at: Date.now(), files: [...files, ...atts.map((a) => ({ ad: a.name, boyut: a.size }))] };
    S.pending.push(pend);
    savePending();
    const typed = input.value.trim();
    if (typed === text || (atts.length && !typed)) { input.value = ""; store.del("nova.draft"); autosize(); }
    if (atts.length) clearAtts(true);
    S.sending = true;
    updateSend();
    render();
    scrollBottom(true);
    const path = repoPath(`/actions/workflows/${WORKFLOW}/dispatches`);
    try {
      if (atts.length) {
        let up;
        try {
          up = await uploadAtts(atts, (t) => { pend.stage = t; render(); });
        } catch (e) {
          e.upload = true;
          throw e;
        }
        ekler = [ekler, up.folder].filter(Boolean).join(" ");
        files = [...files, ...up.files];
        pend.files = files;
        pend.stage = "";
        for (const a of atts) if (a.url) URL.revokeObjectURL(a.url);
      }
      if (ekler) pend.ekler = ekler;
      savePending();
      render();
      const inputs = { mode: m.value, description: text, effort, devam: devam ? "true" : "false" };
      if (ekler) inputs.ekler = ekler;
      const body = { ref: S.repo.branch, inputs, return_run_details: true };
      let res;
      try {
        res = await gh(path, { method: "POST", body });
      } catch (e) {
        if (e.status !== 422 || !/return_run_details/i.test(e.message)) throw e;
        delete body.return_run_details;
        res = await gh(path, { method: "POST", body });
      }
      const id = res && (res.workflow_run_id || res.id);
      if (id) { pend.id = id; S.local[id] = { text, mode, effort, at: pend.at, ekler, files }; saveLocal(); savePending(); }
      S.fastUntil = Date.now() + 90e3;
      toast(mode === "soru" ? "Soru gönderildi" : "Nova'ya gönderildi");
    } catch (e) {
      S.pending = S.pending.filter((p) => p !== pend);
      savePending();
      if (!input.value && !(atts.length && text === "Eklediğim dosyalara bak.")) { input.value = text; autosize(); }
      if (atts.length && e.upload) { S.atts = atts.concat(S.atts); renderAtts(); }
      if (e.upload && (e.status === 403 || e.status === 404)) askPermission(["Contents"], "dosya yükleme");
      else if (e.status === 422 && /mode|input|value|ekler/i.test(e.message)) {
        setBanner("Depodaki Nova iş akışı bu uygulamadan eski. Claude'a \"iOS uygulamasını main'e at\" de, sonra tekrar gönder.", "err");
      } else onError(e);
    } finally {
      S.sending = false;
      updateSend();
      render();
      refresh({ quiet: true });
    }
  }
  function askQueue(run, text, atts = []) {
    const info = infoOf(run);
    const old = info.text || run.title;
    sheet(`<h2>Sırada bekleyen bir iş var</h2>
      <p class="sub2">GitHub aynı anda bir iş çalıştırır ve sırada sadece bir iş bekletir. Yeni iş gelince bekleyen iptal olur.</p>
      <div class="req">${esc(old)}</div>
      <div class="btns">
        <button class="btn primary" data-q="merge">${icon("plus")}İkisini tek işte birleştir</button>
        <button class="btn" data-q="replace">Bekleyeni iptal et, yenisini gönder</button>
        <button class="btn" data-close>Vazgeç</button>
      </div>`, (body) => {
      body.addEventListener("click", async (e) => {
        const b = e.target.closest("[data-q]");
        if (!b) return;
        closeSheet();
        if (b.dataset.q === "merge") {
          S.quiet.add(run.id);
          try { await gh(repoPath(`/actions/runs/${run.id}/cancel`), { method: "POST" }); } catch { /* zaten basladiysa */ }
          input.value = "";
          await dispatch(`${old}\n\nAyrıca: ${text}`, { mode: info.mode || prefs.mode, atts, ekler: info.ekler, files: info.files });
        } else {
          await dispatch(text, { atts });
        }
      });
    });
  }

  // ---------- kartlardaki dugmeler ----------
  thread.addEventListener("click", async (e) => {
    if (e.target.closest("a")) return;
    const btn = e.target.closest("[data-act]");
    const turn = e.target.closest(".turn");
    if (!btn || !turn || !turn.dataset.id) return;
    const run = S.runs.find((r) => String(r.id) === turn.dataset.id);
    if (!run) return;
    const act = btn.dataset.act;
    if (act === "open") openRun(run);
    else if (act === "speak") { const res = S.results.get(run.id); if (res) speak(run.id, res.ozet); }
    else if (act === "img") openViewer(run, Number(btn.dataset.i) || 0);
    else if (act === "cancel") confirmCancel(run);
    else if (act === "retry") retry(run);
    else if (act === "cont") { const i = infoOf(run); dispatch("devam et", { mode: i.mode || "do", ekler: i.ekler, files: i.files }); }
    else if (act === "log") openLog(run);
    else if (act === "claude") openClaude();
  });
  function retry(run) {
    const { text, mode, effort, ekler, files } = infoOf(run);
    if (!text) { input.value = run.title; autosize(); updateSend(); input.focus(); return; }
    dispatch(text, { mode: mode || prefs.mode, effort: effort || prefs.effort, ekler, files });
  }
  function confirmCancel(run) {
    sheet(`<h2>İşi durdur?</h2><p class="sub2">Nova o ana kadar yaptığını kaydetmeden durur.</p>
      <div class="btns two"><button class="btn" data-close>Vazgeç</button><button class="btn danger" data-c>${icon("stop")}Durdur</button></div>`, (body) => {
      body.querySelector("[data-c]").addEventListener("click", async () => {
        closeSheet();
        try {
          S.quiet.add(run.id);
          await gh(repoPath(`/actions/runs/${run.id}/cancel`), { method: "POST" });
          toast("Durduruluyor…");
          S.fastUntil = Date.now() + 60e3;
          refresh({ quiet: true });
        } catch (err) { onError(err); }
      });
    });
  }

  // ---------- ayrinti sayfasi ----------
  function stepsHtml(job) {
    if (!job || !job.steps) return "";
    return `<div class="steplist">${job.steps.filter((s) => !/^(set up job|complete job|post )/i.test(s.name)).map((s) => {
      const ic = s.status !== "completed" ? (s.status === "in_progress" ? '<b class="si"><span class="orb s-run"></span></b>' : `<b class="si s-skip">${icon("clock")}</b>`)
        : s.conclusion === "success" ? `<b class="si s-ok">${icon("check")}</b>` : s.conclusion === "skipped" ? `<b class="si s-skip">${icon("chevron")}</b>` : `<b class="si s-bad">${icon("x")}</b>`;
      const t = s.started_at && s.completed_at ? dur(Date.parse(s.completed_at) - Date.parse(s.started_at)) : "";
      return `<div class="${s.conclusion === "skipped" ? "skip" : ""}">${ic}<span class="nm">${esc(stepName(s.name))}</span><small>${t}</small></div>`;
    }).join("")}</div>`;
  }
  async function openRun(run) {
    const { res, text, cont, mode, effort } = infoOf(run);
    const st = stateOf(run, res);
    const running = st === "running" || st === "queued";
    const d = DURUM[st];
    const title = running ? (st === "running" ? "Nova çalışıyor" : "Sırada") : st === "basarili" && mode === "soru" ? "Cevap" : d.title;
    const meta = [modeOf(mode)?.label, effortOf(effort)?.label, when(run.created), `#${run.no}`].filter(Boolean).join(" · ");
    const parts = [`<h2>${esc(title)}</h2><p class="sub2">${esc(meta)}</p>`];
    parts.push(`<div class="req">${cont ? `<b>${cont}. devam</b> · ` : ""}${esc(text || run.title)}${filesHtml(infoOf(run).files)}</div>`);
    if (res && res.ozet) parts.push(`<div class="md">${md(res.ozet)}</div>`);
    else if (!running && !res) parts.push(`<p class="sub2 gap">${S.failed.has(run.id) ? "Sonuç paketi indirilemedi." : "Bu iş için sonuç paketi yok (uygulamadan önceki bir iş olabilir)."} Ayrıntılar GitHub'da.</p>`);
    if (res && res.devam) parts.push(`<p class="sub2 gap">Süre doldu; iş yeni bir çalışmada kaldığı yerden devam ediyor.</p>`);
    if (res && res.commit) parts.push(`<p class="sub2 gap">Değişiklikler depoya kaydedildi: <a href="https://github.com/${esc(S.repo.full)}/commit/${esc(res.commit)}" target="_blank" rel="noopener noreferrer">${esc(res.commit.slice(0, 7))}</a></p>`);
    if (res && res.resimler && res.resimler.length) {
      parts.push(`<h3>Ekran görüntüleri</h3><div class="grid-img">${res.resimler.map((r, i) =>
        `<button data-img="${i}" aria-label="${esc(r.baslik || "Ekran görüntüsü")}"><img alt="" data-src="${run.id}/${esc(r.ad.split("/").pop())}"></button>`).join("")}</div>`);
    }
    const files = [...((res && res.dosyalar) || []), ...((res && res.videolar) || [])];
    if (files.length) {
      parts.push(`<h3>Dosyalar</h3><div class="files">${files.map((f, i) => `<div class="file" data-file="${i}">${icon(f.ad.endsWith(".mp4") ? "film" : "box")}
        <div><b>${esc(f.ad)}</b><small>${size(f.boyut || 0)} · ${f.ad.endsWith(".jar") ? "Bilgisayarda .minecraft/mods klasörüne at" : "Video"}</small><div data-slot></div></div>
        <button class="act" data-get="${i}">${icon("download")}Hazırla</button></div>`).join("")}</div>`);
    }
    if (res && res.web_sitesi) parts.push(`<p class="sub2 gap">Web sitesi de yapıldı: GitHub'da "web-sitesi" paketinde.</p>`);
    if (res && res.kayit && !running) parts.push(`<details><summary>Son kayıt satırları</summary><pre class="log">${esc(res.kayit)}</pre></details>`);
    parts.push(`<h3>Adımlar</h3><div data-steps>${stepsHtml(S.jobs.get(run.id)) || '<p class="sub2">Yükleniyor…</p>'}</div>`);
    const btns = [];
    if (running) btns.push(`<button class="btn danger" data-b="cancel">${icon("stop")}Durdur</button>`);
    if (res && res.ozet) btns.push(`<button class="btn" data-b="speak">${icon("volume")}Sesli oku</button>`, `<button class="btn" data-b="copy">${icon("copy")}Kopyala</button>`);
    if (!running) btns.push(`<button class="btn" data-b="log">${icon("terminal")}Tam kayıt</button>`, `<button class="btn" data-b="retry">${icon("repeat")}Tekrar gönder</button>`);
    if (st === "anahtar-yok" || st === "anahtar") btns.unshift(`<button class="btn primary" data-b="claude">${icon("key")}Claude'u bağla</button>`);
    btns.push(`<a class="btn" href="${esc(run.url)}" target="_blank" rel="noopener noreferrer">${icon("external")}GitHub'da aç</a>`);
    parts.push(`<div class="btns two">${btns.join("")}</div>`);

    sheet(parts.join(""), (body) => {
      paintImages(body);
      if (res && res.resimler && res.resimler.length) loadImages(run).then(() => paintImages(body));
      if (!S.jobs.has(run.id)) loadJobs(run).then(() => { const el = body.querySelector("[data-steps]"); if (el) el.innerHTML = stepsHtml(S.jobs.get(run.id)) || '<p class="sub2">Adım bilgisi yok.</p>'; });
      body.addEventListener("click", async (e) => {
        const img = e.target.closest("[data-img]");
        if (img) return openViewer(run, Number(img.dataset.img));
        const get = e.target.closest("[data-get]");
        if (get) return prepareFile(run, files[Number(get.dataset.get)], get);
        const b = e.target.closest("[data-b]");
        if (!b) return;
        const k = b.dataset.b;
        if (k === "cancel") { closeSheet(); confirmCancel(run); }
        else if (k === "speak") speak(run.id, res.ozet);
        else if (k === "copy") copyText(plain(res.ozet));
        else if (k === "log") { closeSheet(); openLog(run); }
        else if (k === "retry") { closeSheet(); retry(run); }
        else if (k === "claude") openClaude();
      });
    });
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); toast("Kopyalandı"); } catch { toast("Kopyalanamadı"); }
  }

  // Jar / video: paketi indir, icinden dosyayi cikar; paylas (AirDrop, Dosyalar'a kaydet) ya da indir.
  async function prepareFile(run, f, btn) {
    const row = btn.closest(".file");
    const slot = row.querySelector("[data-slot]");
    btn.disabled = true;
    try {
      const art = (await artifactsOf(run.id)).find((a) => a.name === f.paket);
      if (!art) throw new Error("Dosya GitHub'da bulunamadı (süresi dolmuş olabilir).");
      const files = await zipOf(art, (got, total) => { btn.textContent = total ? `%${Math.floor((got / total) * 100)}` : size(got); });
      const entry = files.find((x) => x.base === f.ad) || files.find((x) => x.base.endsWith(f.ad.endsWith(".mp4") ? ".mp4" : ".jar"));
      if (!entry) throw new Error("Dosya paketin içinde yok.");
      const type = f.ad.endsWith(".mp4") ? "video/mp4" : "application/java-archive";
      const blob = await entry.blob(type);
      const file = new File([blob], entry.base, { type });
      const url = URL.createObjectURL(blob);
      btn.remove();
      slot.innerHTML = `<div class="acts">${navigator.canShare && navigator.canShare({ files: [file] }) ? `<button class="act primary" data-share>${icon("share")}Paylaş / Kaydet</button>` : ""}
        <a class="act" href="${url}" download="${esc(entry.base)}">${icon("download")}İndir</a></div>${type === "video/mp4" ? `<video controls playsinline src="${url}"></video>` : ""}`;
      const share = slot.querySelector("[data-share]");
      if (share) share.addEventListener("click", () => navigator.share({ files: [file], title: entry.base }).catch(() => { /* kapatildi */ }));
    } catch (e) {
      btn.disabled = false;
      btn.innerHTML = `${icon("repeat")}Tekrar`;
      slot.innerHTML = `<small class="errtxt">${esc(e.message || "İndirilemedi.")}</small>`;
    }
  }

  async function openLog(run) {
    sheet(`<h2>Kayıt</h2><p class="sub2">#${esc(run.no)} · Nova'nın her adımı</p><div data-log><p class="sub2">Yükleniyor…</p></div>`, async (body) => {
      const box = body.querySelector("[data-log]");
      try {
        if (!S.jobs.has(run.id)) await loadJobs(run);
        const job = S.jobs.get(run.id);
        if (!job) throw new Error("Kayıt bulunamadı.");
        if (job.status !== "completed") throw new Error("Kayıt iş bitince gelir. Canlı izlemek için GitHub'da aç.");
        const text = await gh(repoPath(`/actions/jobs/${job.id}/logs`), { as: "text" });
        const lines = text.replace(/\r/g, "").split("\n").map((l) => l.replace(/^﻿?\d{4}-\d\d-\d\dT[\d:.]+Z ?/, ""))
          .filter((l) => !/^##\[endgroup\]/.test(l));
        const fmt = (ls) => ls.map((l) => {
          if (l.startsWith("##[group]")) return `<span class="g">${esc(l.slice(9))}</span>`;
          if (/^##\[error\]|hata:|Error|FAILED/.test(l)) return `<span class="e">${esc(l.replace(/^##\[error\]/, ""))}</span>`;
          if (/^\s+> /.test(l)) return `<span class="t">${esc(l)}</span>`;
          return esc(l);
        }).join("\n");
        const tail = lines.slice(-600);
        box.innerHTML = `${lines.length > tail.length ? `<button class="btn wide" data-all>Tamamını göster (${lines.length} satır)</button>` : ""}<pre class="log">${fmt(tail)}</pre>`;
        const all = box.querySelector("[data-all]");
        if (all) all.addEventListener("click", () => { box.querySelector("pre").innerHTML = fmt(lines); all.remove(); });
        const sb = body.closest(".sheet-body");
        if (sb) sb.scrollTop = sb.scrollHeight;
      } catch (e) {
        box.innerHTML = `<p class="sub2">${esc(e.message)}</p><a class="btn wide" href="${esc(run.url)}" target="_blank" rel="noopener noreferrer">${icon("external")}GitHub'da aç</a>`;
      }
    });
  }

  // ---------- resim gorucu ----------
  function openViewer(run, start) {
    const res = S.results.get(run.id);
    if (!res || !res.resimler) return;
    const shots = res.resimler.map((r) => ({ key: `${run.id}/${r.ad.split("/").pop()}`, cap: r.baslik || "" }));
    const track = $("#viewerTrack");
    track.innerHTML = shots.map((s) => `<figure><img alt="" data-src="${esc(s.key)}"></figure>`).join("");
    paintImages(track);
    loadImages(run).then(() => paintImages(track));
    const v = $("#viewer");
    v.hidden = false;
    const cap = () => {
      const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
      $("#viewerCap").textContent = `${shots[i] ? shots[i].cap : ""}  ${i + 1}/${shots.length}`;
    };
    track.onscroll = cap;
    requestAnimationFrame(() => { track.scrollLeft = start * track.clientWidth; cap(); });
  }
  $("#viewerClose").addEventListener("click", () => { $("#viewer").hidden = true; $("#viewerTrack").innerHTML = ""; });

  // ---------- alt sayfa ----------
  let sheetDrag = null;
  let sheetOnClose = null;
  function sheet(html, onOpen, onClose) {
    if (sheetOnClose) { const f = sheetOnClose; sheetOnClose = null; f(); }
    sheetOnClose = onClose || null;
    const el = $("#sheet");
    const body = $("#sheetBody");
    const fresh = body.cloneNode(false);
    body.replaceWith(fresh);
    fresh.innerHTML = `<button class="icon-btn sheet-x" type="button" data-close aria-label="Kapat">${icon("x")}</button>` + html;
    el.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("open")));
    fresh.scrollTop = 0;
    if (onOpen) onOpen(fresh);
  }
  function closeSheet() {
    if (sheetOnClose) { const f = sheetOnClose; sheetOnClose = null; f(); }
    const el = $("#sheet");
    el.classList.remove("open");
    $(".sheet-card", el).style.transform = "";
    setTimeout(() => { if (!el.classList.contains("open")) { el.hidden = true; $("#sheetBody").innerHTML = ""; } }, 260);
  }
  $("#sheet").addEventListener("click", (e) => { if (e.target.closest("[data-close]")) closeSheet(); });
  const grab = $("#sheet [data-grab]");
  grab.addEventListener("touchstart", (e) => { sheetDrag = { y: e.touches[0].clientY, dy: 0 }; }, { passive: true });
  grab.addEventListener("touchmove", (e) => {
    if (!sheetDrag) return;
    sheetDrag.dy = Math.max(0, e.touches[0].clientY - sheetDrag.y);
    $("#sheet .sheet-card").style.transform = `translateY(${sheetDrag.dy}px)`;
  }, { passive: true });
  grab.addEventListener("touchend", () => {
    const card = $("#sheet .sheet-card");
    if (sheetDrag && sheetDrag.dy > 90) closeSheet(); else card.style.transform = "";
    sheetDrag = null;
  });
  grab.addEventListener("click", closeSheet);

  function picker(title, list, current, onPick) {
    sheet(`<h2>${esc(title)}</h2><div>${list.map((o) => `<button class="opt${o.key === current ? " sel" : ""}" data-k="${esc(o.key)}">
      ${o.icon ? icon(o.icon) : ""}<div>${esc(o.label)}<small>${esc(o.hint || "")}</small></div><span class="ck">${icon("check")}</span></button>`).join("")}</div>`, (body) => {
      body.addEventListener("click", (e) => {
        const b = e.target.closest("[data-k]");
        if (!b) return;
        onPick(b.dataset.k);
        closeSheet();
      });
    });
  }
  $("#modeBtn").addEventListener("click", () => picker("Ne yapılsın?", MODES, prefs.mode, (k) => { prefs.mode = k; savePrefs(); renderComposer(); }));
  $("#effortBtn").addEventListener("click", () => picker("Ne kadar düşünsün?", EFFORTS, prefs.effort, (k) => { prefs.effort = k; savePrefs(); renderComposer(); }));

  // ---------- ses ----------
  function trVoice() {
    const vs = window.speechSynthesis ? speechSynthesis.getVoices() : [];
    return vs.find((v) => /^tr/i.test(v.lang) && /premium|enhanced|geli/i.test(v.name)) || vs.find((v) => /^tr/i.test(v.lang)) || null;
  }
  function speak(id, text) {
    if (!("speechSynthesis" in window)) return toast("Bu cihaz sesli okumayı desteklemiyor.");
    speechSynthesis.cancel();
    if (S.speaking === id) { S.speaking = null; rerender(); return; }
    const chunks = plain(text).replace(/([.!?…:])\s+/g, "$1\n").split(/\n+/).reduce((acc, s) => {
      const last = acc[acc.length - 1];
      if (last && last.length + s.length < 220) acc[acc.length - 1] = `${last} ${s}`; else if (s.trim()) acc.push(s.trim());
      return acc;
    }, []);
    if (!chunks.length) return;
    S.speaking = id;
    const voice = trVoice();
    chunks.forEach((c, i) => {
      const u = new SpeechSynthesisUtterance(c);
      u.lang = "tr-TR";
      if (voice) u.voice = voice;
      u.rate = prefs.rate;
      if (i === chunks.length - 1) u.onend = () => { if (S.speaking === id) { S.speaking = null; rerender(); } };
      speechSynthesis.speak(u);
    });
    rerender();
  }
  const rerender = () => { for (const r of S.runs) renderRun(r); };
  // iOS ilk sesli okumayi sadece bir dokunusla baslatir: ilk dokunusta sessizce "acilir".
  document.addEventListener("touchend", function unlock() {
    document.removeEventListener("touchend", unlock);
    try { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); } catch { /* yok */ }
  }, { once: true });

  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null;
  $("#micBtn").addEventListener("click", () => {
    if (rec) { rec.stop(); return; }
    if (!Rec) return toast("Sesle yazmak için klavyedeki mikrofon tuşunu kullan.");
    rec = new Rec();
    rec.lang = "tr-TR";
    rec.interimResults = true;
    rec.continuous = false;
    const base = input.value.trim() ? input.value.trim() + " " : "";
    rec.onresult = (e) => {
      let t = "";
      for (const r of e.results) t += r[0].transcript;
      input.value = base + t;
      autosize();
      updateSend();
    };
    rec.onerror = (e) => toast(e.error === "not-allowed" || e.error === "service-not-allowed"
      ? "Mikrofon izni yok. Klavyedeki mikrofon tuşuyla da konuşabilirsin." : "Ses anlaşılamadı, tekrar dene.");
    rec.onend = () => { rec = null; $("#micBtn").classList.remove("on"); store.set("nova.draft", input.value); };
    try { rec.start(); $("#micBtn").classList.add("on"); } catch { rec = null; toast("Sesle yazma başlatılamadı."); }
  });

  // ---------- ayarlar ----------
  function openSettings() {
    const voices = "speechSynthesis" in window;
    sheet(`<h2>Ayarlar</h2><p class="sub2">Nova AI ${VERSION} · ${esc(S.repo ? S.repo.full : "")}</p>
      <h3>Hesap</h3>
      <div class="set">
        <div class="set-row">${icon("git")}<div>@${esc(S.login || "?")}<small>${esc(S.repo ? `${S.repo.full} · ${S.repo.branch}` : "")}</small></div>
          <button class="act" data-s="repo">Değiştir</button></div>
      </div>
      <h3>Varsayılanlar</h3>
      <div class="set">
        <div class="set-row"><div>Süre dolarsa otomatik devam<small>GitHub bir işi 6 saatte keser; Nova kaldığı yerden sürdürür</small></div><input type="checkbox" class="switch" data-s="devam" ${prefs.devam ? "checked" : ""}></div>
        <div class="set-row"><div>Bitince sesli oku<small>Uygulama açıkken biten işin özetini okur</small></div><input type="checkbox" class="switch" data-s="speak" ${prefs.speakDone ? "checked" : ""}${voices ? "" : " disabled"}></div>
        <div class="set-row"><div>Okuma hızı</div><input type="range" min="0.7" max="1.5" step="0.05" value="${prefs.rate}" data-s="rate"><button class="act" data-s="test">${icon("volume")}Dene</button></div>
      </div>
      <h3>Renk</h3>
      <div class="seg">${THEMES.map((t) => `<button data-theme="${t.key}" class="${prefs.theme === t.key ? "sel" : ""}"><i class="tdot tdot-${t.key || "nova"}"></i>${t.label}</button>`).join("")}</div>
      <h3>Claude</h3>
      <div class="set">
        <div class="set-row">${icon("key")}<div>${esc(claudeState() || (S.claude === false ? "Bağlı değil" : "Durum bilinmiyor"))}<small>Nova GitHub'da senin Claude üyeliğinle çalışır</small></div>
          <button class="act${S.claude === false ? " primary" : ""}" data-s="claude">${S.claude === "uyelik" || S.claude === "api" ? "Yenile" : "Bağla"}</button></div>
      </div>
      <h3>Uygulama</h3>
      <div class="btns two">
        <a class="btn" href="https://github.com/${esc(S.repo ? S.repo.full : "")}/actions/workflows/${WORKFLOW}" target="_blank" rel="noopener noreferrer">${icon("external")}GitHub'da işler</a>
        <button class="btn" data-s="update">${icon("refresh")}Güncelle</button>
        <button class="btn danger" data-s="logout">${icon("logout")}Anahtarı sil</button>
        <button class="btn" data-s="clear">${icon("x")}Önbelleği temizle</button>
      </div>`, (body) => {
      body.addEventListener("change", (e) => {
        const k = e.target.dataset.s;
        if (k === "devam") prefs.devam = e.target.checked;
        if (k === "speak") prefs.speakDone = e.target.checked;
        if (k === "rate") prefs.rate = Number(e.target.value) || 1;
        savePrefs();
      });
      body.addEventListener("click", async (e) => {
        const t = e.target.closest("[data-theme]");
        if (t) {
          prefs.theme = t.dataset.theme;
          savePrefs();
          applyTheme();
          for (const b of body.querySelectorAll("[data-theme]")) b.classList.toggle("sel", b === t);
          return;
        }
        const b = e.target.closest("[data-s]");
        if (!b || b.tagName === "INPUT") return;
        const k = b.dataset.s;
        if (k === "test") speak("test", "Merhaba, ben Nova. İşin bitince özeti böyle okurum.");
        else if (k === "repo") { closeSheet(); showSetup("repo"); }
        else if (k === "claude") openClaude();
        else if (k === "update") {
          try { const reg = await navigator.serviceWorker?.getRegistration(); if (reg) await reg.update(); } catch { /* yok */ }
          location.reload();
        } else if (k === "clear") {
          for (const key of await idb.keys()) await idb.del(key);
          pruneResults();
          memZips.clear();
          toast("Önbellek temizlendi");
        } else if (k === "logout") {
          store.del("nova.token");
          store.del("nova.runs");
          S.token = "";
          S.runs = [];
          closeSheet();
          showSetup();
        }
      });
    });
  }
  const CLAUDE_HELP_PC = "1. Claude Code'u kur: Windows'ta PowerShell'i aç ve `irm https://claude.ai/install.ps1 | iex` yaz.\n" +
    "2. Aynı pencerede `claude setup-token` yaz. Tarayıcıda Claude hesabınla izin ver; çıkan `sk-ant-oat01-` ile başlayan anahtarı kopyala.\n" +
    "3. Anahtarı telefona gönder (ör. kendine not), yukarıya yapıştır, **Kaydet**.\n\n" +
    "API anahtarı: console.anthropic.com → API Keys (istek başına ücretli). Anahtarları kimseyle paylaşma.";
  $("#settingsBtn").addEventListener("click", openSettings);
  $("#refreshBtn").addEventListener("click", () => { S.failed.clear(); refresh(); });
  $("#moreBtn").addEventListener("click", async () => {
    const h = scroller.scrollHeight;
    S.page++;
    await refresh();
    scroller.scrollTop += scroller.scrollHeight - h;
  });

  function applyTheme() {
    const t = THEMES.find((x) => x.key === prefs.theme) || THEMES[0];
    if (t.key) document.documentElement.dataset.theme = t.key; else delete document.documentElement.dataset.theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = t.bg;
  }

  // ---------- bildirimler ----------
  let toastTimer = 0;
  function toast(text) {
    const el = $("#toast");
    el.textContent = text;
    el.hidden = false;
    el.style.animation = "none";
    void el.offsetWidth;
    el.style.animation = "";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3200);
  }
  function setBanner(text, kind = "", action = null) {
    const el = $("#banner");
    if (!text) { el.hidden = true; el.textContent = ""; return; }
    el.className = "banner" + (kind ? " " + kind : "");
    el.innerHTML = `<span>${esc(text)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ""}`;
    if (action) el.querySelector("button").addEventListener("click", action.run);
    el.hidden = false;
  }
  function onError(e) {
    if (e.status === 401) {
      setBanner("GitHub anahtarı geçersiz ya da süresi dolmuş.", "err", { label: "Yenile", run: () => showSetup() });
    } else {
      setBanner(e.message || "Bir şeyler ters gitti.", e.status === 0 ? "" : "err", { label: "Tekrar", run: () => refresh() });
    }
  }
  window.addEventListener("online", () => refresh({ quiet: true }));
  window.addEventListener("offline", () => setBanner("İnternet bağlantısı yok."));
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh({ quiet: true }); else schedule(); });

  // ---------- ana ekrana ekle ----------
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const installHtml = (closable) => `${closable ? `<button class="x" data-x aria-label="Kapat">${icon("x")}</button>` : ""}
    <b class="ttl">Ana ekrana ekle, uygulama gibi açılsın</b>
    <ol><li>Safari'de ${icon("share")} <b>Paylaş</b>'a bas (iOS 26'da önce <b>•••</b>)</li><li><b>Ana Ekrana Ekle</b>'yi seç</li><li><b>Ekle</b>'ye bas; Nova simgesi ana ekranda</li></ol>`;
  function renderInstall() {
    const card = $("#installCard");
    const show = isIOS && !standalone && !prefs.installHidden;
    card.hidden = !show;
    if (show && !card.dataset.ready) {
      card.innerHTML = installHtml(true);
      card.dataset.ready = "1";
      card.querySelector("[data-x]").addEventListener("click", () => { prefs.installHidden = true; savePrefs(); card.hidden = true; });
    }
  }

  // ---------- kurulum ----------
  function setupMsg(text, ok = false) {
    const el = $("#setupMsg");
    el.textContent = text;
    el.className = "msg" + (ok ? " ok" : "");
  }
  function showSetup(step = "token") {
    clearTimeout(S.timer);
    $("#app").hidden = true;
    $("#setup").hidden = false;
    $("#setupInstall").hidden = !(isIOS && !standalone);
    $("#setupInstall").innerHTML = installHtml(false);
    $("#tokenLink").href = TOKEN_URL;
    setupMsg("");
    if (step === "repo" && S.token) { $("#setupToken").hidden = true; findRepos(false); }
    else { $("#setupToken").hidden = false; $("#setupRepo").hidden = true; }
  }
  $("#pasteBtn").addEventListener("click", async () => {
    try { $("#tokenInput").value = (await navigator.clipboard.readText()).trim(); } catch { $("#tokenInput").focus(); setupMsg("Uzun basıp Yapıştır'ı seç."); }
  });
  $("#connectBtn").addEventListener("click", connect);
  $("#tokenInput").addEventListener("keydown", (e) => { if (e.key === "Enter") connect(); });
  async function connect() {
    const token = $("#tokenInput").value.trim().replace(/\s+/g, "");
    if (!/^(github_pat_|ghp_|gho_|ghu_)\w{20,}$/.test(token)) return setupMsg("Bu bir GitHub anahtarına benzemiyor (github_pat_ ile başlamalı).");
    const btn = $("#connectBtn");
    btn.disabled = true;
    setupMsg("Kontrol ediliyor…", true);
    try {
      const user = await gh("/user", { token });
      S.token = token;
      S.login = user.login || "";
      store.set("nova.token", token);
      store.set("nova.login", S.login);
      $("#tokenInput").value = "";
      $("#setupToken").hidden = true;
      await findRepos();
    } catch (e) {
      setupMsg(e.status === 401 ? "Anahtar geçersiz. Tamamını kopyaladığından emin ol." : e.message);
    } finally {
      btn.disabled = false;
    }
  }
  async function findRepos(auto = true) {
    $("#setupRepo").hidden = false;
    const list = $("#repoList");
    list.innerHTML = '<p class="sub2">Depolar aranıyor…</p>';
    setupMsg("");
    let repos = [];
    try { repos = await gh("/user/repos?per_page=100&sort=pushed"); } catch (e) { setupMsg(e.message); }
    const checks = await Promise.allSettled(repos.slice(0, 30).map(async (r) => {
      await gh(`/repos/${r.full_name}/actions/workflows/${WORKFLOW}`);
      return { full: r.full_name, branch: r.default_branch || "main" };
    }));
    const found = checks.filter((c) => c.status === "fulfilled").map((c) => c.value);
    const same = auto && S.repo && found.find((r) => r.full === S.repo.full);
    if (same) return chooseRepo(same);
    if (auto && found.length === 1) return chooseRepo(found[0]);
    list.innerHTML = found.length ? found.map((r, i) => `<button class="repo" data-i="${i}">${icon("git")}<span>${esc(r.full)}</span></button>`).join("")
      : '<p class="sub2">Anahtar Nova deposunu göremiyor. Anahtarı oluştururken <b>Only select repositories</b> kısmında nova-client\'ı seçtiğinden ve <b>Actions: Read and write</b> izni verdiğinden emin ol. Ya da depo adını aşağıya yaz.</p>';
    list.onclick = (e) => { const b = e.target.closest("[data-i]"); if (b) chooseRepo(found[Number(b.dataset.i)]); };
  }
  $("#repoBtn").addEventListener("click", async () => {
    const full = $("#repoInput").value.trim().replace(/^https:\/\/github\.com\//, "").replace(/\/+$/, "");
    if (!/^[\w.-]+\/[\w.-]+$/.test(full)) return setupMsg("kullanıcı/depo biçiminde yaz (ör. RZGO7/nova-client).");
    try {
      const r = await gh(`/repos/${full}`);
      await chooseRepo({ full: r.full_name, branch: r.default_branch || "main" });
    } catch (e) { setupMsg(e.message); }
  });
  async function chooseRepo(repo) {
    setupMsg("Nova iş akışı kontrol ediliyor…", true);
    try {
      await gh(`/repos/${repo.full}/actions/workflows/${WORKFLOW}`);
    } catch (e) {
      return setupMsg(e.status === 404 ? `${repo.full} deposunda Nova iş akışı (ai.yml) yok ya da anahtarın Actions izni yok.` : e.message);
    }
    if (!S.repo || S.repo.full !== repo.full) { S.runs = []; S.results.clear(); S.jobs.clear(); S.arts.clear(); store.del("nova.runs"); thread.innerHTML = ""; }
    S.repo = repo;
    store.set("nova.repo", repo);
    showApp();
  }

  function showApp() {
    $("#setup").hidden = true;
    $("#app").hidden = false;
    $("#sub").textContent = S.repo.full;
    renderComposer();
    autosize();
    S.firstLoad = true;
    render();
    refresh();
    checkClaude();
  }

  // ---------- klavye ve ekran ----------
  const vv = window.visualViewport;
  function fit() {
    if (!vv) return;
    document.documentElement.style.setProperty("--vh", `${Math.round(vv.height)}px`);
    document.body.classList.toggle("kb", window.innerHeight - vv.height > 120);
    if (vv.offsetTop > 0) window.scrollTo(0, 0);
  }
  if (vv) { vv.addEventListener("resize", fit); vv.addEventListener("scroll", fit); }

  // ---------- baslangic ----------
  $("#suggest").innerHTML = SUGGEST.map((s, i) => `<button class="sug" data-i="${i}">${icon(modeOf(s.mode).icon)}<span>${esc(s.text)}<small>${esc(modeOf(s.mode).label)}</small></span></button>`).join("");
  $("#suggest").addEventListener("click", (e) => {
    const b = e.target.closest("[data-i]");
    if (!b) return;
    const s = SUGGEST[Number(b.dataset.i)];
    prefs.mode = s.mode;
    savePrefs();
    renderComposer();
    input.value = s.text;
    autosize();
    updateSend();
    input.focus();
  });
  input.value = store.get("nova.draft", "") || "";
  input.addEventListener("input", () => { autosize(); updateSend(); store.set("nova.draft", input.value); });
  input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); } });
  input.addEventListener("focus", () => setTimeout(() => scrollBottom(true), 250));
  $("#composer").addEventListener("submit", (e) => { e.preventDefault(); submit(); });
  $("#attachBtn").addEventListener("click", () => $("#fileInput").click());
  $("#fileInput").addEventListener("change", (e) => { addFiles([...e.target.files]); e.target.value = ""; });
  $("#atts").addEventListener("click", (e) => {
    const b = e.target.closest("[data-rm]");
    if (!b) return;
    const [a] = S.atts.splice(Number(b.dataset.rm), 1);
    if (a && a.url) URL.revokeObjectURL(a.url);
    renderAtts();
  });
  for (const el of document.querySelectorAll("[data-icon]")) el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon));

  applyTheme();
  fit();
  autosize();
  updateSend();
  for (const r of S.runs) { S.seen.set(r.id, r.status); const c = store.get("nova.res." + r.id); if (c) S.results.set(r.id, c.v ? c : null); }
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => { /* yok */ });
  if (!S.token) showSetup();
  else if (!S.repo) showSetup("repo");
  else showApp();
})();
