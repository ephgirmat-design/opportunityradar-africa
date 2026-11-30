// Deterministic checks. No AI here: these decide whether an extracted item may be published.
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
export function dateVariants(iso){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(iso||'');if(!m)return[];const y=m[1],mo=+m[2],d=+m[3];if(mo<1||mo>12||d<1||d>31)return[];
  const f=MONTHS[mo-1],s=f.slice(0,3),dd=String(d),d2=dd.padStart(2,'0'),out=[iso];
  for(const day of new Set([dd,d2])){for(const mon of[f,s]){out.push(`${day} ${mon} ${y}`,`${day}th ${mon} ${y}`,`${mon} ${day}, ${y}`,`${mon} ${day} ${y}`,`${day}-${mon}-${y}`,`${day} ${mon}, ${y}`)}}
  out.push(`${d2}/${String(mo).padStart(2,'0')}/${y}`,`${d2}.${String(mo).padStart(2,'0')}.${y}`);return out}
export const norm=t=>String(t||'').normalize('NFKC').replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/[–—]/g,'-').replace(/\s+/g,' ').trim().toLowerCase();
export function inPage(pageText,snippet){const s=norm(snippet);return s.length>=8&&norm(pageText).includes(s)}
export function deadlineInPage(pageText,iso){const t=norm(pageText);return dateVariants(iso).some(v=>t.includes(norm(v)))}
export function sameSite(sourceUrl,pageUrl){try{const a=new URL(sourceUrl).hostname.replace(/^www\./,''),b=new URL(pageUrl).hostname.replace(/^www\./,'');return a===b||b.endsWith('.'+a)||a.endsWith('.'+b)}catch{return false}}
// Group wording is never turned into 'Eligible'. Ethiopia is on the UN LDC list and is ODA-eligible (re-check these lists when they are updated).
export function ethiopiaStatus(countriesText){const t=norm(countriesText);
  if(!t)return'Check';
  if(/\bethiopia\b/.test(t))return'Eligible';
  if(/\b(least developed|ldc|oda|official development assistance|dac list)\b/.test(t))return'Likely';
  if(/\b(africa|african countries|sub-saharan)\b/.test(t)&&!/\b(except|excluding|not eligible)\b/.test(t))return'Check';
  return'Check'}
export function checkCandidate(c,{sourceUrl,pageUrl,pageText,today}){
  const fails=[];
  if(!c.is_call)fails.push('not_a_call');
  if(!pageUrl||!pageUrl.startsWith('https://'))fails.push('url_not_https');
  if(!sameSite(sourceUrl,pageUrl))fails.push('url_not_on_source_site');
  if(!c.title||!inPage(pageText,c.title))fails.push('title_not_in_page');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(c.deadline||''))fails.push('deadline_missing_or_invalid');
  else{if(c.deadline<today)fails.push('deadline_passed');if(!deadlineInPage(pageText,c.deadline))fails.push('deadline_not_in_page')}
  if(!c.eligibility_quote||!inPage(pageText,c.eligibility_quote))fails.push('eligibility_quote_not_in_page');
  if(c.countries_quote&&!inPage(pageText,c.countries_quote))fails.push('countries_quote_not_in_page');
  return{ok:fails.length===0,fails,ethiopia_status:ethiopiaStatus(c.countries_quote||c.eligibility_quote)}}
