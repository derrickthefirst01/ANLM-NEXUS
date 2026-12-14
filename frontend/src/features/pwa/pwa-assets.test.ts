import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const clientDir = process.cwd();
const publicDir = resolve(clientDir, 'public') + '/';

interface ManifestIcon {
  src: string;
  sizes: string;
  type: string;
  purpose?: string;
}

interface Manifest {
  name: string;
  short_name: string;
  start_url: string;
  scope: string;
  display: string;
  theme_color: string;
  background_color: string;
  icons: ManifestIcon[];
}

function readManifest(): Manifest {
  return JSON.parse(readFileSync(`${publicDir}manifest.webmanifest`, 'utf8')) as Manifest;
}

function pngSize(path: string): { width: number; height: number } {
  const bytes = readFileSync(path);
  const signature = bytes.subarray(0, 8).toString('hex');
  expect(signature).toBe('89504e470d0a1a0a');
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

describe('PWA assets', () => {
  it('declares a standalone, branded manifest', () => {
    const manifest = readManifest();
    expect(manifest.name).toBe('ANLM NEXUS — Integrated Child Management');
    expect(manifest.short_name).toBe('ANLM NEXUS');
    expect(manifest.start_url).toBe('/');
    expect(manifest.scope).toBe('/');
    expect(manifest.display).toBe('standalone');
    expect(manifest.theme_color).toBe('#7C1214');
    expect(manifest.background_color).toBe('#F7F4F3');
  });

  it('includes 192, 512 and maskable icons with matching PNG dimensions', () => {
    const manifest = readManifest();
    const bySize = new Map(manifest.icons.map((icon) => [icon.sizes, icon]));

    const icon192 = bySize.get('192x192');
    const icon512 = bySize.get('512x512');
    const maskable = manifest.icons.find((icon) => icon.purpose === 'maskable');

    expect(icon192).toBeDefined();
    expect(icon512).toBeDefined();
    expect(maskable?.sizes).toBe('512x512');

    expect(pngSize(publicDir + icon192!.src.replace(/^\//, ''))).toEqual({ width: 192, height: 192 });
    expect(pngSize(publicDir + icon512!.src.replace(/^\//, ''))).toEqual({ width: 512, height: 512 });
    expect(pngSize(publicDir + maskable!.src.replace(/^\//, ''))).toEqual({
      width: 512,
      height: 512,
    });
    expect(pngSize(`${publicDir}icons/apple-touch-icon.png`)).toEqual({ width: 180, height: 180 });
  });

  it('links the manifest and Apple touch icon from index.html', () => {
    const html = readFileSync(resolve(clientDir, 'index.html'), 'utf8');
    expect(html).toContain('rel="manifest" href="/manifest.webmanifest"');
    expect(html).toContain('rel="apple-touch-icon" href="/icons/apple-touch-icon.png"');
    expect(html).toContain('viewport-fit=cover');
  });

  it('never caches API responses in the service worker', () => {
    const sw = readFileSync(`${publicDir}sw.js`, 'utf8');
    expect(sw).toContain("url.pathname.startsWith('/api/')");
    expect(sw).toContain('Never cache API traffic');
    expect(sw).toContain("request.mode === 'navigate'");
    expect(sw).toContain('caches.open(SHELL_CACHE)');
    expect(sw).toContain('// __PRECACHE_START__');
    expect(sw).toContain('// __PRECACHE_END__');
    expect(sw).toContain("const VERSION = 'anlm-nexus-dev';");
  });
});
