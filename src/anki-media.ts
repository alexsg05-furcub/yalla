// MediaEntries from Anki's import_export.proto. Only the name and archive index
// are needed here. Unsupported wire types make the media import fail closed.
function protobufFields(data:Uint8Array):Array<[number,number|Uint8Array]> {
 const fields:Array<[number,number|Uint8Array]>=[]
 let offset=0
 const readInt=()=>{
  let value=0
  for(let factor=1;factor<=2**49;factor*=128){
   if(offset>=data.length)break
   const byte=data[offset++]
   value+=(byte&127)*factor
   if(byte<128)return value
  }
  throw Error('Varint Protobuf inválido.')
 }
 while(offset<data.length){
  const tag=readInt(),number=Math.floor(tag/8),type=tag%8
  if(type===0)fields.push([number,readInt()])
  else if(type===2){
   const length=readInt()
   if(length>data.length-offset)throw Error('Campo Protobuf truncado.')
   fields.push([number,data.subarray(offset,offset+length)])
   offset+=length
  }else if(type===1||type===5){
   offset+=type===1?8:4
   if(offset>data.length)throw Error('Campo Protobuf truncado.')
  }else throw Error('Tipo Protobuf incompatible.')
 }
 return fields
}
export function modernMediaMap(data:Uint8Array):Array<[string,string]> {
 const decoder=new TextDecoder('utf-8',{fatal:true})
 return protobufFields(data).filter(([number,field])=>number===1&&field instanceof Uint8Array).map(([,raw],index)=>{
  const fields=protobufFields(raw as Uint8Array)
  const name=fields.find(([n])=>n===1)?.[1]
  const legacy=fields.find(([n])=>n===255)?.[1]
  if(!(name instanceof Uint8Array))throw Error('Archivo multimedia sin nombre.')
  return [String(typeof legacy==='number'?legacy:index),decoder.decode(name)]
 })
}
