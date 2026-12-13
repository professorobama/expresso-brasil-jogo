'use strict';
// Catálogo e prévias são ilustrativos; preços, níveis e capacidades vêm do catálogo original.
const garageSpecs=[
 {description:'Ideal para começar e fazer viagens curtas.',comfort:'Poltronas convencionais',columns:4},
 {description:'Mais conforto para viagens rodoviárias.',comfort:'Poltronas executivas',columns:4},
 {description:'Poltronas mais reclináveis para viagens longas.',comfort:'Poltronas semi-leito',columns:4},
 {description:'Mais espaço para descansar durante a viagem.',comfort:'Poltronas leito',columns:3},
 {description:'Configuração de maior conforto individual.',comfort:'Poltronas leito-cama',columns:2},
 {description:'Ônibus de dois andares para transportar mais passageiros.',comfort:'Dois pisos de passageiros',columns:4}
];
let garageDraft=null,garageSignature='';
const validPaint=c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c);
const validSeatConfig=c=>['standard','comfort','premium'].includes(c);
const previewCapacity=(i,c)=>Math.max(12,models[i][1]-(c==='comfort'?6:c==='premium'?12:0));
function busSVG(i,paint=s.paint[i]||models[i][4]){
 const a=models[i],c=validPaint(paint)?paint:a[4],two=i===5,y=two?15:38,height=two?61:38;
 const windows=Array.from({length:two?2:1},(_,j)=>Array.from({length:i===4?5:8},(_,k)=>{let n=i===4?5:8,w=150/n;return '<rect x="'+(19+k*w).toFixed(1)+'" y="'+(y+7+j*23)+'" width="'+(w-4).toFixed(1)+'" height="16" rx="3" fill="#b9e7ff"/>'}).join('')).join('');
 return '<svg viewBox="0 0 220 102" role="img" aria-label="Ilustração do ônibus '+a[0]+'"><rect width="220" height="102" rx="10" fill="#bcd7e9"/><rect y="79" width="220" height="23" fill="#8b9fae"/><ellipse cx="110" cy="84" rx="100" ry="7" fill="#617989"/><rect class="bus-body" x="9" y="'+y+'" width="202" height="'+height+'" rx="10" fill="'+c+'" stroke="#142638" stroke-width="1.5"/><path d="M12 67Q110 78 208 59V68Q110 88 12 74Z" fill="#ffe09a"/>'+windows+'<rect x="179" y="'+(y+7)+'" width="24" height="'+(two?39:16)+'" rx="4" fill="#27465f"/><rect x="183" y="'+(y+11)+'" width="16" height="'+(two?30:9)+'" rx="2" fill="#aed8ec"/><rect x="173" y="56" width="5" height="16" fill="#e4edf3"/><rect x="12" y="58" width="5" height="8" rx="2" fill="#d33e3e"/><rect x="203" y="65" width="7" height="5" rx="2" fill="#fff2be"/><circle cx="44" cy="78" r="12" fill="#142638"/><circle cx="44" cy="78" r="6" fill="#aebdca"/><circle cx="176" cy="78" r="12" fill="#142638"/><circle cx="176" cy="78" r="6" fill="#aebdca"/>'+(two?'<circle cx="149" cy="78" r="10" fill="#142638"/><circle cx="149" cy="78" r="5" fill="#aebdca"/>':'')+'<text x="100" y="63" font-size="9" font-weight="bold" text-anchor="middle" fill="#142638">EXPRESSO BRASIL</text></svg>'
}
function garageStatus(i){
 const a=models[i],owned=s.owned.includes(i);
 if(busyBus(i)){const j=s.jobs.find(j=>j.vehicleId===i);return {key:'busy',text:'Em viagem com '+j.driver,action:'Em viagem',disabled:true}}
 if(i===s.selected)return {key:'selected',text:phase==='drive'?'Em viagem com você':phase==='boarded'?'Embarque em andamento':'Selecionado para sua viagem',action:'✓ Em uso',disabled:true};
 if(!owned&&level()<a[3])return {key:'locked',text:'Bloqueado · nível '+a[3],action:'🔒 Nível '+a[3],disabled:true};
 if(phase!=='idle')return {key:'unavailable',text:owned?'Na garagem · aguarde sua viagem':'Compra após sua viagem',action:owned?'Selecionar':'Comprar '+money(a[2]),disabled:true};
 if(owned)return {key:'available',text:'Disponível na garagem',action:'Selecionar',disabled:false};
 if(s.money<a[2])return {key:'funds',text:'Saldo insuficiente',action:'Comprar '+money(a[2]),disabled:true};
 return {key:'purchase',text:'Disponível para compra',action:'Comprar '+money(a[2]),disabled:false}
}
function refreshGarageCards(force=false){
 if(sessionBlocked)return;const sig=JSON.stringify([s.owned,s.selected,s.paint,s.seats,s.jobs.map(j=>[j.vehicleId,j.driver]),level(),s.money,phase]);
 if(!force&&sig===garageSignature)return;garageSignature=sig;
 const focused=document.activeElement?.dataset?.i;
 $('fleet').innerHTML=models.map((a,i)=>{let st=garageStatus(i),spec=garageSpecs[i],owned=s.owned.includes(i);return '<article class="bus garage-card" data-model="'+i+'" data-status="'+st.key+'">'+busSVG(i)+'<div class="garage-card-info"><h3>'+a[0]+'</h3><span class="garage-status">'+escapeHTML(st.text)+'</span><p>'+spec.description+'</p><dl class="bus-spec"><div><dt>Capacidade atual</dt><dd>'+capacityFor(i)+' lugares</dd></div><div><dt>Capacidade padrão</dt><dd>'+a[1]+' lugares</dd></div><div><dt>Nível</dt><dd>'+a[3]+'</dd></div><div><dt>Andares</dt><dd>'+(i===5?2:1)+'</dd></div><div><dt>Categoria</dt><dd>'+spec.comfort+'</dd></div><div><dt>Preço</dt><dd>'+(a[2]===0?'Inicial / gratuito':money(a[2]))+'</dd></div></dl><button data-i="'+i+'" '+(st.disabled?'disabled':'')+'>'+st.action+'</button><small>'+(owned?'Na sua frota':'Ainda não adquirido')+'</small></div></article>'}).join('');
 if(focused!==undefined){const b=$('fleet').querySelector('[data-i="'+focused+'"]');if(b&&!b.disabled)b.focus({preventScroll:true})}
}
function garageDraftForSelected(){if(!garageDraft||garageDraft.id!==s.selected||phase!=='idle')garageDraft={id:s.selected,paint:color(),seats:s.seats[s.selected]||'standard'};return garageDraft}
function updateGarageControls(){
 if(sessionBlocked)return;const d=garageDraftForSelected(),can=phase==='idle'&&!busyBus(s.selected)&&s.owned.includes(s.selected);
 $('paint').disabled=!can;$('seatconfig').disabled=!can;$('applypaint').disabled=!can||s.money<100||d.paint===color();$('applyseat').disabled=!can||s.money<150||d.seats===(s.seats[s.selected]||'standard');
 $('reset-preview').disabled=!can||(d.paint===color()&&d.seats===(s.seats[s.selected]||'standard'));
 const note=!can?'Personalização disponível quando não houver viagem em andamento.':d.paint!==color()||d.seats!==(s.seats[s.selected]||'standard')?'Prévia não confirmada. Nenhum valor foi cobrado.':'Configuração atual salva.';
 if($('garage-preview-status').textContent!==note)$('garage-preview-status').textContent=note
}
function seatmap(){
 const d=garageDraftForSelected(),actual=capacity(),total=previewCapacity(s.selected,d.seats),cols=d.seats==='premium'?Math.min(3,garageSpecs[s.selected].columns):garageSpecs[s.selected].columns;
 const counts=s.selected===5?[Math.round(total*.2),total-Math.round(total*.2)]:[total];
 $('seatinfo').textContent=actual+' lugares · '+pass+' embarcados'+(s.selected===5?' · Dois andares':'')+(total!==actual?' · Prévia: '+total+' lugares':'');
 let n=0;$('seats').innerHTML=counts.map((count,floor)=>'<section class="seat-floor" aria-label="'+(counts.length===2?(floor===0?'Andar inferior':'Andar superior'):'Andar único')+'"><h4>'+(counts.length===2?(floor===0?'Andar inferior':'Andar superior'):'Andar único')+' · '+count+' lugares</h4><div class="seat-front">'+(floor===0?'Frente / motorista':'Frente / escada')+'</div><div class="seat-grid" style="--seat-cols:'+cols+'">'+Array.from({length:count},(_,k)=>{let num=++n,occupied=phase!=='idle'&&num<=pass,col=k%cols+1+(k%cols>=Math.ceil(cols/2)?1:0);return '<span class="seat '+(occupied?'occupied':'')+'" style="grid-column:'+col+'" aria-label="Assento '+num+', '+(occupied?'ocupado':'livre')+'">'+num+'</span>'}).join('')+'</div></section>').join('');
}
function renderGaragePreview(){const d=garageDraftForSelected();$('paint').value=d.paint;$('seatconfig').value=d.seats;$('garage-preview').innerHTML=busSVG(s.selected,d.paint);$('garage-selected-name').textContent=models[s.selected][0];$('garage-preview-capacity').textContent=previewCapacity(s.selected,d.seats)+' lugares na prévia';seatmap();updateGarageControls()}
function fleet(){refreshGarageCards();renderGaragePreview();$('busname').textContent=m()[0]+' · '+capacity()+' lugares';if(typeof updateTerminal==='function')updateTerminal()}
function garageApply(kind){
 if(!ensureSession()||phase!=='idle'||busyBus(s.selected))return;
 const d=garageDraftForSelected(),id=s.selected,paint=kind==='paint',value=paint?d.paint:d.seats,cost=paint?100:150,old=paint?color():(s.seats[id]||'standard');
 if(value===old||s.money<cost||!(paint?validPaint(value):validSeatConfig(value)))return;
 const b=s.branches.find(b=>branchRecord(b).buses.includes(id))||'São Paulo';s.money-=cost;s.costs+=cost;branchRecord(b).costs+=cost;(paint?s.paint:s.seats)[id]=value;save();company();fleet();hud();say(paint?'🎨 Pintura concluída!':'💺 Assentos configurados!')
}
$('paint').addEventListener('input',()=>{if(phase==='idle'&&validPaint($('paint').value)){garageDraftForSelected().paint=$('paint').value;renderGaragePreview()}});
$('seatconfig').addEventListener('change',()=>{if(phase==='idle'&&validSeatConfig($('seatconfig').value)){garageDraftForSelected().seats=$('seatconfig').value;renderGaragePreview()}});
$('reset-preview').onclick=()=>{if(phase==='idle'){garageDraft=null;renderGaragePreview()}};
$('applypaint').onclick=()=>garageApply('paint');$('applyseat').onclick=()=>garageApply('seats');
$('fleet').onclick=e=>{let b=e.target.closest('[data-i]');if(!b||b.disabled||!ensureSession()||phase!=='idle')return;let i=+b.dataset.i;if(!models[i]||garageStatus(i).disabled)return;if(!s.owned.includes(i)){if(!pay(models[i][2]))return;s.owned.push(i)}s.selected=i;garageDraft=null;save();company();fleet();hud()};
