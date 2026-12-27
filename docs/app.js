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
// Final takeaways use the same ranked entries and Moscow dates as the report.
const TAKEAWAYS = {
 money: {
  lead: {
   2: 'В 2027 году попробуйте договориться о деньгах до того, как возьмётесь за работу. Если о цене заговорить только в конце, может выясниться, что каждый с самого начала имел в виду совсем другую сумму.',
   3: 'Если вам легко похвалить чужую работу, а за свою неловко попросить денег, начните с одной привычки. Назвав цену, дайте человеку ответить. Вы ещё даже не знаете, дорого ли ему, а скидку, бывает, уже предложили.',
   4: 'Посмотрите, какое дело вы уже почти закончили, но за него до сих пор не получили ни рубля. Может, осталось отправить расчёт, показать работу заказчику или напомнить об оплате. С этого и стоит начать.',
   5: 'Хотите в 2027 году зарабатывать больше? Тогда решите, сколько вечеров в неделю вы готовы отдать работе. Если деньги нужны для того, чтобы чаще бывать с семьёй, обидно будет не видеть её ради прибавки.',
   6: 'Проверьте, за что вам сейчас платят и сколько всего вы успели взять на себя с тех пор, как договорились о цене. Бывает, зарплата всё та же, а за время отпуска вас уже приходится заменять двоим.',
   7: 'Если хочется сменить работу, попробуйте сначала выяснить, от чего именно вы устали. Может, дело вам по-прежнему нравится, а вот ездить через весь город и отвечать по вечерам на звонки уже нет.',
   8: 'Когда вам говорят «на этом можно хорошо заработать», спросите, сколько денег останется у вас на руках и когда вы их получите. Пока ответа нет, легко мысленно потратить деньги, которые вам ещё никто не обещал.',
   9: 'Если деньги в семье общие, обсудите, какими суммами каждый из вас вправе распоряжаться сам. Обоим важно понимать, на что можно рассчитывать и какие покупки будете обсуждать вместе.',
   general: 'В этом расчёте нет личных дат для этой темы. Вот с чего можно начать в любое время. Вспомните, когда вы в последний раз смотрели на полученную сумму и думали, что за такую работу этого маловато.'
  },
  story: [
   'Возьмём простой пример. Вам предлагают за субботу 6 000 рублей. Вроде бы неплохо. На материалы уйдёт 1 500, ещё 500 — на дорогу. Останется 4 000. Сама работа займёт пять часов. А купить всё нужное, доехать, дождаться заказчика и вернуться домой — ещё три. Вы отдадите всю субботу и получите по 500 рублей за час.',
   'Кого-то такая сумма вполне устроит. А кто-то вспомнит, что за эти же деньги мог взять небольшой заказ рядом с домом и уже к обеду освободиться. Вот ради чего стоит считать и деньги, и время. Пока перед глазами только те самые шесть тысяч, сравнить два предложения трудно.',
   'Если вы работаете за зарплату, вспомните, о чём договаривались при устройстве на работу. Допустим, вас однажды попросили подменить коллегу. Коллега давно вернулся, а отчёты за него вы по-прежнему делаете каждую пятницу. За четыре пятницы по полдня набегает два полных рабочих дня.',
   'Как об этом поговорить с руководителем? «Эти отчёты занимают у меня полдня в неделю. Давайте решим, кому их передать. Если они остаются у меня, какую из прежних задач мы снимем или сколько вы готовы доплачивать?»',
   'Бывает, что отказаться от работы сейчас просто нельзя. Тогда выберите одно условие, которое вам по силам изменить. Скажем, договоритесь, что материалы покупает заказчик. Или заранее уточните, что именно нужно сдать к пятнице, а что спокойно подождёт до понедельника.'
  ],
  extra: {
   2: 'После разговора напишите пару строк о том, что решили. Если человек понял вас иначе, это выяснится ещё до начала работы.',
   3: 'Прикиньте заранее, за какую сумму вы с радостью возьмётесь за ту же работу ещё раз. Это хорошая отправная точка для разговора о цене.',
   4: 'Загляните в переписку по последнему заказу. Если работа уже принята, а денег пока нет, уточните, в какой день ждать оплату.',
   5: 'Если впереди большой заказ, попробуйте сначала выполнить небольшую платную часть. Так вы узнаете, сколько времени уйдёт на остальное.',
   6: 'Обсудите и срок. Фраза «помогу до конца недели» оставляет вам право в понедельник вернуться к своим делам.',
   7: 'Попробуйте один раз провести встречу по видеосвязи, если это удобно обоим. Посмотрите, сколько времени и денег вы сэкономили на дороге.',
   8: 'Уточните, от чего зависит премия и когда её выплатят. Пока условия неизвестны, посчитайте, устраивает ли вас одна только ставка.',
   9: 'Если вы рассчитываете на помощь родных, выясните заранее, нужно ли возвращать деньги. Даже близкие люди могут понимать помощь по-разному.',
   general: 'Для начала хватит одного примера из собственной жизни. Выберите дело, которое вам регулярно предлагают на одних и тех же условиях.'
  },
  review: 'Сравните две похожие рабочие недели. Сколько денег у вас осталось после расходов? Во сколько вы закончили работу?',
  end: 'Если за те же деньги вы теперь ужинаете дома с близкими, а раньше в это время ещё работали, прибавку легко посчитать. У вас появился целый свободный вечер.'
 },
 relationships: {
  lead: {
   2: 'В 2027 году попробуйте замечать момент, когда вы уже ответили за близкого человека, хотя ещё ни о чём его не спросили. «Ему это неинтересно», «она всё равно откажется». А вдруг ответ вас удивит?',
   3: 'Вспомните, когда вам в последний раз было особенно хорошо рядом с близким человеком. Скажите ему, что именно вас тогда тронуло. Может быть, он и не догадывается, как много для вас значил тот обычный вечер.',
   4: 'Если вам хочется увидеться, позвоните и предложите встретиться. Дальше посмотрите, что сделает человек со своей стороны. Тянуть на себе всё общение только потому, что вы однажды сделали первый шаг, вы не обязаны.',
   5: 'В 2027 году попробуйте узнать о близком человеке что-нибудь новое. Например, куда он мечтает съездить, если у вас обоих освободятся выходные. Заодно расскажите, куда давно хочется вам.',
   6: 'Вспомните, о чём вы когда-то договорились с близким человеком. Может быть, тогда вам и правда было удобно забирать детей, делать покупки или ездить к родителям каждую субботу. А сейчас это по-прежнему удобно?',
   7: 'Если вам всё чаще хочется побыть в одиночестве, попробуйте сказать об этом, пока ещё есть силы на спокойный разговор. Объясните, какое время хочется оставить себе и когда вы с удовольствием побудете вместе.',
   8: 'В 2027 году стоит присмотреться к тому, что происходит между вами на самом деле. Особенно если вы давно живёте надеждой, что вот ещё немного, у человека наладятся дела и тогда у вас наконец всё сложится.',
   9: 'Если вам тревожно, когда близкий человек долго не выходит на связь, подумайте, о чём вы хотели бы договориться. Одно короткое «я доехал» и требование весь вечер отчитываться о каждом шаге — разные вещи.',
   general: 'В вашем расчёте нет личных дат для этой темы. Начать можно с любого разговора, после которого у вас осталось чувство, что вы с близким человеком вроде бы согласились друг с другом, а на душе всё равно скребёт.'
  },
  story: [
   'Представьте, что ещё в среду вы договорились провести субботу вдвоём. Утром в субботу один из вас собирается за город, а второй уже вытащил всё из шкафа, чтобы вместе разобрать вещи. И ведь оба держат слово.',
   'Тут легко обидеться. Особенно если вы уже присмотрели уютное кафе по дороге и представляли, как за обедом наконец поговорите обо всём, до чего вечерами не доходили руки. Только вот про кафе и про то, как вы соскучились, второй человек слышит впервые.',
   'А если ещё в среду сказать, чего вам на самом деле хочется? «Мне так не хватает наших разговоров. Давай в субботу сходим куда-нибудь вдвоём? Хочется хоть пару часов поболтать, как раньше». А потом послушайте ответ. Может, на поездку сил уже нет, а сходить вместе в кофейню за углом вы оба будете рады.',
   'А если в ответ вы снова слышите «как-нибудь потом»? Предложите человеку самому выбрать день. Если без ваших напоминаний встреча так и не состоится, обратите внимание, как часто это бывает.',
   'Это пригодится и тем, кто только знакомится. После встречи, где вам было хорошо, вполне можно об этом сказать. А дальше посмотрите, интересуется ли человек вашей жизнью, помнит ли, о чём вы говорили, предлагает ли увидеться снова. И как вам самим рядом с ним?'
  ],
  extra: {
   2: 'Если ответ звучит туманно, уточните его на месте. «Мне пока оставить субботу свободной или я могу строить свои планы?»',
   3: 'Вспомните и о том, как другой человек проявляет заботу. Может, пока вы ждали тёплых слов, он вставал пораньше, чтобы подвезти вас на работу.',
   4: 'Обратите внимание, легко ли вам самим сказать «сегодня я не хочу». У вас есть такое же право отказаться, как и у другого человека.',
   5: 'Попробуйте по очереди придумывать, чем заняться вдвоём. Заодно узнаете, что каждому из вас интересно теперь.',
   6: 'Если встречам мешают домашние дела, обсудите, кто и что возьмёт на себя. Иногда свободный вечер начинается с того, что ужин готовят по очереди.',
   7: 'Оставьте в планах время для себя. Вам обоим может нравиться проводить воскресное утро по-разному, а за обедом делиться впечатлениями.',
   8: 'Если вы давно чего-то ждёте, вспомните слова человека как можно точнее. Что он вам обещал, а на что вы сами очень надеялись?',
   9: 'Заметьте, удаётся ли вам спокойно строить свои планы, если близкий человек занят. Ваши встречи с друзьями тоже заслуживают места в календаре.',
   general: 'Вспомните один недавний разговор. Какую свою просьбу вы тогда так и не произнесли вслух? Если она всё ещё важна, начните с неё.'
  },
  review: 'Посмотрите, что вышло из того разговора. Вы оба нашли время друг для друга? Удалось ли вам сказать, чего хочется, и услышать ответ?',
  end: 'Взаимность видна в мелочах. Иногда вы зовёте человека за город. А иногда он сам звонит в пятницу и спрашивает, во сколько за вами заехать. Если же вы месяцами слышите «как-нибудь потом», сколько ещё суббот вы готовы держать свободными?'
 },
 health: {
  lead: {
   2: 'Попробуйте заметить, во сколько на самом деле заканчивается ваш рабочий день. Если в шесть вы уходите домой, а в десять вечера всё ещё отвечаете на вопросы коллег, сколько времени остаётся лично вам?',
   3: 'Вспомните, что вы любили делать просто так, для удовольствия. И когда в последний раз у вас находилось на это время в обычный будний день? Попробуйте вернуть в свою неделю хотя бы одно такое занятие.',
   4: 'В 2027 году присмотритесь, в какие моменты вы начинаете спешить, хотя вас никто не торопит. Иногда, выиграв полчаса, мы тут же находим ещё одно дело. А ведь можно было просто спокойно пообедать.',
   5: 'Прежде чем вписать в календарь ещё одно полезное занятие, посмотрите, какой час оно займёт. Если в этот час вы собирались спокойно поужинать или просто полежать с книгой, стоит ли его отдавать?',
   6: 'Если вы отдыхаете, только когда всё переделано, вспомните, когда в последний раз такой день наступал. На этой неделе начните с простого. Решите заранее, во сколько сегодня закончите дела.',
   7: 'Посмотрите, как устроен ваш обычный день. Может быть, вы до сих пор встаёте пораньше, чтобы приготовить всем завтрак, хотя дети давно выросли и по утрам каждый уходит из дома в своё время.',
   8: 'Если вас беспокоит самочувствие, не ждите особой даты в календаре. Расскажите врачу, что именно вы чувствуете и когда это началось. А для себя присмотритесь, как проходит ваш обычный день и хватает ли вам отдыха.',
   9: 'Попробуйте разок оставить что-нибудь недоделанным. Например, пусть чистое бельё полежит в корзине до завтра. Если сама мысль об этом не даёт вам спокойно усесться в кресло, вот с чем можно начать в 2027 году.',
   general: 'В расчёте нет личных дат для этой темы. Начните с самого обычного дня. Вспомните, когда вам вчера впервые захотелось передохнуть и сколько ещё дел вы успели сделать, прежде чем наконец присели.'
  },
  story: [
   'Представьте, что вы пришли домой, поставили чайник и решили десять минут посидеть в тишине. Пока вода закипала, загрузили стирку. Потом позвонили родителям, разобрали сумки, ответили на пару сообщений. Вспомнили про чай, когда он уже остыл.',
   'Казалось бы, мелочь. Но если так проходит каждый вечер, откуда возьмётся время на себя? Можно сколько угодно обещать себе, что с понедельника начнёте отдыхать. В понедельник опять будет ужин, кто-нибудь позвонит, да и бельё само себя не развесит.',
   'Поэтому начните с того места, где у вас обычно остывает чай. В следующий раз налейте его и сядьте. Если дома сразу попросят что-нибудь найти или подсказать, дайте себе эти десять минут. «Я сейчас допью чай и подойду». Посмотрите, с чем за это время домашние справятся сами.',
   'А если вы и присесть не успеваете, потому что с работы надо заехать за ребёнком, потом в магазин и ещё приготовить ужин? Тут полезнее открыть семейный календарь. «По вторникам я совсем не успеваю. Ты сможешь забирать ребёнка или взять на себя ужин?» Обсудите, что кому по силам.',
   'Если рассчитывать приходится только на себя, выберите одно дело, которое можно упростить. Например, в самый загруженный день недели разогреть вчерашний ужин. А освободившиеся полчаса оставьте себе, даже если на глаза тут же попался пыльный подоконник.'
  ],
  extra: {
   2: 'Посмотрите, какие сообщения действительно требуют немедленного ответа. Если по работе это возможно, договоритесь, до какого часа вы на связи.',
   3: 'Подумайте, чего вам сейчас хочется для себя. Можно позвонить подруге, включить любимую музыку или побыть в тишине. Выбирать вам.',
   4: 'Если ловите себя на мысли «сейчас быстренько ещё и это», остановитесь на минуту. Что случится, если вернуться к этому делу завтра?',
   5: 'Когда вас попросят о новой услуге, дайте себе время заглянуть в календарь. «Я посмотрю, успеваю ли, и перезвоню» — вполне подходящий ответ.',
   6: 'Выберите время, после которого вы по возможности оставляете домашние дела до утра. Предупредите об этом тех, кто привык на вас рассчитывать.',
   7: 'Попробуйте перенести одно привычное дело на другое время. Через несколько дней оцените, стало ли вам удобнее жить по такому расписанию.',
   8: 'Обратите внимание, как часто за день на вопрос «Как ты?» вы по привычке отвечаете «Нормально». А как вы на самом деле себя чувствуете?',
   9: 'Если за отдых приходится оправдываться даже перед собой, вспомните, стали бы вы требовать от близкого человека вымыть весь дом перед тем, как присесть.',
   general: 'Подумайте, какое дело вы по привычке ставите впереди отдыха. С него и начните. Сразу менять весь распорядок дня незачем.'
  },
  review: 'Сравните два обычных вечера. Удалось ли вам передохнуть, когда этого захотелось? Что помогло, а что снова помешало?',
  end: 'По прогнозу нельзя узнать причину недомогания. Если самочувствие вас тревожит, обратитесь к врачу. А для повседневной заботы о себе пусть у вас будет очень простой ориентир. Сколько раз за эту неделю вы успели выпить чай, пока он не остыл?'
 }
};

