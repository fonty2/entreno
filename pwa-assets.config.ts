import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// Genera los iconos (incluido el de iPhone, apple-touch-icon) a partir de public/logo.svg.
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#f97316' } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#f97316' } },
  },
  images: ['public/logo.svg'],
})
