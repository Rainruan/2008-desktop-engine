/* 用 GitHub Git Data API 推送（本机 github.com:443 被代理阻断，git push 报 CONNECT tunnel 502）
   用法: GH_TOKEN=xxx GAP_MS=800 node tools/gh_push_api.js <repoDir> <owner> <repo>
   169 个文件约 3.5 分钟；若报 secondary rate limit 把 GAP_MS 调大。token 只从环境变量读，不落盘。 */
const fs = require('fs');
const path = require('path');
const cp = require('child_process');

const dir = process.argv[2];
const owner = process.argv[3];
const repo = process.argv[4];
const TOKEN = process.env.GH_TOKEN;
if (!dir || !owner || !repo || !TOKEN) throw new Error('missing args');

const API = 'https://api.github.com';
const H = {
  Authorization: 'Bearer ' + TOKEN,
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'Content-Type': 'application/json',
  'User-Agent': 'handoff-push'
};

async function api(method, p, body) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const r = await fetch(API + p, { method, headers: H, body: body ? JSON.stringify(body) : undefined });
    const txt = await r.text();
    let j = null;
    try { j = txt ? JSON.parse(txt) : null; } catch (e) { j = { raw: txt }; }
    if (r.status === 200 || r.status === 201) return j;
    if (r.status === 403 && /secondary rate limit|abuse/i.test(txt)) {
      const wait = 45000 + attempt * 30000;
      console.log(`    [limits] 等待 ${Math.round(wait / 1000)}s 后重试`);
      await new Promise(s => setTimeout(s, wait));
      continue;
    }
    if (r.status === 409 || r.status === 422) { throw new Error(`${method} ${p} ${r.status}: ${txt.slice(0, 300)}`); }
    if (r.status >= 500 || r.status === 429) { await new Promise(s => setTimeout(s, 5000 * (attempt + 1))); continue; }
    throw new Error(`${method} ${p} ${r.status}: ${txt.slice(0, 300)}`);
  }
  throw new Error('retries exhausted: ' + p);
}
const sleep = ms => new Promise(s => setTimeout(s, ms));

(async () => {
  const list = cp.execFileSync('git', ['-C', dir, 'ls-files', '-z'], { encoding: 'buffer' })
    .toString('utf8').split('\0').filter(Boolean);
  console.log('files:', list.length);

  const blobs = new Array(list.length);
  let done = 0;
  const GAP = Number(process.env.GAP_MS || 800);   /* 全局节流：命中二级限流就调大 */
  let last = 0;
  for (let i = 0; i < list.length; i++) {
    const rel = list[i];
    const buf = fs.readFileSync(path.join(dir, rel));
    const wait = last + GAP - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now();
    const sha = (await api('POST', `/repos/${owner}/${repo}/git/blobs`, {
      content: buf.toString('base64'), encoding: 'base64'
    })).sha;
    blobs[i] = { path: rel.split(path.sep).join('/'), mode: '100644', type: 'blob', sha };
    done++;
    if (done % 20 === 0 || done === list.length) console.log(`  blobs ${done}/${list.length}`);
  }
  console.log('blobs done:', blobs.length);

  const tree = await api('POST', `/repos/${owner}/${repo}/git/trees`, { tree: blobs });
  console.log('tree:', tree.sha, 'entries:', tree.tree.length);

  const msg = cp.execFileSync('git', ['-C', dir, 'log', '-1', '--pretty=%B'], { encoding: 'utf8' }).trim();
  let parents = [];
  try {
    const cur = await api('GET', `/repos/${owner}/${repo}/git/ref/heads/main`);
    parents = [cur.object.sha];
  } catch (e) { /* 空仓库 */ }
  console.log('parent:', parents[0] || '(none)');

  const commit = await api('POST', `/repos/${owner}/${repo}/git/commits`, {
    message: msg, tree: tree.sha, parents
  });
  console.log('commit:', commit.sha);

  let ref;
  try {
    ref = await api('POST', `/repos/${owner}/${repo}/git/refs`, { ref: 'refs/heads/main', sha: commit.sha });
  } catch (e) {
    ref = await api('PATCH', `/repos/${owner}/${repo}/git/refs/heads/main`, { sha: commit.sha, force: true });
  }
  console.log('ref:', ref.ref, ref.object.sha);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
