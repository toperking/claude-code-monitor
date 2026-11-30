import { describe, expect, it } from 'vitest';
import { buildTerminalSessions, LingerMs, MaxTerminalSessions } from '../src/core/terminalSessions';
import { headLines, resultText, tailLines } from '../src/core/terminalText';
import { emptySnapshot, ToolCallDto, ToolResult } from '../src/core/types';

const now = 1_000_000_000;
const call = (over: Partial<ToolCallDto>): ToolCallDto => ({
  toolUseId: 't1', sessionId: 's1', time: now - 5000, tool: 'Bash', summary: 'ls', result: ToolResult.Ok,
  durationSeconds: 1, agentId: '', ...over,
});
const snap = (calls: ToolCallDto[]) => ({ ...emptySnapshot(now), recentToolCalls: calls });

describe('終端機文字裁切', () => {
  it('輸出只留最後幾行並略過空行', () => {
    expect(tailLines('a\n\nb\nc\nd', 2)).toBe('c\nd');
  });
  it('超長的行會被截斷', () => {
    expect(tailLines('x'.repeat(500)).length).toBeLessThan(200);
  });
  it('指令多於上限時加省略號', () => {
    expect(headLines('1\n2\n3', 2)).toBe('1\n2\n…');
  });
  it('tool_result 內容可為字串或文字區塊陣列', () => {
    expect(resultText('hi')).toBe('hi');
    expect(resultText([{ type: 'text', text: 'a' }, { type: 'image' }, { type: 'text', text: 'b' }])).toBe('a\nb');
    expect(resultText(undefined)).toBe('');
  });
});

describe('中央控制台的終端機卡片', () => {
  it('每個擁有者（主代理、各子代理）各一張', () => {
    const s = buildTerminalSessions(snap([
      call({ toolUseId: 'a' }), call({ toolUseId: 'b', agentId: 'agent123456' }),
    ]), now);
    expect(s).toHaveLength(2);
    expect(s.map(x => x.agent).sort()).toEqual([false, true]);
  });

  it('執行中的卡片排最前面並標示執行中', () => {
    const s = buildTerminalSessions(snap([
      call({ toolUseId: 'a', sessionId: 's1' }),
      call({ toolUseId: 'b', sessionId: 's2', result: ToolResult.Running, durationSeconds: 0 }),
    ]), now);
    expect(s[0].running).toBe(true);
    expect(s[0].key).toContain('s2');
  });

  it('做完超過停留時間就消失，執行中的不會消失', () => {
    const old = now - LingerMs - 60_000;
    expect(buildTerminalSessions(snap([call({ time: old })]), now)).toHaveLength(0);
    expect(buildTerminalSessions(snap([call({ time: old, result: ToolResult.Running })]), now)).toHaveLength(1);
  });

  it('最多同時 4 張', () => {
    const calls = Array.from({ length: 7 }, (_, i) => call({ toolUseId: 'x' + i, sessionId: 'sess' + i }));
    expect(buildTerminalSessions(snap(calls), now)).toHaveLength(MaxTerminalSessions);
  });

  it('每張卡只留最近 6 行；指令優先用完整指令、輸出原樣帶入', () => {
    const calls = Array.from({ length: 9 }, (_, i) => call({ toolUseId: 'c' + i, time: now - 9000 + i, command: 'cmd' + i, output: i === 8 ? 'done' : undefined }));
    const [card] = buildTerminalSessions(snap(calls), now);
    expect(card.lines).toHaveLength(6);
    expect(card.lines.at(-1)).toMatchObject({ command: 'cmd8', output: 'done' });
  });

  it('Codex 的呼叫標示為 Codex，沒有完整指令就退回摘要', () => {
    const [card] = buildTerminalSessions(snap([call({ sessionId: 'codex:abc', provider: 'Codex', summary: 'git status' })]), now);
    expect(card.provider).toBe('Codex');
    expect(card.lines[0].command).toBe('git status');
  });
});
