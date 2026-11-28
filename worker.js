/* ============================================================
   Contrôle d'accès côté SERVEUR (Cloudflare Worker devant les fichiers statiques)

   - Apprenants : il faut un lien signé  /?acces=JETON  (généré par le formateur, valable N jours).
     Le Worker vérifie la signature, pose un cookie, puis sert le site. Sans lien valide : page « Accès réservé ».
   - Formateurs : /admin* est protégé par un mot de passe vérifié ici (jamais dans le navigateur).
     Le bouton « Générer un lien d'accès » appelle /api/link : le secret de signature ne quitte jamais le serveur.

   Secrets (à créer dans Cloudflare → Worker → Settings → Variables and Secrets, type « Secret ») :
     ADMIN_PASSWORD  mot de passe de la console formateur
     ACCESS_SECRET   chaîne aléatoire longue servant à signer les liens (ex. openssl rand -hex 32)
   Variables (dans wrangler.jsonc) :
     LINK_DAYS        durée de validité d'un lien, en jours
     SITE_LABEL       "QCM" ou "QCU" (texte des pages d'erreur)
     STRICT_URL_TOKEN "1" = la page d'accueil exige le jeton DANS l'URL à chaque visite (pas de mémorisation d'un appareil)
                      et le cookie n'est qu'un cookie de session ; sinon cookie valable jusqu'à l'expiration du lien

   Sans ces deux secrets, le site refuse tout (fail-closed).
   ============================================================ */

const COOKIE_LEARNER = "qcm_acces";
const COOKIE_ADMIN = "qcm_admin";
const ADMIN_SESSION_MS = 12 * 3600 * 1000;           // session formateur : 12 h
const DAY_MS = 86400000;
const NO_STORE = [/^\/data\//, /^\/answers\.js$/, /^\/questions\.js$/, /^\/dupes\.js$/];   // jamais de copie en cache
const enc = new TextEncoder();

/* ---------- utilitaires crypto ---------- */
async function hmacHex(secret, msg) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(msg));
  return [...new Uint8Array(sig)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
async function sha256Hex(s) {
  const b = await crypto.subtle.digest("SHA-256", enc.encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
function safeEqual(a, b) {                              // comparaison en temps constant
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
const todayNum = () => Math.floor(Date.now() / DAY_MS);

/* ---------- jetons d'accès apprenants : EXP36.NONCE-SIG ---------- */
function randNonce() {
  const a = new Uint8Array(6); crypto.getRandomValues(a);
  return [...a].map((x) => (x % 36).toString(36)).join("");
}
async function makeToken(secret, expiryDay) {
  const nonce = randNonce();
  const sig = (await hmacHex(secret, "acces|" + expiryDay + "|" + nonce)).slice(0, 16);
  return expiryDay.toString(36) + "." + nonce + "-" + sig;
}
async function verifyToken(secret, token) {
  if (!token || token.length > 80) return null;
  const dash = token.lastIndexOf("-");
  if (dash < 0) return null;
  const head = token.slice(0, dash), sig = token.slice(dash + 1);
  const dot = head.indexOf(".");
  if (dot < 0) return null;
  const expiryDay = parseInt(head.slice(0, dot), 36);
  const nonce = head.slice(dot + 1);
  if (!(expiryDay > 0) || !nonce) return null;
  const expected = (await hmacHex(secret, "acces|" + expiryDay + "|" + nonce)).slice(0, 16);
  if (!safeEqual(sig, expected)) return null;
  if (todayNum() >= expiryDay) return null;             // expiré
  return { expiryDay };
}

/* ---------- session formateur : cookie EXP.SIG ---------- */
async function makeAdminCookie(secret) {
  const exp = (Date.now() + ADMIN_SESSION_MS).toString(36);
  return exp + "." + (await hmacHex(secret, "admin|" + exp)).slice(0, 32);
}
async function checkAdminCookie(secret, v) {
  if (!v) return false;
  const [exp, sig] = v.split(".");
  if (!exp || !sig) return false;
  if (parseInt(exp, 36) < Date.now()) return false;
  return safeEqual(sig, (await hmacHex(secret, "admin|" + exp)).slice(0, 32));
}

/* ---------- cookies / réponses ---------- */
function getCookie(req, name) {
  const h = req.headers.get("Cookie") || "";
  for (const part of h.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}
function cookie(name, value, maxAgeSec) {          // maxAgeSec = null -> cookie de session (disparaît à la fermeture du navigateur)
  const age = maxAgeSec == null ? "" : `; Max-Age=${Math.max(0, Math.floor(maxAgeSec))}`;
  return `${name}=${value}; Path=/${age}; HttpOnly; Secure; SameSite=Lax`;
}
const SEC_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  "X-Robots-Tag": "noindex, nofollow",
};
function html(status, body, extra = {}) {
  return new Response(body, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", ...SEC_HEADERS, ...extra },
  });
}
function json(status, obj) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...SEC_HEADERS },
  });
}
const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

