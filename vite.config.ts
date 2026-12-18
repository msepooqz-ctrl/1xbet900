import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const isProd = mode === 'production';
  return {
    base: '/',
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: '/',
          name: '1XBET - منصة الألعاب',
          short_name: '1XBET',
          description: 'منصة 1XBET للألعاب السريعة مع نظام إيداع وسحب آمن',
          theme_color: '#09203f',
          background_color: '#09203f',
          display: 'standalone',
          orientation: 'portrait',
          start_url: '/',
          scope: '/',
          dir: 'rtl',
          lang: 'ar',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          cleanupOutdatedCaches: true,
          skipWaiting: true,
          clientsClaim: true,
          globPatterns: ['**/*.{ico,png,svg,jpg}'],
          globIgnores: ['dashboard/**', 'dashboard*', 'index.html', 'assets/aistudio/**'],
          navigateFallback: null,
          navigateFallbackDenylist: [/^\/dashboard/, /^\/api/],
          runtimeCaching: [
            {
              urlPattern: ({ url }: { url: URL }) =>
                url.pathname.startsWith('/api') || url.pathname.startsWith('/dashboard'),
              handler: 'NetworkOnly',
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
      {
        name: 'prepare-dist-dashboard',
        apply: 'build',
        enforce: 'post',
        closeBundle(error?: Error): void {
          if (error) return;
          const distDir = path.resolve(__dirname, 'dist');
          if (!fs.existsSync(distDir)) return;

          // Remove unused reference attachments from build output
          const unusedAistudio = path.resolve(distDir, 'assets/aistudio');
          if (fs.existsSync(unusedAistudio)) {
            fs.rmSync(unusedAistudio, { recursive: true, force: true });
          }

          // Copy standalone dashboard assets cleanly to dist/dashboard/
          const srcDash = path.resolve(__dirname, 'dashboard');
          const outDash = path.resolve(distDir, 'dashboard');
          const dashFiles = ['index.html', 'dashboard.css', 'dashboard.js'];
          if (fs.existsSync(srcDash)) {
            fs.mkdirSync(outDash, { recursive: true });
            for (const file of dashFiles) {
              const srcFile = path.join(srcDash, file);
              if (fs.existsSync(srcFile)) {
                fs.copyFileSync(srcFile, path.join(outDash, file));
              }
            }
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    esbuild: isProd
      ? {
          drop: ['console', 'debugger'],
          legalComments: 'none',
        }
      : undefined,
    build: {
      sourcemap: false,
      minify: 'esbuild' as const,
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
