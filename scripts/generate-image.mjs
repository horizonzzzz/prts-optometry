#!/usr/bin/env node
// 本地生图调用脚本：读取仓库根目录 .env.local，调用 OpenAI 兼容 Images API 并保存图片。
// 用法：node scripts/generate-image.mjs --prompt "..." --out "assets/ai/_drafts/out.png" [--size 1024x1024] [--model "..."] [--dry-run]

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ENV_PATH = resolve(REPO_ROOT, '.env.local');

/** 解析 .env 文本为键值表，忽略注释与空行。 */
function parseEnv(text) {
  const result = {};
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

/** 解析命令行参数。 */
function parseArgs(argv) {
  const args = {
    prompt: '',
    out: '',
    size: '',
    model: '',
    dryRun: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      args.dryRun = true;
    } else if (arg === '--prompt' || arg === '--out' || arg === '--size' || arg === '--model') {
      const value = argv[++i];
      if (value === undefined) {
        console.error(`参数 ${arg} 缺少值`);
        process.exit(1);
      }
      args[arg.slice(2)] = value;
    } else {
      console.error(`未知参数：${arg}`);
      process.exit(1);
    }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.prompt) {
    console.error('缺少 --prompt 参数');
    process.exit(1);
  }
  if (!args.out) {
    console.error('缺少 --out 参数');
    process.exit(1);
  }

  let fileEnv = {};
  try {
    fileEnv = parseEnv(await readFile(ENV_PATH, 'utf8'));
  } catch {
    // .env.local 不存在时继续，依赖环境变量
  }

  const pick = (key) => (process.env[key] ?? fileEnv[key] ?? '').trim();

  const apiUrl = pick('IMAGE_API_URL');
  const apiKey = pick('IMAGE_API_KEY');
  const model = args.model || pick('IMAGE_API_MODEL');
  const size = args.size || pick('IMAGE_API_SIZE') || '1024x1024';

  if (args.dryRun) {
    console.log('[dry-run] 未发起真实请求，配置检查通过');
    console.log(`  IMAGE_API_URL  : ${apiUrl || '(未配置)'}`);
    console.log(`  IMAGE_API_KEY  : ${apiKey ? '(已配置)' : '(未配置)'}`);
    console.log(`  model          : ${model || '(使用接口默认)'}`);
    console.log(`  size           : ${size}`);
    console.log(`  out            : ${args.out}`);
    console.log(`  prompt         : ${args.prompt}`);
    return;
  }

  if (!apiUrl || !apiKey) {
    console.error('缺少生图接口配置，请先在仓库根目录的 .env.local 中填写：');
    console.error('  IMAGE_API_URL=你的接口地址');
    console.error('  IMAGE_API_KEY=你的密钥');
    console.error('也可以直接设置同名环境变量（优先级更高）。');
    process.exit(1);
  }

  const body = {
    prompt: args.prompt,
    size,
    n: 1,
  };
  if (model) body.model = model;

  let response;
  try {
    response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    });
  } catch (error) {
    console.error(`请求生图接口失败：${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    console.error(`生图接口返回错误 ${response.status}: ${text.slice(0, 500)}`);
    process.exit(1);
  }

  const json = await response.json();
  const item = json?.data?.[0];
  if (!item) {
    console.error('生图接口响应缺少 data[0] 字段');
    process.exit(1);
  }

  let bytes;
  if (item.b64_json) {
    bytes = Buffer.from(item.b64_json, 'base64');
  } else if (item.url) {
    const imageResponse = await fetch(item.url);
    if (!imageResponse.ok) {
      console.error(`下载生成图片失败 ${imageResponse.status}`);
      process.exit(1);
    }
    bytes = Buffer.from(await imageResponse.arrayBuffer());
  } else {
    console.error('生图接口响应既无 b64_json 也无 url 字段');
    process.exit(1);
  }

  const outPath = isAbsolute(args.out) ? args.out : resolve(REPO_ROOT, args.out);
  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, bytes);
  console.log(`已保存：${outPath}（${bytes.length} 字节）`);
}

await main();
