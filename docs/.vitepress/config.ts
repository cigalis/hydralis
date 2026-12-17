import { defineConfig, type HeadConfig } from 'vitepress'

const siteUrl = 'https://cigalis.github.io/hydralis/'

export default defineConfig({
  lang: 'en-US',
  title: 'Hydralis',
  description: 'Framework-agnostic TypeScript client for API Platform JSON-LD/Hydra APIs',
  base: '/hydralis/',
  cleanUrls: true,
  lastUpdated: true,
  sitemap: { hostname: siteUrl },
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/hydralis/favicon.svg' }],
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
  themeConfig: {
    logo: { light: '/logo.svg', dark: '/logo-dark.svg', alt: '' },
    // The wordmark next to the logo is lowercase; prose keeps "Hydralis".
    siteTitle: 'hydralis',
    nav: [{ text: 'Guide', link: '/guide/getting-started' }],
    sidebar: [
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
    ],
    socialLinks: [{ icon: 'github', link: 'https://github.com/cigalis/hydralis' }],
    search: { provider: 'local' },
  },
})
