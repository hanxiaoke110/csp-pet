import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';

const DOC_TOKEN = 'VJmgd3RB0oOzPfxV9MxcKzzyn1b';
const CLI_AS = process.env.LARK_CLI_AS || 'bot';

const PLATFORMS = [
  { key: 'windows-x86_64', marker: '下载链接（Windows 10 版本）：', ext: 'x64-setup.exe', expectedSize: 93941731 },
  { key: 'darwin-aarch64', marker: '苹果电脑 M 芯片下载链接：', ext: 'aarch64.dmg', expectedSize: 98514495 },
  { key: 'darwin-x86_64', marker: '苹果电脑 Intel 芯片下载链接：', ext: 'x64.dmg', expectedSize: 99637285 },
];

function runCli(args, timeout = 1200000) {
  return execFileSync('lark-cli', args, {
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    timeout,
    env: {
      ...process.env,
      LARKSUITE_CLI_NO_UPDATE_NOTIFIER: '1',
      LARKSUITE_CLI_NO_SKILLS_NOTIFIER: '1',
    },
  });
}

const fetchXml = () =>
  JSON.parse(runCli(['docs', '+fetch', '--doc', DOC_TOKEN, '--detail', 'with-ids', '--as', CLI_AS])).data.document.content;

function updateDoc(command, extraArgs) {
  const out = runCli([
    'docs', '+update', '--doc', DOC_TOKEN, '--command', command,
    ...extraArgs, '--as', CLI_AS,
  ]);
  const parsed = JSON.parse(out);
  if (!parsed.ok) throw new Error(`update ${command} failed: ${out.slice(0, 400)}`);
}

// 顶层块：li / figure / 标题 / 段落（<ul> 只是连续 li 的序列化外层，飞书真实块是 li）。figure 内取 source 信息。
function topBlocks(xml) {
  const blocks = [];
  const re = /<(li|figure)\b([^>]*)>([\s\S]*?)<\/\1>|<(h1|h2|h3|p)\b([^>]*)>([\s\S]*?)<\/\4>/g;
  let m;
  while ((m = re.exec(xml))) {
    const tag = m[1] || m[4];
    const attrs = m[2] ?? m[5] ?? '';
    const inner = m[3] ?? m[6] ?? '';
    const id = (attrs.match(/\bid="([^"]+)"/) || [])[1] || '';
    const srcM = tag === 'figure' ? inner.match(/<source\b([^>]*)\/?>/) : null;
    blocks.push({
      tag, id, pos: m.index,
      text: inner.replace(/<[^>]+>/g, ''),
      srcAttrs: srcM ? srcM[1] : '',
    });
  }
  return blocks;
}

const attr = (attrs, name) => (attrs.match(new RegExp(`\\b${name}="([^"]*)"`)) || [])[1] || '';

