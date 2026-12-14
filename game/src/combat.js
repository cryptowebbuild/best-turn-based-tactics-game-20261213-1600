export function keyOf(x, y) {
  return `${x},${y}`;
}

export function dist(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

export function hasLineOfSight(grid, ax, ay, bx, by) {
  const steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 2;
  if (steps === 0) return true;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const tx = Math.round(ax + (bx - ax) * t);
    const ty = Math.round(ay + (by - ay) * t);
    if ((tx === ax && ty === ay) || (tx === bx && ty === by)) continue;
    if (grid[ty]?.[tx]?.blocksLoS) return false;
  }
  return true;
}

export function computeMoveTiles(grid, units, unit) {
  const rows = grid.length;
  const cols = grid[0].length;
  const occ = new Map();
  for (const u of units) {
    if (u.hp > 0 && u.id !== unit.id) occ.set(keyOf(u.x, u.y), u);
  }

  const bestCost = new Map([[keyOf(unit.x, unit.y), 0]]);
  const parent = new Map();
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  const reachable = new Map();

  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    const k = keyOf(cur.x, cur.y);
    if (cur.cost > (bestCost.get(k) ?? 999)) continue;
    if (!(cur.x === unit.x && cur.y === unit.y) && !occ.has(k)) {
      reachable.set(k, { x: cur.x, y: cur.y, cost: cur.cost });
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const tile = grid[ny][nx];
      if (!tile.passable) continue;
      const blocker = occ.get(keyOf(nx, ny));
      if (blocker && blocker.team !== unit.team) continue;
      const nc = cur.cost + tile.moveCost;
      if (nc <= unit.move) {
        const nk = keyOf(nx, ny);
        if (nc < (bestCost.get(nk) ?? 999)) {
          bestCost.set(nk, nc);
          parent.set(nk, k);
          queue.push({ x: nx, y: ny, cost: nc });
        }
      }
    }
  }
  return { reachable, parent };
}

export function reconstructPath(parent, sx, sy, tx, ty) {
  const path = [];
  let cur = keyOf(tx, ty);
  const start = keyOf(sx, sy);
  while (cur && cur !== start) {
    const [x, y] = cur.split(',').map(Number);
    path.push({ x, y });
    cur = parent.get(cur);
  }
  path.push({ x: sx, y: sy });
  return path.reverse();
}

export function computeAttackTiles(grid, attacker, ability, fromX = attacker.x, fromY = attacker.y) {
  const rows = grid.length;
  const cols = grid[0].length;
  const tiles = new Map();
  const rng = ability?.range ?? attacker.range;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const d = dist(fromX, fromY, x, y);
      if (d >= 1 && d <= rng && !grid[y][x].blocksLoS && hasLineOfSight(grid, fromX, fromY, x, y)) {
        tiles.set(keyOf(x, y), { x, y });
      }
    }
  }
  return tiles;
}

export function previewCombat(grid, units, attacker, target, ability, fromX = attacker.x, fromY = attacker.y) {
  if (ability.type === 'heal') {
    return {
      isHeal: true,
      damage: 22,
      hitChance: 100,
      critChance: 0,
      highGround: false,
      flank: false,
      coverPenalty: 0,
    };
  }
  const atkTile = grid[fromY][fromX];
  const defTile = grid[target.y][target.x];
  const highGround = atkTile.elev > defTile.elev;
  const flank = units.some(
    (u) => u.hp > 0 && u.team === attacker.team && u.id !== attacker.id && dist(u.x, u.y, target.x, target.y) <= 1
  );
  const coverPenalty = attacker.cls === 'PYRE' || attacker.cls === 'HEXER' ? 0 : defTile.defBonus;
  const defMitigation = ability.type === 'pierce' ? 0 : target.def;
  const rawDmg = Math.round(attacker.atk * ability.dmgMult + (highGround ? 4 : 0) + (flank ? 3 : 0) - defMitigation);
  const damage = Math.max(4, rawDmg);
  const hitChance = Math.max(35, Math.min(99, attacker.acc + ability.accBonus + (highGround ? 12 : 0) + (flank ? 8 : 0) - coverPenalty));
  const critChance = Math.min(60, attacker.crit + (highGround ? 8 : 0) + (flank ? 10 : 0));
  return { isHeal: false, damage, hitChance, critChance, highGround, flank, coverPenalty };
}

export function resolveAbility(state, attacker, targetX, targetY, ability) {
  const { grid, units, rng } = state;
  const results = [];
  if (ability.type === 'heal') {
    const ally = units.find((u) => u.hp > 0 && u.x === targetX && u.y === targetY && u.team === attacker.team);
    if (!ally) return results;
    const heal = Math.min(ally.maxHp - ally.hp, 22);
    ally.hp += heal;
    results.push({ target: ally, type: 'heal', amount: heal, text: `+${heal} HP`, logType: 'heal', msg: `${attacker.name} mends ${ally.name} (+${heal} HP).` });
    return results;
  }

  const coords = [{ x: targetX, y: targetY }];
  if (ability.type === 'aoe') {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) coords.push({ x: targetX + dx, y: targetY + dy });
  }

  for (const pt of coords) {
    const target = units.find((u) => u.hp > 0 && u.x === pt.x && u.y === pt.y && u.team !== attacker.team);
    if (!target) continue;
    const pv = previewCombat(grid, units, attacker, target, ability);
    const roll = rng() * 100;
    if (roll >= pv.hitChance) {
      const reason = pv.coverPenalty > 0 ? 'Cover Deflected!' : 'Evaded!';
      results.push({ target, type: 'miss', amount: 0, text: `MISS (${reason})`, logType: 'miss', msg: `${attacker.name} missed ${target.name} (${pv.hitChance}% hit — ${reason}).` });
      continue;
    }
    const isCrit = rng() * 100 < pv.critChance;
    let dmg = isCrit ? Math.round(pv.damage * 1.5) : pv.damage;
    if (ability.type === 'push') {
      const dx = Math.sign(target.x - attacker.x);
      const dy = Math.sign(target.y - attacker.y);
      const nx = target.x + dx;
      const ny = target.y + dy;
      const blocked =
        ny < 0 || nx < 0 || ny >= grid.length || nx >= grid[0].length ||
        !grid[ny][nx].passable ||
        units.some((u) => u.hp > 0 && u.x === nx && u.y === ny);
      if (blocked) dmg += 6;
      else { target.x = nx; target.y = ny; }
    }
    target.hp = Math.max(0, target.hp - dmg);
    const tag = isCrit ? `CRIT -${dmg}!` : `-${dmg}`;
    results.push({
      target,
      type: isCrit ? 'crit' : 'hit',
      amount: dmg,
      text: tag,
      logType: isCrit ? 'crit' : 'hit',
      msg: `${attacker.name} hits ${target.name} with ${ability.name} for ${dmg} DMG${isCrit ? ' (CRIT!)' : ''}${target.hp === 0 ? ' — SLAIN!' : ''}.`,
    });
  }
  return results;
}