const PAGE_CSS = `
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:20px;background:#f6f7f9;color:#14181f;
font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;-webkit-text-size-adjust:100%}
.card{background:#fff;border:1px solid #e4e7ec;border-radius:14px;padding:28px;max-width:380px;width:100%;box-shadow:0 8px 28px rgba(20,24,31,.08);text-align:center}
.ico{width:36px;height:36px;border-radius:9px;background:#1f4fd8;color:#fff;display:grid;place-items:center;font-weight:800;margin:0 auto 12px}
h1{font-size:17px;margin:0 0 8px}p{color:#5b6470;font-size:14px;line-height:1.5;margin:0}
input{width:100%;border:1px solid #e4e7ec;border-radius:10px;padding:13px 14px;font-size:16px;font-family:inherit;margin-top:16px}
input:focus{outline:none;border-color:#1f4fd8;box-shadow:0 0 0 3px #eaf0ff}
button{width:100%;margin-top:12px;border:0;border-radius:11px;padding:13px;font-size:15px;font-weight:600;background:#1f4fd8;color:#fff;font-family:inherit;cursor:pointer}
.err{color:#c33232;font-size:13px;margin-top:10px}`;
function shell(title, inner) {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>${escapeHtml(title)}</title><style>${PAGE_CSS}</style></head><body><div class="card">${inner}</div></body></html>`;
}
const gatePage = (msg, label = "QCM") => html(403, shell("Accès réservé",
  `<div class="ico">S</div><h1>🔒 Accès réservé</h1><p>${escapeHtml(msg || `Ce ${label} est accessible via le lien fourni par ton formateur. Ouvre ce lien pour accéder à l'entraînement.`)}</p>`));
const loginPage = (err, status = 401) => html(status, shell("Console formateur",
  `<div class="ico">✓</div><h1>🔒 Console formateur</h1><p>Accès réservé aux formateurs.</p>
<form method="POST" action="/admin/login"><input type="password" name="password" placeholder="Mot de passe" autocomplete="current-password" autofocus required>
${err ? `<div class="err">${escapeHtml(err)}</div>` : ""}<button type="submit">Entrer</button></form>`));

/* ---------- service des fichiers statiques ---------- */
async function serveAsset(req, env, path) {
  const res = await env.ASSETS.fetch(req);
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(SEC_HEADERS)) out.headers.set(k, v);
  if (NO_STORE.some((re) => re.test(path))) out.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
  else if (path.startsWith("/assets/")) out.headers.set("Cache-Control", "public, max-age=3600");
  else if (res.status === 200) out.headers.set("Cache-Control", "private, no-cache");
  return out;
}

/* ---------- Worker ---------- */
export default {
  async fetch(req, env) {
    if (!env.ACCESS_SECRET || !env.ADMIN_PASSWORD) {
      return html(503, shell("Configuration incomplète",
        "<h1>⚙️ Configuration incomplète</h1><p>Les secrets ADMIN_PASSWORD et ACCESS_SECRET ne sont pas encore définis sur ce Worker. Le site reste fermé tant qu'ils ne le sont pas.</p>"));
    }
    const url = new URL(req.url);
    let path;
    try { path = decodeURIComponent(url.pathname).replace(/\/{2,}/g, "/"); } catch { return html(400, shell("Requête invalide", "<h1>Requête invalide</h1>")); }
    const lower = path.toLowerCase();
    const isGetLike = req.method === "GET" || req.method === "HEAD";

    /* --- connexion / déconnexion formateur --- */
    if (lower === "/admin/login") {
      if (req.method !== "POST") return Response.redirect(url.origin + "/admin.html", 303);
      if (env.LOGIN_LIMITER) {                                    // anti force brute (binding « ratelimits »)
        const ip = req.headers.get("CF-Connecting-IP") || "inconnu";
        const { success } = await env.LOGIN_LIMITER.limit({ key: ip });
        if (!success) return loginPage("Trop de tentatives. Réessaie dans une minute.", 429);
      }
      let pw = "";
      try { pw = String((await req.formData()).get("password") || ""); } catch { /* corps invalide */ }
      const ok = safeEqual(await sha256Hex(pw), await sha256Hex(env.ADMIN_PASSWORD));
      if (!ok) {
        await new Promise((r) => setTimeout(r, 600));
        return loginPage("Mot de passe incorrect.");
      }
      const res = new Response(null, { status: 303, headers: { Location: "/admin.html", "Cache-Control": "no-store" } });
      res.headers.append("Set-Cookie", cookie(COOKIE_ADMIN, await makeAdminCookie(env.ACCESS_SECRET), ADMIN_SESSION_MS / 1000));
      return res;
    }
    if (lower === "/admin/logout") {
      const res = new Response(null, { status: 303, headers: { Location: "/admin.html", "Cache-Control": "no-store" } });
      res.headers.append("Set-Cookie", cookie(COOKIE_ADMIN, "", 0));
      return res;
    }

    const isAdmin = await checkAdminCookie(env.ACCESS_SECRET, getCookie(req, COOKIE_ADMIN));

    /* --- API formateur --- */
    if (lower === "/api/config" || lower === "/api/link") {
      if (!isAdmin) return json(401, { error: "Non autorisé" });
      const days = Math.max(1, parseInt(env.LINK_DAYS, 10) || 12);
      if (lower === "/api/config") return json(200, { days });
      if (req.method !== "POST" || req.headers.get("X-Requested-With") !== "qcm") return json(400, { error: "Requête invalide" });
      const expiryDay = todayNum() + days;
      const token = await makeToken(env.ACCESS_SECRET, expiryDay);
      return json(200, { link: url.origin + "/?acces=" + token, days, expiryDay, expires: new Date((expiryDay - 1) * DAY_MS).toISOString() });
    }

    if (!isGetLike) return new Response("Méthode non autorisée", { status: 405 });

    /* --- fichiers publics (logo…) --- */
    if (lower.startsWith("/assets/")) return serveAsset(req, env, path);

    /* --- console formateur : tout ce qui commence par /admin --- */
    if (lower.startsWith("/admin")) {
      if (!isAdmin) return loginPage();
      return serveAsset(req, env, path);
    }

    /* --- apprenants : lien signé → cookie --- */
    const label = env.SITE_LABEL || "QCM";
    const strict = env.STRICT_URL_TOKEN === "1";
    const tok = url.searchParams.get("acces");
    if (tok) {
      const v = await verifyToken(env.ACCESS_SECRET, tok);
      if (!v) return gatePage("Ce lien est invalide ou a expiré. Demande un nouveau lien à ton formateur.", label);
      const setCookie = cookie(COOKIE_LEARNER, tok, strict ? null : (v.expiryDay * DAY_MS - Date.now()) / 1000);
      if (strict) {                                              // le jeton reste dans l'URL : on sert directement la page
        const res = await serveAsset(req, env, path);
        res.headers.append("Set-Cookie", setCookie);
        return res;
      }
      const clean = new URL(url); clean.searchParams.delete("acces");
      const res = new Response(null, { status: 302, headers: { Location: clean.pathname + clean.search, "Cache-Control": "no-store" } });
      res.headers.append("Set-Cookie", setCookie);
      return res;
    }
    const isDocument = path === "/" || lower === "/index.html" || lower === "/index";
    const learnerOk = !!(await verifyToken(env.ACCESS_SECRET, getCookie(req, COOKIE_LEARNER)));
    if (isAdmin || (learnerOk && !(strict && isDocument))) return serveAsset(req, env, path);
    return gatePage(null, label);
  },
};
