import dns from 'node:dns/promises';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_REDIRECTS = 5;
const FETCH_TIMEOUT_MS = 12000;
const ASSET_TIMEOUT_MS = 5000;
const MAX_RESPONSE_BYTES = 8 * 1024 * 1024;
const MAX_INLINE_CSS_COUNT = 6;
const MAX_INLINE_CSS_BYTES = 384 * 1024;

function isPrivateIPv4(ip: string): boolean {
  const parts = ip.split('.').map((part) => Number(part));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true;
  if (a === 10) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 0 && parts[2] === 0) return true;
  if (a === 192 && b === 168) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateIP(rawIp: string): boolean {
  const ip = rawIp.toLowerCase().trim();
  const ipType = net.isIP(ip);
  if (ipType === 4) {
    return isPrivateIPv4(ip);
  }
  if (ipType === 6) {
    if (ip === '::' || ip === '::1') return true;
    if (ip.startsWith('fe80:') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb')) {
      return true;
    }
    if (ip.startsWith('fc') || ip.startsWith('fd')) {
      return true;
    }
    if (ip.startsWith('::ffff:')) {
      const mapped = ip.slice('::ffff:'.length);
      if (net.isIP(mapped) === 4) {
        return isPrivateIPv4(mapped);
      }
      const hexParts = mapped.split(':');
      if (hexParts.length === 2) {
        const hi = Number.parseInt(hexParts[0], 16);
        const lo = Number.parseInt(hexParts[1], 16);
        if (Number.isFinite(hi) && Number.isFinite(lo)) {
          const v4 = `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
          return isPrivateIPv4(v4);
        }
      }
      return true;
    }
    return false;
  }
  return true;
}

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/\.+$/, '');
  if (!lower) return true;
  return (
    lower === 'localhost' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === 'metadata.google.internal' ||
    lower === 'metadata'
  );
}

async function validatePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid URL format.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only HTTP and HTTPS addresses are supported.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('Embedded credentials in URLs are not allowed.');
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, '');
  if (isBlockedHostname(hostname)) {
    throw new Error('Access to local or internal network hosts is blocked.');
  }

  if (net.isIP(hostname) !== 0) {
    if (isPrivateIP(hostname)) {
      throw new Error('Access to private or reserved IP ranges is blocked.');
    }
    return parsed;
  }

  const records = await dns.lookup(hostname, { all: true });
  if (!records || records.length === 0) {
    throw new Error('Could not resolve target hostname.');
  }

  for (const record of records) {
    if (isPrivateIP(record.address)) {
      throw new Error('Resolved destination points to a private network address.');
    }
  }

  return parsed;
}

function encodeAssetToken(targetUrl: string): string {
  return Buffer.from(targetUrl, 'utf-8').toString('base64url');
}

function decodeAssetToken(token: string): string {
  return Buffer.from(token, 'base64url').toString('utf-8');
}

function toAssetUrl(resolvedUrl: string, proxyOrigin: string): string {
  const prefix = proxyOrigin ? `${proxyOrigin}` : '';
  return `${prefix}/api/asset?t=${encodeAssetToken(resolvedUrl)}`;
}

function toNavUrl(resolvedUrl: string, proxyOrigin: string): string {
  const prefix = proxyOrigin ? `${proxyOrigin}` : '';
  return `${prefix}/api/proxy?url=${encodeURIComponent(resolvedUrl)}`;
}

function decodeHtmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/gi, '&')
    .replace(/&#38;/g, '&')
    .replace(/&#x26;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

function resolveMaybeUrl(raw: string, baseUrl: string): string | null {
  const trimmed = decodeHtmlEntities(raw).trim();
  if (
    !trimmed ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('tel:') ||
    trimmed.startsWith('javascript:') ||
    trimmed.includes('/api/proxy?') ||
    trimmed.includes('/api/asset?')
  ) {
    return null;
  }
  try {
    const resolved = new URL(trimmed, baseUrl);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') {
      return null;
    }
    return resolved.toString();
  } catch {
    return null;
  }
}

function rewriteCssUrls(css: string, baseUrl: string, proxyOrigin: string): string {
  let updated = css.replace(
    /url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi,
    (match, quote: string, target: string) => {
      const resolved = resolveMaybeUrl(target, baseUrl);
      if (!resolved) return match;
      const q = quote || '"';
      return `url(${q}${toAssetUrl(resolved, proxyOrigin)}${q})`;
    }
  );

  updated = updated.replace(
    /@import\s+(['"])([^'"]+)\1/gi,
    (match, quote: string, target: string) => {
      const resolved = resolveMaybeUrl(target, baseUrl);
      if (!resolved) return match;
      return `@import ${quote}${toAssetUrl(resolved, proxyOrigin)}${quote}`;
    }
  );

  return updated;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildErrorPage(title: string, detail: string, targetUrl: string): string {
  const safeTitle = escapeHtml(title);
  const safeDetail = escapeHtml(detail);
  const safeUrl = escapeHtml(targetUrl);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #0B0F17;
      color: #E2E8F0;
      font-family: system-ui, -apple-system, sans-serif;
      padding: 24px;
      box-sizing: border-box;
    }
    .panel {
      max-width: 520px;
      width: 100%;
      background: #121824;
      border: 1px solid #1F2937;
      border-radius: 12px;
      padding: 28px;
    }
    h1 { font-size: 18px; margin: 0 0 8px; color: #F8FAFC; }
    p { font-size: 14px; line-height: 1.6; color: #94A3B8; margin: 0 0 16px; }
    code {
      display: block;
      font-family: ui-monospace, monospace;
      font-size: 12px;
      background: #0B0F17;
      border: 1px solid #1E293B;
      border-radius: 8px;
      padding: 10px 12px;
      color: #93C5FD;
      word-break: break-all;
      margin-bottom: 18px;
    }
    .actions { display: flex; gap: 10px; flex-wrap: wrap; }
    a, button {
      display: inline-flex;
      align-items: center;
      padding: 8px 14px;
      border-radius: 8px;
      font-size: 13px;
      font-weight: 500;
      text-decoration: none;
      cursor: pointer;
      border: 1px solid #334155;
      background: #1E293B;
      color: #F8FAFC;
    }
    .primary {
      background: #2563EB;
      border-color: #2563EB;
      color: #FFFFFF;
    }
  </style>
</head>
<body>
  <div class="panel">
    <h1>${safeTitle}</h1>
    <p>${safeDetail}</p>
    <code>${safeUrl}</code>
    <div class="actions">
      <button class="primary" onclick="window.parent.postMessage({type:'wayfinder:navigate',url:${JSON.stringify(targetUrl)}},'*')">Retry Request</button>
      <button onclick="window.parent.postMessage({type:'wayfinder:navigate',url:'https://en.wikipedia.org/wiki/Main_Page'},'*')">Open Wikipedia</button>
      <button onclick="window.parent.postMessage({type:'wayfinder:navigate',url:'https://html.duckduckgo.com/html/'},'*')">Open DuckDuckGo</button>
    </div>
  </div>
</body>
</html>`;
}

async function fetchWithValidatedRedirects(
  initialUrl: string,
  timeoutMs = FETCH_TIMEOUT_MS,
  method: 'GET' | 'POST' = 'GET',
  bodyParams?: Record<string, string>
): Promise<{
  response: globalThis.Response;
  finalUrl: string;
}> {
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const validated = await validatePublicUrl(currentUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const headers: Record<string, string> = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept:
        'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
    };

    const init: RequestInit = {
      method: hop === 0 ? method : 'GET',
      redirect: 'manual',
      signal: controller.signal,
      headers,
    };

    if (hop === 0 && method === 'POST' && bodyParams) {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      init.body = new URLSearchParams(bodyParams).toString();
    }

    let res: globalThis.Response;
    try {
      res = await fetch(validated.toString(), init);
    } finally {
      clearTimeout(timer);
    }

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) {
        return { response: res, finalUrl: validated.toString() };
      }
      currentUrl = new URL(location, validated.toString()).toString();
      continue;
    }

    return { response: res, finalUrl: validated.toString() };
  }

  throw new Error('Too many redirects from destination server.');
}

async function readResponseBufferCapped(
  res: globalThis.Response,
  maxBytes = MAX_RESPONSE_BYTES
): Promise<Buffer> {
  const declaredLength = Number(res.headers.get('content-length') || '0');
  if (declaredLength > maxBytes) {
    throw new Error('Target resource exceeds proxy transfer limit.');
  }

  const reader = res.body?.getReader();
  if (!reader) {
    const ab = await res.arrayBuffer();
    if (ab.byteLength > maxBytes) {
      throw new Error('Target resource exceeds proxy transfer limit.');
    }
    return Buffer.from(ab);
  }

  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error('Target resource exceeds proxy transfer limit.');
      }
      chunks.push(value);
    }
  }
  return Buffer.concat(chunks);
}

