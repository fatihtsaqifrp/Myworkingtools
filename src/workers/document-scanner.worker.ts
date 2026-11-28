type Point = { x: number; y: number };
type Request = {
  id: number;
  width: number;
  height: number;
  pixels: ArrayBuffer;
  corners: Point[];
  filter: 'original' | 'magic' | 'bw' | 'gray';
  brightness: number;
  contrast: number;
  threshold: number;
  sharpness: number;
  aspectRatio: number | null;
  maxDimension: number;
};

function solve(matrix: number[][], rhs: number[]) {
  const n = rhs.length;
  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let row = col + 1; row < n; row += 1) if (Math.abs(matrix[row][col]) > Math.abs(matrix[pivot][col])) pivot = row;
    [matrix[col], matrix[pivot]] = [matrix[pivot], matrix[col]];
    [rhs[col], rhs[pivot]] = [rhs[pivot], rhs[col]];
    const divisor = matrix[col][col] || 1e-9;
    for (let j = col; j < n; j += 1) matrix[col][j] /= divisor;
    rhs[col] /= divisor;
    for (let row = 0; row < n; row += 1) {
      if (row === col) continue;
      const factor = matrix[row][col];
      for (let j = col; j < n; j += 1) matrix[row][j] -= factor * matrix[col][j];
      rhs[row] -= factor * rhs[col];
    }
  }
  return rhs;
}

self.onmessage = (event: MessageEvent<Request>) => {
  const req = event.data;
  try {
    const [tl, tr, br, bl] = req.corners;
    const cropWidth = Math.max(Math.hypot(tr.x - tl.x, tr.y - tl.y), Math.hypot(br.x - bl.x, br.y - bl.y));
    const cropHeight = Math.max(Math.hypot(bl.x - tl.x, bl.y - tl.y), Math.hypot(br.x - tr.x, br.y - tr.y));
    const ratio = req.aspectRatio && req.aspectRatio > 0 ? req.aspectRatio : cropWidth / cropHeight;
    const canvasWidth = Math.max(cropWidth, cropHeight * ratio);
    const canvasHeight = Math.max(cropHeight, cropWidth / ratio);
    const scale = Math.min(1, req.maxDimension / Math.max(canvasWidth, canvasHeight));
    const outWidth = Math.max(1, Math.round(canvasWidth * scale));
    const outHeight = Math.max(1, Math.round(canvasHeight * scale));
    const contentWidth = Math.max(1, cropWidth * scale);
    const contentHeight = Math.max(1, cropHeight * scale);
    const offsetX = (outWidth - contentWidth) / 2;
    const offsetY = (outHeight - contentHeight) / 2;
    const output = new Uint8ClampedArray(outWidth * outHeight * 4);
    const destination = [[0, 0], [contentWidth - 1, 0], [contentWidth - 1, contentHeight - 1], [0, contentHeight - 1]];
    const a: number[][] = [];
    const b: number[] = [];
    destination.forEach(([x, y], i) => {
      const { x: u, y: v } = req.corners[i];
      a.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
      a.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
    });
    const h = solve(a, b);
    const source = new Uint8ClampedArray(req.pixels);
    const maxX = req.width - 1; const maxY = req.height - 1;
    for (let y = 0; y < outHeight; y += 1) {
      for (let x = 0; x < outWidth; x += 1) {
        if (x < offsetX || x > offsetX + contentWidth || y < offsetY || y > offsetY + contentHeight) {
          const whiteIndex = (y * outWidth + x) * 4;
          output[whiteIndex] = output[whiteIndex + 1] = output[whiteIndex + 2] = 255;
          output[whiteIndex + 3] = 255;
          continue;
        }
        const mapX = x - offsetX; const mapY = y - offsetY;
        const divisor = h[6] * mapX + h[7] * mapY + 1;
        const sx = Math.max(0, Math.min(maxX, (h[0] * mapX + h[1] * mapY + h[2]) / divisor));
        const sy = Math.max(0, Math.min(maxY, (h[3] * mapX + h[4] * mapY + h[5]) / divisor));
        const x0 = Math.floor(sx); const y0 = Math.floor(sy); const x1 = Math.min(maxX, x0 + 1); const y1 = Math.min(maxY, y0 + 1);
        const fx = sx - x0; const fy = sy - y0;
        const outIndex = (y * outWidth + x) * 4;
        for (let channel = 0; channel < 3; channel += 1) {
          const p00 = source[(y0 * req.width + x0) * 4 + channel];
          const p10 = source[(y0 * req.width + x1) * 4 + channel];
          const p01 = source[(y1 * req.width + x0) * 4 + channel];
          const p11 = source[(y1 * req.width + x1) * 4 + channel];
          output[outIndex + channel] = (p00 * (1 - fx) + p10 * fx) * (1 - fy) + (p01 * (1 - fx) + p11 * fx) * fy;
        }
        output[outIndex + 3] = 255;
      }
    }
    const baseContrast = req.contrast + (req.filter === 'magic' ? 18 : req.filter === 'bw' ? 30 : 0);
    const contrast = (259 * (baseContrast + 255)) / (255 * (259 - baseContrast));
    const gray = req.filter === 'gray' || req.filter === 'bw';
    for (let i = 0; i < output.length; i += 4) {
      let r = output[i]; let g = output[i + 1]; let blue = output[i + 2];
      if (gray) { const y = 0.299 * r + 0.587 * g + 0.114 * blue; r = y; g = y; blue = y; }
      if (req.filter === 'bw') { const y = 0.299 * r + 0.587 * g + 0.114 * blue; r = g = blue = y >= req.threshold ? 255 : 0; }
      else { r = contrast * (r - 128) + 128 + req.brightness; g = contrast * (g - 128) + 128 + req.brightness; blue = contrast * (blue - 128) + 128 + req.brightness; }
      output[i] = Math.max(0, Math.min(255, r)); output[i + 1] = Math.max(0, Math.min(255, g)); output[i + 2] = Math.max(0, Math.min(255, blue));
    }
    if (req.sharpness > 0) {
      const sourcePixels = output.slice(); const amount = Math.min(0.7, req.sharpness / 100);
      for (let y = 1; y < outHeight - 1; y += 1) for (let x = 1; x < outWidth - 1; x += 1) {
        const index = (y * outWidth + x) * 4;
        for (let c = 0; c < 3; c += 1) {
          const neighbors = sourcePixels[index - outWidth * 4 + c] + sourcePixels[index + outWidth * 4 + c] + sourcePixels[index - 4 + c] + sourcePixels[index + 4 + c];
          output[index + c] = Math.max(0, Math.min(255, sourcePixels[index + c] * (1 + 4 * amount) - neighbors * amount));
        }
      }
    }
    (self as unknown as { postMessage(message: unknown, transfer: Transferable[]): void }).postMessage({ id: req.id, width: outWidth, height: outHeight, pixels: output.buffer }, [output.buffer]);
  } catch (error) {
    self.postMessage({ id: req.id, error: error instanceof Error ? error.message : 'Gagal memproses halaman.' });
  }
};
