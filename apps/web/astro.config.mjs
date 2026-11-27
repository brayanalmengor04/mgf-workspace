// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import react from '@astrojs/react';
import node from '@astrojs/node';
import netlify from '@astrojs/netlify';

const onNetlify = process.env.NETLIFY === 'true' || process.env.CONTEXT != null;

// https://astro.build/config
export default defineConfig({
  output: 'server',
  adapter: onNetlify ? netlify() : node({ mode: 'standalone' }),
  server: {
    host: true,
    port: 4321,
  },
  preview: {
    host: true,
    port: 4321,
  },
  vite: {
    plugins: [tailwindcss()],
  },
  integrations: [react()],
});