import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createServer } from 'vite';

function escapeXml(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function renderDiagnosticSvg(report, WORLD_ROOMS, WORLD_ROOM_LIST, WORLD_ROOM_ROW_MAP) {
  const maxGridX = Math.max(...WORLD_ROOM_LIST.map((r) => r.gridX + r.gridW));
  const maxGridY = Math.max(...WORLD_ROOM_LIST.map((r) => r.gridY + r.gridH));
  const cellW = 72;
  const cellH = 44;
  const gap = 8;
  const pad = 20;
  const topoW = pad * 2 + maxGridX * cellW + (maxGridX - 1) * gap;
  const topoH = pad * 2 + maxGridY * cellH + (maxGridY - 1) * gap + 28;

  const tilePx = 6;
  const roomBlockGap = 24;
  const roomSectionW = Math.max(topoW, 120 * tilePx + 40);
  const roomH = 27 * tilePx + 34;
  const totalH = topoH + 36 + WORLD_ROOM_LIST.length * (roomH + roomBlockGap) + 30;
  const totalW = Math.max(topoW, roomSectionW) + 20;

  const parts = [];
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}" style="background:#0b1016;font-family:Consolas,monospace">`);
  parts.push(`<text x="20" y="24" fill="#38bdf8" font-size="14" font-weight="bold">M3 WORLD DIAGNOSTIC // ${WORLD_ROOM_LIST.length} ROOMS (${maxGridX}x${maxGridY}) · ERRORS: ${report.errors.length} · WARNINGS: ${report.warnings.length}</text>`);

  const boxOf = (id) => {
    const r = WORLD_ROOMS[id];
    return {
      x: pad + r.gridX * (cellW + gap),
      y: 34 + pad + r.gridY * (cellH + gap),
      w: r.gridW * cellW + (r.gridW - 1) * gap,
      h: r.gridH * cellH + (r.gridH - 1) * gap,
    };
  };

  const seenPairs = new Set();
  for (const room of WORLD_ROOM_LIST) {
    const a = boxOf(room.id);
    for (const exit of room.exits) {
      const pair = [room.id, exit.targetRoom].sort().join('--');
      if (seenPairs.has(pair)) continue;
      seenPairs.add(pair);
      const b = boxOf(exit.targetRoom);
      const isDash = exit.requiresDash || WORLD_ROOMS[exit.targetRoom].exits.some((e) => e.targetRoom === room.id && e.requiresDash);
      const isHidden = exit.hidden || WORLD_ROOMS[exit.targetRoom].secret;
      const stroke = isHidden ? '#d93848' : isDash ? '#ffd802' : '#38bdf8';
      parts.push(`<line x1="${a.x + a.w / 2}" y1="${a.y + a.h / 2}" x2="${b.x + b.w / 2}" y2="${b.y + b.h / 2}" stroke="${stroke}" stroke-width="3" ${isHidden ? 'stroke-dasharray="4 3"' : ''}/>`);
    }
  }

  for (const room of WORLD_ROOM_LIST) {
    const b = boxOf(room.id);
    const roomErrs = report.errors.filter((i) => i.roomId === room.id).length;
    const stroke = roomErrs > 0 ? '#ef4444' : room.secret ? '#d93848' : '#38bdf8';
    const fill = roomErrs > 0 ? '#3a1219' : room.theme === 'sunlit' ? '#3d3314' : '#142230';
    parts.push(`<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
    parts.push(`<text x="${b.x + b.w / 2}" y="${b.y + 18}" text-anchor="middle" fill="#edf2f1" font-size="11" font-weight="bold">${escapeXml(room.id)}</text>`);
    parts.push(`<text x="${b.x + b.w / 2}" y="${b.y + 33}" text-anchor="middle" fill="${roomErrs > 0 ? '#fca5a5' : '#94a3b8'}" font-size="9">${escapeXml(room.shortLabel)} (${roomErrs} err)</text>`);
  }

  let curY = topoH + 40;
  for (const room of WORLD_ROOM_LIST) {
    const rows = WORLD_ROOM_ROW_MAP[room.id];
    const cols = rows[0].length;
    const roomIssues = report.issues.filter((i) => i.roomId === room.id);
    const softlockedSet = new Set([
      ...report.softlockedSurfacesByRoom[room.id].base,
      ...report.softlockedSurfacesByRoom[room.id].dj,
      ...report.softlockedSurfacesByRoom[room.id].dash,
    ]);
    const headerColor = roomIssues.some((i) => i.severity === 'error') ? '#f87171' : '#4ade80';
    parts.push(`<text x="20" y="${curY + 14}" fill="${headerColor}" font-size="12" font-weight="bold">${escapeXml(room.id)} · ${escapeXml(room.title)} [${cols}x27] · issues=${roomIssues.length}</text>`);
    const ox = 20;
    const oy = curY + 22;
    parts.push(`<rect x="${ox}" y="${oy}" width="${cols * tilePx}" height="${27 * tilePx}" fill="#0f1722" stroke="#2b3742" stroke-width="1"/>`);

    for (let r = 0; r < rows.length; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const ch = rows[r][c];
        if (ch === '.' || ch === 'L') continue;
        const x = ox + c * tilePx;
        const y = oy + r * tilePx;
        let fill = '#64748b';
        let h = tilePx;
        if (ch === '#') fill = '#334155';
        else if (ch === '=') { fill = '#38bdf8'; h = 2.5; }
        else if (ch === 'B') { fill = '#f97316'; h = 3.5; }
        else if (ch === '^') fill = '#ef4444';
        else if (ch === 'V') fill = '#22c55e';
        else if (ch === 'U') fill = '#0ea5e955';
        else if (ch === 'P') fill = '#eab308';
        else if (ch === '>' || ch === '<') fill = '#a855f7';
        else if (ch === 'O') fill = '#ffd802';
        else if (ch === '$') fill = '#7dd3fc';
        else if (ch === 'K') fill = '#4ade80';
        else if ('ECTDGR'.includes(ch) || ch === 'S') fill = '#f43f5e';
        else if (ch === 'I') fill = '#94a3b888';
        else if (ch === 'F') fill = '#fb7185';
        else if (ch === 'H' || ch === 'A') fill = '#34d399';
        parts.push(`<rect x="${x}" y="${y}" width="${tilePx}" height="${h}" fill="${fill}"/>`);
      }
    }

    for (const mp of room.movingPlatforms) {
      const mx = ox + (mp.x / 16) * tilePx;
      const my = oy + (mp.y / 16) * tilePx;
      const mw = (mp.width / 16) * tilePx;
      const mr = (mp.range / 16) * tilePx;
      if (mp.axis === 'x') {
        parts.push(`<line x1="${mx - mr}" y1="${my + 2}" x2="${mx + mr + mw}" y2="${my + 2}" stroke="#fbbf24" stroke-width="1" stroke-dasharray="2 2"/>`);
      } else {
        parts.push(`<line x1="${mx + mw / 2}" y1="${my - mr}" x2="${mx + mw / 2}" y2="${my + mr}" stroke="#fbbf24" stroke-width="1" stroke-dasharray="2 2"/>`);
      }
      parts.push(`<rect x="${mx}" y="${my}" width="${mw}" height="3" fill="#fbbf24"/>`);
    }

    for (const exit of room.exits) {
      const ex = ox + (exit.zone.x / 16) * tilePx;
      const ey = oy + (exit.zone.y / 16) * tilePx;
      const ew = Math.max(3, (exit.zone.width / 16) * tilePx);
      const eh = Math.max(3, (exit.zone.height / 16) * tilePx);
      const color = exit.hidden ? '#d93848' : exit.requiresDash ? '#ffd802' : '#4ade80';
      parts.push(`<rect x="${ex}" y="${ey}" width="${ew}" height="${eh}" fill="${color}55" stroke="${color}" stroke-width="1.5"/>`);
    }

    for (const s of report.graphs[room.id].surfaces) {
      if (softlockedSet.has(s.id)) {
        parts.push(`<rect x="${ox + s.colStart * tilePx}" y="${oy + s.row * tilePx - 3}" width="${(s.colEnd - s.colStart + 1) * tilePx}" height="4" fill="#ef4444"/>`);
      }
    }
    for (const issue of roomIssues) {
      if (!issue.tile) continue;
      const ix = ox + issue.tile.col * tilePx;
      const iy = oy + issue.tile.row * tilePx;
      const iw = ((issue.tile.colEnd ?? issue.tile.col) - issue.tile.col + 1) * tilePx;
      parts.push(`<rect x="${ix - 1}" y="${iy - 1}" width="${iw + 2}" height="${tilePx + 2}" fill="none" stroke="${issue.severity === 'error' ? '#ef4444' : '#f59e0b'}" stroke-width="1.5"/>`);
    }

    curY += roomH + roomBlockGap;
  }

  parts.push('</svg>');
  return parts.join('\n');
}

const server = await createServer({
  configFile: false,
  logLevel: 'error',
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
});

try {
  const { validateWorld } = await server.ssrLoadModule('/src/m3/world/validateWorld.ts');
  const { WORLD_ROOMS, WORLD_ROOM_LIST, WORLD_ROOM_ROW_MAP } = await server.ssrLoadModule('/src/m3/world/worldMap.ts');
  const report = validateWorld();

  console.log('=== M3 MOVEMENT ENVELOPE (px) ===');
  console.log(JSON.stringify(report.envelope, null, 2));
  console.log('\n=== REACHABLE ROOMS BY TIER ===');
  console.log(`base (${report.reachableRoomsByTier.base.length}):`, report.reachableRoomsByTier.base.join(', '));
  console.log(`dj   (${report.reachableRoomsByTier.dj.length}):`, report.reachableRoomsByTier.dj.join(', '));
  console.log(`dash (${report.reachableRoomsByTier.dash.length}):`, report.reachableRoomsByTier.dash.join(', '));
  console.log(`\n=== ISSUES: ${report.errors.length} errors, ${report.warnings.length} warnings ===`);
  for (const issue of report.issues) {
    console.log(`[${issue.severity.toUpperCase()}][${issue.code}] ${issue.roomId}${issue.tier ? ` (${issue.tier})` : ''}: ${issue.message}`);
  }

  const svgFlagIdx = process.argv.indexOf('--svg');
  if (svgFlagIdx >= 0 && process.argv[svgFlagIdx + 1]) {
    const outPath = resolve(process.argv[svgFlagIdx + 1]);
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, renderDiagnosticSvg(report, WORLD_ROOMS, WORLD_ROOM_LIST, WORLD_ROOM_ROW_MAP), 'utf8');
    console.log(`\nWrote diagnostic SVG to ${outPath}`);
  }

  if ((report.errors.length > 0 || report.warnings.length > 0) && process.argv.includes('--strict')) {
    process.exitCode = 1;
  }
} finally {
  await server.close();
}
