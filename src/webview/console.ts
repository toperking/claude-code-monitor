// 中央控制台：把 buildTerminalSessions 的結果畫成唯讀的終端機卡片。
// 一律用 textContent 寫入（指令與輸出都是資料，不是 HTML）；內容沒變就不重畫，避免捲動位置與選取被洗掉。

import { buildTerminalSessions, TerminalSession } from '../core/terminalSessions';
import { MonitorSnapshot, ToolResult } from '../core/types';

const mark = (result: string): { cls: string; text: string } =>
  result === ToolResult.Running ? { cls: 'run', text: '●' }
  : result === ToolResult.Ok ? { cls: 'ok', text: '✓' }
  : result === ToolResult.Failed ? { cls: 'fail', text: '✗' }
  : { cls: 'stop', text: '■' };

function el(tag: string, cls: string, text?: string): HTMLElement {
  const e = document.createElement(tag);
  e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function card(s: TerminalSession): HTMLElement {
  const root = el('section', 'term' + (s.running ? ' running' : ' idle'));
  root.dataset.key = s.key;
  const head = el('header', 'term-head');
  head.append(el('span', 'term-dot'), el('span', 'term-title', s.title), el('span', 'term-state', s.running ? '執行中' : '已完成'));
  const body = el('div', 'term-body');
  for (const l of s.lines) {
    const m = mark(l.result);
    const row = el('div', 'term-line');
    const dur = l.result === ToolResult.Running ? '' : ` ${l.durationSeconds.toFixed(1)}s`;
    row.append(el('span', 'term-mark ' + m.cls, m.text), el('span', 'term-tool', l.tool), el('span', 'term-dur', dur));
    const cmd = el('pre', 'term-cmd', '$ ' + (l.command || '(無指令文字)'));
    body.append(row, cmd);
    if (l.output) body.append(el('pre', 'term-out', l.output));
  }
  root.append(head, body);
  // 新的一行出現時停在最底，像真正的終端機
  queueMicrotask(() => { body.scrollTop = body.scrollHeight; });
  return root;
}

export class TerminalConsole {
  private signature = '';
  constructor(
    private readonly root: HTMLDetailsElement,
    private readonly body: HTMLElement,
    private readonly count: HTMLElement,
  ) {}

  enabled = true;

  update(snapshot: MonitorSnapshot, now = Date.now()): void {
    if (!this.enabled) { this.root.hidden = true; return; }
    const sessions = buildTerminalSessions(snapshot, now);
    this.root.hidden = sessions.length === 0;
    const sig = JSON.stringify(sessions);
    if (sig === this.signature) return;
    this.signature = sig;
    this.count.textContent = sessions.length > 0 ? `（${sessions.filter(s => s.running).length} 執行中 / ${sessions.length}）` : '';
    this.body.replaceChildren(...sessions.map(card));
  }
}
