const STORES=['diaries','tarot_readings','people','natal_interpretations','transit_analyses','decision_advices','app_settings'];
export function validateBackup(data){
 if(!data||typeof data!=='object'||!Number.isFinite(Number(data.schema_version)))throw new Error('無法辨識的備份檔');
 for(const s of STORES)if(data[s]!==undefined&&!Array.isArray(data[s]))throw new Error(s+' 資料格式錯誤');
 for(const s of STORES)for(const [i,row] of (data[s]||[]).entries())if(!row||typeof row!=='object'||Array.isArray(row))throw new Error(s+' 第 '+(i+1)+' 筆資料格式錯誤');
 return STORES.reduce((n,s)=>n+(Array.isArray(data[s])?data[s].length:0),0);
}
export function backupStats(incoming,current){
 const perStore={};let incomingCount=0,updateCount=0,newCount=0;
 for(const store of STORES){
  const rows=incoming?.[store]||[],existing=current?.[store]||[],ids=new Set(existing.map(x=>x.id).filter(Boolean)),dates=new Set(existing.map(x=>x.diary_date).filter(Boolean));
  const updates=rows.filter(x=>(x.id&&ids.has(x.id))||(store==='diaries'&&x.diary_date&&dates.has(x.diary_date))).length;
  perStore[store]={incoming:rows.length,updates,new:rows.length-updates};incomingCount+=rows.length;updateCount+=updates;newCount+=rows.length-updates;
 }
 return {perStore,incomingCount,updateCount,newCount};
}
function dedupeKey(store,row){
 if(store==='diaries')return row.diary_date?'date:'+row.diary_date:'id:'+row.id;
 if(store==='tarot_readings')return 'tarot:'+[row.reading_date,(row.cards||[]).map(c=>c.id+':'+c.orientation).join(','),row.question||''].join('|');
 if(store==='people')return row.birth_date?'person:'+[(row.birth_date||''),(row.birth_time||''),(row.latitude??''),(row.longitude??'')].join('|'):'id:'+row.id;
 if(store==='app_settings')return 'setting:'+row.setting_key;
 return 'id:'+row.id;
}
export function dedupeBackup(incoming,current){
 const out={schema_version:2,exported_at:incoming.exported_at||new Date().toISOString()};
 for(const store of STORES){
  const base=current?.[store]||[],byKey=new Map(),byId=new Map();
  for(const row of base){byKey.set(dedupeKey(store,row),row);if(row.id)byId.set(row.id,row);}
  const written=new Map();
  for(const row of incoming?.[store]||[]){
   const existing=(row.id&&byId.get(row.id))||byKey.get(dedupeKey(store,row))||written.get(dedupeKey(store,row));
   const next=existing?{...existing,...row,id:existing.id||row.id}:{...row};
   written.set(dedupeKey(store,row),next);
  }
  out[store]=[...written.values()];
 }
 return out;
}
function csvEscape(value){const s=String(value??'');return /[",\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;}
export function backupToCSV(data){
 const rows=[['store','id','record_json']];
 for(const store of STORES)for(const record of data[store]||[])rows.push([store,record.id||'',JSON.stringify(record)]);
 return '\uFEFF'+rows.map(row=>row.map(csvEscape).join(',')).join('\r\n');
}
export function parseBackupCSV(text){
 text=String(text).replace(/^\uFEFF/,'');
 const rows=[];let row=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'&&text[i+1]==='"'){cell+='"';i++;}else if(c==='"')quoted=false;else cell+=c;}else if(c==='"')quoted=true;else if(c===','){row.push(cell);cell='';}else if(c==='\n'){row.push(cell);rows.push(row);row=[];cell='';}else if(c!=='\r')cell+=c;}
 if(cell.length||row.length){row.push(cell);rows.push(row);}
 if(rows.length<2||rows[0][0]!=='store'||rows[0][2]!=='record_json')throw new Error('CSV 欄位格式不正確，請使用共時日誌匯出的 CSV。');
 const out={schema_version:2,exported_at:new Date().toISOString()};for(const store of STORES)out[store]=[];
 for(const cells of rows.slice(1)){if(!cells[0])continue;if(!STORES.includes(cells[0]))throw new Error('CSV 含有未知資料類型：'+cells[0]);let record;try{record=JSON.parse(cells[2]);}catch{throw new Error('CSV 的 '+cells[0]+' 資料列無法解析。');}if(!record||typeof record!=='object'||Array.isArray(record))throw new Error('CSV 資料列格式錯誤。');out[cells[0]].push(record);}
 validateBackup(out);return out;
}
export function downloadJSON(data,name='synchronicity-journal-backup.json'){const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);}
export function downloadCSV(data,name='synchronicity-journal-backup.csv'){const blob=new Blob([backupToCSV(data)],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);}
