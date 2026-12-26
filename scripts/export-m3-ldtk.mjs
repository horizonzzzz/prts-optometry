import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  logLevel: 'error',
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
});

try {
  const { serializeWorldToLdtk, loadLdtkWorld } = await server.ssrLoadModule('/src/m3/world/ldtkWorld.ts');
  const { WORLD_ROOM_LIST, WORLD_ROOM_ROW_MAP } = await server.ssrLoadModule('/src/m3/world/worldMap.ts');

  const project = serializeWorldToLdtk(WORLD_ROOM_LIST, WORLD_ROOM_ROW_MAP);
  const json = `${JSON.stringify(project, null, 2)}\n`;
  const outPath = resolve(dirname(fileURLToPath(import.meta.url)), '../src/m3/world/rhodes-world.ldtk');
  writeFileSync(outPath, json, 'utf8');

  const loaded = loadLdtkWorld(json);
  const expectedIds = WORLD_ROOM_LIST.map((room) => room.id).sort();
  assert.deepStrictEqual(Object.keys(loaded.rooms).sort(), expectedIds);
  for (const room of WORLD_ROOM_LIST) {
    assert.deepStrictEqual(loaded.rowMap[room.id], WORLD_ROOM_ROW_MAP[room.id], `${room.id} ASCII rows mismatch`);
    assert.deepStrictEqual(loaded.rooms[room.id], room, `${room.id} room metadata mismatch`);
  }

  const exitCount = WORLD_ROOM_LIST.reduce((sum, room) => sum + room.exits.length, 0);
  const platformCount = WORLD_ROOM_LIST.reduce((sum, room) => sum + room.movingPlatforms.length, 0);
  console.log(`Exported ${WORLD_ROOM_LIST.length} rooms, ${exitCount} exits, ${platformCount} moving platforms to ${outPath}`);
  console.log('Round-trip verification passed: ASCII rows, exits, moving platforms and metadata match 100%.');
} finally {
  await server.close();
}
