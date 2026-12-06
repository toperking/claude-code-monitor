import { describe, expect, it } from 'vitest';
import { FlowAlien, FlowModel } from '../src/core/model';
import { agent, run, snap } from './helpers';
import { fakeCanvas, newRecorded } from './fakeCanvas';

// 可愛機器人的畫法：用「記錄繪圖指令」的假畫布檢查細節（沒有真的瀏覽器）。
// 重點：各種動作都畫得出來、不丟例外；站著時筆電與雙手出現；飛行時筆電收起來；怪獸有小角與虎牙、主機器人有天線。

type Drawable = { drawAliens(m: FlowModel): void };

async function drawWith(set: (u: FlowAlien) => void, pick: 'main' | 'monster') {
  const { FlowRenderer } = await import('../src/webview/render');
  const m = new FlowModel({ freeIdle: false });
  m.sync(snap(0));
  m.sync(snap(2, [], [agent()]));
  run(m, 3, 2);
  const u = m.aliens.find(a => (pick === 'monster') === a.isMonster)!;
  expect(u.alpha).toBeGreaterThan(0.02);
  set(u);
  const rec = newRecorded();
  const r = new FlowRenderer(fakeCanvas(rec));
  r.resize(1000, 600, 1);
  const only = Object.create(m, { aliens: { value: [u] } }) as FlowModel;
  (r as unknown as Drawable).drawAliens(only);
  return rec;
}

const eyes = (rec: ReturnType<typeof newRecorded>, color: string) => rec.arcs.filter(a => a.fill === color && Math.abs(a.r - 1.3) < 1e-9);

describe('可愛機器人', () => {
  it('每種動作、兩種機器人都畫得出來而且不丟例外', async () => {
    const poses: Partial<FlowAlien>[] = [{}, { wSit: 1 }, { wAttack: 1 }, { wAttack: 0.5 }, { wFly: 1, lean: 1 }, { wCheer: 1 }, { wHurt: 1 }, { wWave: 1 }];
    for (const pick of ['main', 'monster'] as const)
      for (const over of poses) await drawWith(u => Object.assign(u, over), pick);
  });

  it('站著敲鍵盤時，主機器人畫出青色大眼睛與天線光球；怪獸的眼睛是橘色', async () => {
    const main = await drawWith(() => undefined, 'main');
    const mon = await drawWith(() => undefined, 'monster');
    expect(main.arcs.some(a => a.fill === 'rgba(127,243,255,1)' && Math.abs(a.y + 17.1) < 0.7)).toBe(true); // 天線球／胸口核心（青色）
    expect(eyes(main, 'rgba(127,243,255,1)').length).toBeGreaterThanOrEqual(2);
    expect(eyes(mon, 'rgba(255,162,74,1)').length).toBeGreaterThanOrEqual(2);
  });

  it('怪獸比主機器人多畫小虎牙（白色三角形）', async () => {
    const main = await drawWith(() => undefined, 'main');
    const mon = await drawWith(() => undefined, 'monster');
    const fangs = (r: typeof main) => r.fills.filter(f => f.fill === 'rgba(255,255,255,1)' && f.path.pts.length === 3);
    expect(fangs(main)).toHaveLength(0);
    expect(fangs(mon).length).toBeGreaterThanOrEqual(2);
  });

  it('飛行時收起筆電：不畫筆電背蓋的發光標誌', async () => {
    const sit = await drawWith(u => Object.assign(u, { wSit: 1 }), 'main');
    const fly = await drawWith(u => Object.assign(u, { wFly: 1, lean: 1 }), 'main');
    const logo = (r: typeof sit) => r.arcs.filter(a => a.fill === 'rgba(127,243,255,1)' && Math.abs(a.r - 1.15) < 1e-9 && Math.abs(a.y - 4.5) < 1e-9);
    expect(logo(sit).length).toBeGreaterThan(0);
    expect(logo(fly)).toHaveLength(0);
  });
});
