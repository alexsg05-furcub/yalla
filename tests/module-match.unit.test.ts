import { describe, expect, it } from 'vitest'
import { newDraft } from '../src/module-engine'
import { matchAudio, matchingNotes } from '../src/module-match'

describe('importación automática', () => {
 const audio = [{
  track: 1, duration: 8,
  words: [
   {text:'صباح', start:1, end:1.5},
   {text:'الخير', start:1.5, end:2},
   {text:'نديم', start:2, end:2.5},
   {text:'أهلا', start:5, end:5.6},
  ],
 }]

 it('encuentra la frase por contenido y respeta los límites de la palabra siguiente', () => {
  expect(matchAudio('صَبَاح الْخَيْر', audio)).toEqual({track:1, start:'0.92', end:'2'})
  expect(matchAudio('اهلاً', audio)).toEqual({track:1, start:'4.92', end:'5.72'})
 })

 it('deja sin audio frases ausentes o separadas por una pausa', () => {
  expect(matchAudio('مساء الخير', audio)).toBeUndefined()
  expect(matchAudio('نديم أهلا', audio)).toBeUndefined()
 })

 it('admite una errata en frases largas y prioriza el texto exacto', () => {
  const near = [{track:0, duration:3, words:[{text:'صباح الغير', start:1, end:2}]}]
  expect(matchAudio('صباح الخير', near)?.track).toBe(0)
  expect(matchAudio('صباح الخير', [...near, ...audio])?.track).toBe(1)
  expect(matchAudio('صباح الخير', [...near, {
   track:2, duration:3, words:[{text:'صباح الخور', start:1, end:2}],
  }])).toBeUndefined()
 })

 it('usa la pausa para corregir marcas desplazadas en una frase repetida', () => {
  expect(matchAudio('صباح الخير نديم \u200e٠\u200f', [{
   track:0, duration:40, clips:[{start:26.38,end:28.01}], words:[
    {text:'صباح',start:17.32,end:21.42},
    {text:'الخير',start:26.78,end:27.12},
    {text:'نديم',start:27.12,end:28},
   ],
  }])).toEqual({track:0,start:'26.38',end:'28.01'})
 })

 it('adjunta solo notas con una referencia textual a la ficha', () => {
  const row = newDraft(16, 'Ejercicio', 'صباح الخير', 'Good morning, Nadim.')
  const pages = [{
   page:13, kind:'Explicación', english:'', arabic:'', image:'',
   notes:['Good morning is a greeting.', 'Use this expression in the evening.'],
  }]
  expect(matchingNotes(row, pages)).toBe('Pág. 13: Good morning is a greeting.')
 })
})
