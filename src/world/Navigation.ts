import { AABBCollider } from '../types/game';

export interface Vec2 {
  x: number;
  z: number;
}

export class NavigationGrid {
  readonly halfSize: number;
  readonly cellSize: number;
  readonly cols: number;
  readonly rows: number;
  readonly blocked: Uint8Array;
  private colliders: AABBCollider[] = [];

  constructor(halfSize = 50, cellSize = 1.5, colliders: AABBCollider[] = []) {
    this.halfSize = halfSize;
    this.cellSize = cellSize;
    this.cols = Math.ceil((halfSize * 2) / cellSize);
    this.rows = Math.ceil((halfSize * 2) / cellSize);
    this.blocked = new Uint8Array(this.cols * this.rows);
    this.rebuild(colliders);
  }

  rebuild(colliders: AABBCollider[]): void {
    this.colliders = colliders;
    this.blocked.fill(0);
    const pad = 0.55;
    for (const c of colliders) {
      const gx0 = Math.max(0, this.worldToGridX(c.minX - pad));
      const gx1 = Math.min(this.cols - 1, this.worldToGridX(c.maxX + pad));
      const gz0 = Math.max(0, this.worldToGridZ(c.minZ - pad));
      const gz1 = Math.min(this.rows - 1, this.worldToGridZ(c.maxZ + pad));
      for (let gz = gz0; gz <= gz1; gz++) {
        for (let gx = gx0; gx <= gx1; gx++) {
          this.blocked[gz * this.cols + gx] = 1;
        }
      }
    }
  }

  worldToGridX(x: number): number {
    return Math.max(0, Math.min(this.cols - 1, Math.floor((x + this.halfSize) / this.cellSize)));
  }

  worldToGridZ(z: number): number {
    return Math.max(0, Math.min(this.rows - 1, Math.floor((z + this.halfSize) / this.cellSize)));
  }

  gridToWorld(gx: number, gz: number): Vec2 {
    return {
      x: -this.halfSize + (gx + 0.5) * this.cellSize,
      z: -this.halfSize + (gz + 0.5) * this.cellSize,
    };
  }

  isBlockedCell(gx: number, gz: number): boolean {
    if (gx < 0 || gz < 0 || gx >= this.cols || gz >= this.rows) return true;
    return this.blocked[gz * this.cols + gx] === 1;
  }

  clampToBounds(x: number, z: number, margin = 1.2): Vec2 {
    const lim = this.halfSize - margin;
    return {
      x: Math.max(-lim, Math.min(lim, x)),
      z: Math.max(-lim, Math.min(lim, z)),
    };
  }

  resolveCircleCollision(x: number, z: number, radius = 0.65): Vec2 {
    let rx = x;
    let rz = z;

    for (const c of this.colliders) {
      const closestX = Math.max(c.minX, Math.min(rx, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(rz, c.maxZ));
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          rx += (dx / dist) * overlap;
          rz += (dz / dist) * overlap;
        } else {
          // Inside AABB: push out along nearest edge
          const left = Math.abs(rx - c.minX);
          const right = Math.abs(c.maxX - rx);
          const top = Math.abs(rz - c.minZ);
          const bottom = Math.abs(c.maxZ - rz);
          const m = Math.min(left, right, top, bottom);
          if (m === left) rx = c.minX - radius;
          else if (m === right) rx = c.maxX + radius;
          else if (m === top) rz = c.minZ - radius;
          else rz = c.maxZ + radius;
        }
      }
    }

    return this.clampToBounds(rx, rz, radius + 0.4);
  }

  findNearestWalkable(gx: number, gz: number): { gx: number; gz: number } {
    if (!this.isBlockedCell(gx, gz)) return { gx, gz };
    for (let r = 1; r <= 6; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
          const nx = gx + dx;
          const nz = gz + dz;
          if (!this.isBlockedCell(nx, nz)) return { gx: nx, gz: nz };
        }
      }
    }
    return { gx, gz };
  }

  findPath(startX: number, startZ: number, goalX: number, goalZ: number, maxIter = 1400): Vec2[] {
    const startRaw = { gx: this.worldToGridX(startX), gz: this.worldToGridZ(startZ) };
    const goalRaw = { gx: this.worldToGridX(goalX), gz: this.worldToGridZ(goalZ) };
    const start = this.findNearestWalkable(startRaw.gx, startRaw.gz);
    const goal = this.findNearestWalkable(goalRaw.gx, goalRaw.gz);

    if (start.gx === goal.gx && start.gz === goal.gz) {
      return [{ x: goalX, z: goalZ }];
    }

    const total = this.cols * this.rows;
    const gScore = new Float32Array(total).fill(Infinity);
    const fScore = new Float32Array(total).fill(Infinity);
    const cameFrom = new Int32Array(total).fill(-1);
    const closed = new Uint8Array(total);
    const open: number[] = [];

    const startIdx = start.gz * this.cols + start.gx;
    const goalIdx = goal.gz * this.cols + goal.gx;

    gScore[startIdx] = 0;
    fScore[startIdx] = Math.hypot(goal.gx - start.gx, goal.gz - start.gz);
    open.push(startIdx);

    const dirs = [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 1],
      [0, -1, 1],
      [1, 1, 1.414],
      [-1, 1, 1.414],
      [1, -1, 1.414],
      [-1, -1, 1.414],
    ];

    let iter = 0;
    let bestIdx = startIdx;
    let bestDist = Infinity;

    while (open.length > 0 && iter < maxIter) {
      iter++;
      let minPos = 0;
      for (let i = 1; i < open.length; i++) {
        if (fScore[open[i]] < fScore[open[minPos]]) minPos = i;
      }
      const current = open[minPos];
      open.splice(minPos, 1);

      if (current === goalIdx) {
        bestIdx = current;
        break;
      }

      closed[current] = 1;
      const cx = current % this.cols;
      const cz = Math.floor(current / this.cols);
      const distToGoal = Math.hypot(goal.gx - cx, goal.gz - cz);
      if (distToGoal < bestDist) {
        bestDist = distToGoal;
        bestIdx = current;
      }

      for (const [dx, dz, cost] of dirs) {
        const nx = cx + dx;
        const nz = cz + dz;
        if (this.isBlockedCell(nx, nz)) continue;
        // Prevent diagonal corner clipping
        if (dx !== 0 && dz !== 0) {
          if (this.isBlockedCell(cx + dx, cz) || this.isBlockedCell(cx, cz + dz)) continue;
        }
        const nIdx = nz * this.cols + nx;
        if (closed[nIdx]) continue;

        const tentativeG = gScore[current] + cost;
        if (tentativeG < gScore[nIdx]) {
          cameFrom[nIdx] = current;
          gScore[nIdx] = tentativeG;
          fScore[nIdx] = tentativeG + Math.hypot(goal.gx - nx, goal.gz - nz);
          if (!open.includes(nIdx)) open.push(nIdx);
        }
      }
    }

    const path: Vec2[] = [];
    let trace = bestIdx;
    while (trace !== -1 && trace !== startIdx) {
      const tx = trace % this.cols;
      const tz = Math.floor(trace / this.cols);
      path.push(this.gridToWorld(tx, tz));
      trace = cameFrom[trace];
    }
    path.reverse();
    if (bestIdx === goalIdx && path.length > 0) {
      path[path.length - 1] = this.clampToBounds(goalX, goalZ, 1.0);
    }
    return path;
  }
}
