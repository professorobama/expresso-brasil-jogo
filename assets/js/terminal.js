'use strict';
// Animações decorativas: nunca alteram a contagem, o caixa ou a recompensa.
let terminalAnimation=null;
const terminalReduced=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
function platformFor(r){return String(Math.max(0,routes.findIndex(x=>x[0]===r[0]&&x[1]===r[1]))%6+1).padStart(2,'0')}
function terminalInfo(){let r=trip||route();return {city:phase==='finish'?r[1]:r[0],destination:r[1],platform:platformFor(r),count:phase==='idle'?capacity():pass}}
function beginTerminalAnimation(kind){terminalAnimation={kind,start:performance.now(),duration:terminalReduced()?0:1800};updateTerminal(performance.now())}
function terminalFraction(now=performance.now()){return terminalAnimation?terminalAnimation.duration===0?1:clamp((now-terminalAnimation.start)/terminalAnimation.duration,0,1):1}
function skipTerminalAnimation(){if(terminalAnimation)terminalAnimation.duration=0;updateTerminal(performance.now())}
function resetTerminalAnimation(){terminalAnimation=null}
function terminalText(id,t){const el=$(id);if(el.textContent!==t)el.textContent=t}
function updateTerminal(now=performance.now()){
 if(sessionBlocked)return;const info=terminalInfo(),anim=terminalAnimation,f=terminalFraction(now);
 $('terminal-panel').hidden=phase==='drive'||phase==='finish';
 terminalText('terminal-city',info.city);terminalText('terminal-destination',info.destination);terminalText('terminal-platform',info.platform);
 terminalText('terminal-count',phase==='idle'?info.count+' aguardando':info.count+' embarcados');
 terminalText('terminal-stage',phase==='idle'?'Aguardando embarque':phase==='boarded'?(f<1&&anim?.kind==='board'?'Embarcando passageiros':'Embarque concluído'):phase==='finish'?'Chegada ao destino':'Em viagem');
 $('skip-boarding').hidden=!(phase==='boarded'&&anim?.kind==='board'&&f<1);
 $('arrival-animation').hidden=phase!=='finish';$('skip-arrival').hidden=!(phase==='finish'&&anim?.kind==='arrival'&&f<1);
 if(phase==='finish'){terminalText('arrival-city',info.city);terminalText('arrival-platform',info.platform);terminalText('arrival-count',String(pass));terminalText('arrival-stage',f<1?'Desembarque em andamento':'Desembarque concluído');$('arrival-progress').value=f*100;for(const [i,el] of Array.from($('arrival-people').children).entries()){const offset=clamp(f*1.4-i*.09,0,1);el.setAttribute('transform','translate('+Math.round(offset*165)+' 0)');el.style.opacity=String(.35+.65*offset)}}
}
function passengerFigure(x,y,k,walking=0){let c=['#e5a44d','#428dc5','#9b75c4','#38a478','#e78483'][k%5];circle(x,y-30,7,'#d4a17c');rr(x-9,y-22,18,22,5,c);ctx.save();ctx.strokeStyle='#293e53';ctx.lineWidth=4;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x-4,y-2);ctx.lineTo(x-5-walking,y+10);ctx.moveTo(x+4,y-2);ctx.lineTo(x+5+walking,y+10);ctx.stroke();ctx.restore();rr(x+10,y-9,10,15,2,'#ae7848');rect(x+13,y-13,4,4,'#344e62')}
function drawTerminal(now,night){const info=terminalInfo(),f=terminalFraction(now),moving=phase==='boarded'&&terminalAnimation?.kind==='board'&&f<1;
 // Terminal e fila esquemática, visível na câmera externa.
 rect(20,280,332,152,night?'#334c62':'#d9e5e8');rr(14,270,344,40,8,'#12365b');label('RODOVIÁRIA',186,296,22);for(let i=0;i<4;i++){rect(32+i*78,320,62,73,night?'#56758b':'#87b9d0');rect(60+i*78,320,4,73,'#dbe5ea')}rect(19,398,337,34,'#9aadb6');rr(30,313,300,31,5,'#152d3d');label(info.city+' · PLATAFORMA '+info.platform,180,334,14,'#ffdb70');
 rect(20,434,390,8,'#ffdb70');for(let i=0;i<Math.min(8,info.count);i++){let x=55+(i%4)*66,y=456+Math.floor(i/4)*45;if(phase==='idle')passengerFigure(x,y,i,0);else if(moving){let a=clamp(f*1.5-i*.065,0,1);if(a<1)passengerFigure(x+(418-x)*a,y-(y-430)*a,i,Math.sin(now/90+i)*3)}else if(phase==='finish')passengerFigure(350-(i%4)*65,451+Math.floor(i/4)*38,i,0)}
 rr(716,205,222,55,8,'#12365b');label('DESTINO',827,223,13,'#d2e8fa');label(info.destination,827,246,18,'#ffdb70')
}
$('skip-boarding').onclick=skipTerminalAnimation;$('skip-arrival').onclick=skipTerminalAnimation;
