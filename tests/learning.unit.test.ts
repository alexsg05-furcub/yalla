import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { Rating } from 'ts-fsrs'
import { alphabet, lexicon } from '../src/content'
import { allowed, buildFeed, getChoices, grade } from '../src/engine'
import { addCard, cardId, db, defaults, isDue, newCard, normalize, rateCard, reviewQueue, schedule } from '../src/store'

afterEach(async () => {
 await db.transaction('rw',db.tables,()=>Promise.all(db.tables.map(table=>table.clear())))
})

describe('FSRS y persistencia',()=>{
 it('calcula fechas distintas por valoración y conserva las competencias',async()=>{
  const now=new Date('2026-01-10T12:00:00Z')
  const initial=newCard('hello','recognition',now)
  expect(+schedule(initial.state,Rating.Easy,.9,now).card.due).toBeGreaterThan(+schedule(initial.state,Rating.Again,.9,now).card.due)
  await Promise.all([addCard('hello'),addCard('hello')])
  await rateCard('hello','recognition',Rating.Good,.9,now)
  await rateCard('hello','production',Rating.Hard,.9,now)
  expect(await db.cards.count()).toBe(2)
  expect(await db.reviews.count()).toBe(2)
  db.close()
  await db.open()
  const recognition=await db.cards.get(cardId('hello'))
  expect(recognition?.state.reps).toBe(1)
  expect(recognition?.state.due).toBeInstanceOf(Date)
  expect(isDue(recognition!,+now)).toBe(false)
 })
 it('aplica el límite diario al historial de tarjetas nuevas y omite suspendidas',()=>{
  const now=new Date()
  const c1=newCard('a','recognition',now),c2=newCard('b','recognition',now)
  const rating=schedule(c1.state,Rating.Good,.9,now)
  expect(reviewQueue([c2],[{cardId:c1.id,log:rating.log,at:+now}],{...defaults,newDaily:1},+now)).toEqual([])
  expect(reviewQueue([{...c2,suspended:true}],[],defaults,+now)).toEqual([])
 })
})
describe('contenido y ejercicios',()=>{
 it('incluye las 28 letras y conserva los contrastes ortográficos relevantes',()=>{
  expect(new Set(alphabet.map(x=>x.letter)).size).toBe(28)
  expect(alphabet.find(x=>x.letter==='د')).toMatchObject({initial:'—',middle:'—',final:'ـد'})
  const item=lexicon.find(x=>x.id==='hello')!
  expect(grade('مرحبا',item)).toBe(true)
  expect(grade('مرهبا',item)).toBe(false)
  expect(normalize('س')).not.toBe(normalize('ص'))
 })
 it('evita opciones duplicadas y genera el feed inicial de forma determinista',()=>{
  const input={items:lexicon,settings:defaults,cards:[],attempts:[],favorites:new Set<string>(),mode:'Aprendizaje diario' as const}
  const activities=buildFeed(input)
  expect(activities[0].item.id).toBe('hello')
  expect(activities.every((x,i)=>i===0||activities[i-1].item.id!==x.item.id)).toBe(true)
  expect(buildFeed(input)).toEqual(activities)
  expect(allowed(lexicon.find(x=>x.id==='how')!)).not.toContain('dictation')
  const choices=getChoices(activities[0].item,lexicon)
  expect(new Set(choices).size).toBe(choices.length)
  expect(choices).toContain('Hola')
 })
})
