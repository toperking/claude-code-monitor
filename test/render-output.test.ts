import { describe, expect, it } from 'vitest';
import { FlowModel } from '../src/core/model';
import { ToolResult } from '../src/core/types';
import { call, run, snap } from './helpers';
import { fakeCanvas, newRecorded } from './fakeCanvas';

// 輸出文字真的有被畫到方塊裡：用「記錄繪圖指令」的假畫布，檢查 fillText 寫了哪些字，
// 也確保畫輸出時不丟例外（丟例外會讓整個畫面停住，看起來「還是一樣」）。

async function draw(m: FlowModel): Promise<string[]> {
  const { FlowRenderer } = await import('../src/webview/render');
  const rec = newRecorded();
  const r = new FlowRenderer(fakeCanvas(rec));
  r.resize(1000, 600, 1);
  r.renderScene([m], 1000);
  return rec.texts;
}

const outputText = ['Write test successful', 'Content: Weekly Meeting', 'English: Hello, World!', 'line 4', 'line 5'].join('\n');

describe('輸出文字畫進方塊', () => {
  it('剛結束的指令：輸出寫在方塊裡面——前 3 行與右上角「5 lines」標籤', async () => {
    const m = new FlowModel({ freeIdle: false });
    m.sync(snap(0));
    m.sync(snap(2, [call('1', 'Bash', ToolResult.Ok, 1, { command: 'echo hi', output: outputText, durationSeconds: 0.5 })]));
    run(m, 2, 2);
    const texts = await draw(m);
    expect(texts).toContain('5 lines');
    expect(texts).toContain('Write test successful');
    expect(texts).toContain('English: Hello, World!');
    expect(texts).not.toContain('line 4'); // 只顯示前 3 行，其餘底部淡出
  });

  it('執行中的指令：面板寫出「$ 指令」與 running 標籤', async () => {
    const m = new FlowModel({ freeIdle: false });
    m.sync(snap(0));
    m.sync(snap(2, [call('1', 'Bash', ToolResult.Running, 1, { command: 'npm test' })]));
    run(m, 2, 2);
    const texts = await draw(m);
    expect(texts).toContain('running');
    expect(texts).toContain('$ npm test');
  });

  it('點開的方塊：每筆呼叫下方寫出輸出（最後 3 行），不重複出現方塊裡的即時輸出區', async () => {
    const m = new FlowModel({ freeIdle: false });
    m.sync(snap(0));
    m.sync(snap(2, [call('1', 'Bash', ToolResult.Ok, 1, { output: outputText, durationSeconds: 0.5 })]));
    run(m, 1, 2);
    m.pillList[0].expanded = true;
    run(m, 2, 2);
    const texts = await draw(m);
    expect(texts).toContain('line 5');
    expect(texts).not.toContain('5 lines');
  });
});
