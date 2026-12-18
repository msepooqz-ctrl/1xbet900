import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {transformSync} from 'esbuild';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(({mode}) => {
  const isProd = mode === 'production';
  return {
    base: isProd ? './' : '/',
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
          id: './',
          name: '1XBET - منصة الألعاب',
          short_name: '1XBET',
          description: 'منصة 1XBET للألعاب السريعة مع نظام إيداع وسحب آمن',
          theme_color: '#09203f',
          background_color: '#09203f',
          display: 'standalone',
          orientation: 'portrait',
          start_url: './',
          scope: './',
          dir: 'rtl',
          lang: 'ar',
          icons: [
            {
              src: './pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: './pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: './pwa-maskable-512x512.png',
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
          globIgnores: ['dashboard*', 'index.html', 'assets/aistudio/**'],
          navigateFallback: null,
          navigateFallbackDenylist: [/^\/dashboard/, /^\/api/],
          runtimeCaching: [
            {
              urlPattern: ({url}: {url: URL}) =>
                url.pathname.startsWith('/api') ||
                url.pathname.startsWith('/dashboard'),
              handler: 'NetworkOnly',
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
      // Produces a clean self-contained dist/ build for index.html and dashboard.html
      {
        name: 'flat-self-contained-dist',
        apply: 'build',
        enforce: 'post',
        closeBundle(error?: Error): void {
          if (error) return;
          const distDir = path.resolve(__dirname, 'dist');
          if (!fs.existsSync(distDir)) return;

          // 1) Remove unused AI Studio attachment copy
          const unusedAistudio = path.resolve(distDir, 'assets/aistudio');
          if (fs.existsSync(unusedAistudio)) {
            fs.rmSync(unusedAistudio, {recursive: true, force: true});
          }

          // 2) Copy all images from src/assets/images/ flat into dist/
          const srcImages = path.resolve(__dirname, 'src/assets/images');
          if (fs.existsSync(srcImages)) {
            for (const file of fs.readdirSync(srcImages)) {
              const srcFile = path.join(srcImages, file);
              if (fs.statSync(srcFile).isFile()) {
                fs.copyFileSync(srcFile, path.join(distDir, file));
              }
            }
          }

          // 3) Move any non-JS/CSS files out of dist/assets/ flat into dist/ and inline JS+CSS into index.html
          const distAssetsDir = path.join(distDir, 'assets');
          const indexHtmlPath = path.join(distDir, 'index.html');
          if (fs.existsSync(indexHtmlPath)) {
            let html = fs.readFileSync(indexHtmlPath, 'utf8');

            // Inline stylesheet(s)
            html = html.replace(
              /<link\s+rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*>/gi,
              (full, href: string) => {
                const clean = href.replace(/^\.?\//, '');
                const cssFile = path.join(distDir, clean);
                if (fs.existsSync(cssFile)) {
                  const minCss = transformSync(fs.readFileSync(cssFile, 'utf8'), {
                    loader: 'css',
                    minify: true,
                    legalComments: 'none',
                  }).code;
                  fs.rmSync(cssFile, {force: true});
                  return `<style>${minCss}</style>`;
                }
                return full;
              }
            );

            // Inline module script(s) right before </body> so #root is parsed and rewrite asset paths to ./
            const inlinedScripts: string[] = [];
            html = html.replace(
              /<script\s+type=["']module["'][^>]*src=["']([^"']+)["'][^>]*><\/script>/gi,
              (full, src: string) => {
                const clean = src.replace(/^\.?\//, '');
                const jsFile = path.join(distDir, clean);
                if (fs.existsSync(jsFile)) {
                  let js = fs.readFileSync(jsFile, 'utf8')
                    .replace(/\/src\/assets\/images\//g, './')
                    .replace(/(?:\.\/|\/)assets\/crash-plane[^"']*\.png/g, './crash-plane.png');
                  js = transformSync(js, {
                    loader: 'js',
                    minify: true,
                    drop: ['console', 'debugger'],
                    legalComments: 'none',
                  }).code.replace(/<\/script/gi, '<\\/script');
                  fs.rmSync(jsFile, {force: true});
                  inlinedScripts.push(`<script type="module">${js}</script>`);
                  return '';
                }
                return full;
              }
            );
            if (inlinedScripts.length > 0) {
              html = html.replace('</body>', () => `${inlinedScripts.join('\n')}\n  </body>`);
            }
            fs.writeFileSync(indexHtmlPath, html, 'utf8');
          }

          if (fs.existsSync(distAssetsDir)) {
            fs.rmSync(distAssetsDir, {recursive: true, force: true});
          }

          // 4) Build flat self-contained dist/dashboard.html (no dist/dashboard/ subfolder)
          const srcDash = path.resolve(__dirname, 'dashboard');
          const htmlPath = path.join(srcDash, 'index.html');
          const cssPath = path.join(srcDash, 'dashboard.css');
          const jsPath = path.join(srcDash, 'dashboard.js');
          if (fs.existsSync(htmlPath) && fs.existsSync(cssPath) && fs.existsSync(jsPath)) {
            let dashHtml = fs.readFileSync(htmlPath, 'utf8');
            const minCss = transformSync(fs.readFileSync(cssPath, 'utf8'), {
              loader: 'css',
              minify: true,
              legalComments: 'none',
            }).code;
            const minJs = transformSync(fs.readFileSync(jsPath, 'utf8'), {
              loader: 'js',
              minify: true,
              drop: ['console', 'debugger'],
              legalComments: 'none',
            }).code.replace(/<\/script/gi, '<\\/script');

            dashHtml = dashHtml.replace(
              /<link\s+rel=["']stylesheet["']\s+href=["'](?:\.\/|\/dashboard\/)?dashboard\.css["']\s*\/?>/i,
              () => `<style>${minCss}</style>`
            );
            dashHtml = dashHtml.replace(
              /<script(?:\s+type=["']module["'])?\s+src=["'](?:\.\/|\/dashboard\/)?dashboard\.js["']\s*><\/script>/i,
              () => `<script>${minJs}</script>`
            );
            fs.writeFileSync(path.join(distDir, 'dashboard.html'), dashHtml, 'utf8');
          }

          // 5) Remove any directories inside dist/ so every file in dist/ is 100% flat
          for (const entry of fs.readdirSync(distDir)) {
            const full = path.join(distDir, entry);
            if (fs.statSync(full).isDirectory()) {
              fs.rmSync(full, {recursive: true, force: true});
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
    esbuild:
      isProd
        ? {
            drop: ['console', 'debugger'],
            legalComments: 'none',
          }
        : undefined,
    build: {
      sourcemap: false,
      minify: 'esbuild' as const,
      rollupOptions: {
        output: {
          assetFileNames: '[name][extname]',
          chunkFileNames: '[name].js',
          entryFileNames: '[name].js',
        },
      },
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
