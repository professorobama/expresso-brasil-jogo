'use strict';
// A autoescola nunca chama gas(), board(), finish(), pay() ou altera variáveis da viagem real.
const schoolLessons=['Conhecendo o ônibus','Recebendo passageiros','Aprendendo a dirigir','Cuidados na estrada','Primeira viagem de treinamento'];
const schoolSteps=[
 [0,'horn','Experimente a buzina. Pressione Buzina.'],
 [1,'door','Abra as portas do ônibus.'],
 [1,'board','Embarque os passageiros de treinamento.'],
 [1,'door','Feche as portas antes de partir.'],
 [1,'depart','Pressione Partir para sair da plataforma.'],
 [2,'gas','Acelere para movimentar o ônibus.'],
 [2,'right','Mude para a faixa da direita.'],
 [2,'left','Volte para a faixa central.'],
 [2,'brake','Freie até parar o ônibus.'],
 [3,'fuel','O combustível está baixo. Abasteça o ônibus parado.'],
 [3,'rest','A energia está baixa. Faça uma parada para descansar.'],
 [3,'toll','Pague o pedágio simulado com o ônibus parado.'],
 [4,'gas','Acelere para iniciar o trecho final.'],
 [4,'advance','Avance os três trechos da rota de treinamento.'],
 [4,'brake','Você chegou à rodoviária. Freie para parar.'],
 [4,'arrive','Desembarque os passageiros e conclua o treinamento.']
];
const schoolActions=[['horn','📣 Buzina'],['door','🚪 Portas'],['board','👥 Embarcar'],['depart','🚌 Partir'],['gas','⬆ Acelerar'],['brake','🛑 Frear'],['left','⬅ Esquerda'],['right','➡ Direita'],['fuel','⛽ Abastecer'],['rest','😴 Descansar'],['toll','🎫 Pedágio'],['advance','🛣 Avançar trecho'],['arrive','🏁 Desembarcar']];
let schoolRun=null,schoolFeedback='';
function schoolFresh(){return {step:0,doors:false,passengers:0,departed:false,speed:0,lane:0,fuel:100,energy:100,toll:false,distance:0}}
function schoolInstruction(){return schoolRun?schoolSteps[schoolRun.step][2]:'Escolha Iniciar treinamento. Você pode aprender ou jogar livremente.'}
function schoolText(id,value){const el=$(id);if(el.textContent!==String(value))el.textContent=String(value)}
function renderSchool(){
 const running=!!schoolRun,done=s.tutorialCompleted===true,step=running?schoolSteps[schoolRun.step]:null;
 $('school-intro').hidden=running;$('school-training').hidden=!running;$('school-certificate').hidden=running||!done;
 schoolText('school-start',done?'↻ Repetir treinamento':'▶ Iniciar treinamento');schoolText('school-record',done?'Certificado conquistado neste navegador.':'Treinamento opcional, sem custo e sem alterar sua empresa.');
 if(!running)return;
 const a=schoolRun;schoolText('school-phase',schoolLessons[step[0]]);schoolText('school-step',(a.step+1)+' de '+schoolSteps.length);$('school-progress').value=a.step;
 schoolText('school-instruction',schoolInstruction());schoolText('school-feedback',schoolFeedback);
 schoolText('school-speed',a.speed+' km/h');schoolText('school-doors',a.doors?'Abertas':'Fechadas');schoolText('school-passengers',a.passengers);schoolText('school-lane',['Esquerda','Central','Direita'][a.lane+1]);schoolText('school-fuel',a.fuel+'%');schoolText('school-energy',a.energy+'%');schoolText('school-toll',a.toll?'Pago':'Pendente');schoolText('school-distance',a.distance+' / 3');
 $('school-route-progress').value=a.distance;$('school-bus').setAttribute('transform','translate('+a.lane*43+' 0)');
 for(const el of $('school-actions').querySelectorAll('button')){const correct=el.dataset.action===step[1];el.classList.toggle('school-target',correct);if(correct)el.setAttribute('aria-describedby','school-instruction');else el.removeAttribute('aria-describedby')}
 for(const [i,el] of Array.from($('school-phases').children).entries()){el.dataset.state=i<step[0]?'done':i===step[0]?'current':'waiting';if(i===step[0])el.setAttribute('aria-current','step');else el.removeAttribute('aria-current')}
}
function startSchool(){if(!ensureSession()||activeScreen!=='tutorial')return;schoolRun=schoolFresh();schoolFeedback='Vamos aprender juntos!';renderSchool();$('school-instruction').focus({preventScroll:true});narrate(schoolInstruction(),'school-0',{priority:true})}
function abandonSchool(){schoolRun=null;schoolFeedback='';cancelSpeech();renderSchool()}
function leaveSchool(){if(schoolRun)abandonSchool()}
function completeSchool(){
 // O único dado persistido pelo treinamento é a conclusão, nunca dinheiro ou XP.
 const previous=s.tutorialCompleted;s.tutorialCompleted=true;if(!save()){s.tutorialCompleted=previous;schoolFeedback='Não foi possível salvar o certificado. Tente concluir novamente.';renderSchool();return}
 schoolRun=null;schoolFeedback='';renderSchool();renderAchievements();$('school-certificate-title').focus({preventScroll:true});narrate('Parabéns, Matheus! Você concluiu a Autoescola Expresso Brasil.','school-complete',{priority:true})
}
function schoolAction(action){
 if(!schoolRun||activeScreen!=='tutorial'||!ensureSession())return false;
 const a=schoolRun,step=schoolSteps[a.step];if(action!==step[1]){schoolFeedback='Ainda não! Tente o botão destacado: '+schoolActions.find(x=>x[0]===step[1])[1]+'.';renderSchool();return false}
 switch(action){
 case 'horn':effect('horn');break;
 case 'door':a.doors=!a.doors;effect(a.doors?'door-open':'door-close');break;
 case 'board':if(!a.doors)return false;a.passengers=12;break;
 case 'depart':if(a.doors||!a.passengers)return false;a.departed=true;break;
 case 'gas':if(!a.departed||a.doors)return false;a.speed=40;tone(100,.15);break;
 case 'right':if(!a.speed)return false;a.lane=1;break;
 case 'left':if(!a.speed)return false;a.lane=0;break;
 case 'brake':a.speed=0;effect('brake');break;
 case 'fuel':if(a.speed)return false;a.fuel=100;break;
 case 'rest':if(a.speed)return false;a.energy=100;break;
 case 'toll':if(a.speed)return false;a.toll=true;break;
 case 'advance':if(!a.speed||!a.toll||a.fuel<=0||a.energy<=0)return false;a.distance++;a.fuel-=8;a.energy-=7;if(a.distance<3){schoolFeedback='Muito bem! Faltam '+(3-a.distance)+' trecho(s).';renderSchool();return true}break;
 case 'arrive':if(a.speed||a.distance!==3||!a.toll)return false;completeSchool();return true
 }
 a.step++;if(a.step===9){a.fuel=15;a.energy=15}
 schoolFeedback='Muito bem! Continue com o próximo comando.';renderSchool();narrate(schoolInstruction(),'school-'+a.step,{priority:true});return true
}
$('school-actions').innerHTML=schoolActions.map(([id,label])=>'<button type="button" data-action="'+id+'">'+label+'</button>').join('');
$('school-phases').innerHTML=schoolLessons.map((name,i)=>'<li><span>'+String(i+1).padStart(2,'0')+'</span> '+name+'</li>').join('');
$('school-actions').addEventListener('click',e=>{const el=e.target.closest('button[data-action]');if(el)schoolAction(el.dataset.action)});
$('school-start').onclick=startSchool;$('school-restart').onclick=startSchool;
$('school-abandon').onclick=()=>{abandonSchool();$('school-start').focus({preventScroll:true})};
$('school-skip').onclick=()=>showScreen('home');
$('school-free').onclick=()=>showScreen('journey');
document.addEventListener('keydown',e=>{if(activeScreen!=='tutorial'||!schoolRun||e.repeat||e.target.matches('input,select,textarea,[contenteditable=true]'))return;const action={ArrowUp:'gas',ArrowDown:'brake',ArrowLeft:'left',ArrowRight:'right',' ':'horn'}[e.key];if(!action||(e.key===' '&&e.target.matches('button')))return;e.preventDefault();schoolAction(action)});
