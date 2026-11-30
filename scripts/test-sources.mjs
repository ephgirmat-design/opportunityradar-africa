// Tests whether each registry source can be read by a script, politely and once.
// Usage: node scripts/test-sources.mjs  -> writes data/source-test-results.json
import{readFileSync,writeFileSync}from'node:fs';
const reg=JSON.parse(readFileSync('data/sources-registry.json','utf8'));
const UA='OpportunityRadarAfricaBot/0.1 (non-commercial; source check)';
async function get(url){const c=new AbortController();const t=setTimeout(()=>c.abort(),15000);
  try{const r=await fetch(url,{headers:{'user-agent':UA,accept:'text/html,application/json,*/*'},redirect:'follow',signal:c.signal});
    const body=(await r.text()).slice(0,200000);return{ok:r.ok,status:r.status,type:r.headers.get('content-type')||'',final:r.url,body}}
  catch(e){return{ok:false,status:0,type:'',final:url,body:'',error:String(e.cause?.code||e.name||e)}}finally{clearTimeout(t)}}
function robotsAllows(txt,path){let applies=false,disallow=[];for(const raw of txt.split('\n')){const l=raw.split('#')[0].trim();const m=l.match(/^([a-z-]+)\s*:\s*(.*)$/i);if(!m)continue;const k=m[1].toLowerCase(),v=m[2].trim();
  if(k==='user-agent')applies=v==='*';else if(applies&&k==='disallow'&&v)disallow.push(v)}
  return!disallow.some(d=>path.startsWith(d))}
const out=[];
for(const s of reg.sources){const u=new URL(s.url);const page=await get(s.url);
  let robots='unknown';const rr=await get(u.origin+'/robots.txt');
  if(rr.ok&&/user-agent/i.test(rr.body))robots=robotsAllows(rr.body,u.pathname||'/')?'allowed':'disallowed';
  const feeds=[...page.body.matchAll(/<link[^>]+type="application\/(?:rss|atom)\+xml"[^>]*>/gi)].length;
  const needsJs=page.ok&&page.body.replace(/<script[\s\S]*?<\/script>/gi,'').replace(/<[^>]+>/g,'').trim().length<500;
  const verdict=!page.ok?'blocked_or_down':robots==='disallowed'?'robots_disallow':needsJs?'needs_browser':'readable';
  out.push({id:s.id,tier:s.tier,status:page.status,error:page.error||null,robots,feeds,verdict});
  console.log(s.id.padEnd(28),String(page.status).padEnd(4),robots.padEnd(11),verdict);
  await new Promise(r=>setTimeout(r,1500))}
writeFileSync('data/source-test-results.json',JSON.stringify({tested_at:new Date().toISOString(),results:out},null,2));
const c={};for(const r of out)c[r.verdict]=(c[r.verdict]||0)+1;console.log(c);
