import {findCities} from './city-search.js';
import{mountWheel,spinWheel,startStars}from'./wheel.js';
import{buildReport,eventText,targetText,TOPIC_LABELS}from'./content.js';
import{buildPlainLanguage}from'./plain-language.js';
import{SIGNS,PLANETS,VERSION,norm}from'./engine.js';
import{parseBirthDate}from'./time.js';
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const STORAGE='nb-astro-2027-v1';let state={draft:null,last:null},current=null,report=null,city=null,worker,ready=false,busy=false,calcResolve=null,calcReject=null,toastTimer,activeOption=-1;
try{const saved=JSON.parse(localStorage.getItem(STORAGE));if(saved&&typeof saved==='object')state=saved;}catch{}
function persist(){try{localStorage.setItem(STORAGE,JSON.stringify(state));}catch{toast('Не удалось сохранить на устройстве. Скачайте текст прогноза.');}}
function toast(text){$('#toast').textContent=text;$('#toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').hidden=true,4200);}
function error(message){$('#form-error').textContent=message;$('#form-error').hidden=false;$('#form-error').scrollIntoView({behavior:'smooth',block:'center'});}
const formatDate=x=>new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',timeZone:'Europe/Moscow'}).format(new Date(x));
const fullDate=x=>new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Moscow'}).format(new Date(x));
function passDate(p,unknown){return unknown?(formatDate(p.earliest)===formatDate(p.latest)?`около ${formatDate(p.earliest)}`:`${formatDate(p.earliest)} — ${formatDate(p.latest)}`):formatDate(p.date);}
function positions(lon){const degrees=norm(lon),sign=SIGNS[Math.floor(degrees/30)],d=Math.floor(degrees%30),m=Math.floor((degrees%1)*60);return`${d}°${String(m).padStart(2,'0')}′ ${sign}`;}
function connection(e){return`${e.planet} → ${e.target} · ${e.aspect} ${e.angle}°`;}
function periodSummary(e){return`${e.unknown?'Ориентиры прохождения':'Точные прохождения'}: ${e.passes.map(p=>passDate(p,e.unknown)).join('; ')}`;}
function technicalEvent(e){return`<details><summary>На чём основана трактовка</summary><p class="technical">${esc(connection(e))}. Натальная точка: ${esc(positions(e.targetLongitude))}. Принятый орбис: 1°.${e.unknown?' Время рождения неизвестно; показан диапазон возможных дат, а не точный момент.':''}</p>${e.passes.map(p=>`<p class="technical">${esc(passDate(p,e.unknown))}${p.retro?' · обратное видимое движение':''}. Окно аспекта: ${esc(formatDate(p.start))} — ${esc(formatDate(p.end))}.</p>`).join('')}</details>`;}
function section(title,html){return`<section class="report-section"><h2>${title}</h2>${html}</section>`;}
function paragraph(x){return`<p>${esc(x)}</p>`;}
function showHome(){if(busy)return;$('#result').hidden=true;$('#home').hidden=false;document.body.classList.remove('show-result');$('#restore').hidden=!current&&!state.last;scrollTo({top:0,behavior:'smooth'});}
function showResult(result,scroll=true){
 current=result;report=buildReport(result);$('#home').hidden=true;$('#result').hidden=false;document.body.classList.add('show-result');$('#result-topic').textContent=TOPIC_LABELS[result.topic];$('#result-title').textContent=report.title;$('#result-subtitle').textContent=`${result.birth.unknown?'Без времени рождения · ориентировочные периоды':'Натальная карта и транзиты'} · 2027 · даты по Москве`;
 const unknown=result.birth.unknown?'<p class="note">Время рождения неизвестно. Асцендент, MC, дома и аспекты к Луне не используются. Остальные точки проверены на изменения за возможные сутки рождения; периоды показаны с учётом этой неопределённости.</p>':'';
 let html=section('Главная тема года',unknown+paragraph(report.intro)+paragraph(report.opening));
 html+=section('Внутренний вопрос',paragraph(report.paradox));
 const seenAspects=new Set(),seenTargets=new Set();const targetParagraph=e=>{const key=String(e.targetId);if(seenTargets.has(key))return paragraph(e.focus);seenTargets.add(key);return paragraph(targetText(e,result.topic));};const aspectParagraphs=group=>[...new Set(group.map(x=>x.angle))].filter(angle=>{if(seenAspects.has(angle))return false;seenAspects.add(angle);return true;}).map(angle=>paragraph(group.find(x=>x.angle===angle).paragraphs[1])).join('');
 const groups=[];for(const event of report.events){let g=groups.find(x=>x[0].body===event.body);if(!g){g=[];groups.push(g);}g.push(event);}
 html+=section('Личные акценты 2027 года',groups.length?groups.map(group=>`<div class="period"><h3>${esc(group[0].title)}</h3>${paragraph(group[0].paragraphs[0])}${aspectParagraphs(group)}${group.map(e=>`<div class="transit-point"><h4>${esc(e.target)} · ${esc(e.aspect)}</h4><p class="period-label">${esc(periodSummary(e))}</p>${targetParagraph(e)}${e.passes.length>1?'<p class="technical">Несколько прохождений одной конфигурации: их даты перечислены выше. Можно возвращаться к вопросу с новым опытом.</p>':''}${technicalEvent(e)}</div>`).join('')}</div>`).join(''):paragraph('По выбранным показателям точных прохождений не найдено. Это не оценка насыщенности вашей жизни. Общие вопросы ниже не выдаются за персональные события.'));
 html+=section('Год по месяцам',`<p class="note">Окна выбраны по орбису 1°. Одна длительная конфигурация может продолжаться несколько месяцев. Границы описывают геометрию аспекта, не сроки жизненного события.</p><div class="month-grid">${report.months.map(m=>`<section class="month-card"><h3>${esc(m.month)}</h3>${m.events.length?m.events.map(e=>`<p>${esc(e.title)}. ${esc(e.focus)}</p><p class="month-dates">${esc(connection(e))}</p>`).join(''):'<p>В этом месяце по выбранным правилам не выделен отдельный точный акцент. Можно вернуться к главной теме года и собственным наблюдениям.</p>'}</section>`).join('')}</div>`);
 html+=section('На что можно опереться',paragraph(report.resource));html+=section('Вопрос к себе',paragraph(report.question));html+=section('Послание на путь',paragraph(report.closing));
 const method=result.method,h=result.houses,offset=result.birth.offset;const offsetLabel=offset===null?'Время не задано':`UTC${offset>=0?'+':'−'}${Math.floor(Math.abs(offset)/60)}:${String(Math.round(Math.abs(offset)%60)).padStart(2,'0')}`;
 html+=section('Расчётная основа',`<p class="note">Положения планет вычислены. Текст является астрологической интерпретацией и не обещает конкретных событий.${result.topic==='health'?' По карте нельзя установить диагноз, назначить лечение или выбрать дату медицинской процедуры.':''}</p><details><summary>Показать карту, метод и источники</summary><table class="method-table"><tbody><tr><th>Эфемериды</th><td>Swiss Ephemeris ${esc(method.engine)}</td></tr><tr><th>Система</th><td>Тропическая, геоцентрическая</td></tr><tr><th>Часовой пояс рождения</th><td>${esc(result.input.city.tz)}<br>${esc(offsetLabel)}</td></tr><tr><th>Дома</th><td>${h?(h.system==='P'?'Плацидус':'Цельнознаковые · высокая широта'):'Не рассчитывались'}</td></tr><tr><th>Орбис</th><td>1°; аспекты 0°, 60°, 90°, 120°, 180°</td></tr><tr><th>Доступные связи</th><td>${report.count}; для обзора выбрано ${report.events.length}</td></tr><tr><th>Версия метода</th><td>${esc(result.version)}</td></tr></tbody></table>${h?.fallback?'<p class="technical">На этой широте Плацидус не рассчитывается. Применена явно обозначенная цельнознаковая система.</p>':''}<table class="method-table"><thead><tr><th>Натальная точка</th><th>${result.birth.unknown?'Диапазон за сутки':'Положение'}</th></tr></thead><tbody>${result.natal.map(n=>`<tr><td>${esc(n.symbol)} ${esc(n.name)}</td><td>${result.birth.unknown?`${esc(positions(n.min))} — ${esc(positions(n.max))}`:esc(positions(n.lon))}${result.birth.unknown&&(!result.targets.includes(n.id))?' · не использована в этой теме':''}</td></tr>`).join('')}${h?`<tr><td>ASC</td><td>${esc(positions(h.asc))}</td></tr><tr><td>MC</td><td>${esc(positions(h.mc))}</td></tr>`:''}</tbody></table><p class="technical">Временные зоны: исторические правила IANA из браузера. Место: ${esc(result.input.city.name)}, координаты ${result.input.city.lat.toFixed(4)}, ${result.input.city.lon.toFixed(4)}. ${result.birth.unknown?'':'Момент UTC: '+esc(result.birth.utc)+'.'} Для старых дат исторические записи и исходное время могут иметь собственные ограничения.</p><p class="technical">Темы связаны с натальными планетами${h?' и управителями тематических домов':''}. Медленные транзиты имеют приоритет в годовом чтении. Это редакционный порядок, не мера вероятности.</p><p class="technical"><a href="https://www.astro.com/swisseph/swephprg.htm" target="_blank" rel="noopener noreferrer">Swiss Ephemeris</a> · <a href="https://cafeastrology.com/transits.html" target="_blank" rel="noopener noreferrer">Принцип транзитов</a> · <a href="https://www.iana.org/time-zones" target="_blank" rel="noopener noreferrer">IANA</a></p></details>`);
 const plain=buildPlainLanguage(report,result.topic,result.birth.unknown);
 html+=`<section id="plain-language" class="report-section plain-language" aria-labelledby="plain-language-title"><p class="eyebrow">Ваш разбор без сложных терминов</p><h2 id="plain-language-title" tabindex="-1">Что это значит простыми словами</h2>${paragraph(plain.intro)}<p class="plain-summary">${esc(plain.summary)}</p>${plain.unknownNote?paragraph(plain.unknownNote):''}${plain.general?paragraph(plain.general):''}${plain.items.map((item,i)=>`<section class="plain-item"><h3>${i+1}. ${esc(item.title)}</h3>${paragraph(item.meaning)}<p><strong>Например.</strong> ${esc(item.example)}</p><p><strong>С чего можно начать.</strong> ${esc(item.step)}</p>${item.connections.map(c=>`<div class="plain-period"><p>${esc(c.focus)} ${esc(c.meaning)}</p><p class="period-label">${esc(c.event.unknown?'Примерные даты для возвращения к этому вопросу':'Даты для возвращения к этому вопросу')}: ${esc(c.event.passes.map(p=>passDate(p,c.event.unknown)).join('; '))}.</p></div>`).join('')}</section>`).join('')}${plain.items.length?`<p class="note">${esc(plain.datesNote)}</p>`:''}<h3>Один вопрос на ближайшее время</h3>${paragraph(plain.closing)}</section>`;
 $('#report-body').innerHTML=html;$('#restore').hidden=false;if(scroll){scrollTo({top:0,behavior:'instant'});$('#result-title').focus({preventScroll:true});}
}
// Both input methods feed one validated date; never pad or reshape a partial value while typing.
const dateField=$('#birth-date'),daySelect=$('#birth-day'),monthSelect=$('#birth-month'),yearSelect=$('#birth-year');
const dateSelects=[daySelect,monthSelect,yearSelect],padDate=n=>String(n).padStart(2,'0');
const normalizeDate=value=>{
 const v=value.trim();
 if(/^\d{8}$/.test(v))return v.replace(/^(\d{2})(\d{2})(\d{4})$/,'$1.$2.$3');
 const iso=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
 if(iso)return [iso[3],iso[2],iso[1]].join('.');
 const local=/^(\d{1,2})[./\s-]+(\d{1,2})[./\s-]+(\d{4})$/.exec(v);
 return local?[padDate(local[1]),padDate(local[2]),local[3]].join('.'):v;
};
function populateDays(wanted=daySelect.value){
 const y=Number(yearSelect.value)||2000,m=Number(monthSelect.value);
 const days=m?new Date(Date.UTC(y,m,0)).getUTCDate():31;
 daySelect.length=1;
 for(let n=1;n<=days;n++)daySelect.add(new Option(String(n),padDate(n)));
 daySelect.value=Number(wanted)<=days?wanted:'';
}
function syncDateSelects(){
 const v=/^(\d{2})\.(\d{2})\.(\d{4})$/.exec(normalizeDate(dateField.value));
 monthSelect.value=v?.[2]||'';yearSelect.value=v?.[3]||'';
 populateDays(v?.[1]||'');
 if(!monthSelect.value)monthSelect.value='';
 if(!yearSelect.value)yearSelect.value='';
}
function clearDateError(){
 $('#birth-date-error').hidden=true;
 for(const el of [dateField,...dateSelects])el.removeAttribute('aria-invalid');
}
function reportDateError(message){
 const error=$('#birth-date-error');
 error.textContent=message;error.hidden=false;
 const target=$('#manual-date').open?dateField:dateSelects.find(select=>!select.value)||daySelect;
 target.setAttribute('aria-invalid','true');target.focus();
}
for(const [i,name] of 'Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь'.split(' ').entries())monthSelect.add(new Option(name,padDate(i+1)));
for(let y=Math.min(new Date().getFullYear(),2026);y>=1900;y--)yearSelect.add(new Option(String(y),String(y)));
populateDays();
function readInput(){return{date:normalizeDate(dateField.value),time:$('#birth-time').value,unknown:$('#unknown-time').checked,city,topic:document.querySelector('[name=topic]:checked').value,fold:document.querySelector('[name=fold]:checked')?.value??null};}
function draft(){if(busy)return;state.draft=readInput();persist();}
function setCity(c){city=c;$('#city').value=c.name;$('#city-options').hidden=true;$('#city').setAttribute('aria-expanded','false');$('#city-hint').textContent=`${c.name} · ${country(c.country)} · ${c.tz}`;$('#city-hint').classList.add('selected');draft();}
const names=new Intl.DisplayNames(['ru'],{type:'region'});function country(code){try{return code?names.of(code):'Координаты заданы вручную';}catch{return code;}}
let cityRequest = 0;
let cityList;
function loadCities() {
  cityList = fetch('cities.json')
    .then(response => {
      if (!response.ok) throw new Error('City catalogue unavailable');
      return response.json();
    })
    .catch(() => []);
}

