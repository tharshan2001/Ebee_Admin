---
name: live-scenes
description: Designs and builds Ebee's animated live scenes, such as the truck on its road, the safe with money and the order's journey. Use when a page in this admin should show what is happening as a small moving picture instead of a stepper, a stat row or a list, or when changing one of the scenes that exist.
---

# Live scenes

A live scene is a small picture of real things that shows the current state of the business and moves when that state changes. It replaces numbers and steps the reader would otherwise have to work out. It is not decoration: if nothing in the data moves, the page does not need a scene.

## The scenes we have

| Scene | Page | Code |
|---|---|---|
| An order's goods, carton and truck | Order detail | `src/components/orders/scene/` |
| The truck on its road, one sign per order | Dashboard, Active trips | `src/components/dashboard/trips/` |
| The safe, with money owed on both sides | Finance overview | `src/components/finance/vault/` |
| The North and East in honeycomb, one cell per open order | Orders | `src/components/orders/island/` |
| The warehouse, whose door opens when you sign in | Sign in | `src/components/login/` |
| Mr. Buzz, who tapes a package for each new delivery | Delivery | `src/components/delivery/packing/` |

Read the closest one before starting. New scenes share its look, timing and structure.

## 1. Find the picture

1. **Read the page and its data first.** List what the feed or endpoint really sends. A scene may only show what the data knows.
2. **Pick one everyday thing that already means it.** Deliveries are a truck on a road. Cash is a safe. The reader should understand it without a legend.
3. **Give every part of the picture a meaning.** One sign is one order. One bundle is the same amount in every pile. Drop anything that stands for nothing.
4. **Write one sentence per event:** "a customer pays, so their bundle flies into the safe". An event you can't write that way gets no animation.
5. **Decide the quiet states too:** nothing there, loading, failed to load, connection lost, finished, finished with failures.

## 2. Style rules

- **True proportions.** Pick a scale and keep to it: the truck is 4.6 m and 250 px, so a 90 cm carton is 48 px. To show something small, move the camera closer. Never enlarge the thing.
- **Realistic, not cartoonish.** Objects are 3D renders with soft light and real materials. No faces, no outlines, no bouncing.
- **Mr. Buzz is the one exception**, and only when he is asked for. Cut him from his sheet, never redraw him: follow `docs/mascot-poses.md`.
- **Calm colours.** The background is `color-mix(in oklch, var(--brand-green) 9%, white)`, with a pale grey-green ground. On the dashboard it is pale grey (`trips/road.css`), because a big mint area there made the whole page look green. Colour is for meaning: green is done, red is failed or overdue, amber is a warning, grey is not here yet.
- **Few words.** A name, one figure, one short status. Say each fact once: if the picture or a row says it, the caption doesn't.
- **No steppers, progress bars, stat cards, pills or slogans** around the scene.
- **Our logo is the bee**, straight on the object, with no box behind it.
- **Our own pictures only.** Never use a stock or watermarked image. Take the idea and render our own.
- **Humour belongs in the empty state.** With no trips the truck naps until a carton bumps it; an empty safe has a moth. An error is never a joke: it says plainly what could not load.

## 3. Motion rules

- **Live only.** The scene moves when the data changes, and otherwise stands still.
- **One replay, when the app opens.** The story so far may play once per app load, in under 9 seconds, however long the story is. Coming back to the page shows the final state at once.
- **Vehicles drive.** They pull away, hold their speed and brake (`drive` in the stage files). Wheels turn by the distance covered.
- **Things take the path they would really take.** A carton goes out of the truck's door, then down. Money leaves the pile it came from.
- **Updates that come faster than the animation are simply shown.** Never queue them.
- **The user's choice wins.** After someone picks an item, other items' updates don't take the scene away for 30 seconds.
- **Loops rest.** An idle joke plays once, then is quiet for about 9 seconds.
- **Reduced motion and hidden tabs** go straight to the final state.

Typical times: a drive 1.9 s, unloading 0.85 s, a flight 0.95 s, a slide between items 0.52 s, a pop 0.4 s.

## 4. Mock it up first

