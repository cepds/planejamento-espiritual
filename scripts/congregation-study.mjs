// Resolve as partes do Estudo Bíblico de Congregação nas publicações oficiais.
// Apenas o livro "wcg" possui mapeamento WOL conhecido; outros livros permanecem
// com a referência e o link da programação, sem inventar capítulos/endereços.
const WC_G_BOOK = 'Ande Corajosamente com Deus';
const WC_G_TOC = 'https://www.jw.org/pt/biblioteca/livros/ande-corajosamente-com-deus/';
const VERIFIED_WCG_CHAPTERS = {
  16: {
    title: '“Certamente irei com você”',
    url: 'https://www.jw.org/pt/biblioteca/livros/ande-corajosamente-com-deus/dos-patriarcas-ao-tempo-dos-juizes/baraque-e-debora-certamente-irei-com-voce/'
  },
  17: {
    title: '“A mais abençoada das mulheres”',
    url: 'https://wol.jw.org/pt/wol/d/r5/lp-t/1102025917'
  }
};

function parseCongregationReference(raw) {
  const text = String(raw || '').replace(/\s+/g, ' ').trim();
  const section = text.match(/\bwcg\s+introdu[çc][ãa]o\s+da\s+se[çc][ãa]o\s*(\d+)/i);
  const normalized = section ? text.replace(/^.*?(?=cap(?:[íi]tulos?|s)?\.?\s*\d)/i,'wcg ') : text;
  const match = normalized.match(/\b([a-z]{2,8})\s+cap(?:[íi]tulos?|s)?\.?\s*(\d{1,3})(.*)$/i);
  if (!match) return null;
  const bookCode = match[1].toLowerCase();
  const first = Number(match[2]);
  if (!first || first > 999) return null;
  const chapters = [first];
  let tail = match[3];
  while (chapters.length < 5) {
    const continued = tail.match(/^\s*([-–—ae,&])\s*(\d{1,3})(?=\s|$|[.,;)])/i);
    if (!continued) break;
    const next = Number(continued[2]);
    const previous = chapters[chapters.length - 1];
    if (!next || next <= previous) break;
    const start = /^[-–—a]$/i.test(continued[1]) ? previous + 1 : next;
    for (let n = start; n <= next && chapters.length < 5; n++) chapters.push(n);
    tail = tail.slice(continued[0].length);
  }
  return { bookCode, chapters, reference: text, section:section ? Number(section[1]) : null, timeline:/linha do tempo/i.test(text) };
}

