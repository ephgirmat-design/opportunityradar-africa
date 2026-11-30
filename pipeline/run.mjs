// Pilot pipeline: listing page -> candidate call pages -> extract -> deterministic checks -> published/held split.
// Writes only to out/ (uploaded as a workflow artifact). Never commits, never posts.
import{readFileSync,writeFileSync,mkdirSync}from'node:fs';import{extract}from'./extract.mjs';import{checkCandidate}from'./checks.mjs';
const UA='OpportunityRadarAfricaBot/0.1 (non-commercial; source check)';const today=new Date().toISOString().slice(0,10);
const PILOT=(process.env.PILOT||'iki,undp-ethiopia-publications,elrha,wellcome,enabel,adaptation-fund,gef-sgp,gcf,commonwealth-foundation,unwomen-procurement,afdb,wcva-wales-africa,sanofi-foundation,unodc-ngos,eeas-ethiopia').split(',');
const KEYWORDS=/(call|proposal|grant|funding|apply|tender|opportunit|fund)/i;const MAX_PAGES=Number(process.env.MAX_PAGES||12);
const strip=h=>h.replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
async function get(url){const c=new AbortController();const t=setTimeout(()=>c.abort(),20000);try{const r=await fetch(url,{headers:{'user-agent':UA},redirect:'follow',signal:c.signal});const html=r.ok?await r.text():'';if(process.env.DIAG)console.log('DIAG',url.slice(0,90),'status',r.status,'final',r.url.slice(0,80),'bytes',html.length,'anchors',(html.match(/<a\s/gi)||[]).length);return{ok:r.ok,url:r.url,html}}catch(e){if(process.env.DIAG)console.log('DIAG',url.slice(0,90),'error',String(e.cause?.code||e.message));return{ok:false,url,html:''}}finally{clearTimeout(t)}}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const reg=JSON.parse(readFileSync('data/sources-registry.json','utf8')).sources.filter(s=>PILOT.includes(s.id));
mkdirSync('out',{recursive:true});const published=[],held=[];
for(const s of reg){const seeds=s.seeds||[s.url];const pat=s.link_pattern?new RegExp(s.link_pattern):null;const kw=s.link_keywords===''?null:new RegExp(s.link_keywords||KEYWORDS.source,'i');
  let found=[];
  for(const seed of seeds){const list=await get(seed);if(!list.ok){held.push({source:s.id,url:seed,reason:'source_not_readable'});continue}
    for(const m of list.html.matchAll(/<a\s[^>]*href="([^"#]+)"[^>]*>([\s\S]*?)<\/a>/gi)){let u,t=strip(m[2]);try{u=new URL(m[1],list.url)}catch{continue}
      if(u.protocol!=='https:'||/\.(pdf|docx?|xlsx?|zip|jpg|png)$/i.test(u.pathname))continue;
      if(pat&&!pat.test(u.pathname))continue;if(kw&&!kw.test(u.href+' '+t))continue;
      const clean=u.origin+u.pathname.replace(/\/$/,'');if(!found.includes(clean))found.push(clean)}
    await sleep(1500)}
  console.log('DISCOVERY',s.id,'links:',found.length);found=found.slice(0,MAX_PAGES);
  for(const u of found){await sleep(7000);const p=await get(u);if(!p.ok){held.push({source:s.id,url:u,reason:'page_not_readable'});continue}
    const text=strip(p.html);let c;try{c=await extract(text)}catch(e){held.push({source:s.id,url:u,reason:'extraction_failed: '+e.message});continue}
    const chk=checkCandidate(c,{sourceUrl:s.url,pageUrl:p.url,pageText:text,today});
    (chk.ok?published:held).push({source:s.id,url:p.url,candidate:c,ethiopia_status:chk.ethiopia_status,fails:chk.fails})}}
const RANK={Eligible:0,Likely:1,Check:2};const keyOf=x=>String(x.candidate.organisation||'').toLowerCase().replace(/[^a-z0-9]/g,'')+'|'+x.candidate.deadline;
const groups=new Map();for(const x of published){const k=keyOf(x);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(x)}
const merged=[];for(const g of groups.values()){g.sort((a,b)=>(RANK[a.ethiopia_status]??3)-(RANK[b.ethiopia_status]??3));const [best,...rest]=g;best.also_at=rest.map(r=>r.url);merged.push(best)}
published.length=0;published.push(...merged);
writeFileSync('out/published-candidates.json',JSON.stringify(published,null,2));writeFileSync('out/held.json',JSON.stringify(held,null,2));
const tally={};for(const h of held){for(const r of (h.reason?[h.reason.split(':')[0]]:h.fails))tally[h.source+' | '+r]=(tally[h.source+' | '+r]||0)+1}
console.log('HELD REASONS',JSON.stringify(tally,null,1));
for(const h of held.slice(0,40))console.log('HELD',h.source,(h.url||'').slice(0,90),'|',h.reason||h.fails.join(','),'|',h.candidate?('title='+String(h.candidate.title).slice(0,50)+' deadline='+h.candidate.deadline):'');
for(const x of published)console.log('PASSED',x.source,x.url.slice(0,100),'| deadline',x.candidate.deadline,'| Ethiopia:',x.ethiopia_status);
const exp=JSON.parse(readFileSync('data/pilot-expected.json','utf8'));
for(const e of exp.expected_open){const hit=published.find(x=>x.url.includes(e.url_contains));console.log('SCORE open',e.name,'->',hit?(hit.candidate.deadline===e.deadline?'FOUND, deadline correct':'FOUND, DEADLINE WRONG '+hit.candidate.deadline):'not published')}
for(const e of exp.expected_closed){const bad=published.find(x=>x.url.includes(e.url_contains));console.log('SCORE closed',e.name,'->',bad?'WRONGLY PUBLISHED':'correctly not published')}
console.log(`passed all checks: ${published.length}; held: ${held.length}`);
