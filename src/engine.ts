import { dialogues, type Lexeme } from './content'
import { isDue, normalize, type Attempt, type Flashcard, type Settings, type Skill, type Track } from './store'
export type Kind = 'flash'|'choice'|'reverse'|'listen'|'dictation'|'write'|'speak'|'dialogue'|'cloze'|'sentence'|'reading'|'visual'
export const kinds:Record<Kind,{name:string;skill:Skill;instruction:string}> = {
 flash:{name:'Flashcard',skill:'Vocabulario',instruction:'Intenta recordar qué significa esta expresión.'},
 choice:{name:'Selección múltiple',skill:'Vocabulario',instruction:'Selecciona el significado en español.'},
 reverse:{name:'Traducción activa',skill:'Producción',instruction:'Escribe esta expresión en árabe.'},
 listen:{name:'Comprensión auditiva',skill:'Escucha',instruction:'Escucha y elige el significado.'},
 dictation:{name:'Dictado',skill:'Escucha',instruction:'Escucha y escribe lo que oyes en árabe.'},
 write:{name:'Escritura',skill:'Escritura',instruction:'Traza la letra de derecha a izquierda.'},
 speak:{name:'Pronunciación',skill:'Pronunciación',instruction:'Escucha la referencia disponible y graba tu voz.'},
 dialogue:{name:'Conversación',skill:'Conversación',instruction:'Elige cómo responder.'},
 cloze:{name:'Gramática aplicada',skill:'Gramática',instruction:'Completa la expresión.'},
 sentence:{name:'Construcción de frases',skill:'Producción',instruction:'Ordena las palabras de derecha a izquierda.'},
 reading:{name:'Lectura',skill:'Lectura',instruction:'Lee la expresión y elige su significado.'},
 visual:{name:'Asociación visual',skill:'Vocabulario',instruction:'Selecciona la palabra que corresponde a la imagen.'}
}
export const modes = ['Aprendizaje diario','Repaso rápido','Conversación','Comprensión auditiva','Pronunciación','Vocabulario','Lectura','Gramática','Palabras difíciles','Errores frecuentes','Favoritos','Inmersión'] as const
export type Mode = typeof modes[number]
export interface Activity {id:string;item:Lexeme;kind:Kind;track?:Track}
export const makeActivity=(item:Lexeme,kind:Kind,track?:Track):Activity=>({item,kind,id:[item.id,kind,track].filter(Boolean).join(':'),track})
export function allowed(item:Lexeme):Kind[] {
 const types:Kind[]=['flash','choice','reverse','speak','reading']
 if(item.category==='Letra') types.push('write')
 if(item.media?.audio || item.variant==='Fusha') types.push('listen','dictation')
 if(item.media?.image) types.push('visual')
 if(dialogues[item.unit]) types.push('dialogue')
 if(item.arabic.trim().split(/\s+/).length>1) types.push('cloze','sentence')
 return types
}
export function getChoices(item:Lexeme,pool:Lexeme[],arabic=false) {
 const field = arabic ? 'arabic' : 'spanish'
 const others=pool.filter(x=>x.id!==item.id && ![item[field],...(item.alternatives??[])].some(v=>normalize(v)===normalize(x[field])))
 const score=(x:Lexeme)=>Number(x.unit===item.unit)*4+Number(x.category===item.category)*2+Number(x.level===item.level)
 const seen=new Set<string>()
 const wrong=others.sort((a,b)=>score(b)-score(a)).filter(x=>{const n=normalize(x[field]);if(seen.has(n))return false;seen.add(n);return true}).slice(0,3).map(x=>x[field])
 const position=[...item.id].reduce((sum,ch)=>sum+ch.charCodeAt(0),0)%(wrong.length+1)
 wrong.splice(position,0,item[field])
 return wrong
}
export function grade(answer:string,item:Lexeme) {
 return [item.arabic,...item.alternatives??[]].some(value=>normalize(answer)===normalize(value))
}
export function buildFeed({items,settings,cards,attempts,favorites,mode,unit,now=Date.now()}:{
 items:Lexeme[];settings:Settings;cards:Flashcard[];attempts:Attempt[];favorites:Set<string>;mode:Mode;unit?:string;now?:number
}):Activity[] {
 const levels=['A0','A1','A2','B1','B2','C1']
 const pool=items.filter(x=>unit ? x.unit===unit : (x.category!=='Letra'||settings.focus==='Fusha') && (x.unit.startsWith('deck:')||levels.indexOf(x.level)<=levels.indexOf(settings.level)) && (settings.focus==='mixed'||x.variant==='Compartida'||x.variant===settings.focus))
 const byId=new Map(items.map(x=>[x.id,x]))
 const seen=new Set<string>()
 const result:Activity[]=[]
 function push(item:Lexeme|undefined,kind:Kind,track?:Track) {
  if(!item||!allowed(item).includes(kind))return
  const activity=makeActivity(item,kind,track)
  if(seen.has(activity.id)||result.at(-1)?.item.id===item.id)return
  seen.add(activity.id);result.push(activity)
 }
 const due=cards.filter(c=>isDue(c,now))
 const errors=attempts.filter(a=>a.correct===false).sort((a,b)=>b.at-a.at)
 const specific:Partial<Record<Mode,Kind>>={'Conversación':'dialogue','Comprensión auditiva':'listen','Pronunciación':'speak','Vocabulario':'choice','Lectura':'reading','Gramática':'cloze','Inmersión':'listen'}
 if(mode==='Repaso rápido') due.forEach(c=>push(byId.get(c.itemId),'flash',c.track))
 else if(mode==='Favoritos') items.filter(x=>favorites.has(x.id)).forEach(x=>push(x,'flash'))
 else if(mode==='Errores frecuentes') errors.forEach(x=>push(byId.get(x.itemId),'reverse'))
 else if(mode==='Palabras difíciles') cards.filter(c=>c.state.lapses>0||c.state.difficulty>=7).forEach(c=>push(byId.get(c.itemId),'choice'))
 else if(specific[mode]) {
  const kind=specific[mode]!
  const modePool=kind==='dialogue'||mode==='Inmersión' ? [...pool,...items.filter(x=>!pool.includes(x)&&x.category!=='Letra')] : pool
  modePool.filter((x,i)=>kind!=='dialogue'||modePool.findIndex(y=>y.unit===x.unit)===i).forEach(x=>push(x,kind))
 } else {
  const practiced=new Set(attempts.map(a=>a.itemId))
  const fresh=[...pool].sort((a,b)=>Number(practiced.has(a.id))-Number(practiced.has(b.id)))
  const listening=pool.filter(x=>allowed(x).includes('listen')&&x.category!=='Letra')
  const grammar=pool.filter(x=>allowed(x).includes('cloze'))
  const mix=['due','new','listen','due','new','grammar','due','error','new','due']
  let d=0,n=0,l=0,g=0,e=0
  const pattern:Kind[] = ['flash','choice','flash','reverse','sentence','dialogue','dictation','speak','reading','cloze']
  for(let i=0;i<Math.max(30, pool.length*4);i++){
   const slot=mix[i%mix.length]
   if(slot==='due'&&!unit){const c=due[d++];if(c)push(byId.get(c.itemId),'flash',c.track)}
   if(slot==='new'){const item=fresh[n%Math.max(1,fresh.length)]; if(item){const kind=item.category==='Letra'?(n%2?'write':'flash'):pattern[n%pattern.length];push(item,allowed(item).includes(kind)?kind:'choice');n++}}
   if(slot==='listen')push(listening[l++],'listen')
   if(slot==='grammar')push(grammar[g++],'cloze')
   if(slot==='error'&&!unit){const a=errors[e++];if(a)push(byId.get(a.itemId),'reverse')}
  }
 }
 return result.slice(0,36)
}
