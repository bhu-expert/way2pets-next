import { getRows } from './supabase'

export interface Article {
  title: string
  slug: string
  full_path: string
  pet_type: 'dog' | 'cat' | 'both' | 'general'
  excerpt: string
  content_markdown: string
  content_html?: string
  status: string
  published_at?: string
  cover_image_url?: string
  faq_json?: Array<{ question: string; answer: string }>
}

// Dummy/sample blogs removed — content now comes from Supabase + the AI blog API.
export const fallbackArticles: Article[] = []

// --- AI blog API (api-blog.plugandplayagents.com) ---------------------------
const AI_API = (process.env.NEXT_PUBLIC_BLOG_API_URL || 'https://api-blog.plugandplayagents.com').replace(/\/$/, '')
const AI_SITE = process.env.NEXT_PUBLIC_BLOG_SITE || 'way2pets'

function mapAiToArticle(p: any): Article {
  return {
    title: p.title,
    slug: p.slug,
    full_path: `/blog/${p.slug}`,
    pet_type: 'general',
    excerpt: p.excerpt || p.meta_description || '',
    content_markdown: p.body_md || '',
    content_html: p.body_html || '',
    status: 'published',
    published_at: p.published_at || p.created_at,
    cover_image_url: p.hero_image_url || undefined,
  }
}

async function fetchAiArticles(limit = 50): Promise<Article[]> {
  try {
    const r = await fetch(`${AI_API}/v1/sites/${AI_SITE}/posts?status=published&limit=${limit}`, { cache: 'no-store' })
    if (!r.ok) return []
    const d = await r.json()
    return (d.posts || []).map(mapAiToArticle)
  } catch {
    return []
  }
}

async function fetchAiArticleBySlug(slug: string): Promise<Article | null> {
  try {
    const r = await fetch(`${AI_API}/v1/sites/${AI_SITE}/posts/${encodeURIComponent(slug)}`, { cache: 'no-store' })
    if (!r.ok) return null
    const p = await r.json()
    return mapAiToArticle(p)
  } catch {
    return null
  }
}

export async function getArticle(fullPath: string) {
  try {
    const rows = await getRows<Article>(`blog_posts?full_path=eq.${encodeURIComponent(fullPath)}&status=eq.published&select=*`, false)
    if (rows?.[0]) return rows[0]
  } catch {
    // fall through to AI
  }
  const m = fullPath.match(/^\/blog\/(.+)$/)
  if (m) {
    const ai = await fetchAiArticleBySlug(m[1])
    if (ai) return ai
  }
  return null
}

export async function getPublishedArticles(limit = 24) {
  let rows: Article[] = []
  try {
    rows = (await getRows<Article>(`blog_posts?status=eq.published&select=*&order=published_at.desc&limit=${limit}`, false)) || []
  } catch {
    rows = []
  }
  // Merge AI-generated posts (keeps existing Supabase blogs), newest first.
  const ai = await fetchAiArticles()
  const seen = new Set(rows.map((r) => r.full_path))
  const merged = [...rows, ...ai.filter((a) => !seen.has(a.full_path))]
  merged.sort((a, b) => new Date(b.published_at || 0).getTime() - new Date(a.published_at || 0).getTime())
  return merged
}

export function renderMarkdown(markdown: string) {
  return markdown.split('\n').filter(Boolean).map((line, index) => {
    if (line.startsWith('# ')) return { type: 'h1', text: line.replace('# ', ''), key: index }
    if (line.startsWith('## ')) return { type: 'h2', text: line.replace('## ', ''), key: index }
    return { type: 'p', text: line, key: index }
  })
}
