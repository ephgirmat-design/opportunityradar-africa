// AI step: reads page text and returns a structured candidate. The AI never decides what is published.
const SCHEMA={type:'OBJECT',properties:{is_call:{type:'BOOLEAN'},title:{type:'STRING'},organisation:{type:'STRING'},deadline:{type:'STRING',description:'YYYY-MM-DD, or empty if no single clear deadline'},amount:{type:'STRING'},eligibility_quote:{type:'STRING',description:'Exact words copied from the page about who can apply'},countries_quote:{type:'STRING',description:'Exact words copied from the page about which countries or groups of countries can apply, or empty'},summary:{type:'STRING'}},required:['is_call','title','deadline','eligibility_quote']};
const PROMPT=`You read one web page. Decide whether it announces an open call for proposals, grant, funding opportunity or job vacancy. Copy the title exactly as shown. Give the single application deadline as YYYY-MM-DD only if the page states it clearly; otherwise leave it empty. For eligibility_quote and countries_quote, COPY exact words from the page; never paraphrase and never add information. If the page is not a call, set is_call to false.`;
const CANDIDATES=(process.env.GEMINI_MODEL?process.env.GEMINI_MODEL.split(','):['gemini-flash-latest','gemini-2.5-flash','gemini-2.5-flash-lite','gemini-flash-lite-latest']);
let working;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export async function extract(pageText,{key=process.env.GEMINI_API_KEY}={}){
  if(!key)throw Error('GEMINI_API_KEY is not set');
  const payload=JSON.stringify({contents:[{parts:[{text:PROMPT+'\n\nPAGE TEXT:\n'+pageText.slice(0,60000)}]}],generationConfig:{responseMimeType:'application/json',responseSchema:SCHEMA,temperature:0}});
  const order=working?[working]:CANDIDATES;let last='no model tried';
  for(const model of order){for(let attempt=0;attempt<3;attempt++){
    const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':key},body:payload});
    if(r.ok){const j=await r.json();if(!working){working=model;console.log('MODEL WORKING',model)}return JSON.parse(j.candidates[0].content.parts[0].text)}
    last=`${model} HTTP ${r.status}`;if(r.status===429&&attempt<2){await sleep(25000);continue}break}}
  working=undefined;throw Error('Gemini '+last)}
