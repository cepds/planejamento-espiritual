import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdir, readFile, writeFile, readdir, unlink, stat } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';

export const VOICE = 'pf_dora';
const LIMIT_BYTES = 5000;
const filePattern = /^\d{4}-\d{2}-\d{2}-[a-f0-9]{24}\.mp3$/;
const contentPath = fileURLToPath(new URL('../data/content.json', import.meta.url));
const audioDir = fileURLToPath(new URL('../audio/daily/', import.meta.url));

export function audioPlan(item) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(item?.date || '') ||
      ![item.verse,item.reference,item.content].every(v => typeof v === 'string' && v.trim())) return null;
  const text = [item.verse, item.reference, item.content].join('\n\n');
  if (Buffer.byteLength(text, 'utf8') > LIMIT_BYTES) return null;
  const hash = createHash('sha256').update('kokoro-0.9.4-v1\n' + VOICE + '\n' + text).digest('hex').slice(0,24);
  return {date:item.date,voice:VOICE,text,filename:item.date+'-'+hash+'.mp3'};
}
export function plansFor(content) {
  const seen = new Set();
  return [content.daily, ...(Array.isArray(content.dailyReadings)?content.dailyReadings:[])]
    .map(audioPlan).filter(p => p && !seen.has(p.date) && seen.add(p.date)).slice(0,4);
}
async function audioExists(filename) {
  return stat(join(audioDir,filename)).then(s=>s.isFile()&&s.size>=100).catch(()=>false);
}
async function missingPlans(content) {
  const pending=[];
  for (const plan of plansFor(content)) if (!(await audioExists(plan.filename))) pending.push(plan);
  return pending;
}
function synthesize(plans) {
  const script=fileURLToPath(new URL('./kokoro-synthesize.py',import.meta.url));
  const result=spawnSync('python3',[script],{
    input:JSON.stringify({voice:VOICE,outputDir:audioDir,plans}),
    encoding:'utf8',timeout:480000,maxBuffer:2*1024*1024
  });
  if(result.error || result.status!==0) console.warn('Kokoro: síntese incompleta; o texto diário continuará disponível.');
}
async function main() {
  const content = JSON.parse(await readFile(contentPath,'utf8'));
  await mkdir(audioDir,{recursive:true});
  content.dailyAudio=[];
  const enabled = process.env.DAILY_TTS_ENABLED === 'true';
  if (enabled) {
    const pending=await missingPlans(content);
    if(pending.length) synthesize(pending);
    for(const plan of plansFor(content)) {
      if(await audioExists(plan.filename)) {
        content.dailyAudio.push({date:plan.date,voice:VOICE,path:'audio/daily/'+plan.filename});
      }
    }
    console.log('Narrações Kokoro disponíveis: '+content.dailyAudio.length);
  } else {
    console.log('Narração desativada; habilite apenas para conteúdo autorizado.');
  }
  const retain=new Set((enabled ? plansFor(content):[]).map(plan=>plan.filename));
  for(const name of await readdir(audioDir)) {
    if(filePattern.test(name)&&!retain.has(name)) await unlink(join(audioDir,name));
  }
  await writeFile(contentPath,JSON.stringify(content,null,2)+'\n');
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  if(process.argv.includes('--needs-synthesis')) {
    const content=JSON.parse(await readFile(contentPath,'utf8'));
    console.log((await missingPlans(content)).length?'true':'false');
  } else await main();
}
