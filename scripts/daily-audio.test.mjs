import assert from 'node:assert/strict';
import test from 'node:test';
import { audioPlan, plansFor, VOICE } from './generate-daily-audio.mjs';
const item = {date:'2026-12-19',verse:'Versículo de exemplo.',reference:'Referência.',content:'Comentário de exemplo.'};
test('narração inclui versículo, referência e comentário e usa voz pt-BR',()=>{
  const plan=audioPlan(item);
  assert.equal(plan.voice,VOICE);
  assert.equal(VOICE,'pf_dora');
  assert.equal(plan.text,[item.verse,item.reference,item.content].join('\n\n'));
  assert.match(plan.filename,/^2026-12-19-[a-f0-9]{24}\.mp3$/);
  assert.equal(audioPlan(item).filename,plan.filename);
  assert.notEqual(audioPlan({...item,content:'Outro comentário.'}).filename,plan.filename);
});
test('ignora dados incompletos e limite em bytes sem truncar conteúdo',()=>{
  assert.equal(audioPlan({...item,content:''}),null);
  assert.equal(audioPlan({...item,content:'á'.repeat(3000)}),null);
});
test('prepara no máximo quatro dias únicos',()=>{
  const more=[20,21,22,23,24].map(day=>({...item,date:'2026-12-'+day}));
  assert.equal(plansFor({daily:item,dailyReadings:[item,...more]}).length,4);
});
