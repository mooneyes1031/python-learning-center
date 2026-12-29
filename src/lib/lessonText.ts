import type { Block, Lesson } from '@/types/content'

function blockText(block: Block): string {
  switch (block.type) {
    case 'p':
    case 'h2':
    case 'h3':
      return block.text
    case 'list':
      return block.items.join(' ')
    case 'code':
      return [block.snippet.title ?? '', block.snippet.code].filter(Boolean).join(' ')
    case 'table':
      return [...block.head, ...block.rows.flat()].join(' ')
    case 'callout':
      return `${block.title} ${block.text}`
    case 'steps':
      return block.items.map((item) => `${item.title} ${item.text}`).join(' ')
    case 'quote':
      return [block.text, block.by ?? ''].filter(Boolean).join(' ')
    case 'plain':
      return [
        block.focus,
        block.text,
        ...block.terms.map((term) => `${term.term} ${term.meaning}`),
        block.example,
      ].join(' ')
  }
}

/** 把课程正文、表格和代码示例拼成可检索文本。 */
export function lessonBodyText(lesson: Lesson): string {
  return lesson.blocks.map(blockText).join(' ')
}
