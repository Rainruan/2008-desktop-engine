const fs=require('fs');
let s=fs.readFileSync('episodes/ep_auto.js','utf8');
s=s.replace(/\{ act: 'ctxMenu', x: 700, y: 500, items: DESK_MENU, pick: 'refresh', openDur: 0\.5 \}/g,
            "{ act: 'ctxMenu', x: 700, y: 500, items: DESK_MENU, pick: 'refresh', dur: 1.1 }");
// 她的自动回复立刻就到，但至少让自己那句话可以被读完
s=s.replace(/\{ act: 'qqReply', text: '\[自动回复\] 我不在，有事留言', clock: '23:47', dur: 3 \}/,
            "{ act: 'wait', dur: 1.2 },\n  { act: 'qqReply', text: '[自动回复] 我不在，有事留言', clock: '23:47', dur: 3 }");
fs.writeFileSync('episodes/ep_auto.js',s);
console.log('ok');
