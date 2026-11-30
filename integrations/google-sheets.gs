/**
 * Bound to OpportunityRadar Africa - Master Database.
 * Store GITHUB_TOKEN in Script Properties, never in cells or source.
 * Fine-grained token: this repository only, Contents read/write only.
 * Run publishReviewed to sync reviewed rows. No Gemini or billed APIs.
 */
const RADAR_REPO = 'ephgirmat-design/opportunityradar-africa';
function onOpen() {
  SpreadsheetApp.getUi().createMenu('OpportunityRadar')
    .addItem('Publish reviewed listings', 'publishReviewed').addToUi();
}
function publishReviewed() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) throw new Error('A publication is already running.');
  try {
    const token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
    if (!token) throw new Error('Set a repository-scoped GITHUB_TOKEN in Script Properties.');
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const today = Utilities.formatDate(new Date(), 'Africa/Nairobi', 'yyyy-MM-dd');
    const allowed = ['id','title','type','organisation','country','sector','summary','url','deadline','verified_at','verification_status','status','eligibility','amount','currency'];
    const output = [], ids = new Set();
    for (const tab of ['Funding Opportunities', 'Job Opportunities']) {
      const sheet = ss.getSheetByName(tab);
      if (!sheet) throw new Error('Missing tab: ' + tab);
      const rows = sheet.getDataRange().getValues();
      const headers = rows.shift();
      for (const key of allowed) if (!headers.includes(key)) throw new Error('Missing column: '+key);
      for (const row of rows) {
        const item = {};
        allowed.forEach(key => {
          const value = row[headers.indexOf(key)];
          item[key] = value instanceof Date ? Utilities.formatDate(value,'Africa/Nairobi','yyyy-MM-dd') : String(value == null ? '' : value).trim();
        });
        if (item.status !== 'Published' || item.verification_status !== 'Verified') continue;
        if (!item.id || !item.title || !item.organisation || !item.eligibility || !/^https:\/\//i.test(item.url) ||
            !['Funding','Job'].includes(item.type) || !validRadarDate(item.verified_at) || item.verified_at > today ||
            (item.deadline && !validRadarDate(item.deadline))) throw new Error('Invalid reviewed row: '+item.id);
        if (item.deadline && item.deadline < today) continue;
        if (ids.has(item.id)) throw new Error('Duplicate record ID: '+item.id);
        ids.add(item.id); output.push(item);
      }
    }
    const endpoint = 'https://api.github.com/repos/'+RADAR_REPO+'/contents/data/opportunities.json';
    const headers = {Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'};
    const response = UrlFetchApp.fetch(endpoint+'?ref=main',{headers, muteHttpExceptions:true});
    if (response.getResponseCode() !== 200) throw new Error('GitHub read failed: HTTP '+response.getResponseCode());
    const file = JSON.parse(response.getContentText());
    const existing = JSON.parse(Utilities.newBlob(Utilities.base64Decode(file.content.replace(/\s/g,''))).getDataAsString());
    const payload = {updated_at:today, opportunities:output, sources:existing.sources};
    const next = JSON.stringify(payload,null,2);
    const previous = Utilities.newBlob(Utilities.base64Decode(file.content.replace(/\s/g,''))).getDataAsString();
    if (previous === next) return;
    // Never silently erase an existing public dataset.
    if (existing.opportunities.length && !output.length) throw new Error('Publication stopped: no reviewed rows remain. Review before clearing public data.');
    const result = UrlFetchApp.fetch(endpoint,{method:'put',headers,contentType:'application/json',muteHttpExceptions:true,
      payload:JSON.stringify({message:'Publish reviewed opportunities from private master database',branch:'main',sha:file.sha,
        content:Utilities.base64Encode(next,Utilities.Charset.UTF_8)})});
    if (result.getResponseCode() !== 200) throw new Error('GitHub write failed: HTTP '+result.getResponseCode());
    ss.getSheetByName('Publication Log').appendRow(['batch','Website',new Date(),'https://ephgirmat-design.github.io/opportunityradar-africa/','Committed; deployment pending',output.length+' reviewed records']);
  } finally { lock.releaseLock(); }
}
function validRadarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value+'T00:00:00Z');
  return !isNaN(parsed) && parsed.toISOString().slice(0,10) === value;
}
