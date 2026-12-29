import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { inflateRawSync } from 'node:zlib';
import { familyExpansion } from './family-expansion.mjs';
import { loadCongregationStudy } from './congregation-study.mjs';
import { extractLifeVideoDiscussions, addLifeVideoPosters } from './midweek-videos.mjs';
import { meetingExceptions, specialMeetingFor, matchesSpecialMeeting } from './meeting-calendar.mjs';

const contentFile = new URL('../data/content.json', import.meta.url);
const months = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const familyCatalog = [
  {
    "topic": "Preparação espiritual",
    "title": "Como se preparar espiritualmente agora",
    "prompt": "Fortaleçam a perseverança, a compaixão e o amor nas situações comuns do dia a dia.",
    "articleUrl": "https://www.jw.org/pt/biblioteca/revistas/sentinela-estudo-julho-2023/Voc%C3%AA-est%C3%A1-pronto-para-a-grande-tribula%C3%A7%C3%A3o/",
    "sourceTitle": "Você está pronto para a grande tribulação?",
    "reading": "Lucas 21:19; Colossenses 3:12; 1 Tessalonicenses 4:9, 10",
    "doThis": "Treinar a perseverança nas dificuldades atuais e oferecer ajuda a quem precisa.",
    "avoidThis": "Adiar o desenvolvimento dessas qualidades até surgir uma crise.",
    "questions": [
      "Qual dificuldade atual pode nos ensinar a perseverar?",
      "Como podemos demonstrar compaixão de maneira concreta?"
    ],
    "action": "Escolham uma pessoa para ajudar nesta semana e combinem como farão isso.",
    "videoUrl": null
  },
  {
    "topic": "Fé e coragem",
    "title": "Construir confiança antes das dificuldades",
    "prompt": "Uma rotina de oração e estudo pode fortalecer a confiança em Jeová sem alimentar medo do futuro.",
    "articleUrl": "https://www.jw.org/pt/biblioteca/revistas/sentinela-estudo-julho-2019/prepare-se-agora-para-a-perseguicao/",
    "sourceTitle": "Prepare-se agora para a perseguição",
    "reading": "Hebreus 13:5, 6; Salmo 56:3, 4",
    "doThis": "Conhecer melhor a Jeová e conversar com ele sobre os próprios receios.",
    "avoidThis": "Ficar imaginando cenários assustadores como se já fossem certos.",
    "questions": [
      "Que motivos temos para confiar no cuidado de Jeová?",
      "Qual hábito de estudo precisamos fortalecer?"
    ],
    "action": "Reservem um horário realista para ler e conversar sobre um texto encorajador.",
    "videoUrl": null
  },
  {
    "topic": "Exemplo de fé • Abraão",
    "title": "Abraão: confiar e promover a paz",
    "prompt": "Observem como a fé pode orientar decisões quando é preciso fazer concessões.",
    "articleUrl": "https://www.jw.org/pt/biblioteca/revistas/w20040515/Abra%C3%A3o-e-Sara-Voc%C3%AA-pode-ter-f%C3%A9-igual-%C3%A0-deles/",
    "sourceTitle": "Abraão e Sara — Você pode ter fé igual à deles!",
    "reading": "Gênesis 13:5-17; Hebreus 11:8",
    "doThis": "Valorizar a paz e considerar os interesses de outros ao decidir.",
    "avoidThis": "Insistir em ter vantagem pessoal a qualquer custo.",
    "questions": [
      "O que a proposta de Abraão a Ló revela sobre sua confiança?",
      "Em que situação poderíamos ceder para preservar a paz?"
    ],
    "action": "Identifiquem uma decisão em que possam demonstrar consideração e confiança em Jeová.",
    "videoUrl": null
  },
  {
    "topic": "Exemplo de firmeza • José",
    "title": "José: manter a lealdade sob pressão",
    "prompt": "Estudem como José protegeu sua amizade com Deus diante de uma tentação persistente.",
    "articleUrl": "https://www.jw.org/pt/biblioteca/revistas/wp20141101/jose-biblia/",
    "sourceTitle": "José — “Como poderia eu cometer esta grande maldade?”",
    "reading": "Gênesis 39:7-12",
    "doThis": "Definir limites claros e se afastar de situações que favoreçam uma conduta errada.",
    "avoidThis": "Justificar uma concessão porque ninguém está vendo ou porque a pressão se repete.",
    "questions": [
      "O que motivou José a dizer não?",
      "Que limite prático pode proteger nossa lealdade hoje?"
    ],
    "action": "Escolham um limite para conversas, entretenimento ou relacionamentos e coloquem em prática.",
    "videoUrl": null
  },
  {
    "topic": "Exemplo de alerta • Mulher de Ló",
    "title": "Não deixar as coisas materiais dirigir a vida",
    "prompt": "Usem o alerta de Jesus para avaliar prioridades, sem presumir motivos que a Bíblia não explica.",
    "articleUrl": "https://www.jw.org/pt/biblioteca/jw-apostila-do-mes/agosto-2018-mwb/programa-reuniao-ago6-12/lembre-se-da-mulher-lo-perguntas/",
    "sourceTitle": "Lembre-se da Mulher de Ló",
    "reading": "Gênesis 19:17, 26; Lucas 17:31, 32; Mateus 6:24, 33",
    "doThis": "Examinar se o desejo de conforto ou de possuir mais está ocupando o lugar das atividades espirituais.",
    "avoidThis": "Permitir que a busca por bens determine todas as escolhas.",
    "questions": [
      "Qual é o alerta de Jesus para nós?",
      "Há algo na nossa rotina que mostra prioridades fora de equilíbrio?"
    ],
    "action": "Revejam um compromisso ou objetivo material e ajustem o que estiver prejudicando a rotina espiritual.",
    "videoUrl": null
  },
  {
    "topic": "Exemplo de perseverança • Pedro",
    "title": "Pedro: aprender com os erros e continuar",
    "prompt": "O exemplo de Pedro ajuda a encarar as próprias fraquezas sem desistir de melhorar.",
    "articleUrl": "https://www.jw.org/pt/biblioteca/revistas/sentinela-estudo-setembro-2023/Assim-como-Pedro-n%C3%A3o-desista/",
    "sourceTitle": "Assim como Pedro, não desista!",
    "reading": "Lucas 22:31, 32; João 21:15-17",
    "doThis": "Aceitar ajuda e correção, reconhecer falhas e continuar se esforçando.",
    "avoidThis": "Concluir que um erro torna impossível voltar a agir com fé.",
    "questions": [
      "Como Jesus mostrou que não havia desistido de Pedro?",
      "Que ajuda precisamos aceitar para continuar melhorando?"
    ],
    "action": "Definam um passo pequeno e concreto para trabalhar uma dificuldade nesta semana.",
    "videoUrl": null
  },
  {
    "topic": "Exemplo de bom senso • Abigail",
    "title": "Abigail: acalmar conflitos com sensatez",
    "prompt": "Comparem a atitude conciliadora de Abigail com a grosseria de Nabal e a reação impulsiva de Davi.",
    "articleUrl": "https://www.jw.org/pt/biblioteca/revistas/a-sentinela-estudo-junho-2017/abigail-uma-mulher-sensata/",
    "sourceTitle": "Uma mulher sensata",
    "reading": "1 Samuel 25:14-19, 23-35",
    "doThis": "Agir com respeito, reconhecer a ajuda recebida e procurar acalmar situações tensas.",
    "avoidThis": "Responder com grosseria ou tomar decisões enquanto se está dominado pela raiva.",
    "questions": [
      "Como Abigail ajudou Davi a reconsiderar sua reação?",
      "Que resposta poderia diminuir a tensão em uma conversa nossa?"
    ],
    "action": "Combinem uma maneira respeitosa de fazer uma pausa antes de uma discussão crescer.",
    "videoUrl": null
  },
  {
    "topic": "Exemplos em contraste • Saul e Daniel",
    "title": "Reconhecer limites e evitar a arrogância",
    "prompt": "Comparem a precipitação de Saul com a modéstia de Daniel ao reconhecer a ajuda de Deus.",
    "articleUrl": "https://www.jw.org/pt/biblioteca/revistas/sentinela-estudo-agosto-2020/Seja-humilde-e-modesto-ao-andar-com-Deus/",
    "sourceTitle": "Seja humilde e modesto ao andar com Deus",
    "reading": "1 Samuel 13:8-14; Daniel 2:26-28",
    "doThis": "Reconhecer limitações e buscar orientação antes de agir.",
    "avoidThis": "Deixar a impaciência justificar atitudes arrogantes ou atribuir todo mérito a si mesmo.",
    "questions": [
      "Como a impaciência influenciou a decisão de Saul?",
      "O que podemos aprender com a resposta de Daniel?"
    ],
    "action": "Antes de uma decisão importante, pesquisem um princípio bíblico e conversem sobre como aplicá-lo.",
    "videoUrl": null
  },
  ...familyExpansion
];
// Preserve the eight existing study dates and the Abigail study on 3 Nov 2026.
const previousCategories = [
  'Perseverança', 'Perseverança', 'Exemplos do passado', 'Exemplos do passado',
  'Princípios', 'Perseverança', 'Exemplos do passado', 'Princípios'
];
familyCatalog.forEach((item, index) => {
  if (!item.category) item.category = previousCategories[index] || 'Princípios';
});
const familyStart = new Date(Date.UTC(2026, 8, 22));
const familyEnd = '2027-08-31';

