/**
 * CET-4 背词进度云同步 — Cloudflare Pages Function + KV
 *
 *   GET  /api/progress?k=<同步码>
 *        → { ok:true, data:null | { v:2, wrong:[...], answered, correct,
 *                                   sched:{id:{s,due}}, history:{date:{new,review,correct,wrong}}, updated } }
 *   POST /api/progress { k, data } → { ok:true, updated }
 *
 * KV binding: CET4_KV（在 wrangler.toml / Pages 项目设置里绑定）
 * 同步码就是凭证：知道同步码的人可以读写这份进度，请不要公开分享。
 *
 * 兼容 v1（只有 wrong / answered / correct）：缺 sched / history 时存空对象。
 */

const KEY_RE = /^[a-z0-9]{8,24}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_ID = 2334;
const PREFIX = 'progress:';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

function nonNegInt(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
}

function cleanSched(v) {
  const out = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const [k, x] of Object.entries(v)) {
    const id = Number(k);
    if (!Number.isInteger(id) || id < 1 || id > MAX_ID) continue;
    if (!x || typeof x !== 'object') continue;
    const s = Number(x.s);
    const due = String(x.due || '');
    if (!Number.isInteger(s) || s < 1 || s > 6 || !DATE_RE.test(due)) continue;
    out[id] = { s, due };
  }
  return out;
}

function cleanHistory(v) {
  const out = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  const keys = Object.keys(v).filter((k) => DATE_RE.test(k)).sort().slice(-400);
  for (const k of keys) {
    const x = v[k];
    if (!x || typeof x !== 'object') continue;
    out[k] = {
      new: nonNegInt(x.new),
      review: nonNegInt(x.review),
      correct: nonNegInt(x.correct),
      wrong: nonNegInt(x.wrong),
    };
  }
  return out;
}

export async function onRequest(context) {
  const { request, env } = context;
  const kv = env.CET4_KV;
  if (!kv) return json({ ok: false, error: 'KV binding CET4_KV is missing' }, 500);

  if (request.method === 'GET') {
    const k = new URL(request.url).searchParams.get('k') || '';
    if (!KEY_RE.test(k)) return json({ ok: false, error: 'bad key' }, 400);
    const raw = await kv.get(PREFIX + k);
    if (!raw) return json({ ok: true, data: null });
    try {
      return json({ ok: true, data: JSON.parse(raw) });
    } catch (e) {
      return json({ ok: true, data: null });
    }
  }

  if (request.method === 'POST') {
    let body;
    try {
      body = await request.json();
    } catch (e) {
      return json({ ok: false, error: 'bad json' }, 400);
    }
    const k = body && body.k;
    const d = body && body.data;
    if (!KEY_RE.test(k || '') || !d || typeof d !== 'object') {
      return json({ ok: false, error: 'bad request' }, 400);
    }
    const wrong = Array.isArray(d.wrong)
      ? [...new Set(d.wrong.filter((n) => Number.isInteger(n) && n >= 1 && n <= MAX_ID))]
      : [];
    const answered = nonNegInt(d.answered);
    const clean = {
      v: 2,
      wrong,
      answered,
      correct: Math.min(answered, nonNegInt(d.correct)),
      sched: cleanSched(d.sched),
      history: cleanHistory(d.history),
      updated: nonNegInt(d.updated) || Date.now(),
    };
    await kv.put(PREFIX + k, JSON.stringify(clean));
    return json({ ok: true, updated: clean.updated });
  }

  return json({ ok: false, error: 'method not allowed' }, 405);
}
