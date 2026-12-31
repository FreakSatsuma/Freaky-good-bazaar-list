const {chromium}=require('playwright');const fs=require('fs');const S=__dirname;
const js=fs.readFileSync(S+'/../freaky-good-bazaar-list.user.js','utf8');const html=fs.readFileSync(S+'/bazaar-mock.html','utf8');
// Every line printed is a result. They are compared with expected.txt (order aside), and any difference
// fails the run. After a change that is meant to alter results: node test/run.js --update
const results=[];const print=console.log;console.log=(...line)=>results.push(line.map(String).join(' ').trim());
const finish=()=>{const file=S+'/expected.txt',now=results.sort();
 if(process.argv.includes('--update')){fs.writeFileSync(file,now.join('\n')+'\n');return print('Saved',now.length,'results')}
 const left=fs.readFileSync(file,'utf8').trim().split('\n'),extra=now.filter(x=>{const i=left.indexOf(x);if(i<0)return true;left.splice(i,1)});
 left.forEach(x=>print('expected:',x));extra.forEach(x=>print('got:     ',x));print(left.length||extra.length?'FAIL':'PASS',now.length-extra.length+'/'+(now.length+left.length));process.exitCode=left.length||extra.length?1:0};
// Independent parts, a few at a time.
(async()=>{const b=await chromium.launch();
const PAWN=JSON.stringify({prices:Object.fromEntries([['Camel Plushie',73900,73950,false],['Panda Plushie',49800,49950,true],['Dahlia',3500,3650,false],['Orchid',4400,4450,false]].map(([name,regular_price,premium_price,overstock],i)=>[i,{name,regular_price,premium_price,overstock}]))});
const NAMES=['Skirt','Boob Tube','Towel','Turtleneck','Microwave','Scrap Metal','Notepad','Shampoo','Television','Halterneck','Soap on a Rope','CD Player','Floor Cleaner','Spoon','Trout','Samurai Sword','Capri Pants'];
const VALUES=JSON.stringify({items:[{item_name:'Camel Plushie',market_price:73345},{item_name:'Panda Plushie',market_price:49396},{item_name:'Dahlia',market_price:3448}].concat(NAMES.map((n,i)=>({item_id:i+1,item_name:n,market_price:[550,1000,830,1000,1375][i%5]*(i<5?1:4)})))});
const go=async(q,vp)=>{const p=await b.newPage({viewport:{width:1300,height:700},...(q.includes('pda')&&{isMobile:true,hasTouch:true})});p.setDefaultTimeout(8000);p.asked=0;p.pawnAsked=0;p.on('pageerror',e=>console.log('ERR',q,e.message));
 await p.route('**/*',r=>r.request().url().includes('bazaar.php')?r.fulfill({contentType:'text/html',body:html})
 :r.request().url()==='https://z0cl.eu/PawnHub/api.php?selections=prices'?(p.pawnAsked++,q.includes('phdown')?r.abort():r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:PAWN})):r.request().url()==='https://weav3r.dev/api/marketplace'?(p.asked++,q.includes('w3bdown')?r.abort():r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:VALUES})):r.abort());

 if(vp)await p.setViewportSize(vp);await p.goto('https://www.torn.com/bazaar.php?userId=1'+q+'#/');await p.addScriptTag({content:js});await p.waitForTimeout(400);
