/* 回归验证实际打字时长、删改、双击和随机跳帧，使用 index.html 的正常启动入口。 */
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const url = pathToFileURL(path.resolve(__dirname, '..', 'index.html')).href;

async function checkTyping(browser, text) {
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.addInitScript(({ text }) => {
      Object.defineProperty(window, 'DesktopEngine', {
        configurable: true,
        set(engine) {
          const start = engine.start;
          engine.start = function (cfg) {
            cfg.dur = 1;
            cfg.typingCps = true;
            cfg.script = [
              { t: 1, act: 'dblclick', on: 'ic-qq', open: 'chat', x: 180, y: 44 },
              { act: 'wait', dur: 0.6 },
              { act: 'type', on: 'chat-input', text, send: false },
              { act: 'wait', dur: 0.6 },
              { act: 'bs', on: 'chat-input', all: true },
              { act: 'wait', dur: 0.2 },
              { act: 'type', on: 'chat-input', text: '还是明天再问吧', send: false },
              { act: 'send', on: 'chat-input', after: 'chat-input', delay: 0.3 },
              { act: 'wait', dur: 0.6 }
            ];
            return start.call(this, cfg);
          };
          Object.defineProperty(window, 'DesktopEngine', { value: engine, configurable: true });
        }
      });
    }, { text });
    await page.goto(url + '?ep=ep_auto');
    await page.waitForFunction(() => window.__debug);
    await page.evaluate(() => window.__shot());
    const data = await page.evaluate(() => ({
      acts: window.__acts(),
      types: window.__debug.types,
      events: window.__debug.events,
      messages: window.__debug.msgs.filter(message => message.t >= 0),
      mouse: window.__debug.mouse,
      duration: window.EPISODES.ep_auto.dur
    }));
    const first = data.types[0];
    const deleted = data.types[1];
    const rewritten = data.types[2];
    assert.ok(data.acts[3].t >= first.tEnd, '阅读等待必须从实际打字完成后开始');
    assert.ok(deleted.t >= first.tEnd + 0.6 - 1e-6, '先保留草稿，再删除');
    assert.ok(rewritten.t >= deleted.t + 0.2 - 1e-6, '删除后才重新输入');
    assert.equal(data.messages.at(-1).text, '还是明天再问吧', '发送完整重写文本');
    assert.ok(data.messages.at(-1).t >= rewritten.tEnd + 0.3 - 1e-6);
    const clicks = data.events.filter(event => event.kind === 'click');
    assert.ok(Math.abs(clicks[1].t - clicks[0].t - 0.13) < 1e-6, '双击间隔');
    const open = data.events.find(event => event.kind === 'open' && event.win === 'chat');
    assert.ok(open.t >= clicks[1].t, '窗口在双击结束后打开');
    assert.ok(data.mouse.every((point, i, points) =>
      Number.isFinite(point.t) && Number.isFinite(point.x) && Number.isFinite(point.y) &&
      (i === 0 || point.t >= points[i - 1].t)), '鼠标轨迹有效且单调');
    assert.ok(data.duration >= data.acts.at(-1).end, '片长覆盖实际完成时间');
    const snapshot = t => page.evaluate(time => {
      window.renderAt(time);
      return {
        text: window.textAt('chat-input', time),
        html: document.getElementById('chat-input').innerHTML,
        mouse: window.mouseAt(time),
        camera: window.camAt(time)
      };
    }, t);
    const moments = [first.t + 0.3, first.tEnd, deleted.t + 0.01, rewritten.t + 0.4];
    const expected = [];
    for (const time of moments) expected.push(await snapshot(time));
    for (const index of [3, 1, 0, 2]) {
      assert.deepEqual(await snapshot(moments[index]), expected[index], '随机跳帧得到相同状态');
    }
    assert.deepEqual(errors, [], '页面无运行错误');
    console.log(`通过 ${text.length} 字草稿，输入完成 ${first.tEnd.toFixed(2)}s，片长 ${data.duration.toFixed(2)}s`);
  } finally {
    await page.close();
  }
}

