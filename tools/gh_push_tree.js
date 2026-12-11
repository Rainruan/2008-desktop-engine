/* 按 git 对象精确推送整棵树（Git Data API）。
   本机 github.com:443 被代理阻断，git push 走不通；api.github.com 是通的。

   用法: GH_TOKEN=$(gh auth token) node tools/gh_push_tree.js <repoDir> <owner> <repo> [branch]

   为什么不用磁盘上的文件（tools/gh_push_api.js / gh_push_diff.js 都踩过）：
     ① Windows 的 core.autocrlf 会把工作区文件转成 CRLF，按磁盘字节上传，
        远端 blob 就和本地 HEAD 的 blob 不是同一个内容——树哈希永远对不上；
     ② 之前用非 -z 的 git 输出取路径，中文路径被引号 + 八进制转义包住，
        远端就多出一堆 `"00-\345\205\210..."` 这种假文件，真名反而缺失。
   这个脚本只认 git 对象：路径取自 `ls-tree -z`（原样、不转义），
   内容取自 `cat-file blob <sha>`（就是仓库里那一份字节），权限也照抄。
   推完远端 tree sha 必须等于本地 HEAD^{tree}，脚本会自己验。 */
const cp = require('child_process');

const dir = process.argv[2], owner = process.argv[3], repo = process.argv[4];
const branch = process.argv[5] || 'main';
const TOKEN = process.env.GH_TOKEN;
if (!dir || !owner || !repo || !TOKEN) {
  console.error('用法: GH_TOKEN=$(gh auth token) node tools/gh_push_tree.js <repoDir> <owner> <repo> [branch]');
  process.exit(1);
}

const API = 'https://api.github.com';
const H = {
  Authorization: 'Bearer ' + TOKEN,
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'Content-Type': 'application/json',
  'User-Agent': 'handoff-push-tree'
};
const sleep = ms => new Promise(s => setTimeout(s, ms));
const gitBuf = (...a) => cp.execFileSync('git', ['-C', dir, ...a], { encoding: 'buffer', maxBuffer: 1 << 28 });

async function api(method, p, body) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const r = await fetch(API + p, { method, headers: H, body: body ? JSON.stringify(body) : undefined });
    const txt = await r.text();
    let j = null;
    try { j = txt ? JSON.parse(txt) : null; } catch (e) { j = { raw: txt }; }
    if (r.status === 200 || r.status === 201) return j;
    if (r.status === 403 && /secondary rate limit|abuse/i.test(txt)) {
      const wait = 45000 + attempt * 30000;
      console.log(`    [limits] 等 ${Math.round(wait / 1000)}s 重试`);
      await sleep(wait); continue;
    }
    if (r.status === 409 || r.status === 422) throw new Error(`${method} ${p} ${r.status}: ${txt.slice(0, 300)}`);
    if (r.status >= 500 || r.status === 429) { await sleep(5000 * (attempt + 1)); continue; }
    throw new Error(`${method} ${p} ${r.status}: ${txt.slice(0, 300)}`);
  }
  throw new Error('retries exhausted: ' + p);
}

(async () => {
  /* 1. 本地 HEAD 的完整清单：mode / sha / 路径（原样） */
  const raw = gitBuf('ls-tree', '-r', '-z', 'HEAD').toString('utf8').split('\0').filter(Boolean);
  const files = raw.map(line => {
    const m = line.match(/^(\d+) (\w+) ([0-9a-f]+)\t(.*)$/s);
    if (!m) throw new Error('ls-tree 行解析不了: ' + line.slice(0, 120));
    return { mode: m[1], type: m[2], sha: m[3], path: m[4] };
  }).filter(f => f.type === 'blob');
  console.log('本地 HEAD 文件数:', files.length);

  /* 2. 远端现在有什么（用来跳过已经一致的 blob，省时间） */
  const ref = await api('GET', `/repos/${owner}/${repo}/git/ref/heads/${branch}`);
  const parentSha = ref.object.sha;
  const parentCommit = await api('GET', `/repos/${owner}/${repo}/git/commits/${parentSha}`);
  const have = new Set();
  let page = await api('GET', `/repos/${owner}/${repo}/git/trees/${parentCommit.tree.sha}?recursive=1`);
  for (const e of page.tree) if (e.type === 'blob') have.add(e.sha);
  console.log('远端现有 blob:', have.size);

  /* 3. 缺的 blob 逐个上传（内容取自 git 对象，不是磁盘） */
  const todo = files.filter(f => !have.has(f.sha));
  console.log('需要上传:', todo.length);
  const GAP = Number(process.env.GAP_MS || 350);
  let last = 0, done = 0;
  for (const f of todo) {
    const buf = gitBuf('cat-file', 'blob', f.sha);
    const wait = last + GAP - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now();
    const sha = (await api('POST', `/repos/${owner}/${repo}/git/blobs`,
      { content: buf.toString('base64'), encoding: 'base64' })).sha;
    if (sha !== f.sha) throw new Error(`blob 不一致 ${f.path}: 本地 ${f.sha} 远端 ${sha}`);
    done++;
    if (done % 25 === 0 || done === todo.length) console.log(`  blobs ${done}/${todo.length}`);
  }

  /* 4. 整棵树（不带 base_tree：远端那些转义假路径就此消失） */
  const tree = await api('POST', `/repos/${owner}/${repo}/git/trees`, {
    tree: files.map(f => ({ path: f.path, mode: f.mode, type: 'blob', sha: f.sha }))
  });
  const localTree = cp.execFileSync('git', ['-C', dir, 'rev-parse', 'HEAD^{tree}'], { encoding: 'utf8' }).trim();
  console.log('远端 tree:', tree.sha, '| 本地 HEAD^{tree}:', localTree, tree.sha === localTree ? '✓ 一致' : '✗ 不一致');
  if (tree.sha !== localTree) throw new Error('树哈希不一致，先别推 ref');

  /* 5. 提交 + 移动 ref */
  const msg = cp.execFileSync('git', ['-C', dir, 'log', '-1', '--pretty=%B'], { encoding: 'utf8' }).trim();
  const commit = await api('POST', `/repos/${owner}/${repo}/git/commits`,
    { message: msg, tree: tree.sha, parents: [parentSha] });
  const out = await api('PATCH', `/repos/${owner}/${repo}/git/refs/heads/${branch}`, { sha: commit.sha });
  console.log('已推送 →', out.ref, out.object.sha);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
