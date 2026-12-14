import { computeAttackTiles, computeMoveTiles, dist, previewCombat } from './combat.js';

export function chooseAiAction(state, unit) {
  const { grid, units } = state;
  const enemies = units.filter((u) => u.hp > 0 && u.team === 'player');
  if (enemies.length === 0) return { move: null, target: null, ability: unit.abilities[0] };

  const ability = unit.abilities.find((a) => a.cdLeft === 0) ?? unit.abilities[0];
  const { reachable } = computeMoveTiles(grid, units, unit);
  const candidates = [{ x: unit.x, y: unit.y }, ...reachable.values()];

  let bestScore = -1e9;
  let bestPlan = { move: null, target: null, ability };

  for (const pos of candidates) {
    const tile = grid[pos.y][pos.x];
    const atkMap = computeAttackTiles(grid, unit, ability, pos.x, pos.y);
    let minD = 999;
    for (const foe of enemies) minD = Math.min(minD, dist(pos.x, pos.y, foe.x, foe.y));

    const posValue = tile.defBonus * 0.4 + tile.elev * 12 + (tile.id === 'SHRINE' && unit.hp < unit.maxHp ? 14 : 0);

    let hitSomething = false;
    for (const foe of enemies) {
      if (!atkMap.has(`${foe.x},${foe.y}`)) continue;
      hitSomething = true;
      const pv = previewCombat(grid, units, unit, foe, ability, pos.x, pos.y);
      const killBonus = pv.damage >= foe.hp ? 90 : 0;
      const expectedDmg = (pv.damage * pv.hitChance) / 100;
      const score = expectedDmg * 3 + killBonus + posValue - (foe.hp / foe.maxHp) * 10;
      if (score > bestScore) {
        bestScore = score;
        bestPlan = { move: pos.x === unit.x && pos.y === unit.y ? null : pos, target: foe, ability };
      }
    }

    if (!hitSomething) {
      const score = posValue - minD * 12;
      if (score > bestScore) {
        bestScore = score;
        bestPlan = { move: pos.x === unit.x && pos.y === unit.y ? null : pos, target: null, ability };
      }
    }
  }
  return bestPlan;
}
