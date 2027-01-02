import React, { useEffect, useId, useRef, useState } from 'react';
import { Code2, Download, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import mermaid from 'mermaid';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

const GREEK_MAP: Record<string, string> = {
  '\\alpha': 'α', '\\beta': 'β', '\\gamma': 'γ', '\\delta': 'δ', '\\epsilon': 'ε',
  '\\zeta': 'ζ', '\\eta': 'η', '\\theta': 'θ', '\\vartheta': 'ϑ', '\\iota': 'ι', '\\kappa': 'κ',
  '\\lambda': 'λ', '\\mu': 'μ', '\\nu': 'ν', '\\xi': 'ξ', '\\pi': 'π',
  '\\rho': 'ρ', '\\varrho': 'ϱ', '\\sigma': 'σ', '\\tau': 'τ', '\\upsilon': 'υ', '\\phi': 'φ', '\\varphi': 'φ',
  '\\chi': 'χ', '\\psi': 'ψ', '\\omega': 'ω',
  '\\Gamma': 'Γ', '\\Delta': 'Δ', '\\Theta': 'Θ', '\\Lambda': 'Λ', '\\Xi': 'Ξ',
  '\\Pi': 'Π', '\\Sigma': 'Σ', '\\Upsilon': 'Υ', '\\Phi': 'Φ', '\\Psi': 'Ψ', '\\Omega': 'Ω',
  '\\varpi': 'ϖ', '\\varsigma': 'ς', '\\varkappa': 'ϰ', '\\backepsilon': '϶', '\\digamma': 'ϝ',
  '\\infty': '∞', '\\sum': '∑', '\\prod': '∏', '\\coprod': '∐',
  '\\int': '∫', '\\iint': '∬', '\\iiint': '∭', '\\iiiint': '⨌', '\\oint': '∮', '\\oiint': '∯',
  '\\partial': '∂', '\\nabla': '∇', '\\hbar': 'ℏ', '\\hslash': 'ℏ', '\\ell': 'ℓ', '\\Re': 'ℜ', '\\Im': 'ℑ',
  '\\aleph': 'ℵ', '\\beth': 'ℶ', '\\gimel': 'ℷ', '\\daleth': 'ℸ', '\\eth': 'ð', '\\mho': '℧',
  '\\wp': '℘', '\\varepsilon': 'ε', '\\langle': '⟨', '\\rangle': '⟩',
  '\\lfloor': '⌊', '\\rfloor': '⌋', '\\lceil': '⌈', '\\rceil': '⌉',
  '\\mid': '∣', '\\nmid': '∤', '\\pm': '±', '\\mp': '∓', '\\times': '×', '\\div': '÷',
  '\\cdot': '·', '\\ast': '∗', '\\star': '⋆', '\\bullet': '•', '\\dagger': '†', '\\ddagger': '‡',
  '\\amalg': '⨿', '\\uplus': '⊎', '\\biguplus': '⨄', '\\ltimes': '⋉', '\\rtimes': '⋊', '\\wr': '≀',
  '\\intercal': '⊺', '\\divideontimes': '⋇', '\\circledast': '⊛', '\\circledcirc': '⊚',
  '\\boxplus': '⊞', '\\boxminus': '⊟', '\\boxtimes': '⊠', '\\boxdot': '⊡',
  '\\le': '≤', '\\leq': '≤', '\\ge': '≥', '\\geq': '≥',
  '\\ll': '≪', '\\gg': '≫', '\\prec': '≺', '\\succ': '≻', '\\preceq': '⪯', '\\succeq': '⪰',
  '\\nless': '≮', '\\ngtr': '≯', '\\nleq': '≰', '\\ngeq': '≱',
  '\\sqsubseteq': '⊑', '\\sqsupseteq': '⊒', '\\vDash': '⊨', '\\Vdash': '⊩', '\\nvdash': '⊬', '\\dashv': '⊣',
  '\\asymp': '≍', '\\between': '≬', '\\pitchfork': '⋔', '\\smile': '⌣', '\\frown': '⌢',
  '\\triangleleft': '◁', '\\triangleright': '▷',
  '\\ne': '≠', '\\neq': '≠', '\\approx': '≈', '\\equiv': '≡', '\\propto': '∝',
  '\\sim': '∼', '\\simeq': '≃', '\\cong': '≅', '\\doteq': '≐', '\\triangleq': '≜',
  '\\perp': '⊥', '\\parallel': '∥', '\\nparallel': '∦', '\\vdash': '⊢', '\\models': '⊨', '\\bowtie': '⋈',
  '\\angle': '∠', '\\measuredangle': '∡', '\\sphericalangle': '∢', '\\degree': '°', '\\prime': '′',
  '\\triangle': '△', '\\square': '□', '\\diamond': '◊', '\\lozenge': '◊', '\\blacksquare': '∎',
  '\\dots': '…', '\\cdots': '⋯', '\\vdots': '⋮', '\\ddots': '⋱',
  '\\therefore': '∴', '\\because': '∵',
  '\\to': '→', '\\rightarrow': '→', '\\leftarrow': '←', '\\leftrightarrow': '↔', '\\mapsto': '↦',
  '\\longmapsto': '⟼', '\\longrightarrow': '⟶', '\\longleftarrow': '⟵',
  '\\twoheadrightarrow': '↠', '\\twoheadleftarrow': '↞', '\\rightarrowtail': '↣',
  '\\rightleftarrows': '⇄', '\\leftrightarrows': '⇆', '\\rightleftharpoons': '⇌', '\\leftrightharpoons': '⇋',
  '\\circlearrowleft': '↺', '\\circlearrowright': '↻', '\\curvearrowright': '↷', '\\curvearrowleft': '↶',
  '\\dashrightarrow': '⇢', '\\dashleftarrow': '⇠', '\\nrightarrow': '↛', '\\nRightarrow': '⇏', '\\nLeftrightarrow': '⇎',
  '\\implies': '⇒', '\\impliedby': '⇐', '\\iff': '⇔',
  '\\Rightarrow': '⇒', '\\Leftarrow': '⇐', '\\Leftrightarrow': '⇔',
  '\\uparrow': '↑', '\\downarrow': '↓', '\\updownarrow': '↕', '\\Uparrow': '⇑', '\\Downarrow': '⇓',
  '\\nearrow': '↗', '\\searrow': '↘', '\\swarrow': '↙', '\\nwarrow': '↖',
  '\\hookrightarrow': '↪', '\\hookleftarrow': '↩',
  '\\forall': '∀', '\\exists': '∃', '\\nexists': '∄',
  '\\in': '∈', '\\notin': '∉', '\\ni': '∋', '\\subset': '⊂', '\\subseteq': '⊆',
  '\\supset': '⊃', '\\supseteq': '⊇', '\\nsubseteq': '⊈', '\\subsetneq': '⊊', '\\subsetneqq': '⫋', '\\supsetneqq': '⫌', '\\setminus': '∖',
  '\\cup': '∪', '\\cap': '∩', '\\bigcup': '⋃', '\\bigcap': '⋂', '\\bigsqcup': '⨆',
  '\\bigvee': '⋁', '\\bigwedge': '⋀', '\\bigodot': '⨀',
  '\\sqcup': '⊔', '\\sqcap': '⊓', '\\emptyset': '∅', '\\varnothing': '∅',
  '\\neg': '¬', '\\top': '⊤', '\\bot': '⊥',
  '\\land': '∧', '\\lor': '∨', '\\wedge': '∧', '\\vee': '∨',
  '\\circ': '∘', '\\oplus': '⊕', '\\ominus': '⊖', '\\otimes': '⊗', '\\oslash': '⊘', '\\odot': '⊙',
  '\\bigoplus': '⨁', '\\bigotimes': '⨂',
  '\\log': 'log', '\\ln': 'ln', '\\exp': 'exp', '\\sin': 'sin', '\\cos': 'cos',
  '\\tan': 'tan', '\\cot': 'cot', '\\sec': 'sec', '\\csc': 'csc',
  '\\arcsin': 'arcsin', '\\arccos': 'arccos', '\\arctan': 'arctan',
  '\\sinh': 'sinh', '\\cosh': 'cosh', '\\tanh': 'tanh',
  '\\det': 'det', '\\dim': 'dim', '\\deg': 'deg', '\\ker': 'ker', '\\gcd': 'gcd',
  '\\mod': 'mod', '\\bmod': 'mod', '\\arg': 'arg',
  '\\max': 'max', '\\min': 'min', '\\sup': 'sup', '\\inf': 'inf',
  '\\limsup': 'lim sup', '\\liminf': 'lim inf',
  '\\,': '\u00A0', '\\;': '\u00A0', '\\:': '\u00A0', '\\quad': '\u00A0\u00A0', '\\qquad': '\u00A0\u00A0\u00A0',
  '\\!': '', '\\left': '', '\\right': '', '\\big': '', '\\Big': '', '\\bigg': '', '\\Bigg': '',
  '\\displaystyle': '', '\\textstyle': '', '\\scriptstyle': '', '\\scriptscriptstyle': '',
  '\\limits': '', '\\nolimits': '',
  '\\{': '{', '\\}': '}', '\\|': '‖', '\\%': '%', '\\text': '',
};

const BLACKBOARD_MAP: Record<string, string> = {
  R: 'ℝ', N: 'ℕ', Z: 'ℤ', Q: 'ℚ', C: 'ℂ', P: 'ℙ', E: '𝔼', D: '𝔻', K: '𝕂',
  F: '𝔽', H: 'ℍ', A: '𝔸', S: '𝕊', T: '𝕋', I: '𝕀', '1': '𝟙',
};

function readGroup(s: string, start: number): [string, number] {
  let i = start;
  while (i < s.length && s[i] === ' ') i += 1;
  if (i >= s.length) return ['', i];
  if (s[i] === '{') {
    let depth = 1;
    let j = i + 1;
    while (j < s.length && depth > 0) {
      if (s[j] === '{') depth += 1;
      else if (s[j] === '}') depth -= 1;
      j += 1;
    }
    return [s.slice(i + 1, j - 1), j];
  }
  if (s[i] === '\\') {
    const m = s.slice(i).match(/^\\[A-Za-z]+/);
    if (m) return [m[0], i + m[0].length];
  }
  return [s[i], i + 1];
}

function renderTexNodes(tex: string, keyPrefix = 'm'): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let i = 0;

  while (i < tex.length) {
    if (tex.startsWith('\\\\', i)) {
      nodes.push(<br key={`${keyPrefix}-br-${i}`} />);
      i += 2;
      continue;
    }

    if (tex.startsWith('\\begin{', i)) {
      const endTag = tex.indexOf('}', i + 7);
      if (endTag > i + 7) {
        const env = tex.slice(i + 7, endTag).trim();
        const closeStr = `\\end{${env}}`;
        const closeIdx = tex.indexOf(closeStr, endTag + 1);
        if (closeIdx > endTag) {
          const body = tex.slice(endTag + 1, closeIdx).trim();
          const rows = body.split('\\\\').map((r) => r.trim()).filter(Boolean);
          if (env === 'cases') {
            nodes.push(
              <span key={`${keyPrefix}-env-${i}`} className="inline-flex items-center align-middle mx-1">
                <span className="text-[2.1em] font-light leading-none pr-1 select-none">{'{'}</span>
                <span className="inline-flex flex-col items-start text-[0.9em] leading-snug gap-0.5">
                  {rows.map((r, ri) => (
                    <span key={ri}>{renderTexNodes(r.replace(/&/g, '  '), `${keyPrefix}c${ri}`)}</span>
                  ))}
                </span>
              </span>,
            );
          } else {
            const leftBr = env === 'bmatrix' ? '[' : env === 'vmatrix' ? '|' : '(';
            const rightBr = env === 'bmatrix' ? ']' : env === 'vmatrix' ? '|' : ')';
            const gridRows = rows.map((r) => r.split('&').map((c) => c.trim()));
            const colCount = Math.max(1, ...gridRows.map((r) => r.length));
            nodes.push(
              <span key={`${keyPrefix}-mat-${i}`} className="inline-flex items-center align-middle mx-1">
                <span className="text-[2em] font-light leading-none px-0.5 select-none">{leftBr}</span>
                <span
                  className="inline-grid gap-x-3 gap-y-0.5 text-[0.88em] leading-tight text-center px-1"
                  style={{ gridTemplateColumns: `repeat(${colCount}, minmax(16px, auto))` }}
                >
                  {gridRows.flatMap((row, ri) =>
                    row.map((cell, ci) => (
                      <span key={`${ri}-${ci}`}>{renderTexNodes(cell, `${keyPrefix}m${ri}${ci}`)}</span>
                    )),
                  )}
                </span>
                <span className="text-[2em] font-light leading-none px-0.5 select-none">{rightBr}</span>
              </span>,
            );
          }
          i = closeIdx + closeStr.length;
          continue;
        }
      }
    }

    if (
      tex.startsWith('\\frac', i) ||
      tex.startsWith('\\dfrac', i) ||
      tex.startsWith('\\tfrac', i) ||
      tex.startsWith('\\cfrac', i)
    ) {
      const cmdLen = tex.startsWith('\\frac', i) ? 5 : 6;
      if (!/[A-Za-z]/.test(tex[i + cmdLen] ?? '')) {
        const [num, afterNum] = readGroup(tex, i + cmdLen);
        const [den, afterDen] = readGroup(tex, afterNum);
        nodes.push(
          <span
            key={`${keyPrefix}-f-${i}`}
            className="inline-flex flex-col items-center align-middle mx-1 text-[0.86em] leading-tight"
          >
            <span className="px-1 border-b border-current">{renderTexNodes(num, `${keyPrefix}n${i}`)}</span>
            <span className="px-1 pt-0.5">{renderTexNodes(den, `${keyPrefix}d${i}`)}</span>
          </span>,
        );
        i = afterDen;
        continue;
      }
    }

    if (tex.startsWith('\\ce', i) && (tex[i + 3] === '{' || tex[i + 3] === ' ')) {
      let cPos = i + 3;
      while (cPos < tex.length && tex[cPos] === ' ') cPos += 1;
      const [chemRaw, afterChem] = readGroup(tex, cPos);
      const tokens: React.ReactNode[] = [];
      let k = 0;
      while (k < chemRaw.length) {
        const rest = chemRaw.slice(k);
        if (rest.startsWith('<=>') || rest.startsWith('<->')) {
          tokens.push(<span key={`ar-${k}`} className="mx-1">⇌</span>);
          k += 3;
        } else if (rest.startsWith('->')) {
          tokens.push(<span key={`ar-${k}`} className="mx-1">→</span>);
          k += 2;
        } else if (rest.startsWith('<-')) {
          tokens.push(<span key={`ar-${k}`} className="mx-1">←</span>);
          k += 2;
        } else if (chemRaw[k] === '^') {
          const mSup = chemRaw.slice(k + 1).match(/^(\{[^}]+\}|[0-9]*[+-])/);
          const supText = mSup ? mSup[1].replace(/^\{|\}$/g, '') : '↑';
          tokens.push(<sup key={`sp-${k}`} className="text-[0.72em]">{supText}</sup>);
          k += 1 + (mSup ? mSup[0].length : 0);
        } else if (chemRaw[k] === 'v' && (k === 0 || chemRaw[k - 1] === ' ')) {
          tokens.push(<span key={`pr-${k}`} className="mx-0.5">↓</span>);
          k += 1;
        } else if (
          /[0-9]/.test(chemRaw[k]) &&
          k > 0 &&
          /[A-Za-z)\]]/.test(chemRaw[k - 1])
        ) {
          const mSub = chemRaw.slice(k).match(/^[0-9]+/);
          const subStr = mSub ? mSub[0] : chemRaw[k];
          tokens.push(<sub key={`sb-${k}`} className="text-[0.72em]">{subStr}</sub>);
          k += subStr.length;
        } else {
          tokens.push(chemRaw[k]);
          k += 1;
        }
      }
      nodes.push(
        <span key={`${keyPrefix}-ce-${i}`} className="not-italic font-sans inline-flex items-baseline">
          {tokens}
        </span>,
      );
      i = afterChem;
      continue;
    }

    if (tex.startsWith('\\binom', i)) {
      const [top, afterTop] = readGroup(tex, i + 6);
      const [bot, afterBot] = readGroup(tex, afterTop);
      nodes.push(
        <span key={`${keyPrefix}-bin-${i}`} className="inline-flex items-center mx-0.5 align-middle">
          <span className="text-[1.45em] font-light leading-none">(</span>
          <span className="inline-flex flex-col items-center text-[0.78em] leading-tight px-0.5">
            <span>{renderTexNodes(top, `${keyPrefix}bt${i}`)}</span>
            <span>{renderTexNodes(bot, `${keyPrefix}bb${i}`)}</span>
          </span>
          <span className="text-[1.45em] font-light leading-none">)</span>
        </span>,
      );
      i = afterBot;
      continue;
    }

    if (tex.startsWith('\\sqrt', i)) {
      let cursor = i + 5;
      let nth: string | null = null;
      if (tex[cursor] === '[') {
        const close = tex.indexOf(']', cursor + 1);
        if (close > cursor) {
          nth = tex.slice(cursor + 1, close);
          cursor = close + 1;
        }
      }
      const [radicand, after] = readGroup(tex, cursor);
      nodes.push(
        <span key={`${keyPrefix}-r-${i}`} className="inline-flex items-baseline mx-0.5">
          {nth && <sup className="text-[0.65em] mr-[-2px]">{renderTexNodes(nth, `${keyPrefix}rn${i}`)}</sup>}
          <span className="font-normal">√</span>
          <span className="border-t border-current px-0.5">{renderTexNodes(radicand, `${keyPrefix}r${i}`)}</span>
        </span>,
      );
      i = after;
      continue;
    }

    if (
      tex.startsWith('\\bar', i) ||
      tex.startsWith('\\hat', i) ||
      tex.startsWith('\\vec', i) ||
      tex.startsWith('\\overline', i) ||
      tex.startsWith('\\underline', i) ||
      tex.startsWith('\\overrightarrow', i) ||
      tex.startsWith('\\overleftarrow', i) ||
      tex.startsWith('\\widetilde', i) ||
      tex.startsWith('\\widehat', i) ||
      tex.startsWith('\\tilde', i) ||
      tex.startsWith('\\ddot', i) ||
      tex.startsWith('\\dot', i)
    ) {
      const cmd = tex.startsWith('\\overrightarrow', i)
        ? '\\overrightarrow'
        : tex.startsWith('\\overleftarrow', i)
          ? '\\overleftarrow'
          : tex.startsWith('\\underline', i)
            ? '\\underline'
            : tex.startsWith('\\widetilde', i)
              ? '\\widetilde'
              : tex.startsWith('\\widehat', i)
                ? '\\widehat'
                : tex.startsWith('\\overline', i)
                  ? '\\overline'
                  : tex.startsWith('\\tilde', i)
                    ? '\\tilde'
                    : tex.startsWith('\\ddot', i)
                      ? '\\ddot'
                      : tex.startsWith('\\dot', i)
                        ? '\\dot'
                        : tex.startsWith('\\vec', i)
                          ? '\\vec'
                          : tex.startsWith('\\hat', i)
                            ? '\\hat'
                            : '\\bar';
      const [inner, after] = readGroup(tex, i + cmd.length);
      if (cmd === '\\underline') {
        nodes.push(
          <span key={`${keyPrefix}-ul-${i}`} className="inline-block border-b border-current leading-none pb-0.5">
            {renderTexNodes(inner, `${keyPrefix}ul${i}`)}
          </span>,
        );
      } else if (
        cmd === '\\vec' ||
        cmd === '\\overrightarrow' ||
        cmd === '\\overleftarrow' ||
        cmd === '\\dot' ||
        cmd === '\\ddot' ||
        cmd === '\\hat' ||
        cmd === '\\widehat' ||
        cmd === '\\tilde' ||
        cmd === '\\widetilde'
      ) {
        const mark =
          cmd === '\\overleftarrow'
            ? '←'
            : cmd === '\\vec' || cmd === '\\overrightarrow'
              ? '→'
              : cmd === '\\dot'
                ? '˙'
                : cmd === '\\ddot'
                  ? '¨'
                  : cmd === '\\hat' || cmd === '\\widehat'
                    ? '^'
                    : '~';
        nodes.push(
          <span key={`${keyPrefix}-v-${i}`} className="inline-flex flex-col items-center leading-none align-baseline mx-0.5">
            <span className="text-[0.65em] -mb-0.5 not-italic">{mark}</span>
            <span>{renderTexNodes(inner, `${keyPrefix}v${i}`)}</span>
          </span>,
        );
      } else {
        nodes.push(
          <span key={`${keyPrefix}-b-${i}`} className="inline-block border-t border-current leading-none pt-0.5">
            {renderTexNodes(inner, `${keyPrefix}b${i}`)}
          </span>,
        );
      }
      i = after;
      continue;
    }

    if (tex[i] === '^' || tex[i] === '_') {
      const isSup = tex[i] === '^';
      const [grp, after] = readGroup(tex, i + 1);
      nodes.push(
        isSup ? (
          <sup key={`${keyPrefix}-sup-${i}`} className="text-[0.72em] leading-none">
            {renderTexNodes(grp, `${keyPrefix}p${i}`)}
          </sup>
        ) : (
          <sub key={`${keyPrefix}-sub-${i}`} className="text-[0.72em] leading-none">
            {renderTexNodes(grp, `${keyPrefix}u${i}`)}
          </sub>
        ),
      );
      i = after;
      continue;
    }

    if (tex[i] === '\\') {
      const cmdMatch = tex.slice(i).match(/^\\([A-Za-z]+|[,;:!{}|%])/);
      if (cmdMatch) {
        const full = cmdMatch[0];
        if ((full === '\\left' || full === '\\right') && tex[i + full.length] === '.') {
          i += full.length + 1;
          continue;
        }
        if (
          full === '\\text' ||
          full === '\\mathrm' ||
          full === '\\operatorname' ||
          full === '\\mathsf' ||
          full === '\\textbf' ||
          full === '\\mathbf' ||
          full === '\\boldsymbol' ||
          full === '\\textit' ||
          full === '\\mathit'
        ) {
          const [txt, after] = readGroup(tex, i + full.length);
          const isBold = full === '\\textbf' || full === '\\mathbf' || full === '\\boldsymbol';
          const isItalic = full === '\\textit' || full === '\\mathit';
          nodes.push(
            <span
              key={`${keyPrefix}-t-${i}`}
              className={`${isItalic ? 'italic' : 'not-italic'} ${isBold ? 'font-bold' : ''} font-sans`}
            >
              {txt}
            </span>,
          );
          i = after;
          continue;
        }
        if (full === '\\mathbb') {
          const [sym, after] = readGroup(tex, i + 7);
          nodes.push(
            <span key={`${keyPrefix}-bb-${i}`} className="not-italic font-bold">
              {BLACKBOARD_MAP[sym.trim()] ?? sym}
            </span>,
          );
          i = after;
          continue;
        }
        if (full === '\\mathcal') {
          const CALLIGRAPHIC_MAP: Record<string, string> = {
            A: '𝒜', B: 'ℬ', C: '𝒞', D: '𝒟', E: 'ℰ', F: 'ℱ', G: '𝒢', H: 'ℋ',
            I: 'ℐ', J: '𝒥', K: '𝒦', L: 'ℒ', M: 'ℳ', N: '𝒩', O: '𝒪', P: '𝒫',
            Q: '𝒬', R: 'ℛ', S: '𝒮', T: '𝒯', U: '𝒰', V: '𝒱', W: '𝒲', X: '𝒳',
            Y: '𝒴', Z: '𝒵',
          };
          const [sym, after] = readGroup(tex, i + 8);
          nodes.push(
            <span key={`${keyPrefix}-cal-${i}`} className="italic font-serif font-semibold">
              {CALLIGRAPHIC_MAP[sym.trim()] ?? sym}
            </span>,
          );
          i = after;
          continue;
        }
        if (full === '\\mathfrak') {
          const FRAK_MAP: Record<string, string> = {
            g: '𝔤', h: '𝔥', p: '𝔭', m: '𝔪', S: '𝔖', R: 'ℜ', I: 'ℑ',
          };
          const [sym, after] = readGroup(tex, i + 9);
          nodes.push(
            <span key={`${keyPrefix}-frk-${i}`} className="not-italic font-serif">
              {FRAK_MAP[sym.trim()] ?? sym}
            </span>,
          );
          i = after;
          continue;
        }
        if (full === '\\ket' || full === '\\bra' || full === '\\braket') {
          const [inner, after] = readGroup(tex, i + full.length);
          nodes.push(
            <span key={`${keyPrefix}-bk-${i}`} className="not-italic mx-0.5">
              {full === '\\ket' ? '|' : '⟨'}
              {renderTexNodes(inner, `${keyPrefix}bk${i}`)}
              {full === '\\bra' ? '|' : '⟩'}
            </span>,
          );
          i = after;
          continue;
        }
        if (full === '\\cancel') {
          const [inner, after] = readGroup(tex, i + 7);
          nodes.push(
            <span key={`${keyPrefix}-cn-${i}`} className="line-through opacity-80 mx-0.5">
              {renderTexNodes(inner, `${keyPrefix}cn${i}`)}
            </span>,
          );
          i = after;
          continue;
        }
        if (full === '\\xleftarrow' || full === '\\xrightarrow') {
          let cursor = i + full.length;
          let subLbl: string | null = null;
          if (tex[cursor] === '[') {
            const closeBr = tex.indexOf(']', cursor + 1);
            if (closeBr > cursor) {
              subLbl = tex.slice(cursor + 1, closeBr);
              cursor = closeBr + 1;
            }
          }
          const [lbl, after] = readGroup(tex, cursor);
          const arrowChar = full === '\\xleftarrow' ? '⟵' : '⟶';
          nodes.push(
            <span key={`${keyPrefix}-xar-${i}`} className="inline-flex flex-col items-center align-middle leading-none mx-1">
              {lbl && <span className="text-[0.65em]">{renderTexNodes(lbl, `${keyPrefix}xll${i}`)}</span>}
              <span>{arrowChar}</span>
              {subLbl && <span className="text-[0.65em]">{renderTexNodes(subLbl, `${keyPrefix}xls${i}`)}</span>}
            </span>,
          );
          i = after;
          continue;
        }
        if (full === '\\stackrel') {
          const [top, a1] = readGroup(tex, i + 9);
          const [bot, a2] = readGroup(tex, a1);
          nodes.push(
            <span key={`${keyPrefix}-stk-${i}`} className="inline-flex flex-col items-center align-middle leading-none mx-0.5">
              <span className="text-[0.62em]">{renderTexNodes(top, `${keyPrefix}st${i}`)}</span>
              <span>{renderTexNodes(bot, `${keyPrefix}sb${i}`)}</span>
            </span>,
          );
          i = a2;
          continue;
        }
        if (full === '\\boxed') {
          const [inner, after] = readGroup(tex, i + 6);
          nodes.push(
            <span key={`${keyPrefix}-box-${i}`} className="inline-block border border-current px-1.5 py-0.5 rounded mx-0.5">
              {renderTexNodes(inner, `${keyPrefix}bx${i}`)}
            </span>,
          );
          i = after;
          continue;
        }
        if (full === '\\pmod') {
          const [inner, after] = readGroup(tex, i + 5);
          nodes.push(
            <span key={`${keyPrefix}-pm-${i}`} className="not-italic mx-1">
              (mod {renderTexNodes(inner, `${keyPrefix}pm${i}`)})
            </span>,
          );
          i = after;
          continue;
        }
        if (full === '\\overbrace' || full === '\\underbrace') {
          const [inner, after] = readGroup(tex, i + full.length);
          const isOver = full === '\\overbrace';
          nodes.push(
            <span
              key={`${keyPrefix}-brace-${i}`}
              className={`inline-block mx-0.5 ${isOver ? 'border-t-2 pt-0.5' : 'border-b-2 pb-0.5'} border-current`}
            >
              {renderTexNodes(inner, `${keyPrefix}br${i}`)}
            </span>,
          );
          i = after;
          continue;
        }
        if (full === '\\overset' || full === '\\underset') {
          const isUnder = full === '\\underset';
          const [first, a1] = readGroup(tex, i + full.length);
          const [second, a2] = readGroup(tex, a1);
          nodes.push(
            <span key={`${keyPrefix}-ov-${i}`} className="inline-flex flex-col items-center align-middle leading-none mx-0.5">
              {!isUnder && <span className="text-[0.62em]">{renderTexNodes(first, `${keyPrefix}ot${i}`)}</span>}
              <span>{renderTexNodes(second, `${keyPrefix}ob${i}`)}</span>
              {isUnder && <span className="text-[0.62em]">{renderTexNodes(first, `${keyPrefix}ou${i}`)}</span>}
            </span>,
          );
          i = a2;
          continue;
        }
        const rep = GREEK_MAP[full] ?? cmdMatch[1];
        const isBigOp = ['∑', '∏', '∐', '∫', '∬', '∭', '⨌', '∮', '∯', '⋃', '⋂', '⨆', '⋁', '⋀', '⨁', '⨂', '⨀', '⨄'].includes(rep)
          || ['\\lim', '\\limsup', '\\liminf', '\\sup', '\\inf'].includes(full);
        if (isBigOp) {
          let cursor = i + full.length;
          let sub: string | null = null;
          let sup: string | null = null;
          for (let pass = 0; pass < 2; pass++) {
            while (cursor < tex.length && tex[cursor] === ' ') cursor += 1;
            if (tex[cursor] === '_' && sub === null) {
              const [grp, next] = readGroup(tex, cursor + 1);
              sub = grp;
              cursor = next;
            } else if (tex[cursor] === '^' && sup === null) {
              const [grp, next] = readGroup(tex, cursor + 1);
              sup = grp;
              cursor = next;
            }
          }
          if (sub !== null || sup !== null) {
            nodes.push(
              <span
                key={`${keyPrefix}-op-${i}`}
                className="inline-flex flex-col items-center align-middle mx-1 leading-none not-italic"
              >
                {sup && <span className="text-[0.65em] mb-0.5">{renderTexNodes(sup, `${keyPrefix}osup${i}`)}</span>}
                <span className={full === '\\lim' ? 'text-[0.95em] font-serif' : 'text-[1.32em]'}>
                  {full === '\\lim' ? 'lim' : rep}
                </span>
                {sub && <span className="text-[0.65em] mt-0.5">{renderTexNodes(sub, `${keyPrefix}osub${i}`)}</span>}
              </span>,
            );
            i = cursor;
            continue;
          }
        }
        nodes.push(
          <span
            key={`${keyPrefix}-g-${i}`}
            className={isBigOp ? 'text-[1.28em] align-middle mx-0.5 not-italic' : 'not-italic mx-0.5'}
          >
            {full === '\\lim' ? 'lim' : rep}
          </span>,
        );
        i += full.length;
        continue;
      }
    }

    if (tex[i] === '{' || tex[i] === '}') {
      i += 1;
      continue;
    }

    let j = i + 1;
    while (j < tex.length && !'\\^_{}'.includes(tex[j])) j += 1;
    nodes.push(<span key={`${keyPrefix}-s-${i}`}>{tex.slice(i, j)}</span>);
    i = j;
  }

  return nodes;
}