return p};
const cols=p=>p.evaluate(()=>{const r=[...document.querySelectorAll('.item___G')].map(e=>e.getBoundingClientRect());return {lefts:[...new Set(r.map(x=>x.left))],heights:[...new Set(r.map(x=>x.height))],ordered:r.every((x,i)=>!i||x.top>=r[i-1].bottom-1&&x.top-r[i-1].bottom<4)}});
const jobs=[];
jobs.push(async()=>{
await Promise.all(['','&hover=1','&btn=1&replace=1'].map(async(q,i)=>{const p=await go(q);console.log(q||'base',JSON.stringify(await cols(p)));
 if(!i)await p.screenshot({path:S+'/1.png'});
 const x=1150,y=await p.evaluate(()=>document.querySelector('.item___G').getBoundingClientRect().top)+26.33*13+13; // fixed mouse spot
 const steps=[];const hit=async()=>{await p.mouse.move(x,y);await p.waitForTimeout(80);await p.mouse.down();await p.mouse.up();await p.waitForTimeout(450);steps.push((await p.evaluate(()=>window.S())).step)};
 for(let k=0;k<3;k++){await hit();if(!i)await p.screenshot({path:S+'/s'+k+'.png',clip:{x:410,y:300,width:800,height:140}})}
 const c1=await p.evaluate(()=>window.S());for(let k=0;k<3;k++)await hit();console.log(q||'base',steps.join(),JSON.stringify(c1),JSON.stringify(await p.evaluate(()=>window.S())));
 // double click on Buy must not buy
 await p.mouse.move(x+1,y);await p.waitForTimeout(80);await p.mouse.down();await p.mouse.up();await p.waitForTimeout(60);await p.mouse.down();await p.mouse.up();await p.waitForTimeout(100);console.log('dbl',JSON.stringify(await p.evaluate(()=>window.S())));
 await p.waitForTimeout(400);await p.locator('.n').click();await p.waitForTimeout(100);console.log('no->',(await p.evaluate(()=>window.S())).step);
 // Shift keeps the form open, to choose how many
 await p.mouse.move(x,y);await p.waitForTimeout(80);await p.keyboard.down('Shift');await p.mouse.down();await p.mouse.up();await p.keyboard.up('Shift');await p.waitForTimeout(100);console.log('shift',(await p.evaluate(()=>window.S())).step);await p.evaluate(()=>set(null,null));
 if(i)return;
 await p.evaluate(()=>set(items[8].id,'weird'));await p.waitForTimeout(100);await p.screenshot({path:S+'/w.png',clip:{x:410,y:150,width:800,height:240}});await p.evaluate(()=>set(null,null));
 await p.evaluate(()=>scrollTo(0,1500));await p.waitForTimeout(200);console.log('scrolled',JSON.stringify(await cols(p)),'head top',await p.evaluate(()=>document.querySelector('.fgb-shop-head').getBoundingClientRect().top));
 await p.evaluate(()=>scrollTo(0,99999));await p.waitForTimeout(200);console.log('end',JSON.stringify(await cols(p)));await p.evaluate(()=>scrollTo(0,0));
 await p.click('.fgb-shop-pictures');await p.waitForTimeout(150);await p.mouse.move(5,5);await p.screenshot({path:S+'/2.png'});
 await p.click('[aria-label="List view"]');await p.waitForTimeout(150);console.log('off',JSON.stringify(await cols(p)),await p.evaluate(()=>document.querySelectorAll('[data-fgb],[data-fgb-item],[data-fgb-part],[data-fgb-group]').length));await p.screenshot({path:S+'/3.png'});
 // loop check
 await p.click('[aria-label="List view"]');const m=await p.evaluate(()=>new Promise(r=>{let n=0;new MutationObserver(x=>n+=x.length).observe(document.querySelector('#bazaarRoot'),{attributes:true,subtree:true,childList:true});setTimeout(()=>r(n),500)}));console.log('idle mutations',m);
}));
});
jobs.push(async()=>{
for(const q of ['&n=1','&n=2','&cols=1','&n=4']){const p=await go(q);console.log(q,JSON.stringify(await cols(p)))}
});
// problems seen on live Torn
jobs.push(async()=>{
{const p=await go('&mute=1');
 console.log('live',JSON.stringify(await p.evaluate(()=>{const L=e=>Math.round(e.getBoundingClientRect().left);const row=document.querySelector('.item___G');const h=document.querySelectorAll('.fgb-shop-head span');const R=[...document.querySelectorAll('.item___G')].map(e=>e.getBoundingClientRect());
  const text=e=>{const r=document.createRange();r.selectNodeContents(e);return Math.round(r.getBoundingClientRect().left)};
  return {box:[...document.querySelectorAll('canvas')].some(e=>e.offsetWidth>0),price:[L(h[1]),text(row.querySelector('.price___d'))],stock:[h[3],row.querySelector('.amount___K')].map(e=>Math.round(e.getBoundingClientRect().right)),stockLine:['.price___d','.amount___K'].map(q=>row.querySelector(q).offsetHeight),maxGap:Math.max(...R.slice(1).map((r,i)=>r.top-R[i].bottom)).toFixed(2),title:document.querySelector('.title___T').offsetHeight}})));
 const it=()=>p.locator('.item___G').nth(4);
 await p.evaluate(()=>set(5,'buy'));await p.waitForTimeout(100);console.log('total',await p.evaluate(()=>{const t=document.querySelector('[data-fgb=total]'),a=t.closest('[data-fgb-part=amount]');return t.textContent+' one line '+(a.offsetHeight<=20)}));
 await p.screenshot({path:S+'/buy.png',clip:{x:410,y:0,width:800,height:300}});
 await p.fill('.buyAmountInput___i','3');await p.evaluate(()=>set(5,'confirm'));await p.waitForTimeout(500);
 console.log('mute confirm',await it().evaluate(e=>[getComputedStyle(e,'::before').content,getComputedStyle(e,'::before').position,getComputedStyle(e,'::after').backgroundImage.slice(0,14)].join(' | ')));
 await p.screenshot({path:S+'/confirm.png',clip:{x:410,y:0,width:800,height:300}});
 // rows Torn draws inside an animation frame must be laid out before that frame is painted
 console.log('flash',await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>{for(const k in kept)delete kept[k];set(null,null);Promise.resolve().then(()=>Promise.resolve()).then(()=>r([...document.querySelectorAll('.item___G')].filter(e=>!e.dataset.fgbItem).length))}))));
}
});
// the black box, in every place Torn might keep it
jobs.push(async()=>{
{const p=await go('&n=30');console.log('boxes',JSON.stringify(await p.evaluate(async()=>{const out={};const ways={hiddenText:'<div class="bx" style="width:100px;height:50px;background:#000;color:transparent">x y</div>',inLink:'<a href="#"><canvas class="bx" width="100" height="50"></canvas></a>',inButton:'<button class="bx" style="width:100px;height:50px;background:#000"></button>',inBonus:'<div class="bonuses___b"><canvas class="bx" width="100" height="50"></canvas></div>',inBonusDiv:'<div class="bonuses___b"><i class="bx" style="display:block;width:100px;height:50px;background:#000"></i></div>',plain:'<div class="bx" style="width:100px;height:50px;background:#000"></div>'};
 for(const k in ways){const bar=document.querySelectorAll('.imgBar___D')[14];bar.insertAdjacentHTML('beforeend',ways[k]);for(let i=0;i<3;i++){await new Promise(r=>setTimeout(r,30));bar.classList.toggle('z')}const b=bar.querySelector('.bx');out[k]=b.offsetWidth;(b.closest('a,.bonuses___b:not(:has(span))')||b).remove()}
 const st=document.querySelectorAll('.imgBar___D')[14];out.weaponIcons=[...st.querySelectorAll('.dmg___i')].map(e=>e.offsetWidth);out.eye=st.querySelector('.controlPanelButton___R').offsetWidth;return out})))}
});
// Torn touches the page about twice a second: a re-check must not move or restyle anything
for(const [q,vp] of [['&n=30'],['&n=30&hover=1'],['&n=30&dollar=1'],['&n=30&cols=1',{width:390,height:740}],['&n=30&cols=2',{width:390,height:740}]])for(const st of [null,'buy','confirm'])jobs.push(async()=>{const p=await go(q,vp);console.log('steady',q,st,await p.evaluate(async st=>{if(st)set(15,st);await new Promise(r=>setTimeout(r,650));
 const snap=()=>[...document.querySelectorAll('.item___G, .item___G *')].map(e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.width,r.height,getComputedStyle(e).color,[...e.attributes].filter(a=>a.name.startsWith('data-fgb')).map(a=>a.name+a.value)].join()});
 const first=snap();let moved=0;for(let i=0;i<5;i++){document.querySelector('#bazaarRoot').classList.toggle('tick');await new Promise(r=>setTimeout(r,30));moved+=snap().filter((x,j)=>x!==first[j]).length}return moved},st));await p.close()})
