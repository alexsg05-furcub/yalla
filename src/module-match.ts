import type { Clip, Draft } from './module-engine'
import type { PageScan } from './module-ocr'

export interface TimedWord extends Clip { text: string }
export interface Transcript { track: number; duration: number; words: TimedWord[]; clips?: Clip[] }

function arabicWords(text: string) {
 return text.normalize('NFKC').replace(/[\p{M}ـ]/gu, '').replace(/[أإآٱ]/g, 'ا')
  .replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
  .match(/(?:(?=\p{Script=Arabic})\p{L})+/gu) ?? []
}

function oneEditApart(left: string, right: string) {
 if (left.length > right.length) [left, right] = [right, left]
 if (right.length - left.length > 1) return false
 let prefix = 0
 while (prefix < left.length && left[prefix] === right[prefix]) prefix++
 return left.slice(prefix + (left.length === right.length ? 1 : 0)) === right.slice(prefix + 1)
}

export function matchAudio(text: string, transcripts: Transcript[]) {
 const target = arabicWords(text).join('')
 if (!target) return
 let near: {text: string; range: {track: number; start: string; end: string}} | undefined
 let ambiguous = false
 for (const { track, duration, words, clips } of transcripts) {
  const spoken = words.flatMap(word => arabicWords(word.text).map(text => ({...word, text})))
  for (let first = 0; first < spoken.length; first++) {
   let candidate = ''
   let separated = false
   for (let last = first; last < spoken.length; last++) {
    const word = spoken[last]
    const gap = last > first ? word.start - spoken[last - 1].end : 0
    if (gap > 6) break
    if (gap > 0.8) separated = true
    if (separated && !clips?.length) break
    candidate += word.text
    if (candidate.length > target.length + 1) break
    const exact = candidate === target
    const close = target.length >= 8 && oneEditApart(target, candidate)
    if ((exact || (close && !separated)) && word.end > spoken[first].start) {
     const pauseClip = clips?.find(clip => word.end > clip.start && word.end <= clip.end + 0.2
      && spoken.slice(first, last + 1).filter(token =>
       Math.min(token.end, clip.end) - Math.max(token.start, clip.start) >= 0.06
      ).length >= Math.min(2, last - first + 1))
     if (separated && !pauseClip) continue
     const start = Math.max(pauseClip?.start ?? 0, Math.max(0, spoken[first].start - 0.08, spoken[first - 1]?.end ?? 0))
     const end = Math.min(pauseClip?.end ?? duration, duration, word.end + 0.12, spoken[last + 1]?.start ?? duration)
     if (end <= start) continue
     const range = {track, start: String(start), end: String(end)}
     if (exact) return range
     if (near && near.text !== candidate) ambiguous = true
     near ??= {text:candidate, range}
    }
    if (target.length < 8 && !target.startsWith(candidate)) break
   }
  }
 }
 return ambiguous ? undefined : near?.range
}

export function matchingNotes(row: Draft, pages: PageScan[]) {
 const arabic = arabicWords(row.arabic).join(' ')
 const glosses = [row.original, row.original.split(',')[0]]
  .map(text => text.toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim())
  .filter(text => text.length >= 4)
 return pages.flatMap(page => page.notes.flatMap((note, index) => {
  const noteArabic = ' ' + arabicWords(note + ' ' + (page.noteArabic?.[index] ?? '')).join(' ') + ' '
  const noteEnglish = ' ' + note.toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ') + ' '
  const matches = (arabic && noteArabic.includes(' ' + arabic + ' '))
   || glosses.some(gloss => noteEnglish.includes(' ' + gloss + ' '))
  return matches ? [`Pág. ${page.page}: ${note}`] : []
 })).join('\n')
}
