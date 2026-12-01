const WHEEL_ART='assets/zodiac-reference.png';
export function mountWheel(el){
 const image=(cls)=>`<img class="${cls}" src="${WHEEL_ART}" alt="" draggable="false" fetchpriority="high">`;
 const gearCenters=[[35,31],[57,34],[27,59],[49,72],[65,65]];
 el.innerHTML=`<div class="reference-layer zodiac">${image('reference-art')}</div><div class="reference-layer inner-mechanism">${image('reference-art')}</div><div class="reference-layer galaxy-layer">${image('reference-art')}</div>${gearCenters.map(([x,y],i)=>`<div class="detail-gear" style="left:${x-7}%;top:${y-7}%;--art-left:${-(x-7)/14*100}%;--art-top:${-(y-7)/14*100}%" data-direction="${i%2?-1:1}">${image('gear-art')}</div>`).join('')}<div class="light-orbit" aria-hidden="true"></div><div class="light-orbit second" aria-hidden="true"></div>`;
}
export function spinWheel(el){
 const stage=el.parentElement,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,duration=reduced?450:8500;
 stage.classList.add('spinning');
 const entries=[[el.querySelector('.zodiac'),1440],[el.querySelector('.inner-mechanism'),-1080],[el.querySelector('.galaxy-layer'),2160],...Array.from(el.querySelectorAll('.detail-gear')).map((g,i)=>[g,(i%2?-1:1)*(i%3+3)*720])];
 const animations=entries.map(([e,deg])=>e.animate([{rotate:'0deg'},{rotate:`${deg}deg`}],{duration,easing:'cubic-bezier(.18,.04,.14,1)',fill:'forwards'}));
 const clean=()=>{animations.forEach(a=>a.cancel());stage.classList.remove('spinning');};
 const done=Promise.all(animations.map(a=>a.finished.catch(()=>{}))).then(clean);
 return {done,cancel:clean};
}
export function startStars(){
 const canvas=document.querySelector('#stars'),ctx=canvas.getContext('2d');if(!ctx)return;const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;let stars=[],width,height,last=0;
 const resize=()=>{width=innerWidth;height=innerHeight;const ratio=Math.min(devicePixelRatio||1,1.5);canvas.width=width*ratio;canvas.height=height*ratio;ctx.setTransform(ratio,0,0,ratio,0,0);stars=Array.from({length:Math.min(180,Math.round(width*height/5000))},(_,i)=>({x:((i*7919)%10000)/10000*width,y:((i*3571)%10000)/10000*height,r:i%7===0?1.2:.55,phase:i*1.37}));};
 function draw(t){if(!document.hidden&&(t-last>55||reduced)){last=t;ctx.clearRect(0,0,width,height);for(const s of stars){ctx.globalAlpha=.3+.5*(Math.sin(t/2200+s.phase)+1)/2;ctx.fillStyle=s.r>1?'#f2d3a0':'#b6b7f9';ctx.beginPath();ctx.arc(s.x,s.y,s.r,0,2*Math.PI);ctx.fill();}}if(!reduced)requestAnimationFrame(draw);}
 resize();addEventListener('resize',()=>{resize();if(reduced)draw(0);});requestAnimationFrame(draw);
}
