const formatters=new Map();
function fmt(zone){if(!formatters.has(zone))formatters.set(zone,new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}));return formatters.get(zone);}
export function localParts(ms,zone){const p={};for(const x of fmt(zone).formatToParts(new Date(ms)))if(x.type!=='literal')p[x.type]=Number(x.value);return p;}
export function parseBirthDate(text){const a=/^(\d{2})\.(\d{2})\.(\d{4})$/.exec(text);if(!a)throw new Error('Введите дату рождения в формате ДД.ММ.ГГГГ.');const [day,month,year]=a.slice(1).map(Number),ms=Date.UTC(year,month-1,day);const d=new Date(ms);if(year<1900||year>2026||d.getUTCFullYear()!==year||d.getUTCMonth()!==month-1||d.getUTCDate()!==day||ms>Date.now())throw new Error('Проверьте дату рождения. Поддерживаются даты с 1900 года до сегодняшнего дня.');return {year,month,day};}
export function possibleInstants(date,time,zone){
 const [hour,minute]=time.split(':').map(Number);if(!/^\d{2}:\d{2}$/.test(time)||hour>23||minute>59)throw new Error('Укажите время рождения или отметьте «Не знаю время».');
 const wanted=Date.UTC(date.year,date.month-1,date.day,hour,minute),offsets=new Set();
 for(let h=-48;h<=48;h+=3){const ms=wanted+h*3600000,p=localParts(ms,zone);offsets.add(Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second)-ms);}
 const matches=[];for(const off of offsets){const ms=wanted-off,p=localParts(ms,zone);if(p.year===date.year&&p.month===date.month&&p.day===date.day&&p.hour===hour&&p.minute===minute&&p.second===0)matches.push(ms);}
 return [...new Set(matches)].sort((a,b)=>a-b);
}
export function localDayBounds(date,zone){
 const noon=Date.UTC(date.year,date.month-1,date.day,12),same=ms=>{const p=localParts(ms,zone);return p.year===date.year&&p.month===date.month&&p.day===date.day;};
 let first=null,last=null;for(let ms=noon-36*3600000;ms<=noon+36*3600000;ms+=15*60000)if(same(ms)){first??=ms;last=ms;}
 if(first===null)throw new Error('В этом часовом поясе такая местная дата отсутствует. Проверьте место и дату рождения.');
 let a=first-15*60000,b=first;for(let i=0;i<30;i++){const m=(a+b)/2;if(same(m))b=m;else a=m;}const start=Math.ceil(b/1000)*1000;
 a=last;b=last+15*60000;for(let i=0;i<30;i++){const m=(a+b)/2;if(same(m))a=m;else b=m;}return {start,end:Math.ceil(b/1000)*1000};
}
export function resolveBirth(input){
 const date=parseBirthDate(input.date);if(!input.city||!Number.isFinite(input.city.lat)||!Number.isFinite(input.city.lon)||Math.abs(input.city.lat)>90||Math.abs(input.city.lon)>180)throw new Error('Выберите место рождения из списка.');
 try{fmt(input.city.tz).format(new Date());}catch{throw new Error('Часовой пояс города не распознан. Выберите его вручную.');}
 if(input.unknown){const {start,end}=localDayBounds(date,input.city.tz);return {date,ms:(start+end)/2,start,end,unknown:true,offset:null};}
 const options=possibleInstants(date,input.time,input.city.tz);
 if(!options.length)throw new Error('Такого местного времени не было из-за перевода часов. Проверьте время или выберите «Не знаю время».');
 if(options.length>1&&!['earlier','later'].includes(input.fold)){const e=new Error('В этот день часы переводили назад: время встречается дважды. Выберите первое или второе вхождение.');e.code='AMBIGUOUS_TIME';throw e;}
 const ms=options[input.fold==='later'?options.length-1:0];return {date,ms,start:ms,end:ms,unknown:false,offset:(Date.UTC(date.year,date.month-1,date.day,...input.time.split(':').map(Number))-ms)/60000};
}
