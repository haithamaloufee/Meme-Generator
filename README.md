# Meme Generator

A polished React + Vite meme generator that pulls templates from Imgflip, lets users add captions instantly, and is prepared for deployment on common static hosts.

## Included in this version

- Responsive editor and preview layout
- Safe fallback template when the API is unavailable
- Loading and error states for template fetching
- HTTPS-safe default image URL
- Relative asset paths for easier static hosting
- Ready-to-use deployment files for Vercel and Netlify

## Stack

- React 19
- Vite 7
- ESLint 9

## Local development

```bash
npm install
npm run dev
```

## Quality checks

```bash
npm run lint
npm run build
```

## Deployment

### Vercel

This project includes `vercel.json`.

- Build command: `npm run build`
- Output directory: `dist`

### Netlify

This project includes `public/_redirects`.

- Build command: `npm run build`
- Publish directory: `dist`

### Any static host

Run `npm run build` and upload the contents of `dist/`.
The Vite base path is set to `./`, which makes the build friendlier for simple static hosting and shared file delivery.

## Suggested next features

- Export the final meme as PNG
- Search templates by name
- Save recent memes locally
- Add an Arabic UI toggle
- Add copy/share actions for social posting
