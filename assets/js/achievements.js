'use strict';
// Conquistas derivadas dos dados existentes: sem prêmios financeiros extras ou sorteios.
const medalDefinitions=[
 {id:'first',name:'Primeira viagem',icon:'🚌',color:'#cd914f',goal:1,value:()=>s.trips,unit:'viagens da empresa',action:'journey',description:'Conclua a primeira viagem da empresa.'},
 {id:'school',name:'Motorista treinado',icon:'🎓',color:'#e7c66b',goal:1,value:()=>Number(s.tutorialCompleted===true),unit:'treinamento concluído',action:'tutorial',description:'Conclua a Autoescola Expresso Brasil (opcional).'},
 {id:'explorer',name:'Explorador',icon:'🗺️',color:'#77badc',goal:5,value:()=>s.trips,unit:'viagens da empresa',action:'journey',description:'Conclua cinco viagens da empresa, incluindo as dos funcionários.'},
 {id:'business',name:'Empresário',icon:'🏢',color:'#bca4ef',goal:3,value:()=>s.owned.length,unit:'ônibus adquiridos',action:'garage',description:'Tenha três ônibus na frota.'},
 {id:'fleet',name:'Mestre da frota',icon:'🚍',color:'#73bfa4',goal:6,value:()=>s.owned.length,unit:'ônibus adquiridos',action:'garage',description:'Adquira todos os seis modelos.'},
 {id:'legend',name:'Motorista lendário',icon:'👑',color:'#e5b340',goal:10,value:()=>level(),unit:'níveis',action:'journey',description:'Alcance o nível 10 da empresa.'}
];
let medalSignature='';
function medalState(){return medalDefinitions.map(d=>({...d,current:Math.min(d.goal,d.value()),done:d.value()>=d.goal}))}
function medalSnapshot(){return new Set(medalState().filter(m=>m.done).map(m=>m.id))}
function medalText(id,value){const el=$(id),t=String(value);if(el.textContent!==t)el.textContent=t}
function medalSVG(m){return '<svg class="medal-art" viewBox="0 0 80 90" aria-hidden="true"><path d="M24 48L13 87 33 77 40 87 44 48Z" fill="'+m.color+'"/><path d="M42 48L44 87 55 77 72 87 59 48Z" fill="'+m.color+'"/><circle cx="40" cy="33" r="29" fill="'+m.color+'" stroke="#fff2bd" stroke-width="2"/><circle cx="40" cy="33" r="22" stroke="#142638" opacity=".6" fill="none"/><text x="40" y="41" font-size="24" text-anchor="middle">'+m.icon+'</text></svg>'}
function renderAchievements(){
 if(sessionBlocked)return;const medals=medalState(),count=medals.filter(m=>m.done).length,xp=s.xp,lv=level(),within=xp%100;
 const sig=JSON.stringify([xp,medals.map(m=>m.current)]);if(sig===medalSignature)return;medalSignature=sig;
 for(const prefix of ['achievement','home-xp']){medalText(prefix+'-level','Nível '+lv);medalText(prefix+'-total',xp+' XP');medalText(prefix+'-remaining',(100-within)+' XP para o próximo nível');$(prefix+'-bar').value=within}
 medalText('medal-count',count+' de '+medals.length+' medalhas conquistadas');
 $('medal-gallery').innerHTML=medals.map(m=>'<article class="medal-card" data-medal="'+m.id+'" data-earned="'+m.done+'">'+medalSVG(m)+'<h3>'+m.name+'</h3><strong class="medal-status">'+(m.done?'✓ Conquistada':'🔒 A conquistar')+'</strong><p>'+m.description+'</p><progress max="'+m.goal+'" value="'+m.current+'" aria-label="Progresso de '+m.name+'"></progress><small>'+m.current+' de '+m.goal+' '+m.unit+'</small></article>').join('');
 // O tutorial permanece opcional: objetivos da empresa têm prioridade.
 const next=medals.find(m=>!m.done&&m.id!=='school')||medals.find(m=>!m.done);
 $('next-goal').hidden=!next;$('all-goals').hidden=!!next;
 if(next){medalText('next-goal-name',next.name);medalText('next-goal-description',next.description);medalText('next-goal-count',next.current+' de '+next.goal+' '+next.unit);$('next-goal-bar').max=next.goal;$('next-goal-bar').value=next.current;$('next-goal-action').dataset.target=next.action;medalText('next-goal-action',({journey:'Ir para viagem',garage:'Ir para garagem',tutorial:'Ir para autoescola'})[next.action]);medalText('home-next-goal',next.name+' · '+next.current+'/'+next.goal)}
 else medalText('home-next-goal','Todas as medalhas conquistadas! Continue viajando quando quiser.');
}
function celebrateJourney(before,previousLevel,reward){
 const unlocked=medalState().filter(m=>m.done&&!before.has(m.id));
 medalText('celebration-destination',trip[1]);medalText('celebration-reward',money(reward));medalText('celebration-passengers',pass);medalText('celebration-xp','+100 XP');
 medalText('celebration-level',level()>previousLevel?'Você chegou ao nível '+level()+'!':'Nível '+level());
 $('celebration-medals').hidden=unlocked.length===0;$('celebration-medals-list').textContent=unlocked.map(m=>m.name).join(' • ');
 const confetti=$('celebration-confetti');confetti.hidden=reducedMotion();confetti.classList.remove('celebration-active');if(!reducedMotion()){void confetti.offsetWidth;confetti.classList.add('celebration-active')}
 renderAchievements()
}
$('next-goal-action').onclick=()=>showScreen($('next-goal-action').dataset.target);
$('celebration-gallery').onclick=()=>{$('win').close();resetTrip();showScreen('achievements')};