// the row under the mouse lights up wherever the mouse is on it, and looks the same throughout
jobs.push(async()=>{
{const p=await go('&n=30');const b=await p.evaluate(()=>{const r=[...document.querySelectorAll('.item___G')].map(e=>e.getBoundingClientRect());return {top:r[0].top,bottom:r[8].bottom}});let wrong=0,seen=0;const looks=new Set();
 for(const x of [440,520,700,900,1070,1105,1160])for(let y=Math.ceil(b.top)+1;y<b.bottom-1;y+=x===700?1:7){await p.mouse.move(x,y);const o=await p.evaluate(([x,y])=>{const lit=[...document.querySelectorAll('.item___G')].filter(e=>getComputedStyle(e).backgroundColor==='rgb(48, 48, 54)');const e=lit[0],r=e?.getBoundingClientRect(),i=e?.querySelector('img');return {ok:lit.length===1&&r.top<=y+1&&r.bottom>=y-1,look:i&&[getComputedStyle(i).borderWidth,i.offsetWidth,getComputedStyle(e.querySelector('svg')).opacity].join()}},[x,y]);seen++;if(!o.ok)wrong++;looks.add(o.look)}
 console.log('hover: spots',seen,'wrong',wrong,'looks',JSON.stringify([...looks]));await p.mouse.move(700,b.top+100);await p.screenshot({path:S+'/hover.png',clip:{x:410,y:0,width:800,height:300}})}
});
// profit: Skirt costs 275 and is worth 550; Towel 825/830; Boob Tube 550/1,000
jobs.push(async()=>{
{const p=await go('&n=30');const row=i=>p.evaluate(i=>{const e=document.querySelectorAll('.item___G')[i];return [e.dataset.fgbProfit,e.dataset.fgbFlip,getComputedStyle(e,'::before').content].join(' ')},i);
 console.log('profit bazaar 99%',await row(0),'|',await row(1),'|',await row(2),'| no value:',await row(17));
 console.log('profit heading lines up',await p.evaluate(()=>{const h=document.querySelector('.fgb-shop-head-profit').getBoundingClientRect(),e=document.querySelector('.item___G'),s=e.querySelector('.amount___K').getBoundingClientRect();return Math.round(h.right)===Math.round(s.left-12)}));
 await p.click('[aria-label="Profit settings"]');await p.screenshot({path:S+'/settings.png'});await p.click('[data-sell=market]');console.log('item market 100% less 5%',await row(0));await p.screenshot({path:S+'/settings-market.png'});
 await p.fill('#fgb-percent','110');console.log('110%',await row(0));await p.fill('#fgb-percent','abc');console.log('bad entry kept out',await row(0),await p.getAttribute('#fgb-percent','aria-invalid'));
 await p.click('[data-sell=bazaar]');await p.fill('#fgb-item','skirt');await p.fill('#fgb-item-percent','80');await p.keyboard.press('Enter');console.log('own 80%',await row(0),'others',await row(1));
 await p.click('[data-remove=skirt]');console.log('removed',await row(0));await p.click('[aria-label="Profit settings"]');
 await p.click('.fgb-shop-flips');await p.waitForTimeout(80);console.log('flips',await p.evaluate(()=>[document.querySelector('.fgb-shop-sort [aria-pressed=true]').dataset.word,presses,...[0,1,2].map(i=>getComputedStyle(document.querySelectorAll('.item___G')[i]).opacity)].join()));await p.mouse.move(5,5);await p.screenshot({path:S+'/flips.png'});await p.click('.fgb-shop-flips');
 await p.evaluate(()=>set(2,'buy'));await p.waitForTimeout(60);const one=await row(1);await p.fill('.buyAmountInput___i','1');await p.waitForTimeout(60);const b1=await row(1);await p.fill('.buyAmountInput___i','2');await p.waitForTimeout(60);console.log('stacks',one,'|',b1,'|',await row(1));await p.screenshot({path:S+'/profit-buy.png'});
 await p.evaluate(()=>set(2,'confirm'));await p.waitForTimeout(450);console.log('on Yes',await p.evaluate(()=>document.querySelector('[data-fgb-msg]').dataset.fgbMsg));await p.screenshot({path:S+'/profit-yes.png'});
 const before=p.asked;await p.reload();await p.addScriptTag({content:js});await p.waitForTimeout(200);console.log('reload asks again:',p.asked-before,await row(0));
 await p.click('[aria-label="Profit settings"]');await p.click('[data-set=show]');console.log('hidden',await row(0),await p.evaluate(()=>document.documentElement.hasAttribute('data-fgb-profits')))}
{const p=await go('&n=30&w3bdown=1');await p.click('[aria-label="Profit settings"]');console.log('TornW3B down',await p.evaluate(()=>[document.querySelectorAll('[data-fgb-profit]').length,document.querySelectorAll('[data-fgb-item=idle]').length,document.querySelector('[data-status]').textContent].join()))}
});
// $1 listings: 0 locked, 1 open to you, 2 locked with no cart at all, 17 open but of unknown value
jobs.push(async()=>{
for(const q of ['&n=30&dollar=1','&n=30&dollar=1&hover=1']){const p=await go(q);console.log('dollar',q,await p.evaluate(()=>[0,1,2,17].map(i=>{const e=document.querySelectorAll('.item___G')[i],a=e.querySelector('[data-fgb-part=act],[data-fgb-spot]');return [e.dataset.fgbProfit,e.dataset.fgbFlip,a&&getComputedStyle(a,'::after').content].join(' ')}).join(' | ')));
 const y=await p.evaluate(()=>{const r=document.querySelector('.item___G').getBoundingClientRect();return r.top+13});await p.mouse.click(1160,y);await p.waitForTimeout(80);const locked=(await p.evaluate(()=>S())).step;await p.mouse.move(1160,y+26.66);await p.waitForTimeout(80);await p.mouse.click(1160,y+26.66);await p.waitForTimeout(80);console.log(' columns line up:',await p.evaluate(()=>{const v=[...document.querySelectorAll('.item___G')];const x=q=>new Set(v.slice(0,6).filter(e=>e.querySelector('[data-fgb=leaf][class*=controlPanelButton]')).map(e=>Math.round(e.querySelector(q).getBoundingClientRect().left))).size;return x('.price___d')<=1}),'press locked:',locked,'press open:',(await p.evaluate(()=>S())).step);
 await p.evaluate(()=>set(null,null));await p.click('.fgb-shop-flips');await p.mouse.move(5,5);await p.waitForTimeout(80);if(q.includes('hover'))continue;await p.screenshot({path:S+'/dollar.png',clip:{x:410,y:0,width:800,height:300}})}
});
// pressing Yes without the money: Torn's usual words, words we do not know, straight back to the row, form left open
jobs.push(async()=>{
await Promise.all([['words',1],['odd',1],['idle',1],['form',1],['words',1,'&mute=1'],['words',1,'&cols=1',{width:390,height:740}],['rich',0]].map(async([w,want,extra,vp])=>{const p=await go('&n=30&poor='+w+(want?'&cash=100':'')+(extra||''),vp);
 await p.evaluate(()=>{window.shakes=0;new MutationObserver(m=>m.forEach(x=>{if(x.target.hasAttribute('data-fgb-shake')){shakes++;window.shook=[...document.querySelectorAll('.item___G')].indexOf(x.target)}})).observe(document.body,{subtree:true,attributes:true,attributeFilter:['data-fgb-shake']})});
 await p.evaluate(()=>set(2,'buy'));await p.waitForTimeout(80);await p.locator('[data-fgb-item=buy] [data-fgb-part=act]').click();await p.waitForTimeout(450);const early=await p.evaluate(()=>shakes);await p.locator('[data-fgb-item=confirm] [data-fgb-part=act]').click();await p.waitForTimeout(260);
 const o=await p.evaluate(()=>{const e=document.querySelectorAll('.item___G')[1];return [e.dataset.fgbItem,JSON.stringify(e.dataset.fgbMsg||''),'visible error:'+[...e.querySelectorAll('*')].some(x=>/enough|completed/.test([...x.childNodes].filter(n=>n.nodeType===3).map(n=>n.nodeValue).join(''))&&x.getClientRects().length>0&&getComputedStyle(x).fontSize!=='0px')].join(' ')});
 if(w==='words')await p.screenshot({path:S+'/short'+(vp?'-phone':'')+'.png',clip:{x:vp?0:410,y:0,width:vp?390:800,height:300}});
 for(let i=0;i<4;i++){await p.evaluate(()=>document.querySelector('#bazaarRoot').classList.toggle('z'));await p.waitForTimeout(300)}
 console.log('short of money',w,extra||'',o,'| before Yes',early,'shakes',await p.evaluate(()=>shakes),'row',await p.evaluate(()=>window.shook??'-'),'left on',await p.evaluate(()=>document.querySelectorAll('[data-fgb-shake]').length));
 if(w==='words'){await p.locator('[data-fgb-item=note] [data-fgb-part=act]').click();await p.waitForTimeout(60);console.log(' closed',extra||'',await p.evaluate(()=>S().step))}await p.close()}));
});
// Pawn Hub: Camel 73,000, Panda 40,000 (overstocked), Dahlia 3,520, Orchid 4,500, then ordinary items
jobs.push(async()=>{
{const p=await go('&n=30&plush=1');const rows=()=>p.evaluate(()=>[0,1,2,3,4].map(i=>{const e=document.querySelectorAll('.item___G')[i];return e.dataset.fgbProfit+' '+e.dataset.fgbFlip}).join(' | '));
 console.log('pawn not used',p.pawnAsked,await rows());await p.click('[aria-label="Profit settings"]');console.log('pawn tier asked first:',await p.locator('[data-tier=premium]').isVisible());
 await p.click('[data-pawn=yes]');await p.waitForTimeout(150);console.log('pawn regular',await rows());await p.click('[data-tier=premium]');console.log('pawn premium',await rows(),'|',await p.textContent('[data-pawn-status]'));await p.mouse.move(5,5);await p.screenshot({path:S+'/pawn.png'});
 await p.fill('#fgb-item','Camel Plushie');await p.fill('#fgb-item-percent','110');await p.click('[data-set=add]');console.log('pawn own price first',await rows());await p.click('[data-remove]');
 await p.click('[aria-label="Profit settings"]');await p.click('.fgb-shop-flips');await p.mouse.move(5,5);await p.waitForTimeout(80);console.log('pawn dimmed',await p.evaluate(()=>[0,1,2,3].map(i=>getComputedStyle(document.querySelectorAll('.item___G')[i]).opacity).join()));
 for(const i of [1,2]){await p.evaluate(i=>set(i,'buy'),i);await p.waitForTimeout(80);const b=await p.evaluate(()=>document.querySelector('[data-fgb-item=buy]').dataset.fgbProfit);if(i===1)await p.screenshot({path:S+'/pawn-buy.png'});await p.evaluate(i=>set(i,'confirm'),i);await p.waitForTimeout(80);console.log('pawn buying 3:',b,'|',await p.evaluate(()=>document.querySelector('[data-fgb-msg]').dataset.fgbMsg))}
 const a=p.pawnAsked;await p.reload();await p.addScriptTag({content:js});await p.waitForTimeout(200);console.log('pawn kept after reload',await rows(),'asked again',p.pawnAsked-a);
}
{const p=await go('&n=30&plush=1&phdown=1');await p.click('[aria-label="Profit settings"]');await p.click('[data-pawn=yes]');await p.waitForTimeout(150);console.log('pawn down',await p.evaluate(()=>document.querySelector('.item___G').dataset.fgbProfit),await p.textContent('[data-pawn-status]'))}
});
// Easy flips stays on for the next bazaar, without pressing Torn's sort
jobs.push(async()=>{
{const p=await go('&n=30&plush=1');await p.click('.fgb-shop-flips');await p.waitForTimeout(60);await p.goto('https://www.torn.com/bazaar.php?userId=2&n=30&plush=1#/');await p.addScriptTag({content:js});await p.waitForTimeout(250);const st=()=>p.evaluate(()=>[document.querySelector('.fgb-shop-flips').getAttribute('aria-pressed'),'sorts pressed',presses,'moved',document.querySelectorAll('[data-fgb-moved]').length>0].join(' '));console.log('next bazaar',await st(),await p.textContent('.fgb-shop-flips'));await p.click('.fgb-shop-flips');await p.waitForTimeout(60);console.log('pressed once',await st(),await p.textContent('.fgb-shop-flips'));await p.click('.fgb-shop-flips');await p.waitForTimeout(60);console.log('pressed twice',await st(),await p.textContent('.fgb-shop-flips'));await p.reload();await p.addScriptTag({content:js});await p.waitForTimeout(250);console.log('turned off, next bazaar',await st())}
});
// the strip above the list: there when needed, one press, then gone
jobs.push(async()=>{
for(const vp of [undefined,{width:390,height:740}]){const p=await go('&n=151&plush=1'+(vp?'&cols=1':''),vp);const vis=()=>p.locator('.fgb-shop-more').isVisible();const a=await vis();await p.click('.fgb-shop-flips');await p.waitForTimeout(60);const b=await vis();await p.reload();await p.addScriptTag({content:js});await p.waitForTimeout(250);const c=await vis();await p.mouse.move(5,5);await p.screenshot({path:S+'/more'+(vp?'-phone':'')+'.png'});await p.click('.fgb-shop-more');await p.waitForTimeout(60);console.log('strip',vp?'phone':'desktop','off:',a,'just sorted:',b,'next bazaar:',c,'after press:',await vis(),'sorts pressed',await p.evaluate(()=>presses),'still on',await p.getAttribute('.fgb-shop-flips','aria-pressed'));
 await p.click('.fgb-shop-sort [data-word=Name]');await p.waitForTimeout(60);console.log(' sorted by name:',await vis());await p.click('.fgb-shop-sort [data-word=Name]');await p.evaluate(()=>scrollTo(0,0));await p.close()}
});
// your screenshot: a Pawn Hub item with a small Delta still comes first, and a row being bought never moves
jobs.push(async()=>{
{const p=await go('&n=90&plush=1');await p.click('[aria-label="Profit settings"]');await p.click('[data-pawn=yes]');await p.click('[data-tier=premium]');await p.click('[aria-label="Profit settings"]');await p.waitForTimeout(100);await p.click('.fgb-shop-flips');await p.waitForTimeout(100);
 const order=()=>p.evaluate(()=>[...document.querySelectorAll('.item___G')].map(e=>({e,t:e.getBoundingClientRect().top})).sort((a,b)=>a.t-b.t).map(({e})=>{const pr=+(e.querySelector('.price___d')?.firstChild.nodeValue||'').replace(/\D/g,'');const g=e.dataset.fgbProfit||'';return {n:e.querySelector('.name___B')?.textContent,yes:e.dataset.fgbFlip==='yes',ret:/\d/.test(g)?+g.replace(/[^\d]/g,'')/pr:0}}));
 const o=await order(),k=o.filter(x=>x.yes).length;const pawnN=o.filter(x=>x.yes&&/Camel|Dahlia/.test(x.n)).length;console.log('order: pawn hub above everything',o.slice(0,pawnN).every(x=>/Camel|Dahlia/.test(x.n)),'stacked rows',o.length-new Set(await p.evaluate(()=>[...document.querySelectorAll('.item___G')].map(e=>Math.round(e.getBoundingClientRect().top)))).size);
 console.log('order: flips first',o.slice(0,k).every(x=>x.yes),'best return first',[o.slice(0,pawnN),o.slice(pawnN,k)].every(g=>g.slice(1).every((x,i)=>g[i].ret>=x.ret-0.002)),'pawn items among them',o.slice(0,k).filter(x=>/Camel|Dahlia/.test(x.n)).map(x=>x.n).join());await p.mouse.move(5,5);await p.screenshot({path:S+'/order.png',clip:{x:410,y:0,width:800,height:420}});
 const spot=await p.evaluate(()=>{const e=[...document.querySelectorAll('.item___G')].sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top)[2];const a=e.querySelector('[data-fgb-part=act]').getBoundingClientRect();return {n:e.querySelector('.name___B').textContent,x:a.left+30,y:a.top+a.height/2,t:e.getBoundingClientRect().top}});
 const tops=[];for(let i=0;i<2;i++){await p.mouse.move(spot.x,spot.y);await p.mouse.down();await p.mouse.up();await p.waitForTimeout(i===1?40:420);tops.push(await p.evaluate(()=>{const e=document.querySelector('[data-fgb-item=buy],[data-fgb-item=confirm],[data-fgb-item=wait]');return Math.round(e.getBoundingClientRect().top)}))}
 await p.waitForTimeout(300);console.log('order: bought the row pressed',(await p.evaluate(()=>S().bought)).join()===spot.n,'moved while buying',tops.some(t=>Math.abs(t-spot.t)>1));
 await p.evaluate(()=>set(null,null));await p.evaluate(()=>scrollTo(0,1500));await p.waitForTimeout(100);console.log('order: further down, moved rows',await p.evaluate(()=>document.querySelectorAll('[data-fgb-moved]').length));await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(100);console.log('order: back at the top',(await order())[0].yes)}
});
// Easy flips over locked $1 rows: order on screen, no overlaps, the row you see is the row you press
jobs.push(async()=>{
await Promise.all([['&n=30&dollar=1'],['&dollar=many'],['&dollar=many&cols=1',{width:390,height:740}]].map(async([q,vp])=>{const p=await go(q,vp);await p.evaluate(()=>{window.cheers=[];new MutationObserver(m=>m.forEach(x=>{if(x.target.hasAttribute('data-fgb-cheer'))cheers.push(x.target.querySelector('.name___B').textContent)})).observe(document.body,{subtree:true,attributes:true,attributeFilter:['data-fgb-cheer']})});
 const look=()=>p.evaluate(()=>{const v=[...document.querySelectorAll('.item___G')].map(e=>({e,r:e.getBoundingClientRect()})).sort((a,b)=>a.r.top-b.r.top);const head=Math.max(0,document.querySelector('.fgb-shop-head').getBoundingClientRect().bottom);let hit=0,seen=0;v.forEach(({e,r})=>{const y=r.top+r.height/2;if(y>head&&y<innerHeight){seen++;if(document.elementFromPoint(r.left+200>innerWidth?r.left+100:r.left+200,y)?.closest('.item___G')===e)hit++}});
  return {first:v.slice(0,3).map(x=>x.e.querySelector('.name___B')?.textContent+(x.e.dataset.fgbLocked?' locked':x.e.dataset.fgbOpen?' open':'')),lockedAboveOpenRows:v.some((x,i)=>x.e.dataset.fgbLocked&&v.slice(i).some(y=>!y.e.dataset.fgbLocked)),gaps:v.slice(1).some((x,i)=>Math.abs(x.r.top-v[i].r.bottom)>1.1),hit:hit+'/'+seen}});
 await p.click('.fgb-shop-flips');await p.waitForTimeout(150);console.log('sink',q,JSON.stringify(await look()));if(!vp){await p.mouse.move(5,5);await p.screenshot({path:S+'/sink'+(q.includes('many')?'-many':'')+'.png',clip:{x:410,y:0,width:800,height:400}})}
 for(const y of [600,1400]){await p.evaluate(y=>scrollTo(0,y),y);await p.waitForTimeout(100);console.log(' scrolled',y,q,JSON.stringify(await look()))}
 if(q.includes('cols=1')){await p.close();return} // every drawn row is locked there, so nothing to buy at the top
 await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(100);
 const top=await p.evaluate(()=>{const v=[...document.querySelectorAll('.item___G')].sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top)[1];const a=v.querySelector('[data-fgb-part=act]').getBoundingClientRect();return [v.querySelector('.name___B').textContent,a.left+20,a.top+a.height/2]});
 await p.mouse.move(top[1],top[2]);await p.mouse.down();await p.mouse.up();await p.waitForTimeout(450);const c=await p.evaluate(()=>[...document.querySelectorAll('[data-fgb-msg]')].map(e=>e.dataset.fgbMsg).join());console.log(' bought from the same spot',q,c.includes(top[0]));const atLoss=await p.evaluate(()=>document.querySelector('[data-fgb-loss]')!=null);for(let i=0;i<(atLoss?2:1);i++){await p.mouse.move(top[1],top[2]);await p.mouse.down();await p.mouse.up();await p.waitForTimeout(i===0&&atLoss?450:300)}console.log(' ',q,'bought',(await p.evaluate(()=>S().bought)).join()===top[0],'shook',[...new Set(await p.evaluate(()=>cheers))].join());
 await p.evaluate(()=>set(null,null));await p.click('.fgb-shop-flips');await p.waitForTimeout(80);console.log(' off again',q,await p.evaluate(()=>document.querySelectorAll('[data-fgb-moved]').length));await p.close()}));
});
// an item's info can be used, Easy flips or not: its graph and close buttons take presses
jobs.push(async()=>{const p=await go('&n=30');for(const flips of ['off','on']){if(flips==='on')await p.click('.fgb-shop-flips');await p.waitForTimeout(80);await p.locator('[aria-label="Show info"]').nth(4).click();await p.locator('.graph___I').click();await p.locator('.shut___I').click();console.log('info, flips',flips,'graph presses',await p.evaluate(()=>graphs),'closed',await p.evaluate(()=>!document.querySelector('.info___V')))}await p.close()});
// buying at a loss: the first Yes only asks again, the second buys; off in the settings, one Yes buys
jobs.push(async()=>{const p=await go('&n=30');const act=p.locator('[data-fgb-item=confirm] [data-fgb-part=act]'),row=()=>p.evaluate(()=>{const e=document.querySelector('[data-fgb-item=confirm]');return [e.dataset.fgbLoss??'-',JSON.stringify(e.dataset.fgbMsg),e.querySelector('[data-fgb-part=act]').dataset.fgbLabel].join(' ')}),bought=()=>p.evaluate(()=>S().bought.join()||'nothing');
 const open=async i=>{await p.locator('.item___G').nth(i).locator('[data-fgb-part=act]').click();await p.waitForTimeout(450)};
 await open(4);console.log('loss:',await row());await p.screenshot({path:S+'/loss.png',clip:{x:410,y:0,width:800,height:300}});await act.click();await p.waitForTimeout(60);console.log('loss: one Yes bought',await bought(),await row());await p.waitForTimeout(400);await p.screenshot({path:S+'/loss-asked.png',clip:{x:410,y:0,width:800,height:300}});await act.click();await p.waitForTimeout(250);console.log('loss: two bought',await bought());
 await p.evaluate(()=>set(null,null));await p.click('[aria-label="Profit settings"]');await p.click('[data-set=warn]');await open(2);console.log('loss warning off:',await row());await act.click();await p.waitForTimeout(250);console.log('loss warning off: one Yes bought',await bought());await p.close()});
