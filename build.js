import { build } from 'esbuild';

await build({
  entryPoints: ['client/app.jsx'],
  bundle: true,
  minify: true,
  target: ['es2020'],
  outdir: 'public',
  assetNames: 'assets/[name]-[hash]',
  loader: { '.woff2': 'file', '.woff': 'file', '.png': 'dataurl' },
  logLevel: 'warning'
});
