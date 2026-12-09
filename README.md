# Article showcase from DeptAI

Static review site for DeptAI article drafts.

## Contents

- `index.html` - shareable website with all three rendered articles and images
- `01-reddit-ai-market-data-justin-v2.md` - Reddit draft source
- `02-xueqiu-ai-screening-justin-v2.md` - Xueqiu draft source
- `03-x-earnings-workflow-thread-justin-v2.md` - X / Twitter draft source
- `graphics/` - generated cover and infographic images
- `graphics-aigym-style/` - retro comic style reference images
- `graphics-optimized/` - build-generated responsive AVIF, WebP, and JPEG image variants
- `build-site.mjs` - local generator for optimizing images and rebuilding `index.html`

## Rebuild

```bash
npm install
node build-site.mjs
```
