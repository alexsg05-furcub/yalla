import type { Lexeme } from './content'
import { db } from './store'
let player:HTMLAudioElement|undefined
let objectUrl:string|undefined
let endPlayback:(()=>void)|undefined
let generation=0
export const voice=()=> window.speechSynthesis?.getVoices().find(v=>/^ar([-_]|$)/i.test(v.lang)&&v.localService)
export const canPlay=(item:Lexeme)=>Boolean(item.media?.audio || (item.variant==='Fusha'&&voice()))
export function stopAudio() {
 generation++
 player?.pause()
 player=undefined
 if(objectUrl)URL.revokeObjectURL(objectUrl)
 objectUrl=undefined
 window.speechSynthesis?.cancel()
 endPlayback?.();endPlayback=undefined
}
export async function resolveAsset(source:string|undefined) {
 if(!source?.startsWith('asset:'))return source
 const entry=await db.assets.get(source.slice(6))
 return entry ? URL.createObjectURL(entry.blob) : undefined
}
export async function play(item:Lexeme,rate=1, volume=1, loop=false):Promise<boolean> {
 stopAudio()
 const requested=generation
 if(item.media?.audio) {
  const source=await resolveAsset(item.media.audio)
  if(!source)return false
  if(requested!==generation){if(source.startsWith('blob:'))URL.revokeObjectURL(source);return false}
  if(source.startsWith('blob:'))objectUrl=source
  player=new Audio(source);player.playbackRate=rate;player.volume=volume;player.loop=loop
  try {
   const finished=new Promise<void>(resolve=>{endPlayback=resolve;player!.onended=resolve as () => void;player!.onerror=resolve as () => void})
   await player.play(); if(!loop)await finished
   return true
  } catch { if(requested===generation)stopAudio();return false }
 }
 const installed=voice()
 if(!installed||item.variant!=='Fusha')return false
 const utterance=new SpeechSynthesisUtterance(item.arabic)
 utterance.voice=installed;utterance.lang=installed.lang;utterance.rate=rate;utterance.volume=volume
 return new Promise(resolve=>{
  endPlayback=()=>resolve(true);utterance.onend=()=>{endPlayback=undefined;resolve(true)};utterance.onerror=()=>{endPlayback=undefined;resolve(false)}
  window.speechSynthesis.speak(utterance)
 })
}
export function playRecording(blob:Blob) {
 stopAudio();objectUrl=URL.createObjectURL(blob);player=new Audio(objectUrl);return player.play()
}
