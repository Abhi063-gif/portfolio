// Copies the browser libraries from node_modules into /vendor so the site works on any static host.
// Run after updating three, gsap or motion: npm run vendor
import fs from 'fs'; import path from 'path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const files = {
  'node_modules/three/build/three.module.js': 'vendor/three/build/three.module.js',
  'node_modules/three/build/three.core.js': 'vendor/three/build/three.core.js',
  'node_modules/three/examples/jsm/environments/RoomEnvironment.js': 'vendor/three/examples/jsm/environments/RoomEnvironment.js',
  'node_modules/three/LICENSE': 'vendor/three/LICENSE',
  'node_modules/gsap/dist/gsap.min.js': 'vendor/gsap.min.js',
  'node_modules/gsap/dist/ScrollTrigger.min.js': 'vendor/ScrollTrigger.min.js',
  'node_modules/motion/dist/motion.js': 'vendor/motion.js',
};
for (const [from, to] of Object.entries(files)) {
  const dst = path.join(root, to); fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(path.join(root, from), dst); console.log('copied', to);
}
