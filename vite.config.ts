import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'crypto';
import {transformSync} from 'esbuild';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

function sealProductionScript(plainCode: string, isModule: boolean): string {
  const plain = Buffer.from(plainCode, 'utf8');
  const key = crypto.randomBytes(16);
  const iv = crypto.randomBytes(16);

  let s0 = (key.readUInt32BE(0) ^ iv.readUInt32BE(0) ^ 0x9e3779b9) >>> 0;
  let s1 = (key.readUInt32BE(4) ^ iv.readUInt32BE(4) ^ 0x85ebca6b) >>> 0;
  let s2 = (key.readUInt32BE(8) ^ iv.readUInt32BE(8) ^ 0xc2b2ae35) >>> 0;
  let s3 = (key.readUInt32BE(12) ^ iv.readUInt32BE(12) ^ 0x27d4eb2f) >>> 0;

  const cipher = Buffer.allocUnsafe(plain.length);
  let mac = 0x811c9dc5 >>> 0;
  for (let i = 0; i < plain.length; i++) {
    s0 = (s0 + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s0 ^ (s0 >>> 15), 1 | s0) >>> 0;
    t = ((t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t) >>> 0;
    s1 = (Math.imul(s1 ^ (s1 >>> 13), 0x45d9f3b) + Math.imul(i + 1, 0x27d4eb2d)) >>> 0;
    s2 = (((s2 << 7) | (s2 >>> 25)) ^ t ^ s1) >>> 0;
    s3 = (Math.imul(s3 ^ s2, 0x165667b1) + (s0 >>> 3)) >>> 0;
    const maskByte = ((t >>> 16) ^ (s1 >>> 8) ^ s2 ^ (s3 >>> 11)) & 0xff;
    const b = plain[i];
    mac = Math.imul(mac ^ b, 0x01000193) >>> 0;
    cipher[i] = b ^ maskByte;
  }

  const kHex = key.toString('hex');
  const iHex = iv.toString('hex');
  const mHex = mac.toString(16).padStart(8, '0');
  const ctB64 = cipher.toString('base64');

  const execStmt = isModule
    ? 'await import(u);URL.revokeObjectURL(u);'
    : 'const s=document.createElement("script");s.src=u;s.onload=s.onerror=()=>URL.revokeObjectURL(u);(document.body||document.head).appendChild(s);';

  const loaderSrc = `(async()=>{const d=(h)=>{const a=new Uint32Array(4);for(let i=0;i<4;i++)a[i]=parseInt(h.slice(i*8,i*8+8),16)>>>0;return a;};const k=d("${kHex}"),v=d("${iHex}"),raw=atob("${ctB64}"),n=raw.length,out=new Uint8Array(n);let s0=(k[0]^v[0]^0x9e3779b9)>>>0,s1=(k[1]^v[1]^0x85ebca6b)>>>0,s2=(k[2]^v[2]^0xc2b2ae35)>>>0,s3=(k[3]^v[3]^0x27d4eb2f)>>>0,mac=0x811c9dc5>>>0;for(let i=0;i<n;i++){s0=(s0+0x6d2b79f5)>>>0;let t=Math.imul(s0^(s0>>>15),1|s0)>>>0;t=((t+Math.imul(t^(t>>>7),61|t))^t)>>>0;s1=(Math.imul(s1^(s1>>>13),0x45d9f3b)+Math.imul(i+1,0x27d4eb2d))>>>0;s2=(((s2<<7)|(s2>>>25))^t^s1)>>>0;s3=(Math.imul(s3^s2,0x165667b1)+(s0>>>3))>>>0;const m=((t>>>16)^(s1>>>8)^s2^(s3>>>11))&0xff;const b=raw.charCodeAt(i)^m;out[i]=b;mac=Math.imul(mac^b,0x01000193)>>>0;}if(mac.toString(16).padStart(8,"0")!=="${mHex}")throw new Error("Integrity error");const u=URL.createObjectURL(new Blob([out],{type:"text/javascript;charset=utf-8"}));${execStmt}})();`;

  return transformSync(loaderSrc, {
    loader: 'js',
    minify: true,
    legalComments: 'none',
  }).code.replace(/<\/script/gi, '<\\/script');
}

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
                  }).code;
                  const sealedJs = sealProductionScript(js, true);
                  fs.rmSync(jsFile, {force: true});
                  inlinedScripts.push(`<script type="module">${sealedJs}</script>`);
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
            }).code;
            const sealedDashJs = sealProductionScript(minJs, false);

            dashHtml = dashHtml.replace(
              /<link\s+rel=["']stylesheet["']\s+href=["'](?:\.\/|\/dashboard\/)?dashboard\.css["']\s*\/?>/i,
              () => `<style>${minCss}</style>`
            );
            dashHtml = dashHtml.replace(
              /<script(?:\s+type=["']module["'])?\s+src=["'](?:\.\/|\/dashboard\/)?dashboard\.js["']\s*><\/script>/i,
              () => `<script>${sealedDashJs}</script>`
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
