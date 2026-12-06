import { useState } from 'react';
import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import type { BookmarkItem } from '../types/portal';

interface BookmarksViewProps {
  bookmarks: BookmarkItem[];
  onAddBookmark: (label: string, url: string) => void;
  onRemoveBookmark: (id: string) => void;
  onLaunchUrl: (url: string) => void;
}

export function BookmarksView({
  bookmarks,
  onAddBookmark,
  onRemoveBookmark,
  onLaunchUrl,
}: BookmarksViewProps) {
  const [label, setLabel] = useState('');
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const rawUrl = url.trim();
    if (!rawUrl) {
      setError('Enter a destination URL.');
      return;
    }
    const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    try {
      const parsed = new URL(normalized);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        setError('Only http:// or https:// URLs are supported.');
        return;
      }
      const finalLabel = label.trim() || parsed.hostname.replace(/^www\./, '');
      onAddBookmark(finalLabel, parsed.toString());
      setLabel('');
      setUrl('');
      setError('');
    } catch {
      setError('Enter a valid website address.');
    }
  };

  return (
    <section className="w-full max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="pb-6 border-b border-slate-800/80">
        <h1 className="text-3xl font-display font-bold tracking-tight text-slate-50">
          Saved Bookmarks
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Store frequently visited web tools locally in your browser and launch them directly through the proxy relay.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-[#121824] border border-slate-800 rounded-xl p-5 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Label (e.g. Khan Academy)"
            aria-label="Bookmark label"
            className="px-3.5 py-2.5 rounded-lg bg-[#0B0F17] border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
          />
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="URL (e.g. https://www.khanacademy.org)"
            aria-label="Bookmark URL"
            className="sm:col-span-2 px-3.5 py-2.5 rounded-lg bg-[#0B0F17] border border-slate-800 text-sm font-mono text-slate-100 placeholder:text-slate-500 placeholder:font-sans focus:outline-none focus:border-blue-500"
          />
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-xs text-rose-400">{error}</span>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Bookmark
          </button>
        </div>
      </form>

      {bookmarks.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-[#121824] p-10 text-center text-sm text-slate-400">
          No bookmarks saved yet. Add a URL above to create your first shortcut.
        </div>
      ) : (
        <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl bg-[#121824] overflow-hidden">
          {bookmarks.map((item) => (
            <div
              key={item.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 hover:bg-[#161E2E] transition-colors"
            >
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-100 truncate">{item.label}</div>
                <div className="text-xs font-mono text-slate-400 truncate mt-0.5">{item.url}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onLaunchUrl(item.url)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-blue-600 text-xs font-medium text-slate-100 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Launch
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveBookmark(item.id)}
                  aria-label={`Delete ${item.label}`}
                  className="p-2 rounded-lg border border-slate-800 text-slate-400 hover:text-rose-400 hover:border-slate-700 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
