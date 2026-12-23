import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
export const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const NM = [process.env.VAISSEAU_NM, path.join(SRC, 'node_modules')].find(p => p && fs.existsSync(p));
const req = createRequire(path.join(NM, 'x.js'));
export const esbuild = req('esbuild');
export const puppeteer = req('puppeteer-core');
export const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export const bundle = async (entry, minify = false) => (await esbuild.build({ entryPoints: [entry], bundle: true, write: false, format: 'iife', nodePaths: [NM], minify, target: 'es2022', charset: 'utf8', legalComments: 'none', logLevel: 'error' })).outputFiles[0].text;
export const launch = (w = 1920, h = 1080, extra = []) => puppeteer.launch({ executablePath: CHROME, headless: 'new', defaultViewport: { width: w, height: h }, protocolTimeout: 600000,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-frame-rate-limit', '--disable-gpu-vsync', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars', ...extra] });