async function checkForum(browser) {
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  try {
    await page.goto(url + '?ep=ep01');
    await page.waitForFunction(() => window.__debug);
    const data = await page.evaluate(() => {
      const d = window.__debug;
      const typed = d.types.find(type => type.on === 'tb-reply');
      const click = d.events.find(event => event.kind === 'click' && event.on === 'tb-post');
      const nextPage = d.navs.find(nav => nav.t > typed.t && nav.kind === 'go');
      window.__shot();
      window.renderAt(click.t - 0.0001);
      const target = Array.from(document.querySelectorAll('[id]')).find(node =>
        node.id === 'tb-post' && node.getClientRects().length);
      const rect = target.getBoundingClientRect();
      const framing = [143, 146, 149.5].map(time => {
        window.renderAt(time);
        const field = Array.from(document.querySelectorAll('[id="tb-reply"]')).find(node =>
          node.getClientRects().length);
        return { time, camera: window.camAt(time), field: field.getBoundingClientRect().toJSON() };
      });
      window.renderAt(nextPage.t + 1.2);
      const reply = Array.from(document.querySelectorAll('[id="tb-reply"]')).find(node =>
        node.getClientRects().length);
      const postedDraft = reply.textContent;
      window.renderAt(typed.tEnd);
      const draftBefore = window.textAt('tb-reply', typed.tEnd);
      return { typed, click, nextPage, framing, postedDraft, draftBefore,
        rect: rect.toJSON(), mouse: window.mouseAt(click.t) };
    });
    assert.ok(data.click.t > data.typed.tEnd, '发表晚于输入完成');
    assert.ok(data.nextPage.t > data.click.t, '刷新晚于发表');
    assert.equal(data.postedDraft, '', '发表后新页面的回复框清空');
    assert.equal(data.draftBefore, 'LZ我也暗影之月的 MT 周末有空可以带你', '倒回发表前保留完整草稿');
    assert.ok(data.mouse.x >= data.rect.left && data.mouse.x <= data.rect.right &&
      data.mouse.y >= data.rect.top && data.mouse.y <= data.rect.bottom, '光标落在当前页面的发表按钮');
    for (const { time, camera, field } of data.framing) {
      assert.ok(field.left + 10 >= camera.x && field.left + 380 <= camera.x + camera.w &&
        field.top >= camera.y && field.bottom + 30 <= camera.y + camera.h,
      `${time}s 镜头覆盖回复文字和候选条`);
    }
    console.log(`通过第一集论坛，打完 ${data.typed.tEnd.toFixed(2)}s，发表 ${data.click.t.toFixed(2)}s，刷新 ${data.nextPage.t.toFixed(2)}s`);
  } finally {
    await page.close();
  }
}

async function checkChatDependencies(browser) {
  for (const mode of ['longer', 'covered', 'missing']) {
    const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    try {
      await page.addInitScript(mode => {
        Object.defineProperty(window, 'DesktopEngine', {
          configurable: true,
          set(engine) {
            const start = engine.start;
            engine.start = function (cfg) {
              if (mode === 'longer') cfg.script.find(a => a.id === 'xy-call').dur = 6;
              if (mode === 'covered') cfg.script.push({ t: 99, act: 'focus', win: 'br' });
              if (mode === 'missing') cfg.script.find(a => a.id === 'akai-decline').afterAction = 'missing-action';
              return start.call(this, cfg);
            };
            Object.defineProperty(window, 'DesktopEngine', { value: engine, configurable: true });
          }
        });
      }, mode);
      await page.goto(url + '?ep=ep01');
      await page.waitForFunction(() => window.__debug || document.querySelector('pre'));
      if (mode !== 'longer') {
        const message = await page.locator('pre').innerText();
        assert.match(message, mode === 'covered' ? /akai-decline.*被 br 抢占前景/ : /missing-action/);
        assert.equal(errors.length, 1, '状态冲突明确报错');
        continue;
      }
      const data = await page.evaluate(() => {
        const acts = window.__acts();
        const open = acts.find(a => a.id === 'akai-open');
        const first = acts.find(a => a.id === 'xy-call');
        const second = acts.find(a => a.id === 'xy-news');
        const invite = acts.find(a => a.id === 'akai-invite');
        const cameras = window.__debug.cam;
        const decline = acts.find(a => a.id === 'akai-decline');
        return { open, first, second, invite, cameras, decline };
      });
      assert.ok(data.second.t >= data.first.completed + 0.34 - 0.0001, '延长输入后等发送再敲下一句');
      assert.ok(data.open.t > 97, '前文变长后开窗顺延');
      assert.ok(data.invite.t >= data.open.completed + 0.47 - 0.0001, '开窗后出现邀请');
      assert.ok(data.cameras.every(c => c.s === 1 && c.cx === 512 && c.cy === 384),
        '延长输入后仍输出完整桌面');
      assert.ok(data.decline.t > data.invite.completed + 1, '收到邀请后保留阅读时间');
      assert.deepEqual(errors, []);
    } finally {
      await page.close();
    }
  }
  console.log('通过延长输入后的操作顺延和全景保持，中途切窗和错误依赖会明确报错');
}

