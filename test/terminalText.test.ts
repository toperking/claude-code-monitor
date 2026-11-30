import { describe, expect, it } from 'vitest';
import { expandedRowsHeight, Layout } from '../src/core/model';
import { headLines, outputPreview, resultText, tailLines } from '../src/core/terminalText';
import { ToolCallDto, ToolResult } from '../src/core/types';

const call = (output?: string): ToolCallDto => ({
  toolUseId: 't', sessionId: 's', time: 0, tool: 'Bash', summary: 'ls', result: ToolResult.Ok, durationSeconds: 1, agentId: '', output,
});

describe('終端機文字裁切', () => {
  it('輸出只留最後幾行並略過空行', () => { expect(tailLines('a\n\nb\nc\nd', 2)).toBe('c\nd'); });
  it('超長的行會被截斷', () => { expect(tailLines('x'.repeat(500)).length).toBeLessThan(200); });
  it('指令多於上限時加省略號', () => { expect(headLines('1\n2\n3', 2)).toBe('1\n2\n…'); });
  it('tool_result 內容可為字串或文字區塊陣列', () => {
    expect(resultText('hi')).toBe('hi');
    expect(resultText([{ type: 'text', text: 'a' }, { type: 'image' }, { type: 'text', text: 'b' }])).toBe('a\nb');
    expect(resultText(undefined)).toBe('');
  });
});

describe('展開的工具方塊顯示輸出', () => {
  it('每筆呼叫下方最多 3 行輸出，沒有輸出（設定關閉）就沒有', () => {
    expect(outputPreview('1\n2\n3\n4\n5')).toEqual(['3', '4', '5']);
    expect(outputPreview(undefined)).toEqual([]);
    expect(outputPreview('')).toEqual([]);
  });

  it('方塊高度隨輸出行數增加；沒有輸出時與原本一樣', () => {
    expect(expandedRowsHeight([])).toBe(Layout.ExpandedRowH);
    expect(expandedRowsHeight([call(), call()])).toBe(2 * Layout.ExpandedRowH);
    expect(expandedRowsHeight([call('a\nb'), call()])).toBe(2 * Layout.ExpandedRowH + 2 * Layout.OutputLineH);
  });
});
