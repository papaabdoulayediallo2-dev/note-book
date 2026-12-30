import React, { useState } from 'react';
import { CheckCircle2, Download, ExternalLink, RefreshCw, Sparkles, X } from 'lucide-react';
import { isTauriRuntime, openExternalUrl } from '@shared';
import { notesApi } from '../api';
import type { GithubUpdateCheckResult } from '../types';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

interface NotesUpdateModalProps {
  theme: NotesThemePreset;
  updateInfo: GithubUpdateCheckResult | null;
  checking: boolean;
  onRecheck: () => Promise<void>;
  onIgnoreVersion: (version: string) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

function formatAssetSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

export const NotesUpdateModal: React.FC<NotesUpdateModalProps> = ({
  theme,
  updateInfo,
  checking,
  onRecheck,
  onIgnoreVersion,
  onNotify,
  onClose,
}) => {
  const [installing, setInstalling] = useState(false);
  const [installError, setInstallError] = useState<string | null>(null);

  const handleInstall = async () => {
    if (!updateInfo) return;
    if (!updateInfo.download_url || !updateInfo.asset_name) {
      await openExternalUrl(updateInfo.html_url);
      onClose();
      return;
    }
    setInstalling(true);
    setInstallError(null);
    try {
      const savedPath = await notesApi.downloadAndInstallUpdate(
        updateInfo.download_url,
        updateInfo.asset_name,
      );
      if (isTauriRuntime()) {
        onNotify(`Mise à jour téléchargée et lancée (${savedPath}).`);
        onClose();
      } else {
        onNotify('Téléchargement lancé dans votre navigateur.');
      }
    } catch (e) {
      setInstallError(String(e));
    } finally {
      setInstalling(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div
        className="w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        <div
          className="px-4 py-3 border-b flex items-center justify-between"
          style={{ background: theme.sidebarBg, borderColor: theme.border }}
        >
          <div className="flex items-center gap-2 font-bold text-sm" style={{ color: theme.heading }}>
            {updateInfo?.update_available ? (
              <Sparkles className="w-4 h-4" style={{ color: theme.accent }} />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            )}
            <span>
              {updateInfo?.update_available
                ? `Nouvelle mise à jour Note-Book v${updateInfo.latest_version}`
                : 'Mises à jour GitHub — Note-Book'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto text-xs">
          {!updateInfo ? (
            <div className="py-6 text-center opacity-75 flex flex-col items-center gap-2">
              <RefreshCw className={`w-5 h-5 ${checking ? 'animate-spin' : ''}`} style={{ color: theme.accent }} />
              <span>Vérification sur GitHub en cours...</span>
            </div>
          ) : updateInfo.update_available ? (
            <>
              <div
                className="p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2"
                style={{ background: theme.appBg, borderColor: theme.accent }}
              >
                <div>
                  <div className="font-bold text-sm" style={{ color: theme.heading }}>
                    {updateInfo.release_name || `Note-Book v${updateInfo.latest_version}`}
                  </div>
                  <div className="text-[11px] opacity-75 mt-0.5">
                    Version actuelle : <span className="font-mono">v{updateInfo.current_version}</span> → Disponible :{' '}
                    <span className="font-mono font-bold" style={{ color: theme.accent }}>
                      v{updateInfo.latest_version}
                    </span>
                  </div>
                </div>
                {updateInfo.asset_name && (
                  <span
                    className="px-2 py-1 rounded-lg text-[10px] font-mono border"
                    style={{ borderColor: theme.border, background: theme.cardBg }}
                  >
                    {updateInfo.asset_name}
                    {updateInfo.asset_size ? ` · ${formatAssetSize(updateInfo.asset_size)}` : ''}
                  </span>
                )}
              </div>

              {updateInfo.release_notes && (
                <div
                  className="p-3 rounded-xl border max-h-52 overflow-y-auto whitespace-pre-wrap leading-relaxed opacity-90"
                  style={{ background: theme.appBg, borderColor: theme.border }}
                >
                  {updateInfo.release_notes}
                </div>
              )}

              {installError && (
                <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-300 text-[11px]">
                  {installError}
                </div>
              )}
            </>
          ) : (
            <div
              className="p-4 rounded-xl border text-center space-y-1.5"
              style={{ background: theme.appBg, borderColor: theme.border }}
            >
              <CheckCircle2 className="w-7 h-7 text-emerald-400 mx-auto" />
              <div className="font-bold text-sm" style={{ color: theme.heading }}>
                Vous utilisez déjà la dernière version (v{updateInfo.current_version})
              </div>
              <div className="text-[11px] opacity-70">
                Dépôt officiel : github.com/papaabdoulayediallo2-dev/note-book
              </div>
            </div>
          )}
        </div>

        <div
          className="px-4 py-3 border-t flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{ borderColor: theme.border, background: theme.sidebarBg }}
        >
          <div className="flex items-center gap-2">
            {updateInfo?.update_available && (
              <button
                type="button"
                onClick={() => {
                  onIgnoreVersion(updateInfo.latest_version);
                  onClose();
                }}
                className="px-2.5 py-1.5 rounded-lg border text-[11px] cursor-pointer hover:bg-white/5 opacity-80"
                style={{ borderColor: theme.border }}
              >
                Ignorer v{updateInfo.latest_version}
              </button>
            )}
            <button
              type="button"
              disabled={checking}
              onClick={() => { void onRecheck(); }}
              className="px-2.5 py-1.5 rounded-lg border inline-flex items-center gap-1 cursor-pointer hover:bg-white/5 disabled:opacity-50"
              style={{ borderColor: theme.border }}
            >
              <RefreshCw className={`w-3 h-3 ${checking ? 'animate-spin' : ''}`} />
              Vérifier
            </button>
          </div>

          <div className="flex items-center gap-2">
            {updateInfo?.html_url && (
              <button
                type="button"
                onClick={() => { void openExternalUrl(updateInfo.html_url); }}
                className="px-3 py-1.5 rounded-lg border inline-flex items-center gap-1 cursor-pointer hover:bg-white/5"
                style={{ borderColor: theme.border }}
              >
                <ExternalLink className="w-3 h-3" /> GitHub
              </button>
            )}
            {updateInfo?.update_available ? (
              <button
                type="button"
                disabled={installing}
                onClick={() => { void handleInstall(); }}
                className="px-3.5 py-1.5 rounded-lg text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                style={{ background: theme.accent }}
              >
                <Download className="w-3.5 h-3.5" />
                {installing ? 'Téléchargement...' : 'Mettre à jour maintenant'}
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-lg font-semibold text-white cursor-pointer"
                style={{ background: theme.accent }}
              >
                Fermer
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