async function checkChat(browser) {
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(url + '?ep=ep01');
    await page.waitForFunction(() => window.__debug);
    await page.evaluate(() => window.__shot());
    const data = await page.evaluate(() => {
      const d = window.__debug;
      const times = [80.33, 86, 92, 100, 105.67, 110.33];
      const samples = [95.24, 97.5, 100.2, 103.5, 110.5].map(t => {
        window.renderAt(t);
        const state = d.state(t);
        const input = document.getElementById('kt-input').getBoundingClientRect().toJSON();
        const title = document.getElementById('kt-title').getBoundingClientRect().toJSON();
        const mouse = window.mouseAt(t);
        return { t, state, input, title, mouse, camera: window.camAt(t) };
      });
      return {
        cameras: d.cam,
        messages: d.msgs.filter(m => m.who === 'me' && m.t >= 78 && m.t <= 111),
        types: d.types.filter(type => type.t >= 78 && type.t <= 111),
        open: d.events.find(e => e.kind === 'open' && e.win === 'kt'),
        clicks: d.events.filter(e => e.kind === 'click' && e.on === 'bud-akai'),
        later: d.state(328).kt,
        times,
        samples
      };
    });
    assert.ok(data.cameras.length > 0 && data.cameras.every(c =>
      c.s === 1 && c.cx === 512 && c.cy === 384), '本集全程保持完整桌面');
    assert.deepEqual(data.messages.map(m => m.text), [
      '老婆老婆！！', '飞车出结婚系统了！！', '快上来 我们去结婚',
      '今晚不去了', '陪老婆跑飞车', '你不懂'
    ], '保留原片六句完整台词');
    data.messages.forEach((message, i) => {
      assert.ok(Math.abs(message.t - data.times[i]) < 0.001, '发送时刻对齐原片锚点');
      assert.ok(data.types[i].tEnd < message.t, '输入完成后才发送');
      if (i > 0) assert.ok(data.types[i].t > data.messages[i - 1].t, '相邻输入不重叠');
    });
    assert.ok(data.open.t >= data.clicks.at(-1).t, '实际双击完成后开窗');
    assert.ok(data.open.t < 94.9, '推近开始前窗口已经打开');
    for (const { t, input, title, mouse, camera, state } of data.samples) {
      assert.ok(state.kt.open, `${t}s 阿凯窗口打开`);
      assert.ok(state.kt.z > state.chat.z && state.kt.z > state.qq.z, '聊天窗位于前景');
      assert.ok(title.top >= camera.y && title.bottom <= camera.y + camera.h, '标题完整入镜');
      assert.ok(input.left >= camera.x && input.right <= camera.x + camera.w &&
        input.top >= camera.y && input.bottom <= camera.y + camera.h, '输入框完整入镜');
      assert.ok(mouse.x >= camera.x && mouse.x <= camera.x + camera.w &&
        mouse.y >= camera.y && mouse.y <= camera.y + camera.h, '光标入镜');
    }
    assert.ok(data.later.open, '前段关闭后，后段重新打开阿凯窗口');
    const snapshot = t => page.evaluate(time => {
      window.renderAt(time);
      return {
        messages: document.getElementById('kt-msgs').innerHTML,
        input: document.getElementById('kt-input').innerHTML,
        camera: window.camAt(time),
        mouse: window.mouseAt(time)
      };
    }, t);
    const before = await snapshot(103.5);
    await snapshot(110.5);
    await snapshot(78.5);
    assert.deepEqual(await snapshot(103.5), before, '聊天段落随机跳转状态一致');
    assert.deepEqual(errors, [], '聊天段落无页面错误');
    console.log(`通过第一集聊天，阿凯开窗 ${data.open.t.toFixed(2)}s，六句发送与镜头范围正确`);
  } finally {
    await page.close();
  }
}

