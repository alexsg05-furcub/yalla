import {useEffect,useState,type FormEvent} from 'react'
import type {User} from '@supabase/supabase-js'
import {loadCloudStudy,saveCloudStudy,supabase} from './cloud-study'

export function CloudAccount() {
 const [user,setUser]=useState<User|null>()
 const [email,setEmail]=useState(''),[password,setPassword]=useState('')
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('')
 useEffect(()=>{
  if (!supabase) return
  const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>setUser(session?.user??null))
  return ()=>subscription.unsubscribe()
 },[])
 if(!supabase)return null
 const client=supabase

 async function run(status:string,action:()=>Promise<string>){
  setBusy(true);setMessage(status)
  try{setMessage(await action())}
  catch(error){
   const detail=error && typeof error==='object' && 'message' in error ? String(error.message) : String(error)
   setMessage(detail)
  }finally{setBusy(false)}
 }
 const signIn=(event:FormEvent)=>{
  event.preventDefault()
  void run('Iniciando sesión…',async()=>{
   const {error}=await client.auth.signInWithPassword({email:email.trim(),password})
   if(error)throw error
   setPassword('')
   return 'Sesión iniciada.'
  })
 }
 const register=()=>void run('Creando cuenta…',async()=>{
  const {data,error}=await client.auth.signUp({
   email:email.trim(),password,
   options:{emailRedirectTo:location.origin+location.pathname},
  })
  if(error)throw error
  setPassword('')
  return data.session?'Cuenta creada.':'Revisa tu correo y confirma la cuenta antes de iniciar sesión.'
 })

 return <section className="rowCard statsPanel" aria-label="Cuenta y nube">
  <h2>Cuenta y nube</h2>
  {user===undefined?<p>Cargando sesión…</p>:user?<div className="stack">
   <p>{user.email}</p>
   <p className="muted">Guarda aquí los mazos, audios de las fichas y progreso de este navegador. Al cargar la copia se sustituyen los mazos y el progreso locales.</p>
   <div className="chiprow">
    <button className="primary" disabled={busy} onClick={()=>void run('Guardando mazos, audios y progreso…',async()=>{
     await saveCloudStudy(user.id)
     return 'Mazos, audios y progreso guardados en la nube.'
    })}>Guardar en la nube</button>
    <button className="secondary" disabled={busy} onClick={()=>{
     if(!confirm('¿Sustituir los mazos, favoritos y progreso de este navegador por la copia de tu cuenta?'))return
     void run('Descargando los mazos y sus audios…',async()=>await loadCloudStudy(user.id)
      ?'Mazos y progreso cargados. Puedes verlos en Repaso → Mazos.'
      :'Todavía no hay una copia en esta cuenta.')
    }}>Cargar desde la nube</button>
    <button className="bare" disabled={busy} onClick={()=>void run('Cerrando sesión…',async()=>{
     const {error}=await client.auth.signOut({scope:'local'})
     if(error)throw error
     return 'Sesión cerrada. Los datos de este navegador siguen disponibles.'
    })}>Cerrar sesión</button>
   </div>
  </div>:<form className="stack" onSubmit={signIn}>
   <label className="field">Correo electrónico<input type="email" autoComplete="email" value={email} onChange={event=>setEmail(event.target.value)} required/></label>
   <label className="field">Contraseña<input type="password" autoComplete="current-password" minLength={6} value={password} onChange={event=>setPassword(event.target.value)} required/></label>
   <div className="chiprow">
    <button className="primary" disabled={busy}>Iniciar sesión</button>
    <button type="button" className="secondary" disabled={busy} onClick={event=>{
     if(event.currentTarget.form?.reportValidity())register()
    }}>Crear cuenta</button>
   </div>
  </form>}
  {message&&<p role="status">{message}</p>}
 </section>
}
