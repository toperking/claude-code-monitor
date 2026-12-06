// 開發用：機器人造型一覽。把「主機器人／怪獸」各動作排成一張圖，方便截圖檢查外形（不會被打包進外掛）。
// 建置：npm run gallery（esbuild → test/gallery.js），再開 http://localhost:5173/test/robots.html?k=3
import { FlowAlien, FlowModel } from '../src/core/model';
import { FlowRenderer } from '../src/webview/render';

const params = new URLSearchParams(location.search);
const K = Number(params.get('k') || 3);
const only = params.get('pose');
const all: [string, Partial<FlowAlien>][] = [
  ['站（敲鍵盤）', {}],
  ['坐', { wSit: 1 }],
  ['操作電腦（側身）', { wAttack: 1, face: 1, aimX: 1, aimY: 0.3 }],
  ['飛', { wFly: 1, lean: 0.6, thrust: 0.8, tilt: 0.1 }],
  ['歡呼', { wCheer: 1 }],
  ['受創', { wHurt: 1 }],
];
const poses = all.filter(([n]) => !only || n.startsWith(only));

const cv = document.getElementById('flow') as HTMLCanvasElement;
const cell = 70 * K;
const W = Math.max(1, poses.length) * cell + 20, H = cell * 2 + 40;
const r = new FlowRenderer(cv);
r.resize(W, H, 1);
const model = new FlowModel({ freeIdle: false });
const view = r as unknown as { ctx: CanvasRenderingContext2D; ms: number; drawAliens(m: FlowModel): void };

function frame(t: number): void {
  const c = view.ctx;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#0b0d10'; c.fillRect(0, 0, cv.width, cv.height);
  view.ms = t;
  const list: FlowAlien[] = [];
  poses.forEach(([name, over], i) => [false, true].forEach((mon, row) => {
    const u = new FlowAlien(mon ? 'a' : '', K / 2, 1.3 + row, mon ? 'a' : '');
    Object.assign(u, { x: cell / 2 + 10 + i * cell, y: 20 + cell * (0.45 + row), alpha: 1, intro: 1, thrust: 0.2, punch: (Math.sin(t / 120) + 1) / 2, aimY: 1, bob: Math.sin(t / 500) * 0.6 }, over);
    u.punchB = 1 - u.punch;
    list.push(u);
    if (row === 0) { c.fillStyle = '#8e99a6'; c.font = '12px sans-serif'; c.textAlign = 'center'; c.fillText(name, cell / 2 + 10 + i * cell, 14); }
  }));
  Object.defineProperty(model, 'aliens', { get: () => list, configurable: true });
  view.drawAliens(model);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