Build one standalone HTML file and get it approved before touching the app.

- Embed the font and pictures, and use the real colours from `src/index.css`.
- Put it in the page it belongs to, at its real size, with believable figures.
- Under it, add buttons marked "not part of the design" for **every event and every state**, plus reload and reduced motion.
- Look at screenshots halfway through each movement, not only at the end.
- When asked to simplify, remove repeats first, then labels, then colours.

## 5. Make the pictures

The 3D sources live outside this repo, in `../ebee-truck-render/`: a three.js page per object, and a Node script that opens it in Playwright and saves transparent PNGs.

- Reuse the same lights, tone mapping and shadow ground, so new objects match the old ones.
- **Objects that stack or sit inside others:** render with an orthographic camera. One picture of a bundle is then right wherever it stands. Turn room coordinates into pixels with the camera's own axes.
- **Something that turns or opens:** render about 12 frames into one sheet and step `background-position`.
- Leave the loose object's own shadow out of its picture, and draw the shadow under the pile in CSS.
- Check that nothing is cropped, then save as WebP at twice the size shown. Aim for under 120 KB per picture. Put it in `src/assets/<area>/`.

## 6. Build it

Keep three parts separate:

| Part | Does | Example |
|---|---|---|
| **State** (`.ts`, pure) | Compares the old data with the new and says what happened | `follow.ts`, `money.ts` |
| **Stage** (`.ts`, no React) | Moves the elements | `road.ts`, `vault.ts`, `stage.ts` |
| **Component** (`.tsx`) | Draws the frame, captions and links, and hands changes to the stage | `TripRoad.tsx`, `MoneyVault.tsx` |

The stage has one function that draws the final state, and movements that end in it:

```ts
const show = (state) => { /* everything where it belongs, no motion */ }

const begin = () => {
  const id = ++run
  return (ms, frame) => new Promise(resolve => {
    const from = performance.now()
    const step = now => {
      if (id !== run) return // something newer started
      const k = Math.min(Math.max((now - from) / ms, 0), 1)
      frame?.(k)
      if (k < 1) requestAnimationFrame(step)
      else resolve()
    }
    requestAnimationFrame(step)
  })
}
```

Every movement starts by calling `show` with the old state and must finish exactly where `show` puts the new one. Raising `run` cancels whatever is playing.

- Animate only `translate`, `rotate`, `scale` and `opacity`.
- Set `data-moving="<kind>"` on the scene while it moves and remove it after. Tests wait on it.
- Create the stage in `useLayoutEffect`, so nothing flashes in the wrong place.
- Prefix the CSS with the scene's class and its keyframes with its name.
- Use the live topics and endpoints that exist. Load again after the connection comes back, because missed messages are never sent again.
- Give the scene a text label for screen readers. Keep the figures and links as real text, outside the picture. Mark the rest `aria-hidden`.

### Mistakes already made

- **The replay was skipped in development.** Strict Mode mounts twice, and the first mount had used up the replay. Remember when it opened and allow 500 ms.
- **A new width ended the animation.** A scrollbar appearing while the page loads changes the width. Move the camera on resize; never redraw or stop.
- **Children vanished under a filter.** `filter` makes an element the box its absolute children are placed in. Give that element a real position.
- **Two scenes overlapped while sliding.** Each sliding layer needs its own `overflow: hidden`.
- **The feed only sends counts.** It can't say where an earlier failure happened. Choose a neutral place and say so in the PR; don't invent an order.

## 7. Check it

Add a Playwright spec (`e2e/active-trips.spec.ts` and `e2e/finance-overview.spec.ts` show how to send live messages to the page). Cover:

- [ ] each event, ending with the right figures and the right number of objects
- [ ] the replay plays once, survives a new width, and does not play on coming back
- [ ] an update during a movement, and several updates at once
- [ ] empty, failed to load and lost connection; a failure never reads as empty
- [ ] reduced motion: nothing moves and the final state is right
- [ ] none, one and many items (30 orders), long names, and a 1280 px wide window
- [ ] no leftover elements after a movement, and no console errors

Then look at screenshots of the real page: the start, the middle of a movement, and the end.
