'use strict';
// Síntese local: sem downloads, microfone, conta ou serviço de áudio externo.
let soundGraph=null, audioMetrics={engineHz:0,engineGain:0,rainGain:0,roadGain:0,lastEffect:'',effectCount:0}, lastBrakeSound=-Infinity;
let speechToken=0,speechCurrent=null,lastSpeechKey='',lastSpeechAt=-Infinity,alertSpeechKey='';
const speechAvailable=()=>typeof window.SpeechSynthesisUtterance==='function'&&!!window.speechSynthesis;
function audioStatus(t){const el=$('audio-status');if(el&&el.textContent!==t)el.textContent=t}
function noiseBuffer(){const b=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate),d=b.getChannelData(0);let n=123456;for(let i=0;i<d.length;i++){n=(Math.imul(1664525,n)+1013904223)>>>0;d[i]=(n/4294967296)*2-1}return b}
function loopNoise(buffer,type,hz,q){let src=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();src.buffer=buffer;src.loop=true;filter.type=type;filter.frequency.value=hz;filter.Q.value=q;gain.gain.value=0;src.connect(filter);filter.connect(gain);gain.connect(soundGraph.master);src.start();return {src,filter,gain}}
function startAudio(){
 if(!s.sound||!ensureSession()||document.hidden)return false;
 try{if(!audio){const C=window.AudioContext||window.webkitAudioContext;if(!C){audioStatus('Efeitos sonoros indisponíveis neste navegador.');return false}audio=new C()}
 // Solicitar retomada ainda no gesto de usuário, antes de construir o grafo.
 if(audio.state!=='running')audio.resume().catch(()=>audioStatus('Toque em um controle para liberar o áudio.'));
 if(!soundGraph){const master=audio.createGain(),compressor=audio.createDynamicsCompressor();master.gain.value=s.audioPrefs.effects/100;compressor.threshold.value=-18;compressor.ratio.value=6;master.connect(compressor);compressor.connect(audio.destination);soundGraph={master,compressor};
 const engine=audio.createOscillator(),harmonic=audio.createOscillator(),filter=audio.createBiquadFilter(),gain=audio.createGain(),harmonicGain=audio.createGain();engine.type='triangle';harmonic.type='sawtooth';engine.frequency.value=42;harmonic.frequency.value=84;filter.type='lowpass';filter.frequency.value=250;gain.gain.value=0;harmonicGain.gain.value=.12;engine.connect(filter);harmonic.connect(harmonicGain);harmonicGain.connect(filter);filter.connect(gain);gain.connect(master);engine.start();harmonic.start();soundGraph.engine={engine,harmonic,filter,gain};
 const buffer=noiseBuffer();soundGraph.buffer=buffer;soundGraph.rain=loopNoise(buffer,'lowpass',1900,.25);soundGraph.road=loopNoise(buffer,'lowpass',420,.4)}
 return true}catch(e){audioStatus('Não foi possível iniciar os efeitos sonoros. O jogo continua normalmente.');return false}
}
function ramp(param,value,seconds=.04){if(!audio||!param)return;const now=audio.currentTime;param.cancelScheduledValues(now);if(value===0){param.setValueAtTime(0,now)}else param.setTargetAtTime(value,now,seconds)}
function updateAudioMix(){
 const visible=!document.hidden&&!sessionBlocked,driving=visible&&activeScreen==='journey'&&phase==='drive'&&!drivingPaused;
 const moving=clamp(speed/90,0,1),on=!!s.sound&&s.audioPrefs.effects>0,enabled=driving&&on;
 const hz=42+moving*43+(throttle?15:0),eg=enabled?.025+moving*.038:0,rg=enabled&&weather===2?.035:0,road=enabled?moving*.028:0;
 audioMetrics.engineHz=hz;audioMetrics.engineGain=eg;audioMetrics.rainGain=rg;audioMetrics.roadGain=road;
 if(!soundGraph)return;const g=soundGraph;ramp(g.master.gain,visible&&s.sound?s.audioPrefs.effects/100:0,.015);ramp(g.engine.engine.frequency,hz);ramp(g.engine.harmonic.frequency,hz*2);ramp(g.engine.filter.frequency,230+moving*350);ramp(g.engine.gain.gain,eg);ramp(g.rain.gain.gain,rg);ramp(g.road.gain.gain,road)
}
function playOsc(f,d,volume=.06,type='triangle',end=f,delay=0){
 if(!soundGraph)return;const now=audio.currentTime+delay,o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.setValueAtTime(f,now);o.frequency.exponentialRampToValueAtTime(Math.max(20,end),now+d);g.gain.setValueAtTime(.0001,now);g.gain.linearRampToValueAtTime(volume,now+Math.min(.02,d/3));g.gain.exponentialRampToValueAtTime(.0001,now+d);o.connect(g);g.connect(soundGraph.master);o.onended=()=>{o.disconnect();g.disconnect()};o.start(now);o.stop(now+d+.01)
}
function playNoise(d,volume,hz,type='bandpass'){
 if(!soundGraph)return;const now=audio.currentTime,src=audio.createBufferSource(),f=audio.createBiquadFilter(),g=audio.createGain();src.buffer=soundGraph.buffer;f.type=type;f.frequency.value=hz;f.Q.value=.5;g.gain.setValueAtTime(volume,now);g.gain.exponentialRampToValueAtTime(.0001,now+d);src.connect(f);f.connect(g);g.connect(soundGraph.master);src.onended=()=>{src.disconnect();f.disconnect();g.disconnect()};src.start(now);src.stop(now+d)
}
function effect(kind){
 if(!startAudio()||s.audioPrefs.effects===0)return false;audioMetrics.lastEffect=kind;audioMetrics.effectCount++;
 if(kind==='horn'){playOsc(196,.48,.09,'triangle');playOsc(247,.48,.05,'triangle')}
 else if(kind==='brake'){playNoise(.36,.065,1400);playOsc(120,.28,.025,'triangle',50)}
 else if(kind==='door-open'){playNoise(.42,.045,650);playOsc(170,.28,.04,'triangle',310)}
 else if(kind==='door-close'){playNoise(.28,.055,850);playOsc(280,.19,.04,'triangle',100)}
 else if(kind==='test'){playOsc(440,.18,.06);playOsc(660,.18,.04,'triangle',660,.19)}
 updateAudioMix();return true
}
function tone(f=440,d=.15){if(startAudio()&&s.audioPrefs.effects>0)playOsc(f,d,.045)}
function cancelSpeech(){speechToken++;speechCurrent=null;try{if(speechAvailable())window.speechSynthesis.cancel()}catch(e){}}
function narrate(message,key,{manual=false,priority=false}={}){
 if(!ensureSession()||document.hidden||(!manual&&!s.audioPrefs.narration)||s.audioPrefs.voice===0)return false;
 if(!speechAvailable()){audioStatus('Narração indisponível. Todas as orientações continuam em texto.');return false}
 const now=performance.now();if(!manual&&key===lastSpeechKey&&now-lastSpeechAt<12000)return false;if(!manual&&!priority&&speechCurrent)return false;
 cancelSpeech();let token=speechToken;try{const u=new window.SpeechSynthesisUtterance(message);u.lang='pt-BR';u.rate=.9;u.pitch=1;u.volume=s.audioPrefs.voice/100;const voices=window.speechSynthesis.getVoices();const voice=voices.find(v=>v.lang.replace('_','-').toLowerCase()==='pt-br');if(voice)u.voice=voice;u.onend=()=>{if(token===speechToken)speechCurrent=null};u.onerror=()=>{if(token===speechToken){speechCurrent=null;audioStatus('Não foi possível reproduzir a voz. Leia a orientação na tela.')}};speechCurrent=u;lastSpeechKey=key;lastSpeechAt=now;window.speechSynthesis.speak(u);return true}catch(e){speechCurrent=null;audioStatus('Narração indisponível. Leia a orientação na tela.');return false}
}
function narrateAlerts(){if(phase!=='drive'||drivingPaused||activeScreen!=='journey'){alertSpeechKey='';return}
 const warnings=[];if(tollDue)warnings.push(['toll','Pedágio à frente. Pare para pagar.']);if(fuel<=20)warnings.push(['fuel','Combustível baixo. Pare para abastecer.']);if(energy<=20)warnings.push(['energy','Energia baixa. Pare para descansar.']);
 const key=warnings.map(x=>x[0]).join('+');if(!key){alertSpeechKey='';return}if(key!==alertSpeechKey){alertSpeechKey=key;narrate(warnings.map(x=>x[1]).join(' '),'alerts-'+key,{priority:true})}
}
function currentHelp(){if(activeScreen==='tutorial')return schoolInstruction();if(drivingPaused)return 'Viagem pausada. Pressione retomar quando estiver pronto.';if(phase==='idle')return doors?'Embarque os passageiros.':'Escolha uma rota e abra as portas.';if(phase==='boarded')return doors?'Feche as portas para partir.':'Pressione partir para começar a viagem.';if(phase==='finish')return 'Parabéns! Você chegou ao destino.';if(tollDue)return 'Pare o ônibus para pagar o pedágio.';if(fuel<=20)return 'Pare para abastecer.';if(energy<=20)return 'Pare para descansar.';return 'Use acelerar, frear e as setas de direção para conduzir o ônibus.'}
function syncAudioControls(){if(sessionBlocked)return;$('sound').textContent=s.sound?'🔊 Som':'🔇 Som';$('sound').setAttribute('aria-pressed',String(s.sound));$('effects-enabled').checked=s.sound;$('narration-enabled').checked=s.audioPrefs.narration;$('effects-volume').value=s.audioPrefs.effects;$('voice-volume').value=s.audioPrefs.voice;$('effects-value').textContent=s.audioPrefs.effects+'%';$('voice-value').textContent=s.audioPrefs.voice+'%';$('test-effects').disabled=!s.sound||s.audioPrefs.effects===0;$('test-voice').disabled=s.audioPrefs.voice===0;$('hear-help').disabled=s.audioPrefs.voice===0}
function changeAudio(){if(!ensureSession())return;const previousVoice=s.audioPrefs.voice,previousNarration=s.audioPrefs.narration;s.sound=$('effects-enabled').checked;s.audioPrefs.narration=$('narration-enabled').checked;s.audioPrefs.effects=Number($('effects-volume').value);s.audioPrefs.voice=Number($('voice-volume').value);if(!s.audioPrefs.narration||s.audioPrefs.voice===0||previousVoice!==s.audioPrefs.voice)cancelSpeech();if(previousNarration!==s.audioPrefs.narration)alertSpeechKey='';syncAudioControls();updateAudioMix();save()}
function initAudio(){syncAudioControls();audioStatus(speechAvailable()?'A narração usa a voz disponível no seu navegador.':'Narração indisponível neste navegador; as orientações em texto permanecem disponíveis.')}
$('sound').onclick=()=>{if(!ensureSession())return;s.sound=!s.sound;syncAudioControls();updateAudioMix();save();if(s.sound)startAudio()};
for(const id of ['effects-enabled','narration-enabled','effects-volume','voice-volume'])$(id).addEventListener(id.endsWith('volume')?'input':'change',changeAudio);
$('test-effects').onclick=()=>effect('test');$('test-voice').onclick=()=>narrate('Olá, motorista Matheus! Bem-vindo ao Expresso Brasil.','test',{manual:true});
$('hear-help').onclick=()=>{const help=currentHelp();say(help);narrate(help,'help',{manual:true})};
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelSpeech();updateAudioMix()}else updateAudioMix()});
window.addEventListener('pagehide',()=>{cancelSpeech();if(audio&&soundGraph){soundGraph.master.gain.cancelScheduledValues(audio.currentTime);soundGraph.master.gain.setValueAtTime(0,audio.currentTime)}});
