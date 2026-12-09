import { z } from 'zod'

export const variantSchema=z.enum(['Levantino','Fusha','Compartida'])
export const levelSchema=z.enum(['A0','A1','A2','B1','B2','C1'])
export const lexemeSchema=z.object({
 id:z.string().min(1), arabic:z.string().min(1), spanish:z.string().min(1), latin:z.string(),
 variant:variantSchema, level:levelSchema, unit:z.string().min(1), category:z.string().min(1),
 note:z.string().optional(), example:z.object({arabic:z.string(),spanish:z.string()}).optional(),
 alternatives:z.array(z.string()).optional(), tags:z.array(z.string()).optional(), source:z.string().optional(),
 audioLabel:z.string().optional(), media:z.object({audio:z.string().optional(),image:z.string().optional()}).optional()
})
export const unitSchema=z.object({id:z.string().min(1),title:z.string().min(1),level:levelSchema,variant:variantSchema,description:z.string().min(1)})
export const packSchema=z.object({version:z.literal(1),units:z.array(unitSchema),items:z.array(lexemeSchema)})
export type Lexeme=z.infer<typeof lexemeSchema>
export type Unit=z.infer<typeof unitSchema>
export type Level=z.infer<typeof levelSchema>
export type Variant=z.infer<typeof variantSchema>
