import React, { useMemo, useRef, useState } from 'react';
import { BookmarkPlus, Download, FilePlus2, FolderOpen, Play, Trash2, Upload } from 'lucide-react';
import { getSyntaxTokenColor, tokenizeCodeLine } from '../code/algoCodeHighlight';
import {
  deleteSandboxSnippet,
  loadSavedSnippets,
  type SandboxDomain,
  type SavedSandboxSnippet,
  saveSandboxSnippet,
} from '../algorithms/algoCustomSandbox';
import { downloadTextFile } from '../algorithms/algoDebugEngine';

interface CodeSandboxEditorProps {
  domain: SandboxDomain;
  code: string;
  onChange: (next: string) => void;
  templates: Array<{ id: string; name: string; code: string }>;
  onRun?: () => void;
  runLabel?: string;
  error?: string;
  errorLine?: number;
  apiHint: string;
}

export const CodeSandboxEditor: React.FC<CodeSandboxEditorProps> = ({
  domain,
  code,
  onChange,
  templates,
  onRun,
  runLabel = 'Exécuter',
  error,
  errorLine,
  apiHint,
}) => {
  const [snippets, setSnippets] = useState<SavedSandboxSnippet[]>(() => loadSavedSnippets(domain));
  const [saveName, setSaveName] = useState<string>('');
  const [showSyntaxPreview, setShowSyntaxPreview] = useState<boolean>(true);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const lines = useMemo(() => code.split('\n'), [code]);

  const handleSaveFavorite = () => {
    const next = saveSandboxSnippet(domain, saveName || `Mon algo ${domain}`, code);
    setSnippets(next);
    setSaveName('');
  };

  const handleImportJs = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="p-3.5 rounded-xl bg-slate-900 border border-white/15 space-y-2.5 text-xs">
      {/* Top toolbar: templates + personal library + import/export */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {templates.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChange(t.code)}
              className="px-2 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-white/10 text-slate-200 font-mono text-[10.5px] cursor-pointer"
            >
              {t.name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowSyntaxPreview((v) => !v)}
            className={`px-2 py-1 rounded border font-mono text-[10.5px] cursor-pointer ${
              showSyntaxPreview
                ? 'bg-blue-600/20 border-blue-500/50 text-blue-300'
                : 'bg-slate-950 border-white/10 text-slate-400'
            }`}
          >
            Aperçu coloré : {showSyntaxPreview ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
          <input
            ref={fileInputRef}
            type="file"
            accept=".js,.mjs,.txt"
            onChange={handleImportJs}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-white/10 text-slate-300 cursor-pointer"
            title="Importer un fichier .js"
          >
            <Upload className="w-3 h-3" />
            Import .js
          </button>
          <button
            type="button"
            onClick={() => downloadTextFile(`notebook_custom_${domain}.js`, code, 'text/javascript;charset=utf-8')}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-white/10 text-slate-300 cursor-pointer"
            title="Exporter le code en .js"
          >
            <Download className="w-3 h-3 text-[#e5484d]" />
            Export .js
          </button>
          <button
            type="button"
            onClick={() => {
              const md = `\n### Code personnalisé (${domain})\n\`\`\`javascript\n${code.trim()}\n\`\`\`\n`;
              window.dispatchEvent(
                new CustomEvent('notebook:insert-algo-markdown', {
                  detail: { markdown: md, switchToNotes: false },
                }),
              );
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-300 font-semibold cursor-pointer"
            title="Ajouter ce code directement dans la note Note-Book ouverte"
          >
            <FilePlus2 className="w-3 h-3" />
            Ajouter à la note
          </button>
          {onRun && (
            <button
              type="button"
              onClick={onRun}
              className="inline-flex items-center gap-1 px-3 py-1 rounded bg-[#e5484d] hover:bg-[#d63d42] text-white font-bold cursor-pointer"
            >
              <Play className="w-3 h-3" />
              {runLabel}
            </button>
          )}
        </div>
      </div>

      {/* Personal Library bar */}
      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
        <input
          type="text"
          value={saveName}
          onChange={(e) => setSaveName(e.target.value)}
          placeholder="Nom pour sauvegarder en favori..."
          className="px-2 py-1 rounded bg-slate-950 border border-white/15 text-white min-w-[180px]"
        />
        <button
          type="button"
          onClick={handleSaveFavorite}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-[#e5484d]/50 text-[#ff8a8a] font-semibold cursor-pointer"
        >
          <BookmarkPlus className="w-3 h-3" />
          Sauver en bibliothèque
        </button>

        {snippets.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 ml-1">
            <FolderOpen className="w-3 h-3 text-blue-400" />
            {snippets.map((sn) => (
              <span
                key={sn.id}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-950 border border-white/10 text-slate-200"
              >
                <button
                  type="button"
                  onClick={() => onChange(sn.code)}
                  className="hover:text-blue-300 cursor-pointer"
                >
                  {sn.name}
                </button>
                <button
                  type="button"
                  onClick={() => setSnippets(deleteSandboxSnippet(sn.id, domain))}
                  className="text-slate-500 hover:text-[#e5484d] cursor-pointer"
                  title="Supprimer ce snippet"
                >
                  <Trash2 className="w-2.5 h-2.5" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="text-[10.5px] font-mono text-slate-400">{apiHint}</div>

      {/* Editor with Line Numbers + Optional Live Syntax Highlight Side-by-Side */}
      <div className={`grid gap-2.5 ${showSyntaxPreview ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'}`}>
        <div className="rounded-lg bg-slate-950 border border-white/15 flex overflow-hidden font-mono text-[11px]">
          <div className="py-2 px-2 bg-slate-900/90 border-r border-white/10 text-right select-none text-slate-500 leading-5">
            {lines.map((_, i) => (
              <div
                key={i}
                className={errorLine === i + 1 ? 'text-[#e5484d] font-bold' : ''}
              >
                {i + 1}
              </div>
            ))}
          </div>
          <textarea
            value={code}
            onChange={(e) => onChange(e.target.value)}
            spellCheck={false}
            rows={Math.max(10, Math.min(20, lines.length + 1))}
            className="flex-1 p-2 bg-transparent text-slate-100 leading-5 resize-y outline-none whitespace-pre overflow-x-auto"
          />
        </div>

        {showSyntaxPreview && (
          <div className="rounded-lg bg-slate-950 border border-white/10 p-2 font-mono text-[11px] leading-5 overflow-auto max-h-[420px]">
            {lines.map((ln, idx) => {
              const isErr = errorLine === idx + 1;
              const toks = tokenizeCodeLine(ln, 'js');
              return (
                <div
                  key={idx}
                  className={`flex gap-2 whitespace-pre ${
                    isErr ? 'bg-[#e5484d]/25 border-l-2 border-[#e5484d] pl-1' : ''
                  }`}
                >
                  <span className="w-6 text-right text-slate-600 select-none shrink-0">{idx + 1}</span>
                  <span>
                    {toks.length === 0 ? ' ' : toks.map((t, j) => (
                      <span
                        key={j}
                        style={{ color: getSyntaxTokenColor(t.kind, false, false, '#dce6f2') }}
                      >
                        {t.text}
                      </span>
                    ))}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {error && (
        <div className="p-2 rounded-lg bg-[#e5484d]/15 border border-[#e5484d]/50 text-[#ff8a8a] font-mono text-[11px]">
          {errorLine ? `Erreur ligne ${errorLine} : ` : 'Erreur : '}
          {error}
        </div>
      )}
    </div>
  );
};
