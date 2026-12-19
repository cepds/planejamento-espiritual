import { createHash, createSign } from 'node:crypto';
import { mkdir, readFile, writeFile, readdir, unlink, stat } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';

export const VOICE = 'pt-BR-Chirp3-HD-Charon';
const LIMIT_BYTES = 5000;
const filePattern = /^\d{4}-\d{2}-\d{2}-[a-f0-9]{24}\.mp3$/;
const contentPath = fileURLToPath(new URL('../data/content.json', import.meta.url));
const audioDir = fileURLToPath(new URL('../audio/daily/', import.meta.url));

export function audioPlan(item) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(item?.date || '') ||
      ![item.verse,item.reference,item.content].every(v => typeof v === 'string' && v.trim())) return null;
  const text = [item.verse, item.reference, item.content].join('\n\n');
  if (Buffer.byteLength(text, 'utf8') > LIMIT_BYTES) return null;
  const hash = createHash('sha256').update(VOICE + '\n' + text).digest('hex').slice(0,24);
  return {date:item.date,voice:VOICE,text,filename:item.date+'-'+hash+'.mp3'};
}
export function plansFor(content) {
  const seen = new Set();
  return [content.daily, ...(Array.isArray(content.dailyReadings)?content.dailyReadings:[])]
    .map(audioPlan).filter(p => p && !seen.has(p.date) && seen.add(p.date)).slice(0,4);
}
const base64url = value => Buffer.from(JSON.stringify(value)).toString('base64url');
async function getToken(credentials) {
  const account = JSON.parse(credentials);
  if (account.type !== 'service_account' || !account.client_email || !account.private_key) throw Error('Conta de serviço inválida.');
  const now = Math.floor(Date.now()/1000);
  const jwt = base64url({alg:'RS256',typ:'JWT'})+'.'+base64url({
    iss:account.client_email,scope:'https://www.googleapis.com/auth/cloud-platform',
    aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600
  });
  const signature = createSign('RSA-SHA256').update(jwt).sign(account.private_key,'base64url');
  const response = await fetch('https://oauth2.googleapis.com/token',{
    method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:jwt+'.'+signature}),
    signal:AbortSignal.timeout(30000)
  });
  if(!response.ok) throw Error('Autenticação Google HTTP '+response.status);
  const token=(await response.json()).access_token;
  if(!token) throw Error('Token Google ausente.');
  return {token,project:account.project_id};
}
async function synthesize(plan, auth) {
  const headers = {'Authorization':'Bearer '+auth.token,'Content-Type':'application/json'};
  if(auth.project) headers['x-goog-user-project']=auth.project;
  const response = await fetch('https://texttospeech.googleapis.com/v1/text:synthesize',{
    method:'POST',headers,signal:AbortSignal.timeout(60000),
    body:JSON.stringify({input:{text:plan.text},voice:{languageCode:'pt-BR',name:VOICE},audioConfig:{audioEncoding:'MP3'}})
  });
  if(!response.ok) throw Error('Cloud TTS HTTP '+response.status);
  const data = await response.json();
  const bytes=Buffer.from(data.audioContent || '', 'base64');
  if(bytes.length<100) throw Error('Áudio vazio ou inválido.');
  return bytes;
}
async function main() {
  const content = JSON.parse(await readFile(contentPath,'utf8'));
  await mkdir(audioDir,{recursive:true});
  content.dailyAudio=[];
  const enabled = process.env.DAILY_TTS_ENABLED === 'true';
  const credentials = process.env.DAILY_TTS_SERVICE_ACCOUNT || '';
  let auth;
  if (enabled && credentials) {
    for (const plan of plansFor(content)) {
      const target=join(audioDir,plan.filename);
      try {
        const cached = await stat(target).then(s=>s.isFile()&&s.size>=100).catch(()=>false);
        if(!cached) {
          auth ||= await getToken(credentials);
          await writeFile(target,await synthesize(plan,auth));
          console.log('Narração preparada para '+plan.date);
        }
        content.dailyAudio.push({date:plan.date,voice:VOICE,path:'audio/daily/'+plan.filename});
      } catch(error) {
        console.warn('Narração de '+plan.date+' indisponível: '+(error.message.match(/HTTP \d{3}/)?.[0] || 'falha de configuração ou síntese'));
        break;
      }
    }
  } else {
    console.log('Narração desativada ou credenciais ainda não configuradas.');
  }
  const retain=new Set((enabled ? plansFor(content):[]).map(plan=>plan.filename));
  for(const name of await readdir(audioDir)) {
    if(filePattern.test(name)&&!retain.has(name)) await unlink(join(audioDir,name));
  }
  await writeFile(contentPath,JSON.stringify(content,null,2)+'\n');
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  await main();
}
