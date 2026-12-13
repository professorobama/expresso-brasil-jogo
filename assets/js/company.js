'use strict';
function branchRecord(b){return s.branchData[b]||(s.branchData[b]={income:0,costs:0,trips:0,passengers:0,drivers:[],buses:[]})}
function branchForTrip(){return trip&&s.branches.includes(trip[0])?trip[0]:'São Paulo'}
function busyBus(i){return s.jobs.some(j=>j.vehicleId===i)}
function busyDriver(n){return s.jobs.some(j=>j.driver===n)}
function assign(b,i,n){for(let key of s.branches){let a=branchRecord(key);a.buses=a.buses.filter(x=>x!==i);if(n)a.drivers=a.drivers.filter(x=>x!==n)}let a=branchRecord(b);if(i!=null&&!a.buses.includes(i))a.buses.push(i);if(n&&!a.drivers.includes(n))a.drivers.push(n)}
function initBranches(){for(let b of s.branches)branchRecord(b);let assigned=s.branches.flatMap(b=>branchRecord(b).buses);for(let i of s.owned)if(!assigned.includes(i))branchRecord('São Paulo').buses.push(i);let ds=s.branches.flatMap(b=>branchRecord(b).drivers);for(let n of s.drivers)if(!ds.includes(n))branchRecord('São Paulo').drivers.push(n);if(legacyJob&&s.jobs.length===0){let i=s.owned.find(x=>x!==s.selected&&!busyBus(x)),n=s.drivers.find(x=>!busyDriver(x));if(i!=null&&n)s.jobs.push({vehicleId:i,driver:n,route:0,branch:'São Paulo',end:legacyJob.end,reward:legacyJob.reward||650,passengers:Math.min(30,capacityFor(i))});legacyJob=null}}
function escapeHTML(v){return String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')}
function say(t){if($('message').textContent!==t)$('message').textContent=t}