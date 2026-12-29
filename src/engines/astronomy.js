import {natalChart,positions as enginePositions,moonPhase as engineMoonPhase,chartPoints} from '@zodiacs/engine';

const BODY_NAMES={Sun:'太陽',Moon:'月亮',Mercury:'水星',Venus:'金星',Mars:'火星',Jupiter:'木星',Saturn:'土星',Uranus:'天王星',Neptune:'海王星',Pluto:'冥王星','North Node':'北交點','South Node':'南交點',Chiron:'凱龍星',Ceres:'穀神星',Pallas:'智神星',Juno:'婚神星',Vesta:'灶神星'};
const POINT_NAMES={'Mean Node':'平均北交點','Mean South Node':'平均南交點','Black Moon Lilith':'黑月莉莉絲','True Black Moon Lilith':'真莉莉絲',Vertex:'宿命點','East Point':'東方點','Lot of Fortune':'福點','Lot of Spirit':'精神點','Lot of Eros':'愛欲點','Lot of Necessity':'必然點','Lot of Courage':'勇氣點','Lot of Victory':'勝利點','Lot of Nemesis':'宿命點'};
const NODE_NAMES=['北交點','南交點'];
export const SIGNS=['牡羊座','金牛座','雙子座','巨蟹座','獅子座','處女座','天秤座','天蠍座','射手座','摩羯座','水瓶座','雙魚座'];
const SIGN_SLUGS=['aries','taurus','gemini','cancer','leo','virgo','libra','scorpio','sagittarius','capricorn','aquarius','pisces'];
export const PLANETS=['太陽','月亮','水星','金星','火星','木星','土星','天王星','海王星','冥王星'];
const MAJOR_ASPECTS=[
 {name:'合相',angle:0,orb:7,strict:4,kind:'major'},
 {name:'六分相',angle:60,orb:5,strict:2,kind:'major'},
 {name:'四分相',angle:90,orb:6,strict:3,kind:'major'},
 {name:'三分相',angle:120,orb:5,strict:3,kind:'major'},
 {name:'對分相',angle:180,orb:5,strict:3,kind:'major'}
];
export const OPTIONAL_ASPECTS=[
 {name:'半六分相',angle:30,orb:1.5,kind:'minor'},
 {name:'半四分相',angle:45,orb:1.5,kind:'minor'},
 {name:'五分相',angle:72,orb:1.5,kind:'minor'},
 {name:'倍八分相',angle:135,orb:1.5,kind:'minor'},
 {name:'梅花相',angle:150,orb:1.5,kind:'quincunx'}
];
export const norm=d=>((d%360)+360)%360;
export function signOf(longitude){const n=norm(longitude),index=Math.floor(n/30);return {name:SIGNS[index],index,degree:n%30,slug:SIGN_SLUGS[index]};}
export function zonedDateTime(date,time='12:00',timeZone='Asia/Taipei'){
 const [y,m,d]=date.split('-').map(Number),[hh,mm]=time.split(':').map(Number),target=Date.UTC(y,m-1,d,hh,mm);
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(target)).reduce((a,p)=>(a[p.type]=p.value,a),{});
 const zoneAsUtc=Date.UTC(+parts.year,+parts.month-1,+parts.day,+parts.hour,+parts.minute);
 return new Date(target-(zoneAsUtc-target));
}
function mapBody(p){return {name:BODY_NAMES[p.body]||p.body,longitude:norm(p.lon),latitude:p.lat,retrograde:Boolean(p.retrograde),speed:p.speed,sign:signOf(p.lon)};}
export function positions(date,includeNodes=false){return enginePositions(date).map(mapBody).filter(p=>PLANETS.includes(p.name)||(includeNodes&&NODE_NAMES.includes(p.name)));}
function mapPoint(p){return {name:POINT_NAMES[p.point]||p.point,longitude:norm(p.lon),latitude:p.lat,retrograde:typeof p.speed==='number'&&p.speed<0,speed:p.speed,sign:signOf(p.lon)};}
const MINOR_KEYS={chiron:'Chiron',ceres:'Ceres',pallas:'Pallas',juno:'Juno',vesta:'Vesta'};
async function optionalMinorPositions(date,options){
 const names=Object.entries(MINOR_KEYS).filter(([key])=>options[key]).map(([,name])=>name);
 if(!names.length)return [];
 const mod=await import('@zodiacs/engine/minor-bodies'),specs={Chiron:mod.chiron,Ceres:mod.ceres,Pallas:mod.pallas,Juno:mod.juno,Vesta:mod.vesta};
 return names.map(name=>mapBody(mod.minorBodyPosition(specs[name],date)));
}
function optionalPoints(chart,options){
 const wanted=new Set();
 if(options.meanNodes){wanted.add('Mean Node');wanted.add('Mean South Node');}
 if(options.lilith)wanted.add('Black Moon Lilith');
 if(options.trueLilith)wanted.add('True Black Moon Lilith');
 if(options.vertex)wanted.add('Vertex');
 if(options.eastPoint)wanted.add('East Point');
 if(options.fortune)wanted.add('Lot of Fortune');
 return chartPoints(chart).points.filter(p=>wanted.has(p.point)).map(mapPoint);
}
export async function positionsWithOptional(date,options={}){
 const base=positions(date,Boolean(options.nodes));
 if(options.meanNodes||options.lilith||options.trueLilith){
  const chart=natalChart({utc:date,timeKnown:false});
  base.push(...optionalPoints(chart,options));
 }
 base.push(...await optionalMinorPositions(date,options));
 return base;
}
function angularDistance(a,b){const raw=Math.abs(norm(a)-norm(b));return Math.min(raw,360-raw);}
export function aspectBetween(a,b,extraOrb=0,options={}){
 const separation=angularDistance(a,b),strict=Boolean(options.strict),includeMinor=Boolean(options.includeMinor);
 const candidates=[...MAJOR_ASPECTS,...(includeMinor?OPTIONAL_ASPECTS:[])];
 let best=null;
 for(const aspect of candidates){
  const orb=Math.abs(separation-aspect.angle),allowed=aspect.kind==='minor'?aspect.orb:(strict?aspect.strict??aspect.orb:aspect.orb)+extraOrb;
  if(orb<=allowed+0.05&&(!best||orb<best.orb))best={name:aspect.name,angle:aspect.angle,orb:+orb.toFixed(2),separation:+separation.toFixed(2),kind:aspect.kind};
 }
 return best;
}
export function aspects(items,options={}){
 const out=[];
 for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){
  const bonus=(items[i].name==='太陽'||items[i].name==='月亮'||items[j].name==='太陽'||items[j].name==='月亮')?1.5:0;
  const hit=aspectBetween(items[i].longitude,items[j].longitude,bonus,options);
  if(hit)out.push({a:items[i].name,b:items[j].name,...hit});
 }
 return out.sort((a,b)=>a.orb-b.orb);
}
function detectYods(items){
 const quincunxes=[];
 for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){
  const hit=aspectBetween(items[i].longitude,items[j].longitude,0,{includeMinor:true});
  if(hit?.angle===150)quincunxes.push([items[i],items[j]]);
 }
 const yods=[];
 for(let apex=0;apex<items.length;apex++)for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){
  if(i===apex||j===apex)continue;
  const a=aspectBetween(items[apex].longitude,items[i].longitude,0,{includeMinor:true});
  const b=aspectBetween(items[apex].longitude,items[j].longitude,0,{includeMinor:true});
  const base=aspectBetween(items[i].longitude,items[j].longitude,0);
  if(a?.angle===150&&b?.angle===150&&base?.angle===60){
   const key=[items[apex].name,items[i].name,items[j].name].sort().join('|');
   if(!yods.some(x=>x.key===key))yods.push({key,apex:items[apex].name,base:[items[i].name,items[j].name],quincunxOrbs:[a.orb,b.orb],baseOrb:base.orb});
  }
 }
 return yods;
}
export function detectAspectPatterns(items){
 const hit=(a,b,angle)=>{const found=aspectBetween(a.longitude,b.longitude);return found?.angle===angle;};
 const patterns=[];
 for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++)for(let k=j+1;k<items.length;k++){
  const a=items[i],b=items[j],c=items[k];
  if(hit(a,b,120)&&hit(b,c,120)&&hit(c,a,120))patterns.push({type:'grand-trine',name:'大三角',members:[a.name,b.name,c.name],description:'三個星體之間形成三組三分相，相關功能較容易形成穩定流動。'});
  const triples=[[a,b,c],[a,c,b],[b,c,a]];
  for(const [x,y,apex] of triples)if(hit(x,y,180)&&hit(x,apex,90)&&hit(y,apex,90))patterns.push({type:'t-square',name:'T 三角',members:[x.name,y.name,apex.name],apex:apex.name,description:'兩端對分並共同與頂點形成四分相，壓力集中在頂點所代表的議題。'});
 }
 for(let a=0;a<items.length;a++)for(let b=a+1;b<items.length;b++)for(let c=b+1;c<items.length;c++)for(let d=c+1;d<items.length;d++){
  const q=[items[a],items[b],items[c],items[d]],oppositions=[];
  for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)if(hit(q[i],q[j],180))oppositions.push([i,j]);
  if(oppositions.length===2&&oppositions[0].every(x=>!oppositions[1].includes(x))){
   const squarePairs=[];for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)if(hit(q[i],q[j],90))squarePairs.push([i,j]);
   if(squarePairs.length===4)patterns.push({type:'grand-cross',name:'大十字',members:q.map(x=>x.name),description:'四個星體形成兩組對分與四組四分相，顯示多個領域需要持續協調。'});
  }
 }
 const unique=new Map();for(const p of patterns){const key=p.type+'|'+p.members.slice().sort().join('|');if(!unique.has(key))unique.set(key,p);}
 return [...unique.values()];
}
export function aspectMatrix(items,options={}){
 const names=items.map(x=>x.name);
 return {names,rows:items.map(a=>({name:a.name,cells:items.map(b=>a.name===b.name?null:aspectBetween(a.longitude,b.longitude,((a.name==='太陽'||a.name==='月亮'||b.name==='太陽'||b.name==='月亮')?1.5:0),options))}))};
}
export async function chartData(date,latitude,longitude,houseSystem='placidus',timeKnown=true,aspectOptions={}){
 const chart=natalChart({utc:date,latitude:latitude===null||latitude===undefined||latitude===''?undefined:Number(latitude),longitude:longitude===null||longitude===undefined||longitude===''?undefined:Number(longitude),houseSystem,timeKnown});
 const options=aspectOptions.optionalBodies||{};
 const ps=chart.bodies.filter(p=>PLANETS.includes(BODY_NAMES[p.body])||(options.nodes&&NODE_NAMES.includes(BODY_NAMES[p.body]))).map(mapBody);
 ps.push(...optionalPoints(chart,options),...await optionalMinorPositions(date,options));
 const angles=chart.angles?{ascendant:chart.angles.asc,midheaven:chart.angles.mc,...(options.dsc?{descendant:chart.angles.dsc}:{}),...(options.ic?{imumCoeli:chart.angles.ic}:{})}:null;
 const all=[...ps,...(angles?[{name:'上升',longitude:angles.ascendant},{name:'天頂',longitude:angles.midheaven},...(angles.descendant!==undefined?[{name:'下降',longitude:angles.descendant}]:[]),...(angles.imumCoeli!==undefined?[{name:'天底',longitude:angles.imumCoeli}]:[])]:[])];
 return {positions:ps,angles,houses:chart.houses?.cusps||null,aspects:aspects(all,aspectOptions),aspectMatrix:aspectMatrix(all,aspectOptions),patterns:detectAspectPatterns(all),yods:detectYods(all),ephemeris:chart.ephemeris?.name||'Astronomy Engine',flags:chart.flags||[],timeScale:chart.timeScale,aspectSettings:{strict:Boolean(aspectOptions.strict),includeMinor:Boolean(aspectOptions.includeMinor),optionalBodies:options}};
}
const PHASES={'New Moon':'新月','Waxing Crescent':'眉月','First Quarter':'上弦月','Waxing Gibbous':'盈凸月','Full Moon':'滿月','Waning Gibbous':'虧凸月','Last Quarter':'下弦月','Waning Crescent':'殘月'};
export function moonInfo(date){const m=engineMoonPhase(date),p=positions(date).find(x=>x.name==='月亮');return {phase:PHASES[m.name]||m.name,illumination:+(m.illumination*100).toFixed(1),moonSign:p?.sign.name||'',ephemeris:m.ephemeris};}
