import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

const requiredFiles = [
  'public/index.html',
  'public/admin/index.html',
  'public/favicon.svg',
  'public/css/fonts.css',
  'public/css/tokens.css',
  'public/css/styles.css',
  'public/css/admin.css',
  'public/js/app.js',
  'public/js/admin.js',
  'public/js/admin-api.js',
  'public/js/admin-project-images.js',
  'public/js/admin-profile-photo.js',
  'public/js/utils.js',
  'public/js/animations.js',
  'public/js/three-hero.js',
  'public/vendor/gsap.min.js',
  'public/vendor/ScrollTrigger.min.js',
  'public/vendor/three.module.js',
  'public/vendor/three.core.js',
  'public/assets/fonts/plus-jakarta-sans-latin-700-normal.woff2',
  'public/assets/fonts/plus-jakarta-sans-latin-800-normal.woff2',
  'public/assets/fonts/manrope-latin-400-normal.woff2',
  'public/assets/fonts/jetbrains-mono-latin-400-normal.woff2',
  'public/assets/images/ajeesha-portrait.webp',
  'public/assets/images/ajeesha-portrait.png',
  'functions/_middleware.js',
  'functions/robots.txt.js',
  'functions/sitemap.xml.js',
  'migrations/0001_initial_schema.sql',
  'migrations/0002_seed_initial_data.sql',
  'migrations/0003_project_images_enhancement.sql',
];

let failed = false;
for (const rel of requiredFiles) {
  const full = join(process.cwd(), rel);
  if (!existsSync(full) || statSync(full).size === 0) {
    console.error(`MISSING OR EMPTY: ${rel}`);
    failed = true;
  }
}

if (failed) {
  process.exit(1);
}

console.log(`Production asset verification passed (${requiredFiles.length} required files verified).`);
