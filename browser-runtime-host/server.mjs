import http from "node:http";
import crypto from "node:crypto";
import { lookup } from "node:dns";
import { isIP } from "node:net";
import { chromium } from "playwright";

const PORT = Number(process.env.BROWSER_RUNTIME_PORT || process.env.PORT || 3200);
const TOKEN = (process.env.BROWSER_RUNTIME_TOKEN || "").trim();
const HOST = process.env.BROWSER_RUNTIME_HOST || "127.0.0.1";
const EXECUTABLE_PATH = (process.env.BROWSER_EXECUTABLE_PATH || process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || "").trim();
const SETUP_HINT = "Chromium-Abhaengigkeiten fehlen. Auf Debian/Ubuntu: sudo apt install -y libnss3 libnspr4 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 libasound2 libpango-1.0-0 libcairo2 libx11-6 libx11-xcb1";

// ---- Shared URL guard. Kept in sync with browser-runtime-host/cdp-server.mjs
// and src/browser-gateway.ts (same patterns, same IPv4/IPv6 ranges).
const PRIVATE_PATTERNS = [
  /^(.*\.)?localhost$/i,
  /^127\./, /^10\./, /^192\.168\./, /^172\.(1[6-9]|2[0-9]|3[0-1])\./, /^169\.254\./, /^0\./,
  /^(.*\.)?(local|internal|home\.arpa|localdomain)$/i,
];

function ipv4ToInt(ip) {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number(part);
    if (octet > 255) return null;
    value = ((value << 8) | octet) >>> 0;
  }
  return value;
}

function isBlockedIpv4(ip) {
  const value = ipv4ToInt(ip);
  if (value === null) return false;
  const ranges = [
    ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
    ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
    ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
  ];
  return ranges.some(([base, bits]) => {
    const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
    return ((value & mask) >>> 0) === ((ipv4ToInt(base) & mask) >>> 0);
  });
}

function ipv6Hextets(raw) {
  let value = raw.toLowerCase();
  if (!value.includes(":")) return null;
  const lastColon = value.lastIndexOf(":");
  const tail = value.slice(lastColon + 1);
  if (tail.includes(".")) {
    const octets = tail.split(".").map((part) => Number(part));
    if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
    const high = ((octets[0] << 8) | octets[1]).toString(16);
    const low = ((octets[2] << 8) | octets[3]).toString(16);
    value = `${value.slice(0, lastColon + 1)}${high}:${low}`;
  }
  const halves = value.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const tailParts = halves.length === 2 ? (halves[1] ? halves[1].split(":") : []) : [];
  if (halves.length === 1 && head.length !== 8) return null;
  const missing = 8 - head.length - tailParts.length;
  if (missing < 0 || (halves.length === 2 && missing < 1)) return null;
  const parts = [...head, ...new Array(halves.length === 2 ? missing : 0).fill("0"), ...tailParts];
  if (parts.length !== 8 || parts.some((part) => !/^[0-9a-f]{1,4}$/.test(part))) return null;
  return parts.map((part) => Number.parseInt(part, 16));
}

function isBlockedIpv6(raw) {
  const ip = raw.toLowerCase();
  if (ip === "::" || ip === "::1") return true;
  const hextets = ipv6Hextets(ip);
  if (!hextets) return true; // unparseable IPv6 literal: fail closed
  const [h0, h1, h2, h3, h4, h5, h6, h7] = hextets;
  const embedded = (high, low) => `${high >> 8}.${high & 0xff}.${low >> 8}.${low & 0xff}`;
  if (h0 === 0 && h1 === 0 && h2 === 0 && h3 === 0 && h4 === 0 && (h5 === 0xffff || h5 === 0)) return isBlockedIpv4(embedded(h6, h7));
  if (h0 === 0x2002) return isBlockedIpv4(embedded(h1, h2)); // 6to4
  if (h0 === 0x2001 && h1 === 0) return true; // Teredo
  if (h0 === 0x2001 && h1 === 0x0db8) return true; // documentation
  if (h0 === 0x0064 && h1 === 0xff9b) return true; // NAT64 + local-use NAT64
  if ((h0 & 0xfe00) === 0xfc00) return true; // fc00::/7
  if ((h0 & 0xffc0) === 0xfe80) return true; // fe80::/10
  if ((h0 & 0xff00) === 0xff00) return true; // multicast
  return false;
}

