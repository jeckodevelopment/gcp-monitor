import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {build} from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const tempOutDir = path.resolve(rootDir, '.standalone-tmp');
const standaloneOutDir = path.resolve(rootDir, 'dist-standalone');
const publicDir = path.resolve(rootDir, 'public');

process.env.NODE_ENV = 'production';

async function buildStandalone() {
  fs.rmSync(tempOutDir, {recursive: true, force: true});

  await build({
    root: rootDir,
    configFile: false,
    mode: 'production',
    base: './',
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': rootDir,
      },
    },
    build: {
      outDir: tempOutDir,
      emptyOutDir: true,
      cssCodeSplit: false,
      assetsInlineLimit: 100_000_000,
      rollupOptions: {
        output: {
          format: 'iife',
          name: 'MonitorCloudItalia',
          inlineDynamicImports: true,
        },
      },
    },
  });

  const htmlPath = path.join(tempOutDir, 'index.html');
  let html = fs.readFileSync(htmlPath, 'utf8');

  // Inline all built CSS files into <style>
  html = html.replace(
    /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*>/gi,
    (_match, href) => {
      const cleanHref = href.replace(/^\.\//, '');
      const cssFile = path.join(tempOutDir, cleanHref);
      if (!fs.existsSync(cssFile)) return '';
      const css = fs.readFileSync(cssFile, 'utf8').replace(/<\/style>/gi, '<\\/style>');
      return `<style>${css}</style>`;
    },
  );

  // Extract JS script references, remove module tags from <head>, and inline as classic <script> before </body>
  const inlinedScripts = [];
  html = html.replace(
    /<script\b[^>]*src=["']([^"']+)["'][^>]*><\/script>/gi,
    (_match, src) => {
      const cleanSrc = src.replace(/^\.\//, '');
      const jsFile = path.join(tempOutDir, cleanSrc);
      if (fs.existsSync(jsFile)) {
        const js = fs
          .readFileSync(jsFile, 'utf8')
          .replace(/<\/script>/gi, '<\\/script>');
        inlinedScripts.push(js);
      }
      return '';
    },
  );

  if (inlinedScripts.length === 0) {
    throw new Error('Nessun bundle JavaScript trovato per la build standalone.');
  }

  const combinedScriptTag = `<script>\n${inlinedScripts.join('\n')}\n</script>`;
  html = html.replace('</body>', () => `${combinedScriptTag}\n</body>`);

  fs.mkdirSync(standaloneOutDir, {recursive: true});
  fs.mkdirSync(publicDir, {recursive: true});

  const standaloneFile = path.join(
    standaloneOutDir,
    'monitor-cloud-italia.html',
  );
  const publicDownloadFile = path.join(publicDir, 'monitor-cloud-italia.html');

  fs.writeFileSync(standaloneFile, html, 'utf8');
  fs.writeFileSync(publicDownloadFile, html, 'utf8');
  fs.rmSync(tempOutDir, {recursive: true, force: true});

  const sizeKb = Math.round(fs.statSync(standaloneFile).size / 1024);
  console.log(
    `Standalone HTML generato (${sizeKb} KB): ${standaloneFile} e ${publicDownloadFile}`,
  );
}

buildStandalone().catch((err) => {
  console.error('Errore generazione HTML standalone:', err);
  process.exit(1);
});
