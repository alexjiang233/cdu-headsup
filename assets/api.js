/* Pure recent-node rules. Bundled before both API implementations. */
(function(root){
 'use strict';
 const zone=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
 const labels={registration:'报名',submission:'作品提交',combined:'报名及作品提交'};
 const day=raw=>{const s=String(raw||'').slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return '';const d=new Date(s+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s?s:''};
 function node(v,kind,now=Date.now()){
  if(v.conflict)return null;
  const today=zone.format(new Date(now)).slice(0,10),limit=new Date(Date.parse(today+'T00:00:00Z')+30*86400000).toISOString().slice(0,10);
  let end=null,endDay='';
  if(v.deadline_status==='confirmed'&&v.deadline){
   const raw=String(v.deadline),parsed=Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/.test(raw)?raw:raw+(raw.includes('T')?'+08:00':'T23:59:59+08:00'));
   if(Number.isFinite(parsed)){end=parsed;endDay=zone.format(new Date(parsed)).slice(0,10);if(v.deadline_precision==='day')end=Date.parse(endDay+'T23:59:59.999+08:00')}
  }
  const stamp=end===null?'':zone.format(new Date(end)).replace(' ','T')+'+08:00';
  if(kind==='deadline'){
   const label=labels[v.deadline_kind];if(!label||end===null||end<now||endDay<today||endDay>=limit)return null;
   const windows=(v.registration_windows||[]).filter(w=>w&&day(w.start)&&day(w.end)&&day(w.start)<=day(w.end));
   let status='before_deadline',text=label+'截止未到';
   if(windows.length){if(windows.some(w=>day(w.start)<=today&&today<=day(w.end))){status='open';text=label+'中'}else if(windows.some(w=>day(w.start)>today)){status='not_open';text=label+'尚未开始'}else return null}
   return {kind,date:stamp,precision:v.deadline_precision||null,label:label+'截止',status,status_label:text,sort_at:stamp};
  }
  if(kind==='event'){
   const start=v.stage_status==='confirmed'?day(v.stage_start):'';if(!start||start<today||start>=limit)return null;
   let text=start===today?'今日开展':'即将开展';if(labels[v.deadline_kind]&&end!==null&&end<now)text+=' · '+labels[v.deadline_kind]+'已截止';
   return {kind,date:start,precision:'day',label:'活动开始',status:start===today?'today':'upcoming',status_label:text,sort_at:start};
  }
  return null;
 }
 const api={node};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.CduOpportunity=api;
})(typeof globalThis!=='undefined'?globalThis:this);

/* 统一数据访问层：所有页面只通过这里取数，不再依赖内嵌全量目录。 */
/* 兼容层：公开投影已由后端完成，前端只保留同名的空实现。 */
window.CduProjection = window.CduProjection || {
  apply: (catalog) => catalog,
  collegeOutOfFeatured: () => false,
};

window.CduApi = (() => {
  'use strict';
  const BASE = '/api/v1/';
  const listeners = new Set();

  async function request(path, options) {
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 15000);
    try {
    const response = await fetch(BASE + path, Object.assign({ headers: { Accept: 'application/json' }, signal:controller.signal }, options));
    if (!response.ok) {
      const error = new Error('HTTP ' + response.status);
      error.status = response.status;
      try { error.detail = (await response.json()).detail; } catch (_) { /* 非 JSON 错误体 */ }
      throw error;
    }
    return await response.json();
    } finally {clearTimeout(timer);}
  }

  const state = { meta: null, taxonomies: null, home: null, ready: false, error: null };

  function catalogShell() {
    const tax = state.taxonomies || {};
    const levels = {};
    (tax.level || []).forEach((item) => { levels[item.code] = item.label; });
    const colleges = {};
    (tax.college || []).forEach((item) => { colleges[item.code] = item.label; });
    const categories = {};
    (tax.category || []).forEach((item) => { categories[item.code] = item.label; });
    return {
      schema_version: tax.schema_version || 'catalog-1',
      colleges: colleges,
      levels: levels,
      categories: categories,
      entries: [],
      coverage: tax.coverage || {},
      display_options: tax.display_options || {},
      policies: tax.policies || {},
      year_policy: (tax.policies || {}).year_policy || '',
      college_policy: (tax.policies || {}).college_policy || '',
      status_policy: (tax.policies || {}).status_policy || '',
    };
  }

  async function boot() {
    try {
      const [meta, taxonomies, home] = await Promise.all([
        request('meta/'), request('taxonomies/'), request('home/'),
      ]);
      state.meta = meta;
      state.taxonomies = taxonomies;
      state.home = home;
      state.ready = true;
      window.CduData = {
        meta: meta, taxonomies: taxonomies, home: home,
        catalog: catalogShell(),
        guides: home.guides || [],
        services: [],
      };
    } catch (error) {
      state.error = error;
      document.dispatchEvent(new CustomEvent('cdu:data-error', { detail: error }));
      throw error;
    }
    document.dispatchEvent(new Event('cdu:data-ready'));
    return state;
  }

  function activities(params) {
    const query = new URLSearchParams();
    Object.entries(params || {}).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '') return;
      query.set(key, value);
    });
    return request('activities/?' + query.toString());
  }

  async function recentPreview(kind = 'deadline') {
    const [recent, compare] = await Promise.all([
      activities({view:'opportunities',opportunity_kind:kind,page_size:4}),
      activities({view:'compare',page_size:1}).catch(()=>({results:[]})),
    ]);
    return {...recent, comparison:compare.results?.[0] || null};
  }

  function detail(id, noticeId) {
    const suffix = noticeId ? '?notice=' + encodeURIComponent(noticeId) : '';
    return request('activities/' + encodeURIComponent(id) + '/' + suffix);
  }

  function calendar(params) {
    const query = new URLSearchParams(params || {});
    return request('calendar/?' + query.toString());
  }

  function guides(params) {
    const query = new URLSearchParams(params || {});
    return request('guides/?' + query.toString());
  }

  function guide(id) { return request('guides/' + encodeURIComponent(id) + '/'); }

  function services(params) {
    const query = new URLSearchParams(params || {});
    return request('services/?' + query.toString());
  }

  function onReady(handler) {
    if (state.ready) { handler(state); return; }
    listeners.add(handler);
    document.addEventListener('cdu:data-ready', () => {
      listeners.forEach((fn) => fn(state));
      listeners.clear();
    }, { once: true });
  }

  // 启动：取到 meta/taxonomies/home 后再按顺序加载页面脚本（脚本内可同步读取 CduData）
  function loadScripts(list) {
    return Promise.all(list.map(src => new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.async = false; // 并行下载，仍按插入顺序执行。
      const timer = setTimeout(() => {script.remove();reject(new Error('脚本加载超时：' + src));}, 15000);
      script.onload = () => {clearTimeout(timer);resolve();};
      script.onerror = () => {clearTimeout(timer);reject(new Error('脚本加载失败：' + src));};
      document.body.append(script);
    })));
  }

  return { boot, request, activities, recentPreview, detail, calendar, guides, guide, services, onReady,
           loadScripts, state };
})();
