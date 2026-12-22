This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Studio monitor

Each cartridge loads its project in an iframe. The studio owns the bezel and controls. The embedded page owns the pointer and keyboard events while it has focus, so the studio can't change the cursor there by itself. The pixel cursor shows only over the screen, and the bezel and controls keep the normal one. The original Open site and Eject buttons remain available above the screen.

The iframe starts loading on the click, before the camera moves, and the frame fades in around a loading screen where the 3D tube already is. The website fades in over that half a second after its script announces it, or at its full load if that comes first, so a slow image or script doesn't hold it back.

Each cartridge site carries a small script in its `<head>` that turns on the pixel cursor and Escape to eject inside its page: `studio-monitor.tsx` in the five Next.js sites and `website/studio-monitor.js` in Get Out Of Bed. A new cartridge site can copy one of those, or load the hosted version. Escape stays with the site while someone is typing, in a pop-up or full screen, or when it closes something there.

```html
<script src="https://maxwinterleinweber.com/studio-monitor.js"></script>
```

1. The page posts `studio:ready` to its parent before its first paint, and the monitor switches its screen on.
2. The studio replies with `studio:monitor`, and the page changes its cursor.

The script stays inactive on direct visits. It accepts the reply only from the production portfolio origin or its www alias. The portfolio accepts messages only from the active iframe and the origin in `src/components/console/projects.ts`. It treats a site's www and bare domains as the same site, but use the final URL after redirects for that entry, since a redirect delays loading. After changing `public/monitor-cursor.svg`, update the copy inside each script.