function rewriteOpeningTagAttributes(
  tag: string,
  finalUrl: string,
  proxyOrigin: string
): string {
  let updated = tag.replace(
    /\b(href|src|action|poster|data-src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
    (match, attr: string, dq: string | undefined, sq: string | undefined, uq: string | undefined) => {
      const rawValue = dq ?? sq ?? uq ?? '';
      const resolved = resolveMaybeUrl(rawValue, finalUrl);
      if (!resolved) return match;
      const lowerAttr = attr.toLowerCase();
      // Keep navigation links as decoded target URLs in data-wf-href or rewrite for asset vs nav
      if (lowerAttr === 'href' && /^<a\b/i.test(tag)) {
        return `${attr}="${toNavUrl(resolved, proxyOrigin)}"`;
      }
      if (lowerAttr === 'action') {
        return `${attr}="${toNavUrl(resolved, proxyOrigin)}"`;
      }
      return `${attr}="${toAssetUrl(resolved, proxyOrigin)}"`;
    }
  );

  updated = updated.replace(
    /\bsrcset\s*=\s*(?:"([^"]*)"|'([^']*)')/gi,
    (match, dq: string | undefined, sq: string | undefined) => {
      const rawValue = dq ?? sq ?? '';
      if (!rawValue.trim()) return match;
      const rewritten = rawValue
        .split(',')
        .map((entry) => {
          const parts = entry.trim().split(/\s+/);
          if (parts.length === 0 || !parts[0]) return entry;
          const resolved = resolveMaybeUrl(parts[0], finalUrl);
          if (!resolved) return entry;
          parts[0] = toAssetUrl(resolved, proxyOrigin);
          return parts.join(' ');
        })
        .join(', ');
      return `srcset="${rewritten}"`;
    }
  );

  return updated;
}

