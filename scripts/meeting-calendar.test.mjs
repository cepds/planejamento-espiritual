import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { MEMORIAL_DATES, meetingExceptions, specialMeetingFor, matchesSpecialMeeting } from './meeting-calendar.mjs';
import { expectedDates, verifyHealth } from './verify-publication.mjs';
process.env.SKIP_UPDATE_MAIN='1';
const { resolveContentUpdates }=await import('./update-content.mjs');
const daily=date=>({date,verse:'Exemplo',reference:'Referência',content:'Comentário'});
const watchtower=weekOf=>({weekOf,title:'Estudo',theme:'Tema',objective:'Objetivo',content:'Exemplo'});
const bundle=weekOf=>({meeting:{weekOf,reading:'Leitura'},midweekStudy:{weekOf,content:'Exemplo'}});
const regular=(now)=>{
  const expected=expectedDates(now);
  return {daily:daily(expected.daily),...bundle(expected.midweek),
    watchtower:watchtower(expected.watchtower),watchtowerNext:watchtower(expected.watchtowerNext),
    familyWorship:{weekOf:expected.family,title:'Tema'},meetingExceptions:meetingExceptions()};
};
test('datas oficiais da agenda e calendário de exceções permanecem sincronizados',async()=>{
  const window={};
  vm.runInNewContext(await readFile(new URL('../event-programs.js',import.meta.url),'utf8'),{window});
  assert.deepEqual(Array.from(window.spiritualEventPrograms.memorial.dates),Array.from(MEMORIAL_DATES));
});
test('2027 e 2029 suspendem apenas meio de semana; 2028 suspende apenas fim de semana',()=>{
  assert.equal(specialMeetingFor('2027-03-22','midweek').eventDate,'2027-03-22');
  assert.equal(specialMeetingFor('2027-03-22','watchtower'),null);
  assert.equal(specialMeetingFor('2028-04-03','watchtower').eventDate,'2028-04-09');
  assert.equal(specialMeetingFor('2028-04-03','midweek'),null);
  assert.equal(specialMeetingFor('2029-03-26','midweek').eventDate,'2029-03-29');
  assert.equal(specialMeetingFor('2030-04-15','midweek'),null);
});
test('semana da Celebração 2027 e antecipação na sexta: ausência prevista não vira erro',()=>{
  for(const date of ['2027-03-19T12:00:00Z','2027-03-22T12:00:00Z']){
    const now=new Date(date);
    const content=regular(now);
    const event=specialMeetingFor('2027-03-22','midweek');
    content.meeting=event;content.midweekStudy=event;
    const health=verifyHealth(content,now);
    assert.deepEqual(health.errors,[]);
    assert.equal(health.checks[1][3],'EVENTO ESPECIAL');
    assert.equal(health.checks[2][2],true);
    assert.equal(verifyHealth({...content,watchtower:null},now).errors.length,1);
    assert.equal(verifyHealth({...content,meetingExceptions:[]},now).errors.length,1);
  }
});
test('domingo 2028: estudo antecipado e estudo atual podem ser evento, sem cancelar meio de semana',()=>{
  for(const date of ['2028-03-29T12:00:00Z','2028-04-04T12:00:00Z']){
    const now=new Date(date);const expected=expectedDates(now);const content=regular(now);
    const key=expected.watchtower==='2028-04-03'?'watchtower':'watchtowerNext';
    content[key]=specialMeetingFor('2028-04-03','watchtower');
    const health=verifyHealth(content,now);
    assert.deepEqual(health.errors,[]);
    assert.equal(health.checks[key==='watchtower'?2:3][3],'EVENTO ESPECIAL');
    assert.equal(verifyHealth({...content,meeting:null},now).errors.length,1);
  }
});
test('gerador não exige conteúdo da reunião suspensa, nem aceita evento em semana normal',()=>{
  const now=new Date('2027-03-22T12:00:00Z');const expected=expectedDates(now);const content=regular(now);
  const outcomes=[{status:'fulfilled',value:content.daily},{status:'rejected',reason:Error('sem reunião')},{status:'fulfilled',value:content.watchtower}];
  const result=resolveContentUpdates(content,outcomes,expected);
  assert.deepEqual(result.errors,[]);
  assert.ok(matchesSpecialMeeting(result.midweekStudy,specialMeetingFor(expected.midweek,'midweek')));
  const next=resolveContentUpdates({...content,meeting:result.meeting,midweekStudy:result.midweekStudy},outcomes,{...expected,midweek:'2027-03-29'});
  assert.equal(next.errors.length,1);
  assert.notEqual(next.midweekStudy.weekOf,'2027-03-29');
});
test('2028 evento especial preservado como cópia anterior após a semana, com alerta se faltar estudo novo',()=>{
  const now=new Date('2028-04-04T12:00:00Z');const expected=expectedDates(now);const content=regular(now);
  const outcomes=[{status:'fulfilled',value:content.daily},{status:'fulfilled',value:bundle(expected.midweek)},{status:'rejected',reason:Error('sem estudo')}];
  const result=resolveContentUpdates(content,outcomes,expected);
  assert.deepEqual(result.errors,[]);
  assert.equal(result.watchtower.status,'special-event');
  const next=resolveContentUpdates({...content,watchtower:result.watchtower},outcomes,{...expected,watchtower:'2028-04-10'});
  assert.equal(next.errors.length,1);
  assert.equal(next.watchtower.weekOf,'2028-04-03');
});
