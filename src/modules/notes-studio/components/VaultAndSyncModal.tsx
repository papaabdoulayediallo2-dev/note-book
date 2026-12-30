import React, { useEffect, useState } from 'react';
import {
  Cloud,
  Download,
  ExternalLink,
  FolderOpen,
  FolderSync,
  GitBranch,
  HardDrive,
  RefreshCw,
  RotateCcw,
  Share2,
  Upload,
  X,
} from 'lucide-react';
import { isTauriRuntime, openExternalUrl } from '@api/client';
import { notesApi } from '../api';
import type {
  GistPublishResult,
  GitSyncStatus,
  NoteRecord,
  VaultSyncConfig,
} from '../types';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

interface VaultAndSyncModalProps {
  theme: NotesThemePreset;
  dataDir: string;
  externalMdMode: boolean;
  recentVaults?: string[];
  activeNote: NoteRecord | null;
  initialTab?: 'vault' | 'git' | 'webdav' | 'gist';
  onRefreshWorkspace: () => Promise<void>;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

const DEFAULT_SYNC_CFG: VaultSyncConfig = {
  git_remote_url: '',
  git_branch: 'main',
  git_author_name: '',
  git_author_email: '',
  webdav_url: '',
  webdav_username: '',
  webdav_password: '',
  github_token: '',
  gist_public: false,
  last_sync_at: null,
  last_sync_status: null,
};

export const VaultAndSyncModal: React.FC<VaultAndSyncModalProps> = ({
  theme,
  dataDir,
  externalMdMode,
  recentVaults = [],
  activeNote,
  initialTab = 'vault',
  onRefreshWorkspace,
  onNotify,
  onClose,
}) => {
  const [tab, setTab] = useState<'vault' | 'git' | 'webdav' | 'gist'>(initialTab);
  const [busy, setBusy] = useState<string | null>(null);
  const [statusLog, setStatusLog] = useState<string | null>(null);
  const [importWrapperName, setImportWrapperName] = useState('');

  const [syncCfg, setSyncCfg] = useState<VaultSyncConfig>(DEFAULT_SYNC_CFG);
  const [gitStatus, setGitStatus] = useState<GitSyncStatus | null>(null);
  const [commitMsg, setCommitMsg] = useState('');

  const [gistScope, setGistScope] = useState<'note' | 'all'>(activeNote ? 'note' : 'all');
  const [gistDesc, setGistDesc] = useState('');
  const [gistResult, setGistResult] = useState<GistPublishResult | null>(null);

  const isDesktop = isTauriRuntime();

  const loadSyncInfo = async () => {
    try {
      const [cfg, gs] = await Promise.all([
        notesApi.getSyncConfig(),
        notesApi.syncGitStatus().catch(() => null),
      ]);
      setSyncCfg({ ...DEFAULT_SYNC_CFG, ...cfg });
      if (gs) setGitStatus(gs);
    } catch {
      // ignore initial sync load error
    }
  };

  useEffect(() => {
    void loadSyncInfo();
  }, []);

  const handleOpenFolderVault = async (specificPath?: string) => {
    setBusy('vault_open');
    setStatusLog(null);
    try {
      const rep = await notesApi.openVaultFolder(specificPath ?? null);
      await onRefreshWorkspace();
      const msg = `Dossier .md actif (${rep.notes_count} note(s), ${rep.folders_count} dossier(s), ${rep.imported_from_disk} chargée(s) depuis le disque).`;
      setStatusLog(msg);
      onNotify(msg);
      await loadSyncInfo();
    } catch (e) {
      const err = String(e);
      if (!err.includes('annulé')) {
        setStatusLog(err);
        onNotify(err);
      }
    } finally {
      setBusy(null);
    }
  };

  const handleReloadDisk = async () => {
    setBusy('vault_reload');
    try {
      const cnt = await notesApi.reloadVaultFromDisk();
      await onRefreshWorkspace();
      const msg = `${cnt} fichier(s) .md relu(s) depuis le disque.`;
      setStatusLog(msg);
      onNotify(msg);
    } catch (e) {
      setStatusLog(String(e));
      onNotify(String(e));
    } finally {
      setBusy(null);
    }
  };

  const handleResetDefaultVault = async () => {
    setBusy('vault_reset');
    try {
      const rep = await notesApi.resetDefaultVault();
      await onRefreshWorkspace();
      const msg = `Coffre par défaut restauré (${rep.notes_count} notes).`;
      setStatusLog(msg);
      onNotify(msg);
      await loadSyncInfo();
    } catch (e) {
      setStatusLog(String(e));
      onNotify(String(e));
    } finally {
      setBusy(null);
    }
  };

  const handleBulkImport = async (mode: 'folder' | 'zip') => {
    setBusy(`bulk_${mode}`);
    setStatusLog(null);
    try {
      const rep = await notesApi.importVaultBulk(mode, null, importWrapperName.trim() || null);
      await onRefreshWorkspace();
      const msg = `Import massif réussi (${rep.source_label}) : ${rep.notes_imported} note(s), ${rep.folders_created} dossier(s), ${rep.attachments_imported} média(s).`;
      setStatusLog(msg);
      onNotify(msg);
    } catch (e) {
      const err = String(e);
      if (!err.includes('annul')) {
        setStatusLog(err);
        onNotify(err);
      }
    } finally {
      setBusy(null);
    }
  };

  const handleGitSync = async () => {
    setBusy('git');
    setStatusLog(null);
    try {
      await notesApi.saveSyncConfig(syncCfg);
      const res = await notesApi.syncGitRun(commitMsg.trim() || null, syncCfg);
      await onRefreshWorkspace();
      setCommitMsg('');
      setStatusLog(`✓ ${res.message}`);
      onNotify(res.message);
      await loadSyncInfo();
    } catch (e) {
      setStatusLog(`✗ ${String(e)}`);
      onNotify(String(e));
    } finally {
      setBusy(null);
    }
  };

  const handleWebdav = async (dir: 'push' | 'pull') => {
    setBusy(`webdav_${dir}`);
    setStatusLog(null);
    try {
      await notesApi.saveSyncConfig(syncCfg);
      const res =
        dir === 'push'
          ? await notesApi.syncWebdavPush(syncCfg)
          : await notesApi.syncWebdavPull(syncCfg);
      if (dir === 'pull') await onRefreshWorkspace();
      setStatusLog(`✓ ${res.message}`);
      onNotify(res.message);
      await loadSyncInfo();
    } catch (e) {
      setStatusLog(`✗ ${String(e)}`);
      onNotify(String(e));
    } finally {
      setBusy(null);
    }
  };

  const handlePublishGist = async () => {
    setBusy('gist');
    setStatusLog(null);
    setGistResult(null);
    try {
      await notesApi.saveSyncConfig(syncCfg);
      const res = await notesApi.publishGithubGist({
        noteId: gistScope === 'note' && activeNote ? activeNote.id : null,
        description: gistDesc.trim() || null,
        isPublic: syncCfg.gist_public,
        token: syncCfg.github_token,
      });
      setGistResult(res);
      await notesApi.copyText(res.html_url).catch(() => {});
      const msg = `Gist publié (${res.files_count} fichier(s)) — lien copié !`;
      setStatusLog(`✓ ${msg}`);
      onNotify(msg);
      await loadSyncInfo();
    } catch (e) {
      setStatusLog(`✗ ${String(e)}`);
      onNotify(String(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div
        className="w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        {/* Modal Header */}
        <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: theme.border }}>
          <div className="flex items-center gap-2 font-bold text-sm" style={{ color: theme.heading }}>
            <FolderSync className="w-4 h-4" style={{ color: theme.accent }} />
            Coffre Dossier .md, Import massif &amp; Sync Cloud
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/10 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 pt-2 border-b flex flex-wrap gap-1 text-xs" style={{ borderColor: theme.border }}>
          {[
            { id: 'vault' as const, label: 'Dossier .md & Import', icon: <FolderOpen className="w-3.5 h-3.5" /> },
            { id: 'git' as const, label: 'Git', icon: <GitBranch className="w-3.5 h-3.5" /> },
            { id: 'webdav' as const, label: 'WebDAV / Nextcloud', icon: <Cloud className="w-3.5 h-3.5" /> },
            { id: 'gist' as const, label: 'GitHub Gist', icon: <Share2 className="w-3.5 h-3.5" /> },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setStatusLog(null);
              }}
              className="px-3 py-2 rounded-t-lg border-b-2 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              style={{
                borderColor: tab === t.id ? theme.accent : 'transparent',
                color: tab === t.id ? theme.accent : theme.muted,
                background: tab === t.id ? theme.accentSoft : 'transparent',
              }}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="p-4 flex-1 min-h-0 overflow-y-auto space-y-4 text-xs">
          {tab === 'vault' && (
            <>
              {/* Active Vault Card */}
              <div className="p-3.5 rounded-xl border space-y-2.5" style={{ background: theme.appBg, borderColor: theme.border }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold" style={{ color: theme.heading }}>
                    <HardDrive className="w-4 h-4" style={{ color: theme.accent }} />
                    <span>Coffre actif</span>
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                      style={{
                        background: externalMdMode ? theme.accentSoft : 'rgba(148,163,184,0.16)',
                        color: externalMdMode ? theme.accent : theme.muted,
                      }}
                    >
                      {externalMdMode ? 'Dossier .md brut (façon Obsidian)' : 'Coffre intégré par défaut'}
                    </span>
                  </div>
                </div>
                <div className="font-mono text-[11px] px-2.5 py-1.5 rounded border break-all" style={{ borderColor: theme.border, color: theme.muted }}>
                  {dataDir}
                </div>
                <div className="text-[11px]" style={{ color: theme.muted }}>
                  Ouvrez n’importe quel dossier local sur votre ordinateur : chaque note est enregistrée directement en <code className="px-1 rounded bg-white/10">.md</code> brut dans ses sous-dossiers, 100 % compatible Git, Obsidian, OneDrive ou Syncthing.
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => { void handleOpenFolderVault(); }}
                    className="px-3 py-1.5 rounded-lg text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    style={{ background: theme.accent }}
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    {busy === 'vault_open' ? 'Ouverture...' : 'Ouvrir un dossier local (.md)'}
                  </button>

                  {externalMdMode && (
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => { void handleReloadDisk(); }}
                      className="px-3 py-1.5 rounded-lg border font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-white/5 disabled:opacity-50"
                      style={{ borderColor: theme.border }}
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${busy === 'vault_reload' ? 'animate-spin' : ''}`} />
                      Relire depuis le disque
                    </button>
                  )}

                  {isDesktop && (
                    <button
                      type="button"
                      onClick={() => { void notesApi.openFileInOs(dataDir).catch((e) => onNotify(String(e))); }}
                      className="px-3 py-1.5 rounded-lg border font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-white/5"
                      style={{ borderColor: theme.border }}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Ouvrir dans l’explorateur
                    </button>
                  )}

                  {externalMdMode && (
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => { void handleResetDefaultVault(); }}
                      className="px-3 py-1.5 rounded-lg border font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-white/5"
                      style={{ borderColor: theme.border, color: theme.muted }}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Coffre par défaut
                    </button>
                  )}
                </div>

                {recentVaults.length > 0 && (
                  <div className="pt-2 border-t space-y-1" style={{ borderColor: theme.border }}>
                    <div className="text-[10px] font-semibold uppercase" style={{ color: theme.muted }}>
                      Dossiers récents :
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {recentVaults.map((rv) => (
                        <button
                          key={rv}
                          type="button"
                          onClick={() => { void handleOpenFolderVault(rv); }}
                          className="px-2 py-1 rounded border text-[10px] font-mono truncate max-w-[260px] cursor-pointer hover:border-rose-500/60"
                          style={{ borderColor: theme.border, color: theme.text }}
                          title={rv}
                        >
                          📁 {rv}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Bulk Import Card */}
              <div className="p-3.5 rounded-xl border space-y-2.5" style={{ background: theme.appBg, borderColor: theme.border }}>
                <div className="font-semibold" style={{ color: theme.heading }}>
                  Import massif d’un coffre complet (Obsidian / Notion / Dossier .md)
                </div>
                <div className="text-[11px]" style={{ color: theme.muted }}>
                  Importe en une fois un dossier entier ou une archive <code className="px-1 rounded bg-white/10">.zip</code> (export Notion avec IDs nettoyés automatiquement, coffre Obsidian ou sauvegarde Note-Book) en conservant les sous-dossiers, les <code className="px-1 rounded bg-white/10">#tags</code> et les images/PDFs intégrés.
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px]" style={{ color: theme.muted }}>Nom du dossier racine (optionnel)</span>
                  <input
                    type="text"
                    value={importWrapperName}
                    onChange={(e) => setImportWrapperName(e.target.value)}
                    placeholder="Laisser vide pour garder le nom du dossier / ZIP"
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent outline-none text-xs"
                    style={{ borderColor: theme.border }}
                  />
                </label>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => { void handleBulkImport('folder'); }}
                    className="px-3 py-1.5 rounded-lg border font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-white/5 disabled:opacity-50"
                    style={{ borderColor: theme.accent, color: theme.accent, background: theme.accentSoft }}
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    {busy === 'bulk_folder' ? 'Importation...' : 'Importer un Dossier complet'}
                  </button>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => { void handleBulkImport('zip'); }}
                    className="px-3 py-1.5 rounded-lg border font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-white/5 disabled:opacity-50"
                    style={{ borderColor: theme.accent, color: theme.accent, background: theme.accentSoft }}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {busy === 'bulk_zip' ? 'Extraction ZIP...' : 'Importer un ZIP Notion / Obsidian'}
                  </button>
                </div>
              </div>
            </>
          )}

          {tab === 'git' && (
            <div className="p-3.5 rounded-xl border space-y-3" style={{ background: theme.appBg, borderColor: theme.border }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-semibold flex items-center gap-2" style={{ color: theme.heading }}>
                  <GitBranch className="w-4 h-4" style={{ color: theme.accent }} />
                  Synchronisation Git (dépôt privé GitHub / GitLab / Gitea)
                </div>
                {gitStatus && (
                  <span
                    className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                    style={{
                      background: gitStatus.git_available ? theme.accentSoft : 'rgba(239,68,68,0.15)',
                      color: gitStatus.git_available ? theme.accent : '#f87171',
                    }}
                  >
                    {gitStatus.git_available
                      ? gitStatus.is_repo
                        ? `Branche ${gitStatus.branch} · ${gitStatus.changed_files} modif.`
                        : 'Git prêt (init auto au 1er sync)'
                      : 'Git CLI indisponible (Desktop requis)'}
                  </span>
                )}
              </div>

              {gitStatus && (
                <div className="text-[10px] font-mono px-2 py-1 rounded border break-all" style={{ borderColor: theme.border, color: theme.muted }}>
                  Dépôt cible : {gitStatus.repo_dir}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="space-y-1 sm:col-span-2">
                  <span style={{ color: theme.muted }}>URL du dépôt distant (`origin`)</span>
                  <input
                    type="text"
                    value={syncCfg.git_remote_url}
                    onChange={(e) => setSyncCfg((c) => ({ ...c, git_remote_url: e.target.value }))}
                    placeholder="https://github.com/utilisateur/mes-notes-privees.git"
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent outline-none"
                    style={{ borderColor: theme.border }}
                  />
                </label>
                <label className="space-y-1">
                  <span style={{ color: theme.muted }}>Branche</span>
                  <input
                    type="text"
                    value={syncCfg.git_branch}
                    onChange={(e) => setSyncCfg((c) => ({ ...c, git_branch: e.target.value }))}
                    placeholder="main"
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent outline-none"
                    style={{ borderColor: theme.border }}
                  />
                </label>
                <label className="space-y-1">
                  <span style={{ color: theme.muted }}>Message de commit (optionnel)</span>
                  <input
                    type="text"
                    value={commitMsg}
                    onChange={(e) => setCommitMsg(e.target.value)}
                    placeholder="Mise à jour notes..."
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent outline-none"
                    style={{ borderColor: theme.border }}
                  />
                </label>
                <label className="space-y-1">
                  <span style={{ color: theme.muted }}>Auteur Git (nom local)</span>
                  <input
                    type="text"
                    value={syncCfg.git_author_name}
                    onChange={(e) => setSyncCfg((c) => ({ ...c, git_author_name: e.target.value }))}
                    placeholder="Votre Nom"
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent outline-none"
                    style={{ borderColor: theme.border }}
                  />
                </label>
                <label className="space-y-1">
                  <span style={{ color: theme.muted }}>E-mail auteur Git</span>
                  <input
                    type="text"
                    value={syncCfg.git_author_email}
                    onChange={(e) => setSyncCfg((c) => ({ ...c, git_author_email: e.target.value }))}
                    placeholder="vous@exemple.com"
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent outline-none"
                    style={{ borderColor: theme.border }}
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => { void handleGitSync(); }}
                  className="px-3.5 py-1.5 rounded-lg text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  style={{ background: theme.accent }}
                >
                  <GitBranch className="w-3.5 h-3.5" />
                  {busy === 'git' ? 'Synchronisation Git...' : 'Commit + Pull + Push Git'}
                </button>
              </div>
            </div>
          )}

          {tab === 'webdav' && (
            <div className="p-3.5 rounded-xl border space-y-3" style={{ background: theme.appBg, borderColor: theme.border }}>
              <div className="font-semibold flex items-center gap-2" style={{ color: theme.heading }}>
                <Cloud className="w-4 h-4" style={{ color: theme.accent }} />
                Synchronisation WebDAV / Nextcloud / Synology
              </div>
              <div className="text-[11px]" style={{ color: theme.muted }}>
                Sauvegarde et synchronise vos notes (.md + notebook_vault.json) sur votre propre cloud WebDAV (Nextcloud, ownCloud, Koofr, Synology NAS).
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="space-y-1 sm:col-span-2">
                  <span style={{ color: theme.muted }}>URL WebDAV complète</span>
                  <input
                    type="url"
                    value={syncCfg.webdav_url}
                    onChange={(e) => setSyncCfg((c) => ({ ...c, webdav_url: e.target.value }))}
                    placeholder="https://cloud.exemple.com/remote.php/dav/files/utilisateur/NoteBook"
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent outline-none"
                    style={{ borderColor: theme.border }}
                  />
                </label>
                <label className="space-y-1">
                  <span style={{ color: theme.muted }}>Identifiant WebDAV</span>
                  <input
                    type="text"
                    value={syncCfg.webdav_username}
                    onChange={(e) => setSyncCfg((c) => ({ ...c, webdav_username: e.target.value }))}
                    placeholder="utilisateur"
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent outline-none"
                    style={{ borderColor: theme.border }}
                  />
                </label>
                <label className="space-y-1">
                  <span style={{ color: theme.muted }}>Mot de passe ou Mot de passe d’application</span>
                  <input
                    type="password"
                    value={syncCfg.webdav_password}
                    onChange={(e) => setSyncCfg((c) => ({ ...c, webdav_password: e.target.value }))}
                    placeholder="••••••••••••"
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent outline-none"
                    style={{ borderColor: theme.border }}
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => { void handleWebdav('push'); }}
                  className="px-3.5 py-1.5 rounded-lg text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  style={{ background: theme.accent }}
                >
                  <Upload className="w-3.5 h-3.5" />
                  {busy === 'webdav_push' ? 'Envoi...' : 'Envoyer vers WebDAV (Push)'}
                </button>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => { void handleWebdav('pull'); }}
                  className="px-3.5 py-1.5 rounded-lg border font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-white/5 disabled:opacity-50"
                  style={{ borderColor: theme.accent, color: theme.accent }}
                >
                  <Download className="w-3.5 h-3.5" />
                  {busy === 'webdav_pull' ? 'Récupération...' : 'Récupérer depuis WebDAV (Pull)'}
                </button>
              </div>
            </div>
          )}

          {tab === 'gist' && (
            <div className="p-3.5 rounded-xl border space-y-3" style={{ background: theme.appBg, borderColor: theme.border }}>
              <div className="font-semibold flex items-center gap-2" style={{ color: theme.heading }}>
                <Share2 className="w-4 h-4" style={{ color: theme.accent }} />
                Publier sur GitHub Gist
              </div>
              <div className="text-[11px]" style={{ color: theme.muted }}>
                Partagez instantanément la note active ou votre carnet complet en Gist Markdown (secret ou public) via un Personal Access Token GitHub avec la permission <code className="px-1 rounded bg-white/10">gist</code>.
              </div>

              <label className="block space-y-1">
                <span style={{ color: theme.muted }}>GitHub Personal Access Token (`gist`)</span>
                <input
                  type="password"
                  value={syncCfg.github_token}
                  onChange={(e) => setSyncCfg((c) => ({ ...c, github_token: e.target.value }))}
                  placeholder="ghp_... ou github_pat_..."
                  className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent outline-none"
                  style={{ borderColor: theme.border }}
                />
              </label>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="gistScope"
                    checked={gistScope === 'note'}
                    disabled={!activeNote}
                    onChange={() => setGistScope('note')}
                    className="accent-rose-500"
                  />
                  <span>Note active {activeNote ? `(« ${activeNote.title} »)` : '(aucune)'}</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="gistScope"
                    checked={gistScope === 'all'}
                    onChange={() => setGistScope('all')}
                    className="accent-rose-500"
                  />
                  <span>Tout le coffre (notes non chiffrées)</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                <label className="space-y-1">
                  <span style={{ color: theme.muted }}>Description du Gist (optionnel)</span>
                  <input
                    type="text"
                    value={gistDesc}
                    onChange={(e) => setGistDesc(e.target.value)}
                    placeholder="Partagé depuis Note-Book"
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent outline-none"
                    style={{ borderColor: theme.border }}
                  />
                </label>
                <label className="inline-flex items-center gap-2 pt-4 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncCfg.gist_public}
                    onChange={(e) => setSyncCfg((c) => ({ ...c, gist_public: e.target.checked }))}
                    className="accent-rose-500"
                  />
                  <span>Gist public (sinon Gist secret non listé)</span>
                </label>
              </div>

              <button
                type="button"
                disabled={busy !== null}
                onClick={() => { void handlePublishGist(); }}
                className="px-3.5 py-1.5 rounded-lg text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                style={{ background: theme.accent }}
              >
                <Share2 className="w-3.5 h-3.5" />
                {busy === 'gist' ? 'Publication Gist...' : 'Publier sur GitHub Gist'}
              </button>

              {gistResult && (
                <div className="p-2.5 rounded-lg border flex items-center justify-between gap-2" style={{ borderColor: theme.accent, background: theme.accentSoft }}>
                  <div className="min-w-0">
                    <div className="font-semibold" style={{ color: theme.accent }}>
                      Gist {gistResult.is_public ? 'public' : 'secret'} créé ({gistResult.files_count} fichier(s))
                    </div>
                    <div className="font-mono text-[11px] truncate">{gistResult.html_url}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => { void openExternalUrl(gistResult.html_url); }}
                    className="px-2.5 py-1 rounded text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    style={{ background: theme.accent }}
                  >
                    <ExternalLink className="w-3 h-3" /> Ouvrir
                  </button>
                </div>
              )}
            </div>
          )}

          {(statusLog || syncCfg.last_sync_status) && (
            <div
              className="px-3 py-2 rounded-xl border text-[11px] font-mono break-words"
              style={{ borderColor: theme.border, background: theme.sidebarBg, color: theme.text }}
            >
              {statusLog ?? `Dernière sync (${syncCfg.last_sync_at ?? '—'}) : ${syncCfg.last_sync_status}`}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 border-t flex justify-end" style={{ borderColor: theme.border }}>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg text-xs border cursor-pointer hover:bg-white/5"
            style={{ borderColor: theme.border }}
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
};