// Torn PDA, from a real screenshot
for(const pda of ['real'])jobs.push(async()=>{const p=await go('&n=40&plush=1&cols=1&pda='+pda,{width:393,height:800});const row=n=>p.evaluate(n=>{const e=[...document.querySelectorAll('.item___G')].find(e=>e.querySelector('[class*=name__]')?.textContent===n);return [e.dataset.fgbItem,e.dataset.fgbProfit,e.dataset.fgbFlip,'price shown:'+(e.querySelector('.price___d').offsetWidth>0),'picture:'+(e.querySelector('img').offsetWidth>0),'max:'+(e.querySelector('.fill___P')?.offsetWidth>0)].join(' ')},n);
 console.log('pda',pda,await row('Microwave'),'|',await row('Camel Plushie'));console.log('pda',pda,'our bar',await p.evaluate(()=>['sorts',document.querySelectorAll('.fgb-shop-sort button').length,'search',document.querySelector('.fgb-shop-search').offsetWidth>0,'Torn bar',document.querySelector('.bar___T').offsetHeight>0,'bubbles',document.querySelectorAll('.fgb-shop-bar [title]').length].join(' ')));
 const over=await p.evaluate(()=>[...document.querySelectorAll('.item___G')].slice(0,16).flatMap(e=>{const v=[...e.querySelectorAll('[data-fgb-part]')].filter(x=>x.dataset.fgbPart!=='pic').map(x=>[x,x.getBoundingClientRect()]).filter(x=>x[1].width&&x[1].height);const w=e.getBoundingClientRect();const o=v.filter(([,A])=>A.right>w.right+1||A.bottom>w.bottom+1).map(([a])=>'outside '+a.dataset.fgbPart);v.forEach(([a,A],i)=>v.slice(i+1).forEach(([b,B])=>{if(!a.contains(b)&&!b.contains(a)&&A.left<B.right-1&&B.left<A.right-1&&A.top<B.bottom-1&&B.top<A.bottom-1)o.push(a.dataset.fgbPart+'/'+b.dataset.fgbPart)}));return o}));console.log('pda',pda,'overlaps',JSON.stringify([...new Set(over)]),'sideways',await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth));
 await p.screenshot({path:S+'/pda-'+pda+'.png'});await p.click('[aria-label="Profit settings"]');await p.click('[data-pawn=yes]');await p.click('[aria-label="Profit settings"]');await p.click('.fgb-shop-flips');await p.waitForTimeout(100);console.log('pda',pda,'flips',await p.evaluate(()=>[...document.querySelectorAll('.item___G')].map(e=>({e,t:e.getBoundingClientRect().top})).sort((a,b)=>a.t-b.t).slice(0,3).map(x=>x.e.querySelector('[class*=name__]').textContent).join()),'sorts pressed',await p.evaluate(()=>presses),'strip:',await p.evaluate(()=>{const m=document.querySelector('.fgb-shop-more');return m.hidden?'none':m.textContent}));await p.screenshot({path:S+'/pda-flips-'+pda+'.png'});
 console.log('pda',pda,'rows that take taps',await p.evaluate(()=>{let hit=0,n=0;document.querySelectorAll('.item___G').forEach(e=>{const b=e.querySelector('[data-fgb-part=act]')?.getBoundingClientRect();if(!b||b.top<160||b.bottom>innerHeight)return;n++;if(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)?.closest('.item___G')===e)hit++});return hit+'/'+n}));
 const boob=p.locator('.item___G').filter({hasText:'Television'}).first();await boob.locator('input').fill('2');await p.waitForTimeout(60);console.log('pda',pda,'amount 2:',await boob.getAttribute('data-fgb-profit'));const at=await boob.boundingBox();await boob.locator('[data-fgb-part=act]').click();await p.waitForTimeout(450);const c=p.locator('[data-fgb-item=confirm]');console.log('pda',pda,'confirm:',await c.getAttribute('data-fgb-msg'),'same place:',Math.abs((await c.boundingBox()).y-at.y)<2);await p.screenshot({path:S+'/pda-confirm.png'});await c.locator('[data-fgb-part=act]').click();await p.waitForTimeout(250);console.log('pda',pda,'bought',await p.evaluate(()=>S().bought.join()),'|',await p.evaluate(()=>document.querySelector('[data-fgb-item=done]')?.dataset.fgbMsg));await p.close()});
