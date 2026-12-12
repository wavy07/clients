const $=id=>document.getElementById(id);
const esc=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>Number(n)?Number(n).toLocaleString('en-US')+'/=':'BURE';
const ACT={go:a=>{location.hash=a},hide:a=>$(a).classList.add('hidden'),copyCur:()=>copyCfg(currentConfig),dlCur:()=>dlConfig(currentConfig),delGroup:a=>delGroup(+a),mineHwid:a=>mineHwid(+a),copyMine:a=>copyCfg(MINE[+a].config),dlMine:a=>dlConfig(MINE[+a].config,'config-'+MINE[+a].t.slice(0,10)),delMine:a=>delCfgs([MINE[+a].token]),delTok:a=>delCfgs([a]),delNotif:a=>delNotif(+a),copyV:(a,el)=>{copyText(el.dataset.v);showToast('Imenakiliwa!')},showPayStep:a=>showPayStep(a),openMenu:()=>openMenu(),openAcct:()=>openAcct(),closeMenu:()=>closeMenu(),doLogout:()=>doLogout(),delAllNotifs:()=>delAllNotifs(),sendDM:()=>sendDM(),chPw:()=>chPw(),closePay:()=>closePay(),applyCoupon:()=>applyCoupon(),startPayment:()=>startPayment(),sendHwid:()=>sendHwid(),closePop:()=>closePop(),slide:a=>{const t=$('slt');if(t)t.scrollTo({left:t.clientWidth*(+a),behavior:'smooth'})}};   // every button works through data-do (no inline onclick), so the site runs under a CSP without 'unsafe-inline' scripts
document.addEventListener('click',e=>{const el=e.target.closest('[data-do]');if(!el)return;for(const t of el.dataset.do.split(' ')){const i=t.indexOf(':'),n=i<0?t:t.slice(0,i),a=i<0?'':t.slice(i+1);if(Object.prototype.hasOwnProperty.call(ACT,n))ACT[n](a,el)}});
var currentIv='';
const VV=()=>SITE.videos||{};
const vl=(u,t)=>u?'<a class="vid" href="'+esc(u)+'" target="_blank" rel="noopener"><i class="fa-brands fa-youtube"></i><span>'+esc(t)+'</span></a>':'';
const cfgVid=m=>{const u=m.ev||m.iv;return u?vl(u,m.kind==='esim'?'Angalia video kuona namna ya kuinstall eSIM':'Angalia video kuona namna ya kuimport config'):''};
let BSIG='',ME=null,SITE={networks:[],offers:[],banners:[]},CUR=0,PCUR=0,UNREAD=-1,LASTCODE='',CFGF='all',GRP=[],pending=null,pollTimer=null,currentConfig='',currentDescr='',MINE=[],NOTIF=[];
async function api(url,body){
  const r=await fetch(url,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
  let d={};try{d=await r.json()}catch(e){}
  if(r.status===401){location.reload();throw 0}
  d._ok=r.ok;return d;
}
let toastT;function showToast(m){$('toast-message').textContent=m;$('toast').classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>$('toast').classList.remove('show'),4200)}
function copyText(t){const a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();try{document.execCommand('copy')}catch(e){}if(navigator.clipboard)navigator.clipboard.writeText(t).catch(()=>{});document.body.removeChild(a)}
function dlConfig(t,name){const a=document.createElement('a');if(isFile(t)){const f=fInfo(t);if(!f||!/^\/api\/config-file\//.test(f.url||''))return;a.href=f.url;a.download=f.name}else if(isImg(t)){a.download=(name||'visibleTech-eSIM')+'.png';a.href=fixImg(t)}else{a.download=(name||'visibleTech-Config')+'.txt';a.href=URL.createObjectURL(new Blob([t],{type:'text/plain'}))}a.style.display='none';document.body.appendChild(a);a.click();document.body.removeChild(a);showToast('Download started!')}
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.12});
function reveal(){document.querySelectorAll('.rv:not(.in)').forEach((el,i)=>{el.style.transitionDelay=(i%6)*70+'ms';io.observe(el)})}
const chip=c=>c?'<span class="code" data-code="'+esc(c)+'" title="Tap to copy">'+esc(c)+' <i class="fa-regular fa-copy"></i></span>':'';
const bcls=b=>'cc-'+(b.bg?'custom':esc(b.color))+(b.anim?'':' noanim')+(b.style?' st-'+esc(b.style):'')+(b.fx&&b.fx!=='marquee'?' fx-'+esc(b.fx):''),bsty=b=>b.bg?' style="background:'+esc(b.bg)+';color:'+esc(b.fg||'#fff')+';--bc:'+esc(b.bg)+'"':'';
const bimg=(b,c)=>b.img?'<img class="'+(c||'bimg')+'" src="'+esc(b.img)+'" alt="">':'';
const bbtn=(b,c)=>b.btn&&b.link?'<a class="'+(c||'bbtn')+'" href="'+esc(b.link)+'"'+(/^https?:/.test(b.link)?' target="_blank" rel="noopener"':'')+'>'+esc(b.btn)+'</a>':'';
const bx=b=>b.dismiss?'<button class="bx" data-hx="'+b.id+'" aria-label="Funga">✕</button>':'';
function closePop(){$('pop-modal').classList.add('hidden')}
let SLT=null;
const btxt=b=>{const t='<b>'+esc(b.title)+'</b> '+esc(b.text);return b.fx==='marquee'?'<span class="mq"><span class="mqt">'+t+'</span></span>':'<span>'+t+'</span>'},cdt=b=>b.ends?'<span class="cdt" data-end="'+(+b.ends)+'"></span>':'';
const stripH=b=>'<div class="strip '+bcls(b)+'"'+bsty(b)+'>'+bimg(b)+btxt(b)+cdt(b)+chip(b.coupon)+bbtn(b)+bx(b)+'</div>';
const seenOk=b=>{const f=b.freq||'session';if(f==='visit')return true;const k='pb'+b.id;try{if(f==='session')return !sessionStorage.getItem(k);const v=localStorage.getItem(k);return f==='once'?!v:(!v||Date.now()-(+v)>864e5)}catch(e){return true}},seenMark=b=>{const f=b.freq||'session';if(f==='visit')return;const k='pb'+b.id;try{f==='session'?sessionStorage.setItem(k,'1'):localStorage.setItem(k,String(Date.now()))}catch(e){}};
setInterval(()=>{document.querySelectorAll('.cdt').forEach(el=>{const s=Math.floor(+el.dataset.end-Date.now()/1e3);if(s<=0){el.textContent='⏳ imeisha';return}const d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60),p=n=>String(n).padStart(2,'0');el.textContent='⏳ '+(d?d+'d ':'')+p(h)+':'+p(m)+':'+p(s%60)})},1000);
function renderBanners(){
  const p=curPage(),seen=JSON.parse(sessionStorage.getItem('hx')||'[]');
  const B=(SITE.banners||[]).filter(b=>(b.pages==='all'||(b.pages||'all').split(',').includes(p))&&!seen.includes(b.id)&&(!b.aud||b.aud==='all'||(b.aud==='premium')===!!(SITE.premium&&SITE.premium.active))),by=k=>B.filter(b=>b.place===k);
  const sig=p+'|'+JSON.stringify(B);if(sig===BSIG)return;BSIG=sig;
  $('strips').innerHTML=by('top').map(stripH).join('');$('bottoms').innerHTML=by('bottom').map(stripH).join('');
  $('page-banners').innerHTML=by('hero').map(b=>'<div class="hb '+bcls(b)+'"'+bsty(b)+'><div style="display:flex;gap:14px;align-items:center">'+bimg(b)+'<div><h3>'+esc(b.title)+'</h3><p>'+esc(b.text)+'</p></div></div><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">'+chip(b.coupon)+cdt(b)+bbtn(b)+'</div>'+bx(b)+'</div>').join('');
  $('hangs').innerHTML=by('hang').slice(0,3).map((b,i)=>'<div class="hang'+(b.anim?'':' noanim')+'" style="animation-delay:-'+i*1.1+'s"><div class="tag '+bcls(b)+'"'+bsty(b)+' '+(b.coupon?'data-code="'+esc(b.coupon)+'" ':'')+(b.link?'data-link="'+esc(b.link)+'"':'')+'>'+bimg(b)+'<span>'+esc(b.title)+'</span><small>'+esc(b.text)+'</small>'+(b.coupon?'<small><b>'+esc(b.coupon)+'</b></small>':'')+cdt(b)+(bbtn(b)?'<div class="hbtn">'+bbtn(b)+'</div>':'')+'</div>'+bx(b)+'</div>').join('');
  clearInterval(SLT);{const sl=by('slider');$('sliders').innerHTML=sl.length?'<div class="sl"><div class="slt" id="slt">'+sl.map(b=>'<div class="slide '+bcls(b)+'"'+bsty(b)+'><div style="display:flex;gap:14px;align-items:center">'+bimg(b)+'<div><h3>'+esc(b.title)+'</h3><p>'+esc(b.text)+'</p></div></div><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">'+chip(b.coupon)+cdt(b)+bbtn(b)+'</div>'+bx(b)+'</div>').join('')+'</div>'+(sl.length>1?'<div class="sld" id="sld">'+sl.map((b,i)=>'<i data-do="slide:'+i+'"'+(i?'':' class="on"')+'></i>').join('')+'</div>':'')+'</div>':'';
  if(sl.length>1){const t=$('slt');let k=0;SLT=setInterval(()=>{if(!t.isConnected||document.hidden)return;k=(k+1)%sl.length;t.scrollTo({left:t.clientWidth*k,behavior:'smooth'})},4500);t.addEventListener('scroll',()=>{const n=Math.round(t.scrollLeft/t.clientWidth);[...$('sld').children].forEach((d,j)=>d.classList.toggle('on',j===n));k=n})}}
  $('floats').innerHTML=by('float').slice(0,2).map(b=>'<div class="fc '+bcls(b)+'"'+bsty(b)+'>'+bimg(b)+'<h4>'+esc(b.title)+'</h4><p>'+esc(b.text)+'</p><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">'+chip(b.coupon)+cdt(b)+bbtn(b)+'</div>'+bx(b)+'</div>').join('');
  const pb=by('popup').find(seenOk);
  if(pb){seenMark(pb);setTimeout(()=>{$('pop-sheet').innerHTML='<div class="'+bcls(pb)+'"'+bsty(pb)+' style="padding:30px 24px;border-radius:24px 24px 0 0'+(pb.bg?';background:'+esc(pb.bg)+';color:'+esc(pb.fg||'#fff'):'')+'">'+(pb.img?bimg(pb,'pop-img'):'<i class="fa-solid fa-gift" style="font-size:44px;margin-bottom:10px"></i>')+'<h3 style="font-size:30px">'+esc(pb.title)+'</h3><p style="font-weight:600;margin-top:6px">'+esc(pb.text)+'</p>'+(pb.coupon?'<p style="margin-top:14px">'+chip(pb.coupon)+'</p>':'')+(pb.ends?'<p style="margin-top:10px">'+cdt(pb)+'</p>':'')+'</div><div class="mb">'+bbtn(pb,'btn btn-gold')+'<button class="btn btn-pri" style="width:100%;margin-top:8px" data-do="closePop">Sawa</button></div>';$('pop-modal').classList.remove('hidden')},pb.delay>0?pb.delay*1000:900)}
}
document.addEventListener('click',e=>{
  const bl=e.target.closest('.bbtn,.btn[href^="#/"],.btn[href^="http"]');if(bl&&bl.closest('#pop-sheet'))closePop();
  if(e.target.closest('a.bbtn'))return;
  const c=e.target.closest('[data-code]');
  if(c&&c.dataset.code){LASTCODE=c.dataset.code;copyText(LASTCODE);showToast('Kodi '+LASTCODE+' imenakiliwa. Itumie unaponunua!');if(c.dataset.link)location.hash=c.dataset.link;else if(c.closest('.hang'))location.hash='#/offers';return}
  const lk=e.target.closest('[data-link]');if(lk&&lk.dataset.link){const l=lk.dataset.link;if(/^https?:/.test(l))window.open(l,'_blank','noopener');else location.hash=l;return}
  const hx=e.target.closest('[data-hx]');if(hx){const s=JSON.parse(sessionStorage.getItem('hx')||'[]');s.push(+hx.dataset.hx);sessionStorage.setItem('hx',JSON.stringify(s));BSIG='';renderBanners();return}
  const n=e.target.closest('.nets button[data-n]');if(n){if(n.dataset.g==='p'){PCUR=+n.dataset.n;renderPremiumPk()}else{CUR=+n.dataset.n;drawPlans()}return}
  const f=e.target.closest('.nets button[data-cf]');if(f){CFGF=f.dataset.cf;drawMine();return}
  const o=e.target.closest('button[data-offer]');if(o){const x=SITE.offers.find(z=>z.id==o.dataset.offer);if(x)openPay({label:x.title,desc:x.descr,price:Number(x.price)||0,offerId:x.id,esim:x.kind==='esim'});return}
  const mb=e.target.closest('button[data-member]');if(mb){const pm=SITE.premium||{},x=(pm.plans||[]).find(z=>z.id===mb.dataset.member);if(x)openPay({label:'👑 '+pm.title+' — '+x.label,desc:'Premium inafunguka mara moja baada ya malipo.',price:Number(x.price)||0,memberId:x.id});return}
  const b=e.target.closest('button[data-t]');if(b){const net=b.dataset.nw||'';openPay({label:b.dataset.l,price:Number(b.dataset.p),speedType:b.dataset.t,duration:b.dataset.d,network:net})}
});
const PAGES=['home','offers','esim','packages','premium','configs','notifs','help'];
const curPage=()=>{const p=location.hash.replace(/^#\/?/,'');return PAGES.includes(p)?p:'home'};
document.body.dataset.pg=curPage();   // every page has its own background (index.html: body[data-pg=...])
function openMenu(){$('drawer').classList.add('open');$('drawer').setAttribute('aria-hidden','false');$('menu-btn').setAttribute('aria-expanded','true');document.body.style.overflow='hidden'}
function closeMenu(){$('drawer').classList.remove('open');$('drawer').setAttribute('aria-hidden','true');$('menu-btn').setAttribute('aria-expanded','false');document.body.style.overflow=''}
function route(){
  const p=curPage();document.body.dataset.pg=p;
  document.querySelectorAll('.page').forEach(e=>e.classList.toggle('hidden',e.dataset.page!==p));
  document.querySelectorAll('.dp a.mi,.bn a,.dnav a').forEach(a=>a.classList.toggle('on',a.dataset.p===p));closeMenu();
  document.querySelectorAll('.page:not(.hidden) .rv').forEach(e=>e.classList.add('in'));
  window.scrollTo(0,0);renderBanners();
  if(p==='notifs')openNotifsPage();
  if(p==='esim'||p==='offers'||p==='packages'||p==='premium')loadSite();
  if(p==='esim'||p==='configs')loadMine();
}
window.addEventListener('hashchange',route);
function applyTheme(){const p=SITE.premium||{},on=!!p.active;document.body.classList.toggle('prem',on);const m=document.querySelector('meta[name=theme-color]');if(m)m.content=on?'#0A0805':'#070D0A';
  document.querySelectorAll('.pmi').forEach(a=>a.classList.toggle('hidden',!p.on&&!on));
  const nm=((ME&&(ME.name||ME.email))||'').split(' ')[0].split('@')[0].slice(0,14);$('acct-btn').innerHTML=(on?'👑 ':'<i class="fa-regular fa-user"></i> ')+esc(nm||'Akaunti')}
function renderPremium(){const p=SITE.premium||{};applyTheme();renderPremiumPk();$('vid-pm').innerHTML=vl(VV().premium,'Angalia video kuona namna ya kuwasha Premium');$('pm-title').textContent=p.title||'Premium';
  $('pm-status').textContent=p.active?'Wewe ni mwanachama wa Premium hadi '+p.until+'.':'Fungua vifurushi, ofa na eSIM za kipekee kwa wanachama wa Premium.';
  $('pm-perks').innerHTML=(p.perks||[]).map(t=>'<li><i class="fa-solid fa-crown"></i> '+esc(t)+'</li>').join('');
  $('pm-h').textContent=p.active?'Ongeza muda wa Premium':'Chagua muda wa Premium';
  $('pm-plans').innerHTML=p.on?((p.plans||[]).map(x=>'<div class="pm-plan"><div><b>'+esc(x.label)+'</b><small>Siku '+Number(x.days)+'</small></div><div class="pr">'+money(x.price)+'</div><button class="btn btn-pri sm" data-member="'+esc(x.id)+'"><i class="fa-solid fa-crown"></i> '+(p.active?'Ongeza':'Pata')+'</button></div>').join('')||'<p class="mute">Mipango ya Premium inakuja hivi karibuni.</p>'):'<p class="mute">Premium haipatikani kwa sasa.</p>'}
function lockCard(){const p=SITE.premium||{};return p.on&&!p.active&&p.locked>0?'<a class="pm-lock glass" href="#/premium"><span>👑</span><div><b>Kuna maudhui '+p.locked+' ya Premium</b><small>Pata Premium kufungua vifurushi na ofa za kipekee.</small></div><i class="fa-solid fa-chevron-right"></i></a>':''}
function offerCard(x,ic){return '<article class="offer glass rv"><div class="ico"><i class="fa-solid '+ic+'"></i></div><span class="stk '+(x.free?'ok':'no')+'">'+(x.free?(x.shared?(x.left<0?'Kwa wote':x.left+' nafasi zimebaki'):x.free+' zimebaki'):'Zimeisha')+'</span><h3>'+(x.prem?'👑 ':'')+esc(x.title)+'</h3><p class="desc">'+esc(x.descr)+'</p><div class="foot"><div class="pr">'+(x.price>0?money(x.price):'BURE')+'</div><button class="btn btn-pri sm" data-offer="'+x.id+'" '+(x.free?'':'disabled')+'>'+(x.price>0?'<i class="fa-solid fa-wallet"></i> Nunua':'<i class="fa-solid fa-download"></i> Pakua bure')+'</button></div></article>'}
function renderOffers(){renderOffers0();const lc=lockCard();if(lc)['offer-list','esim-list'].forEach(i=>$(i).insertAdjacentHTML('beforeend',lc))}
function renderOffers0(){
  const all=SITE.offers||[],o=all.filter(x=>x.kind!=='esim'),e=all.filter(x=>x.kind==='esim');
  $('offer-list').innerHTML=o.length?o.map(x=>offerCard(x,'fa-key')).join(''):'<p class="mute">Ofa mpya zinakuja hivi karibuni.</p>';
  $('esim-list').innerHTML=e.length?e.map(x=>offerCard(x,'fa-sim-card')).join(''):'<p class="mute">eSIM mpya zinakuja hivi karibuni.</p>';
  reveal();
}
function drawPlans(){drawPlans0();const lc=lockCard();if(lc)$('plans').insertAdjacentHTML('beforeend',lc)}
function planCards(n){return n.plans.map(p=>'<article class="plan glass '+esc(p.cls)+'"><header><h3>'+esc(p.title)+'</h3><span>'+esc(p.range)+'</span></header>'+
    p.rows.map(r=>'<div class="row'+(r.best?' best':'')+'"><div class="d">'+esc(r.label)+(r.best?'<span class="tag">Inapendekezwa</span>':'')+'<small>'+esc(r.small)+'</small></div><div class="p">'+money(r.price)+'</div><button class="btn btn-pri sm" data-t="'+esc(p.id)+'" data-d="'+esc(r.d)+'" data-p="'+Number(r.price)+'" data-nw="'+esc(n.name)+'" data-l="'+esc(n.name+' — '+p.title+' — '+r.label)+'"'+(r.free===0?' disabled':'')+'>'+(r.free===0?'Zimeisha':'Nunua')+'</button></div>').join('')+
    '<footer><i class="fa-solid fa-circle-check"></i>'+esc(p.footer)+'</footer></article>').join('')}
function drawPlans0(){
  const nets=(SITE.networks||[]).filter(n=>!n.prem);   // Premium packages live on the Premium page only
  if(!nets.some(n=>n.plans.length)){$('plans').innerHTML='<p class="mute">Vifurushi vipya vinakuja hivi karibuni.</p>';$('nets').innerHTML='';return}
  if(CUR>=nets.length)CUR=0;const n=nets[CUR];
  $('pk-title').textContent='Vifurushi vya '+n.name;
  $('nets').innerHTML=nets.length>1?nets.map((x,i)=>'<button class="'+(i==CUR?'on':'')+'" data-n="'+i+'" data-g="n">'+esc(x.name)+'</button>').join(''):'';
  $('plans').innerHTML=planCards(n);
}
function renderPremiumPk(){
  const p=SITE.premium||{},nets=p.active?(SITE.networks||[]).filter(n=>n.prem&&n.plans.length):[],w=$('pm-pk-wrap');
  if(!nets.length){w.classList.add('hidden');$('pm-nets').innerHTML='';$('pm-plans-pk').innerHTML='';return}
  if(PCUR>=nets.length)PCUR=0;const n=nets[PCUR];w.classList.remove('hidden');
  $('pm-pk-title').textContent='👑 Vifurushi vya Premium — '+n.name;
  $('pm-nets').innerHTML=nets.length>1?nets.map((x,i)=>'<button class="'+(i==PCUR?'on':'')+'" data-n="'+i+'" data-g="p">'+esc(x.name)+'</button>').join(''):'';
  $('pm-plans-pk').innerHTML=planCards(n);
}
async function loadSite(first){
  const d=await api('/api/site');if(!d._ok)return;SITE=d;
  document.title='visibleTech – Online Cloud Config';
  renderBanners();renderOffers();drawPlans();renderPremium();
  const wa='https://wa.me/'+SITE.whatsapp+'?text=Habari%2C%20nahitaji%20msaada%20kuhusu%20'+encodeURIComponent(SITE.name);
  document.querySelectorAll('a[href^="https://wa.me/"]').forEach(a=>a.href=wa);
  document.querySelectorAll('a[data-placeholder="youtube-link"]').forEach(a=>{if(SITE.youtube){a.href=SITE.youtube;a.target='_blank';a.rel='noopener'}});
}
let mkT=null;async function loadMine(){const d=await api('/api/my-configs');MINE=d.items||[];drawMine();clearTimeout(mkT);const w=MINE.filter(m=>m.making).map(m=>m.wait||1);if(w.length)mkT=setTimeout(loadMine,(Math.min(...w)+1)*1000)}   // a config still being made: look again when its time is up
function rankNet(n){if(n==='Offers')return 9000;const i=(SITE.networks||[]).findIndex(x=>x.name===n);return i<0?5000:i*100}
function rankGrp(g){if(g.net==='Offers')return 9000;const ni=(SITE.networks||[]).findIndex(x=>x.name===g.net);if(ni<0)return 5000;const pi=SITE.networks[ni].plans.findIndex(p=>p.title===g.plan);return ni*100+(pi<0?50:pi)}
function drawMine(){
  const el=$('mine-list'),box=$('cfg-chips');drawEsimMine();
  const CFG=MINE.map((m,i)=>i).filter(i=>!isEs(MINE[i]));
  if(!CFG.length){box.innerHTML='';el.innerHTML='<div class="glass" style="padding:26px;text-align:center"><i class="fa-solid fa-box-open" style="font-size:34px;color:var(--mute)"></i><p class="mute" style="margin-top:8px">Bado huna config yoyote. Ukinunua, itaonekana hapa.</p></div>';return}
  const nets=[...new Set(CFG.map(i=>MINE[i].net))].sort((a,b)=>rankNet(a)-rankNet(b));
  if(CFGF!=='all'&&!nets.includes(CFGF))CFGF='all';
  const chip=(k,l,c)=>'<button class="'+(CFGF===k?'on':'')+'" data-cf="'+esc(k)+'">'+esc(l)+' ('+c+')</button>';
  box.innerHTML=nets.length>1?chip('all','Zote',CFG.length)+nets.map(n=>chip(n,n==='Offers'?'🔥 Ofa':n,CFG.filter(i=>MINE[i].net===n).length)).join(''):'';
  const groups={};
  CFG.forEach(i=>{const m=MINE[i];if(CFGF!=='all'&&m.net!==CFGF)return;const k=m.net+'|'+m.plan;(groups[k]=groups[k]||{net:m.net,plan:m.plan,items:[]}).items.push(i)});
  GRP=Object.values(groups).sort((a,b)=>rankGrp(a)-rankGrp(b)||a.plan.localeCompare(b.plan));
  el.innerHTML=GRP.map((g,gi)=>'<div class="gh"><h3>'+(g.net==='Offers'?'🔥 '+esc(g.plan):esc(g.net)+' · '+esc(g.plan))+'</h3><span>'+g.items.length+' config</span><button class="btn btn-ghost sm btn-del" data-do="delGroup:'+gi+'"><i class="fa-regular fa-trash-can"></i> Futa zote</button></div><div class="mine">'+
    g.items.map(i=>{const m=MINE[i];if(m.making)return '<div class="cfgc glass"><div class="center" style="padding:18px 6px"><div class="spin"></div><h4>Inatengeneza config yako...</h4><p class="hint">'+esc(m.label||m.package)+' - subiri sekunde chache.</p></div></div>';if(m.need_id)return '<div class="cfgc glass"><div class="t"><div><b>'+esc(m.label||m.package)+'</b><small>'+esc(m.t)+' · '+money(m.price)+'</small></div><i class="fa-solid fa-hourglass-half" style="color:var(--gold)"></i></div><p class="hint">'+(m.price>0?'Malipo yamepokelewa ✅ ':'Kodi imekubaliwa ✅ ')+'Weka '+esc(m.idn)+' ya '+esc(m.app)+' ili upate config yako.</p>'+vl(m.hv,'Angalia video kuona namna ya kupata '+m.idn+' ya '+m.app)+'<input class="in" id="mid'+i+'" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="'+esc(m.idn)+'"><div class="cpm" id="mmsg'+i+'"></div><button class="btn btn-pri sm" data-do="mineHwid:'+i+'"><i class="fa-solid fa-paper-plane"></i> Tuma ID</button></div>';return '<div class="cfgc glass'+(isImg(m.config)?' isimg':'')+'"><div class="t"><div><b>'+esc(m.label||m.package)+'</b><small>'+esc(m.t)+' · '+money(m.price)+'</small></div><i class="fa-solid fa-circle-check ok"></i></div>'+cfgBox(m.config)+cfgVid(m)+(m.descr?'<p class="hint" style="margin:10px 0 0;white-space:pre-wrap">📝 '+esc(m.descr)+'</p>':'')+'<div class="two"><button class="btn btn-pri sm" data-do="copyMine:'+i+'"><i class="fa-regular fa-copy"></i> Nakili</button><button class="btn btn-ghost sm" data-do="dlMine:'+i+'"><i class="fa-solid fa-file-arrow-down"></i> Pakua</button><button class="btn btn-ghost sm btn-del" data-do="delMine:'+i+'" aria-label="Futa"><i class="fa-regular fa-trash-can"></i></button></div></div>'}).join('')+'</div>').join('');
}
function delGroup(gi){const g=GRP[gi];if(g)delCfgs(g.items.map(i=>MINE[i].token))}
async function delCfgs(tokens){
  if(!tokens.length||!confirm((tokens.length>1?'Futa config '+tokens.length+'?':'Futa config hii?')+' Hatua hii haiwezi kurudishwa, hakikisha umeihifadhi kwanza.'))return;
  const d=await api('/api/my-configs/delete',{tokens});
  if(d._ok){MINE=MINE.filter(m=>!tokens.includes(m.token));drawMine();showToast('Imefutwa.')}else showToast(d.error||'Imeshindikana. Jaribu tena.');
}
function setTotal(){
  const p=pending,price=p.price2!=null?p.price2:p.price,free=price===0;p.free=free;
  $('modal-price-display').textContent=money(price);$('modal-old').textContent=money(p.price);$('modal-old').classList.toggle('hidden',p.price2==null);
  $('paid-fields').style.display=free?'none':'';$('pay-btn-label').textContent=free?(p.price===0?'Pakua Config':'Pata Config Bure'):(p.esim?'Lipa & Pata eSIM':'Lipa & Pata Config');
  const pure=p.price===0;  // free offer / eSIM: no coupon, no total, no payment wording at all
  ['tot-row','cp-lbl','cp-msg'].forEach(x=>$(x).classList.toggle('hidden',pure));document.querySelector('#payment-step-1 .cp').classList.toggle('hidden',pure);
  $('vid-pay').innerHTML=pure?'':vl(VV().pay,'Angalia video kuona namna ya kulipa');$('vid-cp').innerHTML=pure?'':vl(VV().coupon,'Angalia video kuona namna ya kutumia kodi ya punguzo (coupon)');
  $('modal-sub').textContent=pure?'Pakua config bure':'Kamilisha oda yako';$('pay-ico').className=pure?'fa-solid fa-download':'fa-solid fa-wallet';
}
function openPay(o){
  currentIv='';
  pending=Object.assign({price2:null,coupon:''},o);
  $('modal-product-title').textContent=o.label;$('modal-desc').textContent=o.desc||'';$('modal-desc').classList.toggle('hidden',!o.desc);
  $('cp-code').value=LASTCODE;$('cp-msg').textContent='';$('cp-msg').className='cpm';
  const pf=normPhone(ME&&ME.phone);$('checkout-phone').value=pf.length===10?pf:'';
  setTotal();showPayStep('1');$('payment-modal').classList.remove('hidden');
  if(LASTCODE&&o.price)applyCoupon();
}
async function applyCoupon(){
  const code=$('cp-code').value.trim(),m=$('cp-msg');if(!code){pending.price2=null;pending.coupon='';m.textContent='';setTotal();return}
  const d=await api('/api/coupon',{code:code,offer_id:pending.offerId||'',member_id:pending.memberId||'',speed_type:pending.speedType||'',duration:pending.duration||''});
  if(d._ok){pending.coupon=code;pending.price2=d.price;m.className='cpm ok';m.textContent='✅ Kodi imekubaliwa ('+d.label+')'}
  else{pending.coupon='';pending.price2=null;m.className='cpm no';m.textContent=d.error||'Kodi si sahihi.'}
  setTotal();
}
const isFile=c=>/^\{"vtfile":1/.test(c||''),fInfo=c=>{try{return JSON.parse(c)}catch(e){return null}};
const fileBox=c=>{const f=fInfo(c);return f?'<div style="display:flex;gap:12px;align-items:center;padding:6px 2px"><i class="fa-solid fa-file-lines" style="font-size:26px"></i><div style="min-width:0;word-break:break-all"><b>'+esc(f.name)+'</b><br><small>'+fsz(f.size)+'</small></div></div>':''};
async function copyCfg(c){if(isFile(c)){const f=fInfo(c);if(!f||!f.txt){showToast('Hili ni faili - bonyeza Pakua.');return}try{const r=await fetch(f.url);copyText(await r.text());showToast('Config imenakiliwa!')}catch(e){showToast('Imeshindikana kunakili.')}return}copyText(c);showToast('Config imenakiliwa!')}
const fixImg=c=>{c=String(c||'').trim();if(/^data:image\//i.test(c))return c;if(/^data:(application\/octet-stream|binary\/octet-stream|);?base64,/i.test(c)||/^data:;base64,/i.test(c))return c.replace(/^data:[^,]*,/,'data:image/png;base64,');if(/^iVBOR[A-Za-z0-9+\/=]{60,}$/.test(c))return 'data:image/png;base64,'+c;if(/^\/9j\/[A-Za-z0-9+\/=]{60,}$/.test(c))return 'data:image/jpeg;base64,'+c;return ''};  // eSIM QR pictures: also accepts images saved with a wrong / empty type
/* ---- tiny QR encoder (byte mode, error correction M, versions 1-40) - no external script needed (CSP: script-src 'self') ---- */
const qrMatrix=(()=>{
  const EC=[-1,10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,28,26,26,26,26,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28];
  const NB=[-1,1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16,17,17,18,20,21,23,25,26,28,29,31,33,35,37,38,40,43,45,47,49];
  const raw=v=>{let r=(16*v+128)*v+64;if(v>=2){const a=Math.floor(v/7)+2;r-=(25*a-10)*a-55;if(v>=7)r-=36}return r};
  const dcw=v=>Math.floor(raw(v)/8)-EC[v]*NB[v];
  const EXP=new Array(512),LOG=new Array(256);
  (()=>{let x=1;for(let i=0;i<255;i++){EXP[i]=x;LOG[x]=i;x<<=1;if(x&256)x^=0x11D}for(let i=255;i<512;i++)EXP[i]=EXP[i-255]})();
  const gm=(a,b)=>(a&&b)?EXP[LOG[a]+LOG[b]]:0;
  function rsDiv(n){const r=new Array(n).fill(0);r[n-1]=1;let root=1;for(let i=0;i<n;i++){for(let j=0;j<n;j++){r[j]=gm(r[j],root);if(j+1<n)r[j]^=r[j+1]}root=gm(root,2)}return r}
  function rsRem(data,div){const r=new Array(div.length).fill(0);for(const b of data){const f=b^r.shift();r.push(0);div.forEach((c,i)=>r[i]^=gm(c,f))}return r}
  const bit=(x,i)=>((x>>>i)&1)!==0;
  return function(text){
    const bytes=Array.from(new TextEncoder().encode(String(text)));
    let v=1;for(;v<=40;v++){if(4+(v<10?8:16)+8*bytes.length<=dcw(v)*8)break}
    if(v>40)return null;
    const bits=[];const put=(val,n)=>{for(let i=n-1;i>=0;i--)bits.push((val>>>i)&1)};
    put(4,4);put(bytes.length,v<10?8:16);bytes.forEach(b=>put(b,8));
    const cap=dcw(v)*8;put(0,Math.min(4,cap-bits.length));put(0,(8-bits.length%8)%8);
    for(let p=0xEC;bits.length<cap;p^=0xEC^0x11)put(p,8);
    const data=[];for(let i=0;i<bits.length;i+=8){let b=0;for(let j=0;j<8;j++)b=(b<<1)|bits[i+j];data.push(b)}
    const nb=NB[v],el=EC[v],rc=Math.floor(raw(v)/8),ns=nb-rc%nb,sl=Math.floor(rc/nb),div=rsDiv(el),blocks=[];
    for(let i=0,k=0;i<nb;i++){const dat=data.slice(k,k+sl-el+(i<ns?0:1));k+=dat.length;const ecc=rsRem(dat,div);if(i<ns)dat.push(0);blocks.push(dat.concat(ecc))}
    const all=[];for(let i=0;i<blocks[0].length;i++)blocks.forEach((b,j)=>{if(i!==sl-el||j>=ns)all.push(b[i])});
    const size=v*4+17,mod=[],fn=[];for(let i=0;i<size;i++){mod.push(new Array(size).fill(false));fn.push(new Array(size).fill(false))}
    const setF=(x,y,d)=>{mod[y][x]=d;fn[y][x]=true};
    for(let i=0;i<size;i++){setF(6,i,i%2===0);setF(i,6,i%2===0)}
    const finder=(x,y)=>{for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const d=Math.max(Math.abs(dx),Math.abs(dy)),xx=x+dx,yy=y+dy;if(xx>=0&&xx<size&&yy>=0&&yy<size)setF(xx,yy,d!==2&&d!==4)}};
    finder(3,3);finder(size-4,3);finder(3,size-4);
    const ap=[];if(v>1){const n=Math.floor(v/7)+2,st=v===32?26:Math.ceil((v*4+4)/(n*2-2))*2;ap.push(6);for(let p=size-7;ap.length<n;p-=st)ap.splice(1,0,p)}
    ap.forEach((cx,i)=>ap.forEach((cy,j)=>{if((i===0&&j===0)||(i===0&&j===ap.length-1)||(i===ap.length-1&&j===0))return;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)setF(cx+dx,cy+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1)}));
    const fmt=m=>{const d=(0<<3)|m;let r=d;for(let i=0;i<10;i++)r=(r<<1)^((r>>>9)*0x537);const b=((d<<10)|r)^0x5412;
      for(let i=0;i<=5;i++)setF(8,i,bit(b,i));setF(8,7,bit(b,6));setF(8,8,bit(b,7));setF(7,8,bit(b,8));
      for(let i=9;i<15;i++)setF(14-i,8,bit(b,i));for(let i=0;i<8;i++)setF(size-1-i,8,bit(b,i));
      for(let i=8;i<15;i++)setF(8,size-15+i,bit(b,i));setF(8,size-8,true)};
    fmt(0);
    if(v>=7){let r=v;for(let i=0;i<12;i++)r=(r<<1)^((r>>>11)*0x1F25);const b=(v<<12)|r;for(let i=0;i<18;i++){const c=bit(b,i),a=size-11+i%3,q=Math.floor(i/3);setF(a,q,c);setF(q,a,c)}}
    let i=0;for(let right=size-1;right>=1;right-=2){if(right===6)right=5;for(let vert=0;vert<size;vert++)for(let j=0;j<2;j++){const x=right-j,y=((right+1)&2)===0?size-1-vert:vert;if(!fn[y][x]&&i<all.length*8){mod[y][x]=bit(all[i>>>3],7-(i&7));i++}}}
    const MK=[(x,y)=>(x+y)%2===0,(x,y)=>y%2===0,(x,y)=>x%3===0,(x,y)=>(x+y)%3===0,(x,y)=>(Math.floor(x/3)+Math.floor(y/2))%2===0,(x,y)=>x*y%2+x*y%3===0,(x,y)=>(x*y%2+x*y%3)%2===0,(x,y)=>((x+y)%2+x*y%3)%2===0];
    const apply=m=>{for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(!fn[y][x]&&MK[m](x,y))mod[y][x]=!mod[y][x]};
    const pen=()=>{let p=0;
      for(let k=0;k<2;k++)for(let a=0;a<size;a++){let run=1;for(let b=1;b<size;b++){const c=k?mod[b][a]:mod[a][b],d=k?mod[b-1][a]:mod[a][b-1];if(c===d){run++;if(run===5)p+=3;else if(run>5)p++}else run=1}}
      for(let y=0;y<size-1;y++)for(let x=0;x<size-1;x++){const c=mod[y][x];if(c===mod[y][x+1]&&c===mod[y+1][x]&&c===mod[y+1][x+1])p+=3}
      const pat=[1,0,1,1,1,0,1],at=(x,y,k)=>k?(y<size&&x<size?(mod[x][y]?1:0):0):(mod[y][x]?1:0);
      for(let k=0;k<2;k++)for(let a=0;a<size;a++)for(let b=0;b+10<size;b++){let m1=true,m2=true;for(let t=0;t<7;t++){const c=k?(mod[b+t][a]?1:0):(mod[a][b+t]?1:0);if(c!==pat[t])m1=false;if(c!==pat[6-t])m2=false}
        if(!m1&&!m2)continue;const lt=o=>{if(b+o<0||b+o>=size)return true;return !(k?mod[b+o][a]:mod[a][b+o])};
        if((m1&&lt(-1)&&lt(-2)&&lt(-3)&&lt(-4))||(m2&&lt(7)&&lt(8)&&lt(9)&&lt(10)))p+=40}
      let dark=0;mod.forEach(r=>r.forEach(c=>{if(c)dark++}));p+=Math.floor(Math.abs(dark*20-size*size*10)/(size*size))*10;return p};
    let best=0,bp=1e9;for(let m=0;m<8;m++){apply(m);fmt(m);const p=pen();if(p<bp){bp=p;best=m}apply(m)}
    apply(best);fmt(best);return mod;
  };
})();
/* draw a QR as a PNG data URL (canvas) - returns '' when the text is empty or too long */
function qrPng(text,scale){text=String(text||'');if(!text||text.length>1800)return '';const m=qrMatrix(text);if(!m)return '';const s=scale||8,b=4,n=m.length,c=document.createElement('canvas');c.width=c.height=(n+b*2)*s;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.fillStyle='#000';m.forEach((row,y)=>row.forEach((d,i)=>{if(d)x.fillRect((i+b)*s,(y+b)*s,s,s)}));return c.toDataURL('image/png')}

const isImg=c=>!!fixImg(c),isLnk=c=>/^https?:\/\/\S+$/.test((c||'').trim());
const lnkBtn=c=>'';   // config links: NO "open link" button (a cloud link with 1 import would be used up by a click) - the customer only copies it
const qrImg=c=>'<img class="qr" alt="eSIM QR code" src="'+esc(fixImg(c)||c)+'">';
const isEs=m=>m.kind==='esim'||m.net==='eSIM';
function esimParts(c){c=String(c||'').trim();let d={};
  if(c[0]==='{'){try{d=JSON.parse(c)||{}}catch(e){}}else if(isImg(c))d={qr:c};else if(/^https?:\/\/\S+$/i.test(c))d={link:c};else if(c)d={code:c};
  const qr=fixImg(d.qr),link=/^https?:\/\/\S+$/i.test(d.link||'')?d.link:'',code=String(d.code||''),re=/LPA:1\$([^$\s&"'<>]+)\$([^$\s&"'<>]*)(\$[^\s&"'<>]*)?/i;
  const dec=t=>{try{return decodeURIComponent(t)}catch(e){return t}},mc=dec(code).match(re),ml=dec(link).match(re),m=mc||ml;
  const smdp=String(d.smdp||'')||(m?m[1]:''),act=mc?mc[2]:(code||(ml?ml[2]:'')),lpa=m?m[0]:'',q=lpa||((smdp&&act&&!/\s/.test(act))?'LPA:1$'+smdp+'$'+act:'');
  return {qr,link,lpa,smdp,act,q}}   // q = the text a QR code must carry when the admin stored a code / link instead of a picture
const esRow=(l,v)=>v?'<div class="esr"><small>'+esc(l)+'</small><code>'+esc(v)+'</code><button class="btn btn-ghost sm" data-v="'+esc(v)+'" data-do="copyV"><i class="fa-regular fa-copy"></i> Nakili</button></div>':'';
function esimBox(c){const p=esimParts(c);let img=p.qr;if(!img&&p.q){try{img=qrPng(p.q,8)}catch(e){img=''}}   // no picture stored -> make the QR code from the LPA / activation text
  return '<div class="esb">'+(img?qrImg(img)+'<div class="esa"><a class="btn btn-ghost sm" download="visibleTech-eSIM-QR.png" href="'+esc(img)+'"><i class="fa-solid fa-file-arrow-down"></i> Pakua QR</a></div>':'')
  +(p.link?'<div class="esa"><a class="btn btn-pri sm" href="'+esc(p.link)+'" target="_blank" rel="noopener"><i class="fa-solid fa-up-right-from-square"></i> Fungua link ya eSIM</a></div>'+esRow('Link ya eSIM',p.link):'')
  +esRow('Activation code (LPA)',p.lpa)+esRow('SM-DP+ Address',p.smdp)+esRow('Activation Code',p.act)+'</div>'}
function drawEsimMine(){const w=$('esim-mine-wrap'),el=$('esim-mine');if(!w)return;const L=MINE.filter(isEs);w.classList.toggle('hidden',!L.length);
  el.innerHTML=L.map(m=>'<div class="cfgc glass"><div class="t"><div><b>'+esc(m.package)+'</b><small>'+esc(m.t)+' · '+money(m.price)+'</small></div><i class="fa-solid fa-circle-check ok"></i></div>'+esimBox(m.config)+cfgVid(m)+'<div class="two"><button class="btn btn-ghost sm btn-del" data-do="delTok:'+esc(m.token)+'"><i class="fa-regular fa-trash-can"></i> Futa</button></div></div>').join('')}
const cfgBox=c=>isImg(c)?qrImg(c):isFile(c)?fileBox(c):'<pre class="code2">'+esc(c)+'</pre>'+lnkBtn(c);
function showCfg(){let iv=currentIv||'';if(pending&&pending.offerId){const x=(SITE.offers||[]).find(z=>String(z.id)===String(pending.offerId));if(x&&x.video)iv=x.video}
  $('vid-imp').innerHTML=vl(iv,(pending&&pending.esim)?'Angalia video kuona namna ya kuinstall eSIM':'Angalia video kuona namna ya kuimport config');const fd=$('final-desc');if(fd){fd.textContent=currentDescr?'📝 '+currentDescr:'';fd.classList.toggle('hidden',!currentDescr)}const es=!!(pending&&pending.esim);$('final-config-uri').innerHTML=es?esimBox(currentConfig):isImg(currentConfig)?qrImg(currentConfig):isFile(currentConfig)?fileBox(currentConfig):esc(currentConfig)+lnkBtn(currentConfig);$('payment-step-success').classList.toggle('isimg',es||isImg(currentConfig))}
function showPayStep(s){['1','loading','success','failed','id'].forEach(x=>$('payment-step-'+x).classList.toggle('hidden',x!==s))}
function closePay(){$('payment-modal').classList.add('hidden');if(pollTimer){clearInterval(pollTimer);pollTimer=null}}
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeMenu();document.querySelectorAll('.modal').forEach(m=>m.classList.add('hidden'))}});
$('checkout-phone').addEventListener('input',function(){this.value=this.value.replace(/\D/g,'').substring(0,12)});
function normPhone(raw){let p=String(raw||'').replace(/\D/g,'');if(p.startsWith('255')&&p.length===12)p='0'+p.substring(3);if(p.length===9)p='0'+p;return p}
async function startPayment(){
  if(!pending)return;let phone='';
  if(!pending.free){phone=normPhone($('checkout-phone').value);
    if(phone.length!==10||!phone.startsWith('0')){showToast('Weka namba sahihi yenye tarakimu 10.');return}}
  const fr=pending.price===0;$('ld-t').textContent=fr?'Inaandaa config yako...':'Inatuma ombi la malipo...';$('ld-p').textContent=fr?'Subiri kidogo.':'Angalia simu yako sasa na weka PIN ili kukamilisha malipo.';
  showPayStep('loading');
  try{
    const d=await api('/api/buy-direct',{offer_id:pending.offerId||'',member_id:pending.memberId||'',speed_type:pending.speedType||'',duration:pending.duration||'',coupon:pending.coupon||'',phone:phone,provider:((document.querySelector('input[name=payment_provider]:checked')||{}).value||'')});
    if(d.status==='success'){
      if(d.free&&d.need_id){showIdStep(d.token,d);showToast('Weka ID yako ili upate config.');afterBuy()}
      else if(d.free){currentConfig=d.config||'';currentDescr=d.descr||'';currentIv=d.iv||'';okTexts(pending.price===0);showCfg();showPayStep('success');showToast('Config yako iko tayari!');afterBuy()}
      else startPolling(d.access_token);
    }else showFailed(d.message||d.error||'Kuna hitilafu. Jaribu tena.');
  }catch(e){if(e!==0)showFailed('Tatizo la network. Jaribu tena.')}
}
let idTok='';
function okTexts(free){if(pending&&pending.memberId){$('ok-title').textContent='Karibu Premium! 👑';$('ok-text').textContent='Premium yako imewashwa. Vifurushi na ofa za Premium sasa zimefunguka.';return}if(pending&&pending.esim){$('ok-title').textContent='Malipo yamefanikiwa!';$('ok-text').textContent='eSIM yako iko tayari. Pia imehifadhiwa ndani ya ukurasa wa eSIM, sehemu ya “eSIM Zangu”.';return}$('ok-title').textContent=free?'Config yako iko tayari!':'Malipo yamefanikiwa!';$('ok-text').textContent=free?'Imehifadhiwa ndani ya “Config Zangu”. Unaweza kuinakili au kuipakua.':'Asante kwa kuiamini visibleTech. Config yako pia imehifadhiwa ndani ya “Config Zangu”.'}
function showIdStep(token,i){idTok=token;$('vid-hw').innerHTML=vl(i.hv,'Angalia video kuona namna ya kupata '+i.idn+' ya '+i.app);$('id-label').textContent='Weka '+i.idn+' ya '+i.app;$('id-help').textContent=(SITE.premium&&SITE.premium.active)?'👑 Premium: unauza upya? Weka ID ya mteja wako hapa, kisha mtumie file lake kwa bei yako ya faida.':'';$('id-input').value='';$('id-msg').textContent='';showPayStep('id')}
const MK=[['Inakagua ID yako...','Subiri kidogo.'],['Inatengeneza config yako...','Inaunganisha na server.'],['Inaweka mipangilio...','Karibu tunamaliza.'],['Inakamilisha...','Config yako iko njiani.']];
function makeWait(cb,secs){const t0=Date.now(),tot=Math.max(1,secs||15)*1000;return new Promise(ok=>{let t=null;const tick=()=>{const el=Date.now()-t0;if(el>=tot){clearInterval(t);ok();return}cb([MK[Math.min(MK.length-1,Math.floor(el/tot*MK.length))][0],MK[Math.min(MK.length-1,Math.floor(el/tot*MK.length))][1]+' ('+Math.ceil((tot-el)/1000)+'s)'])};t=setInterval(tick,500);tick()})}   // ~15 seconds of "making your config": the SERVER also holds the config back until the time is up
async function hwFinish(token){for(let k=0;k<6;k++){const d=await api('/api/order/hwid',{token:token,finish:1});if(d.status==='success')return d;if(d.status==='making'){await new Promise(r=>setTimeout(r,Math.max(1,d.wait||1)*1000+300));continue}return d}return{status:'error',message:'Config bado inatengenezwa. Angalia \"Config Zangu\" baada ya muda mfupi.'}}
let hwBusy=false;
async function sendHwid(){const v=$('id-input').value.trim(),m=$('id-msg');m.className='cpm no';if(!v){m.textContent='Weka ID kwanza.';return}
  if(hwBusy)return;hwBusy=true;m.textContent='';
  try{const d=await api('/api/order/hwid',{token:idTok,hwid:v});
    if(d.status!=='making'&&d.status!=='success'){m.textContent=d.message||d.error||'ID si sahihi.';return}
    showPayStep('loading');if(d.status==='making')await makeWait(x=>{$('ld-t').textContent=x[0];$('ld-p').textContent=x[1]},d.wait||15);
    const r=d.status==='success'?d:await hwFinish(idTok);
    if(r.status!=='success'){showFailed(r.message||r.error||'Imeshindikana. Jaribu tena.');loadMine();return}
    currentConfig=r.config||'';currentDescr=r.descr||'';currentIv=r.iv||'';okTexts(!!(pending&&pending.free));showCfg();showPayStep('success');showToast('Config yako iko tayari!');afterBuy()
  }finally{hwBusy=false}}
