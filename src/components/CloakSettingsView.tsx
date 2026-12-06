import { useState } from 'react';
import { Check, EyeOff, RotateCcw, Shield } from 'lucide-react';
import { CLOAK_PRESETS } from '../data/catalog';
import type { CloakSettings } from '../types/portal';
import { DEFAULT_CLOAK_SETTINGS } from '../utils/storage';

interface CloakSettingsViewProps {
  settings: CloakSettings;
  onUpdateSettings: (next: CloakSettings) => void;
  onTriggerPanic: () => void;
}

export function CloakSettingsView({
  settings,
  onUpdateSettings,
  onTriggerPanic,
}: CloakSettingsViewProps) {
  const [customTitle, setCustomTitle] = useState(settings.tabTitle);
  const [redirectUrl, setRedirectUrl] = useState(settings.panicRedirectUrl);
  const [savedToast, setSavedToast] = useState(false);

  const applyPreset = (presetId: string) => {
    const preset = CLOAK_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setCustomTitle(preset.tabTitle);
    onUpdateSettings({
      ...settings,
      presetId: preset.id,
      tabTitle: preset.tabTitle,
      faviconHref: preset.faviconHref,
    });
  };

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = customTitle.trim() || DEFAULT_CLOAK_SETTINGS.tabTitle;
    const trimmedRedirect = redirectUrl.trim() || DEFAULT_CLOAK_SETTINGS.panicRedirectUrl;
    onUpdateSettings({
      ...settings,
      presetId: 'custom',
      tabTitle: trimmedTitle,
      panicRedirectUrl: /^https?:\/\//i.test(trimmedRedirect)
        ? trimmedRedirect
        : `https://${trimmedRedirect}`,
    });
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 1600);
  };

  return (
    <section className="w-full max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="pb-6 border-b border-slate-800/80">
        <h1 className="text-3xl font-display font-bold tracking-tight text-slate-50">
          Tab Cloaker &amp; Panic Controls
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Disguise your browser tab title and icon, and configure an instant keyboard shortcut to switch to an academic study screen.
        </p>
      </div>

      {/* Tab Disguise Presets */}
      <div className="bg-[#121824] border border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-display font-semibold text-slate-100">
              Tab Identity Presets
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Select a preset to immediately update the browser tab title and icon.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setCustomTitle(DEFAULT_CLOAK_SETTINGS.tabTitle);
              setRedirectUrl(DEFAULT_CLOAK_SETTINGS.panicRedirectUrl);
              onUpdateSettings(DEFAULT_CLOAK_SETTINGS);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Default
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {CLOAK_PRESETS.map((preset) => {
            const active = settings.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className={`text-left p-4 rounded-xl border transition-colors ${
                  active
                    ? 'bg-blue-600/15 border-blue-500 text-white'
                    : 'bg-[#0B0F17] border-slate-800 hover:border-slate-700 text-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{preset.name}</span>
                  {active && <Check className="w-4 h-4 text-blue-400 shrink-0" />}
                </div>
                <div className="mt-1.5 text-xs text-slate-400 truncate">{preset.tabTitle}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Title & Panic Key Configuration */}
      <form
        onSubmit={handleSaveCustom}
        className="bg-[#121824] border border-slate-800 rounded-xl p-6 space-y-5"
      >
        <h2 className="text-base font-display font-semibold text-slate-100">
          Panic Shortcut &amp; Custom Title
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Custom Tab Title
            </label>
            <input
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0F17] border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Panic Hotkey
            </label>
            <select
              value={settings.panicKey}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  panicKey: e.target.value as CloakSettings['panicKey'],
                })
              }
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0F17] border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
            >
              <option value="Escape">Escape (Esc)</option>
              <option value="Backquote">Backtick (`)</option>
              <option value="F9">F9 Function Key</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Panic Action
            </label>
            <select
              value={settings.panicAction}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  panicAction: e.target.value as CloakSettings['panicAction'],
                })
              }
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0F17] border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
            >
              <option value="study-screen">Built-in Study Notes Screen</option>
              <option value="redirect">Redirect to Safe Website</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Safe Redirect URL (when Redirect selected)
            </label>
            <input
              type="text"
              value={redirectUrl}
              onChange={(e) => setRedirectUrl(e.target.value)}
              disabled={settings.panicAction !== 'redirect'}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0F17] border border-slate-800 text-sm font-mono text-slate-100 disabled:opacity-45 focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
          <button
            type="button"
            onClick={onTriggerPanic}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-100 transition-colors"
          >
            <EyeOff className="w-3.5 h-3.5" />
            Test Panic Cover Now
          </button>

          <button
            type="submit"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-medium text-white transition-colors"
          >
            <Shield className="w-4 h-4" />
            {savedToast ? 'Preferences Saved' : 'Apply Preferences'}
          </button>
        </div>
      </form>
    </section>
  );
}