export const InlineMathSpan: React.FC<{ tex: string; theme: NotesThemePreset }> = ({ tex, theme }) => (
  <span
    title={tex}
    className="inline-flex items-baseline px-1.5 py-0.5 rounded mx-0.5 italic font-serif"
    style={{ background: theme.cardBg, color: theme.heading, fontFamily: 'Cambria Math, Georgia, serif' }}
  >
    {renderTexNodes(tex)}
  </span>
);

export const MathBlockView: React.FC<{ tex: string; theme: NotesThemePreset }> = ({ tex, theme }) => (
  <div
    className="my-3 px-4 py-3 rounded-xl border text-center overflow-x-auto italic text-lg"
    style={{
      background: theme.cardBg,
      borderColor: theme.border,
      color: theme.heading,
      fontFamily: 'Cambria Math, Georgia, serif',
    }}
    title={`LaTeX : ${tex}`}
  >
    {tex.split(/\r?\n/).map((line, idx) => (
      <div key={idx} className="my-1">
        {renderTexNodes(line, `blk-${idx}`)}
      </div>
    ))}
  </div>
);

interface FlowNode {
  id: string;
  label: string;
  shape: 'rect' | 'round' | 'diamond' | 'circle';
}

interface FlowEdge {
  from: string;
  to: string;
  label?: string;
}

