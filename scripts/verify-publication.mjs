import { readFile, appendFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { specialMeetingFor, matchesSpecialMeeting } from './meeting-calendar.mjs';

const dayKey = date => date.toISOString().slice(0,10);
function shift(date, days) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate()+days);
  return next;
}
function brasiliaDay(now) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));
  return new Date(parts.year+'-'+parts.month+'-'+parts.day+'T00:00:00Z');
}
export function expectedDates(now) {
  const today=brasiliaDay(now);
  const dow=today.getUTCDay();
  const monday=shift(today,-((dow+6)%7));
  return {daily:dayKey(today),midweek:dayKey(shift(monday,dow===0||dow>=5?7:0)),
    watchtower:dayKey(monday),watchtowerNext:dayKey(shift(monday,7)),family:dayKey(shift(today,-((dow+5)%7)))};
}
const dailyValid=(item,date)=>item?.date===date&&item.verse&&item.reference&&item.content;
const studyValid=(item,date)=>item?.weekOf===date&&item.title&&item.theme&&item.objective&&item.content;
export function verifyHealth(content,now=new Date()) {
  const expected=expectedDates(now);
  const daily=[content.daily,...(Array.isArray(content.dailyReadings)?content.dailyReadings:[])];
  const studies=[content.watchtower,content.watchtowerNext];
  const family=[content.familyWorship,...(Array.isArray(content.familySchedule)?content.familySchedule:[])];
  const special=(week,kind,items,all=false)=>{
    const planned=specialMeetingFor(week,kind);
    if(!planned)return null;
    const calendar=Array.isArray(content.meetingExceptions)?content.meetingExceptions:[];
    const registered=calendar.some(v=>matchesSpecialMeeting(v,planned));
    const valid=all?items.every(v=>matchesSpecialMeeting(v,planned)):items.some(v=>matchesSpecialMeeting(v,planned));
    return registered&&valid;
  };
  const midweekSpecial=special(expected.midweek,'midweek',[content.meeting,content.midweekStudy],true);
  const currentSpecial=special(expected.watchtower,'watchtower',studies);
  const nextSpecial=special(expected.watchtowerNext,'watchtower',studies);
  const checks=[
    ['Texto Diário',expected.daily,daily.some(v=>dailyValid(v,expected.daily))],
    ['Meio de semana',expected.midweek,midweekSpecial ?? Boolean(content.meeting?.weekOf===expected.midweek&&content.meeting.reading&&content.midweekStudy?.weekOf===expected.midweek&&content.midweekStudy.content),midweekSpecial===true?'EVENTO ESPECIAL':null],
    ['A Sentinela atual',expected.watchtower,currentSpecial ?? studies.some(v=>studyValid(v,expected.watchtower)),currentSpecial===true?'EVENTO ESPECIAL':null],
    ['A Sentinela antecipada',expected.watchtowerNext,nextSpecial ?? studies.some(v=>studyValid(v,expected.watchtowerNext)),nextSpecial===true?'EVENTO ESPECIAL':null],
    ['Adoração em família',expected.family,family.some(v=>v?.weekOf===expected.family&&v.title)]
  ];
  return {checks,errors:checks.filter(([, ,ok])=>!ok).map(([label,date])=>label+': data esperada '+date+' indisponível')};
}
async function verify() {
  const local=JSON.parse(await readFile(new URL('../data/content.json',import.meta.url),'utf8'));
  let remote, lastError;
  for(let attempt=1;attempt<=3;attempt++){
    try {
      const response=await fetch('https://meu-painel-espiritual.web.app/data/content.json?verify='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(15000)});
      if(!response.ok)throw Error('Firebase HTTP '+response.status);
      const data=await response.json();
      if(!Number.isFinite(Date.parse(data.updatedAt))||Date.parse(data.updatedAt)<Date.parse(local.updatedAt))throw Error('Firebase devolveu uma versão anterior à geração');
      remote=data;
      break;
    } catch(error) {
      lastError=error;
      if(attempt<3)await new Promise(resolve=>setTimeout(resolve,3000*attempt));
    }
  }
  if(!remote)throw Error('Publicação não confirmada: '+lastError?.message);
  const result=verifyHealth(remote);
  const summary=['## Validação pós-publicação','| Conteúdo | Data esperada | Resultado |','|---|---|---|',
    ...result.checks.map(([label,date,ok,status])=>'| '+label+' | '+date+' | '+(ok?(status||'OK'):'FALHA')+' |')].join('\n');
  console.log(summary);
  if(process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY,summary+'\n');
  for(const error of result.errors)console.error('::error::'+error);
  // A publicação saudável dos demais conteúdos já ocorreu; uma falha parcial deve ficar vermelha.
  if(result.errors.length) process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) await verify();
