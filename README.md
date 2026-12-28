# akrayi

A 3D hotel lobby that is also a shop. Built with Three.js and Vite, no framework.

**Status: design preview.** Product names, prices, fabrics and the contact email are placeholders. No real payments are taken.

## Rooms and links you can share

| Link ending | What it is |
| --- | --- |
| `#lobby` | Wallpaper, chandelier, staircase, rug |
| `#closet` or `#closet/gown` | The whole Royal Closet, or one piece up close |
| `#mirror` | Digital double, camera scan, live reflection |
| `#walk` | Walk the lobby as your double |
| `#niche` | The mannequin, which is the checkout |
| `#phone` | Rotary dial, customer service |
| `#perfume` | Gold platter, five hints about what comes next |
| `#cards` | Trade cards collected from orders |
| `#booth` | Photobooth strip |

## Where to change things

- `src/products.js`: names, prices, copy, email, currency, Stripe address
- `src/textures.js`: wallpaper, rugs, woven borders (all drawn in code, thread by thread)
- `src/couture.js`: fabrics, skin and hair colours, poses
- `src/emblem.js`: the house emblem, used on the dress forms and photo strips
- `src/music.js`: the buzuq, an original tune in maqam Kurd, written as plain notes
- `src/world/`: the lobby, the closet and every prop
- `src/style.css`: colours and type for the paper slips

## Run it

```bash
npm install
npm run dev
```

`npm run build` writes the finished site to `dist`. The live site is the `gh-pages` branch:

```bash
npm run deploy
```

## The mirror

The camera picture is read on the visitor's own device with MediaPipe Pose, served from this repo. Nothing is uploaded, recorded or stored. The browser needs HTTPS and permission. The fit and the size suggestion are estimates.

## Turning on Stripe

The site is static, so a small server function has to create the payment page. One is ready in `supabase/functions/checkout`. **It has not been deployed or tested against a live account.**

1. In Stripe, create a price for each piece and set its lookup key to the product id (`gown`, `coat`, `slip`, `corset`, `skirt`, `cape`, `blouse`, `trousers`).
2. Deploy the function with the secrets `STRIPE_SECRET_KEY` and `SITE_URL`, with JWT checking off so shoppers can reach it.
3. Put its address in `checkoutEndpoint` in `src/products.js`.

Stripe holds the prices, so they cannot be changed from the browser. Fulfil orders from the Stripe dashboard or a webhook, never from the return link.

## The clothes

`tools/build_couture.py` drapes each pattern over a body with a small cloth simulation and packs the result into `public/models`. The body comes from the MakeHuman base mesh and targets, released CC0. The garments are concept shapes, not production patterns.
