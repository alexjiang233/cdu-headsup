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
