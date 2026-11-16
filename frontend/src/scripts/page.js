/* Public page routing and a lightweight, truthful home preview. */
(()=>{
 'use strict';
 const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
 const home=CduData.home||{},reduced=matchMedia('(prefers-reduced-motion:reduce)');
 let page=null,pageAnimation=null,paused=reduced.matches,homeKind='deadline',homeRows=[],homeLoadedAt=0,homeLoading=null,batchIndex=0;
 const now=()=>Date.now();
 const queryLink=(entry,compare=false)=>{const u=new URL(location.href);u.search='';u.searchParams.set('q',entry.title);if(!compare&&entry.selected_source_url)u.searchParams.set('edition',entry.selected_source_url);u.hash=compare?'compare':'all';return u.href};
 const date=(raw,precision)=>{if(precision==='day')return String(raw).slice(0,10).replaceAll('-','.');return new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(raw))};
 document.addEventListener('keydown',()=>document.documentElement.dataset.inputMethod='keyboard',true);
 document.addEventListener('pointerdown',()=>document.documentElement.dataset.inputMethod='pointer',true);
 document.querySelector('.home-search').addEventListener('submit',e=>{e.preventDefault();const q=document.getElementById('home-query').value.trim();if(!q){document.getElementById('home-query').focus();return}const u=new URL(location.href);u.search='';u.searchParams.set('q',q);u.hash='all';location.href=u.href});
 const guideCards=document.querySelector('.home-life-cards');
 for(const [i,g] of (home.guides||[]).slice(0,3).entries()){const li=make('li'),a=make('a');a.href='#guide/'+encodeURIComponent(g.id);const text=make('span');text.append(make('strong',g.title),make('small',g.subtitle||'查看操作步骤'));a.append(make('span',String(i+1).padStart(2,'0'),'hl-no'),text,make('span','↗','hl-go'));li.append(a);guideCards.append(li)}
 {const li=make('li'),a=make('a');a.href='#services';const text=make('span');text.append(make('strong','找部门、查电话'),make('small','校园电话与常用官方入口'));a.append(make('span','04','hl-no'),text,make('span','↗','hl-go'));li.append(a);guideCards.append(li)}
 for(const [category,label] of Object.entries({technology:'科技竞赛',creative:'文化创作',sports:'运动健身',practice:'社会实践',exchange:'国际交流'})){const a=make('a',label);a.href='?category='+category+'#all';document.getElementById('home-categories').append(a)}
 function paintTickets(){const host=document.getElementById('hero-activities');host.replaceChildren();const slice=homeRows.slice(batchIndex,batchIndex+2);if(!slice.length)host.append(make('p','近期暂未收录匹配节点。可到历年资料里看看。','hero-preview-empty'));for(const e of slice){const a=make('a',undefined,'hero-ticket');a.href=queryLink(e);const meta=make('div',undefined,'ticket-meta');meta.append(make('span',e.category_label),make('span','↗'));a.append(meta,make('strong',e.title),make('small',e.opportunity.label+' · '+date(e.opportunity.date,e.opportunity.precision)));host.append(a)}document.getElementById('swap-activities').disabled=homeRows.length<=2}
 function paintRecent(data){
  homeRows=data.results||[];batchIndex=0;paintTickets();const host=document.getElementById('home-picks');host.replaceChildren();
  document.getElementById('home-recent-count').textContent='未来30天已收录 '+data.count+' 个'+(homeKind==='event'?'活动开始':'报名 / 提交截止')+'节点。';
  if(!homeRows.length){const box=make('div',undefined,'home-preview-empty');box.append(make('p','暂未收录这个范围内的节点，未收录不代表没有活动。'));const a=make('a','查看全部资料 ↗');a.href='#all';box.append(a);host.append(box)}
  for(const e of homeRows){const a=make('a',undefined,'home-recent-row');a.href=queryLink(e);const copy=make('div');copy.append(make('span',e.category_label+' · '+e.opportunity.status_label,'home-recent-meta'),make('h3',e.title),make('p',e.versions?.[0]?.audience||'参与对象请看详情'));const timing=make('div',undefined,'home-recent-date');timing.append(make('span',e.opportunity.label),make('strong',date(e.opportunity.date,e.opportunity.precision)));a.append(copy,timing);host.append(a)}
  const e=data.comparison;if(e){const years=[...new Set(e.versions.map(v=>v.year).filter(Boolean))].sort((a,b)=>b-a).slice(0,2).reverse();const preview=document.getElementById('home-history-preview');preview.replaceChildren(make('p',e.title,'home-history-title'));const yearLine=make('div',undefined,'history-years');yearLine.append(make('span',String(years[0])),make('span','→'),make('span',String(years[1])));preview.append(yearLine,make('p','已收录这两年的通知，可比较对象、时间、材料与报名方式。'),make('p','历史供参考，不代表本届仍按相同规则举办。','history-caution'));document.getElementById('home-compare-link').href=queryLink(e,true)}
 }
 async function loadHome(force=false){if(homeLoading)return homeLoading;if(!force&&now()-homeLoadedAt<60000)return;
  const requested=homeKind;document.getElementById('home-recent-count').textContent='正在读取近期节点…';
  homeLoading=CduApi.recentPreview(requested).then(data=>{if(requested===homeKind){paintRecent(data);homeLoadedAt=now()}}).catch(()=>{document.getElementById('hero-activities').replaceChildren(make('p','近期预览暂时没有加载成功，请稍后重试。','hero-preview-empty'));document.getElementById('swap-activities').disabled=true;const host=document.getElementById('home-picks');host.replaceChildren(make('p','近期信息暂时没有加载成功。'));const retry=make('button','重试','home-button');retry.type='button';retry.onclick=()=>loadHome(true);host.append(retry);document.getElementById('home-recent-count').textContent='加载未完成，不代表没有活动。'}).finally(()=>{homeLoading=null;if(requested!==homeKind)loadHome(true)});return homeLoading;
 }
 document.querySelectorAll('[data-home-kind]').forEach(b=>b.addEventListener('click',()=>{homeKind=b.dataset.homeKind;document.querySelectorAll('[data-home-kind]').forEach(n=>n.setAttribute('aria-pressed',String(n===b)));loadHome(true)}));
 document.getElementById('swap-activities').addEventListener('click',()=>{batchIndex=batchIndex===0?2:0;paintTickets();document.getElementById('swap-status').textContent='已切换活动预览。'});
 const toggle=document.getElementById('motion-toggle');function motion(){document.body.classList.toggle('home-paused',paused);toggle.disabled=reduced.matches;toggle.removeAttribute('aria-pressed');toggle.textContent=reduced.matches?'已减少动态效果':paused?'开启动效':'暂停动效'}toggle.addEventListener('click',()=>{paused=!paused;motion()});reduced.addEventListener('change',e=>{paused=e.matches;motion()});motion();
 document.addEventListener('visibilitychange',()=>document.body.classList.toggle('page-backgrounded',document.hidden));
 const count=document.getElementById('about-count');if(count)count.textContent=String(home.counts?.cards||0);const guides=document.getElementById('about-guide-count');if(guides)guides.textContent=String(home.counts?.guides||0);
 function show(view){
  const next=['home','about','calendar','guides'].includes(view)?view:'query';
  for(const [id,name] of Object.entries({landing:'home','query-page':'query',about:'about','calendar-page':'calendar','guides-page':'guides'}))document.getElementById(id).hidden=next!==name;
  document.body.dataset.page=next;document.dispatchEvent(new Event('cdu:view'));
  document.getElementById('query-heading-title').textContent='活动探索';document.querySelectorAll('.global-nav a').forEach(a=>a.dataset.page===next?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  document.title='成大早知道 · '+({home:'校园生活与活动指南',query:'活动探索',about:'关于这个项目',calendar:'活动日历',guides:'校园指南'}[next]);
  if(page!==null&&page!==next){pageAnimation?.cancel();window.scrollTo({top:0,behavior:'instant'});const surface=document.getElementById({home:'landing',query:'query-page',about:'about',calendar:'calendar-page',guides:'guides-page'}[next]);if(!reduced.matches&&surface.animate)pageAnimation=surface.animate([{opacity:.65,transform:'translateY(10px)'},{opacity:1,transform:'translateY(0)'}],{duration:360,easing:'cubic-bezier(.22,1,.36,1)'})}page=next;if(next==='home')loadHome();
 }
 document.querySelectorAll('[data-copy]').forEach(button=>button.addEventListener('click',async()=>{

 const text=button.dataset.copy,status=document.getElementById('copy-status');let copied=false;

 try{await navigator.clipboard.writeText(text);copied=true}catch{

 const input=document.createElement('textarea');input.value=text;input.setAttribute('aria-label','待复制内容');input.style.cssText='position:fixed;top:0;left:0;opacity:0';document.body.append(input);input.select();try{copied=document.execCommand('copy')}catch{}input.remove();button.focus();

 }

 status.textContent=copied?'已复制'+button.dataset.copyLabel+'：'+text+(button.dataset.copyLabel==='公众号名称'?'，可在微信搜索。':''):'未能自动复制，请手动复制：'+text;

 }));

 document.querySelectorAll('a[href="#calendar"]').forEach(a=>a.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;e.preventDefault();const u=new URL(location.href);u.search='';u.hash='calendar';location.href=u.href}));
 window.SitePages={show};
})();