async function fetchWithTimeout(url) {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60000);
    try {
      const response = await fetch(url, { signal: controller.signal });
      if (response.ok) return response;

      const error = new Error(`Fonte oficial respondeu HTTP ${response.status}: ${url}`);
      const retryable = [408, 425, 429, 500, 502, 503, 504].includes(response.status);
      error.retryable = retryable;
      if (!retryable || attempt === 3) throw error;
      lastError = error;
    } catch (error) {
      lastError = error;
      if (error.retryable === false || attempt === 3) throw error;
    } finally {
      clearTimeout(timeout);
    }
    await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
  }
  throw lastError;
}

function decodeHtml(value) {
  return value
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&([a-z]+);/gi, (_, entity) => ({ aacute: 'á', agrave: 'à', atilde: 'ã', eacute: 'é', ecirc: 'ê', iacute: 'í', oacute: 'ó', ocirc: 'ô', otilde: 'õ', uacute: 'ú', ccedil: 'ç', ldquo: '“', rdquo: '”', mdash: '—' }[entity.toLowerCase()] || _))
    .replace(/\s+/g, ' ')
    .trim();
}

function rtfToText(value) {
  return value
    .replace(/\\u(-?\d+)\?/g, (_, code) => String.fromCodePoint(Number(code) < 0 ? Number(code) + 65536 : Number(code)))
    .replace(/\\par[d]?/g, '\n')
    .replace(/\\'[0-9a-f]{2}/gi, '')
    .replace(/\\[a-z]+-?\d* ?/gi, '')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function rtfToParagraphs(value) {
  return value
    .replace(/\{\\\*\\fldinst\s+\{HYPERLINK "[^"]+"\s*\}\}/g, '')
    .replace(/\\u(-?\d+)\?/g, (_, code) => String.fromCodePoint(Number(code) < 0 ? Number(code) + 65536 : Number(code)))
    .replace(/\\par[d]?/g, '\n')
    .replace(/\\tab/g, ' ')
    .replace(/\\'[0-9a-f]{2}/gi, '')
    .replace(/\\[a-z]+-?\d* ?/gi, '')
    .replace(/[{}]/g, '')
    .split(/\n+/)
    .map((paragraph) => paragraph.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n\n');
}

function normalizeReferences(value) {
  return value
    .replace(/ cap[ií]tulo (\d+) vers[ií]culos? (\d+) a (\d+)/gi, ' $1:$2-$3')
    .replace(/ cap[ií]tulo (\d+) vers[ií]culos? (\d+), (\d+)/gi, ' $1:$2, $3')
    .replace(/ cap[ií]tulo (\d+) vers[ií]culo (\d+)/gi, ' $1:$2');
}

function extractStudyPoints(rtf, treasure) {
  const paragraphs = rtf.split(/\\par/).map(rtfToText).map((item) => item.replace(/^d(?=[A-ZÀ-Ú0-9“])/, '')).filter(Boolean);
  const start = paragraphs.findIndex((item) => item.includes(`1. ${treasure}`));
  if (start < 0) return [];
  const candidates = paragraphs.slice(start + 1).filter((item) => !item.includes('[Texto') && !item.includes('[Imagem') && !item.includes('[Fim')).filter((item) => !/^d?2\. /.test(item));
  return candidates.filter((item) => item.length > 35 && item.length < 260).slice(0, 3);
}

function mondayOf(date) {
  const value = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const shift = (value.getUTCDay() + 6) % 7;
  value.setUTCDate(value.getUTCDate() - shift);
  return value;
}

function wolMeetingUrl(date) {
  const value = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = value.getUTCDay() || 7;
  value.setUTCDate(value.getUTCDate() + 4 - day);
  const year = value.getUTCFullYear();
  const yearStart = new Date(Date.UTC(year, 0, 1));
  const week = Math.ceil((((value - yearStart) / 86400000) + 1) / 7);
  return `https://wol.jw.org/pt/wol/meetings/r5/lp-t/${year}/${week}`;
}

function dateInSaoPaulo(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(now).filter((part) => part.type !== 'literal').map((part) => [part.type, Number(part.value)]));
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
}

function midweekTargetDate(date) {
  const monday = mondayOf(date);
  if (date.getUTCDay() === 0 || date.getUTCDay() >= 5) monday.setUTCDate(monday.getUTCDate() + 7);
  return monday;
}

function dailyHeadingPattern(date) {
  const weekday = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'][date.getUTCDay()];
  return new RegExp(`${weekday}, ${date.getUTCDate()}(?:\\.º)? de ${months[date.getUTCMonth()]}`);
}

async function getDaily(date) {
  const year = date.getUTCFullYear();
  const mediaUrl = `https://b.jw-cdn.org/apis/pub-media/GETPUBMEDIALINKS?pub=es${String(year).slice(-2)}&langwritten=T&output=json`;
  const media = await (await fetchWithTimeout(mediaUrl)).json();
  const monthFile = media.files?.T?.RTF?.find((file) => file.track === date.getUTCMonth() + 1 && file.hasTrack);
  if (!monthFile?.file?.url) throw new Error(`Texto diário de ${months[date.getUTCMonth()]} não encontrado no JW.org.`);
  const rtf = await (await fetchWithTimeout(monthFile.file.url)).text();
  const text = rtfToParagraphs(rtf);
  const headingPattern = dailyHeadingPattern(date);
  const heading = text.match(headingPattern);
  if (heading?.index === undefined) throw new Error(`Texto diário de ${date.toISOString().slice(0, 10)} não localizado no arquivo oficial.`);
  const remaining = text.slice(heading.index + heading[0].length).trim();
  const nextHeading = remaining.match(/\n\n(?:Domingo|Segunda-feira|Terça-feira|Quarta-feira|Quinta-feira|Sexta-feira|Sábado), \d{1,2}(?:\.º)? de /)?.index;
  const section = normalizeReferences((nextHeading === undefined ? remaining : remaining.slice(0, nextHeading)).trim());
  const paragraphs = section.split(/\n\n+/).filter(Boolean);
  const devotional = paragraphs.shift() || '';
  const separator = devotional.lastIndexOf(' — ');
  const verse = separator > 0 ? devotional.slice(0, separator).trim() : devotional;
  const reference = separator > 0 ? devotional.slice(separator + 3).trim() : '';
  const content = paragraphs.join('\n\n');
  if (!verse || !reference || !content) throw new Error('Texto diário retornou formato inesperado no arquivo oficial.');
  return {
    date: date.toISOString().slice(0, 10), verse, reference, content,
    url: `https://wol.jw.org/pt/wol/h/r5/lp-t/${year}/${date.getUTCMonth() + 1}/${date.getUTCDate()}`
  };
}

function tuesdayOf(date) {
  const value = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const shift = (value.getUTCDay() - 2 + 7) % 7;
  value.setUTCDate(value.getUTCDate() - shift);
  return value;
}

function familyWorshipFor(date) {
  const tuesday = tuesdayOf(date);
  const weeks = Math.max(0, Math.floor((tuesday - familyStart) / (7 * 24 * 60 * 60 * 1000)));
  const item = familyCatalog[weeks % familyCatalog.length];
  return { ...item, weekOf: tuesday.toISOString().slice(0, 10), sequence: weeks + 1, scheduleThrough: familyEnd };
}

function familyUpcomingFor(date, count = familyCatalog.length) {
  const current = tuesdayOf(date);
  return Array.from({ length: count }, (_, index) => {
    const next = new Date(current);
    next.setUTCDate(next.getUTCDate() + (index * 7));
    return familyWorshipFor(next);
  });
}

// Full dated library, including earlier weeks, allows swapping the current
// study with the lesson programmed for any other date.
function familyScheduleFor(date = familyStart) {
  const end = new Date(Math.max(Date.parse(familyEnd), tuesdayOf(date).getTime()+54*7*86400000));
  const weeks = Math.floor((end - familyStart) / (7 * 86400000)) + 1;
  return Array.from({ length: weeks }, (_, index) => {
    const slot = new Date(familyStart);
    slot.setUTCDate(slot.getUTCDate() + index * 7);
    return {...familyWorshipFor(slot),scheduleThrough:end.toISOString().slice(0,10)};
  });
}

async function getOpenGraphImage(url) {
  // Imagens são complementares: não atrasar a atualização das leituras.
  const response = await fetch(url, { signal: AbortSignal.timeout(14000) });
  if (!response.ok) return null;
  const html = await response.text();
  const tags = html.match(/<meta\s+[^>]*>/gi) || [];
  const tag = tags.find((value) => /(?:property|name)=["']og:image["']/i.test(value));
  return tag?.match(/content=["']([^"']+)["']/i)?.[1] || null;
}

async function addFamilyVisuals(item) {
  const publicationImageUrl = item.coverUrl || await getOpenGraphImage(item.articleUrl).catch(() => null);
  const videoImageUrl = !item.videoUrl ? null : item.videoUrl === item.articleUrl
    ? publicationImageUrl
    : await getOpenGraphImage(item.videoUrl).catch(() => null);
  return { ...item, publicationImageUrl, videoImageUrl };
}

function issueCode(date, offset = 0) {
  const value = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1));
  return `${value.getUTCFullYear()}${String(value.getUTCMonth() + 1).padStart(2, '0')}`;
}

function studyRange(title) {
  const normalized = decodeHtml(String(title || '')).toLowerCase()
    .replace(/&(?:ndash|mdash);|&#(?:8211|8212|x2013|x2014);/gi, '–')
    .replace(/&(?:ordm|deg);|&#(?:186|176|xba|xb0);/gi, 'º')
    .replace(/&#(?:160|8239|xa0|x202f);/gi, ' ')
    .replace(/\s+/g, ' ').trim();
  const match = normalized.match(/^(\d{1,2})(?:\s*\.?\s*[º°])?(?:\s+de\s+([a-zç]+)(?:\s+de\s+(\d{4}))?)?\s*(?:a|até|[-–—−])\s*(\d{1,2})(?:\s*\.?\s*[º°])?\s+de\s+([a-zç]+)\s+de\s+(\d{4})\b/i);
  if (!match) return null;
  const [, startDay, explicitStartMonth, explicitStartYear, endDay, endMonthName, endYearText] = match;
  const endMonth = months.indexOf(endMonthName);
  const startMonth = months.indexOf(explicitStartMonth || endMonthName);
  if (startMonth < 0 || endMonth < 0) return null;
  const endYear = Number(endYearText);
  const startYear = explicitStartYear ? Number(explicitStartYear) : startMonth > endMonth ? endYear - 1 : endYear;
  const start = new Date(Date.UTC(startYear, startMonth, Number(startDay)));
  const end = new Date(Date.UTC(endYear, endMonth, Number(endDay)));
  if (start.getUTCDate() !== Number(startDay) || end.getUTCDate() !== Number(endDay) || start > end) return null;
  return { start, end };
}

function matchesStudyWeek(title, monday) {
  const range = studyRange(title);
  return Boolean(range && range.start.getTime() === monday.getTime() &&
    range.end.getTime() - range.start.getTime() === 6 * 86400000);
}

function rangeIncludes(title, date) {
  const range = studyRange(title);
  return Boolean(range && date >= range.start && date <= range.end);
}

function workbookProgramOnly(completeText, title) {
  const paragraphs = completeText.split(/\n\n+/).filter(Boolean);
  const titleIndex = paragraphs.findIndex((paragraph) => paragraph === title);
  const body = titleIndex >= 0 ? paragraphs.slice(titleIndex + 1) : paragraphs;
  const itemIndexes = body
    .map((paragraph, index) => (/^(\d+)\.\s.*\(\d+\s+min\)/i.test(paragraph) ? index : -1))
    .filter((index) => index >= 0);
  const isProgramLabel = (paragraph) => /^(?:Cântico\b|Comentários (?:iniciais|finais)\b|Tesouros da Palavra de Deus$|Faça seu melhor no ministério$|Nossa vida cristã$)/i.test(paragraph);
  const result = [title, ...body.slice(0, itemIndexes[0]).filter(isProgramLabel)];

  function conciseTreasures(segment) {
    const visible = [];
    let chunk = [];
    for (const paragraph of segment) {
      if (/^\[Fim da matéria de referência\.\]$/i.test(paragraph)) {
        const marker = chunk.findIndex((item) => /^\[(?:Texto|Imagem)/i.test(item));
        visible.push(...(marker >= 0 ? chunk.slice(0, marker) : chunk.slice(0, 1)));
        chunk = [];
      } else {
        chunk.push(paragraph);
      }
    }
    const marker = chunk.findIndex((item) => /^\[(?:Texto|Imagem)/i.test(item));
    visible.push(...(marker >= 0 ? chunk.slice(0, marker) : chunk));
    return visible.filter((paragraph) => !/^\[/.test(paragraph));
  }

  itemIndexes.forEach((itemIndex, position) => {
    const heading = body[itemIndex];
    const itemNumber = Number(heading.match(/^(\d+)\./)?.[1]);
    const nextIndex = itemIndexes[position + 1] ?? body.length;
    const between = body.slice(itemIndex + 1, nextIndex);
    const labelIndex = between.findIndex(isProgramLabel);
    const details = labelIndex >= 0 ? between.slice(0, labelIndex) : between;
    const labels = labelIndex >= 0 ? between.slice(labelIndex).filter(isProgramLabel) : [];
    result.push(heading);
    if (itemNumber <= 2) result.push(...conciseTreasures(details));
    else {
      const firstDetail = details.find((paragraph) => !/^\[/.test(paragraph));
      if (firstDetail) result.push(firstDetail);
      if (result.includes('Nossa vida cristã')) {
        for (const line of details) {
          if (/^(?:mostre|assista|veja|reproduza)\s/i.test(line)) break;
          if (line !== firstDetail && /\?\s*$/.test(line) && !line.startsWith('[')) result.push(line.replace(/^[\uE000-\uF8FF•]\s*/u,''));
        }
      }
    }
    result.push(...labels);
  });

  return result.filter(Boolean).join('\n\n');
}

function zipEntries(buffer) {
  const minimumEocdOffset = Math.max(0, buffer.length - 65_557);
  let eocdOffset = buffer.length - 22;
  while (eocdOffset >= minimumEocdOffset && buffer.readUInt32LE(eocdOffset) !== 0x06054b50) eocdOffset -= 1;
  if (eocdOffset < minimumEocdOffset) throw new Error('Arquivo JWPUB invalido.');

  const entries = [];
  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  let offset = buffer.readUInt32LE(eocdOffset + 16);
  for (let index = 0; index < totalEntries; index += 1) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) throw new Error('Diretorio JWPUB invalido.');
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    entries.push({
      name: buffer.toString('utf8', offset + 46, offset + 46 + nameLength),
      compression: buffer.readUInt16LE(offset + 10),
      compressedSize: buffer.readUInt32LE(offset + 20),
      localOffset: buffer.readUInt32LE(offset + 42),
    });
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

function unzipEntry(buffer, entryName) {
  const entry = zipEntries(buffer).find(({ name }) => name === entryName);
  if (!entry) throw new Error(`Arquivo ${entryName} nao encontrado no JWPUB.`);
  const nameLength = buffer.readUInt16LE(entry.localOffset + 26);
  const extraLength = buffer.readUInt16LE(entry.localOffset + 28);
  const dataStart = entry.localOffset + 30 + nameLength + extraLength;
  const data = buffer.subarray(dataStart, dataStart + entry.compressedSize);
  if (entry.compression === 0) return data;
  if (entry.compression === 8) return inflateRawSync(data);
  throw new Error(`Compactacao JWPUB nao suportada: ${entry.compression}.`);
}

async function publicationContentImages(media, track) {
  const jwpubUrl = media.files?.T?.JWPUB?.[0]?.file?.url;
  if (!jwpubUrl) return [];
  const jwpub = Buffer.from(await (await fetchWithTimeout(jwpubUrl)).arrayBuffer());
  const contents = unzipEntry(jwpub, 'contents');
  const documentIds = [...new Set(zipEntries(contents)
    .map(({ name }) => name.match(/^(\d+)_univ_cnt_1\.jpg$/)?.[1])
    .filter(Boolean))].sort((a, b) => Number(a) - Number(b));
  const trackIndex = Number(track);
  if (!Number.isInteger(trackIndex) || trackIndex < 0) return [];
  const documentId = documentIds[trackIndex];
  if (!documentId) return [];
  return zipEntries(contents)
    .map(({ name }) => name)
    .filter((name) => new RegExp(`^${documentId}_univ_cnt_\\d+\\.jpg$`).test(name))
    .sort((left, right) => left.localeCompare(right, undefined, { numeric: true }))
    .map((name) => `https://cms-imgp.jw-cdn.org/img/p/${documentId}/univ/art/${name.replace(/\.jpg$/, '_xl.jpg')}`);
}


async function weeklyPublication(monday) {
  const month = monday.getUTCMonth();
  const first = month - month%2;
  const issue = [months[first],months[first+1],monday.getUTCFullYear(),'mwb'].join('-').replace('ç','c');
  const index = 'https://www.jw.org/pt/biblioteca/jw-apostila-do-mes/'+issue+'/';
  const html = async url => {
    const response = await fetch(url,{signal:AbortSignal.timeout(12000)});
    if (!response.ok) throw new Error('HTTP '+response.status);
    return response.text();
  };
  try {
    const list = await html(index);
    for (const [,path] of list.matchAll(/href="(\/pt\/biblioteca\/jw-apostila-do-mes\/[^"]+)"/gi)) {
      const slug = decodeURIComponent(path).toLowerCase().replaceAll('ç','c');
      if (!slug.includes('/'+issue+'/') || !slug.includes('-para-'+monday.getUTCDate()+'-') ||
          !slug.split('-para-').at(-1).includes('-de-'+months[month].replace('ç','c')+'-')) continue;
      const url = 'https://www.jw.org'+path;
      return {url,html:await html(url)};
    }
  } catch (error) { console.warn('Índice da apostila:',error.message); }
  try {
    const calendar = await html(wolMeetingUrl(monday));
    const id = calendar.match(/pub-mwb\s+docId-(\d+)\b/i)?.[1];
    if (id) {
      const url = 'https://www.jw.org/finder?wtlocale=T&docid='+id;
      return {url,html:await html(url)};
    }
  } catch(error) { console.warn('Agenda semanal:',error.message); }
  return null;
}

export function weeklyHtmlText(html) {
  const lines = [];
  const sections = ['Tesouros da Palavra de Deus','Faça seu melhor no ministério','Nossa vida cristã'];
  const body = html.replace(/<figure\b[^>]*>[\s\S]*?<\/figure>/gi,'');
  for (const [,tag,inner] of body.matchAll(/<(h[123]|p)\b[^>]*data-pid="\d+"[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const text = decodeHtml(inner);
    if (!text || /^Sua resposta$/i.test(text)) continue;
    const duration = text.match(/^\((\d+)\s*min\)\s*(.*)/i);
    if (duration && /^\d+\./.test(lines.at(-1))) {
      lines[lines.length-1]+=' ('+duration[1]+' min)';
      if (duration[2]) lines.push(duration[2]);
    } else {
      const section = sections.find(s=>s.toUpperCase()===text.toUpperCase());
      lines.push(section||text);
    }
    if (/^Cântico.*e oração$/i.test(text) && lines.includes('Nossa vida cristã')) break;
  }
  if (!lines.includes('Nossa vida cristã') || !lines[1]) throw new Error('Apostila semanal incompleta');
  const title = lines[0]+' ('+lines[1]+')';
  return {title,completeText:[title,...lines.slice(2)].join('\n\n')};
}

async function getMeeting(date) {
  const monday = mondayOf(date);
  const special = specialMeetingFor(monday.toISOString().slice(0,10),'midweek');
  if (special) return {meeting:special,midweekStudy:special};
  const startMonth = monday.getUTCMonth();
  const issueMonth = startMonth % 2 === 0 ? startMonth + 1 : startMonth;
  const issue = `${monday.getUTCFullYear()}${String(issueMonth).padStart(2, '0')}`;
  const mediaUrl = `https://b.jw-cdn.org/apis/pub-media/GETPUBMEDIALINKS?pub=mwb&issue=${issue}&langwritten=T&output=json`;
  const page = await weeklyPublication(monday);
  const media = await fetchWithTimeout(mediaUrl).then(r=>r.json()).catch(()=>({}));
  const weeklyFiles = media.files?.T?.RTF?.filter((file) => file.hasTrack) || [];
  const prefix = monday.getUTCDate()+' ';
  const current = weeklyFiles.find(file=>decodeHtml(file.title).toLowerCase().startsWith(prefix) &&
    decodeHtml(file.title).toLowerCase().includes('de '+months[startMonth]));
  let rtf = '';
  if (current) {
    try { rtf = await (await fetchWithTimeout(current.file.url)).text(); }
    catch (error) { if (!page) throw error; }
  }
  if (!rtf && !page) throw new Error('Apostila semanal não encontrada.');
  const {title,completeText} = rtf
    ? {title:decodeHtml(current.title),completeText:normalizeReferences(rtfToParagraphs(rtf))}
    : weeklyHtmlText(page.html);
  const reading = title.match(/\(([^)]+)\)/)?.[1] || title;
  const text = rtf ? rtfToText(rtf) : completeText;
  const treasure = text.match(/1\.\s+(.+?)\s*\(10 min\)/i)?.[1] || 'Tesouros da Palavra de Deus';
  const points = rtf ? extractStudyPoints(rtf, treasure) : [];
  const content = workbookProgramOnly(completeText, title);
  const lifeVideos = extractLifeVideoDiscussions(completeText, wolMeetingUrl(monday));
  await addLifeVideoPosters(lifeVideos, wolMeetingUrl(monday), fetch, page?.html);
  const sections = content.split(/\n\s*\n/);
  const studyIndex = sections.findIndex((line) => /^\d+\.\s*Estudo bíblico de congregação\b/i.test(line));
  const studyReference = studyIndex >= 0 ? sections[studyIndex + 1] : null;
  const congregationStudy = studyReference
    ? await loadCongregationStudy(studyReference, wolMeetingUrl(monday), fetch, page?.html)
    : null;
  if (congregationStudy) console.log('Estudo de congregação:',
    congregationStudy.reference,
    '| capítulos:', congregationStudy.chapters.map(({ number, content: blocks }) =>
      number + '(' + blocks.length + ' blocos)').join(', '));
  const image = current?.trackImage?.url || page?.html.match(/<meta property="og:image" content="([^"]+)"/)?.[1] || null;
  const contentImages = current ? await publicationContentImages(media, current.track).catch(()=>[]) :
    [...(page?.html || '').matchAll(/data-zoom=["'](https:\/\/cms-imgp\.jw-cdn\.org\/img\/[^"']+_cnt_[^"']+)["']/g)].map(m=>m[1]);
  const meeting = {
    weekOf: monday.toISOString().slice(0, 10), reading, treasure, points,
    sourceUrl: current?.file?.url || page.url, coverUrl: media.pubImage?.url || image
  };
  const midweekStudy = {
    weekOf: meeting.weekOf, title: reading.toUpperCase(), content,
    images: contentImages.length ? contentImages : (image ? [image] : []),
    heroImageUrl: contentImages[0] || image || null,
    coverUrl: meeting.coverUrl, url: page?.url || wolMeetingUrl(monday),
    congregationStudy, lifeVideos
  };
  return { meeting, midweekStudy };
}

async function getWatchtowerStudy(date) {
  const monday = mondayOf(date);
  const special = specialMeetingFor(monday.toISOString().slice(0,10),'watchtower');
  if (special) return special;
  const mediaResults = await Promise.allSettled(Array.from({ length: 7 }, (_, offset) => {
    const issue = issueCode(monday, -offset);
    const url = `https://b.jw-cdn.org/apis/pub-media/GETPUBMEDIALINKS?pub=w&issue=${issue}&langwritten=T&output=json`;
    return fetchWithTimeout(url).then((response) => response.json()).then((media) => ({ issue, media }));
  }));
  let selected;
  for (const result of mediaResults) {
    if (result.status !== 'fulfilled') continue;
    const file = result.value.media.files?.T?.RTF?.find((item) => item.hasTrack && item.file?.url && matchesStudyWeek(item.title, monday));
    if (file) { selected = { ...result.value, file }; break; }
  }
  if (!selected) {
    const available = mediaResults.filter(result => result.status === 'fulfilled').length;
    throw new Error(`Estudo de A Sentinela da semana de ${monday.toISOString().slice(0, 10)} não encontrado no JW.org (respostas de edições: ${available}/${mediaResults.length}).`);
  }
  const fullTitle = decodeHtml(selected.file.title);
  const title = fullTitle.includes(':') ? fullTitle.split(':').slice(1).join(':').trim() : fullTitle;
  const rtf = await (await fetchWithTimeout(selected.file.file.url)).text();
  const paragraphs = normalizeReferences(rtfToParagraphs(rtf)).split(/\n\n+/);
  const titleIndex = paragraphs.findIndex((paragraph) => paragraph === fullTitle);
  const body = titleIndex >= 0 ? paragraphs.slice(titleIndex + 1) : paragraphs;
  const theme = body.find((paragraph) => paragraph.includes(' — ') && !/^Cântico/i.test(paragraph)) || '';
  const objectiveIndex = body.findIndex((paragraph) => /objetivo/i.test(paragraph));
  const objective = objectiveIndex >= 0 ? (body[objectiveIndex + 1] || '').replace(/\s*\[Fim do quadro\.\]\s*/i, '').trim() : '';
  const contentStart = body.findIndex((paragraph) => /\[Fim do quadro\.\]/i.test(paragraph));
  const content = body.slice(contentStart >= 0 ? contentStart + 1 : 0).join('\n\n');
  const image = selected.file.trackImage?.url || null;
  // A Sentinela também inclui ilustrações internas no arquivo oficial JWPUB.
  // Falhas ao baixar essa mídia não devem retirar o estudo nem o destaque inicial.
  let studyImages = [];
  try {
    // Em A Sentinela, o track da API começa em 1; a lista JWPUB começa em 0.
    const articleIndex = Number(selected.file.track) - 1;
    studyImages = await publicationContentImages(selected.media, articleIndex);
  } catch (error) {
    console.warn('Ilustrações adicionais de A Sentinela indisponíveis:', error.message);
  }
  const images = [...new Set([image, ...studyImages].filter(Boolean))];
  const issueYear = selected.issue.slice(0, 4);
  const issueMonth = months[Number(selected.issue.slice(4, 6)) - 1];
  const url = `https://www.jw.org/pt/biblioteca/revistas/sentinela-estudo-${issueMonth}-${issueYear}/`;
  if (!title || !theme || !objective || !content) throw new Error('Estudo de A Sentinela retornou formato inesperado no arquivo oficial.');
  return {
    weekOf: monday.toISOString().slice(0, 10), title, theme, objective, content,
    images, heroImageUrl: image || images[0] || null,
    coverUrl: selected.media.pubImage?.url || image, url
  };
}

async function retryStudy(operation, delay = ms => new Promise(resolve => setTimeout(resolve, ms))) {
  try { return await operation(); }
  catch (error) {
    console.warn('A Sentinela: primeira tentativa indisponível; repetindo a consulta.');
    await delay(2500);
    return operation();
  }
}

function nextDates(date, count) {
  return Array.from({ length: count }, (_, index) => {
    const next = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
    next.setUTCDate(next.getUTCDate() + index);
    return next;
  });
}

function mergeDailyReadings(dates, current, futureOutcomes, previous) {
  const candidates = [
    current,
    ...(futureOutcomes || []).filter(result => result.status === 'fulfilled').map(result => result.value),
    ...(Array.isArray(previous.dailyReadings) ? previous.dailyReadings : []),
    previous.daily
  ];
  return dates.map(date => {
    const key = date.toISOString().slice(0, 10);
    return candidates.find(item => item?.date === key &&
      item.verse && item.reference && item.content && item.url);
  }).filter(Boolean);
}

function resolveContentUpdates(previous, outcomes, expected) {
  const errors = [];
  function useLatest(index, label, valid, fallback) {
    const outcome = outcomes[index];
    if (outcome?.status === 'fulfilled' && valid(outcome.value)) return outcome.value;
    const reason = outcome?.status === 'rejected' ? outcome.reason?.message || String(outcome.reason) : 'dados inválidos ou semana divergente';
    if (!valid(fallback, false)) throw new Error(label + ': falha na atualização, sem conteúdo anterior válido. ' + reason);
    // A cópia antecipada da data exata continua válida; não confundir com conteúdo vencido.
    if (!valid(fallback)) errors.push(label + ' não atualizado: ' + reason);
    else console.warn(label + ': fonte indisponível; usada cópia validada da data correta.');
    return fallback;
  }
  const daily = useLatest(0, 'Texto diário', (v, requireCurrent = true) => Boolean(v?.date && v?.verse && v?.reference && v?.content &&
    (!requireCurrent || v.date === expected.daily)), previous.daily);
  const midweekSpecial = specialMeetingFor(expected.midweek,'midweek');
  const watchtowerSpecial = specialMeetingFor(expected.watchtower,'watchtower');
  const bundle = midweekSpecial ? {meeting:midweekSpecial,midweekStudy:midweekSpecial} : useLatest(1, 'Reunião do meio de semana', (v, requireCurrent = true) => {
    if (!requireCurrent && v?.midweekStudy?.status==='special-event') {
      const prior = specialMeetingFor(v.midweekStudy.weekOf,'midweek');
      return matchesSpecialMeeting(v.meeting,prior)&&matchesSpecialMeeting(v.midweekStudy,prior);
    }
    return Boolean(v?.meeting?.reading && v?.midweekStudy?.content &&
      v.meeting.weekOf && v.midweekStudy.weekOf && (!requireCurrent ||
        (v.meeting.weekOf === expected.midweek && v.midweekStudy.weekOf === expected.midweek)));
  },
    { meeting: previous.meeting, midweekStudy: previous.midweekStudy });
  const watchtower = watchtowerSpecial || useLatest(2, 'A Sentinela', (v, requireCurrent = true) => {
    if (!requireCurrent && v?.status==='special-event') return matchesSpecialMeeting(v,specialMeetingFor(v.weekOf,'watchtower'));
    return Boolean(v?.title && v?.theme && v?.objective && v?.content && v?.weekOf &&
      (!requireCurrent || v.weekOf === expected.watchtower));
  }, previous.watchtower);
  return { daily, ...bundle, watchtower, errors };
}

if (process.env.SKIP_UPDATE_MAIN !== '1') {
const requestedDate = process.env.CONTENT_DATE;
const now = requestedDate ? new Date(`${requestedDate}T00:00:00Z`) : dateInSaoPaulo();
if (Number.isNaN(now.getTime())) throw new Error(`Data de validação inválida: ${requestedDate}.`);
const previous = JSON.parse(await readFile(contentFile, 'utf8'));
const meetingTarget = midweekTargetDate(now);
const watchtowerTarget = mondayOf(now);
const expectedWatchtowerWeek = watchtowerTarget.toISOString().slice(0, 10);
const expectedDaily = now.toISOString().slice(0, 10);
const expectedMidweek = meetingTarget.toISOString().slice(0, 10);
const cachedDaily = [previous.daily, ...(Array.isArray(previous.dailyReadings) ? previous.dailyReadings : [])]
  .find(item => item?.date === expectedDaily && item.verse && item.reference && item.content);
const preloadedCurrent = [previous.watchtower, previous.watchtowerNext].find(item =>
  item?.weekOf === expectedWatchtowerWeek && item.title && item.theme && item.objective && item.content);
// Uma segunda tentativa é restrita ao estudo atual, sem repetir os outros downloads.
const outcomes = await Promise.allSettled([
  getDaily(now), getMeeting(meetingTarget),
  preloadedCurrent ? Promise.resolve(preloadedCurrent) : retryStudy(() => getWatchtowerStudy(watchtowerTarget))
]);
const { daily, meeting, midweekStudy, watchtower, errors } = resolveContentUpdates(
  { ...previous, daily: cachedDaily || previous.daily, watchtower: preloadedCurrent || previous.watchtower }, outcomes, {
    daily: expectedDaily, midweek: expectedMidweek, watchtower: expectedWatchtowerWeek
  });
// Publique antecipadamente os próximos dias: no navegador a troca pode
// acontecer às 00:00 mesmo quando o agendador externo atrasa.
const dailyDates = nextDates(now, 4);
const futureDaily = await Promise.allSettled(dailyDates.slice(1).map(getDaily));
const dailyReadings = mergeDailyReadings(dailyDates, daily, futureDaily, previous);
// Antecipe A Sentinela da próxima semana, sem adiantar sua exibição.
// A página escolhe o estudo correto quando vira a segunda-feira em Brasília.
const followingMonday = new Date(watchtowerTarget);
followingMonday.setUTCDate(followingMonday.getUTCDate() + 7);
const followingWeek = followingMonday.toISOString().slice(0, 10);
let watchtowerNext = specialMeetingFor(followingWeek,'watchtower') || (previous.watchtowerNext?.weekOf === followingWeek &&
  previous.watchtowerNext.title && previous.watchtowerNext.theme &&
  previous.watchtowerNext.objective && previous.watchtowerNext.content
  ? previous.watchtowerNext : null);
if (!watchtowerNext) {
  try {
    watchtowerNext = await getWatchtowerStudy(followingMonday);
  } catch (error) {
    console.warn('Pré-carregamento de A Sentinela de ' + followingWeek +
      ' indisponível: ' + (error?.message || String(error)));
  }
}
for (const [index, result] of futureDaily.entries()) {
  if (result.status === 'rejected') {
    console.warn('Pré-carregamento do texto diário de ' +
      dailyDates[index + 1].toISOString().slice(0, 10) +
      ' não disponível:', result.reason?.message || String(result.reason));
  }
}
const covers = { workbook: midweekStudy.coverUrl || meeting.coverUrl, watchtower: watchtower.coverUrl };
const schedule = familyScheduleFor(now);
const knownVisuals = new Map(
  [...(Array.isArray(previous.familySchedule) ? previous.familySchedule : []),
    ...(Array.isArray(previous.familyUpcoming) ? previous.familyUpcoming : []),
    previous.familyWorship].filter(Boolean)
    .filter(item => item.articleUrl && item.publicationImageUrl)
    .map(item => [item.articleUrl, item.publicationImageUrl])
);
const imagesBySource = new Map(knownVisuals);
const uniqueStudies = new Map(schedule.map(item => [item.articleUrl, item]));
const missingVisuals = [...uniqueStudies.values()].filter(item => !imagesBySource.has(item.articleUrl));
// Limit simultaneous requests and reuse previously verified images on later runs.
for (let index = 0; index < missingVisuals.length; index += 10) {
  const batch = missingVisuals.slice(index, index + 10);
  const results = await Promise.all(batch.map(async item => ({
    url: item.articleUrl,
    image: (await addFamilyVisuals(item)).publicationImageUrl || null
  })));
  for (const { url, image } of results) if (image) imagesBySource.set(url, image);
}
const familySchedule = schedule.map(item => ({
  ...item, publicationImageUrl: imagesBySource.get(item.articleUrl) || null, videoImageUrl: null
}));
const currentWeek = tuesdayOf(now).toISOString().slice(0, 10);
const familyWorship = familySchedule.find(item => item.weekOf === currentWeek) || familyWorshipFor(now);
const familyUpcoming = familySchedule.filter(item => item.weekOf >= currentWeek).slice(0, 8);
const content = {
  updatedAt: new Date().toISOString(), timezone: 'America/Sao_Paulo',
  updateRules: { daily: '00:00 de Brasília, com leituras antecipadas', midweek: 'toda sexta-feira para a próxima semana', watchtower: 'toda segunda-feira', familyWorship: 'toda terça-feira' },
  daily, dailyReadings, meeting, midweekStudy, watchtower, watchtowerNext, covers, familyWorship, familyUpcoming,
  familySchedule, meetingExceptions: meetingExceptions(),
  previousUpdatedAt: previous.updatedAt || null, errors,
  updateHealth: {
    expected: { daily: expectedDaily, midweek: expectedMidweek, watchtower: expectedWatchtowerWeek, watchtowerNext: followingWeek, family: currentWeek },
    actual: { daily: daily.date, midweek: midweekStudy.weekOf, watchtower: watchtower.weekOf, watchtowerNext: watchtowerNext?.weekOf || null, family: familyWorship.weekOf }
  }
};
await mkdir(new URL('../data/', import.meta.url), { recursive: true });
await writeFile(contentFile, `${JSON.stringify(content, null, 2)}\n`, 'utf8');
console.log(`Conteúdo salvo: texto ${daily.date}; apostila ${meeting.weekOf}; Sentinela ${watchtower.weekOf}.`);
if (errors.length) console.warn('Atualização parcial: ' + errors.join('; '));
}

export { resolveContentUpdates, studyRange, rangeIncludes, matchesStudyWeek, retryStudy, familyCatalog, familyWorshipFor, familyUpcomingFor, familyScheduleFor, dailyHeadingPattern, nextDates, mergeDailyReadings, dateInSaoPaulo, midweekTargetDate, mondayOf, tuesdayOf };