async function inlineTopStylesheets(
  html: string,
  finalUrl: string,
  proxyOrigin: string
): Promise<string> {
  const linkTags: Array<{ fullMatch: string; href: string }> = [];
  const linkRegex = /<link\b[^>]*>/gi;
  let m: RegExpExecArray | null;

  while ((m = linkRegex.exec(html)) !== null) {
    const tag = m[0];
    if (!/\brel\s*=\s*(?:"[^"]*\bstylesheet\b[^"]*"|'[^']*\bstylesheet\b[^']*'|stylesheet\b)/i.test(tag)) {
      continue;
    }
    const hrefMatch = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag);
    if (!hrefMatch) continue;
    const rawHref = hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3] ?? '';
    const resolved = resolveMaybeUrl(rawHref, finalUrl);
    if (resolved) {
      linkTags.push({ fullMatch: tag, href: resolved });
    }
    if (linkTags.length >= MAX_INLINE_CSS_COUNT) break;
  }

  if (linkTags.length === 0) return html;

  const fetchedStyles = await Promise.all(
    linkTags.map(async (item) => {
      try {
        const { response, finalUrl: cssFinalUrl } = await fetchWithValidatedRedirects(
          item.href,
          ASSET_TIMEOUT_MS
        );
        if (!response.ok) return null;
        const buf = await readResponseBufferCapped(response, MAX_INLINE_CSS_BYTES);
        const css = rewriteCssUrls(buf.toString('utf-8'), cssFinalUrl, proxyOrigin);
        // Prevent </style> injection inside CSS text
        const safeCss = css.replace(/<\/style/gi, '<\\/style');
        return { fullMatch: item.fullMatch, styleTag: `<style>${safeCss}</style>` };
      } catch {
        return null;
      }
    })
  );

  let updated = html;
  for (const entry of fetchedStyles) {
    if (entry) {
      updated = updated.replace(entry.fullMatch, entry.styleTag);
    }
  }
  return updated;
}

