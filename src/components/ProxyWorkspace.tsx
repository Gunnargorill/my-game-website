import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  Check,
  Globe,
  Home,
  Maximize2,
  Minimize2,
  RotateCw,
  Search,
  Trash2,
} from 'lucide-react';
import { QUICK_PROXY_LINKS } from '../data/catalog';
import type { BookmarkItem } from '../types/portal';
import { clearProxyHistory, loadProxyHistory, pushProxyHistory } from '../utils/storage';

interface ProxyWorkspaceProps {
  pendingUrl: string | null;
  onConsumePendingUrl: () => void;
  bookmarks: BookmarkItem[];
  onAddBookmark: (label: string, url: string) => void;
  onQuickOpenGames: () => void;
}

function normalizeAddressInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  if (!trimmed.includes(' ') && /^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return `https://html.duckduckgo.com/html/?q=${encodeURIComponent(trimmed)}`;
}

export function ProxyWorkspace({
  pendingUrl,
  onConsumePendingUrl,
  bookmarks,
  onAddBookmark,
  onQuickOpenGames,
}: ProxyWorkspaceProps) {
  const [addressInput, setAddressInput] = useState('');
  const [historyState, setHistoryState] = useState<{ stack: string[]; index: number }>({
    stack: [],
    index: -1,
  });
  const [recentUrls, setRecentUrls] = useState<string[]>(() => loadProxyHistory());
  const [pageTitle, setPageTitle] = useState('');
  const [renderedHtml, setRenderedHtml] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [validationError, setValidationError] = useState('');

  const abortRef = useRef<AbortController | null>(null);
  const activeUrl =
    historyState.index >= 0 ? historyState.stack[historyState.index] ?? null : null;

  const fetchProxiedPage = useCallback(
    async (
      targetUrl: string,
      options?: {
        pushHistory?: boolean;
        method?: 'GET' | 'POST';
        params?: Record<string, string>;
      }
    ) => {
      const normalized = normalizeAddressInput(targetUrl);
      if (!normalized) return;

      try {
        const parsed = new URL(normalized);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          setValidationError('Enter a valid web address starting with http:// or https://.');
          return;
        }
      } catch {
        setValidationError('Enter a valid web address or search query.');
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setValidationError('');
      setAddressInput(normalized);
      setIsLoading(true);

      if (options?.pushHistory !== false) {
        setHistoryState((prev) => {
          const nextStack = [...prev.stack.slice(0, prev.index + 1), normalized];
          return { stack: nextStack, index: nextStack.length - 1 };
        });
      }
      setRecentUrls(pushProxyHistory(normalized));

      try {
        const res = await fetch('/api/proxy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            url: normalized,
            method: options?.method ?? 'GET',
            params: options?.params,
            clientOrigin: window.location.origin,
          }),
        });

        const contentType = (res.headers.get('content-type') || '').toLowerCase();
        if (res.ok && contentType.includes('application/json')) {
          const payload = await res.json();
          if (controller.signal.aborted) return;

          if (typeof payload.finalUrl === 'string' && payload.finalUrl) {
            setAddressInput(payload.finalUrl);
          }
          if (typeof payload.title === 'string' && payload.title) {
            setPageTitle(payload.title);
          } else {
            setPageTitle(normalized);
          }
          if (typeof payload.html === 'string') {
            setRenderedHtml(payload.html);
          }
          return;
        }

        // Static host fallback (e.g. GitHub Pages without Node backend)
        const relayRes = await fetch(
          `https://api.allorigins.win/get?url=${encodeURIComponent(normalized)}`,
          { signal: controller.signal }
        );
        if (!relayRes.ok) {
          throw new Error('Static proxy relay unavailable.');
        }
        const relayData = await relayRes.json();
        if (controller.signal.aborted) return;

        const rawHtml = typeof relayData?.contents === 'string' ? relayData.contents : '';
        const finalRelayUrl =
          typeof relayData?.status?.url === 'string' && relayData.status.url
            ? relayData.status.url
            : normalized;

        const bridgeSnippet = `<base href="${finalRelayUrl.replace(/"/g, '&quot;')}" /><script>(function(){document.addEventListener('click',function(e){var a=e.target;while(a&&a.tagName!=='A')a=a.parentElement;if(!a)return;var h=a.getAttribute('href');if(!h||h.charAt(0)==='#'||h.indexOf('javascript:')===0)return;e.preventDefault();try{var u=new URL(h,${JSON.stringify(finalRelayUrl)});if(u.protocol==='http:'||u.protocol==='https:')window.parent.postMessage({type:'wayfinder:navigate',url:u.toString()},'*');}catch(err){}},true);})();</script>`;
        const hydrated = /<head\b[^>]*>/i.test(rawHtml)
          ? rawHtml.replace(/<head\b[^>]*>/i, (m: string) => `${m}${bridgeSnippet}`)
          : `${bridgeSnippet}${rawHtml}`;

        setAddressInput(finalRelayUrl);
        setPageTitle(finalRelayUrl);
        setRenderedHtml(hydrated);
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        setRenderedHtml(
          `<!doctype html><html><body style="margin:0;padding:32px;background:#0B0F17;color:#E2E8F0;font-family:system-ui,sans-serif;"><h2 style="margin:0 0 8px;">Unable to load page</h2><p style="color:#94A3B8;font-size:14px;">The proxy request could not be completed. Check the URL and try again.</p></body></html>`
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (pendingUrl) {
      fetchProxiedPage(pendingUrl, { pushHistory: true });
      onConsumePendingUrl();
    }
  }, [fetchProxiedPage, onConsumePendingUrl, pendingUrl]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'wayfinder:nav') {
        if (typeof data.url === 'string') {
          try {
            const parsed = new URL(data.url);
            if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
              setAddressInput(data.url);
            }
          } catch {
            // Ignore malformed URL
          }
        }
        if (typeof data.title === 'string' && data.title.trim()) {
          setPageTitle(data.title.trim());
        }
        setIsLoading(false);
      } else if (data.type === 'wayfinder:navigate' && typeof data.url === 'string') {
        fetchProxiedPage(data.url, { pushHistory: true });
      } else if (data.type === 'wayfinder:submit' && typeof data.url === 'string') {
        fetchProxiedPage(data.url, {
          pushHistory: true,
          method: 'POST',
          params: data.params && typeof data.params === 'object' ? data.params : undefined,
        });
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [fetchProxiedPage]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchProxiedPage(addressInput, { pushHistory: true });
  };

  const handleBack = () => {
    if (historyState.index <= 0) return;
    const nextIdx = historyState.index - 1;
    const targetUrl = historyState.stack[nextIdx];
    setHistoryState((prev) => ({ ...prev, index: nextIdx }));
    if (targetUrl) fetchProxiedPage(targetUrl, { pushHistory: false });
  };

  const handleForward = () => {
    if (historyState.index < 0 || historyState.index >= historyState.stack.length - 1) return;
    const nextIdx = historyState.index + 1;
    const targetUrl = historyState.stack[nextIdx];
    setHistoryState((prev) => ({ ...prev, index: nextIdx }));
    if (targetUrl) fetchProxiedPage(targetUrl, { pushHistory: false });
  };

  const handleHome = () => {
    abortRef.current?.abort();
    setHistoryState({ stack: [], index: -1 });
    setAddressInput('');
    setPageTitle('');
    setRenderedHtml('');
    setIsLoading(false);
    setExpanded(false);
  };

  const handleSaveCurrentBookmark = () => {
    const target = addressInput.trim() || activeUrl;
    if (!target) return;
    let label = pageTitle;
    if (!label) {
      try {
        label = new URL(target).hostname.replace(/^www\./, '');
      } catch {
        label = 'Saved Site';
      }
    }
    onAddBookmark(label, target);
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 1600);
  };

  return (
    <section className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-8">
      {/* Browser Bar */}
      <div className="bg-[#121824] border border-slate-800 rounded-xl p-3 sm:p-4">
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleBack}
              disabled={historyState.index <= 0}
              aria-label="Back"
              className="p-2.5 rounded-lg border border-slate-800 bg-[#0B0F17] text-slate-300 hover:text-white hover:border-slate-700 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleForward}
              disabled={historyState.index < 0 || historyState.index >= historyState.stack.length - 1}
              aria-label="Forward"
              className="p-2.5 rounded-lg border border-slate-800 bg-[#0B0F17] text-slate-300 hover:text-white hover:border-slate-700 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (activeUrl) {
                  fetchProxiedPage(activeUrl, { pushHistory: false });
                }
              }}
              disabled={!activeUrl}
              aria-label="Reload page"
              className="p-2.5 rounded-lg border border-slate-800 bg-[#0B0F17] text-slate-300 hover:text-white hover:border-slate-700 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
            >
              <RotateCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleHome}
              disabled={!activeUrl}
              aria-label="Proxy start page"
              className="p-2.5 rounded-lg border border-slate-800 bg-[#0B0F17] text-slate-300 hover:text-white hover:border-slate-700 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
            >
              <Home className="w-4 h-4" />
            </button>
          </div>

          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={addressInput}
              onChange={(e) => setAddressInput(e.target.value)}
              placeholder="Enter any website URL (e.g. wikipedia.org) or search DuckDuckGo..."
              aria-label="Destination URL or search query"
              className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#0B0F17] border border-slate-800 text-sm font-mono text-slate-100 placeholder:text-slate-500 placeholder:font-sans focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="submit"
              className="px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              Browse
            </button>
            {activeUrl && (
              <>
                <button
                  type="button"
                  onClick={handleSaveCurrentBookmark}
                  aria-label="Bookmark current page"
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-sm font-medium transition-colors whitespace-nowrap shrink-0"
                >
                  {justSaved ? (
                    <Check className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <BookmarkPlus className="w-4 h-4" />
                  )}
                  <span className="hidden md:inline">{justSaved ? 'Saved' : 'Save'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setExpanded((e) => !e)}
                  aria-label={expanded ? 'Exit expanded view' : 'Expand proxy viewport'}
                  className="p-2.5 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 transition-colors"
                >
                  {expanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
              </>
            )}
          </div>
        </form>

        {validationError && (
          <p className="mt-2.5 text-xs text-rose-400">{validationError}</p>
        )}
      </div>

      {/* Active Proxied Viewport or Launchpad */}
      {activeUrl ? (
        <div
          className={`mt-4 bg-[#121824] border border-slate-800 rounded-xl overflow-hidden flex flex-col ${
            expanded ? 'fixed inset-4 z-40 mt-0 shadow-2xl' : 'h-[72vh] min-h-[520px]'
          }`}
        >
          <div className="flex items-center justify-between gap-4 px-4 py-2.5 bg-[#0E1420] border-b border-slate-800">
            <div className="flex items-center gap-2 min-w-0">
              <Globe className="w-4 h-4 text-blue-400 shrink-0" />
              <span className="text-xs font-medium text-slate-200 truncate">
                {pageTitle || activeUrl}
              </span>
            </div>
            <div className="flex items-center gap-3 shrink-0 text-xs text-slate-400">
              <span>{isLoading ? 'Fetching via proxy...' : 'Proxied session'}</span>
              {expanded && (
                <button
                  type="button"
                  onClick={() => setExpanded(false)}
                  className="px-2.5 py-1 rounded-md border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 transition-colors"
                >
                  Close Full View
                </button>
              )}
            </div>
          </div>

          <iframe
            srcDoc={
              renderedHtml ||
              '<!doctype html><html><body style="margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#0B0F17;color:#94A3B8;font-family:system-ui,sans-serif;font-size:14px;">Loading page...</body></html>'
            }
            title={pageTitle || 'Proxied Webpage'}
            sandbox="allow-scripts allow-forms"
            className="w-full flex-1 bg-white border-0"
          />
        </div>
      ) : (
        <div className="mt-8 space-y-10">
          {/* Hero Editorial Header */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-slate-800/80">
            <div className="max-w-2xl">
              <h1 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-slate-50 [text-wrap:balance]">
                Browse open web resources without network walls
              </h1>
              <p className="mt-3 text-base text-slate-400 leading-relaxed">
                Enter any web address or search query above to fetch pages through the server relay,
                or launch instant offline-ready HTML5 games in the arcade.
              </p>
            </div>
            <button
              type="button"
              onClick={onQuickOpenGames}
              className="px-5 py-2.5 rounded-lg border border-slate-700 bg-[#121824] hover:bg-slate-800 text-sm font-medium text-slate-100 transition-colors whitespace-nowrap shrink-0 self-start md:self-auto"
            >
              Open Unblocked Arcade
            </button>
          </div>

          {/* Curated Quick Destinations */}
          <div>
            <div className="flex items-baseline justify-between mb-4">
              <h2 className="text-lg font-display font-semibold text-slate-100">
                Quick Destinations
              </h2>
              <span className="text-xs text-slate-400">Routed through server relay</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {QUICK_PROXY_LINKS.map((item) => (
                <button
                  key={item.url}
                  type="button"
                  onClick={() => fetchProxiedPage(item.url, { pushHistory: true })}
                  className="text-left p-5 rounded-xl bg-[#121824] border border-slate-800 hover:border-blue-500/60 hover:bg-[#161E2E] transition-colors group"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-base font-semibold text-slate-100 group-hover:text-blue-400 transition-colors">
                      {item.label}
                    </span>
                    <span className="text-xs text-slate-400">{item.category}</span>
                  </div>
                  <p className="mt-2 text-sm text-slate-400 leading-relaxed">
                    {item.description}
                  </p>
                  <div className="mt-3 text-xs font-mono text-slate-500 truncate">
                    {item.url}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Bookmarks & Recent Strip */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 pt-2">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-display font-semibold text-slate-100">
                  Pinned Bookmarks
                </h2>
                <span className="text-xs text-slate-400 tabular-nums">{bookmarks.length} saved</span>
              </div>
              {bookmarks.length === 0 ? (
                <p className="text-sm text-slate-500 py-4 border-t border-slate-800">
                  No bookmarks saved yet. Save any site from the browser bar.
                </p>
              ) : (
                <div className="divide-y divide-slate-800/80 border-t border-b border-slate-800/80">
                  {bookmarks.slice(0, 5).map((bm) => (
                    <button
                      key={bm.id}
                      type="button"
                      onClick={() => fetchProxiedPage(bm.url, { pushHistory: true })}
                      className="w-full py-3 flex items-center justify-between gap-4 text-left hover:bg-[#121824] px-2 rounded-lg transition-colors"
                    >
                      <span className="text-sm font-medium text-slate-200 truncate">{bm.label}</span>
                      <span className="text-xs font-mono text-slate-500 truncate max-w-[220px]">
                        {bm.url}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-display font-semibold text-slate-100">
                  Recent Sessions
                </h2>
                {recentUrls.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      clearProxyHistory();
                      setRecentUrls([]);
                    }}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Clear
                  </button>
                )}
              </div>
              {recentUrls.length === 0 ? (
                <p className="text-sm text-slate-500 py-4 border-t border-slate-800">
                  Sites you visit in this browser appear here for quick re-entry.
                </p>
              ) : (
                <div className="divide-y divide-slate-800/80 border-t border-b border-slate-800/80">
                  {recentUrls.slice(0, 5).map((url) => (
                    <button
                      key={url}
                      type="button"
                      onClick={() => fetchProxiedPage(url, { pushHistory: true })}
                      className="w-full py-3 flex items-center justify-between gap-4 text-left hover:bg-[#121824] px-2 rounded-lg transition-colors"
                    >
                      <span className="text-xs font-mono text-slate-300 truncate">{url}</span>
                      <span className="text-xs text-blue-400 shrink-0">Open</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
