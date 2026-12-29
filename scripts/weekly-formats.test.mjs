import assert from 'node:assert/strict';
import test from 'node:test';
import {loadCongregationStudy} from './congregation-study.mjs';
import {extractLifeVideoDiscussions,addLifeVideoPosters} from './midweek-videos.mjs';
process.env.SKIP_UPDATE_MAIN='1';
const {weeklyHtmlText}=await import('./update-content.mjs');

test('o estudo segue todos os intervalos da apostila e uma pergunta comum gera apenas um campo',async()=>{
  const source='https://wol.jw.org/pt/wol/meetings/r5/lp-t/2031/1';
  const program='Estudo bíblico de congregação'+
    "<a class='pub-gwt' href='/pt/biblioteca/livros/exemplo/#p4' data-highlightrange='p4-p5'>§§ 1-2</a>"+
    '<a class="pub-gwt" href="/pt/biblioteca/livros/exemplo/#p40" data-highlightrange="p40-p41">Quadro A</a>'+
    '<a class="pub-gwt" href="/pt/biblioteca/livros/exemplo/#p60" data-highlightrange="p60-p61">Lições</a>';
  const html='<h1>Exemplo</h1><p data-pid="90" class="qu">1-2. Pergunta?</p>'+
    '<p data-pid="4" data-rel-pid="[90]"><span data-pnum="1"></span>Primeiro</p>'+
    '<p data-pid="5" data-rel-pid="[90]"><span data-pnum="2">2</span>Segundo</p>'+
    '<p data-pid="6">Fora da leitura</p>'+
    '<div data-pid="40" class="boxTtl"><h2>Exemplo A</h2></div><div class="boxContent"><table><tr><td>Texto</td></tr></table></div>'+
    '<p data-pid="60">Outra pergunta?</p><div class="gen-field"></div>';
  const result=await loadCongregationStudy('gwt livro 1',source,async()=>({ok:true,text:async()=>html}),program);
  assert.deepEqual(result.chapters.map(c=>c.content.map(b=>b.kind)),[['question','paragraph','paragraph'],['table'],['question']]);
  assert.equal(result.chapters[0].content[1].number,'1');
});

test('apostila em HTML mantém as partes e durações sem o arquivo RTF',()=>{
  const {completeText}=weeklyHtmlText('<h1 data-pid="1">Semana</h1><h2 data-pid="2">Leitura</h2><h2 data-pid="3">NOSSA VIDA CRISTÃ</h2><h3 data-pid="4">8. Estudo bíblico de congregação</h3><p data-pid="5">(30 min) wcg cap. 30</p>');
  assert.ok(completeText.includes('8. Estudo bíblico de congregação (30 min)\n\nwcg cap. 30'));
});

test('vídeo sem nome e título interrogativo usam os links da parte certa',async()=>{
  const videos=extractLifeVideoDiscussions(['Nossa vida cristã','7. Tema (10 min)','Mostre o vídeo Como agir? Depois, pergunte:','8. Outro (5 min)','Mostre o vídeo. Depois, pergunte:'].join('\n\n'),'');
  assert.equal(videos[0].videoTitle,'Como agir?');
  const html=[7,8].map(n=>'<h3>'+n+'. Parte</h3><p><a href="?lank=docid-'+n+'_VIDEO">Mostre o vídeo</a></p>').join('');
  await addLifeVideoPosters(videos,'',async()=>({ok:true,json:async()=>({media:[]})}),html);
  assert.match(videos[0].videoUrl,/docid-7_VIDEO/);
  assert.match(videos[1].videoUrl,/docid-8_VIDEO/);
  assert.equal(videos[1].posterUrl,undefined);
});
