/* ============================================================
 * 集注册表
 *
 * 一集 = 一份配置（壁纸、图标、窗口、剧本、镜头）。
 * 每个 episodes/*.js 结尾调用 defineEpisode('集名', CFG) 注册自己，
 * index.html 按 URL 参数 ?ep=<集名> 取用。
 *
 * 为什么要有这一层：
 *   每个角色一台机器 = 一份配置。两个人各自的桌面、头像、聊天窗，
 *   是两条独立的片子，分别渲染完再拼成一条。
 *   所以引擎不需要在时间轴上"换桌面"——换桌面就是换一集。
 * ============================================================ */
window.EPISODES = window.EPISODES || {};
window.defineEpisode = function (name, cfg) {
  window.EPISODES[name] = cfg;
  window['EP' + name.replace(/[^0-9a-z]/gi, '').toUpperCase()] = cfg;  /* 兼容 window.EP01 这种老用法 */
  return cfg;
};
