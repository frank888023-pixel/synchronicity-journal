import * as local from './storage.js';
import {supabase} from './supabase.js';
const tables={diaries:'diaries',tarot_readings:'tarot_readings',people:'people',natal_interpretations:'natal_interpretations',transit_analyses:'transit_analyses',decision_advices:'decision_advices',app_settings:'app_settings'};
function cloudRow(store,row,userId){
 if(store==='diaries')return {id:row.id,user_id:userId,diary_date:row.diary_date,mood:row.mood,life_log:row.life_log||'',moon_phase:row.moon_phase||null,moon_sign:row.moon_sign||null};
 if(store==='tarot_readings')return {id:row.id,user_id:userId,reading_date:row.reading_date,draw_mode:row.draw_mode,spread_type:row.spread_type,question:row.question||'',cards:row.cards||[],intuition:row.intuition||'',interpretation:row.interpretation||{},reflection:row.reflection||'',share_tone:row.share_tone||'',moon_phase:row.moon_phase||null,moon_sign:row.moon_sign||null,created_at:row.created_at||new Date().toISOString()};
 if(store==='people')return {...row,birth_date:row.birth_date||null,birth_time:row.birth_time||null,latitude:row.latitude===''||row.latitude===undefined?null:Number(row.latitude),longitude:row.longitude===''||row.longitude===undefined?null:Number(row.longitude),user_id:userId};
 if(store==='natal_interpretations')return {id:row.id,user_id:userId,person_id:row.person_id,payload:row.payload||row};
 if(store==='transit_analyses')return {id:row.id,user_id:userId,person_id:row.person_id,analysis_date:row.analysis_date,payload:row.payload||row};
 if(store==='decision_advices')return {id:row.id,user_id:userId,person_id:row.person_id,title:row.title,start_date:row.start_date,end_date:row.end_date,options:row.options||[],payload:row.payload||row};
 if(store==='app_settings')return {id:row.id,user_id:userId,setting_key:row.setting_key,payload:row.payload||{}};
 return row;
}
function fromCloud(store,row){if(!row)return row;if(store==='natal_interpretations'||store==='transit_analyses'||store==='decision_advices'||store==='app_settings')return {...row,...(row.payload||{})};return row;}
export async function getAll(store,{mode='guest',user=null}={}){if(mode==='guest')return local.all(store);if(!supabase||!user)throw new Error('雲端帳號尚未準備完成');const {data,error}=await supabase.from(tables[store]).select('*').eq('user_id',user.id);if(error)throw error;return (data||[]).map(r=>fromCloud(store,r));}
export async function save(store,row,{mode='guest',user=null}={}){if(mode==='guest')return local.put(store,row);if(!supabase||!user)throw new Error('雲端帳號尚未準備完成');const payload=cloudRow(store,row,user.id);const conflict=store==='diaries'?'user_id,diary_date':store==='app_settings'?'user_id,setting_key':'id';const {error}=await supabase.from(tables[store]).upsert(payload,{onConflict:conflict});if(error)throw error;return true;}
export async function remove(store,id,{mode='guest',user=null}={}){if(mode==='guest')return local.remove(store,id);if(!supabase||!user)throw new Error('雲端帳號尚未準備完成');const {error}=await supabase.from(tables[store]).delete().eq('id',id).eq('user_id',user.id);if(error)throw error;return true;}
export {tables};
