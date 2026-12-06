// Cached, de-duplicated GET fetch for the data every page needs first
// (/customers/me and the account). Pages navigate instantly after the first
// load; the cache is dropped on any write and on sign-out.
const TTL_MS = 60_000;
const CACHEABLE = /\/api\/(customers\/me|accounts\/customer\/\d+)$/;
const store = new Map(); // url -> { at, status, body }
const inflight = new Map();

export function clearApiCache() {
  store.clear();
  inflight.clear();
  try { sessionStorage.removeItem("sb_name"); } catch { /* storage unavailable */ }
}

function remember(url, body) {
  if (/\/customers\/me$/.test(url) && body && body.fullName) {
    try { sessionStorage.setItem("sb_name", body.fullName); } catch { /* ignore */ }
  }
}

export function setDisplayName(name) {
  try { if (name) sessionStorage.setItem("sb_name", name); } catch { /* ignore */ }
}

export function displayName() {
  try { return sessionStorage.getItem("sb_name") || "Customer"; } catch { return "Customer"; }
}
export function displayInitial() {
  return (displayName().trim()[0] || "C").toUpperCase();
}

const asResponse = (e) => new Response(e.body, { status: e.status, headers: { "Content-Type": "application/json" } });

export function apiFetch(url, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  if (method !== "GET") {
    store.clear();
    return fetch(url, options);
  }
  if (!CACHEABLE.test(url)) return fetch(url, options);

  const key = `${options.headers?.Authorization || ""}|${url}`;
  const hit = store.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return Promise.resolve(asResponse(hit));
  if (inflight.has(key)) return inflight.get(key).then(asResponse);

  const p = fetch(url, options).then(async (res) => {
    const entry = { at: Date.now(), status: res.status, body: await res.text() };
    if (res.ok) {
      store.set(key, entry);
      try { remember(url, JSON.parse(entry.body)); } catch { /* not json */ }
    }
    return entry;
  }).finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p.then(asResponse);
}

// Warm the cache right after sign-in so the dashboard renders without a waterfall.
export function prefetch(apiUrl, token) {
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  apiFetch(`${apiUrl}/api/customers/me`, { headers })
    .then((r) => (r.ok ? r.json() : null))
    .then((me) => me?.id && apiFetch(`${apiUrl}/api/accounts/customer/${me.id}`, { headers }))
    .catch(() => {});
}
