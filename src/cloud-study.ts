import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { db } from './store'
import { cloudStudySchema, readCloudStudy, restoreCloudStudy } from './transfer'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
export const supabase = url && key ? createClient(url,key) : undefined
const bucket = 'yalla-media'
const fileLimit = 50_000_000
const conflict = 'La copia en la nube cambió o pertenece a otro dispositivo. Carga esa copia antes de volver a guardar.'
const mediaSchema = z.array(z.object({id:z.string(),hash:z.string().regex(/^[a-f0-9]{64}$/),type:z.string()}))
const payloadSchema = z.object({
 study:cloudStudySchema,
 media:mediaSchema,
})

function supabaseClient() {
 if (!supabase) throw Error('Supabase todavía no está configurado.')
 return supabase
}

async function fileHash(blob: Blob) {
 const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))
 return Array.from(bytes,byte=>byte.toString(16).padStart(2,'0')).join('')
}

function linkedOwner(user: string) { return url + '/' + user }

export async function saveCloudStudy(user: string, onlyLinked = false) {
 const client = supabaseClient()
 const {study,assets,linked} = await readCloudStudy()
 const owner = linkedOwner(user)
 if (onlyLinked && linked?.owner !== owner) return false
 const {data:remote,error:readError} = await client.from('yalla_study').select('revision,media:payload->media').eq('user_id',user).maybeSingle()
 if (readError) throw readError
 if (remote && (linked?.owner !== owner || remote.revision !== linked.revision)) throw Error(conflict)

 const used = new Set(study.custom.flatMap(item=>[item.media?.audio,item.media?.image])
  .filter(path=>path?.startsWith('asset:')).map(path=>path!.slice(6)))
 const files = assets.filter(asset=>used.has(asset.id))
 if (files.length !== used.size) throw Error('Faltan archivos locales de alguna ficha. La copia en la nube sigue disponible.')
 if (files.some(file=>file.blob.size>fileLimit)) throw Error('Hay un archivo de más de 50 MB. Supabase Free solo admite archivos de hasta 50 MB.')

 const media: z.input<typeof payloadSchema>['media'] = []
 const previousMedia=mediaSchema.safeParse(remote?.media)
 const uploaded = new Set(previousMedia.success?previousMedia.data.map(file=>file.hash):[])
 for (const {id,blob} of files) {
  const hash = await fileHash(blob)
  if (!uploaded.has(hash)) {
   const {error} = await client.storage.from(bucket).upload(user+'/'+hash,blob,{upsert:false,contentType:blob.type||'application/octet-stream'})
   if (error && !('statusCode' in error && Number(error.statusCode)===409)) throw error
   uploaded.add(hash)
  }
  media.push({id,hash,type:blob.type})
 }

 const revision = crypto.randomUUID()
 const row = {user_id:user,revision,payload:{study:{version:1,...study},media},updated_at:new Date().toISOString()}
 if (remote) {
  const {data,error}=await client.from('yalla_study').update(row).eq('user_id',user).eq('revision',remote.revision).select('revision').maybeSingle()
  if (error) throw error
  if (!data) throw Error(conflict)
 } else {
  const {error}=await client.from('yalla_study').insert(row)
  if (error?.code==='23505') throw Error(conflict)
  if (error) throw error
 }
 await db.cloud.put({id:'study',owner,revision})
 return true
}

export async function loadCloudStudy(user: string) {
 const client = supabaseClient()
 const {data,error} = await client.from('yalla_study').select('payload,revision').eq('user_id',user).maybeSingle()
 if (error) throw error
 if (!data) return false
 const {study,media} = payloadSchema.parse(data.payload)
 const blobs = new Map<string,Blob>()
 const assets: {id:string;blob:Blob}[] = []
 for (const {id,hash,type} of media) {
  let blob = blobs.get(hash)
  if (!blob) {
   const result = await client.storage.from(bucket).download(user+'/'+hash)
   if (result.error) throw result.error
   blob = result.data
   if (await fileHash(blob)!==hash) throw Error('Un archivo de la copia no coincide con el original.')
   blobs.set(hash,blob)
  }
  assets.push({id,blob:blob.slice(0,blob.size,type)})
 }
 const {data:{session}} = await client.auth.getSession()
 if(session?.user.id!==user) throw Error('La sesión cambió durante la descarga.')
 await restoreCloudStudy(study,assets,linkedOwner(user),data.revision)
 return true
}

export async function saveLinkedCloudStudy() {
 if (!supabase) return
 const {data:{session},error} = await supabase.auth.getSession()
 if (error) throw error
 if (!session) return
 return saveCloudStudy(session.user.id,true)
}
