import { expect, test } from '@playwright/test'
import JSZip from 'jszip'
import initSqlJs from 'sql.js'
import { readFile } from 'node:fs/promises'

test('módulo DLI escaneado, recorte de MP3, APKG y repaso local',async({page},info)=>{
 const pdf=process.env.YALLA_MODULE_PDF,audio=process.env.YALLA_MODULE_AUDIO
 test.skip(!pdf||!audio,'Usa YALLA_MODULE_PDF y YALLA_MODULE_AUDIO para la muestra del curso.')
 test.setTimeout(150000)
 const external:string[]=[]
 page.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith('http://localhost:3000/'))external.push(r.url())})
 page.on('pageerror',error=>console.error('Error de navegador:',error.message))
 await page.goto('/#biblioteca')
 await page.getByRole('button',{name:'Importar',exact:true}).click()
 await page.getByRole('button',{name:'Importar módulo (PDF y audio)'}).click()
 const dialog=page.getByRole('dialog',{name:'Importar módulo de curso'})
 await dialog.getByLabel('PDF del módulo').setInputFiles(pdf!)
 await dialog.getByLabel('Pistas de la lección').setInputFiles(audio!)
 await dialog.getByLabel('Primera página del PDF').fill('13')
 await dialog.getByLabel('Última página del PDF').fill('17')
 await dialog.getByRole('button',{name:'Extraer tarjetas del PDF'}).click()
 await expect(dialog.getByRole('status')).toContainText(/\d+ candidatos/, {timeout:100000})
 const candidates=await dialog.getByLabel('Tarjeta para revisar').locator('option').allTextContents()
 const firstGreeting=candidates.findIndex(s=>/Good morning, Nadim/i.test(s))
 expect(firstGreeting).toBeGreaterThanOrEqual(0)
 await dialog.getByLabel('Tarjeta para revisar').selectOption({index:firstGreeting})
 expect(await dialog.getByLabel('Añadir nota OCR del PDF').locator('option').count()).toBeGreaterThan(1)
 await dialog.getByLabel('Árabe detectado o corregido').fill('صباح الخير نديم')
 await dialog.getByLabel('Traducción o respuesta en español').fill('Buenos días, Nadim.')
 await dialog.getByLabel('Explicación o nota').fill('Saludo que se usa por la mañana.')
 await dialog.getByLabel('Pista para el recorte').selectOption('0')
 await dialog.getByRole('button',{name:'Detectar pausas'}).click()
 await expect(dialog.getByRole('status')).toContainText('fragmentos sugeridos', {timeout:25000})
 await dialog.getByLabel('Inicio (segundos)').fill('20.5')
 await dialog.getByLabel('Fin (segundos)').fill('21.9')
 await dialog.getByRole('button',{name:'Escuchar recorte'}).click()
 await expect(dialog.locator('audio')).toHaveCount(2)
 await dialog.getByLabel('Confirmar esta tarjeta').check()
 const download=page.waitForEvent('download')
 await dialog.getByRole('button',{name:'Exportar APKG'}).click()
 const file=info.outputPath('modulo.apkg')
 await (await download).saveAs(file)
 const zip=await JSZip.loadAsync(await readFile(file))
 const database=new (await initSqlJs()).Database(await zip.file('collection.anki2')!.async('uint8array'))
 try {
  expect(database.exec('SELECT count(*) FROM cards')[0].values[0][0]).toBe(3)
  expect(database.exec('SELECT flds FROM notes')[0].values[0][0]).toContain('Buenos días, Nadim.')
  expect(database.exec('SELECT flds FROM notes')[0].values[0][0]).toContain('[sound:')
  expect((await zip.file('0')!.async('nodebuffer')).subarray(0,4).toString()).toBe('RIFF')
 } finally {database.close()}
 await dialog.getByRole('button',{name:'Añadir 1 a Repaso'}).click()
 await expect(dialog.getByRole('status')).toContainText('1 tarjetas importadas')
 expect(external).toEqual([])
})
