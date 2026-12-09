export interface TreemapInput<T> {
  id: string;
  value: number;
  data: T;
}

export interface TreemapRect<T> {
  id: string;
  data: T;
  // Pixel-space coordinates (in virtual canvas W x H)
  x: number;
  y: number;
  w: number;
  h: number;
  // Percentage coordinates (0 ~ 100) relative to container
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
}

/**
 * 經典 Squarified Treemap 演算法（Bruls, Huizing, van Wijk）：
 * 將所有權重項目緊密無縫填滿指定矩形，同時讓每個方塊長寬比盡量接近正方形（如 FinLab Studio / Finviz）。
 */
export function computeSquarifiedTreemap<T>(
  items: Array<TreemapInput<T>>,
  canvasWidth: number,
  canvasHeight: number
): Array<TreemapRect<T>> {
  const valid = items
    .filter((i) => Number.isFinite(i.value) && i.value > 0)
    .sort((a, b) => b.value - a.value);

  if (valid.length === 0 || canvasWidth <= 0 || canvasHeight <= 0) {
    return [];
  }

  const totalValue = valid.reduce((sum, i) => sum + i.value, 0);
  const totalArea = canvasWidth * canvasHeight;
  const scaled = valid.map((item) => ({
    ...item,
    area: (item.value / totalValue) * totalArea,
  }));

  const results: Array<TreemapRect<T>> = [];

  let x = 0;
  let y = 0;
  let w = canvasWidth;
  let h = canvasHeight;

  function worstAspectRatio(row: Array<{ area: number }>, sideLength: number): number {
    if (row.length === 0 || sideLength <= 0) return Infinity;
    const sumArea = row.reduce((s, r) => s + r.area, 0);
    const maxArea = Math.max(...row.map((r) => r.area));
    const minArea = Math.min(...row.map((r) => r.area));
    if (minArea <= 0 || sumArea <= 0) return Infinity;
    const s2 = sideLength * sideLength;
    return Math.max((s2 * maxArea) / (sumArea * sumArea), (sumArea * sumArea) / (s2 * minArea));
  }

  function layoutRow(row: Array<TreemapInput<T> & { area: number }>) {
    const sumArea = row.reduce((s, r) => s + r.area, 0);
    if (sumArea <= 0 || w <= 0 || h <= 0) return;

    if (w >= h) {
      // 在左側切出一條垂直列（寬度 = sumArea / h）
      const colW = sumArea / h;
      let curY = y;
      for (const item of row) {
        const rectH = item.area / colW;
        results.push({
          id: item.id,
          data: item.data,
          x,
          y: curY,
          w: colW,
          h: rectH,
          leftPct: (x / canvasWidth) * 100,
          topPct: (curY / canvasHeight) * 100,
          widthPct: (colW / canvasWidth) * 100,
          heightPct: (rectH / canvasHeight) * 100,
        });
        curY += rectH;
      }
      x += colW;
      w = Math.max(0, w - colW);
    } else {
      // 在上方切出一條水平列（高度 = sumArea / w）
      const rowH = sumArea / w;
      let curX = x;
      for (const item of row) {
        const rectW = item.area / rowH;
        results.push({
          id: item.id,
          data: item.data,
          x: curX,
          y,
          w: rectW,
          h: rowH,
          leftPct: (curX / canvasWidth) * 100,
          topPct: (y / canvasHeight) * 100,
          widthPct: (rectW / canvasWidth) * 100,
          heightPct: (rowH / canvasHeight) * 100,
        });
        curX += rectW;
      }
      y += rowH;
      h = Math.max(0, h - rowH);
    }
  }

  let row: Array<TreemapInput<T> & { area: number }> = [];
  for (const item of scaled) {
    const shortSide = Math.min(w, h);
    if (row.length === 0) {
      row.push(item);
      continue;
    }
    const currentWorst = worstAspectRatio(row, shortSide);
    const nextWorst = worstAspectRatio([...row, item], shortSide);
    if (nextWorst <= currentWorst) {
      row.push(item);
    } else {
      layoutRow(row);
      row = [item];
    }
  }
  if (row.length > 0) {
    layoutRow(row);
  }

  return results;
}