async function searchCities() {
  const field = $('#city');
  const list = $('#city-options');
  const text = field.value;
  const request = ++cityRequest;
  city = null;
  $('#city-hint').classList.remove('selected');
  draft();
  if (text.split(',')[0].trim().length < 2) {
    list.hidden = true;
    field.setAttribute('aria-expanded', 'false');
    return;
  }
  const message = document.createElement('p');
  message.className = 'field-hint';
  message.textContent = 'Ищем населённый пункт…';
  list.replaceChildren(message);
  activeOption = -1;
  list.hidden = false;
  field.setAttribute('aria-expanded', 'true');
  const result = await findCities(text, await cityList);
  if (request !== cityRequest || field.value !== text || list.hidden) return;
  list.replaceChildren();
  for (const place of result.cities) {
    const option = document.createElement('button');
    option.type = 'button';
    option.role = 'option';
    option.innerHTML = `${esc(place.name)}<small>${esc(country(place.country))} · ${esc(place.region || place.ascii)} · ${esc(place.tz)}</small>`;
    option.addEventListener('click', () => setCity(place));
    list.append(option);
  }
  if (!result.complete || !result.cities.length) {
    message.textContent = result.complete
      ? 'Не нашли населённый пункт. Попробуйте другое написание или укажите координаты.'
      : 'Расширенный справочник не загрузился. Повторите поиск или укажите координаты.';
    list.append(message);
  }
}
function bootEngine(){ready=false;$('#spin-button').disabled=true;$('#retry-engine').hidden=true;$('#calculation-status').textContent='Загружаем карту неба…';worker?.terminate();worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});worker.onmessage=({data})=>{if(data.type==='ready'){ready=true;$('#spin-button').disabled=false;$('#calculation-status').textContent='Всё готово. Выберите тему и откройте свой год.';}if(data.type==='progress'){$('#calculation-progress').value=data.value;$('#calculation-status').textContent='Сопоставляем вашу карту и транзиты 2027 года…';}if(data.type==='result'){calcResolve?.(data.result);calcResolve=calcReject=null;}if(data.type==='error'){if(data.code==='AMBIGUOUS_TIME')$('#fold-choice').hidden=false;if(data.code==='INIT_FAILED'){ready=false;$('#retry-engine').hidden=false;$('#calculation-status').textContent=data.message;}calcReject?.(new Error(data.message));calcResolve=calcReject=null;}};worker.onerror=()=>{ready=false;$('#retry-engine').hidden=false;$('#calculation-status').textContent='Расчётный модуль не загрузился. Попробуйте ещё раз.';calcReject?.(new Error('Не удалось завершить расчёт. Повторите загрузку.'));calcResolve=calcReject=null;};}
async function calculate(e){e.preventDefault();if(busy||!ready)return;$('#form-error').hidden=true;const input=readInput();if(!input.date)return reportDateError('Выберите день, месяц и год рождения или введите дату вручную.');try{parseBirthDate(input.date);}catch(err){return reportDateError(err.message);}clearDateError();if(!input.unknown&&!input.time)return error('Укажите время рождения или отметьте «Не знаю время».');if(!city)return error('Выберите город рождения из списка или укажите координаты.');busy=true;$('#birth-fields').disabled=true;$('#spin-button').disabled=true;$('#spin-button').textContent='Колесо открывает ваш год…';$('#calculation-progress').hidden=false;$('#calculation-progress').value=0;const animation=spinWheel($('#wheel'));$('#wheel-stage').scrollIntoView({behavior:'smooth',block:'center'});try{const calc=new Promise((resolve,reject)=>{calcResolve=resolve;calcReject=reject;worker.postMessage({type:'calculate',input});});const timeout=new Promise((_,reject)=>{const id=setTimeout(()=>{const err=new Error('Расчёт занял слишком много времени. Повторите загрузку.');err.code='CALC_TIMEOUT';reject(err);},60000);calc.finally(()=>clearTimeout(id)).catch(()=>{});});const result=await Promise.race([calc,timeout]);$('#calculation-status').textContent='Прогноз готов. Открываем результат…';$('#calculation-progress').value=1;await animation.done;state.draft=input;state.last=result;persist();showResult(result);}catch(e){animation.cancel();if(e.code==='CALC_TIMEOUT'){calcResolve=calcReject=null;bootEngine();}error(e.message);}finally{busy=false;$('#birth-fields').disabled=false;$('#spin-button').disabled=!ready;$('#spin-button').innerHTML='Вращать колесо <span aria-hidden="true">✧</span>';$('#calculation-progress').hidden=true;$('#calculation-status').textContent=ready?'Всё готово. Выберите тему и откройте свой год.':'Повторите загрузку расчётного модуля.';}}
function shareText(home){return home||!current?'Твой 2027 · Наталья Бессонова. Выбери тему и открой свой астрологический прогноз.':`Твой 2027 · ${TOPIC_LABELS[current.topic]}\n${report.title}\n\n${report.question}\n\nАстрологическая интерпретация Натальи Бессоновой.`;}
const shareURL=()=>'https://taplink.cc/nn_bessonova/p/11c5685/';
async function share(home=false){const data={title:'Твой 2027 · Наталья Бессонова',text:shareText(home),url:shareURL()};if(navigator.share){try{await navigator.share(data);return;}catch(e){if(e.name==='AbortError')return;}}$('#share-link').value=data.url;$('#share-dialog').showModal();}
async function copyLink(){try{await navigator.clipboard.writeText(shareURL());$('#share-dialog').close();toast('Ссылка скопирована');}catch{$('#share-link').focus();$('#share-link').select();$('#share-instruction').textContent='Не удалось скопировать автоматически. Скопируйте выделенный адрес вручную.';}}
function saveBlob(blob,name){const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
function textReport(){const parts=['ТВОЙ 2027 · Наталья Бессонова',TOPIC_LABELS[current.topic],...Array.from($('#forecast').querySelectorAll('h1,h2,h3,p')).map(e=>e.textContent)];return parts.join('\n\n');}
const fileStem=()=>`Tvoi_2027_${({money:'Dengi',relationships:'Otnosheniya',health:'Zdorovye'})[current.topic]}`;
function wrapText(ctx,text,width){const words=text.split(/\s+/),lines=[];let line='';for(const word of words){const next=line?line+' '+word:word;if(ctx.measureText(next).width>width&&line){lines.push(line);line=word;}else line=next;}if(line)lines.push(line);return lines;}
async function saveCard(){if(!report)return;const c=document.createElement('canvas');c.width=1080;c.height=1440;const x=c.getContext('2d'),g=x.createRadialGradient(540,420,5,540,600,950);g.addColorStop(0,'#29204c');g.addColorStop(.6,'#0e1533');g.addColorStop(1,'#070b20');x.fillStyle=g;x.fillRect(0,0,1080,1440);x.strokeStyle='#b68a47';x.lineWidth=2;x.strokeRect(44,44,992,1352);x.textAlign='center';x.fillStyle='#f3d6a0';x.font='34px Georgia';x.fillText('Наталья Бессонова',540,118);x.font='92px Georgia';x.fillText('ТВОЙ 2027',540,255);x.font='italic 44px Georgia';x.fillText(TOPIC_LABELS[current.topic],540,333);const image=new Image();image.src='assets/zodiac-reference.png';try{await image.decode();x.drawImage(image,350,370,380,380);}catch{}x.fillStyle='#ffdf9e';x.font='52px Georgia';let y=835;for(const line of wrapText(x,report.title,850)){x.fillText(line,540,y);y+=65;}x.font='32px Georgia';x.fillStyle='#e8deca';y+=50;for(const line of wrapText(x,report.question,820)){x.fillText(line,540,y);y+=48;}x.font='23px Georgia';x.fillStyle='#bda883';x.fillText('Твой путь выбираешь ты.',540,1290);x.font='19px Georgia';x.fillText('Астрологическая интерпретация',540,1335);const blob=await new Promise(r=>c.toBlob(r,'image/png'));if(blob)saveBlob(blob,fileStem()+'.png');else toast('Карточку не удалось сохранить. Попробуйте сохранить текст.');}
mountWheel($('#wheel'));startStars();loadCities();bootEngine();
// Align the illustrated temple floor with the live wheel at every viewport size.
function alignCosmicScene(){if($('#home').hidden)return;const shell=$('.site-shell'),bottom=$('#wheel-stage').getBoundingClientRect().bottom-shell.getBoundingClientRect().top-12;shell.style.setProperty('--cosmic-height',`${Math.round(bottom/.695)}px`);}
const sceneObserver=new ResizeObserver(alignCosmicScene);sceneObserver.observe($('#home'));sceneObserver.observe($('#birth-form'));alignCosmicScene();
$('#birth-form').addEventListener('submit',calculate);$('#retry-engine').onclick=bootEngine;
function dateChanged(){clearDateError();$('#fold-choice').hidden=true;for(const choice of document.querySelectorAll('[name=fold]'))choice.checked=false;draft();}
for(const select of dateSelects)select.addEventListener('change',()=>{
 if(select!==daySelect)populateDays();
 dateField.value=dateSelects.every(el=>el.value)?dateSelects.map(el=>el.value).join('.'):'';
 dateChanged();
});
dateField.addEventListener('input',()=>{syncDateSelects();dateChanged();});
dateField.addEventListener('change',()=>{dateField.value=normalizeDate(dateField.value);syncDateSelects();dateChanged();});
$('#birth-time').onchange=()=>{$('#fold-choice').hidden=true;draft();};$('#unknown-time').onchange=()=>{$('#birth-time').disabled=$('#unknown-time').checked;$('#fold-choice').hidden=true;draft();};
document.querySelectorAll('[name=topic],[name=fold]').forEach(e=>e.addEventListener('change',draft));$('#city').addEventListener('input',searchCities);
$('#city').addEventListener('keydown',e=>{const options=Array.from($('#city-options').querySelectorAll('button'));if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();activeOption=Math.max(0,Math.min(options.length-1,activeOption+(e.key==='ArrowDown'?1:-1)));options.forEach((o,i)=>o.setAttribute('aria-selected',i===activeOption));}if(e.key==='Enter'&&!$('#city-options').hidden&&options[activeOption]){e.preventDefault();options[activeOption].click();}if(e.key==='Escape'){$('#city-options').hidden=true;$('#city').setAttribute('aria-expanded','false');}});
document.addEventListener('click',e=>{if(!e.target.closest('.city-wrap')){$('#city-options').hidden=true;$('#city').setAttribute('aria-expanded','false');}});
$('#apply-place').onclick=()=>{const lat=Number($('#latitude').value),lon=Number($('#longitude').value),tz=$('#timezone').value.trim();if(!$('#latitude').value||!$('#longitude').value||!tz||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return error('Укажите допустимые координаты и часовой пояс.');try{new Intl.DateTimeFormat('ru',{timeZone:tz}).format(new Date());}catch{return error('Укажите зону в формате Europe/Moscow.');}setCity({name:$('#city').value.trim()||'Моё место рождения',lat,lon,tz,country:'',region:'',manual:true});$('#manual-place').open=false;};
try{for(const z of Intl.supportedValuesOf('timeZone')){const o=document.createElement('option');o.value=z;$('#zones').append(o);}}catch{}
$('#back').onclick=showHome;$('#another-topic').onclick=()=>{showHome();setTimeout(()=>$('.topic-picker').scrollIntoView({behavior:'smooth',block:'center'}),100);};$('#restore').onclick=()=>{const r=current??state.last;if(r)showResult(r);};
$('#share-home').onclick=()=>share(true);$('#share-result').onclick=()=>share(false);$('#copy-link').onclick=copyLink;$('#save-result').onclick=()=>$('#save-dialog').showModal();
document.querySelectorAll('.dialog-close').forEach(b=>b.onclick=()=>b.closest('dialog').close());document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}}));
$('#download-text').onclick=()=>saveBlob(new Blob(['\ufeff'+textReport()],{type:'text/plain;charset=utf-8'}),fileStem()+'.txt');$('#print-pdf').onclick=()=>{$('#save-dialog').close();print();};$('#download-card').onclick=saveCard;
$('#forget').onclick=()=>{try{localStorage.removeItem(STORAGE);}catch{}state={draft:null,last:null};current=report=city=null;$('#birth-form').reset();syncDateSelects();clearDateError();$('#manual-date').open=false;$('#fold-choice').hidden=true;$('#birth-time').disabled=false;$('#city-hint').textContent='Начните вводить название и выберите город из списка.';$('#city-hint').classList.remove('selected');$('#restore').hidden=true;showHome();toast('Данные и результат удалены из этого браузера.');};
if(state.draft){const d=state.draft;dateField.value=normalizeDate(d.date||'');syncDateSelects();if(dateField.value&&!dateSelects.every(el=>el.value))$('#manual-date').open=true;$('#birth-time').value=d.time||'';$('#unknown-time').checked=!!d.unknown;$('#birth-time').disabled=!!d.unknown;if(TOPIC_LABELS[d.topic])document.querySelector(`[name=topic][value=${d.topic}]`).checked=true;if(d.city){city=d.city;$('#city').value=city.name;$('#city-hint').textContent=`${city.name} · ${country(city.country)} · ${city.tz}`;$('#city-hint').classList.add('selected');}if(d.fold)document.querySelector(`[name=fold][value=${d.fold}]`)?.setAttribute('checked','');}
if(state.last?.schema===1&&state.last?.version===VERSION&&Array.isArray(state.last.events)){try{showResult(state.last,false);}catch{state.last=null;}}
