import { chooseAiAction } from './ai.js';
import { isMuted, setMuted, sfx } from './audio.js';
import { computeAttackTiles, computeMoveTiles, keyOf, previewCombat, reconstructPath, resolveAbility } from './combat.js';
import { buildMapGrid, MAPS } from './map.js';
import { renderBoard } from './renderer.js';
import { createUnits } from './units.js';

function mulberry32(a) {
  return () => {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const el = {
  mapSelect: document.getElementById('mapSelect'),
  turnBadge: document.getElementById('turnBadge'),
  turnOrderBar: document.getElementById('turnOrderBar'),
  muteBtn: document.getElementById('muteBtn'),
  endTurnBtn: document.getElementById('endTurnBtn'),
  resetBtn: document.getElementById('resetBtn'),
  unitCard: document.getElementById('unitCard'),
  abilityBar: document.getElementById('abilityBar'),
  terrainInfo: document.getElementById('terrainInfo'),
  previewCard: document.getElementById('previewCard'),
  rosterList: document.getElementById('rosterList'),
  combatLog: document.getElementById('combatLog'),
  banner: document.getElementById('banner'),
  canvas: document.getElementById('boardCanvas'),
};

let state = null;

function initBattle(mapIdx = 0, seed = 1) {
  const mapDef = MAPS[mapIdx] ?? MAPS[0];
  state = {
    mapIdx,
    mapDef,
    grid: buildMapGrid(mapDef),
    units: createUnits(mapDef),
    rng: mulberry32(seed),
    round: 1,
    phase: 'player',
    over: null,
    selectedId: null,
    abilityIdx: 0,
    activeAbility: null,
    moveTiles: new Map(),
    moveParents: new Map(),
    attackTiles: new Map(),
    hoverTile: { x: 2, y: 2 },
    hoverPath: null,
    hitPreview: null,
    floaters: [],
    logs: [{ type: 'info', msg: `Battle started on ${mapDef.name}. Advance and secure high ground!` }],
  };
  el.banner.classList.add('hidden');
  selectUnit(state.units.find((u) => u.team === 'player' && u.hp > 0)?.id ?? null);
  syncUI();
}

function getSelected() {
  return state.units.find((u) => u.id === state.selectedId && u.hp > 0) ?? null;
}

function selectUnit(id) {
  state.selectedId = id;
  state.abilityIdx = 0;
  refreshRanges();
  syncUI();
}

function refreshRanges() {
  const u = getSelected();
  state.moveTiles = new Map();
  state.moveParents = new Map();
  state.attackTiles = new Map();
  state.activeAbility = null;
  if (!u || u.team !== 'player' || state.phase !== 'player' || state.over) return;
  if (!u.moved) {
    const { reachable, parent } = computeMoveTiles(state.grid, state.units, u);
    state.moveTiles = reachable;
    state.moveParents = parent;
  }
  if (!u.acted) {
    const ab = u.abilities[state.abilityIdx] ?? u.abilities[0];
    state.activeAbility = ab;
    if (ab && ab.cdLeft === 0) {
      state.attackTiles = computeAttackTiles(state.grid, u, ab);
    }
  }
}

function selectAbility(idx) {
  const u = getSelected();
  if (!u || !u.abilities[idx] || u.abilities[idx].cdLeft > 0) return;
  state.abilityIdx = idx;
  refreshRanges();
  syncUI();
}

function addFloat(x, y, text, color) {
  state.floaters.push({ x, y, text, color, age: 0 });
}

function executePlayerMove(u, tx, ty) {
  u.x = tx;
  u.y = ty;
  u.moved = true;
  sfx.step();
  refreshRanges();
  syncUI();
}

function executePlayerAttack(u, tx, ty) {
  const ab = state.activeAbility;
  if (!ab || ab.cdLeft > 0) return;
  const res = resolveAbility(state, u, tx, ty, ab);
  if (res.length === 0) return;
  for (const r of res) {
    state.logs.unshift({ type: r.logType, msg: r.msg });
    const col = r.type === 'heal' ? '#34d399' : r.type === 'crit' ? '#f5b942' : r.type === 'miss' ? '#94a3b8' : '#fb7185';
    addFloat(r.target.x, r.target.y, r.text, col);
    if (r.type === 'heal') sfx.heal();
    else if (r.type === 'crit') sfx.crit();
    else if (r.type === 'miss') sfx.miss();
    else sfx.hit();
  }
  if (ab.cd > 0) ab.cdLeft = ab.cd;
  u.acted = true;
  u.moved = true;
  checkVictory();
  refreshRanges();
  syncUI();
}

function checkVictory() {
  const pAlive = state.units.some((u) => u.team === 'player' && u.hp > 0);
  const eAlive = state.units.some((u) => u.team === 'enemy' && u.hp > 0);
  if (!eAlive) {
    state.over = 'VICTORY';
    el.banner.innerHTML = `<h1>VICTORY</h1><p>Ironvale forces cleared ${state.mapDef.name} in ${state.round} rounds!</p><button id="playAgainBtn" class="btn btn-primary">Play Next Battle</button>`;
    el.banner.classList.remove('hidden');
    document.getElementById('playAgainBtn')?.addEventListener('click', () => initBattle((state.mapIdx + 1) % MAPS.length));
  } else if (!pAlive) {
    state.over = 'DEFEAT';
    el.banner.innerHTML = `<h1 style="color:#f43f5e">DEFEAT</h1><p>Your squad fell on ${state.mapDef.name}. Regroup and strike back.</p><button id="playAgainBtn" class="btn btn-primary">Retry Battle</button>`;
    el.banner.classList.remove('hidden');
    document.getElementById('playAgainBtn')?.addEventListener('click', () => initBattle(state.mapIdx));
  }
}

function endPlayerTurn() {
  if (state.over || state.phase !== 'player') return;
  state.phase = 'enemy';
  sfx.turn();
  refreshRanges();
  syncUI();
  setTimeout(runEnemyPhase, 180);
}

function runEnemyPhase() {
  const enemies = state.units.filter((u) => u.team === 'enemy' && u.hp > 0);
  for (const e of enemies) {
    if (state.grid[e.y][e.x].id === 'SHRINE' && e.hp < e.maxHp) {
      const h = Math.min(12, e.maxHp - e.hp);
      e.hp += h;
      addFloat(e.x, e.y, `+${h} SHRINE`, '#34d399');
    }
    const plan = chooseAiAction(state, e);
    if (plan.move) {
      e.x = plan.move.x;
      e.y = plan.move.y;
    }
    if (plan.target) {
      const res = resolveAbility(state, e, plan.target.x, plan.target.y, plan.ability);
      for (const r of res) {
        state.logs.unshift({ type: r.logType, msg: r.msg });
        addFloat(r.target.x, r.target.y, r.text, r.type === 'miss' ? '#94a3b8' : '#fb7185');
      }
      if (plan.ability.cd > 0) plan.ability.cdLeft = plan.ability.cd;
    }
    checkVictory();
    if (state.over) break;
  }
  if (!state.over) {
    state.round++;
    state.phase = 'player';
    for (const u of state.units) {
      if (u.hp <= 0) continue;
      u.moved = false;
      u.acted = false;
      for (const ab of u.abilities) if (ab.cdLeft > 0) ab.cdLeft--;
      if (u.team === 'player' && state.grid[u.y][u.x].id === 'SHRINE' && u.hp < u.maxHp) {
        const h = Math.min(12, u.maxHp - u.hp);
        u.hp += h;
        addFloat(u.x, u.y, `+${h} SHRINE`, '#34d399');
        state.logs.unshift({ type: 'heal', msg: `${u.name} heals +${h} HP at Sun Shrine.` });
      }
    }
    selectUnit(state.units.find((u) => u.team === 'player' && u.hp > 0)?.id ?? null);
  }
  syncUI();
}

function updateHover(tx, ty) {
  if (tx < 0 || ty < 0 || tx >= state.mapDef.cols || ty >= state.mapDef.rows) return;
  state.hoverTile = { x: tx, y: ty };
  const u = getSelected();
  const k = keyOf(tx, ty);
  state.hoverPath = u && state.moveTiles.has(k) ? reconstructPath(state.moveParents, u.x, u.y, tx, ty) : null;
  state.hitPreview = null;
  if (u && state.attackTiles.has(k) && state.activeAbility) {
    const t = state.units.find((x) => x.hp > 0 && x.x === tx && x.y === ty);
    if (t && ((state.activeAbility.type === 'heal' && t.team === 'player') || (state.activeAbility.type !== 'heal' && t.team === 'enemy'))) {
      state.hitPreview = previewCombat(state.grid, state.units, u, t, state.activeAbility);
    }
  }
  syncUI();
}

function handleClick(tx, ty) {
  if (state.over || state.phase !== 'player') return;
  const k = keyOf(tx, ty);
  const u = getSelected();
  const clicked = state.units.find((x) => x.hp > 0 && x.x === tx && x.y === ty);

  if (u && state.attackTiles.has(k) && state.activeAbility) {
    if (state.activeAbility.type === 'heal' && clicked?.team === 'player') {
      executePlayerAttack(u, tx, ty);
      return;
    }
    if (state.activeAbility.type !== 'heal' && clicked?.team === 'enemy') {
      executePlayerAttack(u, tx, ty);
      return;
    }
  }
  if (clicked && clicked.team === 'player') {
    selectUnit(clicked.id);
    return;
  }
  if (u && state.moveTiles.has(k)) {
    executePlayerMove(u, tx, ty);
  }
}

function syncUI() {
  el.turnBadge.textContent = `ROUND ${state.round} · ${state.phase === 'player' ? 'PLAYER PHASE' : 'ENEMY PHASE'}`;
  el.turnBadge.className = `turn-badge${state.phase === 'enemy' ? ' enemy' : ''}`;

  const order = [...state.units].filter((u) => u.hp > 0).sort((a, b) => b.spd - a.spd);
  el.turnOrderBar.innerHTML = order
    .map((u) => `<span class="turn-pip ${u.team}${u.id === state.selectedId ? ' active' : ''}">${u.short} ${u.hp}</span>`)
    .join('');

  const u = getSelected();
  if (u) {
    el.unitCard.innerHTML = `
      <div class="unit-name"><span>${u.name}</span><span style="color:${u.color}">${u.hp}/${u.maxHp} HP</span></div>
      <div class="hp-bar"><div class="hp-fill" style="width:${Math.round((u.hp / u.maxHp) * 100)}%"></div></div>
      <div class="stat-grid">
        <div class="stat-pill">ATK<b>${u.atk}</b></div>
        <div class="stat-pill">DEF<b>${u.def}</b></div>
        <div class="stat-pill">MOV<b>${u.moved ? 0 : u.move}</b></div>
      </div>`;
    el.abilityBar.innerHTML = u.abilities
      .map((a, i) => `<button class="ability-btn${i === state.abilityIdx ? ' selected' : ''}" data-ab="${i}" ${a.cdLeft > 0 || u.acted ? 'disabled' : ''}>
        <div class="ability-head"><span>[${a.key}] ${a.name}</span><span>${a.cdLeft > 0 ? `CD ${a.cdLeft}` : `RNG ${a.range}`}</span></div>
        <div style="color:#9db2d4;margin-top:2px">${a.desc}</div>
      </button>`)
      .join('');
    el.abilityBar.querySelectorAll('[data-ab]').forEach((btn) =>
      btn.addEventListener('click', () => selectAbility(Number(btn.getAttribute('data-ab'))))
    );
  }

  const ht = state.hoverTile ? state.grid[state.hoverTile.y]?.[state.hoverTile.x] : null;
  if (ht) {
    el.terrainInfo.innerHTML = `<b>${ht.name}</b> (${state.hoverTile.x},${state.hoverTile.y})<div style="color:#9db2d4;margin-top:3px">${ht.desc}</div>`;
  }

  if (state.hitPreview) {
    const p = state.hitPreview;
    el.previewCard.innerHTML = p.isHeal
      ? `<b style="color:#34d399">HEAL +${p.damage} HP</b> · 100% Hit`
      : `<b>DMG: ${p.damage}</b> · <b>HIT: ${p.hitChance}%</b> · <b style="color:#f5b942">CRIT: ${p.critChance}%</b>
         <div style="color:#9db2d4;margin-top:4px">${p.highGround ? '+High Ground (+4 DMG, +12% Hit) ' : ''}${p.flank ? '+Flank (+3 DMG, +8% Hit) ' : ''}${p.coverPenalty ? `-Cover (-${p.coverPenalty}% Hit)` : ''}</div>`;
  } else {
    el.previewCard.innerHTML = 'Hover an enemy in red range to preview Damage, Hit %, Crit %, and Terrain bonuses.';
  }

  el.rosterList.innerHTML = state.units
    .map((x) => `<div class="roster-row ${x.team}${x.hp <= 0 ? ' down' : ''}"><span>${x.name}</span><span>${x.hp}/${x.maxHp}</span></div>`)
    .join('');

  el.combatLog.innerHTML = state.logs
    .slice(0, 12)
    .map((l) => `<div class="log-entry ${l.type}">${l.msg}</div>`)
    .join('');

  renderBoard(el.canvas, state);
}

// Populate maps dropdown
el.mapSelect.innerHTML = MAPS.map((m, i) => `<option value="${i}">${m.name}</option>`).join('');
el.mapSelect.addEventListener('change', () => initBattle(Number(el.mapSelect.value)));
el.endTurnBtn.addEventListener('click', endPlayerTurn);
el.resetBtn.addEventListener('click', () => initBattle(state.mapIdx));
el.muteBtn.addEventListener('click', () => {
  setMuted(!isMuted());
  el.muteBtn.textContent = isMuted() ? 'SFX OFF' : 'SFX ON';
});

el.canvas.addEventListener('mousemove', (ev) => {
  if (!state.layout) return;
  const rect = el.canvas.getBoundingClientRect();
  const scaleX = el.canvas.width / rect.width;
  const scaleY = el.canvas.height / rect.height;
  const x = Math.floor(((ev.clientX - rect.left) * scaleX - state.layout.offX) / state.layout.tileSize);
  const y = Math.floor(((ev.clientY - rect.top) * scaleY - state.layout.offY) / state.layout.tileSize);
  updateHover(x, y);
});

el.canvas.addEventListener('click', (ev) => {
  if (!state.layout) return;
  const rect = el.canvas.getBoundingClientRect();
  const scaleX = el.canvas.width / rect.width;
  const scaleY = el.canvas.height / rect.height;
  const x = Math.floor(((ev.clientX - rect.left) * scaleX - state.layout.offX) / state.layout.tileSize);
  const y = Math.floor(((ev.clientY - rect.top) * scaleY - state.layout.offY) / state.layout.tileSize);
  handleClick(x, y);
});

window.addEventListener('keydown', (ev) => {
  if (ev.key === ' ') { ev.preventDefault(); endPlayerTurn(); }
  else if (ev.key === 'r' || ev.key === 'R') initBattle(state.mapIdx);
  else if (ev.key === '1') selectAbility(0);
  else if (ev.key === '2') selectAbility(1);
  else if (ev.key === 'Tab') {
    ev.preventDefault();
    const alive = state.units.filter((u) => u.team === 'player' && u.hp > 0);
    const idx = alive.findIndex((u) => u.id === state.selectedId);
    if (alive.length > 0) selectUnit(alive[(idx + 1) % alive.length].id);
  }
});

// Deterministic ?shot= hook for verifying and screenshotting key battle states
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
initBattle(0, Number(params.get('seed') ?? 1));

if (shot === 'play') {
  const van = state.units.find((u) => u.cls === 'VANGUARD');
  const arc = state.units.find((u) => u.cls === 'RANGER');
  const lan = state.units.find((u) => u.cls === 'LANCER');
  if (van && arc && lan) {
    van.x = 5; van.y = 3;
    arc.x = 4; arc.y = 3;
    lan.x = 7; lan.y = 3;
    selectUnit(arc.id);
    updateHover(7, 3);
  }
} else if (shot === 'combat') {
  const arc = state.units.find((u) => u.cls === 'RANGER');
  const lan = state.units.find((u) => u.cls === 'LANCER');
  if (arc && lan) {
    arc.x = 5; arc.y = 3;
    lan.x = 8; lan.y = 2; lan.hp = 31;
    selectUnit(arc.id);
    selectAbility(1);
    updateHover(8, 2);
    addFloat(8, 2, 'CRIT -29!', '#f5b942');
    state.logs.unshift({ type: 'crit', msg: 'Arc Ranger hits Dread Lancer with Piercing Volley for 29 DMG (CRIT!).' });
    syncUI();
  }
} else if (shot === 'end') {
  state.round = 5;
  for (const e of state.units.filter((u) => u.team === 'enemy')) e.hp = 0;
  checkVictory();
  syncUI();
}
