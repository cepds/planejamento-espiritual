(function () {
  'use strict';
  const pageTitles = {
    today: 'Hoje',
    meetings: 'Reuniões',
    daily: 'Texto diário',
    family: 'Adoração em família',
    events: 'Eventos',
    emergencies: 'Emergências'
  };

  const pages = [...document.querySelectorAll('[data-reader-page]')];
  const navItems = [...document.querySelectorAll('[data-reader-link]')];

  function selectMeeting(view) {
    const selection = view === 'weekend' ? 'weekend' : 'midweek';
    for (const panel of ['midweek', 'weekend']) {
      document.getElementById(panel).hidden = panel !== selection;
      const tab = document.querySelector('[data-meeting-tab="' + panel + '"]');
      tab.setAttribute('aria-selected', String(panel === selection));
      tab.tabIndex = panel === selection ? 0 : -1;
    }
  }

  function navigate() {
    const requested = location.hash.slice(1);
    const meetingsRoute = ['meetings', 'meetings-midweek', 'meetings-weekend'].includes(requested);
    const page = meetingsRoute ? 'meetings' : Object.hasOwn(pageTitles, requested) ? requested : 'today';
    // O visual neutro de leitura aplica-se apenas às reuniões.
    document.body.classList.toggle('meetings-reading-theme', page === 'meetings');
    for (const item of pages) item.hidden = item.dataset.readerPage !== page;
    for (const link of navItems) {
      if (link.dataset.readerLink === page) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    if (page === 'meetings') selectMeeting(requested === 'meetings-weekend' ? 'weekend' : 'midweek');
    if (page === 'meetings') {
      requestAnimationFrame(() => {
        if (document.querySelector('#weekend').hidden) resizeVisibleMidweekComments();
        else resizeVisibleWatchtowerComments();
      });
    }
    document.querySelector('#page-title').textContent = pageTitles[page];
    document.title = pageTitles[page] + ' · Planejamento Espiritual';
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function setText(selector, text) {
    const element = document.querySelector(selector);
    if (element) element.textContent = String(text ?? '');
  }

  function setVisible(selector, show) {
    const element = document.querySelector(selector);
    if (element) element.hidden = !show;
  }

  function asDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return '';
    const date = new Date(value + 'T12:00:00Z');
    if (isNaN(date.valueOf())) return '';
    return new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }).format(date);
  }

  function officialUrl(value) {
    try {
      const parsed = new URL(value);
      if (parsed.protocol !== 'https:') return '';
      const host = parsed.hostname.toLowerCase();
      if (!['jw.org', 'wol.jw.org', 'jw-cdn.org'].some(domain => host === domain || host.endsWith('.' + domain))) return '';
      return parsed.href;
    } catch {
      return '';
    }
  }

  function setSource(selector, url) {
    const element = document.querySelector(selector);
    if (!element) return;
    const verified = officialUrl(url);
    element.hidden = !verified;
    if (verified) element.href = verified;
    else element.removeAttribute('href');
  }

  function setCover(selector, url, description) {
    const element = document.querySelector(selector);
    if (!element) return;
    const verified = officialUrl(url);
    element.hidden = !verified;
    if (verified) {
      element.src = verified;
      element.alt = description;
      element.loading = 'lazy';
    } else element.removeAttribute('src');
  }

  function studyImage(study) {
    // Use the article illustration; never replace it with the magazine cover.
    // The article preview may be a smaller _lg file; prefer the official _xl illustration.
    const images = Array.isArray(study?.images) ? study.images : [];
    const highResolution = images.find(source => /_(?:xl|xxl)\.(?:jpe?g|webp)(?:[?#]|$)/i.test(source));
    const hero = study?.heroImageUrl || null;
    if (hero && /_(?:xl|xxl)\.(?:jpe?g|webp)(?:[?#]|$)/i.test(hero)) return hero;
    return highResolution || hero || images[0] || null;
  }

  function studyTitle(title) {
    return String(title || '').replace(/^\d{1,2}\s+(?:a|[-–—])\s+\d{1,2}\s+de\s+[a-zÀ-ÿ]+\s+de\s+\d{4}\s+/i, '').trim();
  }

  const imageDialog = document.querySelector('#study-image-dialog');
  const fullImage = document.querySelector('#study-image-full');
  let activeImages = [];
  let activeIndex = 0;
  let previousImageTrigger = null;
  let activeStudyName = '';

  function imageList(study) {
    // Only official, distinct images from the study; never use magazine covers.
    const sources = [
      ...(Array.isArray(study?.images) ? study.images : []),
      study?.heroImageUrl
    ];
    return [...new Set(sources.map(officialUrl).filter(Boolean))];
  }

  function updateImageViewer() {
    if (!activeImages.length) return;
    fullImage.src = activeImages[activeIndex];
    fullImage.alt = 'Imagem ' + (activeIndex + 1) + ' de ' + activeImages.length +
      ' — ' + activeStudyName;
    document.querySelector('#study-image-title').textContent = activeStudyName;
    document.querySelector('#study-image-position').textContent =
      (activeIndex + 1) + ' de ' + activeImages.length;
    document.querySelector('#study-image-prev').disabled = activeImages.length <= 1;
    document.querySelector('#study-image-next').disabled = activeImages.length <= 1;
  }

  function openImageViewer(urls, index, name, trigger) {
    if (!urls.length) return;
    activeImages = urls;
    activeIndex = index;
    activeStudyName = name;
    previousImageTrigger = trigger;
    updateImageViewer();
    if (!imageDialog.open) imageDialog.showModal();
    document.querySelector('#study-image-close').focus();
  }

  function moveImage(step) {
    if (!activeImages.length) return;
    activeIndex = (activeIndex + step + activeImages.length) % activeImages.length;
    updateImageViewer();
  }

  function renderStudyGallery(group, study, name) {
    const container = document.querySelector('#' + group + '-images');
    const section = document.querySelector('#' + group + '-gallery');
    const urls = imageList(study);
    container.replaceChildren();
    section.hidden = urls.length === 0;
    document.querySelector('#' + group + '-image-count').textContent =
      urls.length === 1 ? '1 imagem' : urls.length + ' imagens';
    for (const [index, url] of urls.entries()) {
      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'study-gallery-item';
      trigger.setAttribute('aria-label', 'Ampliar imagem ' + (index + 1) +
        ' de ' + urls.length + ' — ' + name);
      const picture = document.createElement('img');
      picture.src = url;
      picture.alt = 'Imagem ' + (index + 1) + ' — ' + name;
      picture.loading = 'lazy';
      picture.decoding = 'async';
      const marker = document.createElement('span');
      marker.className = 'study-gallery-number';
      marker.textContent = String(index + 1).padStart(2, '0');
      trigger.append(picture, marker);
      trigger.addEventListener('click', () => openImageViewer(urls, index, name, trigger));
      container.append(trigger);
    }
  }

  document.querySelector('#study-image-prev').addEventListener('click', () => moveImage(-1));
  document.querySelector('#study-image-next').addEventListener('click', () => moveImage(1));
  document.querySelector('#study-image-close').addEventListener('click', () => imageDialog.close());
  imageDialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      moveImage(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      moveImage(1);
    }
  });
  imageDialog.addEventListener('click', event => {
    if (event.target === imageDialog) imageDialog.close();
  });
  imageDialog.addEventListener('close', () => {
    fullImage.removeAttribute('src');
    previousImageTrigger?.focus();
    previousImageTrigger = null;
  });

  function studyRangeText(title, fallback) {
    const value = String(title || '');
    const range = value.match(/^(\d{1,2})\s+(?:a|[–—-])\s+(\d{1,2})\s+de\s+([a-zà-ÿ]+)\s+de\s+(\d{4})/i);
    return range ? range[1] + '–' + range[2] + ' de ' + range[3] + ' de ' + range[4]
      : fallback;
  }

  function midweekRangeText(study, fallback) {
    const first = studyParagraphs(study?.content)[0] || '';
    const match = first.match(/^(\d{1,2})\s+a\s+(\d{1,2})\s+de\s+([a-zà-ÿ]+)/i);
    const year = String(study?.weekOf || '').slice(0, 4);
    return match ? match[1] + '–' + match[2] + ' de ' + match[3] +
      (year ? ' de ' + year : '') : fallback;
  }

  function studyEl(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function studyParagraphs(value) {
    return String(value || '').split(/\n\s*\n/).map(text => text.trim()).filter(Boolean);
  }

  function studyIllustration(images, index, name, description, caption = '') {
    if (!images[index]) return null;
    const figure = studyEl('figure', 'study-inline-figure');
    const button = studyEl('button', 'study-inline-image');
    button.type = 'button';
    button.setAttribute('aria-label', 'Ampliar imagem ' + (index + 1) + ' de ' + images.length + ' de ' + name);
    const img = studyEl('img');
    img.src = images[index];
    img.alt = description || 'Ilustração ' + (index + 1) + ' do estudo';
    img.loading = 'lazy';
    img.decoding = 'async';
    button.append(img);
    button.addEventListener('click', () => openImageViewer(images, index, name, button));
    figure.append(button);
    if (caption) figure.append(studyEl('figcaption', '', caption));
    return figure;
  }

  // Comentários privados por estudo e parágrafo. Sem sincronização pública.
  const watchtowerCommentPrefix = 'planejamento-espiritual-watchtower-commentarios-v1:';
  let currentWatchtowerCommentKey = '';
  let currentWatchtowerComments = Object.create(null);

  function watchtowerCommentKey(study) {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(study?.weekOf || ''))
      ? study.weekOf : 'sem-data';
    return watchtowerCommentPrefix + date + ':' + String(study?.title || 'sem-titulo').trim();
  }

  function loadWatchtowerComments(study) {
    currentWatchtowerCommentKey = watchtowerCommentKey(study);
    currentWatchtowerComments = Object.create(null);
    try {
      const saved = JSON.parse(localStorage.getItem(currentWatchtowerCommentKey) || '{}');
      if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
        for (const [number, comment] of Object.entries(saved)) {
          if (/^(?:\d{1,2}|review-\d{1,2})$/.test(number) && typeof comment === 'string') {
            currentWatchtowerComments[number] = comment;
          }
        }
      }
      setText('#watchtower-comment-status', '');
    } catch (error) {
      console.warn('Não foi possível ler os comentários locais:', error);
      setText('#watchtower-comment-status', 'Não foi possível carregar comentários salvos neste navegador.');
    }
  }

  function saveWatchtowerComment(number, value) {
    if (value.trim()) currentWatchtowerComments[number] = value;
    else delete currentWatchtowerComments[number];
    try {
      localStorage.setItem(currentWatchtowerCommentKey, JSON.stringify(currentWatchtowerComments));
      setText('#watchtower-comment-status', '');
    } catch (error) {
      console.warn('Não foi possível salvar o comentário:', error);
      setText('#watchtower-comment-status', 'Não foi possível salvar. Copie seu comentário antes de sair desta página.');
    }
  }

  function resizeWatchtowerComment(field) {
    // Deixe a caixa ocupar quantas linhas forem necessárias, sem barra de rolagem interna.
    if (!field.getClientRects().length) return;
    field.style.height = '0px';
    field.style.height = Math.max(76, field.scrollHeight) + 'px';
  }

  function createWatchtowerComment(number, last = number) {
    const group = Array.from({ length: Number(last) - Number(number) + 1 }, (_, i) => String(Number(number) + i));
    const scope = group.length > 1 ? 'parágrafos ' + number + '–' + last : 'parágrafo ' + number;
    const wrapper = studyEl('div', 'study-comment-box');
    const label = studyEl('label', 'study-comment-label', 'Meu comentário · ' + scope);
    const field = studyEl('textarea', 'study-comment-input');
    const id = 'watchtower-comment-' + number;
    field.id = id;
    field.rows = 2;
    field.spellcheck = true;
    field.setAttribute('autocapitalize', 'sentences');
    field.setAttribute('aria-describedby', 'watchtower-comment-status');
    field.placeholder = 'Escreva seu comentário…';
    field.value = group.map(key => currentWatchtowerComments[key]).filter(Boolean).join('\n\n');
    label.htmlFor = id;
    field.addEventListener('input', () => {
      resizeWatchtowerComment(field);
      // Só consolidar os registros antigos após a primeira edição do campo conjunto.
      for (const key of group.slice(1)) delete currentWatchtowerComments[key];
      saveWatchtowerComment(number, field.value);
    });
    wrapper.append(label, field);
    return wrapper;
  }

  function createWatchtowerReviewComment(index) {
    const key = 'review-' + index;
    const wrapper = studyEl('div', 'study-comment-box study-review-comment');
    const id = 'watchtower-review-comment-' + index;
    const label = studyEl('label', 'study-comment-label', 'Meu comentário · pergunta ' + index);
    label.htmlFor = id;
    const field = studyEl('textarea', 'study-comment-input study-review-comment-input');
    field.id = id;
    field.rows = 2;
    field.spellcheck = true;
    field.placeholder = 'Escreva sua resposta ou comentário…';
    field.setAttribute('autocapitalize', 'sentences');
    field.setAttribute('aria-describedby', 'watchtower-comment-status');
    field.value = currentWatchtowerComments[key] || '';
    field.addEventListener('input', () => {
      resizeWatchtowerComment(field);
      saveWatchtowerComment(key, field.value);
    });
    wrapper.append(label, field);
    return wrapper;
  }

  function resizeVisibleWatchtowerComments() {
    document.querySelectorAll('#watchtower-content .study-comment-input').forEach(resizeWatchtowerComment);
  }

  function renderWatchtowerReading(study) {
    const container = document.querySelector('#watchtower-content');
    container.replaceChildren();
    loadWatchtowerComments(study);
    const paragraphs = studyParagraphs(study.content);
    const images = imageList(study);
    const articleName = 'Estudo de A Sentinela';
    if (images.length) {
      const hero = studyIllustration(images, 0, articleName, 'Ilustração de abertura do estudo');
      hero.classList.add('study-intro-figure');
      container.append(hero);
    }
    if (!paragraphs.length) {
      container.append(studyEl('p', 'study-empty', 'Texto indisponível. Consulte a publicação original.'));
      return;
    }
    let imageIndex = images.length ? 1 : 0;
    let review = null;
    let reviewList = null;
    let reviewQuestionIndex = 0;
    let reading = false;
    let groupStart = 0;
    let groupEnd = 0;
    for (let index = 0; index < paragraphs.length; index++) {
      const original = paragraphs[index];
      const startsReading = /^\[Leitura dos? textos? de\]/i.test(original);
      const referenceLine = /^.{1,55}?\d+:\d+[^:]*:/.test(original);
      const scriptureLine = startsReading || (reading && referenceLine);
      reading = scriptureLine && !/\[Fim da leitura\.?\]/i.test(original);
      const text = original.replace(/\s*\[Fim (?:da leitura|do quadro|da nota)\.?\]/gi, '').replace(/(\S)\s*\[Nota\]/gi, '$1 — Nota:').trim();
      if (!text) { if (/Fim do quadro/i.test(original)) review = null; continue; }
      const question = text.match(/^Perguntas?\s+(\d+(?:\s*(?:a|e|,|[-–—])\s*\d+)?)\.\s*(.+)$/i);
      const numbered = text.match(/^(\d{1,2})\s+([\s\S]+)$/);
      if (/^\[Quadro\]\s*Como\s+(?:você\s+)?responderia\?/i.test(text)) {
        review = studyEl('section', 'study-review');
        review.append(studyEl('h3', '', /você/i.test(text) ? 'Como você responderia?' : 'Como responderia?'));
        reviewList = studyEl('ul', 'study-review-list');
        review.append(reviewList);
        container.append(review);
      } else if (review && /^\[Fim do quadro\.?\]$/i.test(text)) {
        review = null;
      } else if (review && /^[\uE000-\uF8FF•]\s*/u.test(text)) {
        const questionText = text.replace(/^[\uE000-\uF8FF•]\s*/u, '')
          .replace(/\s*\[Fim do quadro\.?\]\s*/gi, '').trim();
        if (questionText) {
          reviewQuestionIndex += 1;
          const item = studyEl('li', 'study-review-item');
          item.append(studyEl('p', 'study-review-question', questionText));
          item.append(createWatchtowerReviewComment(reviewQuestionIndex));
          reviewList.append(item);
        }
        if (/\[Fim do quadro\.?\]/i.test(original)) review = null;
      } else if (/^\[Quadro\]/i.test(text)) {
        container.append(studyEl('h3', 'study-section-title', text.replace(/^\[Quadro\]\s*/i, '')));
      } else if (question) {
        const numbers = question[1].match(/\d+/g).map(Number);
        groupStart = numbers[0];
        groupEnd = Math.max(groupStart, numbers[1] || groupStart);
        const card = studyEl('div', 'study-question');
        card.append(studyEl('span', 'study-question-number', numbers.join('–')));
        card.append(studyEl('p', 'study-question-text', question[2]));
        container.append(card);
      } else if (scriptureLine) {
        const scripture = studyEl('blockquote', 'study-scripture');
        const cleaned = text.replace(/^\[Leitura dos? textos? de\]\s*/i, '');
        // O primeiro ":" pertence ao capítulo e versículo (Atos 17:10, 11).
        const passage = cleaned.match(/^(.+?\d+\s*:\s*\d+[^:]*):\s*([\s\S]+)$/);
        if (passage) scripture.append(studyEl('strong', 'scripture-reference', passage[1].trim()));
        scripture.append(studyEl('p', 'scripture-text', passage ? passage[2].trim() : cleaned));
        container.append(scripture);
      } else if (/^\[Imagem:\]/i.test(text)) {
        const description = text.replace(/^\[Imagem:\]\s*/i, '').trim();
        const hasCaption = /^Legenda:/i.test(paragraphs[index + 1] || '');
        const caption = hasCaption ? paragraphs[index + 1].replace(/^Legenda:\s*/i, '').trim() : '';
        const figure = studyIllustration(images, imageIndex, articleName, description, caption);
        if (figure) {
          container.append(figure);
          imageIndex += 1;
          if (hasCaption) index += 1;
        } else {
          // Preserve original captions if an image is not available in the source.
          container.append(studyEl('p', 'study-image-description', description));
        }
      } else if (/^Legenda:/i.test(text)) {
        container.append(studyEl('p', 'study-image-caption', text.replace(/^Legenda:\s*/i, '')));
      } else if (/^\[Nota\]/i.test(text)) {
        container.append(studyEl('aside', 'study-footnote',
          text.replace(/^\[Nota\]\s*/i, '').replace(/\s*\[Fim da nota\.\]\s*/gi, '').trim()));
      } else if (/^Destaque:\s*/i.test(text)) {
        container.append(studyEl('blockquote', 'study-emphasis', text.replace(/^Destaque:\s*/i, '')));
      } else if (/^Cântico\s+\d+/i.test(text)) {
        container.append(studyEl('p', 'study-song', text));
      } else if (numbered) {
        const indexNumber = Number(numbered[1]);
        if (indexNumber === groupStart) {
          container.append(createWatchtowerComment(numbered[1], String(groupEnd)));
        } else if (indexNumber < groupStart || indexNumber > groupEnd) {
          container.append(createWatchtowerComment(numbered[1]));
        }
        const paragraph = studyEl('p', 'study-numbered-paragraph');
        paragraph.append(studyEl('span', 'study-paragraph-index', numbered[1]));
        paragraph.append(document.createTextNode(numbered[2]));
        container.append(paragraph);
      } else if (text.length < 120 && !/[.;:]$/.test(text) && !/^[\[\d]/.test(text)) {
        container.append(studyEl('h3', 'study-section-title', text));
      } else {
        container.append(studyEl('p', 'study-body-paragraph', text));
      }
    }
  }

  // Joias espirituais: comentário pessoal guardado somente no navegador.
  function jewelCommentKey(study) {
    return 'planejamento-espiritual-joias-v1:' + String(study.weekOf || 'sem-data');
  }

  function createJewelComment(study) {
    return createProgramComment(jewelCommentKey(study), 'midweek-jewels-comment', true);
  }

  function createProgramComment(key, id, jewels = false) {
    const block = studyEl('div', jewels ? 'study-comment-box study-jewels-comment' : 'study-comment-box program-comment');
    const label = studyEl('label', 'study-comment-label', 'Meu comentário');
    const field = studyEl('textarea', 'study-comment-input');
    const status = studyEl('p', 'study-jewels-save-state');
    field.id = id;
    status.id = id + '-status';
    field.setAttribute('aria-describedby', status.id);
    field.rows = 2;
    field.placeholder = 'Escreva sua resposta ou comentário…';
    field.spellcheck = true;
    field.setAttribute('autocapitalize', 'sentences');
    label.htmlFor = field.id;
    try {
      field.value = localStorage.getItem(key) || '';
      status.textContent = '';
    } catch (error) {
      console.warn('Comentário da reunião indisponível:', error);
      status.textContent = 'Não foi possível recuperar o comentário deste navegador.';
    }
    field.addEventListener('input', () => {
      resizeWatchtowerComment(field);
      try {
        if (field.value.trim()) localStorage.setItem(key, field.value);
        else localStorage.removeItem(key);
        status.textContent = '';
      } catch (error) {
        console.warn('Falha ao guardar comentário da reunião:', error);
        status.textContent = 'Não foi possível salvar. Copie o comentário antes de sair.';
      }
    });
    block.append(label, field, status);
    return block;
  }

  // Comentários exclusivos de cada capítulo e pergunta. Não usam o Firestore público.
  function congregationCommentKey(study, chapter, questionIndex) {
    const book = study.congregationStudy?.bookCode || 'livro';
    const week = /^\d{4}-\d{2}-\d{2}$/.test(String(study.weekOf || '')) ? study.weekOf : 'sem-semana';
    return 'planejamento-espiritual-congregacao-comentarios-v1:' +
      week + ':' + book + ':' + chapter.number + ':' + questionIndex;
  }

  function createCongregationComment(study, chapter, questionIndex) {
    const wrapper = studyEl('div', 'study-comment-box congregation-comment-box');
    const id = 'congregation-comment-' + chapter.number + '-' + questionIndex;
    const label = studyEl('label', 'study-comment-label', 'Meu comentário');
    label.htmlFor = id;
    const field = studyEl('textarea', 'study-comment-input congregation-comment-input');
    field.id = id;
    field.rows = 2;
    field.spellcheck = true;
    field.placeholder = 'Escreva sua resposta ou comentário…';
    field.setAttribute('autocapitalize', 'sentences');
    const status = studyEl('p', 'congregation-comment-status');
    status.id = id + '-status';
    field.setAttribute('aria-describedby', status.id);
    const key = congregationCommentKey(study, chapter, questionIndex);
    try {
      field.value = localStorage.getItem(key) || '';
      status.textContent = '';
    } catch (error) {
      console.warn('Não foi possível ler o comentário do estudo bíblico:', error);
      status.textContent = 'Não foi possível ler o comentário salvo.';
    }
    field.addEventListener('input', () => {
      resizeWatchtowerComment(field);
      try {
        if (field.value.trim()) localStorage.setItem(key, field.value);
        else localStorage.removeItem(key);
        status.textContent = '';
      } catch (error) {
        console.warn('Falha ao salvar comentário de congregação:', error);
        status.textContent = 'Não foi possível salvar. Copie seu comentário antes de sair.';
      }
    });
    wrapper.append(label, field, status);
    return wrapper;
  }

  // Um único painel recolhível comporta um ou mais capítulos da publicação indicada.
  function createCongregationReading(study, referenceText) {
    const data = study.congregationStudy;
    const chapters = [...(data?.supplements || []), ...(data?.chapters || [])];
    const accordion = studyEl('details', 'congregation-accordion');
    const toggle = studyEl('summary', 'congregation-toggle');
    const heading = studyEl('span', 'congregation-toggle-heading', 'Abrir estudo bíblico de congregação');
    const subtitle = studyEl('span', 'congregation-toggle-subtitle',
      referenceText || data?.reference || 'Consulta da publicação oficial');
    toggle.append(heading, subtitle);
    accordion.append(toggle);

    const panel = studyEl('div', 'congregation-panel');
    if (data?.bookTitle) panel.append(studyEl('p', 'congregation-book-name', data.bookTitle));
    if (!chapters.length) {
      const pages = String(referenceText || data?.reference || '').match(/\b(?:págs?|páginas?|pp?)\.?\s*\d+(?:\s*(?:[-–—,]|a|e)\s*\d+)*/i);
      panel.append(studyEl('p', 'congregation-fallback', pages
        ? 'Consulte ' + pages[0] + ' na publicação indicada na programação oficial.'
        : 'A leitura deste estudo está disponível na publicação oficial.'));
      const original = officialUrl(study.url);
      if (original) {
        const link = studyEl('a', 'inline-link', 'Abrir programação no JW.org ↗');
        link.href = original;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        panel.append(link);
      }
    } else {
      const count = chapters.length;
      panel.append(studyEl('p', 'congregation-chapter-count',
        count === 1 ? (chapters[0].label ? '1 leitura nesta reunião' : '1 capítulo nesta reunião') : count + ' leituras nesta reunião'));
      if (count > 1) {
        const shortcuts = studyEl('nav', 'chapter-shortcuts');
        shortcuts.setAttribute('aria-label', 'Ir para a leitura');
        for (const chapter of chapters) {
          const button = studyEl('button', '', chapter.label || 'Cap. ' + chapter.number);
          button.type = 'button';
          button.addEventListener('click', () => {
            const destination = panel.querySelectorAll('.congregation-chapter')[chapters.indexOf(chapter)];
            destination.focus({ preventScroll: true });
            destination.scrollIntoView({ block: 'start' });
          });
          shortcuts.append(button);
        }
        panel.append(shortcuts);
      }
      for (const chapter of chapters) {
        let questionIndex = 0;
        const section = studyEl('section', 'congregation-chapter');
        section.tabIndex = -1;
        section.append(studyEl('span', 'congregation-chapter-label', chapter.label || 'Capítulo ' + chapter.number));
        if (chapter.name) section.append(studyEl('strong','wcg-person',chapter.name));
        section.append(studyEl('h5', 'congregation-chapter-title', chapter.title || ('Capítulo ' + chapter.number)));
        const blocks = Array.isArray(chapter.content) ? chapter.content : [];
        const pictures = blocks.filter(b => b.kind === 'image' && officialUrl(b.url));
        const urls = pictures.map(b => officialUrl(b.url));
        function makeFigure(block) {
          const position = pictures.indexOf(block);
          if (position < 0) return null;
          const figure = studyIllustration(urls, position, chapter.title, block.alt || block.text, block.text);
          figure.classList.add('wcg-figure');
          if (block.credit) figure.append(studyEl('small','wcg-credit',block.credit));
          return figure;
        }
        if (blocks.length) {
          for (let i=0;i<blocks.length;i++) {
            const block = blocks[i];
            if (!block || typeof block.text !== 'string') continue;
            if (block.kind === 'heading' && /^Aprenda mais/i.test(block.text)) break;
            if (block.kind === 'image') {
              const figure = makeFigure(block);
              if (figure) section.append(figure);
            } else if (block.kind === 'highlight') {
              section.append(studyEl('aside', 'wcg-highlight', block.text));
            } else if (block.kind === 'note') {
              section.append(studyEl('p', 'wcg-note', block.text));
            } else if (block.kind === 'table') {
              const table = studyEl('table','wcg-table');
              for (const [i,cells] of block.rows.entries()) {
                const row = studyEl('tr');
                for (const cell of cells) row.append(studyEl(i ? 'td' : 'th','',cell));
                table.append(row);
              }
              section.append(table);
            } else if (block.kind === 'heading') {
              section.append(studyEl('h6', 'congregation-content-heading', block.text));
            } else if (block.kind === 'question') {
              questionIndex += 1;
              const questionText = block.text.replace(/\s+(?:[A-Z] )?Sua resposta(?:\s+.*)?$/iu, '').trim();
              section.append(studyEl('p', 'congregation-content-question', questionText));
              if (blocks[i+1]?.kind === 'image') {
                const figure = makeFigure(blocks[++i]);
                if (figure) section.append(figure);
              }
              section.append(createCongregationComment(study, chapter, questionIndex));
              const caption = block.text.slice(questionText.length).replace(/^\s*(?:[A-Z] )?Sua resposta\s*/i, '').trim();
              if (caption) section.append(studyEl('p', 'study-image-caption', caption));
            } else {
              const paragraph = studyEl('p', 'congregation-content-paragraph');
              if (block.number) paragraph.append(studyEl('span','study-paragraph-index',block.number));
              let rest = block.text;
              for (const mark of block.emphasis || []) {
                const at = rest.indexOf(mark.text);
                if (at < 0) continue;
                paragraph.append(rest.slice(0,at), studyEl(mark.tag === 'em' ? 'em' : 'strong','',mark.text));
                rest = rest.slice(at + mark.text.length);
              }
              paragraph.append(rest);
              section.append(paragraph);
            }
          }
        } else {
          section.append(studyEl('p', 'congregation-fallback',
            'O texto completo não foi carregado nesta atualização. Consulte a publicação original.'));
        }
        const source = officialUrl(chapter.url);
        if (source) {
          const link = studyEl('a', 'congregation-source', chapter.label ? 'Abrir esta leitura no JW.org ↗' : 'Ler capítulo na publicação oficial ↗');
          link.href = source;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          section.append(link);
        }
        panel.append(section);
      }
    }
    accordion.append(panel);
    accordion.addEventListener('toggle', () => {
      if (accordion.open) requestAnimationFrame(resizeVisibleMidweekComments);
    });
    return accordion;
  }

  function resizeVisibleMidweekComments() {
    document.querySelectorAll('#midweek-content .study-comment-input')
      .forEach(resizeWatchtowerComment);
  }

  function lifeVideoCommentKey(study, video, videoIndex, questionIndex) {
    return 'planejamento-espiritual-vida-crista-video-v1:' +
      String(study?.weekOf || 'sem-data') + ':' + video.partNumber + ':' +
      videoIndex + ':' + questionIndex;
  }

  function createLifeVideoComment(study, video, videoIndex, questionIndex) {
    const box = studyEl('div', 'study-comment-box life-video-comment');
    const id = 'life-video-comment-' + video.partNumber + '-' + videoIndex + '-' + questionIndex;
    const label = studyEl('label', 'study-comment-label', 'Meu comentário');
    label.htmlFor = id;
    const field = studyEl('textarea', 'study-comment-input life-video-comment-input');
    field.id = id;
    field.rows = 2;
    field.spellcheck = true;
    field.setAttribute('autocapitalize', 'sentences');
    field.placeholder = 'Escreva seu comentário sobre o vídeo…';
    const status = studyEl('p', 'life-video-comment-status');
    status.id = id + '-status';
    field.setAttribute('aria-describedby', status.id);
    const key = lifeVideoCommentKey(study, video, videoIndex, questionIndex);
    try {
      field.value = localStorage.getItem(key) || '';
      status.textContent = '';
    } catch (error) {
      console.warn('Falha ao recuperar comentário do vídeo:', error);
      status.textContent = 'Não foi possível recuperar o comentário.';
    }
    field.addEventListener('input', () => {
      resizeWatchtowerComment(field);
      try {
        if (field.value.trim()) localStorage.setItem(key, field.value);
        else localStorage.removeItem(key);
        status.textContent = '';
      } catch (error) {
        console.warn('Falha ao salvar comentário do vídeo:', error);
        status.textContent = 'Não foi possível salvar. Copie seu texto antes de sair.';
      }
    });
    box.append(label, field, status);
    return box;
  }

  function createLifeVideoCard(study, video, videoIndex) {
    const card = studyEl('section', 'life-video-card');
    card.append(studyEl('span', 'life-video-eyebrow', 'Vídeo da programação'));
    if (video.videoTitle) card.append(studyEl('h5', 'life-video-title', video.videoTitle));
    const directVideoUrl = officialUrl(video.videoUrl);
    const sourceUrl = officialUrl(video.sourceUrl || study.url);
    const poster = officialUrl(video.posterUrl);
    if (poster && directVideoUrl) {
      const preview = studyEl('a', 'life-video-poster');
      preview.href = directVideoUrl;
      preview.target = '_blank';
      preview.rel = 'noopener noreferrer';
      preview.setAttribute('aria-label', 'Assistir no JW.org: ' + (video.videoTitle || 'Vídeo da programação'));
      const image = studyEl('img');
      image.alt = '';
      image.loading = 'lazy';
      image.decoding = 'async';
      image.addEventListener('error', () => preview.remove(), {once:true});
      image.src = poster;
      preview.append(image);
      card.append(preview);
    }
    if (directVideoUrl || sourceUrl) {
      const link = studyEl('a', 'life-video-link',
        directVideoUrl ? 'Assistir no JW.org ↗' : 'Consultar vídeo na programação oficial ↗');
      link.href = directVideoUrl || sourceUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      card.append(link);
    }
    const questions = Array.isArray(video.questions) ? video.questions.filter(Boolean) : [];
    if (!questions.length) {
      card.append(createLifeVideoComment(study, video, videoIndex, 0));
    } else {
      questions.forEach((question, questionIndex) => {
        card.append(studyEl('p', 'life-video-question', question));
        card.append(createLifeVideoComment(study, video, videoIndex, questionIndex + 1));
      });
    }
    return card;
  }

  function renderMidweekReading(study) {
    const container = document.querySelector('#midweek-content');
    container.replaceChildren();
    const paragraphs = studyParagraphs(study.content);
    const images = imageList(study);
    if (!paragraphs.length) {
      container.append(studyEl('p', 'study-empty', 'Programa indisponível. Consulte a apostila oficial.'));
      return;
    }
    let currentSection = container;
    let currentItem = null;
    let mainIllustrationPlaced = false;
    for (const text of paragraphs) {
      const sectionNames = {
        'Tesouros da Palavra de Deus': 'treasures',
        'Faça seu melhor no ministério': 'ministry',
        'Nossa vida cristã': 'life'
      };
      const item = text.match(/^(\d+)\.\s+(.+?)\s+\((\d+)\s+min\)$/i);
      if (sectionNames[text]) {
        const section = studyEl('section', 'study-program-section study-program-section--' + sectionNames[text]);
        const heading = studyEl('h3', 'study-program-section-title', text);
        section.append(heading);
        const body = studyEl('div', 'study-program-section-body');
        section.append(body);
        container.append(section);
        currentSection = body;
        currentItem = null;
      } else if (item) {
        const block = studyEl('article', 'study-program-item');
        const heading = studyEl('header', 'study-program-item-heading');
        heading.append(studyEl('span', 'study-program-number', item[1]));
        const title = studyEl('h4', '', item[2]);
        heading.append(title);
        heading.append(studyEl('span', 'study-program-duration', item[3] + ' min'));
        block.append(heading);
        const body = studyEl('div', 'study-program-item-body');
        block.append(body);
        currentSection.append(block);
        currentItem = body;
        if (!mainIllustrationPlaced && images.length) {
          const figure = studyIllustration(images, 0, 'Reunião de meio de semana', 'Ilustração da programação semanal');
          if (figure) body.append(figure);
          mainIllustrationPlaced = true;
        }
      } else if (/^Cântico\s+\d+/i.test(text) || /^Comentários\s+(?:iniciais|finais)/i.test(text)) {
        container.append(studyEl('p', 'study-program-interlude', text));
        currentItem = null;
      } else if (/^\d{1,2}\s+a\s+\d{1,2}\s+de\s+/i.test(text)) {
        // Already shown in the date band above.
      } else {
        const target = currentItem || currentSection;
        target.append(studyEl('p', /\?(?:\s*\([^?]*\))?\s*$/u.test(text) ? 'study-program-question' : 'study-program-paragraph', text));
      }
    }
    // Adiciona os recursos somente às partes corretas da apostila.
    for (const item of container.querySelectorAll('.study-program-item')) {
      const title = item.querySelector('.study-program-item-heading h4')?.textContent || '';
      const body = item.querySelector('.study-program-item-body');
      if (!body) continue;
      const jewels = /^Joias espirituais$/i.test(title);
      const questions = [...body.querySelectorAll('.study-program-question')];
      const part = item.querySelector('.study-program-number').textContent;
      questions.forEach((question, index) => {
        // A anotação antiga de Joias continua abaixo da última pergunta.
        if (jewels && index === questions.length - 1) {
          question.after(createJewelComment(study));
        } else {
          const key = ['pe-pergunta-v1', study.weekOf || study.url, part, index, question.textContent].join(':');
          question.after(createProgramComment(key, 'midweek-question-' + part + '-' + index));
        }
      });
      if (jewels && !questions.length) body.append(createJewelComment(study));
      if (item.closest('.study-program-section--life') &&
                 /^\d/.test(item.querySelector('.study-program-number')?.textContent || '')) {
        const number = Number(item.querySelector('.study-program-number')?.textContent);
        const videos = Array.isArray(study.lifeVideos) ? study.lifeVideos
          .filter(video => Number(video.partNumber) === number) : [];
        videos.forEach((video, index) => body.append(createLifeVideoCard(study, video, index)));
      }
      if (/^Estudo bíblico de congregação$/i.test(title)) {
        const source = body.textContent.trim();
        body.replaceChildren(createCongregationReading(study, source));
      }
    }
    requestAnimationFrame(resizeVisibleMidweekComments);
  }

  function appendParagraphs(selector, content) {
    const container = document.querySelector(selector);
    if (!container) return;
    container.replaceChildren();
    const paragraphs = String(content || '').split(/\n\s*\n/).map(x => x.trim()).filter(Boolean);
    if (!paragraphs.length) {
      const placeholder = document.createElement('p');
      placeholder.textContent = 'Conteúdo indisponível no momento. Consulte a publicação oficial.';
      container.append(placeholder);
      return;
    }
    for (const text of paragraphs) {
      const isHeader = /^(Tesouros da Palavra de Deus|Faça seu melhor no ministério|Nossa vida cristã|Um salmo sobre|Como Jeová|Que tipo de proteção|Pergunta\s+\d|Comentários finais|Joias espirituais)/i.test(text) && text.length < 200;
      const element = document.createElement(isHeader ? 'h3' : 'p');
      element.textContent = text;
      container.append(element);
    }
  }

  // Planejamento familiar personalizado, mantido apenas no navegador.
  // Uma troca permuta as duas datas; não duplica nem perde nenhum estudo.
  const familyPlanStorageKey = 'planejamento-espiritual-family-agenda-v1';
  let familySchedule = [];
  let familyWeeks = new Map();
  let familyAssignments = Object.create(null);
  let familyCurrentWeek = '';
  let familyFallback = null;

  function familyStudyForDate(date) {
    const sourceWeek = familyAssignments[date] || date;
    return familyWeeks.get(sourceWeek) || familyWeeks.get(date) || null;
  }

  function loadFamilyAssignments() {
    familyAssignments = Object.create(null);
    try {
      const saved = JSON.parse(localStorage.getItem(familyPlanStorageKey) || '{}');
      if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return;
      const weeks = [...familyWeeks.keys()];
      const allWeeks = new Set(weeks);
      const sourceWeeks = weeks.map(date =>
        allWeeks.has(saved[date]) ? saved[date] : date);
      // Accept only full permutations; never display duplicate assignments.
      if (new Set(sourceWeeks).size !== weeks.length) return;
      for (const date of weeks) {
        if (saved[date] && saved[date] !== date && allWeeks.has(saved[date])) {
          familyAssignments[date] = saved[date];
        }
      }
    } catch (error) {
      console.warn('Não foi possível carregar o calendário pessoal:', error);
    }
  }

  function familyPlanStatus(message, isError = false) {
    const element = document.querySelector('#family-plan-status');
    element.textContent = message;
    element.classList.toggle('error', isError);
  }

  function formatFamilyWeek(week) {
    return asDate(week) || week;
  }


  // Notas privadas: a chave acompanha o estudo quando a data é trocada.
  function makeFamilyStudyBody(study, scope = 'current') {
    const body = studyEl('div', 'family-study-body');
    const studyId = String(study.sequence || study.title || 'estudo');
    const comment = (part, index) => {
      const key = 'planejamento-espiritual-family-comment-v1:' + studyId + ':' + part + ':' + index;
      const id = 'family-comment-' + scope + '-' + studyId + '-' + part + '-' + index;
      const block = createProgramComment(key, id);
      const field = block.querySelector('textarea');
      field.addEventListener('focus', () => {
        try { field.value = localStorage.getItem(key) || ''; } catch {}
        resizeWatchtowerComment(field);
      });
      return block;
    };
    const addTitle = title => body.append(studyEl('h3', 'study-section-title', title));
    const numbered = (text, index) => {
      const p = studyEl('p', 'study-numbered-paragraph');
      p.append(studyEl('span', 'study-paragraph-index', String(index)), document.createTextNode(text));
      body.append(p);
    };
    const paragraphs = Array.isArray(study.studyText) ? study.studyText : [];
    if (paragraphs.length) addTitle('Estudo e reflexão');
    for (const [i, value] of paragraphs.entries()) {
      if (i === 1) addTitle('Aplicação na vida e na família');
      numbered(value, i + 1);
      body.append(comment('paragraph', i + 1));
    }
    addTitle('Como colocar em prática');
    if (study.doThis) numbered('O que imitar: ' + study.doThis, paragraphs.length + 1);
    if (study.avoidThis) numbered('O que evitar: ' + study.avoidThis, paragraphs.length + 2);
    if (Array.isArray(study.questions) && study.questions.length) {
      addTitle('Como você responderia?');
      for (const [i, question] of study.questions.entries()) {
        const card = studyEl('div', 'study-question');
        card.append(studyEl('span', 'study-question-number', String(i + 1)),
          studyEl('p', 'study-question-text', question));
        body.append(card, comment('question', i + 1));
      }
    }
    if (study.action) {
      addTitle('Desafio da semana');
      body.append(studyEl('p', 'study-emphasis', study.action));
    }
    body.append(studyEl('p', 'study-footnote family-study-note',
      'Estudo autoral baseado nas referências indicadas, não é publicação oficial. Seus comentários ficam salvos somente neste navegador.'));
    return body;
  }

  function renderFamilyStudy(study) {
    const written = document.querySelector('#family-written-study');
    written.replaceChildren();
    written.hidden = !study;
    if (!study) {
      setText('#family-topic', 'Programação concluída');
      setText('#family-title', 'Nenhum novo estudo programado');
      setText('#family-date', 'Semana de ' + formatFamilyWeek(familyCurrentWeek));
      setText('#family-prompt', 'Todos os estudos disponíveis estão na biblioteca. Novos estudos precisam ser cadastrados; a programação não se repete automaticamente.');
      setText('#family-reading', '');
      setVisible('#family-reading-wrap', false);
      setCover('#family-cover', null, '');
      setVisible('#family-hero', false);
      setSource('#family-original', null);
      return;
    }
    written.append(makeFamilyStudyBody(study));
    setText('#family-topic', study.topic || study.category || 'Tema da semana');
    setText('#family-title', study.title || 'Adoração em família');
    setText('#family-date', 'Semana de ' + formatFamilyWeek(familyCurrentWeek));
    setText('#family-prompt', study.prompt);
    setText('#family-reading', study.reading);
    setVisible('#family-reading-wrap', Boolean(study.reading));
    setCover('#family-cover', study.publicationImageUrl, 'Imagem da publicação do estudo selecionado');
    setVisible('#family-hero', Boolean(officialUrl(study.publicationImageUrl)));
    setSource('#family-original', study.articleUrl);
  }

  function renderFamilySchedule() {
    const category = document.querySelector('#family-category-filter').value;
    const list = document.querySelector('#family-plan-list');
    list.replaceChildren();
    const selected = familySchedule.filter(entry => category === 'Todos' ||
      familyStudyForDate(entry.weekOf)?.category === category);
    for (const planned of selected) {
      const date = planned.weekOf;
      const item = familyStudyForDate(date) || planned;
      const row = document.createElement('li');
      row.className = 'family-plan-item' + (date === familyCurrentWeek ? ' is-current' : '');
      const info = document.createElement('div');
      info.className = 'family-plan-item-info';
      const meta = document.createElement('span');
      meta.className = 'family-plan-item-date';
      meta.textContent = (date === familyCurrentWeek ? 'Esta semana · ' : '') + formatFamilyWeek(date);
      const tag = document.createElement('span');
      tag.className = 'family-plan-item-category';
      tag.textContent = item.category || 'Estudo';
      const title = document.createElement('strong');
      title.textContent = item.title || 'Estudo';
      info.append(meta, tag, title);
      if (familyAssignments[date]) {
        const edited = document.createElement('small');
        edited.className = 'family-plan-edited';
        edited.textContent = 'Data personalizada';
        info.append(edited);
      }
      const actions = document.createElement('div');
      actions.className = 'family-plan-item-actions';
      if (date === familyCurrentWeek) {
        const current = document.createElement('span');
        current.className = 'family-plan-current-label';
        current.textContent = 'Estudo de hoje';
        actions.append(current);
      } else if (familyWeeks.has(familyCurrentWeek)) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'family-plan-swap';
        button.textContent = 'Trocar com hoje';
        button.setAttribute('aria-label', 'Trocar o estudo da semana de ' +
          formatFamilyWeek(date) + ' com o estudo de hoje');
        button.addEventListener('click', () => swapFamilyStudy(date));
        actions.append(button);
      }
      const url = officialUrl(item.articleUrl);
      if (url) {
        const original = document.createElement('a');
        original.className = 'family-plan-source';
        original.href = url;
        original.target = '_blank';
        original.rel = 'noopener noreferrer';
        original.textContent = 'Fonte oficial ↗';
        actions.append(original);
      }
      const preview = document.createElement('details');
      preview.className = 'family-plan-preview';
      const summary = document.createElement('summary');
      summary.textContent = 'Ler estudo completo';
      preview.append(summary);
      preview.addEventListener('toggle', () => {
        if (!preview.open || preview.children.length > 1) return;
        const reading = document.createElement('p');
        reading.textContent = 'Leitura bíblica: ' + (item.reading || '');
        preview.append(reading, makeFamilyStudyBody(item, 'library-' + date));
      });
      row.append(info, actions, preview);
      list.append(row);
    }
    document.querySelector('#family-library-count').textContent =
      familySchedule.length + ' datas';
    document.querySelector('#family-plan-reset').hidden =
      Object.keys(familyAssignments).length === 0;
    if (!selected.length) {
      const empty = document.createElement('li');
      empty.className = 'family-plan-empty';
      empty.textContent = 'Nenhum estudo neste filtro.';
      list.append(empty);
    }
  }

  function swapFamilyStudy(otherDate) {
    if (otherDate === familyCurrentWeek || !familyWeeks.has(otherDate) ||
        !familyWeeks.has(familyCurrentWeek)) return;
    const next = { ...familyAssignments };
    const todaySource = next[familyCurrentWeek] || familyCurrentWeek;
    const otherSource = next[otherDate] || otherDate;
    if (otherSource === familyCurrentWeek) delete next[familyCurrentWeek];
    else next[familyCurrentWeek] = otherSource;
    if (todaySource === otherDate) delete next[otherDate];
    else next[otherDate] = todaySource;
    try {
      localStorage.setItem(familyPlanStorageKey, JSON.stringify(next));
    } catch (error) {
      console.warn('Não foi possível salvar a troca de datas:', error);
      familyPlanStatus('Não foi possível salvar a alteração neste navegador.', true);
      return;
    }
    familyAssignments = Object.assign(Object.create(null), next);
    renderFamilyStudy(familyStudyForDate(familyCurrentWeek));
    renderFamilySchedule();
    familyPlanStatus('Estudos trocados e salvos neste navegador.');
    document.querySelector('#family-title').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function initializeFamilyPlan(content) {
    familySchedule = Array.isArray(content.familySchedule) && content.familySchedule.length
      ? content.familySchedule.filter(entry => entry?.weekOf && entry.title)
      : [content.familyWorship, ...(content.familyUpcoming || [])].filter(entry => entry?.weekOf && entry.title);
    familyWeeks = new Map(familySchedule.map(entry => [entry.weekOf, entry]));
    setVisible('#family-library', familySchedule.length > 0);
    familyCurrentWeek = familyTarget(brazilDay());
    familyFallback = content.familyWorship?.weekOf === familyCurrentWeek ? content.familyWorship : null;
    loadFamilyAssignments();
    renderFamilyStudy(familyStudyForDate(familyCurrentWeek) || familyFallback);
    renderFamilySchedule();
    familyPlanStatus('Trocas pessoais: os estudos ficam salvos somente neste navegador.');
  }

  document.querySelector('#family-category-filter').addEventListener('change', renderFamilySchedule);
  document.querySelector('#family-plan-reset').addEventListener('click', () => {
    if (!confirm('Restaurar todas as datas originais da Adoração em família neste navegador?')) return;
    try {
      localStorage.removeItem(familyPlanStorageKey);
    } catch (error) {
      familyPlanStatus('Não foi possível restaurar o calendário neste navegador.', true);
      return;
    }
    familyAssignments = Object.create(null);
    renderFamilyStudy(familyStudyForDate(familyCurrentWeek) || familyFallback);
    renderFamilySchedule();
    familyPlanStatus('Programação original restaurada neste navegador.');
  });

  let latestContent = null;
  let displayedBrazilDay = '';
  let dailyNeedsRefresh = false;
  let lastDailyRequest = 0;

  function brazilDay(now = new Date()) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(now).filter(part => part.type !== 'literal')
      .map(part => [part.type, part.value]));
    return parts.year + '-' + parts.month + '-' + parts.day;
  }

  function officialDailyLink(date) {
    const [year, month, day] = date.split('-').map(Number);
    return 'https://wol.jw.org/pt/wol/h/r5/lp-t/' + year + '/' + month + '/' + day;
  }

  function watchtowerWeek(date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return '';
    const current = new Date(date + 'T00:00:00Z');
    if (!Number.isFinite(current.getTime())) return '';
    current.setUTCDate(current.getUTCDate() - (current.getUTCDay() + 6) % 7);
    return current.toISOString().slice(0, 10);
  }

  function weekRangeLabel(week) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(week)) return '';
    const end = new Date(week + 'T00:00:00Z');
    end.setUTCDate(end.getUTCDate() + 6);
    return asDate(week) + ' – ' + asDate(end.toISOString().slice(0,10));
  }

  function officialMeetingLink(week) {
    const date = new Date(week + 'T00:00:00Z');
    if (!Number.isFinite(date.getTime())) return '';
    date.setUTCDate(date.getUTCDate() + 3);
    const year = date.getUTCFullYear();
    const number = Math.ceil(((date - new Date(Date.UTC(year,0,1))) / 86400000 + 1) / 7);
    return 'https://wol.jw.org/pt/wol/meetings/r5/lp-t/' + year + '/' + number;
  }

  function midweekTarget(date) {
    const monday = new Date(watchtowerWeek(date) + 'T00:00:00Z');
    const day = new Date(date + 'T00:00:00Z').getUTCDay();
    if (day === 0 || day >= 5) monday.setUTCDate(monday.getUTCDate() + 7);
    return monday.toISOString().slice(0,10);
  }

  function familyTarget(date) {
    const current = new Date(date + 'T00:00:00Z');
    current.setUTCDate(current.getUTCDate() - (current.getUTCDay()+5)%7);
    return current.toISOString().slice(0,10);
  }

  function specialMeetingForWeek(content, week, kind) {
    const entries = Array.isArray(content?.meetingExceptions) ? content.meetingExceptions : [];
    return entries.find(item => item?.status === 'special-event' && item.eventType === 'memorial' &&
      item.weekOf === week && item.kind === kind && /^\d{4}-\d{2}-\d{2}$/.test(item.eventDate) &&
      watchtowerWeek(item.eventDate) === week && officialUrl(item.url) && item.title && item.message) || null;
  }

  function renderSpecialMeeting(kind, event) {
    const isWatchtower = kind === 'watchtower';
    const panel = isWatchtower ? '#weekend' : '#midweek';
    const container = document.querySelector('#' + kind + '-content');
    container.replaceChildren();
    const illustration = officialUrl(event.heroImageUrl);
    if (illustration) {
      const figure = studyIllustration([illustration], 0, event.title, 'Ilustração da Celebração');
      figure.classList.add('study-intro-figure');
      container.append(figure);
    }
    container.append(studyEl('p', 'study-empty', event.message));
    container.append(studyEl('p', 'study-empty', asDate(event.eventDate) + ' · Após o pôr do sol. Confirme o horário e o local com a congregação.'));
    const reading = officialUrl(event.readingUrl);
    if (reading) {
      const link = studyEl('a', 'inline-link', 'Programação especial de leitura da Bíblia ↗');
      link.href = reading; link.target = '_blank'; link.rel = 'noopener noreferrer';
      container.append(link);
    }
    setText(panel + ' .study-date-band-label', 'Evento especial · Celebração');
    setText(panel + ' .study-edition', 'Celebração da morte de Jesus');
    setText('#' + kind + '-original', 'Consultar informações oficiais da Celebração ↗');
    setSource('#' + kind + '-original', event.url);
    renderStudyGallery(kind, {}, event.title);
  }

  function watchtowerForToday(content) {
    const week = watchtowerWeek(brazilDay());
    const special = specialMeetingForWeek(content, week, 'watchtower');
    if (special) return special;
    const options = [content?.watchtower, content?.watchtowerNext];
    return options.find(item => item?.weekOf === week &&
      item.title && item.theme && item.objective && item.content) || null;
  }

  let displayedWatchtowerWeek = '';
  let watchtowerNeedsRefresh = false;
  let midweekNeedsRefresh = false;
  let renderedWatchtower = null;
  let displayedMidweekWeek = '';
  let displayedFamilyWeek = '';
  function renderWatchtowerOnly(content) {
    const selected = watchtowerForToday(content);
    const expectedWeek = watchtowerWeek(brazilDay());
    watchtowerNeedsRefresh = !selected;
    // Não recriar campos de comentários se a leitura continua idêntica.
    if (displayedWatchtowerWeek === expectedWeek && renderedWatchtower === JSON.stringify(selected)) return;
    displayedWatchtowerWeek = expectedWeek;
    renderedWatchtower = JSON.stringify(selected);
    const study = selected || {};
    const special = study.status === 'special-event';
    setText('[href="#meetings-weekend"] .today-feature-eyebrow', special ? 'Evento especial' : 'A Sentinela');
    setText('#weekend .study-date-band-label', 'A Sentinela · Edição de estudo');
    setText('#weekend .study-edition', 'Estudo de A Sentinela');
    setText('#watchtower-original', 'Abrir estudo oficial ↗');
    setVisible('#watchtower-comment-status', !special);
    setText('#today-watchtower-title', studyTitle(study.title) ||
      'A Sentinela desta semana ainda não está disponível');
    setText('#today-watchtower-date', 'Semana de ' + asDate(displayedWatchtowerWeek));
    setCover('#today-watchtower-cover', studyImage(study), 'Ilustração do estudo de A Sentinela');
    setText('#watchtower-title', studyTitle(study.title) ||
      'A Sentinela desta semana ainda não está disponível');
    setText('#watchtower-date', weekRangeLabel(displayedWatchtowerWeek));
    setText('#watchtower-theme', study.theme || '');
    setText('#watchtower-objective', study.objective || '');
    setVisible('#watchtower-goal', Boolean(study.objective));
    if (special) {
      renderSpecialMeeting('watchtower', study);
      return;
    }
    renderWatchtowerReading(study);
    renderStudyGallery('watchtower', study, 'Estudo de A Sentinela');
    requestAnimationFrame(resizeVisibleWatchtowerComments);
    setSource('#watchtower-original', study.url || officialMeetingLink(displayedWatchtowerWeek));
  }

  const dailyAudio = document.querySelector('#daily-audio-player');
  const dailyAudioSpeed = document.querySelector('#daily-audio-speed');
  const dailyAudioStatus = document.querySelector('#daily-audio-status');
  const dailyAudioOptions = document.querySelector('#daily-audio-options');
  let activeDailyAudio = '';
  dailyAudioSpeed.addEventListener('change', () => {
    const speed = Number(dailyAudioSpeed.value);
    if ([0.75, 1, 1.25, 1.5].includes(speed)) dailyAudio.playbackRate = speed;
  });
  dailyAudio.addEventListener('error', () => {
    if (activeDailyAudio) {
      dailyAudioStatus.hidden = false;
      dailyAudioStatus.textContent = 'Áudio indisponível. Tente atualizar a página.';
    }
  });
  function renderDailyAudio(content, selected) {
    const item = selected && Array.isArray(content?.dailyAudio) &&
      content.dailyAudio.find(entry => entry.date === selected.date);
    const path = item?.path || '';
    const valid = item?.voice === 'pf_dora' &&
      /^audio\/daily\/\d{4}-\d{2}-\d{2}-[a-f0-9]{24}\.mp3$/.test(path) &&
      path.startsWith('audio/daily/' + selected?.date + '-');
    const source = valid ? path : '';
    if (source !== activeDailyAudio) {
      dailyAudio.pause();
      activeDailyAudio = source;
      if (source) dailyAudio.src = source;
      else dailyAudio.removeAttribute('src');
      dailyAudio.load();
      dailyAudio.playbackRate = Number(dailyAudioSpeed.value) || 1;
    }
    dailyAudio.hidden = !source;
    dailyAudioOptions.hidden = !source;
    dailyAudioStatus.hidden = !!source;
    if (!source) dailyAudioStatus.textContent = 'Narração Kokoro ainda não disponível para hoje.';
  }

  function renderDailyOnly(content) {
    const today = brazilDay();
    displayedBrazilDay = today;
    const readings = [...(Array.isArray(content?.dailyReadings) ? content.dailyReadings : []), content?.daily];
    const selected = readings.find(item => item?.date === today &&
      item.verse && item.reference && item.content);
    dailyNeedsRefresh = !selected;
    setText('#today-date', asDate(today));
    setText('#daily-date', asDate(today));
    setText('#today-verse', selected?.verse || 'Texto diário de hoje ainda não disponível neste site.');
    setText('#today-reference', selected?.reference || '');
    setText('#daily-verse', selected?.verse || 'Texto diário de hoje ainda não disponível neste site.');
    setText('#daily-reference', selected?.reference || '');
    appendParagraphs('#daily-content', selected?.content ||
      'Abra o texto de hoje diretamente na Biblioteca Online da Torre de Vigia pelo link abaixo.');
    setSource('#daily-original', selected?.url || officialDailyLink(today));
    renderDailyAudio(content, selected);
  }

  async function refreshDailyFromSite() {
    const now = Date.now();
    if (now - lastDailyRequest < 60000) return;
    lastDailyRequest = now;
    try {
      const response = await fetch('data/content.json?at=' + now, { cache: 'no-store' });
      if (!response.ok) return;
      const incoming = await response.json();
      if (!incoming?.daily) return;
      if (Date.parse(incoming.updatedAt) < Date.parse(latestContent?.updatedAt)) return;
      const previous = latestContent;
      latestContent = incoming;
      renderDailyOnly(incoming);
      renderWatchtowerOnly(incoming);
      if (midweekNeedsRefresh || displayedMidweekWeek !== midweekTarget(brazilDay()) ||
          JSON.stringify(incoming.midweekStudy) !== JSON.stringify(previous?.midweekStudy) ||
          JSON.stringify(incoming.meetingExceptions) !== JSON.stringify(previous?.meetingExceptions)) renderMidweekOnly(incoming);
      if (displayedFamilyWeek !== familyTarget(brazilDay())) renderFamilyOnly(incoming);
    } catch (error) {
      console.warn('Não foi possível atualizar o texto diário neste momento:', error);
    }
  }

  function checkDailyDate() {
    const today = brazilDay();
    if (!latestContent) return;
    if (displayedBrazilDay !== today || displayedWatchtowerWeek !== watchtowerWeek(today)) {
      // Troca instantaneamente para a leitura pré-publicada, mesmo com atraso no GitHub Actions.
      renderDailyOnly(latestContent);
      renderWatchtowerOnly(latestContent);
      void refreshDailyFromSite();
    }
    if (displayedMidweekWeek !== midweekTarget(today)) renderMidweekOnly(latestContent);
    if (displayedFamilyWeek !== familyTarget(today)) renderFamilyOnly(latestContent);
    if ((dailyNeedsRefresh || watchtowerNeedsRefresh || midweekNeedsRefresh) &&
        Date.now() - lastDailyRequest >= 300000) void refreshDailyFromSite();
  }

  function scheduleDailyMidnightCheck() {
    // Alinha à virada do minuto; também confere ao retornar ao app no celular.
    const next = 60000 - (Date.now() % 60000) + 100;
    setTimeout(() => {
      checkDailyDate();
      scheduleDailyMidnightCheck();
    }, next);
  }

  function renderMidweekOnly(content) {
    const expected = midweekTarget(brazilDay());
    displayedMidweekWeek = expected;
    const valid = content.meeting?.weekOf === expected && content.midweekStudy?.weekOf === expected &&
      content.midweekStudy.content && content.meeting.reading;
    const special = specialMeetingForWeek(content, expected, 'midweek');
    midweekNeedsRefresh = !valid && !special;
    const meeting = special || (valid ? content.meeting : {});
    const midweek = special || (valid ? content.midweekStudy : {});
    setText('[href="#meetings-midweek"] .today-feature-eyebrow', special ? 'Evento especial' : 'Meio de semana');
    setText('#midweek .study-date-band-label', 'Nossa Vida e Ministério Cristão');
    setText('#midweek .study-edition', 'Reunião de meio de semana');
    setText('#midweek .study-heading-description', special ? 'Programação especial' : 'Programa da semana');
    setText('#midweek-original', 'Abrir programação oficial ↗');
    setText('#today-midweek-title', meeting.treasure || midweek.title || meeting.reading || 'Programação da semana ainda indisponível.');
    setText('#today-midweek-reading', special ? asDate(special.eventDate) + ' · Após o pôr do sol' : meeting.reading || midweek.title || '');
    setText('#today-midweek-date', 'Semana de ' + asDate(expected));
    setCover('#today-midweek-cover', studyImage(midweek), 'Ilustração do tema da reunião de meio de semana');
    setText('#midweek-title', midweek.title || meeting.reading || 'Programação da semana ainda indisponível.');
    setText('#midweek-date', weekRangeLabel(expected));
    if (special) {
      renderSpecialMeeting('midweek', special);
      return;
    }
    renderMidweekReading(midweek);
    renderStudyGallery('midweek', midweek, 'Reunião de meio de semana');
    setSource('#midweek-original', midweek.url || officialMeetingLink(expected));
  }

  function renderFamilyOnly(content) {
    const expected = familyTarget(brazilDay());
    displayedFamilyWeek = expected;
    const family = [content.familyWorship, ...(Array.isArray(content.familySchedule) ? content.familySchedule : []),
      ...(Array.isArray(content.familyUpcoming) ? content.familyUpcoming : [])].find(item => item?.weekOf === expected);
    setText('#today-family-title', family?.title || 'Adoração em família');
    setText('#today-family-date', 'Semana de ' + asDate(expected));
    setCover('#today-family-cover', family?.publicationImageUrl, 'Imagem da publicação da adoração em família');
    initializeFamilyPlan({...content, familyWorship: family || null});
  }

  function render(content) {
    renderDailyOnly(content);
    renderMidweekOnly(content);
    renderWatchtowerOnly(content);
    renderFamilyOnly(content);

  }

  async function load() {
    const status = document.querySelector('#content-status');
    try {
      const response = await fetch('data/content.json', { cache: 'no-store' });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const data = await response.json();
      if (!data || typeof data !== 'object' || !data.daily) throw new Error('Dados incompletos');
      latestContent = data;
      render(data);
      status.hidden = true;
    } catch (error) {
      status.textContent = 'Não foi possível carregar as leituras automáticas. Tente novamente com conexão ou consulte as fontes oficiais.';
      status.classList.add('error');
      console.warn('Falha ao carregar conteúdo:', error);
    }
  }

  document.querySelectorAll('[data-meeting-tab]').forEach(tab => {
    tab.addEventListener('click', () => {
      const next = '#meetings-' + tab.dataset.meetingTab;
      if (location.hash === next) selectMeeting(tab.dataset.meetingTab);
      else location.hash = next;
    });
    tab.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === 'Home' ? 'midweek'
        : event.key === 'End' ? 'weekend'
        : tab.dataset.meetingTab === 'midweek' ? 'weekend' : 'midweek';
      const selected = document.querySelector('[data-meeting-tab="' + next + '"]');
      selected.focus();
      const hash = '#meetings-' + next;
      if (location.hash === hash) selectMeeting(next);
      else location.hash = hash;
    });
  });
  // Atalhos da guia de emergências levam às seções internas sem mudar de aba.
  document.querySelectorAll('[data-reader-page="emergencies"] [data-scroll-to]')
    .forEach(button => {
      button.addEventListener('click', () => {
        const target = document.getElementById(button.dataset.scrollTo);
        if (target?.closest('[data-reader-page="emergencies"]') &&
            !document.querySelector('[data-reader-page="emergencies"]').hidden) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });

  addEventListener('resize', () => {
    resizeVisibleWatchtowerComments();
    resizeVisibleMidweekComments();
  });
  addEventListener('hashchange', navigate);
  addEventListener('focus', checkDailyDate);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkDailyDate();
  });
  scheduleDailyMidnightCheck();
  navigate();
  load();

})();
