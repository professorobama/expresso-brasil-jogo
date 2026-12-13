'use strict';
// As preferências são independentes das regras da viagem.
const motionMedia=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
function reducedMotion(){return !!(s.accessPrefs.reduced||motionMedia?.matches)}
function applyAccessibility(){
 const root=document.documentElement,a=s.accessPrefs;
 root.dataset.contrast=a.contrast?'high':'normal';root.dataset.textSize=a.textSize;root.dataset.simple=String(a.simple);root.dataset.motion=reducedMotion()?'reduced':'normal';
 $('access-contrast').checked=a.contrast;$('access-text').value=a.textSize;$('access-simple').checked=a.simple;$('access-motion').checked=a.reduced;
 const note=motionMedia?.matches?'Movimentos reduzidos ativos pela configuração do dispositivo.':a.reduced?'Movimentos reduzidos ativos.':'Movimentos normais.';
 if($('access-motion-status').textContent!==note)$('access-motion-status').textContent=note;
 if(reducedMotion()&&typeof terminalAnimation!=='undefined'&&terminalAnimation){terminalAnimation.duration=0;updateTerminal()}
}
function changeAccessibility(){
 if(!ensureSession())return;s.accessPrefs={contrast:$('access-contrast').checked,textSize:$('access-text').value,simple:$('access-simple').checked,reduced:$('access-motion').checked};applyAccessibility();save();
}
function initAccessibility(){applyAccessibility()}
for(const id of ['access-contrast','access-text','access-simple','access-motion'])$(id).addEventListener('change',changeAccessibility);
if(motionMedia?.addEventListener)motionMedia.addEventListener('change',()=>{if(sessionStarted&&!sessionBlocked)applyAccessibility()});
$('skip-content').addEventListener('click',e=>{e.preventDefault();$('heading-'+activeScreen).focus();});
function updateRoadText(){
 if(sessionBlocked)return;
 const near=phase==='drive'?traffic.filter(t=>t.z>.72&&t.z<.98).map(t=>['esquerda','central','direita'][t.l+1]):[];
 const text=phase==='drive'?'Trânsito próximo: '+(near.length?[...new Set(near)].join(', '):'nenhum')+'. '+(trip?'Destino: '+trip[1]+'. Faltam aproximadamente '+Math.ceil(trip[2]*(1-p/100))+' km.':''):'Ônibus parado na rodoviária. Escolha uma rota e embarque.';
 if($('road-description').textContent!==text)$('road-description').textContent=text;
}
