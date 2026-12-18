// Keep the distributed pop-up engine intact. Its public interface is window.__book.
const byId = id => document.getElementById(id);
const query = new URLSearchParams(location.search);
const embedded = parent !== window;
const lang = query.get('lang') === 'en' ? 'en' : 'fr';
const entry = '/' + lang + '/books/paradis-des-mathematiques/';
const chapter = Number(query.get('chapter'));
const valid = n => Number.isInteger(n) && n >= 1 && n <= 10;
const fallback = byId('recovery');
const textLink = fallback.querySelector('a');
let failed = false;
if (lang === 'en') {
  document.documentElement.lang = lang;
  document.title = 'The Paradise of Mathematics';
  byId('loader').firstElementChild.textContent = 'Opening…';
  fallback.querySelector('h1').textContent = document.title;
  fallback.querySelector('p').textContent = 'The interactive scene could not load. All ten summaries are available without 3D.';
  fallback.querySelector('button').textContent = 'Try again';
  textLink.textContent = 'Read the summaries';
}
textLink.href = entry + (valid(chapter) ? '#chapter-' + chapter : '#chapters');
if (embedded) textLink.addEventListener('click', event => {
  event.preventDefault();
  parent.postMessage('fm-text', location.origin);
});
fallback.querySelector('button').addEventListener('click', () => location.reload());
function recover() {
  if (failed) return;
  failed = true;
  byId('loader').style.display = 'none';
  byId('ui').hidden = true;
  byId('c').hidden = true;
  fallback.hidden = false;
  textLink.focus();
}
const startup = setTimeout(recover, 18000);
byId('c').addEventListener('webglcontextlost', recover);
addEventListener('error', event => {
  if (!event.filename?.startsWith(new URL('assets/', location.href).href)) return;
  recover();
});
addEventListener('unhandledrejection', event => {
  if (/import|module|webgl/i.test(String(event.reason))) recover();
});

async function start() {
  if(!window.WebGL2RenderingContext) return recover();
  const { t: translate } = await import('./assets/index-C9RxrNRS.js');
  const book = window.__book;
  if (!book || failed) return recover();
  if (['fr','en','ar','zh'].includes(query.get('lang'))) await book.setLang(query.get('lang'));
  if (valid(chapter)) book.p = chapter + 1;
  clearTimeout(startup);
  const title = byId('tName');
  title.setAttribute('aria-live','polite');
  const progress = byId('reading-progress');
  const ids = ['golden','platonic','mandelbrot','tesseract','probability','waves','tangent','integral','transforms','infinity'];
  const labels = {
    fr:['Lire','Retour à la 3D'], en:['Read','Back to 3D'],
    ar:['اقرأ','العودة إلى العرض الثلاثي الأبعاد'], zh:['阅读','返回立体书']
  };
  const read = document.createElement('button');
  read.id = 'folio-read';
  read.type = 'button';
  read.hidden = true;
  byId('expandFolio').before(read);
  const panel = document.createElement('dialog');
  panel.id = 'reading-panel';
  panel.setAttribute('aria-labelledby','reading-title');
  panel.innerHTML = '<form method="dialog"><button autofocus></button></form><small></small><h2 id="reading-title"></h2><p></p><strong></strong><p></p><aside></aside>';
  document.body.append(panel);
  const words = () => labels[document.documentElement.lang.split('-')[0]] || labels.fr;
  read.addEventListener('click', () => {
    const id = ids[Math.round(book.p)-2];
    if (!id) return;
    const elements = panel.querySelectorAll('small,h2,p,strong,aside');
    ['kicker','title','poem','paperTitle','paperBody','prompt'].forEach((key,i) => {
      const field = 'pages.' + id + '.' + key;
      const value = translate(field);
      elements[i].textContent = field === value ? '' : value;
    });
    panel.querySelector('button').textContent = words()[1] + ' ×';
    panel.showModal();
  });
  function update() {
    const page = Math.round(book.p);
    const number = page - 1;
    read.hidden = !valid(number);
    read.textContent = words()[0];
    const url = new URL(location.href);
    const language = document.querySelector('#langbar [aria-pressed="true"]')?.dataset.lang;
    if (language) url.searchParams.set('lang', language);
    progress.style.transform = 'scaleX(' + Math.min(1,Math.max(0,number/10)) + ')';
    if (valid(number)) {
      url.searchParams.set('chapter', String(number));
      try { localStorage.setItem('fm-chapter', String(number)); } catch {}
    } else url.searchParams.delete('chapter');
    if (url.href !== location.href) history.replaceState(null, '', url.href);
    if (embedded) parent.postMessage('fm-page',location.origin);
    const label = byId('folio');
    label.inert = !label.classList.contains('show');
  }
  // Wait for a turn to settle, so intermediate pages never become bookmarks.
  let timer;
  function settle(){
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (Math.abs(book.p - Math.round(book.p)) < .001) update();
      else settle();
    },180);
  }
  new MutationObserver(settle).observe(title,{childList:true});
  new MutationObserver(settle).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  new MutationObserver(()=>{byId('folio').inert=!byId('folio').classList.contains('show')})
    .observe(byId('folio'),{attributes:true,attributeFilter:['class']});
  settle();
  const back = document.createElement('a');
  back.id = 'return-book';
  back.textContent = lang==='fr' ? '← Livres' : '← Books';
  back.href = '/' + lang + '/books/';
  if(!embedded) document.body.append(back);

  // Leave native input keys, sliders and button activation to the browser.
  // A single trackpad gesture can emit many wheel events.
  let lastWheel = -Infinity, wheelDelta = 0, lastTurn = -Infinity;
  addEventListener('wheel', event => {
    if (panel.open || event.ctrlKey || event.target !== byId('c')) {
      event.stopImmediatePropagation();
      return;
    }
    const now = performance.now();
    event.stopImmediatePropagation();
    if (now-lastWheel > 220) wheelDelta = 0;
    lastWheel = now;
    if (now-lastTurn < 900) return;
    wheelDelta += event.deltaY * (event.deltaMode === 1 ? 16 : 1);
    if (Math.abs(wheelDelta) >= 100) {
      book.goTo(Math.round(book.p)+Math.sign(wheelDelta));
      lastTurn = now;
      wheelDelta = 0;
    }
  }, {capture:true, passive:true});
  addEventListener('keydown', e => {
    if (panel.open) { e.stopImmediatePropagation(); return; }
    if (e.key==='Escape' && embedded && !document.body.matches('.atelier,.sheet-open,.info-open')) {
      parent.postMessage('fm-close',location.origin);
    }
    if (e.key === ' ' && e.target.closest('button')) e.stopImmediatePropagation();
    if (e.key === 'Tab' || e.target.closest('input,textarea,select,button,a,[contenteditable]')) return;
    if (e.key==='End') {
      e.preventDefault();
      book.p=11;
    }
  },true);
}
start().catch(recover);
