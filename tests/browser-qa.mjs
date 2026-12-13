import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import http from 'node:http';

const root=new URL('../',import.meta.url);
const listed=(await readFile(new URL('tests/qa-files.txt',root),'utf8')).trim().split(/\r?\n/);
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.json':'application/json; charset=utf-8'};
const assets=new Map();
for(const file of listed.filter(x=>x==='index.html'||x.startsWith('assets/'))){
 if(!/^(?:index\.html|assets\/[a-zA-Z0-9_./-]+)$/.test(file)||file.includes('..'))throw new Error('Invalid asset path: '+file);
 const extension=file.slice(file.lastIndexOf('.'));
 if(!mime[extension])throw new Error('Unknown MIME: '+file);
 assets.set('/'+file,{data:await readFile(new URL(file,root)),type:mime[extension]});
}
assets.set('/',assets.get('/index.html'));
const server=http.createServer((req,res)=>{const file=assets.get(new URL(req.url,'http://localhost').pathname);if(!file){res.writeHead(404);res.end('Not found');return}res.setHeader('Content-Type',file.type);res.setHeader('X-Content-Type-Options','nosniff');res.end(file.data)});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
let failures=0, passed=0;
async function test(name,fn){try{await fn();passed++;console.log('PASS '+name)}catch(e){failures++;console.error('FAIL '+name+' '+e.stack)}}
const errors=[];
async function context(options={},seed=null,screen='journey'){
 const c=await browser.newContext(options);
 await c.addInitScript(({seed})=>{
  if(seed&&!sessionStorage.getItem('qa-seeded')){if(seed.__raw){for(const [key,value] of Object.entries(seed.__raw))localStorage.setItem(key,value)}else localStorage.setItem('expresso-brasil-v2',JSON.stringify(seed));sessionStorage.setItem('qa-seeded','1')}
  window.qaRAF=null;window.requestAnimationFrame=f=>{window.qaRAF=f;return 1};
  window.qaAdvance=(seconds)=>{for(let i=0;i<Math.round(seconds*10);i++){let t=performance.now();window.qaT=(window.qaT??t)+100;window.qaRAF?.(window.qaT)}};
 },{seed});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
 await p.goto(url);await p.waitForFunction(()=>document.querySelectorAll('#route option').length===12&&navigationReady);if(screen!=='home')await p.locator('#nav-'+screen).click();return {c,p};
}
const seed={money:50000,xp:500,trips:0,owned:[0,1,2,3,4,5],selected:0,totalp:0,income:0,costs:0,sound:false,paint:{},seats:{},drivers:[],branches:['São Paulo'],job:null};
const click=(p,id)=>p.locator('#'+id).click();
const state=p=>p.evaluate(()=>({phase,p,fuel,energy,speed,pass,throttle,lane,tollDue,tollPaid,camera,weather,wiper,s:JSON.parse(JSON.stringify(s))}));
async function start(p){await click(p,'door');await click(p,'board');await click(p,'door');await click(p,'depart')}
try{
 await test('arquitetura / recursos CSS e JavaScript servidos corretamente',async()=>{let {c,p}=await context();try{
  const links=await p.locator('script[src],link[rel="stylesheet"]').evaluateAll(els=>els.map(el=>el.getAttribute('src')||el.getAttribute('href')));
  assert.equal(links.length,25);
  for(const path of links){const response=await p.request.get(new URL(path,url).href);assert.equal(response.status(),200);assert.match(response.headers()['content-type'],path.endsWith('.css')?/text\/css/:/text\/javascript/)}
  assert.equal(await p.locator('body').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(16, 30, 50)');
  assert.deepEqual(errors,[]);
 }finally{await c.close()}});
 await test('desktop / carregamento e controles reais',async()=>{let {c,p}=await context({viewport:{width:1280,height:800}});try{
 assert.equal(await p.title(),'Expresso Brasil 2.2 — Desenvolvimento');assert.equal(await p.locator('#route option').count(),12);
 assert.equal(await p.locator('#board').isDisabled(),true);assert.equal(await p.locator('#depart').isDisabled(),true);
 await click(p,'door');await click(p,'board');assert.equal(await p.locator('.seat.occupied').count(),44);
 assert.equal(await p.locator('#depart').isDisabled(),true);await click(p,'door');await click(p,'depart');
 await click(p,'gas');await p.keyboard.press('ArrowRight');await p.evaluate(()=>qaAdvance(4));let a=await state(p);assert.equal(a.lane,1);assert.ok(a.speed>0);
 await p.keyboard.press('ArrowDown');await p.evaluate(()=>qaAdvance(3));assert.equal((await state(p)).speed,0);
 await click(p,'camera');await click(p,'weather');await click(p,'weather');await click(p,'wiper');await p.evaluate(()=>qaAdvance(.2));
 a=await state(p);assert.equal(a.camera,true);assert.equal(a.weather,2);assert.equal(a.wiper,true);
 assert.ok(await p.locator('#road').evaluate(el=>el.getContext('2d').getImageData(480,300,1,1).data[3]===255));
 }finally{await c.close()}});
 await test('persistencia real apos reload e cancelamento de embarque',async()=>{let {c,p}=await context();try{
 await start(p);await click(p,'gas');await p.evaluate(()=>{qaAdvance(5);save()});let before=await state(p);assert.ok(before.p>0);await p.reload();await p.waitForFunction(()=>document.querySelectorAll('#route option').length===12&&navigationReady);await click(p,'resume-trip');let a=await state(p);
 assert.equal(a.phase,'drive');assert.equal(a.p,before.p);assert.equal(a.speed,0);assert.equal(a.throttle,false);assert.equal(a.fuel,before.fuel);
 await p.evaluate(()=>{resetTrip()});await click(p,'door');await click(p,'board');await click(p,'canceltrip');a=await state(p);assert.equal(a.phase,'idle');assert.equal(a.pass,0);assert.equal(a.s.activeTrip,null);
 }finally{await c.close()}});
 await test('audio Web Audio e mudo',async()=>{let {c,p}=await context();try{await click(p,'horn');await p.waitForFunction(()=>audio?.state==='running');assert.equal(await p.evaluate(()=>audio?.state),'running');await click(p,'sound');assert.equal((await state(p)).s.sound,false)}finally{await c.close()}});
 await test('garagem / capacidade / pintura / financeiro',async()=>{let {c,p}=await context({},seed,'garage');try{
 await p.locator('#seatconfig').selectOption('premium');await click(p,'applyseat');assert.match(await p.locator('#fleet').innerText(),/32 lugares/);
 await p.locator('#paint').fill('#123456');await click(p,'applypaint');let a=await state(p);assert.equal(a.s.paint[0],'#123456');assert.equal(a.s.money,49750);
 }finally{await c.close()}});
 await test('motoristas simultaneos e filial / recebimento sem duplicar',async()=>{let {c,p}=await context({},seed,'company');try{
 await click(p,'hire');await click(p,'hire');await click(p,'dispatch');await click(p,'dispatch');let a=await state(p);assert.equal(a.s.jobs.length,2);assert.notEqual(a.s.jobs[0].vehicleId,a.s.jobs[1].vehicleId);assert.notEqual(a.s.jobs[0].driver,a.s.jobs[1].driver);
 await click(p,'home-nav');await click(p,'nav-garage');assert.equal(await p.locator('#fleet button[data-i="1"]').isDisabled(),true);await click(p,'home-nav');await click(p,'nav-company');
 await click(p,'buybranch');await p.locator('#opbranch').selectOption('Rio de Janeiro');await click(p,'hire');await click(p,'dispatch');
 a=await state(p);assert.equal(a.s.jobs.length,3);assert.equal(a.s.jobs[2].branch,'Rio de Janeiro');
 await p.evaluate(()=>{for(const j of s.jobs)j.end=0;tickJobs()});a=await state(p);assert.equal(a.s.jobs.length,0);assert.equal(a.s.branchData['Rio de Janeiro'].trips,1);let bal=a.s.money;
 await p.evaluate(()=>tickJobs());assert.equal((await state(p)).s.money,bal);
 }finally{await c.close()}});
 for(let i=0;i<12;i++)await test('rota '+i+' / viagem completa',async()=>{let {c,p}=await context({},seed);try{
 await p.locator('#route').selectOption(String(i));if(i%6){await click(p,'home-nav');await click(p,'nav-garage');await p.locator('#fleet button[data-i="'+(i%6)+'"]').click();await click(p,'home-nav');await click(p,'nav-journey')}
 await start(p);let a=await p.evaluate(()=>{weather=0;traffic=[];gas();for(let j=0;j<15000&&phase==='drive';j++){qaAdvance(.1);if(speed<=1){hud();if(tollDue)$('toll').click();if(fuel<20)$('refuel').click();if(energy<20)$('rest').click();gas()}else if(p<99&&(fuel<8||energy<8))brake()}return {phase,s:{...s},pass,expected:trip[3]+pass*5}});
 assert.equal(a.phase,'finish');assert.equal(a.s.trips,1);assert.equal(a.s.income,a.expected);assert.equal(a.s.money,50000+a.s.income-a.s.costs);assert.equal(a.s.activeTrip,null);assert.equal(await p.locator('#win').isVisible(),true);
 await click(p,'again');assert.equal((await state(p)).phase,'idle');
 }finally{await c.close()}});
 for(const width of [320,375,390,768,1024,1280])await test('layout '+width+'px sem rolagem horizontal',async()=>{let {c,p}=await context({viewport:{width,height:850},isMobile:width<768,hasTouch:width<768});try{
 let dims=await p.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:innerWidth}));assert.ok(dims.scroll<=dims.width+1,JSON.stringify(dims));
 if(width===390){await p.locator('#door').tap();await p.locator('#board').tap();assert.equal((await state(p)).pass,44)}
 }finally{await c.close()}});
 await test('alertas simultaneos e sem erros de pagina',async()=>{let {c,p}=await context();try{await start(p);await p.evaluate(()=>{tollDue=true;fuel=energy=0;hud()});let t=await p.locator('#alerts').innerText();for(let k of ['Pedágio','combustível','Energia'])assert.ok(t.includes(k));assert.deepEqual(errors,[])}finally{await c.close()}});
 await test('QA-010 migracao financeira idempotente',async()=>{let {c,p}=await context({}, {...seed,money:7600,xp:200,trips:2,totalp:88,income:2300,costs:200});try{
 let a=await state(p);assert.equal(a.s.branchData['São Paulo'].income,2300);assert.equal(a.s.branchData['São Paulo'].costs,200);assert.equal(a.s.money,7600);
 await p.reload();await p.waitForFunction(()=>document.querySelectorAll('#route option').length===12);a=await state(p);assert.equal(a.s.branchData['São Paulo'].income,2300);assert.equal(a.s.branchData['São Paulo'].passengers,88);
 }finally{await c.close()}});
 await test('QA-011 recuperacao independente e backup',async()=>{let {c,p}=await context({}, {__raw:{'expresso-brasil-v1':'invalid','expresso-brasil-v2':JSON.stringify({...seed,money:7600})}});try{assert.equal((await state(p)).s.money,7600)}finally{await c.close()}
 let x=await context({}, {__raw:{'expresso-brasil-v1':JSON.stringify({...seed,money:7600}),'expresso-brasil-v2':'bad'}});try{assert.equal((await state(x.p)).s.money,7600);assert.equal(await x.p.evaluate(()=>localStorage.getItem('expresso-brasil-v2-recovery-backup')),'bad')}finally{await x.c.close()}});
 await test('QA-012 exclusao mutua entre abas e retomada',async()=>{let {c,p}=await context({},null,'company');try{
 await click(p,'hire');let balance=(await state(p)).s.money;
 let q=await c.newPage();q.on('pageerror',e=>errors.push(e.message));await q.goto(url);
 await q.waitForFunction(()=>document.querySelector('#sessionstatus').textContent.includes('outra aba'));
 assert.equal(await q.locator('#hire').isDisabled(),true);assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('expresso-brasil-v2')).money),balance);
 await p.close();await q.reload();await q.waitForFunction(()=>document.querySelectorAll('#route option').length===12&&navigationReady);assert.equal((await state(q)).s.money,balance);assert.equal(await q.locator('#hire').isDisabled(),true);
 }finally{await c.close()}});
 await test('QA-013 dados invalidos sem falha de inicializacao',async()=>{let {c,p}=await context({}, {...seed,selected:99,owned:[99,1,1,null],paint:{1:'bad'},seats:{1:'bad'}});try{
 let a=await state(p);assert.equal(a.s.selected,0);assert.deepEqual(a.s.owned,[0,1]);assert.deepEqual(a.s.paint,{});assert.deepEqual(a.s.seats,{});assert.deepEqual(errors,[]);
 }finally{await c.close()}});
 await test('RF-001 identidade visual e controles do menu',async()=>{let {c,p}=await context({},null,'home');try{
 assert.equal(await p.locator('#screen-home').isVisible(),true);assert.equal(await p.locator('#screen-journey').isVisible(),false);assert.equal(await p.locator('#resume-trip').isDisabled(),true);
 assert.equal(await p.locator('.menu-card').count(),6);assert.ok(await p.locator('.menu-card').first().evaluate(el=>el.getBoundingClientRect().height>=64));assert.ok(await p.locator('#resume-trip').evaluate(el=>el.getBoundingClientRect().height>=64));assert.match(await p.locator('body').evaluate(el=>getComputedStyle(el).getPropertyValue('--brand')),/#12365b/);
 }finally{await c.close()}});
 await test('RF-002 continuar viagem salva e congelar consumo fora da direcao',async()=>{let {c,p}=await context();try{
 await start(p);await click(p,'gas');await p.evaluate(()=>qaAdvance(5));await click(p,'home-nav');let before=await state(p);assert.ok(before.p>0);assert.equal(before.speed,0);assert.equal(before.throttle,false);
 await p.keyboard.press('ArrowUp');await p.evaluate(()=>qaAdvance(10));let a=await state(p);assert.equal(a.p,before.p);assert.equal(a.fuel,before.fuel);assert.equal(a.energy,before.energy);assert.equal(a.throttle,false);
 assert.equal(await p.locator('#resume-trip').isEnabled(),true);assert.match(await p.locator('#resume-note').innerText(),/Campinas/);
 await p.reload();await p.waitForFunction(()=>navigationReady);assert.equal(await p.locator('#screen-home').isVisible(),true);await click(p,'resume-trip');a=await state(p);assert.equal(a.phase,'drive');assert.equal(a.p,before.p);assert.equal(a.pass,before.pass);assert.equal(a.speed,0);assert.equal(a.s.money,before.s.money);
 await click(p,'gas');await p.evaluate(()=>qaAdvance(2));assert.ok((await state(p)).p>before.p);
 }finally{await c.close()}});
 await test('RF-003 navegacao entre todas as areas e foco',async()=>{let {c,p}=await context({},null,'home');try{
 for(const name of ['journey','garage','company','tutorial','achievements','settings']){
 await click(p,'nav-'+name);assert.equal(await p.locator('#screen-'+name).isVisible(),true);assert.equal(await p.locator('.screen:visible').count(),1);assert.equal(await p.evaluate(()=>document.activeElement.id),'heading-'+name);
 await click(p,'home-nav');assert.equal(await p.locator('#screen-home').isVisible(),true);
 }assert.deepEqual(errors,[]);
 }finally{await c.close()}});
 await test('RF-004 resumo da empresa acompanha compras e contratacoes',async()=>{let {c,p}=await context({},seed,'home');try{
 assert.match(await p.locator('#home-summary').innerText(),/Nível 6/);assert.equal(await p.locator('#count').innerText(),'6');await click(p,'nav-company');await click(p,'hire');await click(p,'home-nav');
 let a=await state(p);assert.equal(a.s.money,49200);assert.match(await p.locator('#home-summary').innerText(),/49[.]200/);assert.match(await p.locator('#money').innerText(),/49[.]200/);
 }finally{await c.close()}});
 await test('RF-005 saudacao e mascote com menu responsivo',async()=>{for(const width of [320,390,768,1280]){let {c,p}=await context({viewport:{width,height:850},isMobile:width<768,hasTouch:width<768},null,'home');try{
 assert.match(await p.locator('#heading-home').innerText(),/Matheus/);assert.equal(await p.getByRole('img',{name:/Brasinha/}).count(),1);let d=await p.evaluate(()=>({w:innerWidth,s:document.documentElement.scrollWidth}));assert.ok(d.s<=d.w+1,JSON.stringify(d));if(width===390){await p.locator('#nav-journey').tap();assert.equal(await p.locator('#screen-journey').isVisible(),true)}
 }finally{await c.close()}}});
 await test('RF-006 velocimetro analogico e digital sincronizados',async()=>{let {c,p}=await context();try{
 await start(p);await click(p,'gas');await p.evaluate(()=>{traffic=[];qaAdvance(5)});let a=await state(p);assert.equal(a.speed,90);assert.equal(await p.locator('#speed').innerText(),'90');assert.equal(await p.locator('#speed-needle').getAttribute('transform'),'rotate(108 100 100)');await click(p,'brake');await p.evaluate(()=>qaAdvance(4));assert.equal(await p.locator('#speed').innerText(),'0');assert.equal(await p.locator('#speed-needle').getAttribute('transform'),'rotate(-135 100 100)');
 }finally{await c.close()}});
 await test('RF-007 medidores com valores e aviso de recurso baixo',async()=>{let {c,p}=await context();try{
 await start(p);await p.evaluate(()=>{fuel=19;energy=45;window.qaAdvance(.3);hud()});assert.equal(await p.locator('#ft').innerText(),'19%');assert.equal(await p.locator('#fuel').evaluate(el=>el.value),19);assert.equal(await p.locator('#fuel').locator('..').getAttribute('data-low'),'true');assert.equal(await p.locator('#et').innerText(),'45%');assert.equal(await p.locator('#energy').locator('..').getAttribute('data-low'),'false');assert.ok(await p.locator('#progress').getAttribute('aria-labelledby'));
 }finally{await c.close()}});
 await test('RF-008 controles ampliados e toque na direcao',async()=>{let {c,p}=await context({viewport:{width:390,height:850},isMobile:true,hasTouch:true});try{
 for(const id of ['gas','brake','left','right','horn'])assert.ok(await p.locator('#'+id).evaluate(el=>el.getBoundingClientRect().height>=64));await start(p);await p.locator('#gas').tap();await p.locator('#right').tap();await p.evaluate(()=>qaAdvance(3));let a=await state(p);assert.equal(a.lane,1);assert.ok(a.speed>0);await p.locator('#brake').tap();await p.evaluate(()=>qaAdvance(3));assert.equal((await state(p)).speed,0);
 }finally{await c.close()}});
 await test('RF-009 pausa congela viagem e permite liquidacao dos funcionarios',async()=>{let {c,p}=await context({},seed,'company');try{
 await click(p,'hire');await click(p,'dispatch');assert.equal((await state(p)).s.jobs.length,1);await click(p,'home-nav');await click(p,'nav-journey');await start(p);await click(p,'gas');await p.evaluate(()=>{traffic=[];qaAdvance(5)});await click(p,'pause-drive');let before=await state(p);assert.equal(before.speed,0);assert.equal(before.throttle,false);assert.equal(await p.locator('#pause-banner').isVisible(),true);
 assert.equal(await p.locator('#gas').isDisabled(),true);await p.keyboard.press('ArrowUp');await p.evaluate(()=>{qaAdvance(20);for(const j of s.jobs)j.end=0;tickJobs()});let a=await state(p);assert.equal(a.p,before.p);assert.equal(a.fuel,before.fuel);assert.equal(a.energy,before.energy);assert.equal(a.s.jobs.length,0);assert.ok(a.s.money>before.s.money);assert.equal(a.throttle,false);
 await p.keyboard.press('p');assert.equal(await p.locator('#pause-banner').isVisible(),false);await click(p,'gas');await p.evaluate(()=>qaAdvance(2));assert.ok((await state(p)).p>before.p);
 }finally{await c.close()}});
 await test('RF-010 estados textuais de portas clima pedagio e faixa',async()=>{let {c,p}=await context();try{
 await click(p,'door');assert.equal(await p.locator('#door-state').innerText(),'Abertas');await click(p,'board');await click(p,'door');await click(p,'depart');assert.equal(await p.locator('#door-state').innerText(),'Fechadas');await click(p,'weather');await click(p,'weather');assert.equal(await p.locator('#weather-state').innerText(),'Chuva');await click(p,'right');await p.evaluate(()=>{tollDue=true;hud()});assert.equal(await p.locator('#lane-state').innerText(),'Direita');assert.equal(await p.locator('#toll-state').innerText(),'Pare para pagar');assert.equal(await p.locator('#toll-indicator').getAttribute('data-attention'),'true');await click(p,'toll');assert.equal(await p.locator('#toll-state').innerText(),'Pago');
 }finally{await c.close()}});
 await test('RF-011 cabine e volante renderizados no Canvas',async()=>{let {c,p}=await context();try{
 await start(p);await click(p,'camera');let a=await p.evaluate(()=>{draw(1000);return {lane,lv,pixels:ctx.getImageData(208,410,154,120).data.join(',')}});assert.equal(a.lane,0);await click(p,'right');let b=await p.evaluate(()=>{for(let i=0;i<30;i++)draw(1000);return {lane,lv,pixels:ctx.getImageData(208,410,154,120).data.join(','),opaque:ctx.getImageData(285,488,1,1).data[3]}});assert.equal(b.lane,1);assert.ok(b.lv>a.lv,'Volante deve acompanhar faixa');assert.notEqual(a.pixels,b.pixels,'Marcador e raios do volante devem girar no Canvas');assert.equal(b.opaque,255);assert.equal(await p.locator('#camera-state').innerText(),'Cabine do motorista');
 }finally{await c.close()}});
 await test('RF-012 retrovisor reage ao trafego lateral',async()=>{let {c,p}=await context();try{
 await start(p);await click(p,'camera');let a=await p.evaluate(()=>{traffic=[];draw(1000);return ctx.getImageData(29,68,118,114).data.join(',')});let b=await p.evaluate(()=>{traffic=[{z:.85,l:-1,type:1}];draw(1000);return ctx.getImageData(29,68,118,114).data.join(',')});assert.notEqual(a,b);
 }finally{await c.close()}});
 await test('RF-013 instrumentos acompanham estado e movimento reduzido',async()=>{let {c,p}=await context({reducedMotion:'reduce'});try{
 assert.equal(await p.locator('#speed-needle').evaluate(el=>getComputedStyle(el).transitionDuration),'0s');await start(p);await click(p,'gas');await p.evaluate(()=>{traffic=[];qaAdvance(2)});let a=await p.locator('#speed-needle').getAttribute('transform');await p.evaluate(()=>qaAdvance(2));let b=await p.locator('#speed-needle').getAttribute('transform');assert.notEqual(a,b);assert.equal(await p.locator('#gas').getAttribute('aria-pressed'),'true');
 }finally{await c.close()}});
 await test('RF-014 limpadores duplos alteram para-brisa na chuva',async()=>{let {c,p}=await context();try{
 await start(p);await click(p,'camera');await click(p,'weather');await click(p,'weather');let a=await p.evaluate(()=>{draw(900);return ctx.getImageData(240,110,450,260).data.join(',')});await click(p,'wiper');let b=await p.evaluate(()=>{draw(900);return ctx.getImageData(240,110,450,260).data.join(',')});assert.notEqual(a,b);assert.equal(await p.locator('#wiper-state').innerText(),'Limpando');assert.equal(await p.locator('#wiper').getAttribute('aria-pressed'),'true');
 }finally{await c.close()}});
 await test('RF-015 alternancia de camera nao altera progresso e persiste',async()=>{let {c,p}=await context();try{
 await start(p);await click(p,'gas');await p.evaluate(()=>qaAdvance(3));await click(p,'pause-drive');let before=await state(p);await click(p,'camera');assert.equal(await p.locator('#camera-state').innerText(),'Cabine do motorista');await click(p,'camera');assert.equal(await p.locator('#camera-state').innerText(),'Visão externa');await click(p,'camera');let a=await state(p);assert.equal(a.p,before.p);assert.equal(a.fuel,before.fuel);assert.equal(a.pass,before.pass);await p.reload();await p.waitForFunction(()=>navigationReady);await click(p,'resume-trip');assert.equal(await p.locator('#camera-state').innerText(),'Cabine do motorista');assert.equal((await state(p)).speed,0);assert.deepEqual(errors,[]);
 }finally{await c.close()}});
 await test('RF-016 paisagens urbanas rurais e serranas por progresso',async()=>{let {c,p}=await context();try{
 await p.locator('#route').selectOption('1');await start(p);let kinds=await p.evaluate(()=>[0,25,50,85].map(n=>{window.tmp=n;return landscapeFor(trip,n)}));assert.deepEqual(kinds,['urban','rural','mountain','urban']);let images=await p.evaluate(()=>[10,30,50].map(n=>{window.tmp=n;const kind=landscapeFor(trip,n);drawLandscape(kind,1000,false,false);return ctx.getImageData(0,100,960,165).data.join(',')}));assert.notEqual(images[0],images[1]);assert.notEqual(images[1],images[2]);
 }finally{await c.close()}});
 await test('RF-017 dia noite chuva com paisagem e limite coerentes',async()=>{let {c,p}=await context();try{
 await start(p);let day=await p.evaluate(()=>{draw(1000);return ctx.getImageData(400,35,80,80).data.join(',')});await click(p,'weather');let night=await p.evaluate(()=>{draw(1000);return ctx.getImageData(400,35,80,80).data.join(',')});await click(p,'weather');let rain=await p.evaluate(()=>{draw(1000);return ctx.getImageData(400,35,80,80).data.join(',')});assert.notEqual(day,night);assert.notEqual(night,rain);assert.match(await p.locator('#road-limit').innerText(),/65/);
 }finally{await c.close()}});
 await test('RF-018 sinalizacao de destino distancia e pedagio',async()=>{let {c,p}=await context();try{
 await start(p);const labels=await p.evaluate(()=>{let out=[];const old=ctx.fillText.bind(ctx);ctx.fillText=(t,...a)=>{out.push(String(t));old(t,...a)};try{drawRoadSigns(false)}finally{ctx.fillText=old}return out});assert.ok(labels.includes('Campinas'));assert.ok(labels.some(x=>x.includes('95 km')));assert.ok(labels.includes('90'));const toll=await p.evaluate(()=>{tollDue=true;let out=[];const old=ctx.fillText.bind(ctx);ctx.fillText=(t,...a)=>{out.push(String(t));old(t,...a)};try{drawRoadSigns(false)}finally{ctx.fillText=old}return out});assert.ok(toll.includes('PEDÁGIO'));assert.ok(toll.includes('PARE E PAGUE'));
 }finally{await c.close()}});
 await test('RF-019 carro caminhao e onibus visualmente distintos',async()=>{let {c,p}=await context();try{
 let images=await p.evaluate(()=>[0,1,2].map(type=>{ctx.clearRect(0,0,960,540);vehicle(480,300,100,100,'#1676b8',type);return ctx.getImageData(425,195,110,110).data.join(',')}));assert.equal(new Set(images).size,3);
 }finally{await c.close()}});
 await test('RF-020 elementos de paisagem e defensas de ponte',async()=>{let {c,p}=await context();try{
 const result=await p.evaluate(()=>{let calls=[];const old=ctx.fillRect.bind(ctx);ctx.fillRect=(...a)=>{calls.push(String(ctx.fillStyle));old(...a)};try{drawLandscape('urban',1000,false,false);const buildings=calls.includes('#899fab');calls=[];drawLandscape('mountain',1000,false,false);const rails=calls.includes('#8ea4b3');calls=[];drawLandscape('rural',1000,false,false);return {buildings,rails,trees:calls.includes('#805f45')}}finally{ctx.fillRect=old}});assert.deepEqual(result,{buildings:true,rails:true,trees:true});
 }finally{await c.close()}});
 await test('RF-021 terminal redesenhado e visivel antes da partida',async()=>{let {c,p}=await context();try{
 assert.equal(await p.locator('#terminal-panel').isVisible(),true);assert.equal(await p.locator('#terminal-city').innerText(),'São Paulo');assert.equal(await p.locator('#landscape-name').innerText(),'Rodoviária');await start(p);assert.equal(await p.locator('#terminal-panel').isVisible(),false);assert.equal(await p.locator('#landscape-name').innerText(),'Rodovia urbana');
 }finally{await c.close()}});
 await test('RF-022 fila de passageiros corresponde a capacidade sem embarque',async()=>{let {c,p}=await context();try{
 assert.equal(await p.locator('#terminal-count').innerText(),'44 aguardando');assert.equal((await state(p)).pass,0);let r=await p.evaluate(()=>{let n=0;const old=passengerFigure;passengerFigure=(...a)=>{n++;old(...a)};try{drawTerminal(1000,false)}finally{passengerFigure=old}return n});assert.equal(r,8);
 }finally{await c.close()}});
 await test('RF-023 animacao pulavel nao altera contagem nem partida',async()=>{let {c,p}=await context();try{
 await click(p,'door');await click(p,'board');assert.equal((await state(p)).pass,44);await p.evaluate(()=>updateTerminal(terminalAnimation.start));assert.equal(await p.locator('#terminal-stage').innerText(),'Embarcando passageiros');await click(p,'skip-boarding');assert.equal(await p.locator('#terminal-stage').innerText(),'Embarque concluído');assert.equal((await state(p)).pass,44);await click(p,'door');await click(p,'depart');assert.equal((await state(p)).phase,'drive');
 }finally{await c.close()}});
 await test('RF-024 painel de destino e plataforma muda com rota',async()=>{let {c,p}=await context();try{
 assert.equal(await p.locator('#terminal-destination').innerText(),'Campinas');assert.equal(await p.locator('#terminal-platform').innerText(),'01');await p.locator('#route').selectOption('1');assert.equal(await p.locator('#terminal-destination').innerText(),'Santos');assert.equal(await p.locator('#terminal-platform').innerText(),'02');
 }finally{await c.close()}});
 await test('RF-025 chegada desembarque pulavel e recompensa unica',async()=>{let {c,p}=await context();try{
 await start(p);await p.evaluate(()=>{window.tmp=0;finish()});assert.equal(await p.locator('#win').isVisible(),true);assert.equal(await p.locator('#arrival-animation').isVisible(),true);assert.equal(await p.locator('#arrival-city').innerText(),'Campinas');assert.equal(await p.locator('#arrival-count').innerText(),'44');let a=await state(p);assert.equal(a.s.money,2620);await p.evaluate(()=>finish());assert.equal((await state(p)).s.money,a.s.money);await click(p,'skip-arrival');assert.equal(await p.locator('#arrival-stage').innerText(),'Desembarque concluído');await click(p,'again');assert.equal((await state(p)).phase,'idle');assert.equal(await p.locator('#terminal-count').innerText(),'44 aguardando');
 }finally{await c.close()}});
 await test('RF-023/RF-025 movimento reduzido conclui animacao imediatamente',async()=>{let {c,p}=await context({reducedMotion:'reduce'});try{
 await click(p,'door');await click(p,'board');assert.equal(await p.locator('#skip-boarding').isVisible(),false);assert.equal(await p.locator('#terminal-stage').innerText(),'Embarque concluído');await click(p,'door');await click(p,'depart');await p.evaluate(()=>finish());assert.equal(await p.locator('#skip-arrival').isVisible(),false);assert.equal(await p.locator('#arrival-stage').innerText(),'Desembarque concluído');
 }finally{await c.close()}});
 await test('RF-026 seis modelos em exposicao e responsividade da garagem',async()=>{for(const width of [320,390,768,1280]){let {c,p}=await context({viewport:{width,height:850},isMobile:width<768,hasTouch:width<768},null,'garage');try{
 assert.equal(await p.locator('#fleet article').count(),6);assert.equal(await p.locator('#fleet svg[role=img]').count(),6);assert.deepEqual(await p.locator('#fleet h3').allTextContents(),['Convencional','Executivo','Semi-leito','Leito','Leito-cama','Double Decker']);let d=await p.evaluate(()=>({w:innerWidth,s:document.documentElement.scrollWidth}));assert.ok(d.s<=d.w+1,JSON.stringify(d));
 }finally{await c.close()}}});
 await test('RF-027 fichas tecnicas coerentes com o catalogo original',async()=>{let {c,p}=await context({},seed,'garage');try{
 const cards=await p.locator('#fleet article').evaluateAll(els=>els.map(el=>Array.from(el.querySelectorAll('dd')).map(x=>x.textContent)));assert.deepEqual(cards.map(a=>a[0]),['44 lugares','48 lugares','42 lugares','32 lugares','24 lugares','70 lugares']);assert.deepEqual(cards.map(a=>a[2]),['1','2','3','4','5','6']);assert.deepEqual(cards.map(a=>a[3]),['1','1','1','1','1','2']);assert.deepEqual(cards.map(a=>a[5]),['Inicial / gratuito','R$ 2.400','R$ 4.300','R$ 6.500','R$ 8.500','R$ 12.000']);assert.ok(cards.every(a=>a.length===6));
 }finally{await c.close()}});
 await test('RF-028 pintura em previa sem cobranca, desfazer e confirmar uma vez',async()=>{let {c,p}=await context({},null,'garage');try{
 const initial=await state(p);await p.locator('#paint').fill('#123456');assert.equal(await p.locator('#garage-preview .bus-body').getAttribute('fill'),'#123456');assert.equal(await p.locator('#fleet [data-model="0"] .bus-body').getAttribute('fill'),'#1676b8');let a=await state(p);assert.equal(a.s.money,initial.s.money);assert.deepEqual(a.s.paint,{});assert.match(await p.locator('#garage-preview-status').innerText(),/Nenhum valor/);
 await p.evaluate(()=>fleet());assert.equal(await p.locator('#paint').inputValue(),'#123456');await click(p,'reset-preview');assert.equal(await p.locator('#paint').inputValue(),'#1676b8');assert.equal((await state(p)).s.money,1500);
 await p.locator('#paint').fill('#123456');await click(p,'applypaint');a=await state(p);assert.equal(a.s.money,1400);assert.equal(a.s.paint[0],'#123456');assert.equal(a.s.branchData['São Paulo'].costs,100);assert.equal(await p.locator('#applypaint').isDisabled(),true);await p.reload();await p.waitForFunction(()=>navigationReady);await click(p,'nav-garage');assert.equal(await p.locator('#paint').inputValue(),'#123456');assert.equal((await state(p)).s.money,1400);
 }finally{await c.close()}});
 await test('RF-029 configuracoes e dois andares com capacidade exata',async()=>{let {c,p}=await context({},seed,'garage');try{
 await p.locator('#fleet button[data-i="5"]').click();assert.equal(await p.locator('.seat-floor').count(),2);assert.equal(await p.locator('#seats .seat').count(),70);assert.match(await p.locator('.seat-floor').first().innerText(),/14 lugares/);assert.match(await p.locator('.seat-floor').last().innerText(),/56 lugares/);
 await p.locator('#seatconfig').selectOption('comfort');assert.equal(await p.locator('#seats .seat').count(),64);assert.equal((await state(p)).s.money,50000);assert.equal(await p.evaluate(()=>capacity()),70);
 await p.locator('#seatconfig').selectOption('premium');assert.equal(await p.locator('#seats .seat').count(),58);assert.equal(await p.locator('#seats .seat').last().innerText(),'58');await click(p,'applyseat');assert.equal(await p.evaluate(()=>capacity()),58);assert.equal((await state(p)).s.money,49850);assert.equal(await p.locator('#applyseat').isDisabled(),true);
 await click(p,'home-nav');await click(p,'nav-journey');await click(p,'door');await click(p,'board');assert.equal(await p.locator('.seat.occupied').count(),58);await click(p,'home-nav');await click(p,'nav-garage');assert.equal(await p.locator('#paint').isDisabled(),true);assert.equal(await p.locator('#seatconfig').isDisabled(),true);
 }finally{await c.close()}});
 await test('RF-030 nivel saldo compra selecao e ocupacao de motoristas',async()=>{let {c,p}=await context({},null,'garage');try{
 assert.equal(await p.locator('[data-model="1"]').getAttribute('data-status'),'locked');await p.evaluate(()=>{s.xp=100;fleet()});assert.equal(await p.locator('[data-model="1"]').getAttribute('data-status'),'funds');assert.equal(await p.locator('[data-model="1"] button').isDisabled(),true);
 await p.evaluate(()=>{s.money=5000;fleet()});assert.equal(await p.locator('[data-model="1"]').getAttribute('data-status'),'purchase');await p.locator('[data-model="1"] button').click();let a=await state(p);assert.equal(a.s.money,2600);assert.equal(a.s.selected,1);assert.equal(await p.locator('[data-model="1"]').getAttribute('data-status'),'selected');assert.equal(await p.locator('[data-model="0"]').getAttribute('data-status'),'available');
 await click(p,'home-nav');await click(p,'nav-company');await click(p,'hire');await click(p,'dispatch');await click(p,'home-nav');await click(p,'nav-garage');assert.equal(await p.locator('[data-model="0"]').getAttribute('data-status'),'busy');assert.match(await p.locator('[data-model="0"] .garage-status').innerText(),/Ana/);assert.equal(await p.locator('[data-model="0"] button').isDisabled(),true);await p.evaluate(()=>{for(const j of s.jobs)j.end=0;tickJobs()});assert.equal(await p.locator('[data-model="0"]').getAttribute('data-status'),'available');assert.equal(await p.locator('[data-model="0"] button').isEnabled(),true);
 }finally{await c.close()}});
 await test('RF-028/RF-029 descartar previa ao trocar de veiculo ou recarregar',async()=>{let {c,p}=await context({},seed,'garage');try{
 await p.locator('#paint').fill('#123456');await p.locator('#seatconfig').selectOption('premium');await p.locator('[data-model="1"] button').click();assert.equal(await p.locator('#paint').inputValue(),'#138e78');assert.equal(await p.locator('#seatconfig').inputValue(),'standard');await p.locator('[data-model="0"] button').click();assert.equal(await p.locator('#paint').inputValue(),'#1676b8');assert.equal(await p.locator('#seats .seat').count(),44);
 await p.locator('#paint').fill('#123456');await p.reload();await p.waitForFunction(()=>navigationReady);await click(p,'nav-garage');assert.equal(await p.locator('#paint').inputValue(),'#1676b8');assert.equal((await state(p)).s.money,50000);assert.deepEqual(errors,[]);
 }finally{await c.close()}});
 await test('RF-031 motor sintetizado varia com aceleracao e silencia na pausa',async()=>{let {c,p}=await context();try{
 assert.equal(await p.evaluate(()=>!!audio),false);await start(p);await p.waitForFunction(()=>audio?.state==='running');let idle=await p.evaluate(()=>({...audioMetrics,graph:!!soundGraph}));assert.equal(idle.graph,true);assert.equal(idle.engineHz,42);assert.ok(idle.engineGain>0);
 await click(p,'gas');await p.evaluate(()=>{traffic=[];qaAdvance(4);updateAudioMix()});let moving=await p.evaluate(()=>({...audioMetrics}));assert.ok(moving.engineHz>idle.engineHz);assert.ok(moving.engineGain>idle.engineGain);
 await click(p,'pause-drive');assert.equal(await p.evaluate(()=>audioMetrics.engineGain),0);// O RAF é controlado pela suíte; o relógio Web Audio é real. Consultar por intervalo.
 await p.waitForFunction(()=>soundGraph.engine.gain.gain.value<.005,null,{polling:50,timeout:5000});
 await click(p,'pause-drive');await click(p,'gas');await p.evaluate(()=>qaAdvance(1));await click(p,'home-nav');assert.equal(await p.evaluate(()=>audioMetrics.engineGain),0);
 }finally{await c.close()}});
 await test('RF-032 efeitos distintos de portas buzina e freio',async()=>{let {c,p}=await context();try{
 await click(p,'door');assert.equal(await p.evaluate(()=>audioMetrics.lastEffect),'door-open');await click(p,'board');await click(p,'door');assert.equal(await p.evaluate(()=>audioMetrics.lastEffect),'door-close');await click(p,'depart');await click(p,'horn');assert.equal(await p.evaluate(()=>audioMetrics.lastEffect),'horn');await click(p,'gas');await p.evaluate(()=>{traffic=[];qaAdvance(3)});await click(p,'brake');assert.equal(await p.evaluate(()=>audioMetrics.lastEffect),'brake');assert.ok(await p.evaluate(()=>audioMetrics.effectCount>=4));
 await click(p,'sound');let count=await p.evaluate(()=>audioMetrics.effectCount);await click(p,'horn');assert.equal(await p.evaluate(()=>audioMetrics.effectCount),count);await p.waitForFunction(()=>soundGraph.master.gain.value<.005,null,{polling:50,timeout:5000});
 }finally{await c.close()}});
 await test('RF-033 chuva e estrada seguem clima velocidade e visibilidade',async()=>{let {c,p}=await context();try{
 await start(p);await click(p,'gas');await p.evaluate(()=>{traffic=[];qaAdvance(3);updateAudioMix()});assert.ok(await p.evaluate(()=>audioMetrics.roadGain>0));assert.equal(await p.evaluate(()=>audioMetrics.rainGain),0);await click(p,'weather');await click(p,'weather');assert.ok(await p.evaluate(()=>audioMetrics.rainGain>0));await click(p,'weather');assert.equal(await p.evaluate(()=>audioMetrics.rainGain),0);
 await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))});assert.deepEqual(await p.evaluate(()=>[audioMetrics.engineGain,audioMetrics.rainGain,audioMetrics.roadGain]),[0,0,0]);
 }finally{await c.close()}});
 await test('RF-034 narracao pt-BR opcional, ajuda e alertas sem repeticao',async()=>{let {c,p}=await context({},null,'settings');try{
 await p.evaluate(()=>{window.qaSpeech=[];window.qaCancel=0;Object.defineProperty(window,'SpeechSynthesisUtterance',{configurable:true,value:class{constructor(text){this.text=text}}});Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices:()=>[{lang:'en-US',name:'English'},{lang:'pt-BR',name:'Português'}],speak:u=>qaSpeech.push({text:u.text,lang:u.lang,volume:u.volume,voice:u.voice?.lang}),cancel:()=>qaCancel++}})});
 assert.equal(await p.locator('#narration-enabled').isChecked(),false);await click(p,'test-voice');let log=await p.evaluate(()=>qaSpeech);assert.match(log[0].text,/Matheus/);assert.equal(log[0].lang,'pt-BR');assert.equal(log[0].voice,'pt-BR');
 await p.locator('#narration-enabled').check();await click(p,'home-nav');await click(p,'nav-journey');await start(p);log=await p.evaluate(()=>qaSpeech);assert.ok(log.some(x=>x.text.includes('passageiros embarcaram')));assert.ok(log.some(x=>x.text.includes('Boa viagem')));
 await p.evaluate(()=>{fuel=15;energy=15;tollDue=true;narrateAlerts();for(let i=0;i<20;i++)narrateAlerts()});log=await p.evaluate(()=>qaSpeech);assert.equal(log.filter(x=>x.text.includes('Combustível baixo')).length,1);assert.match(log.at(-1).text,/Pedágio.*Combustível.*Energia/);
 await click(p,'hear-help');assert.match((await p.evaluate(()=>qaSpeech)).at(-1).text,/pedágio/);await click(p,'home-nav');assert.equal(await p.evaluate(()=>speechCurrent),null);
 }finally{await c.close()}});
 await test('RF-035 volumes independentes e preferencias persistentes',async()=>{let {c,p}=await context({},null,'settings');try{
 await p.locator('#effects-volume').fill('23');await p.locator('#voice-volume').fill('41');await p.locator('#narration-enabled').check();await p.locator('#effects-enabled').uncheck();let a=await state(p);assert.equal(a.s.sound,false);assert.deepEqual(a.s.audioPrefs,{effects:23,voice:41,narration:true});assert.equal(a.s.money,1500);assert.equal(await p.locator('#test-effects').isDisabled(),true);assert.equal(await p.locator('#test-voice').isEnabled(),true);
 await p.reload();await p.waitForFunction(()=>navigationReady);await click(p,'nav-settings');assert.equal(await p.locator('#effects-volume').inputValue(),'23');assert.equal(await p.locator('#voice-volume').inputValue(),'41');assert.equal(await p.locator('#narration-enabled').isChecked(),true);assert.equal(await p.locator('#effects-enabled').isChecked(),false);
 await click(p,'sound');assert.equal(await p.locator('#effects-enabled').isChecked(),true);assert.equal(await p.locator('#voice-volume').inputValue(),'41');await p.locator('#voice-volume').fill('0');assert.equal(await p.locator('#test-voice').isDisabled(),true);assert.equal(await p.locator('#test-effects').isEnabled(),true);
 }finally{await c.close()}});
 await test('RF-034/RF-035 fallback sem APIs e migracao de preferencias antigas',async()=>{let {c,p}=await context({}, {...seed,sound:false,audioPrefs:{effects:999,voice:-5,narration:'yes'}},'settings');try{
 let a=await state(p);assert.deepEqual(a.s.audioPrefs,{effects:100,voice:80,narration:false});assert.equal(a.s.sound,false);assert.equal(a.s.money,50000);
 await p.evaluate(()=>{Object.defineProperty(window,'SpeechSynthesisUtterance',{configurable:true,value:undefined});Object.defineProperty(window,'AudioContext',{configurable:true,value:undefined});Object.defineProperty(window,'webkitAudioContext',{configurable:true,value:undefined})});await click(p,'test-voice');assert.match(await p.locator('#audio-status').innerText(),/indisponível/);await click(p,'sound');await click(p,'test-effects');assert.match(await p.locator('#audio-status').innerText(),/indisponíveis/);await click(p,'home-nav');await click(p,'nav-journey');await start(p);assert.equal((await state(p)).phase,'drive');assert.deepEqual(errors,[]);
 }finally{await c.close()}});
 const schoolClick=(p,action)=>p.locator('#school-actions button[data-action="'+action+'"]').click();
 const schoolSequence=['horn','door','board','door','depart','gas','right','left','brake','fuel','rest','toll','gas','advance','advance','advance','brake','arrive'];
 async function schoolFinish(p){for(const action of schoolSequence)await schoolClick(p,action)}
 await test('RF-036 tutorial opcional sem bloquear viagem normal',async()=>{let {c,p}=await context({},null,'home');try{
 assert.equal(await p.locator('#nav-tutorial').isEnabled(),true);await click(p,'nav-tutorial');assert.equal(await p.locator('#school-intro').isVisible(),true);assert.equal(await p.locator('#school-training').isVisible(),false);assert.equal(await p.locator('#school-certificate').isVisible(),false);await click(p,'school-skip');assert.equal(await p.locator('#screen-home').isVisible(),true);await click(p,'nav-journey');await start(p);assert.equal((await state(p)).phase,'drive');assert.equal((await state(p)).s.tutorialCompleted,false);
 }finally{await c.close()}});
 await test('RF-037 destaque e instrucao acompanham cada acao correta',async()=>{let {c,p}=await context({},null,'tutorial');try{
 await click(p,'school-start');assert.equal(await p.locator('#school-instruction').innerText(),'Experimente a buzina. Pressione Buzina.');assert.equal(await p.locator('#school-actions .school-target').count(),1);assert.equal(await p.locator('#school-actions .school-target').getAttribute('data-action'),'horn');assert.equal(await p.locator('#school-actions .school-target').getAttribute('aria-describedby'),'school-instruction');await p.keyboard.press('Space');assert.equal(await p.locator('#school-actions .school-target').getAttribute('data-action'),'door');assert.equal(await p.locator('#school-phases li[aria-current=step]').count(),1);assert.match(await p.locator('#school-phase').innerText(),/Recebendo/);
 }finally{await c.close()}});
 await test('RF-038 valida comandos, recursos, parada e progresso dos trechos',async()=>{let {c,p}=await context({},null,'tutorial');try{
 await click(p,'school-start');await schoolClick(p,'arrive');assert.match(await p.locator('#school-feedback').innerText(),/Ainda não/);assert.equal(await p.locator('#school-progress').evaluate(el=>el.value),0);assert.equal(await p.locator('#school-passengers').innerText(),'0');
 for(const action of schoolSequence.slice(0,5))await schoolClick(p,action);assert.equal(await p.locator('#school-passengers').innerText(),'12');assert.equal(await p.locator('#school-doors').innerText(),'Fechadas');await p.keyboard.press('ArrowUp');assert.equal(await p.locator('#school-speed').innerText(),'40 km/h');await p.keyboard.press('ArrowRight');assert.equal(await p.locator('#school-lane').innerText(),'Direita');assert.equal(await p.locator('#school-bus').getAttribute('transform'),'translate(43 0)');await p.keyboard.press('ArrowLeft');await p.keyboard.press('ArrowDown');assert.equal(await p.locator('#school-speed').innerText(),'0 km/h');assert.equal(await p.locator('#school-fuel').innerText(),'15%');await schoolClick(p,'toll');assert.equal(await p.locator('#school-toll').innerText(),'Pendente');await schoolClick(p,'fuel');await schoolClick(p,'rest');await schoolClick(p,'toll');await schoolClick(p,'gas');await schoolClick(p,'advance');assert.equal(await p.locator('#school-distance').innerText(),'1 / 3');assert.equal(await p.locator('#school-fuel').innerText(),'92%');await schoolClick(p,'arrive');assert.equal(await p.locator('#school-distance').innerText(),'1 / 3');assert.equal(await p.locator('#school-certificate').isVisible(),false);await schoolClick(p,'advance');await schoolClick(p,'advance');await schoolClick(p,'brake');await schoolClick(p,'arrive');assert.equal(await p.locator('#school-certificate').isVisible(),true);
 }finally{await c.close()}});
 await test('RF-039 repetir, abandonar, sair pelo menu e voltar sem progresso parcial',async()=>{let {c,p}=await context({},null,'tutorial');try{
 await click(p,'school-start');await schoolClick(p,'horn');await schoolClick(p,'door');await click(p,'school-restart');assert.equal(await p.locator('#school-progress').evaluate(el=>el.value),0);assert.equal(await p.locator('#school-doors').innerText(),'Fechadas');await schoolClick(p,'horn');await click(p,'school-abandon');assert.equal(await p.locator('#school-intro').isVisible(),true);assert.equal(await p.locator('#school-certificate').isVisible(),false);await click(p,'school-start');await schoolClick(p,'horn');await click(p,'home-nav');await click(p,'nav-tutorial');assert.equal(await p.locator('#school-intro').isVisible(),true);await click(p,'school-start');assert.equal(await p.locator('#school-progress').evaluate(el=>el.value),0);await p.reload();await p.waitForFunction(()=>navigationReady);await click(p,'nav-tutorial');assert.equal(await p.locator('#school-intro').isVisible(),true);assert.equal((await state(p)).s.tutorialCompleted,false);
 }finally{await c.close()}});
 await test('RF-040 certificado persistente e repeticao sem recompensa duplicada',async()=>{let {c,p}=await context({},seed,'tutorial');try{
 const before=(await state(p)).s;await click(p,'school-start');await schoolFinish(p);assert.equal(await p.locator('#school-certificate').isVisible(),true);assert.match(await p.locator('#school-certificate').innerText(),/Matheus/);let after=(await state(p)).s;assert.equal(after.tutorialCompleted,true);assert.deepEqual({...after,tutorialCompleted:false},before);await p.reload();await p.waitForFunction(()=>navigationReady);await click(p,'nav-tutorial');assert.equal(await p.locator('#school-certificate').isVisible(),true);await click(p,'school-start');await schoolFinish(p);assert.deepEqual((await state(p)).s,after);await click(p,'school-start');await click(p,'school-abandon');assert.equal(await p.locator('#school-certificate').isVisible(),true);
 }finally{await c.close()}});
 await test('RF-038/RF-040 treinamento preserva viagem ativa e dados da empresa',async()=>{let {c,p}=await context({},seed);try{
 await start(p);await click(p,'gas');await p.evaluate(()=>{traffic=[];qaAdvance(4)});await click(p,'home-nav');const before=await state(p);await click(p,'nav-tutorial');await click(p,'school-start');await schoolFinish(p);await p.evaluate(()=>qaAdvance(10));const after=await state(p);assert.deepEqual({...after,s:{...after.s,tutorialCompleted:false}},before);await click(p,'home-nav');await click(p,'resume-trip');assert.equal((await state(p)).phase,'drive');assert.equal((await state(p)).p,before.p);assert.equal((await state(p)).fuel,before.fuel);assert.equal((await state(p)).pass,before.pass);assert.deepEqual(errors,[]);
 }finally{await c.close()}});
 await test('RF-036/RF-037 interface de treinamento responsiva com toque e ajuda',async()=>{for(const width of [320,390,768,1280]){let {c,p}=await context({viewport:{width,height:850},isMobile:width<768,hasTouch:width<768},null,'tutorial');try{
 await click(p,'school-start');let d=await p.evaluate(()=>({w:innerWidth,s:document.documentElement.scrollWidth}));assert.ok(d.s<=d.w+1,JSON.stringify(d));assert.ok(await p.locator('#school-actions .school-target').evaluate(el=>el.getBoundingClientRect().height>=64));if(width<768){await p.locator('#school-actions .school-target').tap();assert.equal(await p.locator('#school-actions .school-target').getAttribute('data-action'),'door')}assert.match(await p.evaluate(()=>currentHelp()),/portas|buzina/);
 }finally{await c.close()}}});
 await test('RF-041 contraste alto e pares de cores medidos',async()=>{let {c,p}=await context({},null,'settings');try{
 await p.locator('#access-contrast').check();assert.equal(await p.locator('html').getAttribute('data-contrast'),'high');
 const pairs=await p.evaluate(()=>{const ratio=(a,b)=>{const lum=x=>{let c=x.match(/\d+/g).slice(0,3).map(Number).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]};return (Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05)};return ['body','#test-effects','#access-text','#access-heading'].map(sel=>{let el=document.querySelector(sel),st=getComputedStyle(el),bg=st.backgroundColor;while(bg==='rgba(0, 0, 0, 0)'&&el.parentElement){el=el.parentElement;bg=getComputedStyle(el).backgroundColor}return {sel,ratio:ratio(st.color,bg)}})});assert.ok(pairs.every(x=>x.ratio>=4.5),JSON.stringify(pairs));await click(p,'home-nav');assert.equal(await p.locator('#nav-journey').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 255, 0)');await click(p,'nav-journey');assert.equal(await p.locator('#gas').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(51, 51, 51)');
 }finally{await c.close()}});
 await test('RF-042 tres tamanhos e reflow em 320px e 390px',async()=>{for(const width of [320,390,1280]){let {c,p}=await context({viewport:{width,height:850}},null,'settings');try{
 for(const [size,pixels] of [['normal',16],['large',20],['xl',24]]){await p.locator('#access-text').selectOption(size);assert.equal(await p.locator('body').evaluate(el=>parseFloat(getComputedStyle(el).fontSize)),pixels);assert.equal(await p.locator('#access-text').evaluate(el=>parseFloat(getComputedStyle(el).fontSize)),pixels)}
 for(const name of ['home','journey','garage','company','tutorial','achievements','settings']){await p.evaluate(n=>showScreen(n),name);const d=await p.evaluate(()=>({w:innerWidth,s:document.documentElement.scrollWidth}));assert.ok(d.s<=d.w+1,name+' '+JSON.stringify(d))}
 }finally{await c.close()}}});
 await test('RF-043 modo simples mantem todos os comandos essenciais',async()=>{let {c,p}=await context({viewport:{width:390,height:850}},null,'settings');try{
 await p.locator('#access-simple').check();await click(p,'home-nav');await click(p,'nav-journey');assert.equal(await p.locator('.speedometer svg').isVisible(),false);assert.equal(await p.locator('#speed').isVisible(),true);assert.equal(await p.locator('.driver-controls button:visible').count(),9);assert.ok(await p.locator('#gas').evaluate(el=>el.getBoundingClientRect().height>=80));await start(p);await click(p,'gas');await p.evaluate(()=>{traffic=[];qaAdvance(2)});assert.ok((await state(p)).speed>0);await click(p,'pause-drive');assert.equal((await state(p)).speed,0);assert.equal(await p.locator('#pause-drive').isVisible(),true);
 }finally{await c.close()}});
 await test('RF-044 atalho, foco, teclado e rotulos acessiveis',async()=>{let {c,p}=await context({},null,'home');try{
 await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.id),'skip-content');await p.keyboard.press('Enter');assert.equal(await p.evaluate(()=>document.activeElement.id),'heading-home');await p.locator('#nav-journey').focus();await p.keyboard.press('Enter');assert.equal(await p.evaluate(()=>document.activeElement.id),'heading-journey');assert.equal(await p.getByRole('combobox',{name:'Escolha a rota'}).count(),1);
 await p.locator('[data-city="Santos"]').focus();await p.keyboard.press('Enter');assert.equal(await p.locator('#route').inputValue(),'1');assert.equal(await p.evaluate(()=>document.activeElement.dataset.city),'Santos');await p.keyboard.press('Tab');assert.notEqual(await p.evaluate(()=>document.activeElement.dataset.city),'Santos');
 await click(p,'home-nav');await click(p,'nav-company');for(const name of ['Filial de operação','Motorista','Ônibus do funcionário','Rota do funcionário','Filial para adquirir'])assert.equal(await p.getByRole('combobox',{name,exact:true}).count(),1);
 }finally{await c.close()}});
 await test('RF-044 alternativa textual de transito e dialogo sem armadilha',async()=>{let {c,p}=await context();try{
 assert.equal(await p.locator('#road').getAttribute('aria-describedby'),'road-description');await start(p);await p.evaluate(()=>{traffic=[{l:-1,z:.85,type:0},{l:0,z:.9,type:1}];hud()});assert.match(await p.locator('#road-description').innerText(),/esquerda, central/);assert.match(await p.locator('#road-description').innerText(),/Campinas/);
 await p.evaluate(()=>finish());assert.equal(await p.getByRole('dialog',{name:/Viagem concluída/}).count(),1);await p.keyboard.press('Escape');assert.equal(await p.locator('#win').isVisible(),false);assert.equal(await p.evaluate(()=>document.activeElement.id),'route');assert.equal((await state(p)).phase,'idle');
 }finally{await c.close()}});
 await test('RF-045 preferencia reduzida congela efeitos decorativos sem parar viagem',async()=>{let {c,p}=await context({},null,'settings');try{
 await p.locator('#access-motion').check();assert.equal(await p.locator('html').getAttribute('data-motion'),'reduced');await click(p,'home-nav');await click(p,'nav-journey');assert.equal(await p.locator('#speed-needle').evaluate(el=>getComputedStyle(el).transitionDuration),'0s');await click(p,'door');await click(p,'board');assert.equal(await p.locator('#skip-boarding').isVisible(),false);await click(p,'door');await click(p,'depart');await click(p,'weather');await click(p,'weather');await click(p,'camera');await click(p,'wiper');let imgs=await p.evaluate(()=>[1000,2000].map(t=>{draw(t);return ctx.getImageData(0,100,960,165).data.join(',')}));assert.equal(imgs[0],imgs[1]);await click(p,'gas');await p.evaluate(()=>{traffic=[];qaAdvance(3)});assert.ok((await state(p)).p>0);await p.evaluate(()=>finish());assert.equal(await p.locator('#skip-arrival').isVisible(),false);
 }finally{await c.close()}});
 await test('RF-045 respeita sistema mesmo com opcao local desligada',async()=>{let {c,p}=await context({reducedMotion:'reduce'},null,'settings');try{
 assert.equal(await p.locator('#access-motion').isChecked(),false);assert.equal(await p.locator('html').getAttribute('data-motion'),'reduced');assert.match(await p.locator('#access-motion-status').innerText(),/dispositivo/);await p.emulateMedia({reducedMotion:'no-preference'});await p.waitForFunction(()=>document.documentElement.dataset.motion==='normal',null,{polling:50,timeout:5000});await p.locator('#access-motion').check();await p.emulateMedia({reducedMotion:'reduce'});assert.equal(await p.locator('html').getAttribute('data-motion'),'reduced');
 }finally{await c.close()}});
 await test('RF-041-RF-045 persistencia, migracao e isolamento de preferencias',async()=>{let {c,p}=await context({}, {...seed,accessPrefs:{contrast:'yes',textSize:'unknown',simple:1,reduced:null}},'settings');try{
 let before=(await state(p)).s;assert.deepEqual(before.accessPrefs,{contrast:false,textSize:'normal',simple:false,reduced:false});await p.locator('#access-contrast').check();await p.locator('#access-text').selectOption('xl');await p.locator('#access-simple').check();await p.locator('#access-motion').check();let after=(await state(p)).s;assert.deepEqual({...after,accessPrefs:before.accessPrefs},before);
 await p.reload();await p.waitForFunction(()=>navigationReady);await click(p,'access-shortcut');assert.equal(await p.locator('#access-contrast').isChecked(),true);assert.equal(await p.locator('#access-text').inputValue(),'xl');assert.equal(await p.locator('#access-simple').isChecked(),true);assert.equal(await p.locator('#access-motion').isChecked(),true);assert.deepEqual((await state(p)).s,after);assert.deepEqual(errors,[]);
 }finally{await c.close()}});
 await test('RF-046 galeria com seis medalhas identificadas e responsiva',async()=>{for(const width of [320,390,1280]){let {c,p}=await context({viewport:{width,height:850}},null,'achievements');try{
 assert.equal(await p.locator('#medal-gallery article').count(),6);assert.equal(await p.locator('#medal-gallery svg').count(),6);assert.equal(await p.locator('#medal-gallery [data-earned=false]').count(),6);assert.equal(await p.locator('#medal-count').innerText(),'0 de 6 medalhas conquistadas');assert.ok(await p.locator('#medal-gallery progress').count()===6);let d=await p.evaluate(()=>({w:innerWidth,s:document.documentElement.scrollWidth}));assert.ok(d.s<=d.w+1,JSON.stringify(d));
 }finally{await c.close()}}});
 await test('RF-047 medalhas derivadas dos objetivos e migracao de save antigo',async()=>{let {c,p}=await context({}, {...seed,trips:5,xp:900,tutorialCompleted:true},'achievements');try{
 assert.equal(await p.locator('#medal-gallery [data-earned=true]').count(),6);assert.equal(await p.locator('#medal-count').innerText(),'6 de 6 medalhas conquistadas');assert.equal(await p.locator('#all-goals').isVisible(),true);assert.equal(await p.locator('#next-goal').isVisible(),false);let before=(await state(p)).s;await p.reload();await p.waitForFunction(()=>navigationReady);await click(p,'nav-achievements');assert.equal(await p.locator('#medal-gallery [data-earned=true]').count(),6);assert.deepEqual((await state(p)).s,before);
 }finally{await c.close()}});
 await test('RF-047 conclusao da autoescola desbloqueia medalha sem XP adicional',async()=>{let {c,p}=await context({},null,'tutorial');try{
 const before=(await state(p)).s;await click(p,'school-start');await schoolFinish(p);await click(p,'home-nav');await click(p,'nav-achievements');assert.equal(await p.locator('[data-medal=school]').getAttribute('data-earned'),'true');assert.equal(await p.locator('[data-medal=first]').getAttribute('data-earned'),'false');assert.deepEqual({...((await state(p)).s),tutorialCompleted:false},before);
 }finally{await c.close()}});
 await test('RF-048 barra de experiencia e nivel acompanha XP inclusive de funcionario',async()=>{let {c,p}=await context({}, {...seed,xp:75,owned:[0,1]},'company');try{
 await click(p,'hire');await click(p,'dispatch');assert.equal((await state(p)).s.jobs.length,1);let before=(await state(p)).s;assert.equal(await p.locator('#home-xp-bar').evaluate(e=>e.value),75);assert.equal(await p.locator('#home-xp-remaining').textContent(),'25 XP para o próximo nível');await p.evaluate(()=>{for(const j of s.jobs)j.end=0;tickJobs()});let after=(await state(p)).s;assert.equal(after.xp,before.xp+25);assert.equal(await p.locator('#home-xp-bar').evaluate(e=>e.value),0);assert.equal(await p.locator('#home-xp-level').textContent(),'Nível 2');await click(p,'home-nav');await click(p,'nav-achievements');assert.equal(await p.locator('#achievement-total').innerText(),'100 XP');assert.equal(await p.locator('#achievement-remaining').innerText(),'100 XP para o próximo nível');assert.equal(await p.locator('[data-medal=first]').getAttribute('data-earned'),'true');
 }finally{await c.close()}});
 await test('RF-049 celebracao apresenta receita passageiros XP e nova medalha uma vez',async()=>{let {c,p}=await context();try{
 await start(p);await p.evaluate(()=>finish());assert.equal(await p.locator('#win').isVisible(),true);assert.equal(await p.locator('#celebration-destination').innerText(),'Campinas');assert.equal(await p.locator('#celebration-reward').innerText(),'R$ 1.120');assert.equal(await p.locator('#celebration-passengers').innerText(),'44');assert.equal(await p.locator('#celebration-xp').innerText(),'+100 XP');assert.match(await p.locator('#celebration-level').innerText(),/nível 2/);assert.equal(await p.locator('#celebration-medals-list').innerText(),'Primeira viagem');assert.equal(await p.locator('#celebration-confetti').getAttribute('aria-hidden'),'true');let a=(await state(p)).s;await p.evaluate(()=>finish());assert.deepEqual((await state(p)).s,a);assert.equal(a.money,2620);assert.equal(a.xp,100);await click(p,'celebration-gallery');assert.equal(await p.locator('#win').isVisible(),false);assert.equal(await p.locator('#screen-achievements').isVisible(),true);assert.equal(await p.locator('[data-medal=first]').getAttribute('data-earned'),'true');assert.equal((await state(p)).phase,'idle');
 }finally{await c.close()}});
 await test('RF-049 celebracao respeita movimento reduzido e nao repete medalha',async()=>{let {c,p}=await context({reducedMotion:'reduce'}, {...seed,trips:1,xp:100,owned:[0]},'journey');try{
 await start(p);await p.evaluate(()=>finish());assert.equal(await p.locator('#celebration-confetti').isVisible(),false);assert.equal(await p.locator('#celebration-medals').isVisible(),false);assert.equal(await p.locator('#celebration-reward').isVisible(),true);await click(p,'again');assert.equal((await state(p)).s.trips,2);
 }finally{await c.close()}});
 await test('RF-050 objetivo automatico com progresso, atalho e treinamento opcional',async()=>{let {c,p}=await context({},null,'achievements');try{
 assert.equal(await p.locator('#next-goal-name').innerText(),'Primeira viagem');await click(p,'next-goal-action');assert.equal(await p.locator('#screen-journey').isVisible(),true);await start(p);await p.evaluate(()=>finish());await click(p,'celebration-gallery');assert.equal(await p.locator('#next-goal-name').innerText(),'Explorador');assert.equal(await p.locator('#next-goal-bar').evaluate(e=>e.value),1);assert.equal(await p.locator('#next-goal-bar').evaluate(e=>e.max),5);await p.evaluate(()=>{s.trips=5;company();save()});assert.equal(await p.locator('#next-goal-name').innerText(),'Empresário');assert.equal(await p.locator('#next-goal-action').getAttribute('data-target'),'garage');await click(p,'next-goal-action');assert.equal(await p.locator('#screen-garage').isVisible(),true);
 }finally{await c.close()}});
 await test('RF-046/RF-048 acessibilidade e ampliacao de texto na galeria',async()=>{let {c,p}=await context({viewport:{width:320,height:850}},null,'settings');try{
 await p.locator('#access-contrast').check();await p.locator('#access-text').selectOption('xl');await click(p,'home-nav');await click(p,'home-medals');assert.equal(await p.locator('#screen-achievements').isVisible(),true);assert.equal(await p.locator('#medal-gallery article').first().evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(0, 0, 0)');assert.equal(await p.locator('#medal-gallery article').first().evaluate(el=>getComputedStyle(el).color),'rgb(255, 255, 255)');let d=await p.evaluate(()=>({w:innerWidth,s:document.documentElement.scrollWidth}));assert.ok(d.s<=d.w+1,JSON.stringify(d));assert.equal(await p.locator('#achievement-bar').getAttribute('aria-label'),'Experiência para o próximo nível');assert.deepEqual(errors,[]);
 }finally{await c.close()}});
}finally{await browser.close();server.close()}
console.log('RESULT '+passed+' passed / '+failures+' failed');
if(failures)process.exitCode=1;