// scrolling a phone with Easy flips on: rows must not jump about, and no gap may show
jobs.push(async()=>{const p=await go('&n=60&plush=1&cols=1&pda=real',{width:393,height:680});await p.click('.fgb-shop-flips');await p.waitForTimeout(100);
 const see=()=>p.evaluate(()=>{const v=[...document.querySelectorAll('.item___G')].map(e=>[e.dataset.id,e.getBoundingClientRect()]).filter(x=>x[1].bottom>0&&x[1].top<innerHeight).sort((a,b)=>a[1].top-b[1].top);return {at:Object.fromEntries(v.map(x=>[x[0],Math.round(x[1].top+scrollY)])),gap:v.slice(1).some((x,i)=>Math.abs(x[1].top-v[i][1].bottom)>1.5)}});
 let last=await see(),jumped=0,steps=0,gaps=0;for(const dir of [1,-1])for(let i=0;i<30;i++){await p.evaluate(d=>scrollBy(0,d*40),dir);await p.waitForTimeout(25);const now=await see();const moved=Object.keys(now.at).filter(k=>k in last.at&&Math.abs(now.at[k]-last.at[k])>2).length;if(moved)jumped++;if(now.gap)gaps++;steps++;last=now}
 console.log('phone scroll steps',steps,'jumps',jumped,'gaps',gaps);await p.close()});
