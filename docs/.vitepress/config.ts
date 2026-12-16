import { defineConfig } from 'vitepress'

export default defineConfig({
  title: 'Hydralis',
  description: 'Framework-agnostic TypeScript client for API Platform JSON-LD/Hydra APIs',
  base: '/hydralis/',
  cleanUrls: true,
  themeConfig: {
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
