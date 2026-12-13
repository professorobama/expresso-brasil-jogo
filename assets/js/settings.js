'use strict';
// Preferências locais, tela cheia por gesto do usuário e diagnóstico da sessão.
let fullscreenPending=false,fullscreenNotice='';
function settingsText(id,value){const el=$(id),text=String(value);if(el&&el.textContent!==text)el.textContent=text}
function renderSaveStatus(){
 const session=sessionBlocked?'Bloqueada — outra aba ou alteração externa':sessionStarted?'Ativa':'Inicializando';
 settingsText('settings-session',session);
 settingsText('settings-protection',sessionMode==='lock'?'Bloqueio exclusivo entre abas':sessionMode==='compare'?'Verificação do armazenamento antes de gravar':'Aguardando início');
 settingsText('settings-save',sessionBlocked?'Gravações bloqueadas':saveStatus==='ok'?'Progresso salvo':saveStatus==='error'?'Falha ao salvar — tente novamente':'Aguardando salvamento');
 settingsText('settings-last-save',lastSavedAt?new Date(lastSavedAt).toLocaleString('pt-BR'):'Ainda não confirmado nesta sessão');
 settingsText('settings-recovery',storageWarning||'Os dados permanecem neste navegador.');
 $('settings-save-now').disabled=sessionBlocked||!sessionStarted;
 $('settings-reset-open').disabled=sessionBlocked||!sessionStarted;
}
function fullscreenSupported(){return document.fullscreenEnabled===true&&typeof document.documentElement.requestFullscreen==='function'&&typeof document.exitFullscreen==='function'}
function renderFullscreen(){
 const active=!!document.fullscreenElement,supported=fullscreenSupported();
 settingsText('settings-fullscreen',active?'Sair da tela cheia':'Entrar em tela cheia');
 $('settings-fullscreen').setAttribute('aria-pressed',String(active));$('settings-fullscreen').disabled=sessionBlocked||!supported||fullscreenPending;
 settingsText('settings-fullscreen-status',fullscreenNotice||(!supported?'Tela cheia não disponível neste navegador.':active?'Tela cheia ativa. Use Esc para sair.':'Tela normal. Ative quando quiser.'));
}
async function toggleFullscreen(){
 if(!ensureSession()||!fullscreenSupported()||fullscreenPending)return;
 fullscreenPending=true;fullscreenNotice='';renderFullscreen();
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
 catch(e){fullscreenNotice='Não foi possível alterar a tela cheia. Continue jogando normalmente.'}
 finally{fullscreenPending=false;renderFullscreen()}
}
function restorePreferences(){
 if(!ensureSession())return false;
 const previous={sound:s.sound,audioPrefs:s.audioPrefs,accessPrefs:s.accessPrefs,displayPrefs:s.displayPrefs},defaults=defaultState();
 s.sound=defaults.sound;s.audioPrefs=defaults.audioPrefs;s.accessPrefs=defaults.accessPrefs;s.displayPrefs=defaults.displayPrefs;
 if(!save()){Object.assign(s,previous);syncAudioControls();applyAccessibility();syncDisplayPreferences();updateAudioMix();settingsText('settings-reset-result','Não foi possível salvar. As preferências anteriores foram mantidas.');return false}
 cancelSpeech();alertSpeechKey='';syncAudioControls();applyAccessibility();syncDisplayPreferences();updateAudioMix();settingsText('settings-reset-result','Preferências restauradas. Seu progresso foi preservado.');return true;
}
function closePreferenceDialog(){if($('settings-reset-dialog').open)$('settings-reset-dialog').close();if(!sessionBlocked)$('settings-reset-open').focus()}
function syncDisplayPreferences(){$('settings-economy').checked=s.displayPrefs.economy;ecoDrawAt=0}
function initSettings(){
 $('settings-economy').addEventListener('change',()=>{if(!ensureSession())return;const before=s.displayPrefs.economy;s.displayPrefs.economy=$('settings-economy').checked;if(!save())s.displayPrefs.economy=before;syncDisplayPreferences()});syncDisplayPreferences();
 $('settings-save-now').addEventListener('click',()=>{if(ensureSession())save()});
 $('settings-fullscreen').addEventListener('click',toggleFullscreen);
 $('settings-reset-open').addEventListener('click',()=>{if(!ensureSession())return;settingsText('settings-reset-result','');$('settings-reset-dialog').showModal();$('settings-reset-cancel').focus()});
 $('settings-reset-cancel').addEventListener('click',closePreferenceDialog);
 $('settings-reset-confirm').addEventListener('click',()=>{restorePreferences();closePreferenceDialog()});
 $('settings-reset-dialog').addEventListener('cancel',e=>{e.preventDefault();closePreferenceDialog()});
 document.addEventListener('fullscreenchange',()=>{fullscreenNotice='';renderFullscreen()});
 document.addEventListener('fullscreenerror',()=>{fullscreenNotice='Não foi possível alterar a tela cheia. Continue jogando normalmente.';renderFullscreen()});
 renderSaveStatus();renderFullscreen();
}
