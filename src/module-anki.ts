import JSZip from 'jszip'
import initSqlJs from 'sql.js'
import wasm from 'sql.js/dist/sql-wasm.wasm?url'
import type { ImportPreview } from './transfer'

const schema=`
CREATE TABLE col(id integer primary key,crt integer not null,mod integer not null,scm integer not null,ver integer not null,dty integer not null,usn integer not null,ls integer not null,conf text not null,models text not null,decks text not null,dconf text not null,tags text not null);
CREATE TABLE notes(id integer primary key,guid text not null,mid integer not null,mod integer not null,usn integer not null,tags text not null,flds text not null,sfld integer not null,csum integer not null,flags integer not null,data text not null);
CREATE TABLE cards(id integer primary key,nid integer not null,did integer not null,ord integer not null,mod integer not null,usn integer not null,type integer not null,queue integer not null,due integer not null,ivl integer not null,factor integer not null,reps integer not null,lapses integer not null,left integer not null,odue integer not null,odid integer not null,flags integer not null,data text not null);
CREATE TABLE revlog(id integer primary key,cid integer not null,usn integer not null,ease integer not null,ivl integer not null,lastIvl integer not null,factor integer not null,time integer not null,type integer not null);
CREATE TABLE graves(usn integer not null,oid integer not null,type integer not null);
CREATE INDEX ix_cards_nid ON cards(nid);
CREATE INDEX ix_notes_csum ON notes(csum);
CREATE INDEX ix_cards_sched ON cards(did,queue,due);
`
const modelId=1881967019
const templates=[
 {name:'Reconocimiento',qfmt:'<div class="ar" dir="rtl">{{Árabe}}</div>',afmt:'{{FrontSide}}<hr id=answer>{{Español}}<br>{{Nota}}<br>{{Audio}}'},
 {name:'Producción',qfmt:'{{Español}}',afmt:'{{FrontSide}}<hr id=answer><div class="ar" dir="rtl">{{Árabe}}</div>{{Nota}}<br>{{Audio}}'},
 {name:'Escucha',qfmt:'{{#Audio}}{{Audio}}{{/Audio}}',afmt:'{{FrontSide}}<hr id=answer><div class="ar" dir="rtl">{{Árabe}}</div>{{Español}}<br>{{Nota}}'}
]
export async function exportModuleAnki(module:ImportPreview) {
 const sql=await initSqlJs({locateFile:()=>wasm}),database=new sql.Database(),zip=new JSZip()
 const now=Date.now(),seconds=Math.floor(now/1000),deckId=now
 const deck=(id:number,name:string)=>({id,name,mod:seconds,usn:-1,conf:1,desc:'',dyn:0,collapsed:false,extendNew:0,extendRev:0,lrnToday:[0,0],newToday:[0,0],revToday:[0,0],timeToday:[0,0]})
 const model={id:String(modelId),name:'YALLA · módulo',type:0,mod:seconds,usn:-1,sortf:0,did:deckId,tags:[],vers:[],latexPre:'',latexPost:'',
  css:'.card{font-family:sans-serif;font-size:20px;text-align:center}.ar{font-size:32px}',
  flds:['Árabe','Español','Nota','Audio'].map((name,ord)=>({name,ord,rtl:ord===0,font:'Arial',size:20,sticky:false,media:[]})),
  tmpls:templates.map((template,ord)=>({...template,ord,bafmt:'',bqfmt:'',bfont:'',bsize:0,did:null})),req:[[0,'all',[0]],[1,'all',[1]],[2,'all',[3]]]}
 const options={id:1,name:'Default',mod:0,usn:0,maxTaken:60,autoplay:true,timer:0,replayq:true,new:{delays:[1,10],ints:[1,4,7],initialFactor:2500,order:1,perDay:20,bury:true},rev:{perDay:200,ease4:1.3,fuzz:.05,minSpace:1,ivlFct:1,maxIvl:36500,bury:true,hardFactor:1.2},lapse:{delays:[10],mult:0,minInt:1,leechFails:8,leechAction:0}}
 let id=now,position=1
 try{
  database.run(schema)
  database.run('INSERT INTO col VALUES (1,?,?,?,?,?,?,?,?,?,?,?,?)',[seconds,now,now,11,0,0,0,JSON.stringify({activeDecks:[deckId],curDeck:deckId,curModel:String(modelId),nextPos:module.rows.length*3+1}),JSON.stringify({[modelId]:model}),JSON.stringify({1:deck(1,'Default'),[deckId]:deck(deckId,'YALLA · '+module.deck.replaceAll('::',' — '))}),JSON.stringify({1:options}),'{}'])
  for(const row of module.rows){
   const nid=++id,hash=new Uint8Array(await crypto.subtle.digest('SHA-1',new TextEncoder().encode(row.arabic+'\x1f'+row.spanish)))
   const guid=Array.from(hash.slice(0,7),v=>v.toString(16).padStart(2,'0')).join('')
   const csum=new DataView(await crypto.subtle.digest('SHA-1',new TextEncoder().encode(row.arabic))).getUint32(0)
   database.run('INSERT INTO notes VALUES (?,?,?,?,?,?,?,?,?,?,?)',[nid,guid,modelId,seconds,-1,' yalla_modulo ',[row.arabic,row.spanish,row.note,row.audio?'[sound:'+row.audio+']':''].map(v=>v.replaceAll('\x1f',' ')).join('\x1f'),row.arabic,csum,0,''])
   for(let ord=0;ord<(row.audio?3:2);ord++){
    database.run('INSERT INTO cards VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',[++id,nid,deckId,ord,seconds,-1,0,0,position++,0,0,0,0,0,0,0,0,''])
   }
  }
  zip.file('collection.anki2',database.export())
 }finally{database.close()}
 const media:Record<string,string>={}
 for(const [name,blob] of module.assets){const key=String(Object.keys(media).length);media[key]=name;zip.file(key,await blob.arrayBuffer())}
 zip.file('media',JSON.stringify(media))
 const blob=await zip.generateAsync({type:'blob',compression:'DEFLATE'}),url=URL.createObjectURL(blob)
 const link=document.createElement('a');link.href=url;link.download='YALLA-'+module.deck.replace(/[^\p{L}\p{N} _-]/gu,'')+'.apkg';link.click()
 setTimeout(()=>URL.revokeObjectURL(url),1000)
}
