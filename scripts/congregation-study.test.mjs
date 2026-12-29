import assert from 'node:assert/strict';
import test from 'node:test';
import { parseCongregationReference, extractWolChapter, loadCongregationStudy } from './congregation-study.mjs';

test('identifica capitulo simples e referencia compacta', () => {
  assert.deepEqual(parseCongregationReference('wcg capítulo16').chapters, [16]);
  assert.deepEqual(parseCongregationReference('wcg cap. 16').chapters, [16]);
  assert.equal(parseCongregationReference('leitura de Jeremias 51'), null);
});
test('identifica dois capítulos sem perder a segunda referência', () => {
  for (const ref of ['wcg caps. 16 e 17', 'wcg capítulos 16-17',
    'wcg capítulos 16 a 17', 'wcg cap. 16, 17']) {
    assert.deepEqual(parseCongregationReference(ref).chapters, [16, 17], ref);
  }
  assert.deepEqual(parseCongregationReference('wcg caps. 16-18').chapters, [16, 17, 18]);
});
test('não confunde conteúdo de outro capítulo ou outro livro', () => {
  const html = '<p>wcg cap. 16</p><div class="bodyTxt">' +
    '<h1>O capítulo</h1><p>Texto 1</p><p>Texto 2</p><p>Texto 3</p><p>Texto 4</p><p>Texto 5</p></div>';
  assert.equal(extractWolChapter(html, 'wcg', 17, 'https://wol.jw.org'), null);
  assert.equal(extractWolChapter(html, 'lfb', 16, 'https://wol.jw.org'), null);
  const parsed = extractWolChapter(html, 'wcg', 16, 'https://wol.jw.org');
  assert.equal(parsed.title, 'O capítulo');
  assert.equal(parsed.content.length, 6);
});
test('carrega os dois capítulos e mantém cada texto na seção correta', async () => {
  const fakeFetch = async url => {
    const number = Number(url.slice(-2));
    const html = '<p>wcg cap. ' + number + '</p><div class="bodyTxt">' +
      '<h1>Título ' + number + '</h1>' +
      Array.from({ length: 6 }, (_, index) => '<p>Texto ' + number + ':' + index + '</p>').join('') +
      '</div>';
    return { ok: true, text: async () => html };
  };
  const study = await loadCongregationStudy('wcg caps. 16 e 17',
    'https://wol.jw.org/pt/wol/meetings/r5/lp-t/2026/46', fakeFetch);
  assert.equal(study.chapters.length, 2);
  assert.equal(study.chapters[0].number, 16);
  assert.equal(study.chapters[1].number, 17);
  assert.match(study.chapters[0].content[1].text, /^Texto 16:/);
  assert.match(study.chapters[1].content[1].text, /^Texto 17:/);
});
test('sem conexão mantém o capítulo correto e o link oficial, sem inventar texto', async () => {
  const offline = async () => { throw new Error('offline'); };
  const study = await loadCongregationStudy('wcg capítulo16', 'https://wol.jw.org/pt/wol/meetings/r5/lp-t/2026/46', offline);
  assert.equal(study.chapters.length, 1);
  assert.equal(study.chapters[0].number, 16);
  assert.equal(study.chapters[0].content.length, 0);
  assert.match(study.chapters[0].url, /^https:\/\/www\.jw\.org\//);
  assert.match(study.chapters[0].title, /Certamente irei/);
});
test('publicação desconhecida não recebe link de capítulo inventado', async () => {
  let requests = 0;
  const fetcher = async () => {requests++;throw Error('not expected')};
  const study = await loadCongregationStudy('lfb cap. 8 e 9',
    'https://wol.jw.org/pt/wol/meetings/r5/lp-t/2026/46', fetcher);
  assert.equal(study.chapters.length, 2);
  assert.equal(requests, 0);
  assert.match(study.chapters[0].url, /\/meetings\//);
});

test('reconhece perguntas do livro mesmo quando são parágrafos e têm referências bíblicas', () => {
  const html = '<p>wcg cap. 16</p><div class="bodyTxt">' +
    '<h1>“Certamente irei com você”</h1>' +
    '<p>Um texto com uma pergunta retórica? Não deve virar cartão.</p>' +
    '<h2>Para considerar</h2><p>De que maneiras mostraram coragem?</p>' +
    '<h2>Analise mais a fundo</h2>' +
    '<p>1. Como era a vida em Israel? (w15 1/8 13 § 6)</p>' +
    '<h2>Medite no que aprendeu</h2>' +
    '<li>Por que Débora precisou de coragem? (Juí. 4:4)</li>' +
    '<h2>Pense no quadro completo</h2>' +
    '<li>O que esse relato me ensina sobre Jeová?</li>' +
    '<h2>Aprenda mais</h2><p>Um outro parágrafo comum.</p>' +
    '</div>';
  const study = extractWolChapter(html, 'wcg', 16, 'https://wol.jw.org/pt/wol/d/r5/lp-t/1102025916');
  assert.ok(study);
  const questions = study.content.filter(item => item.kind === 'question');
  assert.equal(questions.length, 4);
  assert.ok(questions.every(item => item.text.includes('?')));
  assert.equal(study.content.find(item => item.text.startsWith('Um texto com')).kind, 'paragraph');
});

test('inclui pergunta da seção Para considerar e remove Sua resposta da fonte oficial', () => {
  const html = '<p>wcg cap. 16</p><div class="bodyTxt">' +
    '<h1>“Certamente irei com você”</h1>' +
    '<p>Parágrafo da narrativa da história.</p>' +
    '<h3>Para considerar:</h3>' +
    '<p>De que maneiras Baraque e Débora mostraram coragem? Sua resposta</p>' +
    '<h2>Analise mais a fundo</h2>' +
    '<li>1. Como era a vida em Israel? (w15 1/8 13) Sua resposta</li>' +
    '<li>3. Em que sentido? (Juí. 5:7) A Sua resposta</li>' +
    '<h2>Medite no que aprendeu</h2>' +
    '<li>Por que precisou de coragem? B Sua resposta Imagem B</li>' +
    '<h2>Aprenda mais</h2><p>Texto adicional da publicação.</p>' +
    '</div>';
  const chapter = extractWolChapter(html, 'wcg', 16,
    'https://wol.jw.org/pt/wol/d/r5/lp-t/1102025916');
  assert.ok(chapter);
  const questions = chapter.content.filter(item => item.kind === 'question');
  assert.equal(questions.length, 4);
  assert.equal(questions[0].text, 'De que maneiras Baraque e Débora mostraram coragem?');
  assert.equal(questions[1].text, '1. Como era a vida em Israel? (w15 1/8 13)');
  assert.equal(questions[2].text, '3. Em que sentido? (Juí. 5:7)');
  assert.equal(questions[3].text, 'Por que precisou de coragem?');
});

test('a referência da apostila traz introdução, linha do tempo e capítulo na ordem',async()=>{
  for(const ref of ['wcg introdução da seção 2, linha do tempo e capítulo22','wcg introdução da seção 2, linha do tempo e cap. 22']) {
    const data=await loadCongregationStudy(ref,'',async url=>{
      const id=url.split('=').pop();
      const name=id.endsWith('63')?'SEÇÃO 2':id.endsWith('64')?'':'22 JONATÃ';
      const title=id.endsWith('64')?'Seção 2: Linha do tempo':'Leitura';
      return {ok:true,url,text:async()=>'<div id="mid'+id+'"><header><p class="contextTtl">'+name+'</p><h1>'+title+'</h1></header><div class="bodyTxt"><p>Texto</p><div class="stdPullQuote"><p>Destaque</p></div><h2>Para considerar:</h2><p>Pergunta?</p><figure><span data-zoom="https://cms-imgp.jw-cdn.org/img/test.jpg"></span></figure><h2>Aprenda mais</h2><p>Extra</p></div></div>'};
    });
    assert.deepEqual(data.supplements.map(p=>p.label),['Introdução da seção 2','Linha do tempo']);
    assert.ok(data.supplements.every(p=>p.content.length));
    assert.equal(data.chapters[0].name,'JONATÃ');
    assert.deepEqual(data.chapters[0].content.map(b=>b.kind),['paragraph','highlight','heading','question','image']);
  }
});
