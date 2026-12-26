import { defineConfig } from '@vite-pwa/assets-generator/config';

// Le icone PNG dei due canali, ognuna dal suo icon.svg: `npm run icons`.
export default defineConfig({
  preset: {
    transparent: { sizes: [192, 512], favicons: [], padding: 0 },
    maskable: { sizes: [], padding: 0 },
    apple: { sizes: [180], padding: 0 },
    assetName: (_tipo, size) => `icon-${size.width}.png`,
  },
  images: ['public/icons/icon.svg', 'public/icons-beta/icon.svg'],
});
