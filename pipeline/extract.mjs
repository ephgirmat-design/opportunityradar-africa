// AI step: reads page text and returns a structured candidate. The AI never decides what is published.
const SCHEMA={type:'OBJECT',properties:{is_call:{type:'BOOLEAN'},title:{type:'STRING'},organisation:{type:'STRING'},deadline:{type:'STRING',description:'YYYY-MM-DD, or empty if no single clear deadline'},amount:{type:'STRING'},eligibility_quote:{type:'STRING',description:'Exact words copied from the page about who can apply'},countries_quote:{type:'STRING',description:'Exact words copied from the page about which countries or groups of countries can apply, or empty'},summary:{type:'STRING'}},required:['is_call','title','deadline','eligibility_quote']};
const PROMPT=`You read one web page. Decide whether it announces an open call for proposals, grant, funding opportunity or job vacancy. Copy the title exactly as shown. Give the single application deadline as YYYY-MM-DD only if the page states it clearly; otherwise leave it empty. For eligibility_quote and countries_quote, COPY exact words from the page; never paraphrase and never add information. If the page is not a call, set is_call to false.`;
let chosen;
async function pickModel(key){if(process.env.GEMINI_MODEL)return process.env.GEMINI_MODEL;if(chosen)return chosen;
  const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200',{headers:{'x-goog-api-key':key}});
  if(!r.ok)throw Error('model list HTTP '+r.status);const j=await r.json();
  const ok=(j.models||[]).filter(m=>(m.supportedGenerationMethods||[]).includes('generateContent')).map(m=>m.name.replace('models/',''));
  console.log('MODELS AVAILABLE',ok.join(', '));
  const rank=n=>(/flash-lite/.test(n)?1:0)+(/preview|exp|image|tts|live|audio|thinking/.test(n)?5:0);
  const flash=ok.filter(n=>/flash/.test(n)).sort((a,b)=>rank(a)-rank(b)||b.localeCompare(a));
  chosen=flash[0];if(!chosen)throw Error('no flash model available');console.log('MODEL CHOSEN',chosen);return chosen}
export async function extract(pageText,{key=process.env.GEMINI_API_KEY}={}){
  if(!key)throw Error('GEMINI_API_KEY is not set');const model=await pickModel(key);
  const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':key},
    body:JSON.stringify({contents:[{parts:[{text:PROMPT+'\n\nPAGE TEXT:\n'+pageText.slice(0,60000)}]}],generationConfig:{responseMimeType:'application/json',responseSchema:SCHEMA,temperature:0}})});
  if(!r.ok)throw Error('Gemini HTTP '+r.status);
  const j=await r.json();return JSON.parse(j.candidates[0].content.parts[0].text)}