// settings last from one bazaar to the next, whatever the player's storage is like
const full=()=>{let x='x'.repeat(1<<20);for(let i=0;x.length;i++){try{localStorage.setItem('other'+i,x)}catch(e){x=x.slice(0,x.length>>1)}}};
const gm=()=>{let kept=JSON.parse(document.cookie.match(/gm=([^;]*)/)?.[1]||'{}');window.GM_getValue=(k,d)=>k in kept?atob(kept[k]):d;window.GM_setValue=(k,v)=>{kept[k]=btoa(v);document.cookie='gm='+JSON.stringify(kept)}};
for(const [name,before,after,copies] of [['plain'],['Torn storage full, as in PDA',full],['Torn storage wiped',null,()=>localStorage.clear()],['full, with a script manager in a new tab',()=>{},null,1,true],['two copies',null,null,2]])jobs.push(async()=>{const manager=name.includes('manager');const p=await go('&n=9');await p.goto('https://www.torn.com/bazaar.php?userId=1&n=9#/');if(before)await p.evaluate(full);if(manager)await p.evaluate(gm);for(let i=0;i<(copies||1);i++)await p.addScriptTag({content:js});await p.waitForTimeout(100);
 await p.click('[aria-label="Profit settings"]');await p.fill('#fgb-percent','88');await p.click('[aria-label="Item pictures"]');await p.click('.fgb-shop-flips');const note=await p.textContent('[data-status]');if(after)await p.evaluate(after);if(manager)await p.evaluate(()=>sessionStorage.clear());
 await p.goto('https://www.torn.com/bazaar.php?userId=2&n=9#/');if(manager)await p.evaluate(gm);await p.addScriptTag({content:js});await p.waitForTimeout(150);await p.click('[aria-label="Profit settings"]');console.log('kept:',name,'|',await p.inputValue('#fgb-percent'),'pictures',await p.getAttribute('[aria-label="Item pictures"]','aria-pressed'),'flips',await p.getAttribute('.fgb-shop-flips','aria-pressed'),note.includes('full')?'| says storage is full':'');await p.close()});
