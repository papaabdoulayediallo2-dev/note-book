import React, { useEffect } from 'react';
import { setAppWindowTitle, syncWindowThemeChrome } from './api/client';
import { NotesDetachedApp } from './modules/notes-studio/views/NotesDetachedApp';
import { NotesStudioView } from './modules/notes-studio/views/NotesStudioView';
import {
  initAppTheme,
  installAppLockdown,
  NativeTextContextMenu,
  registerWindowChromeSync,
} from './shared';

class GlobalAppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error: unknown) {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : String(error || 'Erreur inconnue'),
    };
  }
  componentDidCatch(error: unknown) {
    const msg = error instanceof Error ? error.message : String(error || '');
    // Vite dev HMR / Outdated Optimize Dep: reload cleanly once instead of locking on cached rejected lazy promise
    if (
      msg.includes('Failed to fetch dynamically imported module') ||
      msg.includes('Importing a module script failed')
    ) {
      try {
        const key = 'notebook_lazy_chunk_reload_at';
        const last = Number(sessionStorage.getItem(key) || '0');
        if (Date.now() - last > 8000) {
          sessionStorage.setItem(key, String(Date.now()));
          window.location.reload();
        }
      } catch {
        // ignore storage errors
      }
    }
  }
  render() {
    if (this.state.hasError) {
      const isDynamicImportErr =
        this.state.message.includes('Failed to fetch dynamically imported module') ||
        this.state.message.includes('Importing a module script failed');
      return (
        <div
          style={{
            height: '100vh',
            width: '100vw',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            background: '#0f172a',
            color: '#e2e8f0',
            fontFamily: 'system-ui, sans-serif',
            textAlign: 'center',
          }}
        >
          <div style={{ maxWidth: 480, padding: 24, borderRadius: 16, border: '1px solid #334155', background: '#1e293b' }}>
            <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 8, color: '#f8fafc' }}>
              Récupération Note-Book — Erreur d&apos;affichage interceptée
            </div>
            <div style={{ fontSize: 12, opacity: 0.8, marginBottom: 16, wordBreak: 'break-word' }}>
              {this.state.message}
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button
                type="button"
                onClick={() => {
                  if (isDynamicImportErr) {
                    window.location.reload();
                  } else {
                    this.setState({ hasError: false, message: '' });
                  }
                }}
                style={{
                  padding: '8px 14px',
                  borderRadius: 10,
                  border: 'none',
                  background: '#3b82f6',
                  color: '#fff',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Réessayer
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                style={{
                  padding: '8px 14px',
                  borderRadius: 10,
                  border: '1px solid #475569',
                  background: 'transparent',
                  color: '#e2e8f0',
                  cursor: 'pointer',
                }}
              >
                Recharger l&apos;interface
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('mode');
  const noteId = params.get('id');

  useEffect(() => installAppLockdown(), []);

  useEffect(() => {
    initAppTheme();
    registerWindowChromeSync((_, chrome) => {
      void syncWindowThemeChrome(chrome);
    });
    if (mode !== 'notes_studio') {
      void setAppWindowTitle('Note-Book');
    }
  }, [mode]);

  return (
    <GlobalAppErrorBoundary>
      <NativeTextContextMenu />
      {mode === 'notes_studio' ? (
        <NotesDetachedApp itemId={noteId} />
      ) : (
        <div
          className="h-screen w-screen overflow-hidden flex flex-col"
          style={{ backgroundColor: 'var(--bg-primary)', color: 'var(--text-primary)' }}
        >
          <div className="flex-1 min-h-0 h-full">
            <NotesStudioView isDetached initialNoteId={noteId} />
          </div>
        </div>
      )}
    </GlobalAppErrorBoundary>
  );
}

export default App;
