import assert from 'node:assert/strict';
import test from 'node:test';
import {expectedDates,verifyHealth} from './verify-publication.mjs';
const now=new Date('2026-12-29T12:00:00Z');
const study=weekOf=>({weekOf,title:'Título de teste',theme:'Tema',objective:'Objetivo',content:'Exemplo'});
const daily=date=>({date,verse:'Exemplo',reference:'Referência',content:'Exemplo'});
const valid={daily:daily('2026-12-29'),meeting:{weekOf:'2026-12-28',reading:'Exemplo'},
  midweekStudy:study('2026-12-28'),watchtower:study('2026-12-28'),watchtowerNext:study('2027-01-04'),
  familyWorship:{weekOf:'2026-12-29',title:'Exemplo'}};
test('calendário de saúde usa Brasília, inclusive virada do ano',()=>{
  assert.equal(expectedDates(new Date('2027-01-04T02:59:59Z')).watchtower,'2026-12-28');
  assert.equal(expectedDates(new Date('2027-01-04T03:00:00Z')).watchtower,'2027-01-04');
  assert.equal(expectedDates(new Date('2027-01-01T15:00:00Z')).midweek,'2027-01-04');
});
test('validação denuncia estudo vencido mesmo que os outros conteúdos estejam válidos',()=>{
  assert.deepEqual(verifyHealth(valid,now).errors,[]);
  assert.deepEqual(verifyHealth({...valid,watchtower:study('2026-12-21')},now).errors,['A Sentinela atual: data esperada 2026-12-28 indisponível']);
  assert.deepEqual(verifyHealth({...valid,watchtowerNext:null},now).errors,['A Sentinela antecipada: data esperada 2027-01-04 indisponível']);
});
test('pré-carregamento correto recupera o texto diário quando a fonte está fora',()=>{
  assert.deepEqual(verifyHealth({...valid,daily:daily('2026-12-28'),dailyReadings:[valid.daily]},now).errors,[]);
});
