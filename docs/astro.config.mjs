import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

export default defineConfig({
  site: 'https://docs.nostr.uno',
  integrations: [
    starlight({
      title: 'uno-connect',
      description: 'Drop-in NIP-46 client SDK with identity-aware UX.',
      social: {
        github: 'https://github.com/UnoSurfGold/uno-connect',
      },
      sidebar: [
        { label: 'Getting Started', slug: 'getting-started' },
        { label: 'Concepts', slug: 'concepts' },
        { label: 'API Reference', slug: 'api' },
        { label: 'Uno Extensions', slug: 'uno-extensions' },
        { label: 'NIP Alignment', slug: 'nip-alignment' },
      ],
      customCss: ['./src/styles/custom.css'],
    }),
  ],
});
