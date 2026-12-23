# Closet

![The app icon: a white T-shirt floating under a spotlight in a wooden closet](icons/icon-192.png)

A lit wooden closet that tracks what you wear. Clothes float over a pedestal and sway like real fabric, turn grey once worn, and come back clean on laundry day. It is a web app for iPhone: open it in Safari, add it to the Home Screen, and it works offline.

## Try it on this computer

1. `npm start`
2. Open http://localhost:4174

Nothing needs installing except Node.

## Publish a change

1. `npm run stamp` so phones notice the new version
2. `npm test`
3. Commit and push to `main`

## Where things are

| File | What is in it |
| --- | --- |
| `index.html` | The screens, the style, the categories and the wear limits |
| `cloth.js` | The moving clothes: fabric physics, light, and photos made to sway |
| `art.js` | Pictures of each garment, rendered in 3D as white cloth so the app can color them |
| `store.js` | Saving, and backup files |
| `room-tall.webp`, `room-wide.webp` | The wooden cabinet, for phones and for wide screens |
| `sw.js` | Offline use. Every file the app needs is listed here |

Clothes, photos and wears are saved only on the phone. They are never sent anywhere. Use **Rules > Backup** to save a copy.
