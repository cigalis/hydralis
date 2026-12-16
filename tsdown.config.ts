import { defineConfig } from 'tsdown'

export default defineConfig({
  // `cli` is the Node-only `hydralis` bin: not a package export, and `index` never imports it.
  entry: {
    index: 'src/index.ts',
    axios: 'src/adapters/axios.ts',
    ky: 'src/adapters/ky.ts',
    ofetch: 'src/adapters/ofetch.ts',
    cli: 'src/cli/index.ts',
    tanstack: 'src/tanstack/index.ts',
    testing: 'src/testing/index.ts',
  },
  platform: 'neutral',
  target: 'es2022',
  dts: true,
  exports: { exclude: ['cli'] },
  deps: { neverBundle: [/^node:/] },
  publint: true,
  attw: { profile: 'esm-only' },
})
