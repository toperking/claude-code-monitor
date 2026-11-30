import { describe, expect, it } from 'vitest';
import { drawerContent, expandedRowsHeight, FlowModel, Layout } from '../src/core/model';
import { headLines, outputPreview, resultText, tailLines } from '../src/core/terminalText';
import { ToolCallDto, ToolResult } from '../src/core/types';
import { call as mkCall, run, snap } from './helpers';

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

describe('方塊下方突出的即時輸出面板', () => {
  const at = 1_000_000;
  const done = (over: Partial<ToolCallDto>): ToolCallDto => ({ ...call('a\nb'), time: at, durationSeconds: 1, ...over });

  it('執行中：顯示指令（只取第一行）並標示執行中', () => {
    const d = drawerContent([done({ result: ToolResult.Running, command: 'npm test\n--watch', output: undefined })], at + 500);
    expect(d).toMatchObject({ running: true, lines: ['$ npm test'] });
  });

  it('剛結束且有輸出：顯示輸出；超過停留時間、沒有輸出、沒有呼叫都不顯示', () => {
    expect(drawerContent([done({})], at + 2000)).toMatchObject({ running: false, lines: ['a', 'b'], total: 2 });
    expect(drawerContent([done({ output: ['1', '2', '3', '4', '5'].join('\n') })], at + 2000)).toMatchObject({ lines: ['1', '2', '3'], total: 5 }); // 從開頭取 3 行，標籤顯示總行數
    expect(drawerContent([done({})], at + 1000 + Layout.DrawerLingerMs + 1)).toBeNull();
    expect(drawerContent([done({ output: undefined })], at + 2000)).toBeNull();
    expect(drawerContent([], at)).toBeNull();
  });

  it('面板出現會把下方的方塊推開；展開的方塊不重複顯示', () => {
    const withPanel = new FlowModel({ freeIdle: false });
    withPanel.sync(snap(0));
    withPanel.sync(snap(2, [mkCall('2', 'Read', ToolResult.Ok, 1), mkCall('1', 'Bash', ToolResult.Running, 1, { command: 'ls' })]));
    run(withPanel, 2, 2);
    const first = withPanel.pillList.find(p => p.name === 'Bash')!, second = withPanel.pillList.find(p => p.name === 'Read')!;
    expect(first.drawerH).toBeGreaterThan(0);

    // 同一個時間點，沒有面板的模型：兩個方塊的距離較近
    const plain = new FlowModel({ freeIdle: false });
    plain.sync(snap(0));
    plain.sync(snap(2, [mkCall('2', 'Read', ToolResult.Ok, 1), mkCall('1', 'Bash', ToolResult.Ok, 1)]));
    run(plain, 2, 2);
    const plainGap = Math.abs(plain.pillList[1].y - plain.pillList[0].y);
    expect(Math.abs(second.y - first.y)).toBeGreaterThan(plainGap + 5);

    first.expanded = true;
    run(withPanel, 2, 2);
    expect(first.drawerH).toBe(0);
  });
});