jobs.push(async()=>{const c=await b.newContext({viewport:{width:1300,height:700}});await c.route('**/*',r=>r.request().url().includes('bazaar.php')?r.fulfill({contentType:'text/html',body:html}):r.abort());const open=async u=>{const p=await c.newPage();p.setDefaultTimeout(8000);await p.goto('https://www.torn.com/bazaar.php?userId='+u+'&n=9#/');await p.evaluate(()=>{const add=window.addEventListener;window.addEventListener=function(t,...x){if(t!=='storage')return add.call(this,t,...x)}});await p.addScriptTag({content:js});await p.waitForTimeout(100);return p};
 const old=await open(1),p=await open(2);await p.click('[aria-label="Profit settings"]');await p.fill('#fgb-percent','88');await old.click('.fgb-shop-flips');const last=await open(3);await last.click('[aria-label="Profit settings"]');console.log('kept: an older page changes something else |',await last.inputValue('#fgb-percent'),'flips',await last.getAttribute('.fgb-shop-flips','aria-pressed'));await c.close()});
// sorting and searching through Torn's own bar
jobs.push(async()=>{
{const p=await go('');const st=()=>p.evaluate(()=>({first:document.querySelector('.item___G .name___B')?.textContent,on:document.querySelector('.fgb-shop-sort [aria-pressed=true]')?.getAttribute('aria-label'),presses,torn:document.querySelector('.bar___T').offsetHeight,rows:document.querySelectorAll('.item___G').length,search:document.querySelector('.fgb-shop-search input').value,focus:document.activeElement.tagName}));
 console.log('sort',JSON.stringify(await st()));
 for(const w of ['Cost','Cost','Name']){await p.click('.fgb-shop-sort [data-word='+w+']');await p.waitForTimeout(80);console.log('sort '+w,JSON.stringify(await st()))}
 await p.click('.fgb-shop-search');await p.keyboard.type('trout');await p.waitForTimeout(80);console.log('search',JSON.stringify(await st()));
 await p.keyboard.type('zzz');await p.waitForTimeout(80);console.log('no match',JSON.stringify(await st()));
 await p.keyboard.press('Escape');await p.waitForTimeout(80);console.log('cleared',JSON.stringify(await st()));
 await p.click('[aria-label="List view"]');await p.waitForTimeout(80);console.log('list off, Torn bar height',(await st()).torn)}
{const p=await go('&nobar=1');console.log('no Torn bar: sort hidden',await p.evaluate(()=>document.querySelector('.fgb-shop-sort').hidden&&document.querySelector('.title___T').offsetHeight>0))}
{const p=await go('&light=1');console.log('light',await p.evaluate(()=>document.documentElement.hasAttribute('data-fgb-light')));await p.screenshot({path:S+'/light.png'})}
});
// phones and Torn PDA
jobs.push(async()=>{
for(const [w,c] of [[390,1],[390,2],[360,1],[390,3]]){const p=await go('&cols='+c,{width:w,height:740});
 const m=()=>p.evaluate(()=>{const over=[...document.querySelectorAll('.item___G')].slice(0,8).flatMap(e=>{const v=[...e.querySelectorAll('[data-fgb-part],[data-fgb=leaf]')].map(x=>[x,x.getBoundingClientRect()]).filter(x=>x[1].width&&x[1].height);const o=[];v.forEach(([a,A],i)=>v.slice(i+1).forEach(([b,B])=>{if(!a.contains(b)&&!b.contains(a)&&A.left<B.right-1&&B.left<A.right-1&&A.top<B.bottom-1&&B.top<A.bottom-1)o.push(a.className+'/'+b.className)}));return o});
  const a=document.querySelector('[data-fgb-part=act]')?.getBoundingClientRect();return {marked:document.querySelectorAll('[data-fgb-item]').length>0,side:document.documentElement.scrollWidth>innerWidth,overlaps:[...new Set(over)],act:a&&[Math.round(a.left),Math.round(a.width),Math.round(a.height)]}});
 console.log('phone',w,c,JSON.stringify(await m()));await p.screenshot({path:S+`/phone-${w}-${c}.png`});if(c===3)continue;if(c===1){await p.evaluate(()=>scrollTo(0,1000));await p.waitForTimeout(100);await p.screenshot({path:S+`/phone-${w}-weapon.png`});await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(100)}
 for(const st of ['buy','confirm']){await p.evaluate(s=>set(3,s),st);await p.waitForTimeout(450);console.log(' '+st,JSON.stringify((await m()).overlaps));await p.screenshot({path:S+`/phone-${w}-${c}-${st}.png`})}}
const p=await go('');await p.evaluate(()=>{location.hash='#/add'});await p.waitForTimeout(300);console.log('add tab marks',await p.evaluate(()=>document.querySelectorAll('[data-fgb-item],.fgb-shop-bar,.fgb-shop-head').length));

});
const work=async()=>{while(jobs.length)await jobs.shift()()};await Promise.all([1,2,3,4].map(work));await b.close();finish()})().catch(e=>{results.forEach(x=>print(x));print('FAIL',e.message);process.exit(1)})
