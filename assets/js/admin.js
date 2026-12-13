'use strict';
// Projeções somente de leitura: nenhuma alteração no caixa, XP, viagens ou armazenamento.
function adminJobView(j,now=Date.now()){
 const r=routes[j.route],duration=Math.round(25000+r[2]*60),remaining=Math.max(0,j.end-now);
 return {route:r[0]+' → '+r[1],bus:models[j.vehicleId][0],seconds:Math.ceil(remaining/1000),progress:remaining===0?100:clamp(Math.floor((1-remaining/duration)*100),0,99),due:remaining===0};
}
function adminText(id,v){const el=$(id),t=String(v);if(el.textContent!==t)el.textContent=t}
function adminHtml(id,v){const el=$(id);if(el.innerHTML!==v)el.innerHTML=v}
function adminCardList(id,html){const el=$(id);if(el.dataset.rendered!==html){el.innerHTML=html;el.dataset.rendered=html}}
function renderAdmin(now=Date.now()){
 if(sessionBlocked)return;
 const active=s.jobs.length,free=s.drivers.length-active,result=s.income-s.costs,scale=Math.max(1,s.income,s.costs,Math.abs(result));
 for(const [id,v] of Object.entries({'admin-balance':money(s.money),'admin-net':money(result),'admin-fleet':s.owned.length,'admin-trips':s.trips,'admin-active':active,'admin-free':free,'admin-branches':s.branches.length,'admin-income-label':money(s.income),'admin-costs-label':money(s.costs),'admin-result-label':money(result)}))adminText(id,v);
 $('admin-net').dataset.sign=result<0?'negative':result>0?'positive':'zero';
 for(const [id,value] of [['admin-income-bar',s.income],['admin-costs-bar',s.costs],['admin-result-bar',Math.abs(result)]]){const bar=$(id);bar.max=scale;bar.value=value}
 adminText('admin-result-kind',result<0?'Déficit (magnitude)':result>0?'Superávit':'Resultado zero');
 adminText('admin-driver-summary',s.drivers.length+' contratado(s) · '+free+' disponível(is) · '+active+' em viagem');
 adminCardList('drivercards',s.drivers.length?s.drivers.map(name=>{
 const j=s.jobs.find(j=>j.driver===name),b=s.branches.find(b=>s.branchData[b]?.drivers.includes(name))||'São Paulo',v=j?adminJobView(j,now):null;
 return '<article class="admin-driver" data-driver="'+escapeHTML(name)+'" data-busy="'+Boolean(j)+'"><h4>👤 '+escapeHTML(name)+'</h4><strong class="admin-status">'+(j?'Em viagem':'Disponível')+'</strong><p>Filial: '+escapeHTML(b)+'</p><p>'+(j?escapeHTML(v.bus)+' · '+escapeHTML(v.route):'Aguardando uma nova viagem.')+'</p></article>'
 }).join(''):'<p class="admin-empty">Nenhum motorista contratado. Use Contratar para começar.</p>');
 adminCardList('jobs',active?s.jobs.map(j=>{const v=adminJobView(j,now);return '<article class="tile admin-job" data-driver="'+escapeHTML(j.driver)+'"><h4>'+escapeHTML(j.driver)+' · '+escapeHTML(v.bus)+'</h4><p>'+escapeHTML(v.route)+'</p><p>Filial: '+escapeHTML(j.branch)+' · '+j.passengers+' passageiros</p><label>Progresso estimado: <strong>'+v.progress+'%</strong><progress max="100" value="'+v.progress+'" aria-label="Progresso estimado de '+escapeHTML(j.driver)+'"></progress></label><p class="admin-job-time">'+(v.due?'Aguardando confirmação de chegada':v.seconds+' s restantes (estimativa)')+'</p><p>Receita prevista: <strong>'+money(j.reward)+'</strong></p></article>'}).join(''):'<p class="admin-empty">Nenhuma viagem automática em andamento.</p>');
 adminCardList('branchcards',s.branches.map(b=>{const a=s.branchData[b],jobs=s.jobs.filter(j=>j.branch===b).length;return '<article class="branchcard admin-branch" data-branch="'+escapeHTML(b)+'"><h4>📍 '+escapeHTML(b)+(b==='São Paulo'?' · Matriz':'')+'</h4><dl class="admin-branch-stats"><div><dt>Receitas</dt><dd data-metric="income">'+money(a.income)+'</dd></div><div><dt>Despesas</dt><dd data-metric="costs">'+money(a.costs)+'</dd></div><div><dt>Resultado</dt><dd data-metric="net">'+money(a.income-a.costs)+'</dd></div><div><dt>Viagens</dt><dd data-metric="trips">'+a.trips+'</dd></div><div><dt>Passageiros</dt><dd data-metric="passengers">'+a.passengers+'</dd></div><div><dt>Viagens ativas</dt><dd data-metric="active">'+jobs+'</dd></div></dl><p>Frota ('+a.buses.length+'): '+escapeHTML(a.buses.map(i=>models[i][0]).join(', ')||'—')+'</p><p>Motoristas ('+a.drivers.length+'): '+escapeHTML(a.drivers.join(', ')||'—')+'</p></article>'}).join(''));
}