async function mineHwid(i){const m=MINE[i],v=$('mid'+i).value.trim(),el=$('mmsg'+i);el.className='cpm no';if(!v){el.textContent='Weka ID kwanza.';return}
  if(hwBusy)return;hwBusy=true;
  try{const d=await api('/api/order/hwid',{token:m.token,hwid:v});
    if(d.status!=='making'&&d.status!=='success'){el.textContent=d.message||d.error||'ID si sahihi.';return}
    const card=el.closest('.cfgc');if(card)card.innerHTML='<div class="center" style="padding:18px 6px"><div class="spin"></div><h4 id="mk-t'+i+'"></h4><p id="mk-p'+i+'" class="hint"></p></div>';
    if(d.status==='making')await makeWait(x=>{const t=$('mk-t'+i),p=$('mk-p'+i);if(t)t.textContent=x[0];if(p)p.textContent=x[1]},d.wait||15);
    const r=d.status==='success'?d:await hwFinish(m.token);
    if(r.status!=='success'){showToast(r.message||r.error||'Imeshindikana. Jaribu tena.');loadMine();return}
    showToast('Config yako iko tayari!');loadMine();loadNotifs()
  }finally{hwBusy=false}}
function afterBuy(){loadMine();loadNotifs();loadSite()}
function startPolling(token){
  let n=0;pollTimer=setInterval(async()=>{
    if(++n>75){clearInterval(pollTimer);pollTimer=null;showFailed('Muda umeisha. Kama ulilipa, angalia "Config Zangu" na Notification zako.');loadNotifs();return}
    try{const d=await api('/api/order/status/'+encodeURIComponent(token));
      if(d.payment_status==='success'){clearInterval(pollTimer);pollTimer=null;currentConfig=d.config||'';currentDescr=d.descr||'';currentIv=d.iv||'';okTexts(false);showCfg();showPayStep('success');showToast('Malipo yamefanikiwa!');afterBuy()}
      else if(d.payment_status==='need_id'){clearInterval(pollTimer);pollTimer=null;showIdStep(token,d);showToast('Malipo yamefanikiwa! Weka ID yako.');afterBuy()}
      else if(d.payment_status==='failed'){clearInterval(pollTimer);pollTimer=null;showFailed('Malipo yameshindikana. Hakuna pesa iliyokatwa. Jaribu tena.');loadNotifs()}
      else if(d.payment_status==='no_stock'){clearInterval(pollTimer);pollTimer=null;showFailed('Malipo yamepokelewa lakini config zimeisha. Wasiliana nasi kurejeshewa pesa.');loadNotifs()}
    }catch(e){}
  },4000);
}
function showFailed(m){$('fail-message').textContent=m;showPayStep('failed')}
const NI={paid:'fa-circle-check',issue:'fa-triangle-exclamation',pending:'fa-hourglass-half',info:'fa-bullhorn'};
function setBadge(n){UNREAD=n;const b=$('bell-n');b.textContent=n>99?'99+':n;b.classList.toggle('hidden',!n);const m=$('menu-nt-n');m.textContent=n>99?'99+':n;m.classList.toggle('hidden',!n)}
async function loadNotifs(){
  const d=await api('/api/notifications');if(!d._ok)return;NOTIF=d.items||[];setBadge(d.unread||0);
  if(curPage()==='notifs')drawNotifs();
}
function fsz(b){return b>=1048576?(b/1048576).toFixed(1)+' MB':Math.max(1,Math.round(b/1024))+' KB'}
function ntFiles(fl){if(!fl||!fl.length)return '';return '<div class="ntf">'+fl.map(f=>{const u='/api/notif-file/'+f.id;return f.img?'<a href="'+u+'" target="_blank" rel="noopener"><img src="'+u+'" alt="'+esc(f.name)+'" loading="lazy"></a><a class="fl" href="'+u+'" download="'+esc(f.name)+'"><i class="fa-solid fa-file-arrow-down"></i> '+esc(f.name)+' · '+fsz(f.size)+'</a>':'<a class="fl" href="'+u+'" download="'+esc(f.name)+'"><i class="fa-solid fa-file-arrow-down"></i> '+esc(f.name)+' · '+fsz(f.size)+'</a>'}).join('')+'</div>'}
function drawNotifs(){
  $('nt-clear').classList.toggle('hidden',!NOTIF.length);$('nt-count').textContent=NOTIF.length?NOTIF.length+' notification':'';
  $('nt-list').innerHTML=NOTIF.length?NOTIF.map(n=>'<div class="nt '+esc(n.kind)+(n.read?'':' un')+'"><div class="ni"><i class="fa-solid '+(NI[n.kind]||NI.info)+'"></i></div><div style="flex:1;min-width:0"><b>'+esc(n.title)+'</b>'+(n.body?'<p>'+esc(n.body)+'</p>':'')+ntFiles(n.files)+'<small>'+esc(n.t)+'</small></div><button class="x del" data-do="delNotif:'+n.id+'" aria-label="Futa arifa"><i class="fa-regular fa-trash-can"></i></button></div>').join(''):'<p class="mute" style="text-align:center;padding:20px">Hakuna arifa bado.</p>';
}
async function openNotifsPage(){
  await loadNotifs();
  if(UNREAD>0){await api('/api/notifications/read',{all:1});setBadge(0)}
}
async function delNotif(id){const d=await api('/api/notifications/delete',{id});if(d._ok){NOTIF=NOTIF.filter(n=>n.id!==id);drawNotifs();setBadge(NOTIF.filter(n=>!n.read).length)}}
async function delAllNotifs(){if(!NOTIF.length||!confirm('Futa notification zote?'))return;const d=await api('/api/notifications/delete',{all:1});if(d._ok){NOTIF=[];drawNotifs();setBadge(0)}}
const ST={success:'Imekamilika',pending:'Inasubiri malipo',failed:'Imeshindikana',no_stock:'Zimeisha'};
async function openAcct(){
  $('acct-id').textContent=ME.name||ME.email||'+'+ME.phone;$('acct-orders').textContent='...';{const p=SITE.premium||{};$('acct-prem').innerHTML=p.on?(p.active?'<div class="pm-acct">👑 Premium hadi '+esc(p.until)+' <a class="btn btn-gold sm" href="#/premium" data-do="hide:acct-modal">Ongeza muda</a></div>':'<a class="btn btn-gold" style="width:100%" href="#/premium" data-do="hide:acct-modal">👑 Pata Premium</a>'):''}$('acct-modal').classList.remove('hidden');
  const d=await api('/api/my-orders');
  $('acct-orders').innerHTML=(d.orders||[]).map(o=>'<div class="ord"><div>'+esc(o.package)+'<small>'+esc(o.t)+' · '+money(o.price)+' · '+(ST[o.status]||esc(o.status))+'</small></div>'+(o.status==='success'&&!o.hidden?'<a href="#/configs" data-do="hide:acct-modal">Config Zangu</a>':'')+'</div>').join('')||'<p class="mute">Bado huna oda yoyote.</p>';
}
async function chPw(){const m=$('pw-msg');const d=await api('/api/auth/password',{old:$('pw-old').value,new:$('pw-new').value});m.className='cpm '+(d._ok?'ok':'no');m.textContent=d._ok?'Nenosiri limebadilishwa.':(d.error||'Kuna hitilafu.');if(d._ok){$('pw-old').value='';$('pw-new').value=''}}
async function doLogout(){try{await api('/api/auth/logout',{})}catch(e){}location.reload()}
(async()=>{
  const m=await api('/api/me');if(!m.user){location.reload();return}
  ME=m.user;const nm=(ME.name||ME.email||'').split(' ')[0].split('@')[0].slice(0,14);
  $('acct-btn').innerHTML='<i class="fa-regular fa-user"></i> '+esc(nm||'Akaunti');$('hello').textContent=nm?'· Karibu, '+nm:'';
  reveal();await loadSite(true);await loadMine();loadNotifs();route();
  setInterval(loadNotifs,30000);setInterval(()=>loadSite(false),20000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){loadSite(false);loadMine()}});
})();
(function(){
 if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
 const bar=$('pwa-bar'),mi=$('pwa-menu'),K='vs_pwa_x';let ev=null;
 const ls=f=>{try{return f(localStorage)}catch(e){return null}};
 const standalone=()=>['standalone','fullscreen','minimal-ui'].some(m=>matchMedia('(display-mode: '+m+')').matches)||navigator.standalone===true;
 const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 ls(l=>l.removeItem('vs_pwa_ok'));
 // Inside the installed app: nothing about installing is ever shown.
 if(standalone()){document.documentElement.classList.add('is-app');bar.remove();mi.remove();return}
 // In the browser (after login): menu item always, banner unless closed in the last 3 days.
 const snoozed=()=>{const t=+ls(l=>l.getItem(K))||0;return t&&Date.now()-t<3*864e5};
 const hideAll=()=>{bar.classList.add('hidden');mi.classList.add('hidden')};
 const showBar=()=>{if(!snoozed())setTimeout(()=>{if(!standalone())bar.classList.remove('hidden')},1200)};
 mi.classList.remove('hidden');
 const steps=()=>ios
  ?'1. Gusa kitufe cha <b>Share</b> (mraba wenye mshale wa juu) chini ya Safari.<br>2. Chagua <b>Add to Home Screen</b>.<br>3. Gusa <b>Add</b>. Jina litakuwa <b>Visible Tech</b>.'
  :'1. Fungua menyu ya browser yako (<b>⋮</b> au <b>⋯</b>).<br>2. Chagua <b>Install app</b> au <b>Add to Home screen</b>.<br>3. Thibitisha. Jina litakuwa <b>Visible Tech</b>.';
 const install=async()=>{
  if(ev){const e=ev;ev=null;e.prompt();try{const r=await e.userChoice;if(r.outcome!=='accepted')ls(l=>l.setItem(K,String(Date.now())))}catch(x){}return}
  $('pwa-steps').innerHTML=steps();$('pwa-modal').classList.remove('hidden')};
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();ev=e;showBar()});
 window.addEventListener('appinstalled',()=>{ev=null;hideAll();showToast('Visible Tech imewekwa!')});
 const mq=matchMedia('(display-mode: standalone)');if(mq.addEventListener)mq.addEventListener('change',e=>{if(e.matches)hideAll()});
 if(ios)showBar();
 $('pwa-x').onclick=()=>{bar.classList.add('hidden');ls(l=>l.setItem(K,String(Date.now())))};
 $('pwa-go').onclick=()=>{bar.classList.add('hidden');install()};
 mi.onclick=()=>{closeMenu();install()};
})();
async function sendDM(){const t=$('dm-text').value.trim(),m=$('dm-msg'),b=$('dm-btn');m.className='cpm no';if(t.length<2){m.textContent='Andika ujumbe wako kwanza.';return}
  b.disabled=true;try{const d=await api('/api/msg/send',{body:t});if(d._ok){$('dm-text').value='';m.className='cpm ok';m.textContent='✅ Ujumbe umetumwa. Utajibiwa kupitia notification.';showToast('Ujumbe umetumwa!')}else m.textContent=d.error||'Imeshindikana. Jaribu tena.'}catch(e){}b.disabled=false}
