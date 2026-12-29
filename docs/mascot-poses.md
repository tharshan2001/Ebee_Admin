# Mr. Buzz in a new pose

How to put Mr. Buzz in a scene so that he still looks like the bee on the dashboard.

**The one rule: never redraw him.** Cut him from his character sheet. Every bee we drew by hand was rejected, because the shading and the face were never quite his.

## What you need

| Thing | Where |
|---|---|
| Character sheet ("Meet Buzz") | `../ebee-truck-render/mascot/sheet.png` |
| His pieces: `body.png`, `arm.png`, `wing.png` | `../ebee-truck-render/mascot/` |
| His head and seven faces | `src/components/assistant/bee/`, shown by `BeeMascot.tsx` |
| Working example: he tapes a package | `../ebee-truck-render/packing-mockup/src.html` |

`ebee-truck-render` sits next to this repo and is not in git.

## Steps

1. **Say the scene in one sentence** and get a yes. Example: "Buzz stands at a table and tapes a package."
2. **Look at the sheet.** Check his whole body, not only the face: black hoodie, two yellow cords, honeycomb logo, brown stripe, short legs, gloves with fingers, pale wings.
3. **Use the pieces we have.** The body, arm and wing come from the big waving Buzz. For another part, add its outline to `cut.py` and run `python3 cut.py`.
4. **Put the dashboard head on top.** Use the layers in `bee/`, not the head on the sheet. Then he blinks, looks around and changes face as he does on the dashboard.
5. **Move him by turning pieces.** Turn the arm at the shoulder and lean the body from the feet. Don't stretch or bend a piece.
6. **Compare before going on.** Run `python3 compare.py out.html -62 calm` (arm angle, then face) and open the page. The sheet is on the left, yours is on the right.
7. **Put him in the scene**, then look at screenshots of the start, the middle and the end of the movement.
8. **Show the mockup** and wait for a yes before building it in the app.

## Numbers that fit

All in sheet pixels, for the big waving Buzz:

| What | Value |
|---|---|
| Head layers | scale 2.09, centred on x 537, top of the head at y 187 |
| Shoulder (the arm turns here) | 436, 440 |
| Feet (the body leans here) | 537, 684 |
| Arm angle | 0 waves, -22 rests, -62 points sideways |
| Size in a 150 px strip | scale 0.222, about 135 px tall |

## Faces

`calm` is the normal one, with a closed smile. Use `happy` when something went well and `sleepy` when there is nothing to do. The others are `excited`, `thinking`, `wink` and `surprised`. Don't leave his mouth open all the time.

## When the pose isn't on the sheet

Sitting, walking or a side view can't be made from these pieces. Ask an image tool for it:

1. Attach `sheet.png` and write: *"The same character, exactly the same face, colours, hoodie and proportions. Full body, [the pose]. Plain white background, no text."*
2. Compare the result with the sheet. If the face differs, try again; don't fix it by hand.
3. Save it in the `mascot` folder and cut it as in step 3.

[page-mascot](https://koboyo.com/page-mascot) is where the idea of a bee that follows the cursor came from. It draws new characters, so don't use it to change Buzz.
