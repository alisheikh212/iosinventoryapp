import type { InvoiceViewModel } from '../viewModel'
import { renderBold } from './bold'
import { renderClassic } from './classic'
import { renderCompact } from './compact'
import { renderDetailer } from './detailer'
import { renderMinimal } from './minimal'

/**
 * The template library. Five visually distinct designs, chosen by the user on
 * the invoice preview screen rather than during onboarding — you cannot pick a
 * template from a thumbnail of dummy data, only by seeing your own invoice in
 * it (docs/PRD.md §5).
 */

export type TemplateId = 'classic' | 'bold' | 'minimal' | 'detailer' | 'compact'

export type TemplateMeta = {
  id: TemplateId
  name: string
  /** Shown under the name in the preview carousel. */
  description: string
}

type TemplateRenderer = (vm: InvoiceViewModel) => string

const RENDERERS: Record<TemplateId, TemplateRenderer> = {
  classic: renderClassic,
  bold: renderBold,
  minimal: renderMinimal,
  detailer: renderDetailer,
  compact: renderCompact,
}

export const TEMPLATES: TemplateMeta[] = [
  { id: 'classic', name: 'Classic', description: 'Traditional trade invoice' },
  { id: 'bold', name: 'Bold', description: 'Heavy type, big total' },
  { id: 'minimal', name: 'Minimal', description: 'Quiet and uncluttered' },
  { id: 'detailer', name: 'Detailer', description: 'Photos up front' },
  { id: 'compact', name: 'Compact', description: 'Fits a long job on one page' },
]

export const DEFAULT_TEMPLATE_ID: TemplateId = 'classic'

export function isTemplateId(value: string): value is TemplateId {
  return TEMPLATES.some((template) => template.id === value)
}

/**
 * Renders a view model with the requested template, falling back to the default
 * if the id is unknown or not yet implemented. An invoice must always render —
 * a missing template can never be the reason a user cannot bill for their work.
 */
export function renderInvoiceHtml(vm: InvoiceViewModel, templateId: string): string {
  const renderer = (isTemplateId(templateId) ? RENDERERS[templateId] : undefined) ?? renderClassic
  return renderer(vm)
}

