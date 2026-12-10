export interface ScanLine { text:string; top:number; bottom:number; left:number }
export interface Clip {start:number; end:number}
export interface Draft {
 id:string; page:number; kind:string; arabic:string; original:string; translation:string; explanation:string;
 reviewed:boolean; track:number; start:string; end:string
}
export const newDraft=(page:number,kind='Manual',arabic='',original=''):Draft=>({
 id:crypto.randomUUID(),page,kind,arabic,original,translation:'',explanation:'',reviewed:false,track:-1,start:'',end:''
})
const script=/\p{Script=Arabic}/u
const alphabetic=/[A-Za-z]/
export function mergeRows(lines:ScanLine[]){
 const rows:ScanLine[][]=[]
 for(const line of [...lines].sort((a,b)=>a.top-b.top)){
  const row=rows.at(-1),first=row?.[0]
  if(first&&row&&Math.abs((line.top+line.bottom)-(first.top+first.bottom))<Math.max(8,(line.bottom-line.top)*.9))row.push(line)
  else rows.push([line])
 }
 return rows.map(row=>({text:row.sort((a,b)=>a.left-b.left).map(l=>l.text).join(' '),top:Math.min(...row.map(l=>l.top)),bottom:Math.max(...row.map(l=>l.bottom)),left:row[0].left}))
}
export function pairLines(english:ScanLine[],arabic:ScanLine[],page:number,kind:string) {
 const used=new Set<ScanLine>()
 const result:Draft[]=[]
 for(const line of mergeRows(english)){
  if(!alphabetic.test(line.text)||line.text.length<3||line.text.length>115||/more dli|livelingua|repeat after|to be completed|explanatory notes|listen to|following sentences|arabic numbers|^drills?$|^notes?\b|^(one|two|three|four|five|[mfp]|pl)\.?$/i.test(line.text))continue
  const y=(line.top+line.bottom)/2
  const match=arabic.filter(a=>!used.has(a)&&script.test(a.text))
    .map(a=>({a,distance:Math.abs((a.top+a.bottom)/2-y)}))
    .sort((a,b)=>a.distance-b.distance)[0]
  if(match&&match.distance<=Math.max(14,(line.bottom-line.top)*.95)){
   used.add(match.a)
   result.push(newDraft(page,kind,match.a.text,line.text))
  }
 }
 return result
}
export function detectClips(samples:Float32Array,rate:number):Clip[] {
 const frame=Math.round(rate*.025)
 const levels:number[]=[]
 for(let offset=0;offset<samples.length;offset+=frame){
  let sum=0
  const length=Math.min(frame,samples.length-offset)
  for(let i=0;i<length;i++)sum+=samples[offset+i]**2
  levels.push(Math.sqrt(sum/length))
 }
 const sorted=[...levels].sort((a,b)=>a-b)
 const floor=sorted[Math.floor(sorted.length*.25)]??0
 const high=sorted[Math.floor(sorted.length*.9)]??0
 const threshold=Math.max(.0012,Math.min(high*.24,floor*3.3))
 const result:Clip[]=[]
 let active=-1,last=-1
 const finish=()=>{
  if(last-active>=7)result.push({start:Math.max(0,active*frame/rate-.12),end:Math.min(samples.length/rate,(last+1)*frame/rate+.16)})
  active=-1
 }
 levels.forEach((value,i)=>{
  if(active>=0&&i-last>=18)finish()
  if(value>=threshold){if(active<0)active=i;last=i}
 })
 if(active>=0)finish()
 return result
}
export async function decodeAudio(file:File) {
 const context=new AudioContext({sampleRate:16000})
 try{return await context.decodeAudioData(await file.arrayBuffer())}
 finally{await context.close()}
}
export function clipWav(buffer:AudioBuffer,range:Clip) {
 if(!Number.isFinite(range.start)||!Number.isFinite(range.end)||range.start<0||range.end<=range.start||range.end>buffer.duration+.005)throw Error('Revisa el inicio y fin del recorte.')
 const start=Math.round(range.start*buffer.sampleRate),end=Math.min(buffer.length,Math.round(range.end*buffer.sampleRate)),length=end-start
 if(length<1)throw Error('El recorte de audio está vacío.')
 const data=new ArrayBuffer(44+length*2),view=new DataView(data)
 const chars=(n:number,s:string)=>Array.from(s).forEach((c,i)=>view.setUint8(n+i,c.charCodeAt(0)))
 chars(0,'RIFF');view.setUint32(4,data.byteLength-8,true);chars(8,'WAVE');chars(12,'fmt ')
 view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true)
 view.setUint32(24,buffer.sampleRate,true);view.setUint32(28,buffer.sampleRate*2,true)
 view.setUint16(32,2,true);view.setUint16(34,16,true);chars(36,'data');view.setUint32(40,length*2,true)
 const channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i))
 for(let i=0;i<length;i++){
  let sample=0
  for(const channel of channels)sample+=channel[start+i]/channels.length
  view.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,sample))*32767),true)
 }
 return new Blob([data],{type:'audio/wav'})
}
