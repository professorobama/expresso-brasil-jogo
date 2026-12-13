'use strict';
// Pausa manual é de sessão. Uma viagem recuperada sempre começa parada.
let drivingPaused=false,pausedVisualTime=0,lastVisualTime=0;
function updateDriveText(id,text){const node=$(id);if(node.textContent!==text)node.textContent=text}
function updateDashboard(){
 const rounded=Math.round(speed),angle=-135+clamp(speed/100,0,1)*270;
 $('speed-needle').setAttribute('transform','rotate('+angle+' 100 100)');
 $('speedometer').setAttribute('aria-label','Velocímetro: '+rounded+' quilômetros por hora');
 for(const [id,value] of [['fuel',fuel],['energy',energy]])$(id).closest('.instrument-meter').dataset.low=String(value<=20);
 updateDriveText('door-state',doors?'Abertas':'Fechadas');updateDriveText('weather-state',['Dia','Noite','Chuva'][weather]);
 updateDriveText('toll-state',tollDue?'Pare para pagar':tollPaid?'Pago':phase==='drive'?'Aguardando':'Sem pedágio ativo');
 updateDriveText('lane-state',['Esquerda','Central','Direita'][lane+1]||'Central');
 updateDriveText('camera-state',camera?'Cabine do motorista':'Visão externa');
 updateDriveText('wiper-state',wiper?(weather===2?'Limpando':'Ligado · sem chuva'):'Desligado');
 $('toll-indicator').dataset.attention=String(tollDue);$('door-indicator').dataset.attention=String(doors);$('weather-indicator').dataset.attention=String(weather===2);
 $('pause-drive').disabled=phase!=='drive';$('pause-drive').setAttribute('aria-pressed',String(drivingPaused));updateDriveText('pause-drive',drivingPaused?'▶ Retomar direção':'⏸ Pausar viagem');
 $('pause-banner').hidden=!drivingPaused;$('camera').setAttribute('aria-pressed',String(camera));$('wiper').setAttribute('aria-pressed',String(wiper));$('gas').setAttribute('aria-pressed',String(throttle&&!drivingPaused));
 updateDriveText('camera',camera?'🎥 Ver exterior':'🎥 Ver cabine');updateDriveText('weather',['☀️ Dia','🌙 Noite','🌧️ Chuva'][weather]);updateDriveText('wiper',wiper?'✓ Limpador ligado':'🌧️ Limpador');
 if(drivingPaused)for(const id of ['gas','brake','left','right','horn','rest','refuel','toll'])$(id).disabled=true;else $('horn').disabled=false;
}
function toggleDrivePause(){
 if(!ensureSession()||activeScreen!=='journey'||phase!=='drive')return;
 drivingPaused=!drivingPaused;throttle=false;speed=0;if(drivingPaused)pausedVisualTime=lastVisualTime;
 hud();updateAudioMix();cancelSpeech();save();say(drivingPaused?'⏸️ Viagem pausada. Seus motoristas continuam trabalhando.':'▶ Viagem retomada. Acelere quando estiver pronto.');
}
$('pause-drive').onclick=toggleDrivePause;
