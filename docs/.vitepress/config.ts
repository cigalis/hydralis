import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

import { defineConfig, type DefaultTheme, type HeadConfig } from 'vitepress'

const siteUrl = 'https://hydralis.cigalis.fr/'
const siteDescription = 'Framework-agnostic TypeScript client for API Platform JSON-LD/Hydra APIs'

const sidebar = [
  {
    text: 'Guide',
    items: [
      { text: 'Getting started', link: '/guide/getting-started' },
      { text: 'Client', link: '/guide/client' },
      { text: 'Items, collections and resources', link: '/guide/types' },
      { text: 'CRUD', link: '/guide/resources' },
      { text: 'Pagination', link: '/guide/pagination' },
      { text: 'Errors', link: '/guide/errors' },
      { text: 'Validation', link: '/guide/validation' },
      { text: 'Uploads', link: '/guide/uploads' },
      { text: 'Testing', link: '/guide/testing' },
      { text: 'Transports', link: '/guide/transports' },
      { text: 'Code generation', link: '/guide/codegen' },
      { text: 'TanStack Query', link: '/guide/tanstack' },
    ],
  },
  {
    text: 'Reference',
    items: [{ text: 'API Platform 5 cheat sheet', link: '/guide/api-platform' }],
  },
] satisfies DefaultTheme.SidebarItem[]

export default defineConfig({
  lang: 'en-US',
  title: 'Hydralis',
  description: siteDescription,
  cleanUrls: true,
  lastUpdated: true,
  sitemap: { hostname: siteUrl },
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:site_name', content: 'Hydralis' }],
    ['meta', { property: 'og:image', content: `${siteUrl}og.png` }],
    ['meta', { property: 'og:image:width', content: '1280' }],
    ['meta', { property: 'og:image:height', content: '640' }],
    ['meta', { property: 'og:image:alt', content: 'Hydralis, a typed client for API Platform' }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    ['link', { rel: 'preconnect', href: 'https://fonts.googleapis.com' }],
    ['link', { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' }],
    [
      'link',
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&family=Space+Grotesk:wght@500;600;700&display=swap',
      },
    ],
  ],
  transformHead({ pageData, title, description }) {
    const path = pageData.relativePath.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '')
    const url = siteUrl + path
    const head: HeadConfig[] = [
      ['link', { rel: 'canonical', href: url }],
      ['meta', { property: 'og:url', content: url }],
      ['meta', { property: 'og:title', content: title }],
      ['meta', { property: 'og:description', content: description }],
    ]
    if (path === '') {
      head.push([
        'script',
        { type: 'application/ld+json' },
        JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'SoftwareSourceCode',
          name: 'Hydralis',
          description,
          url,
          codeRepository: 'https://github.com/cigalis/hydralis',
          programmingLanguage: 'TypeScript',
          license: 'https://www.apache.org/licenses/LICENSE-2.0',
        }),
      ])
    }
    return head
  },
  // llms.txt (https://llmstxt.org): the guide as Markdown, listed in sidebar order.
  async buildEnd({ srcDir, outDir }) {
    const lines = ['# Hydralis', '', `> ${siteDescription}`]
    for (const group of sidebar) {
      lines.push('', `## ${group.text}`, '')
      for (const item of group.items) {
        const file = `${item.link.slice(1)}.md`
        const source = await readFile(join(srcDir, file), 'utf8')
        // shortcut: reads only the single-quoted `description:` the guide pages use; parse YAML if that changes
        const summary = /^description: '(.*)'$/m.exec(source)?.[1]
        await mkdir(dirname(join(outDir, file)), { recursive: true })
        await copyFile(join(srcDir, file), join(outDir, file))
        lines.push(`- [${item.text}](${siteUrl}${file})${summary ? `: ${summary}` : ''}`)
      }
    }
    await writeFile(join(outDir, 'llms.txt'), `${lines.join('\n')}\n`)
  },
  themeConfig: {
    logo: { light: '/logo.svg', dark: '/logo-dark.svg', alt: '' },
    // The wordmark next to the logo is lowercase; prose keeps "Hydralis".
    siteTitle: 'hydralis',
    nav: [{ text: 'Guide', link: '/guide/getting-started' }],
    sidebar,
    socialLinks: [{ icon: 'github', link: 'https://github.com/cigalis/hydralis' }],
    search: { provider: 'local' },
  },
})
