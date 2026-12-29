import {deck} from '../data/tarot.js';
export function drawCards(count,p=.35){const pool=[...deck],out=[];while(out.length<count&&pool.length){const i=Math.floor(Math.random()*pool.length),[c]=pool.splice(i,1);out.push({...c,orientation:Math.random()<p?'reversed':'upright'})}return out}
function questionTopic(question){
 if(/工作|職涯|職場|研究|求職|升遷|轉職|學業|考試/.test(question))return {label:'工作與目標',frames:['目前條件','主要阻礙','可行策略'],focus:'工作目標、執行條件與資源安排'};
 if(/感情|關係|伴侶|愛情|交往|婚姻/.test(question))return {label:'關係與情感',frames:['你的狀態','對方或外在因素','互動發展方向'],focus:'情感需求、互動模式與關係界線'};
 if(/金錢|財務|投資|收入|薪資/.test(question))return {label:'金錢與資源',frames:['目前資源','風險或限制','管理策略'],focus:'資源、成本、風險與可持續性'};
 return {label:'目前情況',frames:['核心情況','需要留意的因素','可採取的方向'],focus:'當前情況、尚未看清的因素與下一步'};
}
function positionContext(index,count,topic,question){
 if(count===1)return '作為這個問題的核心訊息，這張牌提醒你留意'+topic.focus+'。';
 if(count===2){const frames=/感情|關係|伴侶|愛情|交往|婚姻/.test(question)?['你目前的情感狀態','關係中的互動與回應']:['目前條件與狀態','下一步可採取的方向'];return '放在'+frames[index]+'這個面向，請對照'+topic.focus+'。';}
 if(count===3)return '放在'+topic.frames[index]+'這個面向，請對照'+topic.focus+'。';
 const choiceFrames=['選項 A 的可能結果','選項 A 的推進過程','目前共同狀態','選項 B 的推進過程','選項 B 的可能結果'];
 return '放在'+choiceFrames[index]+'這個面向，請留意它與另一條路徑的差異，不把單張牌當成確定預言。';
}
export function buildInterpretation(cards,question=''){
 const topic=questionTopic(question),entries=cards.map((c,i)=>{
  const orientation=c.orientation==='reversed'?'reversed':'upright',meaning=c.meanings?.[orientation]||c.keywords;
  return {card:c.name,orientation,body:meaning,context:positionContext(i,cards.length,topic,question),reminder:c.reminder,correspondence:c.correspondence||''};
 });
 const ending=cards.length===5?'把兩個選項的結果與過程分開比較，再回到目前的限制、資源與可逆性；牌面提供觀察角度，不替你做決定。':'把牌義與實際情況對照：哪些部分已經發生，哪些仍只是可能性？牌面提供的是反思角度，不是確定預言。';
 return {topic:topic.label,entries,ending};
}