function decodeHtmlText(value) {
  return String(value || '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, digits) => String.fromCodePoint(Number(digits)))
    .replace(/&(?:nbsp|thinsp);/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/&ldquo;/gi, '“').replace(/&rdquo;/gi, '”')
    .replace(/&lsquo;/gi, '‘').replace(/&rsquo;/gi, '’')
    .replace(/&mdash;/gi, '—').replace(/&ndash;/gi, '–')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractElementByClass(html, className) {
  const start = new RegExp('<(div|article|section)\\b[^>]*class=["\\x27][^"\\x27]*\\b' + className +
    '\\b[^"\\x27]*["\\x27][^>]*>', 'i').exec(html);
  if (!start) return '';
  const tag = start[1].toLowerCase();
  const pattern = new RegExp('<\\/?' + tag + '\\b[^>]*>', 'gi');
  pattern.lastIndex = start.index + start[0].length;
  let nesting = 1;
  let token;
  while ((token = pattern.exec(html))) {
    if (/^<\//.test(token[0])) nesting -= 1;
    else if (!/\/>$/.test(token[0])) nesting += 1;
    if (!nesting) return html.slice(start.index + start[0].length, token.index);
  }
  return '';
}

function wcgBlocks(html) {
  const header = html.match(/<header>([\s\S]*?)<\/header>/i)?.[1] || '';
  const body = extractElementByClass(html, 'bodyTxt') ||
    extractElementByClass(html, 'document') || extractElementByClass(html, 'article');
  const content = [];
  const name = decodeHtmlText(header.match(/<p\b[^>]*contextTtl[^>]*>([\s\S]*?)<\/p>/i)?.[1])
    .replace(/^\d+\s*/, '');
  const title = decodeHtmlText(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]);
  const figures = [...header.matchAll(/<figure\b[^>]*>[\s\S]*?<\/figure>/gi)].map(m=>m[0]).join('');
  const source = (figures + body).replace(/<li\b[^>]*>\s*(?!\s*<)([^<]+)<\/li>/gi,'<p>$1</p>');
  let questions = false;
  for (const match of source.matchAll(/<(figure|table|p|h[1-6])\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const [raw, tag, inner] = match;
    if (tag === 'figure') {
      const url = inner.match(/data-zoom="(https:\/\/cms-imgp\.jw-cdn\.org\/img\/[^"]+)"/i)?.[1] ||
        inner.match(/data-img-size-lg="(https:\/\/cms-imgp\.jw-cdn\.org\/img\/[^"]+)"/i)?.[1];
      if (!url || /suppressZoom/.test(inner)) continue;
      const alt = decodeHtmlText(inner.match(/\balt="([^"]*)"/i)?.[1]);
      const caption = decodeHtmlText(inner.match(/<figcaption[^>]*>([\s\S]*?)<\/figcaption>/i)?.[1]).replace(/\s+:/g,':').replace(/(\d)\s+\.(\d)/g,'$1.$2');
      const credit = decodeHtmlText(inner.match(/<p\b[^>]*imgCredit[^>]*>([\s\S]*?)<\/p>/i)?.[1]);
      content.push({kind:'image',text:caption,alt,credit,url});
      continue;
    }
    if (tag === 'table') {
      const rows = [...inner.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(row =>
        [...row[1].matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi)].map(cell=>decodeHtmlText(cell[1].replace(/<a\b[^>]*class="fn"[^>]*>(.*?)<\/a>/gi,' [$1]'))));
      if (rows.length) content.push({kind:'table',text:'',rows});
      continue;
    }
    const text = decodeHtmlText(inner).replace(/\s+(?:[A-Z]\s+)?Sua resposta(?:\s+Imagem\s+[A-Z])?\s*$/i, '').trim();
    if (!text || /^(Sua resposta|REPRODUZIR|Compartilhar|Edição impressa)$/i.test(text)) continue;
    let kind = 'paragraph';
    if (/^h/i.test(tag)) {
      if (/^Aprenda mais\b/i.test(text)) break;
      kind = 'heading';
      questions = /^(Para considerar|Analise mais a fundo|Medite no que aprendeu|Pense no quadro completo)/i.test(text);
    } else if (/stdPullQuote[^>]*>\s*$/i.test(source.slice(Math.max(0,match.index-600),match.index))) {
      kind = 'highlight';
    } else if (text.includes('?') && (questions || /^\d{1,2}\.\s/.test(text))) kind = 'question';
    const emphasis = [...inner.matchAll(/<(strong|em)\b[^>]*>([\s\S]*?)<\/\1>/gi)]
      .map(m=>({tag:m[1],text:decodeHtmlText(m[2])})).filter(m=>m.text && text.includes(m.text));
    content.push({kind,text,...(kind==='paragraph' && emphasis.length ? {emphasis} : {})});
  }
  for (const note of extractElementByClass(html,'groupFootnote').matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) {
    content.push({kind:'note',text:decodeHtmlText(note[1])});
  }
  return {name,title,content,sourceNumber:Number(decodeHtmlText(header.match(/<p\b[^>]*contextTtl[^>]*>([\s\S]*?)<\/p>/i)?.[1]).match(/^\d+/)?.[0]) || null};
}

function extractWolChapter(html, bookCode, number, url) {
  const entire = decodeHtmlText(html);
  if (bookCode !== 'wcg' ||
      !new RegExp('\\bwcg\\s+cap\\.?\\s*' + number + '\\b', 'i').test(entire)) return null;
  const parsed = wcgBlocks(html);
  if (!parsed.title || parsed.content.length < 5 || !parsed.content.some(b=>b.kind==='paragraph')) return null;
  return {number,url,...parsed};
}

async function illustratedPage(id, fetchPage) {
  const url = 'https://www.jw.org/finder?wtlocale=T&docid=' + id;
  try {
    const response = await fetchPage(url, {signal:AbortSignal.timeout(18000)});
    if (!response.ok) return null;
    const html = await response.text();
    if (!html.includes('mid'+id) || !html.includes('bodyTxt')) return null;
    return {...wcgBlocks(html),url:response.url || url};
  } catch { return null; }
}


// Usa os intervalos oficiais da apostila, sem depender de uma edição ou livro específico.
function assignedReading(html, first, last) {
  const title = decodeHtmlText(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]);
  html = html.replace(/(\s[\w-]+)=\x27([^\x27"<>]*)\x27/g, '$1="$2"');
  const box = html.match(new RegExp('<div\\b[^>]*data-pid="'+first+'"[^>]*boxTtl[^>]*>([\\s\\S]*?)</div>','i'));
  if (box) {
    const body = extractElementByClass(html.slice(box.index + box[0].length),'boxContent');
    return {title:decodeHtmlText(box[1]),content:wcgBlocks('<div class="bodyTxt">'+body+'</div>').content};
  }
  const blocks = [...html.matchAll(/<(p|h[2-6])\b([^>]*?)data-pid="(\d+)"([^>]*)>([\s\S]*?)<\/\1>/gi)];
  const related = new Map(blocks.filter(m=>/\bqu\b/.test(m[2]+m[4])).map(m=>[Number(m[3]),decodeHtmlText(m[5])]));
  const seen = new Set();
  const content = [];
  for (const match of blocks) {
    const [raw,tag,before,id,after,inner] = match;
    if (Number(id)<first || Number(id)>last || related.has(Number(id))) continue;
    const links = (before+after).match(/data-rel-pid="\[([\d, ]+)\]"/)?.[1] || '';
    for (const key of links.split(',').map(Number)) {
      if (related.has(key) && !seen.has(key)) {
        content.push({kind:'question',text:related.get(key)});
        seen.add(key);
      }
    }
    const number = inner.match(/data-pnum="(\d+)"/)?.[1];
    const text = decodeHtmlText(inner.replace(/<span\b[^>]*data-pnum="\d+"[^>]*>[\s\S]*?<\/span>/i,''));
    if (!text || /^Sua resposta$/i.test(text)) continue;
    const emphasis = [...inner.matchAll(/<(strong|em)\b[^>]*>([\s\S]*?)<\/\1>/gi)]
      .map(m=>({tag:m[1],text:decodeHtmlText(m[2])})).filter(m=>m.text && text.includes(m.text));
    const response = /^\s*<(?:div|section)\b[^>]*class="[^"]*gen-field/i.test(html.slice(match.index+raw.length,match.index+raw.length+200));
    const kind = response ? 'question' : tag!=='p' || (!number && /^\d+\.\s/.test(text) && text===text.toUpperCase()) ? 'heading' : 'paragraph';
    content.push({kind,text,number,emphasis});
  }
  if (content[0]?.kind === 'heading' && /^Lições do livro/i.test(content[0].text)) return {title:content.shift().text,content};
  return {title,content};
}

async function linkedStudy(raw, meetingUrl, request, programHtml) {
  const code = raw.trim().match(/^([a-z][a-z0-9-]{1,11})\s/i)?.[1];
  if (!code || !/^https:\/\/wol\.jw\.org\/pt\/wol\/meetings\//.test(meetingUrl)) return null;
  const read = async url => {
    const response = await request(url,{signal:AbortSignal.timeout(15000)});
    if (!response.ok) throw new Error('HTTP '+response.status);
    return response.text();
  };
  try {
    let program = programHtml;
    if (!program) {
      const calendar = await read(meetingUrl);
      const id = calendar.match(/pub-mwb\s+docId-(\d+)\b/i)?.[1];
      if (!id) return null;
      program = await read('https://www.jw.org/finder?wtlocale=T&docid='+id);
    }
    const start = program.search(/Estudo bíblico de congregação/i);
    if (start<0) return null;
    const part = program.slice(start).split(/Comentários finais/i)[0];
    const cache = new Map();
    const chapters = [];
    for (const [,attrs,labelHtml] of part.matchAll(/<a\b([^>]+)>([\s\S]*?)<\/a>/gi)) {
      const properties = attrs.replaceAll("'", '"');
      if (!properties.includes('pub-'+code+'"')) continue;
      const path = properties.match(/href="(\/pt\/biblioteca\/[^"]+)"/)?.[1];
      const range = properties.match(/data-highlightrange="p(\d+)(?:-p(\d+))?"/);
      if (!path || !range) continue;
      const url = new URL(path,'https://www.jw.org');
      if (url.origin !== 'https://www.jw.org') continue;
      const page = url.origin+url.pathname;
      const label = decodeHtmlText(labelHtml);
      const entry = {number:'p'+range[1],label,title:label,url:url.href,content:[]};
      try {
        if (!cache.has(page)) cache.set(page,await read(page));
        const parsed = assignedReading(cache.get(page),Number(range[1]),Number(range[2] || range[1]));
        if (parsed.title) Object.assign(entry,parsed);
      } catch(error) { console.warn(label,error.message); }
      chapters.push(entry);
    }
    return chapters.length ? {bookCode:code,reference:raw,sourceUrl:meetingUrl,chapters} : null;
  } catch(error) { console.warn('Leituras indicadas:',error.message); return null; }
}

async function loadCongregationStudy(raw, fallbackUrl, fetchPage = fetch, programHtml = '') {
  const reference = parseCongregationReference(raw);
  if (!reference) return linkedStudy(String(raw || ''),fallbackUrl,fetchPage,programHtml);
  const supported = reference.bookCode === 'wcg';
  const collection = supported ? WC_G_BOOK : null;
  const supplements = [];
  if (supported && reference.section >= 1 && reference.section <= 3) {
    const section = reference.section;
    for (const timeline of reference.timeline ? [false,true] : [false]) {
      const url = 'https://wol.jw.org/pt/wol/d/r5/lp-t/' + (1102025959 + 2*section + Number(timeline));
      const label = timeline ? 'Linha do tempo' : 'Introdução da seção ' + section;
      const part = {label,number:'section-'+section+(timeline?'-time':''),url,title:label,content:[]};
      try {
        const parsed = await illustratedPage(url.split('/').pop(), fetchPage);
        if (parsed) {
          if (new RegExp('seção\\s*'+section+'\\b','i').test(parsed.name+' '+parsed.title) &&
              /linha do tempo/i.test(parsed.title) === timeline && parsed.content.length) {
            Object.assign(part,parsed,{name:''});
          }
        }
      } catch (error) { console.warn(label,error.message); }
      supplements.push(part);
    }
  }
  const chapters = [];
  for (const number of reference.chapters) {
    const known = supported ? VERIFIED_WCG_CHAPTERS[number] : null;
    const fallback = {
      number, title: known?.title || ('Capítulo ' + number),
      url: known?.url || (supported ? WC_G_TOC : fallbackUrl),
      content: []
    };
    if (supported && number >= 1 && number <= 54) {
      const page = await illustratedPage(1102025900 + number,fetchPage);
      if (page?.title && page.sourceNumber === number && page.name && page.content.length >= 5 && page.content.some(b=>b.kind==='paragraph')) {
        chapters.push({number,...page});
        continue;
      }
      const wolUrl = 'https://wol.jw.org/pt/wol/d/r5/lp-t/' + (1102025900 + number);
      try {
        const response = await fetchPage(wolUrl, { signal: AbortSignal.timeout(17000) });
        if (response.ok) {
          const resolved = extractWolChapter(await response.text(), 'wcg', number, wolUrl);
          if (resolved) {
            chapters.push({
              ...resolved,
              url: known?.url || wolUrl
            });
            continue;
          }
        }
      } catch (error) {
        console.warn('Capítulo oficial não carregado:', number, error.message);
      }
    }
    chapters.push(fallback);
  }
  return {
    supplements, bookCode: reference.bookCode,
    reference: reference.reference,
    bookTitle: collection || ('Publicação ' + reference.bookCode),
    chapters,
    bookUrl: supported ? WC_G_TOC : fallbackUrl,
    sourceUrl: fallbackUrl
  };
}

export { parseCongregationReference, extractWolChapter, loadCongregationStudy };

