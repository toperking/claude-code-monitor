// 終端機卡片用的文字裁切：只留指令前幾行、輸出的最後幾行，並限制總長度（沒有任何東西會被執行）。

const MaxLineChars = 160;

/** 取多行文字的「最後 maxLines 行」，每行最多 160 字，總長最多 maxChars；空白行略過。 */
export function tailLines(raw: string, maxLines = 6, maxChars = 600): string {
  const lines = raw.replace(/\r\n|\r/g, '\n').split('\n').map(l => l.trimEnd()).filter(l => l.trim().length > 0);
  const kept = lines.slice(-maxLines).map(l => (l.length > MaxLineChars ? l.slice(0, MaxLineChars) + '…' : l));
  let text = kept.join('\n');
  if (text.length > maxChars) text = '…' + text.slice(text.length - maxChars);
  return text;
}

/** 指令保留「開頭」幾行（多行指令也看得到全貌的前段）。 */
export function headLines(raw: string, maxLines = 4, maxChars = 400): string {
  const lines = raw.replace(/\r\n|\r/g, '\n').split('\n').filter(l => l.trim().length > 0);
  let text = lines.slice(0, maxLines).map(l => (l.length > MaxLineChars ? l.slice(0, MaxLineChars) + '…' : l)).join('\n');
  if (lines.length > maxLines) text += '\n…';
  if (text.length > maxChars) text = text.slice(0, maxChars) + '…';
  return text;
}

/** 展開的工具方塊裡，每筆呼叫下方最多顯示幾行輸出。 */
export const MaxOutputLines = 3;

/** 方塊裡要畫的輸出行：只取最後 MaxOutputLines 行；沒有輸出（或設定關閉）就是空陣列。 */
export function outputPreview(output: string | undefined): string[] {
  if (!output) return [];
  return output.split('\n').filter(l => l.trim().length > 0).slice(-MaxOutputLines);
}

/** 取 tool_result 的內容文字：可能是字串，也可能是 [{type:'text', text}] 陣列。 */
export function resultText(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .map(b => (b && typeof b === 'object' && typeof (b as { text?: unknown }).text === 'string' ? (b as { text: string }).text : ''))
    .filter(Boolean).join('\n');
}
