import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: { index: 'src/index.ts' },
  platform: 'neutral',
  target: 'es2022',
  dts: true,
  exports: true,
  publint: true,
  attw: { profile: 'esm-only' },
})
