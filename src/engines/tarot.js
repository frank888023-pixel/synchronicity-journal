import {deck} from '../data/tarot.js';
import codex from '../data/tarot-codex.json';

const codexByName=new Map(codex.cards.map(card=>[card.name_zh,card]));
export function getCardData(card){
 const name=card?.name||card?.name_zh||'';
 return codexByName.get(name)||codex.cards.find(x=>x.id===card?.id)||null;
}
export function drawCards(count,p=.35){
 const pool=[...deck],out=[];
 while(out.length<count&&pool.length){
  const i=Math.floor(Math.random()*pool.length),[c]=pool.splice(i,1);
  out.push({...c,orientation:Math.random()<p?'reversed':'upright'});
 }
 return out;
}
function questionType(question=''){
 if(/感情|關係|伴侶|愛情|交往|婚姻|曖昧/.test(question))return 'relationship';
 if(/工作|職涯|職場|研究|求職|升遷|轉職|學業|考試|金錢|財務|投資|收入|薪資/.test(question))return 'work';
 if(/過去|以前|曾經|未來|接下來|之後|發展|時間線/.test(question))return 'timeline';
 return 'general';
}
function frameFor(question,options){
 if(options.drawMode==='physical'&&options.spread==='three'){
  const names={'past-present-future':'過去／現在／未來','situation-process-result':'現況／過程／結果','self-other-relationship':'我／對方／關係','situation-obstacle-advice':'現況／阻力／建議',custom:'自訂'};
  return {key:options.physicalFrame||'situation-process-result',name:names[options.physicalFrame]||'自訂'};
 }
 const type=questionType(question);
 if(type==='relationship')return {key:'self-other-relationship',name:'我／對方／關係'};
 if(type==='work')return {key:'situation-obstacle-advice',name:'現況／阻力／建議'};
 if(type==='timeline')return {key:'past-present-future',name:'過去／現在／未來'};
 return {key:'situation-process-result',name:'現況／過程／結果'};
}
function elementLine(card){
 if(card.arcana==='major')return card.correspondence?'這張大牌帶有'+card.correspondence+'的象徵，為整體主題添上一層背景。':'';
 const lines={火:'火元素談的是行動、熱情與衝勁。',水:'水元素談的是感受、情緒與流動。',風:'風元素談的是想法、溝通與判斷。',土:'土元素談的是現實、資源、身體與落地。'};
 return lines[card.element]||'';
}
function compact(parts){return parts.filter(x=>typeof x==='string'&&x.trim()).join(' ')}
// 組裝輸入僅限問題與抽出的牌面；不讀取直覺欄、心得、日記或回顧資料。
function cardNarrative(card,orientation,question,position,index,count,frameKey){
 const data=card[orientation],type=questionType(question),parts=[];
 parts.push(compact([data.meaning,data.core_feeling]));
 if(frameKey==='self-other-relationship'&&position==='我'){
  parts.push(data.perspective_sentences?.self,data.inner_state);
 }else if(frameKey==='self-other-relationship'&&position==='對方'){
  parts.push(data.transition_sentence,data.perspective_sentences?.other,data.relationship);
 }else{
  if(frameKey==='past-present-future'&&position==='過去')parts.push(data.inner_state);
  else if(frameKey==='past-present-future'&&position==='現在')parts.push(data.inner_state,data.outer_situation);
  else if(frameKey==='past-present-future'&&position==='未來')parts.push(data.transition_sentence,data.timing,data.action_advice);
  else if(frameKey==='situation-process-result'&&position==='現況')parts.push(data.inner_state,data.outer_situation);
  else if(frameKey==='situation-process-result'&&position==='過程')parts.push(data.transition_sentence,data.tension,data.blind_spot);
  else if(frameKey==='situation-process-result'&&position==='結果')parts.push(data.transition_sentence,data.timing,data.yes_no_tendency);
  else if(frameKey==='situation-obstacle-advice'&&position==='現況')parts.push(data.inner_state,data.outer_situation);
  else if(frameKey==='situation-obstacle-advice'&&position==='阻力')parts.push(data.transition_sentence,data.tension,data.blind_spot);
  else if(frameKey==='situation-obstacle-advice'&&position==='建議')parts.push(data.transition_sentence,data.action_advice,data.daily_reminder);
  else parts.push(data.inner_state,data.outer_situation,data.transition_sentence);
  if(!frameKey||frameKey==='custom'){
   if(type==='relationship')parts.push(data.relationship);
   else if(type==='work')parts.push(data.work_finance);
   else parts.push(data.action_advice);
  }
 }
 if(frameKey==='self-other-relationship'&&position==='關係')parts.push(data.transition_sentence,data.relationship,data.combinations);
 parts.push(data.closing_sentence);
 const element=elementLine(card);
 if(element)parts.push(element);
 if(index===count-1&&data.reflection_question)parts.push(data.reflection_question);
 return compact(parts);
}
export function buildInterpretation(cards,question='',options={}){
 const spread=options.spread||(cards.length===3?'three':cards.length===5?'choice':cards.length===2?'two':'one');
 const frame=cards.length===3?frameFor(question,{...options,spread}):null;
 const topic=questionType(question);
 const entries=cards.map((picked,index)=>{
  const card=getCardData(picked);
  const orientation=picked.orientation==='reversed'?'reversed':'upright';
  if(!card)return {card:picked.name||'未知牌卡',orientation,narrative:'找不到這張牌在 v2.0 牌義庫中的資料，請檢查牌卡名稱。'};
  const data=card[orientation];
  let position=picked.position||'';
  if(cards.length===3&&options.drawMode!=='physical'){
   const frames={'past-present-future':['過去','現在','未來'],'situation-process-result':['現況','過程','結果'],'self-other-relationship':['我','對方','關係'],'situation-obstacle-advice':['現況','阻力','建議']};
   position=frames[frame.key][index];
  }
  if(cards.length===3&&options.drawMode==='physical'&&!position){
   const frames={'past-present-future':['過去','現在','未來'],'situation-process-result':['現況','過程','結果'],'self-other-relationship':['我','對方','關係'],'situation-obstacle-advice':['現況','阻力','建議']};
   position=frames[frame.key]?.[index]||'';
  }
  const narrative=cardNarrative(data,orientation,question,position,index,cards.length,frame?.key||'');
  return {card:card.name_zh,orientation,position:options.drawMode==='physical'?position:'',narrative,body:narrative,context:'',reminder:data.daily_reminder,correspondence:card.correspondence||'',meaning:data.meaning,coreFeeling:data.core_feeling};
 });
 const frameName=frame?.name||'';
 const ending=cards.length===5
  ?'將兩條路徑的牌面放在一起比較，留意各自的條件、代價與可調整空間。'
  :cards.length===3&&frame?.key==='self-other-relationship'
   ?'把三張牌放在同一段互動裡理解，留意彼此視角與關係本身的差異。'
   :'把每張牌的訊息連起來看，留意哪些是當下條件、哪些仍有調整空間。';
 return {version:codex.meta.version,topic:topic==='relationship'?'關係與情感':topic==='work'?'工作與資源':topic==='timeline'?'發展脈絡':'整體情況',frame:frameName,entries,ending};
}
