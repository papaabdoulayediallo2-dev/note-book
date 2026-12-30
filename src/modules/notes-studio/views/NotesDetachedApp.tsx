import React from 'react';
import { NotesStudioView } from './NotesStudioView';

export interface NotesDetachedAppProps {
  itemId?: string | null;
}

export const NotesDetachedApp: React.FC<NotesDetachedAppProps> = ({ itemId }) => {
  return (
    <div
      className="h-screen w-screen overflow-y-auto"
      style={{ backgroundColor: 'var(--bg-primary)', color: 'var(--text-primary)' }}
    >
      <div className="min-h-[420px] h-full">
        <NotesStudioView isDetached initialNoteId={itemId ?? null} />
      </div>
    </div>
  );
};
