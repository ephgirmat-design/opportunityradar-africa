// Pilot pipeline: listing page -> candidate call pages -> extract -> deterministic checks -> published/held split.
// Writes only to out/ (uploaded as a workflow artifact). Never commits, never posts.
import{readFileSync,writeFileSync,mkdirSync}from'node:fs';import{extract}from'./extract.mjs';import{checkCandidate}from'./checks.mjs';
const UA='OpportunityRadarAfricaBot/0.1 (non-commercial; source check)';const today=new Date().toISOString().slice(0,10);
const PILOT=(process.env.PILOT||'iki,undp-ethiopia-publications,elrha,wellcome,enabel,adaptation-fund,eu-funding-tenders').split(',');
const KEYWORDS=/(call|proposal|grant|funding|apply|tender|opportunit|fund)/i;const MAX_PAGES=Number(process.env.MAX_PAGES||6);
const strip=h=>h.replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
async function get(url){const c=new AbortController();const t=setTimeout(()=>c.abort(),20000);try{const r=await fetch(url,{headers:{'user-agent':UA},redirect:'follow',signal:c.signal});return{ok:r.ok,url:r.url,html:r.ok?await r.text():''}}catch{return{ok:false,url,html:''}}finally{clearTimeout(t)}}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const reg=JSON.parse(readFileSync('data/sources-registry.json','utf8')).sources.filter(s=>PILOT.includes(s.id));
mkdirSync('out',{recursive:true});const published=[],held=[];
for(const s of reg){const list=await get(s.url);if(!list.ok){held.push({source:s.id,reason:'source_not_readable'});continue}
  const links=[...new Set([...list.html.matchAll(/<a\s[^>]*href="([^"#]+)"[^>]*>([\s\S]*?)<\/a>/gi)].map(m=>{try{return{url:new URL(m[1],list.url).href,text:strip(m[2])}}catch{return null}}).filter(x=>x&&x.url.startsWith('https://')&&KEYWORDS.test(x.url+' '+x.text)).map(x=>x.url))].slice(0,MAX_PAGES);
  for(const u of links){await sleep(7000);const p=await get(u);if(!p.ok){held.push({source:s.id,url:u,reason:'page_not_readable'});continue}
    const text=strip(p.html);let c;try{c=await extract(text)}catch(e){held.push({source:s.id,url:u,reason:'extraction_failed: '+e.message});continue}
    const chk=checkCandidate(c,{sourceUrl:s.url,pageUrl:p.url,pageText:text,today});
    (chk.ok?published:held).push({source:s.id,url:p.url,candidate:c,ethiopia_status:chk.ethiopia_status,fails:chk.fails})}}
writeFileSync('out/published-candidates.json',JSON.stringify(published,null,2));writeFileSync('out/held.json',JSON.stringify(held,null,2));
const tally={};for(const h of held){for(const r of (h.reason?[h.reason.split(':')[0]]:h.fails))tally[h.source+' | '+r]=(tally[h.source+' | '+r]||0)+1}
console.log('HELD REASONS',JSON.stringify(tally,null,1));
for(const h of held.slice(0,40))console.log('HELD',h.source,(h.url||'').slice(0,90),'|',h.reason||h.fails.join(','),'|',h.candidate?('title='+String(h.candidate.title).slice(0,50)+' deadline='+h.candidate.deadline):'');
console.log(`passed all checks: ${published.length}; held: ${held.length}`);