function takeaways(report, topic, unknown) {
 const copy = TAKEAWAYS[topic];
 const first = report.events[0];
 const next = report.events.find(e => e.body !== first?.body);
 const dates = first?.passes || [];
 const note = {
  money: 'Запишите, сколько вы получили за последнюю работу, сколько потратили и сколько часов на неё ушло. Сохраните эти три цифры.',
  relationships: 'Вспомните одну важную для вас договорённость. Что вы решили вместе и что с тех пор каждый из вас сделал? Запишите, как обстоят дела сейчас.',
  health: 'Запишите сегодня, чем вы собирались заняться для себя и что из этого получилось. Если времени опять не хватило, вспомните, куда оно ушло.'
 }[topic];
 let reminder = 'Через месяц загляните в эту запись. Поставьте себе напоминание в телефоне, чтобы в ежедневной суете про неё не забыть.';
 if (dates.length) {
  const selected = dates.length === 1 ? dates : [dates[0], dates[dates.length - 1]];
  const labels = [...new Set(selected.map(p => passDate(p, unknown)))];
  reminder = 'Когда вернуться к записи? ' +
   (unknown ? 'Примерные сроки из вашего прогноза — ' : labels.length === 1 ? 'Ориентир из вашего прогноза — ' : 'Возьмите две даты из своего прогноза — ') +
   labels.join(' и ') + '. ' + (unknown ? 'Время рождения неизвестно. ' : '') +
   'Это напоминание. Начать можно уже сейчас.';
 }
 return [copy.lead[first?.body] || copy.lead.general, ...copy.story,
  copy.extra[next?.body] || copy.extra.general, note, reminder, copy.review, copy.end];
}

function renderTakeaways(report, topic, unknown) {
 const lines = takeaways(report, topic, unknown);
 return `<section class="report-section" aria-labelledby="year-takeaways"><h2 id="year-takeaways" tabindex="-1">Главные выводы на 2027 год</h2>
  <p class="plain-summary">${esc(lines[0])}</p>
  ${lines.slice(1, -4).map(paragraph).join('')}
  <h3>Как понять, что изменилось</h3>
  ${lines.slice(-4, -1).map(paragraph).join('')}
  <p class="plain-summary">${esc(lines.at(-1))}</p></section>`;
}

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
 html+=renderTakeaways(report,result.topic,result.birth.unknown);
 $('#report-body').innerHTML='<button type="button" class="another-topic" id="jump-takeaways">Перейти к выводам ↓</button>'+html;
 $('#jump-takeaways').onclick=()=>{const title=$('#year-takeaways');title.focus({preventScroll:true});title.scrollIntoView({block:'start'});};
 $('#restore').hidden=false;if(scroll){scrollTo({top:0,behavior:'instant'});$('#result-title').focus({preventScroll:true});}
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
