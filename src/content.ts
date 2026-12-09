import { packSchema, type Lexeme, type Level, type Variant, type Unit } from './model'
export type { Lexeme, Variant, Level } from './model'
const make = (unit: string, level: Level, category: string, variant: Variant, rows: string[][]): Lexeme[] =>
  rows.map(([id,arabic,latin,spanish,note]) => ({ id,arabic,latin,spanish,note,variant,category,level,unit }))
const entries: Lexeme[] = [
  {...make('saludos','A0','Saludo','Levantino', [['hello','مَرْحَبَا','marḥaba','Hola','Un saludo informal de uso cotidiano en todo el Levante.']])[0], example:{arabic:'مَرْحَبَا، كِيفَك؟',spanish:'Hola, ¿cómo estás? (a un hombre)'}},
  ...make('saludos','A0','Saludo','Levantino',[
    ['how','كِيفَك؟','kīfak?','¿Cómo estás?','Dirigido a un hombre. A una mujer se dice kīfik.'],
    ['good','مْنِيح','mnīḥ','Bien','Forma masculina frecuente. La forma femenina es mnīḥa.'],
    ['bye','مَع السَّلَامِة','maʿ is-salāme','Adiós','Saludo de despedida. La pronunciación cambia ligeramente según la región.'],
    ['please','لَو سَمَحْت','law samaḥt','Por favor','Dirigido a un hombre. A una mujer se dice law samaḥti.']]),
  ...make('saludos','A0','Saludo','Compartida',[
    ['thanks','شُكْرًا','shukran','Gracias','Se usa tanto en el registro formal como en la conversación cotidiana.'],
    ['peace','السَّلَامُ عَلَيْكُمْ','as-salāmu ʿalaykum','La paz sea con ustedes','Saludo tradicional. Aquí aparece con vocalización formal.'],
    ['morning','صَبَاح الْخَيْر','ṣabāḥ il-khayr','Buenos días','La respuesta habitual es ṣabāḥ in-nūr. La transliteración refleja una pronunciación levantina.']]),
  ...make('saludos','A0','Saludo','Fusha',[
    ['formal-how','كَيْفَ حَالُكَ؟','kayfa ḥāluka?','¿Cómo está usted?','Forma estándar para un hombre. En levantino conversacional se suele decir kīfak.']]),
  ...make('presentaciones','A1','Expresión','Levantino',[
    ['name','اِسْمِي','ismī','Me llamo','Literalmente «mi nombre». Añade tu nombre al final.'],
    ['from','أَنَا مِنْ','ana min','Soy de','Completa la frase con tu país o ciudad.'],
    ['nice','تْشَرَّفْنَا','tsharrafna','Mucho gusto','Se dice al conocer a alguien.'],
    ['who','إِنْتَ مِنْ وِين؟','inta min wēn?','¿De dónde eres?','Dirigido a un hombre. Con una mujer, usa inti.'],
    ['student','أَنَا طَالِب','ana ṭālib','Soy estudiante','Forma masculina. Una mujer puede decir ana ṭālbe.']]),
  ...make('cafe','A1','Alimento','Levantino',[
    ['coffee','قَهْوِة','ʾahwe','Café','La pronunciación con cierre glotal es frecuente en algunas ciudades levantinas.'],
    ['water','مَيّ','mayy','Agua'],['tea','شَاي','shāy','Té'],['bread','خُبْز','khubz','Pan'],['milk','حَلِيب','ḥalīb','Leche'],['bill','الْحِسَاب، لَو سَمَحْت','il-ḥsāb, law samaḥt','La cuenta, por favor'],['want','بِدِّي','biddī','Quiero']]),
  ...make('lectura','A1','Sustantivo','Fusha',[
    ['house','بَيْت','bayt','Casa'],['book','كِتَاب','kitāb','Libro'],['school','مَدْرَسَة','madrasa','Escuela'],['door','بَاب','bāb','Puerta'],['street','شَارِع','shāriʿ','Calle'],['city','مَدِينَة','madīna','Ciudad']]),
  ...make('viaje','A2','Expresión','Levantino',[
    ['station','وِين الْمَحَطَّة؟','wēn il-maḥaṭṭa?','¿Dónde está la estación?'],['right','عَ الْيَمِين','ʿal-yamīn','A la derecha'],['left','عَ الشِّمَال','ʿash-shmāl','A la izquierda'],['far','بَعِيد','baʿīd','Lejos'],['near','قَرِيب','ʾarīb','Cerca']]),
  ...make('consulta','A2','Expresión','Levantino',[
    ['pain','وِين الْوَجَع؟','wēn il-wajaʿ?','¿Dónde le duele?'],['head','رَاسِي بِيُوجَعْنِي','rāsī byūjaʿnī','Me duele la cabeza'],['allergy','عِنْدَك حَسَاسِيِّة؟','ʿindak ḥasāsiyye?','¿Tiene alguna alergia?','A un hombre. A una mujer, ʿindik.'],['when','مِنْ إِيمْتَى؟','min ēmta?','¿Desde cuándo?']]),
]
const humanAudio:Record<string,[string,string]> = {
 hello:['hello.wav','Voz humana · levantino meridional'],
 thanks:['thanks.wav','Voz humana · expresión compartida'],
 book:['book.wav','Voz humana · árabe estándar'],
 house:['house.ogg','Voz humana · árabe estándar'],
 milk:['milk.wav','Voz humana · levantino meridional']
}
const defaultLexicon = entries.map(item => {
 const recording = humanAudio[item.id]
 return recording ? {...item,media:{audio:'./audio/'+recording[0]},audioLabel:recording[1],source:item.id} : item
})
const defaultUnits:Unit[] = [
  { id:'saludos', title:'Primeros saludos', level:'A0', variant:'Levantino', description:'Saluda, pregunta cómo está alguien y despídete.' },
  { id:'alfabeto', title:'El alfabeto árabe', level:'A0', variant:'Fusha', description:'Reconoce y practica las 28 letras y sus formas.' },
  { id:'presentaciones', title:'Conocer a alguien', level:'A1', variant:'Levantino', description:'Preséntate y di de dónde eres.' },
  { id:'cafe', title:'En la cafetería', level:'A1', variant:'Levantino', description:'Pide una bebida y solicita la cuenta.' },
  { id:'lectura', title:'Mi barrio', level:'A1', variant:'Fusha', description:'Lee palabras sobre lugares y objetos cotidianos.' },
  { id:'viaje', title:'Encontrar el camino', level:'A2', variant:'Levantino', description:'Pregunta por una estación y entiende indicaciones.' },
  { id:'consulta', title:'En la consulta', level:'A2', variant:'Levantino', description:'Practica vocabulario educativo sobre dolor y alergias.' },
]
const packs=Object.entries(import.meta.glob('./packs/*.json',{eager:true,import:'default'})).map(([path,raw])=>{
 const parsed=packSchema.safeParse(raw)
 if(!parsed.success)throw Error('Paquete curricular inválido: '+path+' · '+parsed.error.message)
 return parsed.data
})
export const units=[...defaultUnits,...packs.flatMap(p=>p.units)]
export const lexicon=[...defaultLexicon,...packs.flatMap(p=>p.items)]
const duplicate=(ids:string[])=>new Set(ids).size!==ids.length
if(duplicate(units.map(x=>x.id))||duplicate(lexicon.map(x=>x.id))||lexicon.some(x=>!units.some(u=>u.id===x.unit)||/^letter-/.test(x.id)))throw Error('Identificadores curriculares duplicados o unidades desconocidas.')
export const alphabet = [
 ['ا','alif','—','ـا','—'],['ب','bāʾ','بـ','ـبـ','ـب'],['ت','tāʾ','تـ','ـتـ','ـت'],['ث','thāʾ','ثـ','ـثـ','ـث'],['ج','jīm','جـ','ـجـ','ـج'],['ح','ḥāʾ','حـ','ـحـ','ـح'],['خ','khāʾ','خـ','ـخـ','ـخ'],['د','dāl','—','ـد','—'],['ذ','dhāl','—','ـذ','—'],['ر','rāʾ','—','ـر','—'],['ز','zāy','—','ـز','—'],['س','sīn','سـ','ـسـ','ـس'],['ش','shīn','شـ','ـشـ','ـش'],['ص','ṣād','صـ','ـصـ','ـص'],['ض','ḍād','ضـ','ـضـ','ـض'],['ط','ṭāʾ','طـ','ـطـ','ـط'],['ظ','ẓāʾ','ظـ','ـظـ','ـظ'],['ع','ʿayn','عـ','ـعـ','ـع'],['غ','ghayn','غـ','ـغـ','ـغ'],['ف','fāʾ','فـ','ـفـ','ـف'],['ق','qāf','قـ','ـقـ','ـق'],['ك','kāf','كـ','ـكـ','ـك'],['ل','lām','لـ','ـلـ','ـل'],['م','mīm','مـ','ـمـ','ـم'],['ن','nūn','نـ','ـنـ','ـن'],['ه','hāʾ','هـ','ـهـ','ـه'],['و','wāw','—','ـو','—'],['ي','yāʾ','يـ','ـيـ','ـي']
].map(([letter,name,initial,middle,final]) => ({letter,name,initial,middle:initial==='—'?'—':middle,final:initial==='—'?middle:final}))
export const letterLexemes: Lexeme[] = alphabet.map((entry,index) => ({id:'letter-'+index, arabic:entry.letter, latin:entry.name, spanish:entry.name,variant:'Fusha',level:'A0',unit:'alfabeto',category:'Letra',note:entry.initial==='—'?'Se conecta con la letra precedente cuando esta lo permite. La siguiente letra empieza separada.':'Practica la forma aislada y las formas que aparecen al unirla a otras letras.'}))
export const dialogues: Record<string, {prompt:string; options:[string,string]; correct:number; reaction:string}[]> = {
 saludos:[{prompt:'مَرْحَبَا، كِيفَك؟',options:['مْنِيح، شُكْرًا','مَع السَّلَامِة'],correct:0,reaction:'Respondiste «Bien, gracias».'},{prompt:'مَع السَّلَامِة!',options:['بِدِّي','مَع السَّلَامِة'],correct:1,reaction:'Te despediste.'}],
 presentaciones:[{prompt:'إِنْتَ مِنْ وِين؟',options:['تْشَرَّفْنَا','أَنَا مِنْ إِسْبَانْيَا'],correct:1,reaction:'Dijiste que eres de España.'}],
 cafe:[{prompt:'مَرْحَبَا! شُو بِدَّك؟',options:['بِدِّي قَهْوِة، لَو سَمَحْت','أَنَا طَالِب'],correct:0,reaction:'Pediste un café.'},{prompt:'بِدَّك شِي تَانِي؟',options:['الْحِسَاب، لَو سَمَحْت','إِنْتَ مِنْ وِين؟'],correct:0,reaction:'Pediste la cuenta.'}],
 consulta:[{prompt:'وِين الْوَجَع؟',options:['رَاسِي بِيُوجَعْنِي','شُكْرًا'],correct:0,reaction:'Indicó que le duele la cabeza.'}]
}
