const {chromium}=require('playwright');const fs=require('fs');const S=__dirname;
const js=fs.readFileSync(S+'/../freaky-good-bazaar-list.user.js','utf8');const html=fs.readFileSync(S+'/bazaar-mock.html','utf8');
(async()=>{const b=await chromium.launch();
const go=async(q)=>{const p=await b.newPage({viewport:{width:1300,height:700}});p.setDefaultTimeout(3000);p.on('pageerror',e=>console.log('ERR',q,e.message));
 await p.route('**/*',r=>r.request().url().includes('bazaar.php')?r.fulfill({contentType:'text/html',body:html}):r.abort());

 await p.goto('https://www.torn.com/bazaar.php?userId=1'+q+'#/');await p.addScriptTag({content:js});await p.waitForTimeout(400);
return p};
const cols=p=>p.evaluate(()=>{const r=[...document.querySelectorAll('.item___G')].map(e=>e.getBoundingClientRect());return {lefts:[...new Set(r.map(x=>x.left))],heights:[...new Set(r.map(x=>x.height))],ordered:r.every((x,i)=>!i||x.top>=r[i-1].bottom-1&&x.top-r[i-1].bottom<4)}});
await Promise.all(['','&hover=1','&btn=1&replace=1'].map(async(q,i)=>{const p=await go(q);console.log(q||'base',JSON.stringify(await cols(p)));
 if(!i)await p.screenshot({path:S+'/1.png'});
 const x=1150,y=90+26*13+15; // fixed mouse spot
 const steps=[];const hit=async()=>{await p.mouse.move(x,y);await p.waitForTimeout(80);await p.mouse.down();await p.mouse.up();await p.waitForTimeout(450);steps.push((await p.evaluate(()=>window.S())).step)};
 for(let k=0;k<4;k++){await hit();if(!i)await p.screenshot({path:S+'/s'+k+'.png',clip:{x:410,y:300,width:800,height:140}})}
 const c1=await p.evaluate(()=>window.S());for(let k=0;k<4;k++)await hit();console.log(q||'base',steps.join(),JSON.stringify(c1),JSON.stringify(await p.evaluate(()=>window.S())));
 // double click on Buy must not buy
 await hit();await p.mouse.down();await p.mouse.up();await p.waitForTimeout(60);await p.mouse.down();await p.mouse.up();await p.waitForTimeout(100);console.log('dbl',JSON.stringify(await p.evaluate(()=>window.S())));
 await p.waitForTimeout(400);await p.locator('.n').click();await p.waitForTimeout(100);console.log('no->',(await p.evaluate(()=>window.S())).step);
 if(i)return;
 await p.evaluate(()=>set(items[8].id,'weird'));await p.waitForTimeout(100);await p.screenshot({path:S+'/w.png',clip:{x:410,y:150,width:800,height:240}});await p.evaluate(()=>set(null,null));
 await p.evaluate(()=>scrollTo(0,1500));await p.waitForTimeout(200);console.log('scrolled',JSON.stringify(await cols(p)),'head top',await p.evaluate(()=>document.querySelector('.fgb-shop-head').getBoundingClientRect().top));
 await p.evaluate(()=>scrollTo(0,99999));await p.waitForTimeout(200);console.log('end',JSON.stringify(await cols(p)));await p.evaluate(()=>scrollTo(0,0));
 await p.click('.fgb-shop-pictures');await p.waitForTimeout(150);await p.mouse.move(5,5);await p.screenshot({path:S+'/2.png'});
 await p.click('text=List view');await p.waitForTimeout(150);console.log('off',JSON.stringify(await cols(p)),await p.evaluate(()=>document.querySelectorAll('[data-fgb],[data-fgb-item],[data-fgb-part],[data-fgb-group]').length));await p.screenshot({path:S+'/3.png'});
 // loop check
 await p.click('text=List view');const m=await p.evaluate(()=>new Promise(r=>{let n=0;new MutationObserver(x=>n+=x.length).observe(document.querySelector('#bazaarRoot'),{attributes:true,subtree:true,childList:true});setTimeout(()=>r(n),500)}));console.log('idle mutations',m);
}));
for(const q of ['&n=1','&n=2','&cols=1','&n=4']){const p=await go(q);console.log(q,JSON.stringify(await cols(p)))}
// problems seen on live Torn
{const p=await go('&mute=1');
 console.log('live',JSON.stringify(await p.evaluate(()=>{const L=e=>Math.round(e.getBoundingClientRect().left);const row=document.querySelector('.item___G');const h=document.querySelectorAll('.fgb-shop-head span');const R=[...document.querySelectorAll('.item___G')].map(e=>e.getBoundingClientRect());
  const text=e=>{const r=document.createRange();r.selectNodeContents(e);return Math.round(r.getBoundingClientRect().left)};
  return {box:[...document.querySelectorAll('canvas')].some(e=>e.offsetWidth>0),price:[L(h[1]),text(row.querySelector('.price___d'))],stock:[L(h[2]),text(row.querySelector('.amount___K'))],maxGap:Math.max(...R.slice(1).map((r,i)=>r.top-R[i].bottom)).toFixed(2),sort:document.querySelector('.fgb-shop-sort').textContent,title:document.querySelector('.title___T').offsetHeight}})));
 const it=()=>p.locator('.item___G').nth(4);
 await p.evaluate(()=>set(5,'buy'));await p.waitForTimeout(100);console.log('total',await p.evaluate(()=>{const t=document.querySelector('[data-fgb=total]'),a=t.closest('[data-fgb-part=amount]');return t.textContent+' one line '+(a.offsetHeight<=16)}));
 await p.screenshot({path:S+'/buy.png',clip:{x:410,y:0,width:800,height:300}});
 await p.fill('.buyAmountInput___i','3');await p.evaluate(()=>set(5,'confirm'));await p.waitForTimeout(500);
 console.log('mute confirm',await it().evaluate(e=>[getComputedStyle(e,'::before').content,getComputedStyle(e,'::before').position,getComputedStyle(e,'::after').backgroundImage.slice(0,14)].join(' | ')));
 await p.screenshot({path:S+'/confirm.png',clip:{x:410,y:0,width:800,height:300}});
 // rows Torn draws inside an animation frame must be laid out before that frame is painted
 console.log('flash',await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>{for(const k in kept)delete kept[k];set(null,null);Promise.resolve().then(()=>Promise.resolve()).then(()=>r([...document.querySelectorAll('.item___G')].filter(e=>!e.dataset.fgbItem).length))}))));
}
const p=await go('');await p.evaluate(()=>{location.hash='#/add'});await p.waitForTimeout(300);console.log('add tab marks',await p.evaluate(()=>document.querySelectorAll('[data-fgb-item],.fgb-shop-bar,.fgb-shop-head').length));
await b.close()})()
