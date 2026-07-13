const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const rootDir = path.join(__dirname, '..');
const outDir = path.join(rootDir, 'out');
const apiDir = path.join(rootDir, 'src', 'app', 'api');
const apiBackupDir = path.join(rootDir, 'src', 'app', '_api_backup');
const configFile = path.join(rootDir, 'next.config.ts');
const configBackupFile = path.join(rootDir, 'next.config.ts.bak');

console.log('=== Building static site for GitHub Pages ===\n');

// Step 1: Backup and remove API directory
console.log('Step 1: Preparing API routes...');
if (fs.existsSync(apiDir)) {
  if (fs.existsSync(apiBackupDir)) {
    fs.rmSync(apiBackupDir, { recursive: true, force: true });
  }
  fs.renameSync(apiDir, apiBackupDir);
  console.log('  ✓ API routes backed up to _api_backup');
}

// Step 2: Modify next.config.ts for static export
console.log('\nStep 2: Configuring Next.js for static export...');
const staticConfig = `import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  images: {
    unoptimized: true,
  },
  trailingSlash: true,
  experimental: {
    ppr: false,
  },
};

export default nextConfig;
`;

if (fs.existsSync(configBackupFile)) {
  fs.unlinkSync(configBackupFile);
}
fs.copyFileSync(configFile, configBackupFile);
fs.writeFileSync(configFile, staticConfig, 'utf-8');
console.log('  ✓ next.config.ts updated');

// Step 3: Build static site
console.log('\nStep 3: Building static site...');
try {
  execSync('npx next build', {
    cwd: rootDir,
    stdio: 'inherit',
    timeout: 300000
  });
  console.log('  ✓ Build completed');
} catch (error) {
  console.error('  ✗ Build failed:', error.message);
  restoreOriginal();
  process.exit(1);
}

// Step 4: Add .nojekyll file
console.log('\nStep 4: Adding .nojekyll file...');
const nojekyllFile = path.join(outDir, '.nojekyll');
fs.writeFileSync(nojekyllFile, '', 'utf-8');
console.log('  ✓ .nojekyll created');

// Step 5: Restore original files
console.log('\nStep 5: Restoring original configuration...');
restoreOriginal();

function restoreOriginal() {
  if (fs.existsSync(configBackupFile)) {
    fs.copyFileSync(configBackupFile, configFile);
    fs.unlinkSync(configBackupFile);
    console.log('  ✓ next.config.ts restored');
  }
  
  if (fs.existsSync(apiBackupDir)) {
    if (fs.existsSync(apiDir)) {
      fs.rmSync(apiDir, { recursive: true, force: true });
    }
    fs.renameSync(apiBackupDir, apiDir);
    console.log('  ✓ API routes restored');
  }
}

console.log('\n=== Build complete! ===');
console.log(`Static files ready in: ${outDir}`);
console.log('\nTo deploy, run: npm run deploy');