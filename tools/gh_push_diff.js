/* 只推差异（Git Data API）。本机 github.com:443 被代理阻断，git push 走不通，
   但 api.github.com 是通的，所以走 API 建 blob → tree → commit → 移动 ref。

   用法: GH_TOKEN=$(gh auth token) node tools/gh_push_diff.js <repoDir> <owner> <repo> [branch]
   可选: GAP_MS=600（每个 blob 之间隔多久，命中二级限流就调大）

   跟 tools/gh_push_api.js 的区别：那个把【所有】跟踪文件重推一遍（几百个文件、几分钟），
   这个只推 origin/main..HEAD 之间变动的文件，base_tree 用远端那一版，其余文件一个字节都不动。
   远端 ref 如果不在本地（别人推过），自动退回整树推送，不硬来。 */
const fs = require('fs');
const path = require('path');
const cp = require('child_process');

const dir = process.argv[2], owner = process.argv[3], repo = process.argv[4];
const branch = process.argv[5] || 'main';
const TOKEN = process.env.GH_TOKEN;
if (!dir || !owner || !repo || !TOKEN) throw new Error('用法: GH_TOKEN=… node tools/gh_push_diff.js <repoDir> <owner> <repo> [branch]');

const API = 'https://api.github.com';
const H = {
  Authorization: 'Bearer ' + TOKEN,
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'Content-Type': 'application/json',
  'User-Agent': 'handoff-push-diff'
};
const sleep = ms => new Promise(s => setTimeout(s, ms));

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

const git = (...a) => cp.execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8' });

(async () => {
  const remote = await api('GET', `/repos/${owner}/${repo}/git/ref/heads/${branch}`);
  const baseSha = remote.object.sha;
  let localBase = '';
  try { localBase = git('rev-parse', `origin/${branch}`).trim(); } catch (e) { /* 没有 origin ref */ }
  console.log('远端', branch, '=', baseSha, '| 本地 origin/' + branch, '=', localBase || '(无)');

  if (localBase !== baseSha) {
    console.error('远端已经领先/分叉，本地没有它的提交——不能做差异推送。');
    console.error('请改用整树推送: node tools/gh_push_api.js ' + dir + ' ' + owner + ' ' + repo);
    process.exit(2);
  }

  /* 变动清单：A/M/D/R。
     必须用 -z：默认输出会把中文路径用引号 + 八进制转义包起来（"00-\345\205\210..."），
     直接拿去读文件就是 ENOENT。-z 是 NUL 分隔、路径原样。 */
  const raw = cp.execFileSync('git', ['-C', dir, 'diff', '--name-status', '-z', '-M', baseSha, 'HEAD'],
                              { encoding: 'buffer' }).toString('utf8').split('\0').filter(Boolean);
  const entries = [];
  for (let i = 0; i < raw.length;) {
    const st = raw[i][0];
    if (st === 'R') {                       /* R100\0旧\0新\0 */
      entries.push({ path: raw[i + 1], del: true });
      entries.push({ path: raw[i + 2], add: true });
      i += 3;
    } else {                                /* M\0路径\0 */
      entries.push({ path: raw[i + 1], del: st === 'D', add: st !== 'D' });
      i += 2;
    }
  }
  console.log('变动文件:', entries.length, '（新增/修改', entries.filter(e => e.add).length,
              '，删除', entries.filter(e => e.del).length, '）');
  if (!entries.length) { console.log('没有要推的东西'); return; }

  const GAP = Number(process.env.GAP_MS || 600);
  const tree = [];
  let last = 0, done = 0;
  for (const e of entries) {
    if (e.del) { tree.push({ path: e.path, mode: '100644', type: 'blob', sha: null }); continue; }
    const buf = fs.readFileSync(path.join(dir, e.path));
    const wait = last + GAP - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now();
    const sha = (await api('POST', `/repos/${owner}/${repo}/git/blobs`,
      { content: buf.toString('base64'), encoding: 'base64' })).sha;
    tree.push({ path: e.path.split(path.sep).join('/'), mode: '100644', type: 'blob', sha });
    done++;
    if (done % 20 === 0 || done === entries.length) console.log(`  blobs ${done}/${entries.length}`);
  }

  const baseTree = (await api('GET', `/repos/${owner}/${repo}/git/commits/${baseSha}`)).tree.sha;
  const newTree = await api('POST', `/repos/${owner}/${repo}/git/trees`, { base_tree: baseTree, tree });
  console.log('tree:', newTree.sha);

  const msg = git('log', '-1', '--pretty=%B').trim();
  const commit = await api('POST', `/repos/${owner}/${repo}/git/commits`,
    { message: msg, tree: newTree.sha, parents: [baseSha] });
  console.log('commit:', commit.sha);

  const ref = await api('PATCH', `/repos/${owner}/${repo}/git/refs/heads/${branch}`, { sha: commit.sha });
  console.log('已推送 →', ref.ref, ref.object.sha);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