function isBlockedAddress(address) {
  const ip = address.replace(/^\[|\]$/g, "");
  const family = isIP(ip);
  if (family === 4) return isBlockedIpv4(ip);
  if (family === 6) return isBlockedIpv6(ip);
  return false;
}

function isBlockedHost(host) {
  const normalized = host.replace(/\.+$/, "").toLowerCase();
  if (!normalized) return true;
  if (PRIVATE_PATTERNS.some((pattern) => pattern.test(normalized))) return true;
  if (isBlockedAddress(normalized)) return true;
  if (isIP(normalized) === 0 && !normalized.includes(".")) return true; // single-label internal name
  return false;
}

function resolveHostAddresses(host) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error("URL_HOST_RESOLUTION_FAILED"));
    }, 3000);
    lookup(host, { all: true }, (error, addresses) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error || !addresses || addresses.length === 0) {
        reject(new Error("URL_HOST_RESOLUTION_FAILED"));
        return;
      }
      resolve(addresses.map((entry) => entry.address));
    });
  });
}

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

function tokenValid(req) {
  if (!TOKEN) return false;
  const auth = String(req.headers.authorization || "");
  if (!auth.toLowerCase().startsWith("bearer ")) return false;
  const supplied = auth.slice(7).trim();
  const left = Buffer.from(supplied);
  const right = Buffer.from(TOKEN);
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

function safeUrl(raw) {
  const parsed = new URL(raw);
  if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("URL_PROTOCOL_NOT_ALLOWED");
  if (parsed.username || parsed.password) throw new Error("URL_CREDENTIALS_NOT_ALLOWED");
  const host = parsed.hostname.replace(/^\[|\]$/g, "");
  if (!host || isBlockedHost(host)) throw new Error("URL_HOST_NOT_ALLOWED");
  return parsed.toString();
}

/**
 * Request-time target validation (B-06/B-07/B-08). Applied to every request the
 * browser issues - initial navigation, redirects, subresources, XHR/fetch and
 * WebSocket handshakes - through context.route() / context.routeWebSocket()
 * below. Fail-closed: any validation or DNS failure aborts the request.
 * Residual: the DNS lookup still precedes Chromium's own connect (DNS rebinding
 * TOCTOU is reduced to a much smaller window, not eliminated).
 */
async function assertRequestUrlAllowed(raw) {
  let parsed;
  try { parsed = new URL(raw); } catch { throw new Error("URL_INVALID"); }
  if (["data:", "blob:", "about:"].includes(parsed.protocol)) return;
  if (!["http:", "https:", "ws:", "wss:"].includes(parsed.protocol)) throw new Error("URL_PROTOCOL_NOT_ALLOWED");
  if (parsed.username || parsed.password) throw new Error("URL_CREDENTIALS_NOT_ALLOWED");
  const host = parsed.hostname.replace(/^\[|\]$/g, "");
  if (!host) throw new Error("URL_HOST_NOT_ALLOWED");
  if (isBlockedHost(host)) throw new Error("URL_HOST_NOT_ALLOWED");
  if (isIP(host) === 0) {
    const addresses = await resolveHostAddresses(host);
    if (addresses.some((address) => isBlockedAddress(address))) throw new Error("URL_HOST_NOT_ALLOWED");
  }
}

async function installRequestGuard(context) {
  await context.route("**/*", async (route) => {
    try {
      await assertRequestUrlAllowed(route.request().url());
    } catch {
      await route.abort("blockedbyclient").catch(() => null);
      return;
    }
    try { await route.continue(); } catch { /* page/context closed */ }
  });
  // WebSockets are not HTTP requests and bypass context.route. routeWebSocket
  // exists in Playwright >= 1.48: validate the handshake URL and only then let
  // the socket connect to the real server.
  if (typeof context.routeWebSocket === "function") {
    await context.routeWebSocket(/.*/, async (ws) => {
      try {
        await assertRequestUrlAllowed(ws.url());
      } catch {
        await ws.close({ code: 1008, reason: "BLOCKED_URL_TARGET" }).catch(() => null);
        return;
      }
      ws.connectToServer();
    });
  } else {
    console.error("[browser-runtime-host] context.routeWebSocket unavailable: WebSocket egress is not validated");
  }
}

let browser = null;
let browserError = null;
const sessions = new Map();

async function newSession(workspaceId, url) {
  // serviceWorkers blocked: a service worker could issue requests that bypass
  // context.route; acceptDownloads false: browser-initiated downloads are not
  // saved (B-10).
  const context = await browser.newContext({ serviceWorkers: "block", acceptDownloads: false });
  await installRequestGuard(context);
  const page = await context.newPage();
  const id = crypto.randomUUID();
  const tabs = new Map();
  const tabId = "tab-1";
  tabs.set(tabId, page);
  if (url) {
    const navUrl = safeUrl(url);
    await page.goto(navUrl, { waitUntil: "domcontentloaded", timeout: 15000 });
  }
  const record = { id, workspaceId, context, tabs, activeTabId: tabId, closed: false };
  sessions.set(id, record);
  return record;
}

async function tab(record, tabId) {
  const page = record.tabs.get(tabId);
  if (!page) throw new Error("TAB_NOT_FOUND");
  return page;
}

async function closeSession(id) {
  const record = sessions.get(id);
  if (!record) return;
  try { await record.context.close(); } catch {}
  sessions.delete(id);
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.url === "/status" && req.method === "GET") {
      return json(res, 200, { available: !!browser, mode: "external", endpoint: `http://${HOST}:${PORT}`, message: browser ? "Chromium Playwright host ready." : (browserError || "Chromium is not available."), setup: browser ? undefined : SETUP_HINT });
    }
    if (!tokenValid(req)) return json(res, 401, { error: "UNAUTHORIZED" });
  if (!browser) return json(res, 503, { error: "BROWSER_RUNTIME_UNAVAILABLE", message: browserError || "Chromium is not available.", setup: SETUP_HINT });
    const body = await new Promise((resolve, reject) => {
      let data = "";
      req.on("data", (chunk) => { data += chunk; });
      req.on("end", () => resolve(data ? JSON.parse(data) : {}));
      req.on("error", reject);
    });
    const url = new URL(req.url, `http://${HOST}:${PORT}`);

    const sessionMatch = url.pathname.match(/^\/sessions\/([^/]+)(.*)$/);
    if (req.url === "/sessions" && req.method === "POST") {
      const record = await newSession(body.workspaceId, body.url);
      return json(res, 200, { runtimeSessionId: record.id });
    }

    if (!sessionMatch) return json(res, 404, { error: "NOT_FOUND" });
    const sid = decodeURIComponent(sessionMatch[1]);
    const rest = sessionMatch[2] || "";
    const record = sessions.get(sid);
    if (!record) return json(res, 404, { error: "SESSION_NOT_FOUND" });

    if (rest === "" && req.method === "DELETE") {
      await closeSession(sid);
      return json(res, 200, { ok: true });
    }
    if (rest === "/navigate" && req.method === "POST") {
      const page = await tab(record, body.tabId);
      const target = safeUrl(body.url);
      await page.goto(target, { waitUntil: "domcontentloaded", timeout: 20000 });
      return json(res, 200, { url: page.url(), title: await page.title() });
    }
    if (rest === "/back" && req.method === "POST") {
      const page = await tab(record, body.tabId);
      await page.goBack({ waitUntil: "domcontentloaded", timeout: 15000 }).catch(() => null);
      return json(res, 200, { url: page.url(), title: await page.title() });
    }
    if (rest === "/forward" && req.method === "POST") {
      const page = await tab(record, body.tabId);
      await page.goForward({ waitUntil: "domcontentloaded", timeout: 15000 }).catch(() => null);
      return json(res, 200, { url: page.url(), title: await page.title() });
    }
    if (rest === "/reload" && req.method === "POST") {
      const page = await tab(record, body.tabId);
      await page.reload({ waitUntil: "domcontentloaded", timeout: 15000 });
      return json(res, 200, { url: page.url(), title: await page.title() });
    }
    if (rest === "/tabs" && req.method === "POST") {
      const out = await Promise.all(Array.from(record.tabs.entries()).map(async ([id, page]) => ({ id, url: page.url(), title: await page.title() })));
      return json(res, 200, { tabs: out });
    }
    if (rest === "/tabs/new" && req.method === "POST") {
      const page = await record.context.newPage();
      const tabId = `tab-${record.tabs.size + 1}`;
      record.tabs.set(tabId, page);
      if (body.url) {
        const target = safeUrl(body.url);
        await page.goto(target, { waitUntil: "domcontentloaded", timeout: 20000 });
      }
      await page.bringToFront().catch(() => null);
      return json(res, 200, { tab: { id: tabId, url: page.url(), title: await page.title() } });
    }
    if (rest === "/tabs/close" && req.method === "POST") {
      const page = await tab(record, body.tabId);
      await page.close().catch(() => null);
      record.tabs.delete(body.tabId);
      if (record.activeTabId === body.tabId) record.activeTabId = record.tabs.keys().next().value || record.activeTabId;
      return json(res, 200, { ok: true });
    }
    if (rest === "/read" && req.method === "POST") {
      const page = await tab(record, body.tabId);
      const text = await page.locator("body").innerText().catch(() => "");
      return json(res, 200, { title: await page.title(), url: page.url(), text: String(text).slice(0, 100000) });
    }
    if (rest === "/click" && req.method === "POST") {
      const page = await tab(record, body.tabId);
      await page.locator(body.selector).click({ timeout: 10000 });
      return json(res, 200, { ok: true });
    }
    if (rest === "/type" && req.method === "POST") {
      const page = await tab(record, body.tabId);
      await page.locator(body.selector).fill(String(body.text ?? ""), { timeout: 10000 });
      return json(res, 200, { ok: true });
    }
    if (rest === "/screenshot" && req.method === "POST") {
      const page = await tab(record, body.tabId);
      const buffer = await page.screenshot({ type: "png", fullPage: true });
      return json(res, 200, { mimeType: "image/png", base64: buffer.toString("base64") });
    }
    if (rest === "/wait" && req.method === "POST") {
      const page = await tab(record, body.tabId);
      if (typeof body.selector === "string" && body.selector) {
        await page.locator(body.selector).waitFor({ timeout: body.ms || 10000 });
      } else {
        await page.waitForTimeout(Math.min(Math.max(Number(body.ms || 500), 0), 30000));
      }
      return json(res, 200, { ok: true });
    }
    if (rest === "/download" && req.method === "POST") {
      const target = safeUrl(body.url);
      return json(res, 200, { fileName: new URL(target).pathname.split("/").pop() || "download", size: 0, approved: false });
    }
    if (rest === "/close" && req.method === "POST") {
      await closeSession(sid);
      return json(res, 200, { ok: true });
    }
    return json(res, 404, { error: "NOT_FOUND" });
  } catch (err) {
    return json(res, 400, { error: err instanceof Error ? err.message : String(err) });
  }
});

(async () => {
  try {
    browser = await chromium.launch({ headless: true, executablePath: EXECUTABLE_PATH || undefined, args: ["--no-sandbox"] });
    console.log(`ugc browser runtime host listening on http://${HOST}:${PORT}`);
  } catch (err) {
    browser = null;
    browserError = err instanceof Error ? err.message : String(err);
    console.error("Chromium konnte nicht gestartet werden:", browserError);
    console.error(SETUP_HINT);
  }
  server.listen(PORT, HOST, () => {
    console.log(`ugc browser runtime host listening on http://${HOST}:${PORT} (browser ${browser ? "available" : "unavailable"})`);
  });
})();

process.on("SIGINT", async () => { server.close(); if (browser) await browser.close(); process.exit(0); });
