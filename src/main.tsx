import { ModuleDialog } from './ModuleDialog'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowDown, ArrowDownToLine, ArrowRight, ArrowUp, BookOpen, Bookmark, ChevronDown, ChevronRight, CircleHelp, Compass, Flame, Headphones, Layers3, LayoutGrid, Settings2, SlidersHorizontal, Sparkles, Target, UserRound, WifiOff, Zap } from 'lucide-react'
import '@fontsource-variable/manrope'
import '@fontsource/noto-sans-arabic/400.css'
import '@fontsource/amiri/400.css'
import './styles.css'
import { ActivityCard } from './Activity'
import { buildFeed, modes, type Mode } from './engine'
import { allItems, db, defaults, getSettings, isDue, toggleFavorite } from './store'
import { Arabic } from './ui'
import { Course, Downloads, ImportDialog, ItemDialog, Library, NewDialog, PassivePlayer, Profile, Resources, ReviewPage, SettingsDialog, studySummary, type Data, type OpenModal, type Section } from './Sections'
import { units } from './content'
import { stopAudio } from './audio'

const navigation=[['feed','Feed',Compass],['curso','Curso',BookOpen],['repaso','Repaso',Layers3],['biblioteca','Biblioteca',LayoutGrid],['perfil','Progreso',UserRound]] as const
const emptyData:Data={items:[],cards:[],attempts:[],reviews:[],favorites:new Set(),downloads:new Set(),settings:defaults}
function parseRoute(){
 const [path,query]=location.hash.slice(1).split('?')
 const section:Section=navigation.some(n=>n[0]===path)?path as Section:'feed'
 const params=new URLSearchParams(query)
 return {section,unit:params.get('unidad')??undefined,onlyFav:params.has('favoritos')}
}
function go(section:Section,params=''){location.hash=section+params}
function App(){
 const live=useLiveQuery(async ():Promise<Data>=>({
  items:await allItems(),cards:await db.cards.toArray(),attempts:await db.attempts.toArray(),reviews:await db.reviews.toArray(),
  favorites:new Set(await db.favorites.toCollection().primaryKeys()),downloads:new Set(await db.downloads.toCollection().primaryKeys()),settings:await getSettings()
 }),[])
 const data=live??emptyData
 const [route,setRoute]=useState(parseRoute),[modal,setModal]=useState<OpenModal>(),[detail,setDetail]=useState<string>(),[mode,setMode]=useState<Mode>('Aprendizaje diario'),[passive,setPassive]=useState(false),[online,setOnline]=useState(navigator.onLine)
 const [modeOpen,setModeOpen]=useState(false),[clock,setClock]=useState(Date.now())
 const modePicker=useRef<HTMLDivElement>(null)
 const {section,unit,onlyFav}=route
 useEffect(()=>{
  const sync=()=>{stopAudio();setRoute(parseRoute());setModeOpen(false);setMode('Aprendizaje diario')}
  const network=()=>setOnline(navigator.onLine)
  window.addEventListener('hashchange',sync);window.addEventListener('online',network);window.addEventListener('offline',network)
  const timer=setInterval(()=>setClock(Date.now()),30000)
  return()=>{window.removeEventListener('hashchange',sync);window.removeEventListener('online',network);window.removeEventListener('offline',network);clearInterval(timer)}
 },[])
 useEffect(()=>{document.documentElement.dataset.theme=data.settings.theme;document.documentElement.dataset.large=String(data.settings.large)},[data.settings.theme,data.settings.large])
 useEffect(()=>{
  if(!modeOpen)return
  const outside=(e:PointerEvent)=>{if(!modePicker.current?.contains(e.target as Node))setModeOpen(false)}
  const close=(e:KeyboardEvent)=>{if(e.key==='Escape')setModeOpen(false)}
  document.addEventListener('pointerdown',outside);document.addEventListener('keydown',close)
  return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',close)}
 },[modeOpen])
 const open=(dialog:OpenModal)=>{stopAudio();setModal(dialog)}
 const openDetail=(id:string)=>{stopAudio();setDetail(id)}
 const onStart=(id:string)=>go('feed','?unidad='+encodeURIComponent(id))
 const onDownload=async(id:string)=>{
  if(!('serviceWorker' in navigator)||!navigator.serviceWorker.controller)throw Error('La aplicación aún está preparando el acceso sin conexión. Recarga la página e inténtalo de nuevo.')
  const audio=data.items.filter(x=>x.unit===id).flatMap(x=>x.media?.audio?[x.media.audio]:[])
  for(const file of new Set(audio)){const res=await fetch(file);if(!res.ok)throw Error('No se pudo descargar todo el audio disponible.')}
  await db.downloads.put({id,at:Date.now()})
 }
 const stats=studySummary(data.attempts),due=data.cards.filter(c=>isDue(c,clock)).length,visibleDetail=data.items.find(x=>x.id===detail)
 const unitName=units.find(x=>x.id===unit)?.title
 return <div className="shell">
  <aside className="sidebar">
   <a className="logo" href="#feed" aria-label="YALLA! Inicio"><span className="logoIcon"><Zap size={22} strokeWidth={2.4} fill="currentColor"/></span><span className="logoText">YALLA<span>!</span><Arabic>يلّا</Arabic></span></a>
   <div className="sideContent">
    <nav aria-label="Menú principal"><div className="navLabel">ESTUDIAR</div>{navigation.map(([key,label,Icon])=><a key={key} href={'#'+key} className={'navLink '+(section===key?'navActive':'')} aria-current={section===key?'page':undefined}><Icon size={19}/><span>{label}</span>{key==='repaso'&&due>0&&<small>{due}</small>}</a>)}</nav>
    <nav className="secondaryNav" aria-label="Herramientas"><div className="navLabel">MI ESPACIO</div><a className={'navLink '+(section==='biblioteca'&&onlyFav?'navActive':'')} href="#biblioteca?favoritos"><Bookmark size={18}/> <span>Favoritos</span></a><button className="navLink" onClick={()=>open('downloads')}><ArrowDownToLine size={18}/> <span>Descargas</span></button><button className="navLink" onClick={()=>open('settings')}><Settings2 size={18}/> <span>Ajustes</span></button></nav>
   </div>
   <div className="sideBottom"><button className="profileLink" onClick={()=>go('perfil')}><span className="avatar"><UserRound size={17}/></span><span><strong>Mi perfil</strong><small>Nivel {data.settings.level}</small></span><ChevronRight size={16}/></button></div>
  </aside>
  <div className="workspace">
   <header className="topbar">
    <a className="mobileLogo logo" href="#feed"><span className="logoIcon"><Zap size={18} fill="currentColor"/></span><span className="logoText">YALLA<span>!</span></span></a>
    <div className="topLabel">{navigation.find(x=>x[0]===section)?.[1]}{unitName&&<><ChevronRight size={15}/><span>{unitName}</span></>}</div>
    <div className="topActions">{!online&&<span className="offline" title="Sin conexión"><WifiOff size={17}/></span>}
     {!data.settings.onboarded&&<button className="icon onboardingBtn" title="Configurar aprendizaje" aria-label="Configurar aprendizaje" onClick={()=>open('onboarding')}><SlidersHorizontal size={17}/></button>}
     {data.settings.gamification&&<span className="streak" title={stats.streak+' días de racha'}><Flame size={18} fill="currentColor"/> <strong>{stats.streak}</strong></span>}
     <button className="topAvatar avatar" aria-label="Perfil y progreso" onClick={()=>go('perfil')}><UserRound size={18}/></button>
    </div>
   </header>
   {section==='feed'?<div className="feedLayout">
    <main className="mainStudy" id="main">
     <div className="feedToolbar"><div ref={modePicker} className="modePicker"><button className="modeButton" aria-expanded={modeOpen} aria-controls="feed-modes" onClick={()=>setModeOpen(x=>!x)}><Sparkles size={17}/><span>{mode}</span><ChevronDown size={15}/></button>{modeOpen&&<div className="modeMenu" id="feed-modes">{modes.map(m=><button className={mode===m?'selected':''} key={m} onClick={()=>{setMode(m);setModeOpen(false)}}>{m}</button>)}</div>}</div><button className="listenShortcut" onClick={()=>{stopAudio();setPassive(true)}}><Headphones size={17}/><span>Escucha continua</span></button></div>
     {live?<Feed key={[mode,unit,data.settings.level,data.settings.focus].join(':')} data={data} mode={mode} unit={unit} paused={!!modal||!!detail||passive} clock={clock}/>:<div className="empty"><p role="status">Cargando tus fichas…</p></div>}
    </main>
    <aside className="rightRail" aria-label="Tu sesión">
     <h2>Tu sesión</h2>
     <div className="sessionCard"><div className="railHeading"><span className="railIcon target"><Target size={19}/></span><div><strong>Meta diaria</strong><span>{data.settings.goal} minutos al día</span></div></div>
      <div className="sessionFigure"><strong>{Math.floor(stats.seconds/60)} <span>min</span></strong><span>de {data.settings.goal} min</span></div>
      <progress aria-label="Minutos de hoy" max={data.settings.goal*60} value={Math.min(stats.seconds,data.settings.goal*60)}/>
      <button className="bare railLink" onClick={()=>open('settings')}>Ajustar meta <ChevronRight size={14}/></button>
     </div>
     <div className="sessionCard reviewRail"><div className="railHeading"><span className="railIcon violet"><Layers3 size={18}/></span><div><strong>Repaso espaciado</strong><span>{due===1?'1 tarjeta pendiente':due+' tarjetas pendientes'}</span></div></div><button className="secondary full" onClick={()=>go('repaso')}>Ir a repaso <ArrowRight size={15}/></button></div>
     <div className="dailyTip"><span className="railIcon tipIcon"><CircleHelp size={17}/></span><div><strong>Dos formas de aprender</strong><p>Practica conversaciones en levantino y desarrolla la lectura en Fusha.</p></div></div>
     <div className="railFooter"><button className="bare" onClick={()=>open('resources')}>Fuentes y licencias</button><span>·</span><button className="bare" onClick={()=>open('settings')}>Ajustes</button></div>
    </aside>
   </div>:<main className="page" id="main" key={section}>
    {section==='curso'&&<Course data={data} onStart={onStart} onDownload={onDownload}/>}
    {section==='repaso'&&<ReviewPage data={data} open={open} detail={openDetail}/>}
    {section==='biblioteca'&&<Library data={data} onlyFav={onlyFav} open={open} detail={openDetail} onStart={onStart}/>}
    {section==='perfil'&&<Profile data={data} open={open}/>}
   </main>}
  </div>
  <nav className="mobileNav" aria-label="Menú principal móvil">{navigation.map(([id,label,Icon])=><a key={id} href={'#'+id} aria-current={section===id?'page':undefined}><Icon size={20}/><span>{label}</span></a>)}</nav>
  {(modal==='settings'||modal==='onboarding')&&<SettingsDialog initial={modal==='onboarding'} settings={data.settings} onClose={()=>setModal(undefined)}/>}
  {modal==='import'&&<ImportDialog onClose={()=>setModal(undefined)} onModule={()=>setModal('module')}/>}
  {modal==='module'&&<ModuleDialog onClose={()=>setModal(undefined)}/>}
  {modal==='new'&&<NewDialog data={data} onClose={()=>setModal(undefined)}/>}
  {modal==='resources'&&<Resources onClose={()=>setModal(undefined)}/>}
  {modal==='downloads'&&<Downloads data={data} onClose={()=>setModal(undefined)} onDownload={onDownload}/>}
  {visibleDetail&&<ItemDialog key={visibleDetail.id} item={visibleDetail} data={data} onClose={()=>{stopAudio();setDetail(undefined)}}/>}
  {passive&&<PassivePlayer items={data.items.filter(x=>!unit||x.unit===unit)} settings={data.settings} onClose={()=>setPassive(false)}/>}
 </div>
}
function Feed({data,mode,unit,paused,clock}:{data:Data;mode:Mode;unit?:string;paused:boolean;clock:number}) {
 const scroller=useRef<HTMLDivElement>(null),slides=useRef<(HTMLElement|null)[]>([])
 const sessionKey='yalla-position:'+mode+':'+(unit??data.settings.level)+':'+data.settings.focus
 const computed=useMemo(()=>buildFeed({...data,mode,unit,now:clock}),[data,mode,unit,clock])
 const [refresh,setRefresh]=useState(0)
 const session=useRef<{version:number;activities:typeof computed}>({version:0,activities:[]})
 if(session.current.version!==refresh||!session.current.activities.length||mode==='Favoritos')session.current={version:refresh,activities:computed}
 const activities=session.current.activities
 const existing=typeof localStorage!=='undefined'?localStorage.getItem(sessionKey):null
 const initial=Math.max(0,activities.findIndex(a=>a.id===existing))
 const [active,setActive]=useState(initial),[visited,setVisited]=useState(()=>new Set([initial]))
 const activeIndex=Math.min(active,Math.max(0,activities.length-1))
 const snap=useCallback((index:number,instant=false)=>{
  const container=scroller.current,slide=slides.current[index]
  if(container&&slide)container.scrollTo({top:slide.offsetTop,behavior:instant||matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
 },[])
 useEffect(()=>{snap(initial,true)},[])
 useEffect(()=>{
  const root=scroller.current
  if(!root||!activities.length)return
  const observer=new IntersectionObserver(entries=>{
   const target=entries.find(e=>e.isIntersecting&&e.intersectionRatio>=.55)
   if(!target)return
   const index=Number((target.target as HTMLElement).dataset.slide)
   setActive(old=>{if(old!==index)stopAudio();return index})
   setVisited(old=>old.has(index)?old:new Set([...old,index]))
   localStorage.setItem(sessionKey,activities[index]?.id??'')
  },{root,threshold:.55})
  slides.current.forEach(el=>{if(el)observer.observe(el)})
  return()=>observer.disconnect()
 },[activities,sessionKey])
 useEffect(()=>{
  const keyboard=(event:KeyboardEvent)=>{
   if(paused||event.defaultPrevented||document.querySelector('dialog[open]')||!(event.target instanceof HTMLElement)||event.target.closest('input,textarea,select,button,a,[contenteditable]'))return
   const direction=['ArrowDown','PageDown'].includes(event.key)?1:['ArrowUp','PageUp'].includes(event.key)?-1:0
   if(direction){event.preventDefault();snap(Math.max(0,Math.min(activities.length-1,activeIndex+direction)))}
  }
  window.addEventListener('keydown',keyboard);return()=>window.removeEventListener('keydown',keyboard)
 },[activeIndex,activities.length,paused,snap])
 const next=()=>{if(activeIndex+1<activities.length)snap(activeIndex+1);else{setRefresh(x=>x+1);setVisited(new Set([0]));setActive(0);snap(0,true)}}
 if(!activities.length)return <div className="empty feedEmpty"><Sparkles size={28}/><h2>Sin fichas en este modo</h2><p>Prueba otro modo de estudio o añade tarjetas desde la biblioteca.</p><a className="secondary" href="#biblioteca">Abrir biblioteca <ArrowRight size={16}/></a></div>
 return <div className="feedFrame">
  <div className="feedScroll" aria-label="Tarjetas del feed" tabIndex={0} ref={scroller}>
   {activities.map((activity,index)=><section key={activity.id+':'+refresh} data-slide={index} className="slide" inert={activeIndex!==index} ref={el=>{slides.current[index]=el}}>
    {(visited.has(index)||Math.abs(activeIndex-index)<=2)&&<ActivityCard activity={activity} settings={data.settings} pool={data.items} active={!paused&&activeIndex===index} favorite={data.favorites.has(activity.item.id)} card={data.cards.find(c=>c.itemId===activity.item.id&&c.track===(activity.track??'recognition'))} cardIndex={index} total={activities.length} onFavorite={()=>void toggleFavorite(activity.item.id)} onNext={next}/>}
   </section>)}
  </div>
  <div className="stepper"><button className="icon" aria-label="Tarjeta anterior" disabled={activeIndex===0} onClick={()=>snap(activeIndex-1)}><ArrowUp size={20}/></button><button className="icon" aria-label="Tarjeta siguiente" onClick={next}><ArrowDown size={20}/></button></div>
  <div className="feedHint"><span className="keyboardHint">↑</span><span className="keyboardHint">↓</span><span>Desliza para cambiar de tarjeta</span></div>
 </div>
}
createRoot(document.getElementById('root')!).render(<App/>)
