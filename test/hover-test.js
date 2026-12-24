const fs=require('fs');
const {JSDOM}=require('jsdom');
const code=fs.readFileSync(require('path').join(__dirname,'..','src','content.js'),'utf8');
const html=`<!DOCTYPE html><body>
<a id="repo" href="https://github.com/facebook/react">facebook/react</a>
<a id="own" href="https://github.com/kill2024kkiio-hub/github-repo-peek">own</a>
<a id="settings" href="https://github.com/settings/profile">settings</a>
<a id="user" href="https://github.com/kill2024kkiio-hub">user</a>
<a id="issue" href="https://github.com/facebook/react/issues/1">issue</a>
</body>`;
const dom=new JSDOM(html,{url:'https://github.com/',runScripts:'outside-only',pretendToBeVisual:true});
const w=dom.window;
let fetchCount=0, mode='ok';
w.fetch=async(url)=>{
  fetchCount++;
  if(mode==='ratelimit') return {status:403,ok:false,headers:{get:()=>'1798000000'},json:async()=>({})};
  if(mode==='404') return {status:404,ok:false,headers:{get:()=>null},json:async()=>({})};
  return {status:200,ok:true,headers:{get:()=>null},json:async()=>({
    full_name:'facebook/react',
    description:'<img src=x onerror=alert(1)> The library for web UIs',
    language:'JavaScript',stargazers_count:251545,forks_count:52035,open_issues_count:1234,
    pushed_at:new Date(Date.now()-2*3600e3).toISOString(),
    license:{spdx_id:'MIT'},html_url:'https://github.com/facebook/react',archived:false})};
};
w.eval(code);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const results=[];
function check(name,cond,extra=''){results.push([name,!!cond,extra]);}
function hover(id){const el=w.document.getElementById(id);el.dispatchEvent(new w.MouseEvent('mouseover',{bubbles:true}));return el;}
function out(id){const el=w.document.getElementById(id);el.dispatchEvent(new w.MouseEvent('mouseout',{bubbles:true,relatedTarget:w.document.body}));}
(async()=>{
  // 1 hover delay: not instant
  hover('repo'); await sleep(150);
  let card=w.document.querySelector('.repo-peek-card');
  check('悬停150ms不弹卡（有400ms防误触延迟）',!card||!card.classList.contains('repo-peek-visible'));
  await sleep(600);
  card=w.document.querySelector('.repo-peek-card');
  check('悬停约400ms后卡片出现',card&&card.classList.contains('repo-peek-visible'));
  check('卡片显示仓库全名',card.textContent.includes('facebook/react'));
  check('Star缩写 251.5k',card.textContent.includes('251.5k'),card.textContent);
  check('语言/许可证/更新时间齐全',card.textContent.includes('JavaScript')&&card.textContent.includes('MIT')&&card.textContent.includes('2 小时前更新'));
  check('简介中的HTML被转义（无注入img节点）',!card.querySelector('img')&&card.textContent.includes('<img'));
  check('首次悬停只请求1次API',fetchCount===1,'fetch='+fetchCount);
  // 2 mouseout hides
  out('repo'); await sleep(400);
  check('鼠标移开后卡片隐藏',!card.classList.contains('repo-peek-visible'));
  // 3 cache: hover again, no new fetch
  hover('repo'); await sleep(600);
  check('二次悬停走缓存、不再请求API',fetchCount===1&&card.classList.contains('repo-peek-visible'),'fetch='+fetchCount);
  // 4 Esc hides
  w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
  check('按Esc关闭卡片',!card.classList.contains('repo-peek-visible'));
  // 5 non-repo links
  for(const id of ['settings','user','issue']){
    hover(id); await sleep(600);
    check('非仓库链接不弹卡: '+id,!card.classList.contains('repo-peek-visible'));
    out(id); await sleep(50);
  }
  check('非仓库链接不发API请求',fetchCount===1,'fetch='+fetchCount);
  // 6 rate limit error message (fresh repo, mode switch)
  mode='ratelimit'; hover('own'); await sleep(700);
  check('API限流时显示中文提示',card.classList.contains('repo-peek-visible')&&card.textContent.includes('限流'),card.textContent);
  out('own'); await sleep(400);
  // 7 quick pass-through: hover then leave before delay -> no card, no fetch
  const before=fetchCount; hover('own'); await sleep(100); out('own'); await sleep(600);
  check('快速划过不弹卡、不请求',!card.classList.contains('repo-peek-visible')&&fetchCount===before);
  let pass=0;
  for(const [n,ok,extra] of results){console.log((ok?'PASS':'FAIL')+'  '+n+(ok?'':'  ['+extra+']')); if(ok)pass++;}
  console.log(`\n${pass}/${results.length} passed`);
  process.exit(pass===results.length?0:1);
})();
