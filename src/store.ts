import Dexie, { type Table } from 'dexie'
import { createEmptyCard, fsrs, Rating, type Card, type ReviewLog } from 'ts-fsrs'
import { letterLexemes, lexicon, type Lexeme } from './content'

export type Skill = 'Vocabulario' | 'Producción' | 'Escucha' | 'Lectura' | 'Gramática' | 'Escritura' | 'Conversación' | 'Pronunciación'
export const skills: Skill[] = ['Vocabulario','Producción','Escucha','Lectura','Gramática','Escritura','Conversación','Pronunciación']
export type Track = 'recognition' | 'production' | 'listening'
export interface Flashcard { id:string; itemId:string; track:Track; created:number; suspended:boolean; state:Card }
export interface Review { id?:number; cardId:string; at:number; log:ReviewLog }
export interface Attempt { id?:number; itemId:string; exerciseId:string; at:number; correct:boolean|null; skill:Skill; seconds:number }
export interface Recording { id?:number; itemId:string; at:number; blob:Blob }
export interface Download { id:string; at:number }
export interface Settings {
 goal:number; retention:number; newDaily:number; theme:'dark'|'light'; translit:'always'|'ask'|'never';
 level:Lexeme['level']; focus:'mixed'|'Levantino'|'Fusha'; gamification:boolean; muted:boolean; large:boolean;
 autoplay:boolean; vibration:boolean; onboarded:boolean;
}
export const defaults: Settings = { goal:15, retention:.9, newDaily:20, theme:'dark', translit:'always', level:'A0',focus:'mixed',gamification:true,muted:false,large:false,autoplay:false,vibration:false,onboarded:false }
class YallaDB extends Dexie {
 custom!:Table<Lexeme,string>; cards!:Table<Flashcard,string>; reviews!:Table<Review,number>; attempts!:Table<Attempt,number>
 favorites!:Table<{id:string},string>; downloads!:Table<Download,string>; recordings!:Table<Recording,number>
 prefs!:Table<{id:string;value:Settings},string>; assets!:Table<{id:string;blob:Blob},string>
 cloud!:Table<{id:'study';owner:string;revision:string},string>
 constructor() {
  super('yalla-local')
  this.version(1).stores({custom:'id,unit',cards:'id,itemId',reviews:'++id,cardId,at',attempts:'++id,itemId,at',favorites:'id',downloads:'id',recordings:'++id,itemId',prefs:'id'})
  this.version(2).stores({assets:'id'})
  this.version(3).stores({cloud:'id'})
 }
}
export const db = new YallaDB()
export const getSettings = async () => ({ ...defaults, ...(await db.prefs.get('settings'))?.value })
export async function saveSettings(patch:Partial<Settings>) {
 await db.transaction('rw',db.prefs,async () => db.prefs.put({id:'settings',value:{...await getSettings(),...patch}}))
}
export const cardId = (id:string, track:Track = 'recognition') => id+'::'+track
export function newCard(id:string,track:Track='recognition',now=new Date()): Flashcard {
 return {id:cardId(id,track),itemId:id,track,created:+now,suspended:false,state:createEmptyCard(now)}
}
export async function addCard(id:string,track:Track='recognition') {
 return db.transaction('rw',db.cards,async()=>{if (!await db.cards.get(cardId(id,track))) await db.cards.add(newCard(id,track))})
}
export function schedule(card:Card,rating:Exclude<Rating,typeof Rating.Manual>,retention:number,now=new Date()) {
 return fsrs({request_retention:retention,enable_fuzz:false}).next(card,now,rating)
}
export async function rateCard(itemId:string,track:Track,rating:Exclude<Rating,typeof Rating.Manual>,retention:number,now=new Date()) {
 await db.transaction('rw',db.cards,db.reviews,async()=>{
  const card = await db.cards.get(cardId(itemId,track)) ?? newCard(itemId,track,now)
  if(card.suspended) return
  const {card: state,log}=schedule(card.state,rating,retention,now)
  await db.cards.put({...card,state})
  await db.reviews.add({cardId:card.id,at:+now,log})
 })
}
export const normalize = (s:string) => s.normalize('NFC').toLowerCase().replace(/[\u064b-\u0652\u0670ـ¿?¡!.,،؛؟]/g,'').replace(/\s+/g,' ').trim()
export const duplicateKey = (item:Lexeme) => [normalize(item.arabic),normalize(item.spanish),item.variant].join('::')
export async function toggleFavorite(id:string) {
 await db.transaction('rw',db.favorites,async()=>{if (await db.favorites.get(id)) await db.favorites.delete(id); else await db.favorites.put({id})})
}
export async function allItems() { return [...lexicon,...letterLexemes,...await db.custom.toArray()] }
export const dayStart = (date = new Date()) => +new Date(date.getFullYear(), date.getMonth(),date.getDate())
export const isDue = (card:Flashcard,now=Date.now()) => !card.suspended && +card.state.due<=now
export function reviewQueue(cards:Flashcard[], reviews:Review[], settings:Settings, now=Date.now()) {
 const newStudied = new Set(reviews.filter(r=>r.at>=dayStart(new Date(now))&&r.log.state===0).map(r=>r.cardId))
 const limit=Math.max(0,settings.newDaily-newStudied.size)
 const due=cards.filter(c=>isDue(c,now)).sort((a,b)=>+a.state.due-+b.state.due)
 return [...due.filter(c=>c.state.reps>0),...due.filter(c=>c.state.reps===0).slice(0,limit)]
}
export async function resetCard(id:string) {
 await db.transaction('rw',db.cards,db.reviews,async()=>{ const card=await db.cards.get(id); if(!card)return; await db.cards.put({...card,state:createEmptyCard(),suspended:false}); await db.reviews.where('cardId').equals(id).delete() })
}
