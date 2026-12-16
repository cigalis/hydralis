import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    axios: 'src/adapters/axios.ts',
    ky: 'src/adapters/ky.ts',
    ofetch: 'src/adapters/ofetch.ts',
    tanstack: 'src/tanstack/index.ts',
  },
  platform: 'neutral',
  target: 'es2022',
  dts: true,
  exports: true,
  publint: true,
  attw: { profile: 'esm-only' },
})
