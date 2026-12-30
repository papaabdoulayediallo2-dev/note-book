import { useEffect } from 'react';
import { setAppWindowTitle, syncWindowThemeChrome } from './api/client';
import { NotesDetachedApp } from './modules/notes-studio/views/NotesDetachedApp';
import { NotesStudioView } from './modules/notes-studio/views/NotesStudioView';
import {
  initAppTheme,
  installAppLockdown,
  NativeTextContextMenu,
  registerWindowChromeSync,
} from './shared';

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
      void setAppWindowTitle('Note-Book — Notes Pro & Wiki');
    }
  }, [mode]);

  return (
    <>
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
    </>
  );
}

export default App;
