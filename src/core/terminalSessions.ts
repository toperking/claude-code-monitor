// 「中央控制台」的資料：每個正在執行（或剛執行完）的 AI／子代理各一張終端機卡片。純函式，方便測試。

import { sessionProvider } from './providerSnapshot';
import { MonitorSnapshot, ToolCallDto, ToolResult } from './types';

export interface TerminalLine {
  id: string;
  time: number;
  tool: string;
  /** 顯示的指令文字（多行指令的前幾行）。 */
  command: string;
  result: string;
  durationSeconds: number;
  /** 輸出最後幾行；設定關閉時為空字串。 */
  output: string;
}

export interface TerminalSession {
  /** provider|sessionId|agentId：同一個擁有者永遠是同一張卡。 */
  key: string;
  title: string;
  provider: string;
  agent: boolean;
  running: boolean;
  lastActivity: number;
  lines: TerminalLine[];
}

export const MaxTerminalSessions = 4;
export const LinesPerSession = 6;
/** 做完事之後卡片再停留多久（毫秒）才淡出。 */
export const LingerMs = 30_000;

const ownerKey = (c: ToolCallDto): string => `${sessionProvider(c)}|${c.sessionId}|${c.agentId}`;

export function buildTerminalSessions(s: MonitorSnapshot, now: number): TerminalSession[] {
  const models = new Map(s.sessions.map(x => [x.sessionId, x.model]));
  const agentModels = new Map(s.agents.map(a => [`${a.sessionId}|${a.agentId}`, a.model]));
  const groups = new Map<string, ToolCallDto[]>();
  for (const c of s.recentToolCalls) {
    const k = ownerKey(c);
    const g = groups.get(k);
    if (g) g.push(c); else groups.set(k, [c]);
  }
  const out: TerminalSession[] = [];
  for (const [key, calls] of groups) {
    calls.sort((a, b) => a.time - b.time);
    const running = calls.some(c => c.result === ToolResult.Running);
    const lastActivity = Math.max(...calls.map(c => c.time + Math.max(0, c.durationSeconds) * 1000));
    if (!running && now - lastActivity > LingerMs) continue;
    const first = calls[0];
    const provider = sessionProvider(first);
    const isAgent = first.agentId.length > 0;
    const model = (isAgent ? agentModels.get(`${first.sessionId}|${first.agentId}`) : models.get(first.sessionId)) ?? '';
    const who = isAgent ? `子代理 ${first.agentId.slice(0, 7)}` : '主代理';
    out.push({
      key, provider, agent: isAgent, running, lastActivity,
      title: `${provider} · ${who}${model ? ' · ' + model : ''}`,
      lines: calls.slice(-LinesPerSession).map(c => ({
        id: c.toolUseId, time: c.time, tool: c.tool, command: c.command || c.summary, result: c.result,
        durationSeconds: c.durationSeconds, output: c.output ?? '',
      })),
    });
  }
  // 執行中的優先，其次最近有動靜的；最多 4 張
  out.sort((a, b) => Number(b.running) - Number(a.running) || b.lastActivity - a.lastActivity);
  return out.slice(0, MaxTerminalSessions);
}