async function rewriteHtmlDocument(
  html: string,
  finalUrl: string,
  proxyOrigin: string
): Promise<{ html: string; title: string }> {
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  const extractedTitle = titleMatch
    ? decodeHtmlEntities(titleMatch[1].replace(/\s+/g, ' ').trim())
    : '';

  // Strip meta CSP, X-Frame-Options, refresh, and <base> tags
  let output = html
    .replace(
      /<meta\b[^>]*http-equiv\s*=\s*(['"]?)(Content-Security-Policy|X-Frame-Options|Refresh)\1[^>]*>/gi,
      ''
    )
    .replace(/<base\b[^>]*>/gi, '');

  // Inline main stylesheets server-side so styling loads cleanly inside isolated srcdoc frames
  output = await inlineTopStylesheets(output, finalUrl, proxyOrigin);

  // Rewrite attributes ONLY inside actual HTML tags, skipping <script> and <style> block contents
  output = output.replace(
    /(<script\b[^>]*>[\s\S]*?<\/script>)|(<style\b[^>]*>)([\s\S]*?)(<\/style>)|(<[a-zA-Z][^>]*>)/gi,
    (
      match,
      scriptBlock: string | undefined,
      styleOpen: string | undefined,
      styleBody: string | undefined,
      styleClose: string | undefined,
      htmlTag: string | undefined
    ) => {
      if (scriptBlock) {
        // Rewrite <script src="..."> opening tag only, keep JS body untouched
        return scriptBlock.replace(/^<script\b[^>]*>/i, (open) =>
          rewriteOpeningTagAttributes(open, finalUrl, proxyOrigin)
        );
      }
      if (styleOpen && styleClose) {
        return `${styleOpen}${rewriteCssUrls(styleBody ?? '', finalUrl, proxyOrigin)}${styleClose}`;
      }
      if (htmlTag) {
        return rewriteOpeningTagAttributes(htmlTag, finalUrl, proxyOrigin);
      }
      return match;
    }
  );

  const safeFinalUrlJson = JSON.stringify(finalUrl).replace(/</g, '\\u003c');
  const safeOriginJson = JSON.stringify(proxyOrigin).replace(/</g, '\\u003c');
  const bridgeScript = `
<script>
(function () {
  var BASE_URL = ${safeFinalUrlJson};
  var PROXY_ORIGIN = ${safeOriginJson};

  function resolveOriginUrl(raw) {
    if (!raw || typeof raw !== 'string') return null;
    var trimmed = raw.trim();
    if (!trimmed || trimmed.charAt(0) === '#') return null;
    if (trimmed.indexOf('/api/proxy?url=') !== -1) {
      var idx = trimmed.indexOf('/api/proxy?url=');
      try {
        return decodeURIComponent(trimmed.slice(idx + '/api/proxy?url='.length).split('&')[0]);
      } catch (e) {}
    }
    if (trimmed.indexOf('/api/asset?t=') !== -1) {
      return null;
    }
    if (
      trimmed.indexOf('javascript:') === 0 ||
      trimmed.indexOf('mailto:') === 0 ||
      trimmed.indexOf('tel:') === 0 ||
      trimmed.indexOf('data:') === 0 ||
      trimmed.indexOf('blob:') === 0
    ) {
      return null;
    }
    try {
      var abs = new URL(trimmed, BASE_URL);
      if (abs.protocol === 'http:' || abs.protocol === 'https:') {
        return abs.toString();
      }
    } catch (e) {}
    return null;
  }

  function toAssetEndpoint(targetUrl) {
    try {
      var bytes = new TextEncoder().encode(targetUrl);
      var bin = '';
      for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      var b64 = btoa(bin).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');
      return PROXY_ORIGIN + '/api/asset?t=' + b64;
    } catch (e) {
      return targetUrl;
    }
  }

  function notifyLoaded() {
    try {
      window.parent.postMessage({
        type: 'wayfinder:nav',
        url: BASE_URL,
        title: document.title || BASE_URL
      }, '*');
    } catch (e) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', notifyLoaded);
  } else {
    notifyLoaded();
  }

  document.addEventListener('click', function (ev) {
    var el = ev.target;
    while (el && el.tagName !== 'A') {
      el = el.parentElement;
    }
    if (!el) return;
    var href = el.getAttribute('href');
    if (!href || href.charAt(0) === '#') return;
    var targetUrl = resolveOriginUrl(href);
    if (!targetUrl) return;
    ev.preventDefault();
    ev.stopPropagation();
    window.parent.postMessage({ type: 'wayfinder:navigate', url: targetUrl }, '*');
  }, true);

  document.addEventListener('submit', function (ev) {
    var form = ev.target;
    if (!form || form.tagName !== 'FORM') return;
    var rawAction = form.getAttribute('action') || BASE_URL;
    var actionTarget = resolveOriginUrl(rawAction) || BASE_URL;
    var method = (form.getAttribute('method') || 'GET').toUpperCase();
    ev.preventDefault();
    ev.stopPropagation();

    try {
      var actionUrl = new URL(actionTarget, BASE_URL);
      var formData = new FormData(form);
      if (method === 'POST') {
        var params = {};
        formData.forEach(function (val, key) {
          if (typeof val === 'string') params[key] = val;
        });
        window.parent.postMessage({
          type: 'wayfinder:submit',
          url: actionUrl.toString(),
          method: 'POST',
          params: params
        }, '*');
      } else {
        formData.forEach(function (val, key) {
          if (typeof val === 'string') {
            actionUrl.searchParams.set(key, val);
          }
        });
        window.parent.postMessage({
          type: 'wayfinder:navigate',
          url: actionUrl.toString()
        }, '*');
      }
    } catch (e) {}
  }, true);

  window.open = function (url) {
    var targetUrl = resolveOriginUrl(url);
    if (targetUrl) {
      window.parent.postMessage({ type: 'wayfinder:navigate', url: targetUrl }, '*');
    }
    return window;
  };

  if (typeof window.fetch === 'function') {
    var origFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      try {
        var reqUrl = typeof input === 'string' ? input : (input && input.url ? input.url : '');
        var resolved = resolveOriginUrl(reqUrl);
        if (resolved) {
          return origFetch(toAssetEndpoint(resolved), init);
        }
      } catch (e) {}
      return origFetch(input, init);
    };
  }
})();
</script>`;

  if (/<head\b[^>]*>/i.test(output)) {
    output = output.replace(/<head\b[^>]*>/i, (match) => `${match}${bridgeScript}`);
  } else {
    output = `${bridgeScript}${output}`;
  }

  return { html: output, title: extractedTitle };
}

function getSafeProxyOrigin(req: Request): string {
  const bodyOrigin =
    req.body && typeof req.body === 'object' && typeof req.body.clientOrigin === 'string'
      ? req.body.clientOrigin.trim()
      : '';
  const candidate = bodyOrigin || (typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '');
  if (candidate) {
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin;
      }
    } catch {
      // Ignore invalid origin
    }
  }
  const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host');
  if (host) {
    return `${proto}://${host}`;
  }
  return '';
}

