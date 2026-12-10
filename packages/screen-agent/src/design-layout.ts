export interface Rgb {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

export interface DesignRaster {
  readonly width: number;
  readonly height: number;
  readonly rgba: Uint8ClampedArray;
}

export interface DesignRegion {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly segments: number;
}

export function detectDesignRegions(raster: DesignRaster): readonly DesignRegion[] {
  if (raster.width < 8 || raster.height < 8 || raster.rgba.length < raster.width * raster.height * 4) {
    return [];
  }

  const step = Math.max(2, Math.round(Math.max(raster.width, raster.height) / 160));
  const columns = Math.floor(raster.width / step);
  const rows = Math.floor(raster.height / step);
  if (columns < 2 || rows < 2) {
    return [];
  }

  const background = sampleBackground(raster);
  const mask = new Uint8Array(columns * rows);
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      const color = readPixel(
        raster,
        Math.min(raster.width - 1, x * step + Math.floor(step / 2)),
        Math.min(raster.height - 1, y * step + Math.floor(step / 2))
      );
      if (isForeground(color, background)) {
        mask[y * columns + x] = 1;
      }
    }
  }

  const components = floodFill(mask, columns, rows)
    .map((component) => toRegion(component, step, raster.width, raster.height))
    .filter((region) => region.width * region.height >= raster.width * raster.height * 0.008);

  return mergeRows(mergeOverlapping(components), raster.width);
}

function sampleBackground(raster: DesignRaster): Rgb {
  const points = [
    readPixel(raster, 0, 0),
    readPixel(raster, raster.width - 1, 0),
    readPixel(raster, 0, raster.height - 1),
    readPixel(raster, raster.width - 1, raster.height - 1)
  ];
  const total = points.reduce(
    (sum, color) => ({ r: sum.r + color.r, g: sum.g + color.g, b: sum.b + color.b }),
    { r: 0, g: 0, b: 0 }
  );
  return {
    r: total.r / points.length,
    g: total.g / points.length,
    b: total.b / points.length
  };
}

function readPixel(raster: DesignRaster, x: number, y: number): Rgb {
  const index = (y * raster.width + x) * 4;
  return {
    r: raster.rgba[index] ?? 0,
    g: raster.rgba[index + 1] ?? 0,
    b: raster.rgba[index + 2] ?? 0
  };
}

function isForeground(color: Rgb, background: Rgb): boolean {
  return Math.abs(luminance(color) - luminance(background)) >= 8 || colorDistance(color, background) >= 18;
}

function luminance(color: Rgb): number {
  return color.r * 0.2126 + color.g * 0.7152 + color.b * 0.0722;
}

function colorDistance(left: Rgb, right: Rgb): number {
  return Math.hypot(left.r - right.r, left.g - right.g, left.b - right.b);
}

