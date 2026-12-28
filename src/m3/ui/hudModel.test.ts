import { expect, it } from 'vitest';
import { createRun } from '../core/progress';
import { getMapLayout } from './mapLayout';
import { dashCooldownProgress, hudLayout, TOOL_GAP, TOOL_SIZE } from './hudModel';

it('keeps the map below the toolbar and accounts for the canvas scale and safe insets', () => {
  for (const [width, height] of [[693, 390], [960, 540], [1536, 864]]) {
    const layout = hudLayout(width, height, 32, 24, 12);
    expect(layout.x * layout.sx).toBeGreaterThanOrEqual(32);
    expect(layout.right * layout.sx).toBeLessThanOrEqual(width - 24);
    expect(layout.y * layout.sy).toBeGreaterThanOrEqual(12);
    expect(layout.mapY).toBeGreaterThan(layout.y + TOOL_SIZE);
    expect(layout.x + 5 * TOOL_SIZE + 4 * TOOL_GAP).toBeLessThan(layout.battleX);
    expect(layout.battleX + layout.battleWidth).toBeLessThan(layout.right - 218);
    expect(layout.storyX + 292).toBeLessThan(layout.right - 218);
  }
});

it('shares visibility, radar, secret rooms and collection markers between both maps', () => {
  const run = createRun();
  for (const expanded of [false, true]) {
    const initial = getMapLayout(run, expanded);
    expect(initial.rooms.filter(r => r.known).map(r => r.room.id)).toEqual(['med_corridor']);
    expect(initial.rooms.some(r => !r.known && !r.scanned)).toBe(true);
    expect(initial.rooms.some(r => !r.known && (r.operator || r.originite))).toBe(false);
    const radar = getMapLayout({ ...run, hasRadar: true }, expanded);
    expect(radar.rooms).toHaveLength(13);
    expect(radar.rooms.find(r => r.room.secret)).toMatchObject({ known: false, scanned: false, signal: true });
    expect(radar.connectors.some(c => c.secret)).toBe(true);
    expect(radar.rooms.some(r => r.scanned && r.operator)).toBe(true);
    const visitedSignal = getMapLayout({ ...run, hasRadar: true, visitedRooms: [...run.visitedRooms, 'lower_cargo', 'prts_core'] }, expanded);
    expect(visitedSignal.rooms.find(r => r.room.secret)).toMatchObject({ known: true, signal: false });
    const secret = getMapLayout({ ...run, visitedRooms: [...run.visitedRooms, 'lower_cargo', 'prts_core'] }, expanded);
    expect(secret.rooms.some(r => r.room.secret && r.known)).toBe(true);
    expect(secret.connectors.some(c => c.secret)).toBe(true);
  }
});

it('quantizes dash cooldown into a bottom-up recovery progress', () => {
  expect(dashCooldownProgress(false, 42, 42)).toBe(1);
  expect(dashCooldownProgress(true, 42, 42)).toBe(0);
  expect(dashCooldownProgress(true, 21, 42)).toBe(0.5);
  expect(dashCooldownProgress(true, 0, 42)).toBe(1);
  expect(dashCooldownProgress(true, -5, 42)).toBe(1);
});