async function checkPlaybackClock(browser) {
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  try {
    // 模拟不同刷新率，回调使用同一份单调时钟，不依赖测试机器的显示器。
    await page.addInitScript(() => {
      let now = 0, nextId = 0;
      const pending = new Map();
      Object.defineProperty(performance, 'now', { value: () => now });
      window.requestAnimationFrame = callback => {
        const id = ++nextId;
        pending.set(id, callback);
        return id;
      };
      window.cancelAnimationFrame = id => pending.delete(id);
      window.advancePreviewClock = milliseconds => {
        now += milliseconds;
        const callbacks = Array.from(pending.values());
        pending.clear();
        callbacks.forEach(callback => callback(now));
      };
    });
    await page.goto(url + '?ep=ep01');
    await page.waitForFunction(() => window.__debug);
    const samples = await page.evaluate(() => {
      const play = document.getElementById('play');
      const seek = document.getElementById('seek');
      const jump = time => {
        document.getElementById('jump-time').value = String(time);
        document.getElementById('jump').click();
      };
      const time = () => Number(seek.value);
      const rates = [30, 60, 120, 144].map(rate => {
        jump(77);
        play.click();
        for (let i = 0; i < rate * 2; i++) window.advancePreviewClock(1000 / rate);
        play.click();
        return { rate, elapsed: time() - 77 };
      });
      jump(77);
      play.click();
      window.advancePreviewClock(750);
      play.click();
      const paused = time();
      window.advancePreviewClock(5000);
      const afterPause = time();
      play.click();
      window.advancePreviewClock(500);
      play.click();
      const resumed = time();
      play.click();
      jump(120);
      window.advancePreviewClock(5000);
      const afterSeek = time();
      play.click();
      window.advancePreviewClock(400);
      play.click();
      const afterSeekPlay = time();
      const duration = Number(seek.max);
      jump(duration - 0.5);
      play.click();
      window.advancePreviewClock(1000);
      return { rates, paused, afterPause, resumed, afterSeek, afterSeekPlay,
        duration, end: time(), endLabel: play.textContent };
    });
    for (const sample of samples.rates) {
      assert.ok(Math.abs(sample.elapsed - 2) < 0.02,
        `${sample.rate}Hz 下实际经过 2 秒，剧情前进了 ${sample.elapsed.toFixed(3)} 秒`);
    }
    assert.ok(Math.abs(samples.paused - 77.75) < 0.02, '低帧率按实际时间推进');
    assert.equal(samples.afterPause, samples.paused, '暂停期间时间保持');
    assert.ok(Math.abs(samples.resumed - 78.25) < 0.02, '继续播放从暂停处按 1 倍速推进');
    assert.equal(samples.afterSeek, 120, '跳转取消旧播放回调');
    assert.ok(Math.abs(samples.afterSeekPlay - 120.4) < 0.02, '跳转后继续播放按 1 倍速推进');
    assert.equal(samples.end, samples.duration, '播放到结尾停止');
    assert.equal(samples.endLabel, '播放');
    console.log('通过 30/60/120/144Hz 预览均为 1 倍速，以及暂停、继续、跳转和结尾检查');
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    await checkTyping(browser, '在吗');
    await checkTyping(browser, '我看到新闻上说你们那里出了事，你今天怎么一直没有回消息');
    await checkForum(browser);
    await checkChat(browser);
    await checkChatDependencies(browser);
    await checkPlaybackClock(browser);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
