import {createEngine} from './engine.js';
let engine;
try{engine=await createEngine();postMessage({type:'ready',engine:engine.swe.version()});}catch(e){postMessage({type:'error',message:'Не удалось загрузить эфемериды. Проверьте соединение и обновите страницу.',code:'INIT_FAILED'});}
onmessage=async({data})=>{if(data.type!=='calculate'||!engine)return;try{const result=await engine.forecast(data.input,p=>postMessage({type:'progress',...p}));postMessage({type:'result',result});}catch(e){postMessage({type:'error',message:e.message,code:e.code});}};
