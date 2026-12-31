import React from 'react';
import { AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import type { MediaDownloadProgress } from '../hooks/useMediaDownloadProgress';
import { formatBytes } from '../utils/formatters';

interface DownloadProgressBarProps {
  progress?: MediaDownloadProgress | null;
  className?: string;
}

const STAGE_LABELS: Record<string, string> = {
  resolving: 'Recherche du serveur…',
  downloading: 'Téléchargement…',
  extracting: 'Extraction de l’archive…',
  done: 'Installé ✓',
  error: 'Échec du téléchargement',
};

export const DownloadProgressBar: React.FC<DownloadProgressBarProps> = ({
  progress,
  className = '',
}) => {
  if (!progress) return null;

  const pct =
    typeof progress.percent === 'number' && Number.isFinite(progress.percent)
      ? Math.max(0, Math.min(100, progress.percent))
      : null;

  const stageLabel = STAGE_LABELS[progress.stage] ?? progress.stage;
  const isErr = progress.stage === 'error';
  const isDone = progress.stage === 'done';

  return (
    <div
      className={`p-2.5 rounded-lg border text-[11px] space-y-1.5 ${
        isErr
          ? 'bg-red-500/10 border-red-500/40 text-red-200'
          : isDone
            ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
            : 'bg-slate-900/90 border-blue-500/35 text-slate-200'
      } ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {isErr ? (
            <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
          ) : isDone ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          ) : (
            <Loader2 className="w-3.5 h-3.5 text-blue-400 animate-spin shrink-0" />
          )}
          <span className="font-semibold truncate">{progress.label}</span>
          <span className="text-[10px] opacity-80 shrink-0">· {stageLabel}</span>
        </div>
        <span className="font-mono font-bold shrink-0">
          {pct !== null ? `${Math.round(pct)}%` : '…'}
        </span>
      </div>

      <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
        {pct !== null ? (
          <div
            className={`h-full transition-[width] duration-150 ${
              isErr ? 'bg-red-500' : isDone ? 'bg-emerald-500' : 'bg-blue-500'
            }`}
            style={{ width: `${pct}%` }}
          />
        ) : (
          <div className="h-full w-1/3 bg-blue-500 animate-pulse rounded-full" />
        )}
      </div>

      <div className="flex items-center justify-between gap-2 text-[10px] font-mono opacity-80">
        <span>
          {formatBytes(progress.downloaded_bytes)}
          {progress.total_bytes ? ` / ${formatBytes(progress.total_bytes)}` : ''}
        </span>
        <span>
          {progress.speed_bps > 0 && progress.stage === 'downloading'
            ? `${formatBytes(progress.speed_bps)}/s`
            : progress.error ?? ''}
        </span>
      </div>
    </div>
  );
};
