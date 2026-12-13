'use strict';
// Paisagens ilustrativas, independentes das regras de velocidade, consumo e rota.
const scenicRoutes=new Set([1,3,4,5,6]);
const landscapeNames={urban:'Rodovia urbana',rural:'Rodovia rural',mountain:'Rodovia serrana',terminal:'Rodoviária'};
function landscapeFor(r,progress){if(!r)return 'terminal';if(progress<18||progress>=82)return 'urban';const index=routes.findIndex(x=>x[0]===r[0]&&x[1]===r[1]);return scenicRoutes.has(index)&&progress>=38&&progress<70?'mountain':'rural'}
function currentLandscape(){return phase==='drive'?landscapeFor(trip,p):'terminal'}
function gradient(x,y,x2,y2,stops){let g=ctx.createLinearGradient(x,y,x2,y2);for(let [a,b] of stops)g.addColorStop(a,b);return g}
function building(x,y,w,h,night,index){rect(x,y-h,w,h,night?'#263c53':['#899fab','#b7b9ad','#788fa6'][index%3]);rect(x,y-h,w,5,night?'#3e566e':'#dbe0df');for(let row=0;row<Math.floor((h-12)/15);row++)for(let col=0;col<Math.floor((w-8)/14);col++)rect(x+5+col*14,y-h+10+row*15,7,8,night?(row+col+index)%3?'#35495d':'#f4d27b':'#c4e8f5')}
function roadTree(x,y,size,night){rect(x-size*.09,y-size*.65,size*.18,size*.65,night?'#4c403a':'#805f45');circle(x,y-size*.72,size*.36,night?'#21483f':'#347d50');circle(x-size*.19,y-size*.55,size*.24,night?'#284f47':'#529c58');circle(x+size*.22,y-size*.57,size*.24,night?'#284f47':'#3d8b53')}
function drawLandscape(kind,now,night,rain){
 rect(0,0,960,540,gradient(0,0,0,280,night?[[0,'#08152e'],[1,'#496582']]:rain?[[0,'#526679'],[1,'#b4c3c9']]:[[0,'#49a9e1'],[1,'#d4f0fa']]));
 if(night){for(let i=0;i<28;i++)circle((i*137+27)%960,30+(i*43)%160,i%4===0?2:1,'#e8efff');circle(800,70,31,'#f5eed5');circle(813,62,27,'#233957')}
 else if(!rain){circle(800,70,43,'#fff0ad');circle(800,70,32,'#ffdb70')}
 for(let i=0;i<5;i++){let x=((i*211+now*.006)%1160)-100,y=50+(i%3)*32,c=rain?'#7d929f':night?'#344b63':'#e8f6fa';circle(x,y,24,c);circle(x+28,y-8,30,c);circle(x+59,y+4,20,c);rect(x-4,y,64,18,c)}
 if(kind==='mountain'){poly([[0,265],[0,100],[130,35],[270,195],[400,78],[520,221],[690,46],[830,151],[960,65],[960,270]],night?'#344956':'#648f92');poly([[0,265],[0,189],[185,105],[330,246],[480,152],[620,256],[810,125],[960,211],[960,270]],night?'#263e40':'#487c68')}
 else poly([[0,270],[0,150],[110,95],[250,220],[390,130],[550,245],[700,140],[960,220],[960,300]],night?'#263e50':rain?'#729b92':'#86b9a0');
 rect(0,265,960,275,night?'#25483f':rain?'#568660':'#72b36d');
 if(kind==='urban'||kind==='terminal'){for(let i=0;i<11;i++){let x=i*91;if(x>360&&x<550)continue;building(x,265,64,55+(i*47)%135,night,i)}}
 if(kind==='rural'){for(let i=0;i<6;i++){let x=25+i*170;rect(x,231,64,34,night?'#526064':'#e4d6ae');poly([[x-5,231],[x+32,209],[x+69,231]],night?'#263a4a':'#a65c46')}}
 const road=rain?'#354858':night?'#303e50':'#4b5665';
 poly([[420,265],[540,265],[945,540],[15,540]],night?'#7b8c90':'#d5d8cb');poly([[430,265],[530,265],[930,540],[30,540]],road);
 if(rain)poly([[462,265],[484,265],[596,540],[420,540]],'#718a9a44');
 for(let i=0;i<15;i++){let z=(i/15+(reducedMotion()?0:scene)*.002)%1,u=z*z,y=265+275*u,w=50+400*u;for(let k of [-.33,.33])rect(480+w*k,y,2+8*u,3+18*u,night?'#ffe9a6':'#f9e9b5');
 for(let side of [-1,1]){let x=480+side*(w+30);if(kind==='urban'){rect(x,y-65*u,4+3*u,65*u,night?'#7b8c9b':'#4f6875');circle(x-side*7*u,y-65*u,2+5*u,night?'#ffe3a1':'#e5f1ef')}else roadTree(x,y,12+60*u,night)}}
 if(kind==='mountain'||kind==='rural'&&p>=55&&p<70){for(let side of [-1,1]){poly([[480+side*52,266],[480+side*57,266],[480+side*450,540],[480+side*434,540]],'#b5c5cc');for(let i=0;i<5;i++){let u=(i+1)/5,x=480+side*(52+393*u);rect(x,265+275*u-20*u,4+5*u,20*u,'#8ea4b3')}}}
}
function drawRoadSigns(night){let destination=trip[1],remaining=Math.ceil(trip[2]*(1-p/100));rect(738,224,7,64,'#a2b3bf');rect(911,224,7,64,'#a2b3bf');rr(718,195,224,64,8,'#edf5ed');rr(722,199,216,56,6,'#176b4b');label(tollDue?'PEDÁGIO':destination,830,223,17);label(tollDue?'PARE E PAGUE':remaining+' km  ↑',830,244,15);
 // Placas didáticas: o limite indicado acompanha a regra de velocidade existente.
 rect(163,229,6,60,'#a2b3bf');circle(166,217,25,'#e6e9e8');circle(166,217,22,'#c83e3e');circle(166,217,17,'#fff');label(String(weather===2?65:90),166,223,16,'#1b2b3a');
 if(tollDue){rr(360,285,240,75,8,'#e5bd68');label('PEDÁGIO',480,310,20,'#233');rect(360,335,240,9,'#f44')}
 else if(fuel<35||energy<35){rr(740,285,180,70,8,'#d9e6e9');label('POSTO / DESCANSO',830,310,13,'#234');rect(765,320,20,28,'#ef7759')}
}