async function handleProxyFetch(
  rawUrl: string,
  proxyOrigin: string,
  method: 'GET' | 'POST' = 'GET',
  bodyParams?: Record<string, string>
): Promise<{
  status: number;
  contentType: string;
  html?: string;
  title?: string;
  finalUrl: string;
  buffer?: Buffer;
}> {
  const normalizedInput = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
  const { response: upstream, finalUrl } = await fetchWithValidatedRedirects(
    normalizedInput,
    FETCH_TIMEOUT_MS,
    method,
    bodyParams
  );
  const contentType = (upstream.headers.get('content-type') || 'application/octet-stream').toLowerCase();
  const bodyBuffer = await readResponseBufferCapped(upstream);

  if (contentType.includes('text/html') || contentType.includes('application/xhtml+xml')) {
    const htmlText = bodyBuffer.toString('utf-8');
    const { html: rewrittenHtml, title } = await rewriteHtmlDocument(
      htmlText,
      finalUrl,
      proxyOrigin
    );
    return {
      status: upstream.status,
      contentType: 'text/html; charset=utf-8',
      html: rewrittenHtml,
      title: title || finalUrl,
      finalUrl,
    };
  }

  if (contentType.includes('text/css')) {
    const cssText = rewriteCssUrls(bodyBuffer.toString('utf-8'), finalUrl, proxyOrigin);
    return {
      status: upstream.status,
      contentType: 'text/css; charset=utf-8',
      buffer: Buffer.from(cssText, 'utf-8'),
      finalUrl,
    };
  }

  return {
    status: upstream.status,
    contentType,
    buffer: bodyBuffer,
    finalUrl,
  };
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);

  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  // Primary POST proxy endpoint (keeps destination URLs out of query strings & works seamlessly with srcDoc)
  app.post('/api/proxy', async (req: Request, res: Response) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    if (!rawUrl) {
      res.status(400).json({
        ok: false,
        error: 'Provide an http or https address to browse.',
        html: buildErrorPage('Missing URL', 'Provide an http or https address to load via the proxy.', ''),
      });
      return;
    }

    const proxyOrigin = getSafeProxyOrigin(req);
    const reqMethod = req.body?.method === 'POST' ? 'POST' : 'GET';
    const rawParams =
      req.body?.params && typeof req.body.params === 'object' ? req.body.params : undefined;
    const bodyParams: Record<string, string> | undefined = rawParams
      ? Object.fromEntries(
          Object.entries(rawParams).filter(
            (pair): pair is [string, string] => typeof pair[1] === 'string'
          )
        )
      : undefined;

    try {
      const result = await handleProxyFetch(rawUrl, proxyOrigin, reqMethod, bodyParams);
      if (result.html !== undefined) {
        res.json({
          ok: true,
          status: result.status,
          finalUrl: result.finalUrl,
          title: result.title || result.finalUrl,
          html: result.html,
        });
        return;
      }

      if (result.contentType.startsWith('image/') && result.buffer) {
        const dataUri = `data:${result.contentType.split(';')[0]};base64,${result.buffer.toString('base64')}`;
        res.json({
          ok: true,
          status: result.status,
          finalUrl: result.finalUrl,
          title: result.finalUrl,
          html: `<!doctype html><html><body style="margin:0;background:#0B0F17;display:flex;align-items:center;justify-content:center;min-height:100vh;"><img src="${dataUri}" style="max-width:100%;max-height:100vh;object-fit:contain;" /></body></html>`,
        });
        return;
      }

      const textPreview = result.buffer ? escapeHtml(result.buffer.toString('utf-8')) : '';
      res.json({
        ok: true,
        status: result.status,
        finalUrl: result.finalUrl,
        title: result.finalUrl,
        html: `<!doctype html><html><body style="margin:0;padding:20px;background:#0B0F17;color:#E2E8F0;font-family:ui-monospace,monospace;font-size:13px;white-space:pre-wrap;word-break:break-word;">${textPreview}</body></html>`,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to reach destination host.';
      res.status(200).json({
        ok: false,
        status: 502,
        finalUrl: rawUrl,
        title: 'Destination Unreachable',
        error: message,
        html: buildErrorPage('Destination Unreachable', message, rawUrl),
      });
    }
  });

  // Base64URL-encoded asset proxy endpoint (no http:// or %2F in query params)
  app.get('/api/asset', async (req: Request, res: Response) => {
    const token = typeof req.query.t === 'string' ? req.query.t.trim() : '';
    if (!token) {
      res.status(400).send('Missing asset token');
      return;
    }

    let decodedUrl = '';
    try {
      decodedUrl = decodeAssetToken(token);
      if (!/^https?:\/\//i.test(decodedUrl)) {
        res.status(400).send('Invalid asset target');
        return;
      }
    } catch {
      res.status(400).send('Malformed asset token');
      return;
    }

    const proxyOrigin = getSafeProxyOrigin(req);

    try {
      const result = await handleProxyFetch(decodedUrl, proxyOrigin);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');

      if (result.html !== undefined) {
        res.status(result.status).type('text/html; charset=utf-8').send(result.html);
        return;
      }
      res.status(result.status).type(result.contentType).send(result.buffer ?? Buffer.alloc(0));
    } catch {
      res.status(502).send('Asset unavailable');
    }
  });

  // Direct GET proxy fallback
  app.get('/api/proxy', async (req: Request, res: Response) => {
    const rawParam = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawParam) {
      res
        .status(400)
        .type('text/html')
        .send(buildErrorPage('Missing URL', 'Provide an http or https address to load via the proxy.', ''));
      return;
    }

    const proxyOrigin = getSafeProxyOrigin(req);
    try {
      const result = await handleProxyFetch(rawParam, proxyOrigin);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Access-Control-Allow-Origin', '*');

      if (result.html !== undefined) {
        res.status(result.status).type('text/html; charset=utf-8').send(result.html);
        return;
      }
      res.status(result.status).type(result.contentType).send(result.buffer ?? Buffer.alloc(0));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to reach destination host.';
      res
        .status(502)
        .type('text/html; charset=utf-8')
        .send(buildErrorPage('Destination Unreachable', message, rawParam));
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Wayfinder server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
