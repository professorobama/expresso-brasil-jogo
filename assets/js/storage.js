'use strict';
const SAVE_KEY='expresso-brasil-v2',OLD_KEY='expresso-brasil-v1';
const defaultState=()=>({money:1500,xp:0,trips:0,owned:[0],selected:0,totalp:0,income:0,costs:0,sound:true,paint:{},seats:{},drivers:[],branches:['São Paulo'],jobs:[],branchData:{},activeTrip:null,job:null});
const validBranches=['São Paulo','Rio de Janeiro','Curitiba','Belo Horizonte','Recife','Brasília'],driverNames=['Ana','Carlos','João','Lúcia','Pedro','Marina','Paulo','Bia','Rui','Léo'];
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),integer=(x,f=0)=>typeof x==='number'&&Number.isFinite(x)&&x>=0?Math.min(Number.MAX_SAFE_INTEGER,Math.floor(x)):f;
const validBus=x=>Number.isInteger(x)&&x>=0&&x<models.length;
function readRaw(k){try{return localStorage.getItem(k)}catch(e){return null}}
function parseSave(raw){try{let x=JSON.parse(raw);return record(x)&&Array.isArray(x.owned)?x:null}catch(e){return null}}
let expectedRaw=readRaw(SAVE_KEY),storageWarning='',sessionBlocked=false,sessionStarted=false,releaseLock=null;
function loadState(){let old=parseSave(readRaw(OLD_KEY)),newer=parseSave(expectedRaw),raw={...defaultState(),...(old||{}),...(newer||{})},n=defaultState();
for(let k of ['money','xp','trips','totalp','income','costs'])n[k]=integer(raw[k],n[k]);
n.owned=[...new Set([0,...raw.owned.filter(validBus)])];n.selected=n.owned.includes(raw.selected)?raw.selected:0;n.sound=typeof raw.sound==='boolean'?raw.sound:true;
for(let i of n.owned){if(record(raw.paint)&&typeof raw.paint[i]==='string'&&/^#[0-9a-f]{6}$/i.test(raw.paint[i]))n.paint[i]=raw.paint[i];if(record(raw.seats)&&['standard','comfort','premium'].includes(raw.seats[i]))n.seats[i]=raw.seats[i]}
n.drivers=Array.isArray(raw.drivers)?[...new Set(raw.drivers.filter(x=>driverNames.includes(x)))]:[];n.branches=['São Paulo',...new Set(Array.isArray(raw.branches)?raw.branches.filter(x=>x!=='São Paulo'&&validBranches.includes(x)):[])];
let usedBuses=new Set(),usedDrivers=new Set();
for(let j of Array.isArray(raw.jobs)?raw.jobs:[]){if(!record(j)||!n.owned.includes(j.vehicleId)||j.vehicleId===n.selected||usedBuses.has(j.vehicleId)||!n.drivers.includes(j.driver)||usedDrivers.has(j.driver)||!Number.isInteger(j.route)||!routes[j.route]||!n.branches.includes(j.branch)||routes[j.route][0]!==j.branch||!Number.isFinite(j.end)||j.end<0)continue;usedBuses.add(j.vehicleId);usedDrivers.add(j.driver);n.jobs.push({vehicleId:j.vehicleId,driver:j.driver,route:j.route,branch:j.branch,end:j.end,reward:integer(j.reward),passengers:Math.min(models[j.vehicleId][1],integer(j.passengers))})}
let assignedBuses=new Set(),assignedDrivers=new Set();for(let b of n.branches){let r=record(raw.branchData)&&record(raw.branchData[b])?raw.branchData[b]:{};let buses=Array.isArray(r.buses)?[...new Set(r.buses.filter(x=>n.owned.includes(x)&&!assignedBuses.has(x)))]:[];let drivers=Array.isArray(r.drivers)?[...new Set(r.drivers.filter(x=>n.drivers.includes(x)&&!assignedDrivers.has(x)))]:[];buses.forEach(x=>assignedBuses.add(x));drivers.forEach(x=>assignedDrivers.add(x));n.branchData[b]={income:integer(r.income),costs:integer(r.costs),trips:integer(r.trips),passengers:integer(r.passengers),buses,drivers}}
for(let [k,total] of [['income',n.income],['costs',n.costs],['trips',n.trips],['passengers',n.totalp]]){let remaining=total;for(let b of n.branches){let r=n.branchData[b];r[k]=Math.min(r[k],remaining);remaining-=r[k]}n.branchData['São Paulo'][k]+=remaining}
if(record(raw.activeTrip)&&['drive','boarded'].includes(raw.activeTrip.phase)&&Number.isInteger(raw.activeTrip.routeIndex)&&routes[raw.activeTrip.routeIndex]&&n.owned.includes(raw.activeTrip.selected)&&!usedBuses.has(raw.activeTrip.selected))n.activeTrip=raw.activeTrip;
if(record(raw.job)&&Number.isFinite(raw.job.end)&&raw.job.end>=0)n.job={end:raw.job.end,reward:integer(raw.job.reward,650)};
if(expectedRaw&&!newer)storageWarning='⚠️ Dados da versão 2.0 inválidos; recuperação a partir de uma cópia válida ou novo jogo. A cópia original será preservada quando possível.';
return n}
let s=loadState(),legacyJob=s.job;s.job=null;
function blockSession(message){sessionBlocked=true;let el=$('sessionstatus');if(el)el.textContent=message||'⚠️ O progresso foi atualizado em outra aba. Feche esta aba ou recarregue para continuar sem sobrescrever os dados.';if(typeof document.querySelectorAll==='function')document.querySelectorAll('button,select,input').forEach(el=>el.disabled=true)}
function ensureSession(){if(sessionBlocked)return false;if(readRaw(SAVE_KEY)!==expectedRaw){blockSession();return false}return true}
function bindSession(){if(typeof window.addEventListener!=='function')return;window.addEventListener('storage',e=>{if((e.key===SAVE_KEY||e.key===null)&&readRaw(SAVE_KEY)!==expectedRaw)blockSession()});window.addEventListener('pageshow',e=>{if(e.persisted&&typeof location!=='undefined')location.reload()});for(let type of ['click','change','keydown'])document.addEventListener(type,e=>{if(!ensureSession()){e.preventDefault();e.stopImmediatePropagation()}},true)}
