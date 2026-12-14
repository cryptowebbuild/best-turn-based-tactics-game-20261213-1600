import { keyOf } from './combat.js';

export function renderBoard(canvas, state) {
  const ctx = canvas.getContext('2d');
  const { grid, units, selectedId, moveTiles, attackTiles, hoverTile, hoverPath, activeAbility, floaters, hitPreview } = state;
  const rows = grid.length;
  const cols = grid[0].length;
  const padX = 24;
  const padY = 20;
  const tileSize = Math.floor(Math.min((canvas.width - padX * 2) / cols, (canvas.height - padY * 2) / rows));
  const offX = Math.floor((canvas.width - cols * tileSize) / 2);
  const offY = Math.floor((canvas.height - rows * tileSize) / 2);

  state.layout = { tileSize, offX, offY, cols, rows };
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Subtle background grid glow
  ctx.fillStyle = '#080d17';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const t = grid[y][x];
      const px = offX + x * tileSize;
      const py = offY + y * tileSize - (t.elev > 0 ? t.elev * 4 : 0);

      // Elevation side bevel for ridge/wall
      if (t.elev > 0) {
        ctx.fillStyle = '#1d1f2b';
        ctx.fillRect(px + 1, py + tileSize - 6, tileSize - 2, t.elev * 4 + 5);
      }

      ctx.fillStyle = t.color;
      ctx.fillRect(px + 1, py + 1, tileSize - 2, tileSize - 2);
      ctx.strokeStyle = '#182438';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 1, py + 1, tileSize - 2, tileSize - 2);

      drawTerrainDetail(ctx, t, px, py, tileSize);

      const k = keyOf(x, y);
      if (moveTiles.has(k)) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
        ctx.fillRect(px + 2, py + 2, tileSize - 4, tileSize - 4);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
        ctx.strokeRect(px + 3, py + 3, tileSize - 6, tileSize - 6);
      }
      if (attackTiles.has(k)) {
        const isHeal = activeAbility?.type === 'heal';
        ctx.fillStyle = isHeal ? 'rgba(52, 211, 153, 0.24)' : 'rgba(244, 63, 94, 0.25)';
        ctx.fillRect(px + 3, py + 3, tileSize - 6, tileSize - 6);
        ctx.strokeStyle = isHeal ? '#34d399' : '#fb7185';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px + 3, py + 3, tileSize - 6, tileSize - 6);
      }
      if (hoverTile && hoverTile.x === x && hoverTile.y === y) {
        ctx.strokeStyle = '#f5b942';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(px + 2, py + 2, tileSize - 4, tileSize - 4);
      }
    }
  }

  // Hover movement path preview
  if (hoverPath && hoverPath.length > 1) {
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 3;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    hoverPath.forEach((pt, i) => {
      const t = grid[pt.y][pt.x];
      const cx = offX + pt.x * tileSize + tileSize / 2;
      const cy = offY + pt.y * tileSize + tileSize / 2 - (t.elev > 0 ? t.elev * 4 : 0);
      if (i === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Render units
  for (const u of units) {
    if (u.hp <= 0) continue;
    const t = grid[u.y][u.x];
    const px = offX + u.x * tileSize;
    const py = offY + u.y * tileSize - (t.elev > 0 ? t.elev * 4 : 0);
    const cx = px + tileSize / 2;
    const cy = py + tileSize / 2;
    const isSel = u.id === selectedId;

    if (isSel) {
      ctx.strokeStyle = '#f5b942';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy + 2, tileSize * 0.36, 0, Math.PI * 2);
      ctx.stroke();
    }

    drawUnitSilhouette(ctx, u, cx, cy, tileSize, u.acted && u.team === 'player');

    // Compact crisp HP bar
    const bw = tileSize - 14;
    const bx = px + 7;
    const by = py + tileSize - 11;
    ctx.fillStyle = '#090d16';
    ctx.fillRect(bx, by, bw, 6);
    ctx.fillStyle = u.team === 'player' ? '#34d399' : '#f43f5e';
    ctx.fillRect(bx + 1, by + 1, Math.max(2, ((bw - 2) * u.hp) / u.maxHp), 4);
  }

  // Floating combat feedback
  for (const f of floaters) {
    const px = offX + f.x * tileSize + tileSize / 2;
    const py = offY + f.y * tileSize + 8 - f.age * 16;
    ctx.font = 'bold 13px system-ui';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#000';
    ctx.fillText(f.text, px + 1, py + 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, px, py);
  }

  // Hover on-board damage badge (never occlude the target tile)
  if (hitPreview && hoverTile) {
    const placeLeft = hoverTile.x >= cols - 3;
    const px = placeLeft
      ? Math.max(8, offX + hoverTile.x * tileSize - 148)
      : Math.min(canvas.width - 148, offX + hoverTile.x * tileSize + tileSize + 8);
    const py = Math.max(8, offY + hoverTile.y * tileSize + 6);
    ctx.fillStyle = 'rgba(13, 21, 36, 0.94)';
    ctx.fillRect(px, py, 140, 48);
    ctx.strokeStyle = hitPreview.isHeal ? '#34d399' : '#f5b942';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px, py, 140, 48);
    ctx.fillStyle = '#e9f0fb';
    ctx.font = 'bold 12px system-ui';
    ctx.textAlign = 'left';
    if (hitPreview.isHeal) {
      ctx.fillText(`MEND: +${hitPreview.damage} HP`, px + 8, py + 20);
      ctx.fillStyle = '#34d399';
      ctx.font = '11px system-ui';
      ctx.fillText('100% Guaranteed', px + 8, py + 37);
    } else {
      ctx.fillText(`DMG ${hitPreview.damage} · HIT ${hitPreview.hitChance}%`, px + 8, py + 20);
      ctx.fillStyle = '#f5b942';
      ctx.font = '11px system-ui';
      ctx.fillText(`CRIT ${hitPreview.critChance}%${hitPreview.highGround ? ' · HIGH+' : ''}${hitPreview.flank ? ' · FLANK' : ''}`, px + 8, py + 37);
    }
  }
}

function drawTerrainDetail(ctx, t, px, py, sz) {
  const cx = px + sz / 2;
  const cy = py + sz / 2;
  if (t.id === 'FOREST') {
    ctx.fillStyle = '#2d6a4f';
    ctx.beginPath();
    ctx.arc(cx - 8, cy + 2, 7, 0, Math.PI * 2);
    ctx.arc(cx + 7, cy + 4, 6, 0, Math.PI * 2);
    ctx.arc(cx, cy - 6, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (t.id === 'HIGH') {
    ctx.strokeStyle = '#8b80a3';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px + 6, py + 6, sz - 12, sz - 12);
    ctx.fillStyle = '#a79ec2';
    ctx.font = 'bold 10px system-ui';
    ctx.textAlign = 'right';
    ctx.fillText('+HG', px + sz - 6, py + 15);
  } else if (t.id === 'SHRINE') {
    ctx.strokeStyle = '#f5b942';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, py + 10); ctx.lineTo(px + sz - 10, cy);
    ctx.lineTo(cx, py + sz - 10); ctx.lineTo(px + 10, cy);
    ctx.closePath();
    ctx.stroke();
  } else if (t.id === 'WATER') {
    ctx.strokeStyle = '#1d4ed8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px + 8, cy - 4); ctx.lineTo(px + sz - 8, cy - 4);
    ctx.moveTo(px + 12, cy + 5); ctx.lineTo(px + sz - 12, cy + 5);
    ctx.stroke();
  } else if (t.id === 'WALL') {
    ctx.fillStyle = '#374151';
    ctx.fillRect(px + 8, py + 6, sz - 16, sz - 14);
    ctx.fillStyle = '#4b5563';
    ctx.fillRect(px + 10, py + 8, sz - 20, 10);
  }
}

function drawUnitSilhouette(ctx, u, cx, cy, sz, dimmed) {
  ctx.save();
  if (dimmed) ctx.globalAlpha = 0.55;
  ctx.fillStyle = '#0b1220';
  ctx.beginPath();
  ctx.arc(cx, cy, sz * 0.29, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = u.color;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = u.color;
  if (u.cls === 'VANGUARD' || u.cls === 'LANCER') {
    // Shield / lance silhouette
    ctx.fillRect(cx - 7, cy - 7, 14, 13);
    ctx.fillStyle = '#fff';
    ctx.fillRect(cx - 2, cy - 11, 4, 18);
  } else if (u.cls === 'RANGER' || u.cls === 'STALKER') {
    // Bow arc silhouette
    ctx.beginPath();
    ctx.arc(cx - 3, cy, 9, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = u.color;
    ctx.stroke();
    ctx.fillRect(cx - 5, cy - 1, 13, 2);
  } else if (u.cls === 'PYRE' || u.cls === 'HEXER') {
    // Arcane diamond / flame
    ctx.beginPath();
    ctx.moveTo(cx, cy - 11); ctx.lineTo(cx + 9, cy); ctx.lineTo(cx, cy + 10); ctx.lineTo(cx - 9, cy);
    ctx.closePath(); ctx.fill();
  } else if (u.cls === 'CLERIC') {
    // Cross emblem
    ctx.fillRect(cx - 2.5, cy - 9, 5, 18);
    ctx.fillRect(cx - 9, cy - 2.5, 18, 5);
  } else {
    // Golem octagon
    ctx.fillRect(cx - 9, cy - 8, 18, 16);
  }

  ctx.fillStyle = '#fff';
  ctx.font = 'bold 9px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(u.short, cx, cy - 13);
  ctx.restore();
}
