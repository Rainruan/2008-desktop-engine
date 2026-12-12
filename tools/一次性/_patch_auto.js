const fs=require('fs');
let s=fs.readFileSync('episodes/ep_auto.js','utf8');
let n=0;
s=s.replace(/\{ act: 'type', on: 'chat-input', text: '([^']*)',(?! send: false) dur: ([\d.]+) \}/g,(m,t,d)=>{n++;return `{ act: 'type', on: 'chat-input', text: '${t}', send: false, dur: ${d} }`;});
s=s.replace(/\{ act: 'send', on: 'chat-input', dur: 0\.5 \}/g,`{ act: 'send', on: 'chat-input', after: 'chat-input', dur: 0.5 }`);
fs.writeFileSync('episodes/ep_auto.js',s);
console.log('改写 type:',n);