async function main() {
  const uRes = await fetch('https://gitee.com/hanliuliu110/csp-pet/raw/master/update.json?t=' + Date.now());
  if (!uRes.ok) throw new Error('fetch update.json failed ' + uRes.status);
  const manifest = await uRes.json();
  if (manifest.version !== '1.7.57') throw new Error('unexpected version ' + manifest.version);

  mkdirSync('.tmp/doc-assets', { recursive: true });
  for (const p of PLATFORMS) {
    const url = manifest.platforms[p.key].url;
    p.name = url.split('/').pop();
    if (!p.name.endsWith(p.ext)) throw new Error('filename mismatch: ' + p.name);
    const path = `.tmp/doc-assets/${p.name}`;
    if (!existsSync(path) || statSync(path).size !== p.expectedSize) {
      console.log(`下载 ${p.name} ...`);
      const res = await fetch(url, { redirect: 'follow' });
      if (!res.ok) throw new Error(`下载失败 ${p.name} HTTP ${res.status}`);
      writeFileSync(path, Buffer.from(await res.arrayBuffer()));
    }
    const size = statSync(path).size;
    if (size !== p.expectedSize) throw new Error(`${p.name} 字节数不符: ${size} != ${p.expectedSize}`);
    p.path = path;
    console.log(`已核对本地文件: ${p.name} (${size} bytes)`);
  }

  const beforeXml = fetchXml();
  const beforeImgCount = (beforeXml.match(/<img\b/g) || []).length;
  const beforeVideo = beforeXml.includes('name="智子演示视频.mp4"');
  const blocksBefore = topBlocks(beforeXml);
  const knownOuterIds = new Set(blocksBefore.map(b => b.id));
  const knownSrcIds = new Set(blocksBefore.map(b => attr(b.srcAttrs, 'id')).filter(Boolean));

  for (const p of PLATFORMS) {
    const li = blocksBefore.find(b => b.tag === 'li' && b.text.startsWith(p.marker));
    if (!li) throw new Error('未找到下载链接列表块: ' + p.marker);
    p.liId = li.id;
    const fig = blocksBefore.find(b => b.pos > li.pos && b.tag === 'figure' && /\.(exe|dmg)$/.test(attr(b.srcAttrs, 'name')));
    if (!fig) throw new Error('未找到旧安装包 figure: ' + p.marker);
    p.oldFigId = fig.id;
    p.oldSrcId = attr(fig.srcAttrs, 'id');
    console.log(`目标 ${p.name}: li=${p.liId}, 旧figure=${p.oldFigId}, 旧source=${p.oldSrcId} (${attr(fig.srcAttrs, 'name')})`);
  }

  // 1) 上传全部 3 个新安装包（全部成功才动旧块）
  for (const p of PLATFORMS) {
    runCli(['docs', '+media-insert', '--doc', DOC_TOKEN, '--file', p.path, '--type', 'file', '--file-view', 'card', '--as', CLI_AS]);
    console.log(`已上传新附件: ${p.name}`);
  }

  // 2) 找新上传的 figure 块，移到旧 figure 紧后方并验证相邻
  for (const p of PLATFORMS) {
    let bs = topBlocks(fetchXml());
    const found = bs.find(b => b.tag === 'figure' && !knownOuterIds.has(b.id) && attr(b.srcAttrs, 'name') === p.name);
    if (!found) throw new Error('上传后未找到新 figure: ' + p.name);
    p.newFigId = found.id;
    p.newSrcId = attr(found.srcAttrs, 'id');
    knownOuterIds.add(found.id);
    const sz = Number(attr(found.srcAttrs, 'size') || 0);
    if (sz && sz !== p.expectedSize) throw new Error(`远端附件大小不符 ${p.name}: ${sz}`);

    try {
      updateDoc('block_move_after', ['--block-id', p.oldFigId, '--src-block-ids', p.newFigId]);
    } catch (e) {
      console.log('外层 figure 移动失败，改用内层 source id 移动:', e.message.slice(0, 120));
      updateDoc('block_move_after', ['--block-id', p.oldSrcId, '--src-block-ids', p.newSrcId]);
    }

    bs = topBlocks(fetchXml());
    const iOld = bs.findIndex(b => b.id === p.oldFigId);
    const iNew = bs.findIndex(b => b.id === p.newFigId);
    if (iOld < 0 || iNew !== iOld + 1) {
      throw new Error(`移动后位置不符合预期 ${p.name}: iOld=${iOld}, iNew=${iNew}（旧附件未删，安全中止）`);
    }
    console.log(`已就位: 新figure ${p.newFigId} 紧随旧figure ${p.oldFigId}`);
  }

  // 3) 删除旧安装包 figure 外层块（不留下空 figure）
  try {
    updateDoc('block_delete', ['--block-id', PLATFORMS.map(p => p.oldFigId).join(',')]);
  } catch (e) {
    console.log('按 figure id 删除失败，改用 source id 删除:', e.message.slice(0, 120));
    updateDoc('block_delete', ['--block-id', PLATFORMS.map(p => p.oldSrcId).join(',')]);
  }
  console.log('已删除 3 个旧安装包附件块');

  // 4) 最终校验
  const afterXml = fetchXml();
  const afterBlocks = topBlocks(afterXml);
  for (const p of PLATFORMS) {
    const iLi = afterBlocks.findIndex(b => b.id === p.liId);
    if (iLi < 0 || afterBlocks[iLi + 1]?.id !== p.newFigId) {
      throw new Error(`最终位置校验失败: ${p.name}, iLi=${iLi}, next=${afterBlocks[iLi + 1]?.id}`);
    }
  }
  const sourceNames = afterBlocks.filter(b => b.tag === 'figure').map(b => attr(b.srcAttrs, 'name')).filter(Boolean);
  if (sourceNames.some(n => n.includes('1.7.56'))) throw new Error('仍存在 1.7.56 附件: ' + sourceNames.join(','));
  if ((afterXml.match(/<img\b/g) || []).length !== beforeImgCount) throw new Error('图片数量发生变化');
  if (beforeVideo && !afterXml.includes('name="智子演示视频.mp4"')) throw new Error('演示视频附件丢失');

  console.log('SUCCESS: 3 个安装包附件卡片已原位替换为 v1.7.57；当前文件附件:', JSON.stringify(sourceNames));
}

main().catch(err => {
  console.error('同步安装包附件失败:', err.message);
  process.exit(1);
});