interface CellBounds {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

function floodFill(mask: Uint8Array, columns: number, rows: number): CellBounds[] {
  const seen = new Uint8Array(mask.length);
  const components: CellBounds[] = [];
  const stack: number[] = [];

  for (let start = 0; start < mask.length; start += 1) {
    if (mask[start] !== 1 || seen[start] === 1) {
      continue;
    }

    let minX = columns;
    let minY = rows;
    let maxX = 0;
    let maxY = 0;
    let count = 0;
    stack.push(start);
    seen[start] = 1;

    while (stack.length > 0) {
      const index = stack.pop();
      if (index === undefined) {
        break;
      }
      const x = index % columns;
      const y = (index - x) / columns;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
      count += 1;

      const neighbors = [index - 1, index + 1, index - columns, index + columns];
      for (const neighbor of neighbors) {
        if (neighbor < 0 || neighbor >= mask.length || seen[neighbor] === 1 || mask[neighbor] !== 1) {
          continue;
        }
        const neighborX = neighbor % columns;
        if (Math.abs(neighborX - x) > 1) {
          continue;
        }
        seen[neighbor] = 1;
        stack.push(neighbor);
      }
    }

    if (count >= 4) {
      components.push({ minX, minY, maxX, maxY });
    }
  }

  return components;
}

function toRegion(bounds: CellBounds, step: number, imageWidth: number, imageHeight: number): DesignRegion {
  const x = bounds.minX * step;
  const y = bounds.minY * step;
  return {
    x,
    y,
    width: Math.max(1, Math.min(imageWidth - x, (bounds.maxX - bounds.minX + 1) * step)),
    height: Math.max(1, Math.min(imageHeight - y, (bounds.maxY - bounds.minY + 1) * step)),
    segments: 1
  };
}

function mergeOverlapping(regions: readonly DesignRegion[]): DesignRegion[] {
  let current = [...regions];
  let changed = true;

  while (changed) {
    changed = false;
    const next: DesignRegion[] = [];
    const used = new Set<number>();

    for (let index = 0; index < current.length; index += 1) {
      if (used.has(index)) {
        continue;
      }
      const base = current[index];
      if (base === undefined) {
        continue;
      }
      let merged = base;
      for (let otherIndex = index + 1; otherIndex < current.length; otherIndex += 1) {
        const other = current[otherIndex];
        if (other === undefined || used.has(otherIndex)) {
          continue;
        }
        if (overlapRatio(merged, other) > 0.45) {
          merged = union(merged, other);
          used.add(otherIndex);
          changed = true;
        }
      }
      next.push(merged);
    }

    current = next;
  }

  return current;
}

function mergeRows(regions: readonly DesignRegion[], imageWidth: number): readonly DesignRegion[] {
  const sorted = [...regions].sort((left, right) => left.y - right.y || left.x - right.x);
  const used = new Set<number>();
  const merged: DesignRegion[] = [];

  for (let index = 0; index < sorted.length; index += 1) {
    if (used.has(index)) {
      continue;
    }
    const seed = sorted[index];
    if (seed === undefined) {
      continue;
    }
    const group = [seed];
    used.add(index);

    for (let otherIndex = index + 1; otherIndex < sorted.length; otherIndex += 1) {
      const candidate = sorted[otherIndex];
      const previous = group[group.length - 1];
      if (candidate === undefined || previous === undefined || used.has(otherIndex)) {
        continue;
      }
      const gap = candidate.x - (previous.x + previous.width);
      if (sameRow(previous, candidate) && gap >= -4 && gap < imageWidth * 0.12) {
        group.push(candidate);
        used.add(otherIndex);
      }
    }

    const combined = group.length >= 3 ? unionGroup(group) : group;
    merged.push(...combined);
  }

  return merged;
}

function sameRow(left: DesignRegion, right: DesignRegion): boolean {
  const overlap = Math.min(left.y + left.height, right.y + right.height) - Math.max(left.y, right.y);
  const minHeight = Math.min(left.height, right.height);
  return overlap > minHeight * 0.6 && Math.abs(left.height - right.height) < minHeight * 0.45;
}

function overlapRatio(left: DesignRegion, right: DesignRegion): number {
  const width = Math.min(left.x + left.width, right.x + right.width) - Math.max(left.x, right.x);
  const height = Math.min(left.y + left.height, right.y + right.height) - Math.max(left.y, right.y);
  if (width <= 0 || height <= 0) {
    return 0;
  }
  const intersection = width * height;
  return intersection / Math.min(left.width * left.height, right.width * right.height);
}

function union(left: DesignRegion, right: DesignRegion): DesignRegion {
  const x = Math.min(left.x, right.x);
  const y = Math.min(left.y, right.y);
  return {
    x,
    y,
    width: Math.max(left.x + left.width, right.x + right.width) - x,
    height: Math.max(left.y + left.height, right.y + right.height) - y,
    segments: left.segments + right.segments
  };
}

function unionGroup(regions: readonly DesignRegion[]): readonly DesignRegion[] {
  const first = regions[0];
  if (first === undefined) {
    return [];
  }
  const combined = regions.slice(1).reduce(union, { ...first, segments: 0 });
  return [{ ...combined, segments: regions.length }];
}