function parseFlowchart(code: string): { dir: 'LR' | 'TD'; nodes: FlowNode[]; edges: FlowEdge[] } {
  const lines = code.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let dir: 'LR' | 'TD' = 'TD';
  const nodeMap = new Map<string, FlowNode>();
  const edges: FlowEdge[] = [];

  const registerToken = (tok: string): string => {
    const clean = tok.trim();
    const diamond = clean.match(/^([A-Za-z0-9_-]+)\{([^}]+)\}$/);
    if (diamond) {
      nodeMap.set(diamond[1], { id: diamond[1], label: diamond[2], shape: 'diamond' });
      return diamond[1];
    }
    const circle = clean.match(/^([A-Za-z0-9_-]+)\(\(([^)]+)\)\)$/);
    if (circle) {
      nodeMap.set(circle[1], { id: circle[1], label: circle[2], shape: 'circle' });
      return circle[1];
    }
    const round = clean.match(/^([A-Za-z0-9_-]+)\(([^)]+)\)$/);
    if (round) {
      nodeMap.set(round[1], { id: round[1], label: round[2], shape: 'round' });
      return round[1];
    }
    const rect = clean.match(/^([A-Za-z0-9_-]+)\[([^\]]+)\]$/);
    if (rect) {
      nodeMap.set(rect[1], { id: rect[1], label: rect[2], shape: 'rect' });
      return rect[1];
    }
    const plain = clean.replace(/[^A-Za-z0-9_-]/g, '');
    if (plain && !nodeMap.has(plain)) {
      nodeMap.set(plain, { id: plain, label: plain, shape: 'rect' });
    }
    return plain;
  };

  for (const line of lines) {
    if (line.startsWith('%%')) continue;
    const hdr = line.match(/^(?:flowchart|graph)\s+(LR|RL|TD|TB)/i);
    if (hdr) {
      dir = hdr[1].toUpperCase() === 'LR' || hdr[1].toUpperCase() === 'RL' ? 'LR' : 'TD';
      continue;
    }
    const edgeMatch = line.match(/^(.+?)\s*(?:--+>|==+>|\.-+>)(?:\|([^|]+)\|)?\s*(.+)$/);
    if (edgeMatch) {
      const fromId = registerToken(edgeMatch[1]);
      const toId = registerToken(edgeMatch[3]);
      if (fromId && toId) {
        edges.push({ from: fromId, to: toId, label: edgeMatch[2]?.trim() });
      }
    } else if (/^[A-Za-z0-9_-]+[\[(\{]/.test(line)) {
      registerToken(line);
    }
  }

  return { dir, nodes: Array.from(nodeMap.values()), edges };
}

function normalizeMermaidSvgForExport(svgMarkup: string): string {
  const vbMatch = svgMarkup.match(/viewBox=["'][\d.+-]+\s+[\d.+-]+\s+([\d.]+)\s+([\d.]+)["']/i);
  if (!vbMatch) return svgMarkup;
  const w = Math.max(120, Math.ceil(parseFloat(vbMatch[1]) || 600));
  const h = Math.max(60, Math.ceil(parseFloat(vbMatch[2]) || 300));
  return svgMarkup.replace(/<svg\b([^>]*)>/i, (_full, attrs: string) => {
    const cleaned = attrs
      .replace(/\swidth=["'][^"']*["']/gi, '')
      .replace(/\sheight=["'][^"']*["']/gi, '');
    return `<svg${cleaned} width="${w}" height="${h}">`;
  });
}

const MERMAID_HEADER_RE =
  /^(?:flowchart|graph|sequenceDiagram|erDiagram|gantt|pie|mindmap|gitGraph|stateDiagram(?:-v2)?|classDiagram|journey|quadrantChart|timeline|sankey-beta|xychart-beta)\b/i;

let mermaidRenderQueue: Promise<void> = Promise.resolve();

function enqueueMermaidTask<T>(fn: () => Promise<T>): Promise<T> {
  const next = mermaidRenderQueue.then(fn, fn);
  mermaidRenderQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

function cleanMermaidSource(src: string): string {
  return src
    .replace(/[\u200B\uFEFF]/g, '')
    .replace(/\u00A0/g, ' ')
    .trim();
}

function splitConcatenatedMermaidDiagrams(src: string): string[] {
  const lines = src.split(/\r?\n/);
  const chunks: string[][] = [];
  let cur: string[] = [];
  for (const ln of lines) {
    const t = ln.trim();
    if (MERMAID_HEADER_RE.test(t) && cur.some((l) => l.trim() && !l.trim().startsWith('%%'))) {
      chunks.push(cur);
      cur = [ln];
    } else {
      cur.push(ln);
    }
  }
  if (cur.some((l) => l.trim())) chunks.push(cur);
  return chunks.map((c) => c.join('\n').trim()).filter(Boolean);
}

async function renderMermaidSvgResilient(
  renderId: string,
  source: string,
  initConfig: Parameters<typeof mermaid.initialize>[0],
): Promise<string> {
  const cleaned = cleanMermaidSource(source);
  return enqueueMermaidTask(async () => {
    mermaid.initialize(initConfig);
    try {
      const { svg } = await mermaid.render(renderId, cleaned);
      return svg;
    } catch (primaryErr) {
      if (typeof document !== 'undefined') {
        document.getElementById(`d${renderId}`)?.remove();
      }
      const subDiagrams = splitConcatenatedMermaidDiagrams(cleaned);
      if (subDiagrams.length > 1) {
        const svgs: string[] = [];
        for (let si = 0; si < subDiagrams.length; si += 1) {
          const subId = `${renderId}_sub${si}`;
          try {
            const { svg } = await mermaid.render(subId, subDiagrams[si]);
            svgs.push(svg);
          } catch {
            if (typeof document !== 'undefined') {
              document.getElementById(`d${subId}`)?.remove();
            }
          }
        }
        if (svgs.length > 0) {
          return `<div class="flex flex-col gap-3">${svgs.join('')}</div>`;
        }
      }
      throw primaryErr;
    }
  });
}

export async function preRenderMermaidSvgs(mdTexts: string[]): Promise<Record<string, string>> {
  const blocks = new Set<string>();
  for (const md of mdTexts) {
    const lines = md.split(/\r?\n/);
    let i = 0;
    while (i < lines.length) {
      const trimmed = lines[i].trimStart();
      const fm = trimmed.match(/^(`{3,}|~{3,})(.*)$/);
      if (fm) {
        const fChar = fm[1][0];
        const fLen = fm[1].length;
        const lang = fm[2].trim().toLowerCase();
        i += 1;
        const buf: string[] = [];
        while (i < lines.length) {
          const ct = lines[i].trim();
          let isClose = ct.length >= fLen;
          if (isClose) {
            for (let ci = 0; ci < ct.length; ci += 1) {
              if (ct[ci] !== fChar) {
                isClose = false;
                break;
              }
            }
          }
          if (isClose) break;
          buf.push(lines[i]);
          i += 1;
        }
        if (i < lines.length) i += 1;
        if (lang === 'mermaid') {
          const code = buf.join('\n').trim();
          if (code) blocks.add(code);
        }
        continue;
      }
      i += 1;
    }
  }

  const out: Record<string, string> = {};
  if (blocks.size === 0 || typeof document === 'undefined') return out;

  const exportInitConfig = {
    startOnLoad: false,
    securityLevel: 'loose' as const,
    theme: 'default' as const,
    flowchart: { curve: 'basis' as const, useMaxWidth: false },
    sequence: { useMaxWidth: false },
    er: { useMaxWidth: false },
    gantt: { useMaxWidth: false },
  };

  let idx = 0;
  for (const code of blocks) {
    idx += 1;
    const renderId = `nb_exp_mmd_${idx}_${Date.now().toString(36)}`;
    try {
      const svg = await renderMermaidSvgResilient(renderId, code, exportInitConfig);
      out[code] = svg.startsWith('<div') ? svg : normalizeMermaidSvgForExport(svg);
    } catch {
      document.getElementById(`d${renderId}`)?.remove();
    }
  }
  return out;
}

export const MermaidBlockView: React.FC<{ code: string; theme: NotesThemePreset }> = ({
  code,
  theme,
}) => {
  const [showRaw, setShowRaw] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [renderedSvg, setRenderedSvg] = useState<string | null>(null);
  const [mermaidError, setMermaidError] = useState<string | null>(null);
  const dragStartRef = useRef<{ mx: number; my: number; px: number; py: number } | null>(null);
  const reactUid = useId();
  const firstLine = code.trim().split(/\r?\n/)[0]?.trim().toLowerCase() ?? '';

  useEffect(() => {
    if (showRaw) return;
    const trimmed = code.trim();
    if (!trimmed) {
      setRenderedSvg(null);
      setMermaidError(null);
      return;
    }
    let cancelled = false;
    const renderId = `nb_mmd_${reactUid.replace(/[^a-zA-Z0-9_-]/g, '')}_${Date.now().toString(36)}`;
    try {
      void renderMermaidSvgResilient(renderId, trimmed, {
        startOnLoad: false,
        securityLevel: 'loose',
        theme: theme.isDark ? 'dark' : 'default',
        themeVariables: {
          primaryColor: theme.appBg,
          primaryTextColor: theme.heading,
          primaryBorderColor: theme.accent,
          lineColor: theme.accent,
          secondaryColor: theme.sidebarBg,
          tertiaryColor: theme.cardBg,
          background: theme.cardBg,
          mainBkg: theme.appBg,
          nodeBorder: theme.accent,
          clusterBkg: theme.sidebarBg,
          clusterBorder: theme.border,
          textColor: theme.text,
          fontFamily: 'Inter, system-ui, sans-serif',
        },
        flowchart: {
          curve: 'basis',
          useMaxWidth: false,
        },
        sequence: {
          useMaxWidth: false,
        },
        er: {
          useMaxWidth: false,
        },
        gantt: {
          useMaxWidth: false,
        },
      })
        .then((svg) => {
          if (cancelled) return;
          setRenderedSvg(svg);
          setMermaidError(null);
        })
        .catch((err) => {
          if (cancelled) return;
          setMermaidError(String(err instanceof Error ? err.message : err));
          setRenderedSvg(null);
          if (typeof document !== 'undefined') {
            document.getElementById(`d${renderId}`)?.remove();
          }
        });
    } catch (err) {
      setMermaidError(String(err instanceof Error ? err.message : err));
      setRenderedSvg(null);
    }
    return () => {
      cancelled = true;
    };
  }, [
    code,
    showRaw,
    reactUid,
    theme.isDark,
    theme.accent,
    theme.appBg,
    theme.sidebarBg,
    theme.cardBg,
    theme.border,
    theme.text,
    theme.heading,
  ]);

  const renderDiagram = () => {
    if (firstLine.startsWith('pie')) {
      const slices: Array<{ label: string; value: number }> = [];
      for (const l of code.split(/\r?\n/)) {
        const m = l.match(/"([^"]+)"\s*:\s*([\d.]+)/);
        if (m) slices.push({ label: m[1], value: Math.max(0.01, parseFloat(m[2])) });
      }
      if (slices.length > 0) {
        const total = slices.reduce((s, x) => s + x.value, 0);
        const palette = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899'];
        let angle = -Math.PI / 2;
        const cx = 86;
        const cy = 86;
        const r = 68;
        return (
          <div className="flex flex-wrap items-center justify-center gap-6 py-2">
            <svg width={172} height={172} viewBox="0 0 172 172">
              {slices.map((s, idx) => {
                const span = (s.value / total) * Math.PI * 2;
                const x1 = cx + r * Math.cos(angle);
                const y1 = cy + r * Math.sin(angle);
                angle += span;
                const x2 = cx + r * Math.cos(angle);
                const y2 = cy + r * Math.sin(angle);
                const large = span > Math.PI ? 1 : 0;
                const d = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`;
                return <path key={idx} d={d} fill={palette[idx % palette.length]} stroke={theme.cardBg} strokeWidth={2} />;
              })}
            </svg>
            <div className="space-y-1.5 text-xs">
              {slices.map((s, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span
                    className="inline-block w-3 h-3 rounded-sm"
                    style={{ background: palette[idx % palette.length] }}
                  />
                  <span style={{ color: theme.text }}>{s.label}</span>
                  <span style={{ color: theme.muted }}>({Math.round((s.value / total) * 100)}%)</span>
                </div>
              ))}
            </div>
          </div>
        );
      }
    }

    if (firstLine.startsWith('sequencediagram')) {
      const participants: string[] = [];
      const msgs: Array<{ from: string; to: string; text: string; dashed: boolean }> = [];
      for (const l of code.split(/\r?\n/)) {
        const pm = l.trim().match(/^participant\s+(.+)$/i);
        if (pm && !participants.includes(pm[1].trim())) participants.push(pm[1].trim());
        const mm = l.trim().match(/^([^->\s]+)\s*(-->>|->>|-->|->)\s*([^:]+):\s*(.*)$/);
        if (mm) {
          const from = mm[1].trim();
          const to = mm[3].trim();
          if (!participants.includes(from)) participants.push(from);
          if (!participants.includes(to)) participants.push(to);
          msgs.push({ from, to, text: mm[4].trim(), dashed: mm[2].startsWith('--') });
        }
      }
      if (participants.length > 0) {
        const colW = 155;
        const svgW = Math.max(320, participants.length * colW + 40);
        const svgH = 74 + msgs.length * 44;
        return (
          <svg width={svgW} height={svgH} className="overflow-visible select-none">
            <defs>
              <marker id="seqArrow" markerWidth="8" markerHeight="8" refX="7" refY="3.5" orient="auto">
                <polygon points="0 0, 8 3.5, 0 7" fill={theme.accent} />
              </marker>
            </defs>
            {participants.map((p, idx) => {
              const x = 60 + idx * colW;
              return (
                <g key={p}>
                  <line x1={x} y1={42} x2={x} y2={svgH - 12} stroke={theme.border} strokeDasharray="4 4" />
                  <rect x={x - 52} y={8} width={104} height={30} rx={8} fill={theme.appBg} stroke={theme.accent} />
                  <text x={x} y={27} textAnchor="middle" fill={theme.heading} fontSize={12} fontWeight={600}>
                    {p.slice(0, 14)}
                  </text>
                </g>
              );
            })}
            {msgs.map((m, idx) => {
              const x1 = 60 + participants.indexOf(m.from) * colW;
              const x2 = 60 + participants.indexOf(m.to) * colW;
              const y = 72 + idx * 44;
              return (
                <g key={idx}>
                  <line
                    x1={x1}
                    y1={y}
                    x2={x2}
                    y2={y}
                    stroke={theme.accent}
                    strokeWidth={1.7}
                    strokeDasharray={m.dashed ? '5 4' : undefined}
                    markerEnd="url(#seqArrow)"
                  />
                  <text x={(x1 + x2) / 2} y={y - 7} textAnchor="middle" fill={theme.text} fontSize={11}>
                    {m.text.slice(0, 32)}
                  </text>
                </g>
              );
            })}
          </svg>
        );
      }
    }

    const { dir, nodes, edges } = parseFlowchart(code);
    if (nodes.length === 0) {
      return (
        <pre className="text-xs font-mono opacity-80 overflow-x-auto">{code}</pre>
      );
    }

    const isLR = dir === 'LR';
    const nodeW = 148;
    const nodeH = 44;
    const gap = 46;
    const positions = new Map<string, { x: number; y: number }>();
    nodes.forEach((n, idx) => {
      positions.set(n.id, {
        x: isLR ? 16 + idx * (nodeW + gap) : 24,
        y: isLR ? 26 : 16 + idx * (nodeH + gap),
      });
    });

    const svgW = isLR ? Math.max(300, 32 + nodes.length * (nodeW + gap) - gap) : 240;
    const svgH = isLR ? 102 : Math.max(120, 32 + nodes.length * (nodeH + gap) - gap);

    return (
      <svg width={svgW} height={svgH} className="overflow-visible select-none">
        <defs>
          <marker id="flowArrow" markerWidth="8" markerHeight="8" refX="7" refY="3.5" orient="auto">
            <polygon points="0 0, 8 3.5, 0 7" fill={theme.accent} />
          </marker>
        </defs>
        {edges.map((e, idx) => {
          const p1 = positions.get(e.from);
          const p2 = positions.get(e.to);
          if (!p1 || !p2) return null;
          const x1 = isLR ? p1.x + nodeW : p1.x + nodeW / 2;
          const y1 = isLR ? p1.y + nodeH / 2 : p1.y + nodeH;
          const x2 = isLR ? p2.x - 4 : p2.x + nodeW / 2;
          const y2 = isLR ? p2.y + nodeH / 2 : p2.y - 4;
          return (
            <g key={idx}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={theme.accent}
                strokeWidth={1.8}
                markerEnd="url(#flowArrow)"
              />
              {e.label && (
                <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 5} textAnchor="middle" fill={theme.muted} fontSize={10}>
                  {e.label}
                </text>
              )}
            </g>
          );
        })}
        {nodes.map((n) => {
          const p = positions.get(n.id)!;
          return (
            <g key={n.id}>
              <rect
                x={p.x}
                y={p.y}
                width={nodeW}
                height={nodeH}
                rx={n.shape === 'round' || n.shape === 'circle' ? 20 : n.shape === 'diamond' ? 2 : 9}
                fill={theme.appBg}
                stroke={theme.accent}
                strokeWidth={1.5}
              />
              <text
                x={p.x + nodeW / 2}
                y={p.y + nodeH / 2 + 4}
                textAnchor="middle"
                fill={theme.heading}
                fontSize={12}
                fontWeight={500}
              >
                {n.label.length > 20 ? `${n.label.slice(0, 19)}…` : n.label}
              </text>
            </g>
          );
        })}
      </svg>
    );
  };

  return (
    <div
      className="my-3 rounded-xl border overflow-hidden"
      style={{ background: theme.cardBg, borderColor: theme.border }}
    >
      <div
        className="flex items-center justify-between gap-2 px-3 py-1.5 text-[11px] border-b"
        style={{ borderColor: theme.border, color: theme.muted }}
      >
        <span className="font-semibold uppercase tracking-wider">Diagramme Mermaid</span>
        <div className="flex items-center gap-1.5">
          {!showRaw && (
            <>
              <button
                type="button"
                onClick={() => {
                  const rawSvg = renderedSvg;
                  if (!rawSvg) return;
                  const firstSvg = rawSvg.match(/<svg[\s\S]*?<\/svg>/i)?.[0] ?? rawSvg;
                  const blob = new Blob([firstSvg], { type: 'image/svg+xml;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `diagramme-mermaid-${Date.now()}.svg`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                disabled={!renderedSvg}
                className="px-1.5 py-0.5 rounded border text-[10px] hover:opacity-80 cursor-pointer disabled:opacity-40 inline-flex items-center gap-1"
                style={{ borderColor: theme.border, color: theme.text }}
                title="Exporter ce diagramme en SVG"
              >
                <Download className="w-3 h-3" /> SVG
              </button>
              <button
                type="button"
                onClick={() => {
                  const rawSvg = renderedSvg;
                  if (!rawSvg) return;
                  const firstSvg = rawSvg.match(/<svg[\s\S]*?<\/svg>/i)?.[0] ?? rawSvg;
                  const normalized = normalizeMermaidSvgForExport(firstSvg);
                  const wM = normalized.match(/width=["'](\d+)["']/i);
                  const hM = normalized.match(/height=["'](\d+)["']/i);
                  const w = wM ? parseInt(wM[1], 10) : 800;
                  const h = hM ? parseInt(hM[1], 10) : 450;
                  const img = new Image();
                  const url = URL.createObjectURL(new Blob([normalized], { type: 'image/svg+xml;charset=utf-8' }));
                  img.onload = () => {
                    const canvas = document.createElement('canvas');
                    canvas.width = w * 2;
                    canvas.height = h * 2;
                    const ctx = canvas.getContext('2d');
                    if (ctx) {
                      ctx.fillStyle = theme.isDark ? '#0f172a' : '#ffffff';
                      ctx.fillRect(0, 0, canvas.width, canvas.height);
                      ctx.scale(2, 2);
                      ctx.drawImage(img, 0, 0, w, h);
                      const pngUrl = canvas.toDataURL('image/png');
                      const a = document.createElement('a');
                      a.href = pngUrl;
                      a.download = `diagramme-mermaid-${Date.now()}.png`;
                      a.click();
                    }
                    URL.revokeObjectURL(url);
                  };
                  img.src = url;
                }}
                disabled={!renderedSvg}
                className="px-1.5 py-0.5 rounded border text-[10px] hover:opacity-80 cursor-pointer disabled:opacity-40 inline-flex items-center gap-1"
                style={{ borderColor: theme.border, color: theme.text }}
                title="Exporter ce diagramme en PNG haute définition"
              >
                <Download className="w-3 h-3" /> PNG
              </button>
            </>
          )}
          {!showRaw && (
            <div className="inline-flex items-center gap-0.5 mr-1">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
                className="p-1 rounded hover:opacity-80 cursor-pointer"
                title="Dézoomer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[10px] min-w-[34px] text-center font-mono">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.15).toFixed(2))))}
                className="p-1 rounded hover:opacity-80 cursor-pointer"
                title="Zoomer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              {(pan.x !== 0 || pan.y !== 0 || zoom !== 1) && (
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                  }}
                  className="p-1 rounded hover:opacity-80 cursor-pointer"
                  title="Recentrer le diagramme"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
          <button
            type="button"
            onClick={() => setShowRaw((s) => !s)}
            className="inline-flex items-center gap-1 hover:opacity-80 cursor-pointer"
            style={{ color: theme.accent }}
          >
            <Code2 className="w-3.5 h-3.5" />
            {showRaw ? 'Voir diagramme' : 'Source'}
          </button>
        </div>
      </div>
      {showRaw ? (
        <div className="p-3 overflow-x-auto">
          <pre className="text-xs font-mono" style={{ color: theme.text }}>
            {code}
          </pre>
        </div>
      ) : (
        <div
          data-mermaid-pan-viewport="1"
          className="p-3 overflow-auto max-h-[520px]"
          style={{ cursor: dragging ? 'grabbing' : 'grab', userSelect: dragging ? 'none' : undefined }}
          title="Cliquer-glisser pour déplacer le diagramme · Ctrl+molette pour zoomer"
          onMouseDown={(e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            setDragging(true);
            dragStartRef.current = { mx: e.clientX, my: e.clientY, px: pan.x, py: pan.y };
          }}
          onMouseMove={(e) => {
            if (!dragStartRef.current) return;
            setPan({
              x: dragStartRef.current.px + (e.clientX - dragStartRef.current.mx),
              y: dragStartRef.current.py + (e.clientY - dragStartRef.current.my),
            });
          }}
          onMouseUp={() => {
            dragStartRef.current = null;
            setDragging(false);
          }}
          onMouseLeave={() => {
            dragStartRef.current = null;
            setDragging(false);
          }}
          onWheel={(e) => {
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              setZoom((z) => Math.max(0.5, Math.min(2.5, Number((z + (e.deltaY < 0 ? 0.12 : -0.12)).toFixed(2)))));
            }
          }}
        >
          <div
            className="inline-block min-w-full [&_svg]:max-w-none [&_svg]:h-auto"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: 'top left',
              transition: dragging ? 'none' : 'transform 120ms ease-out',
            }}
          >
            {renderedSvg ? (
              <div dangerouslySetInnerHTML={{ __html: renderedSvg }} />
            ) : (
              <>
                {mermaidError && (
                  <div className="mb-2 px-2.5 py-1 rounded text-[11px] bg-amber-500/10 text-amber-400 border border-amber-500/30">
                    Syntaxe Mermaid : {mermaidError.slice(0, 160)}
                  </div>
                )}
                {renderDiagram()}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
