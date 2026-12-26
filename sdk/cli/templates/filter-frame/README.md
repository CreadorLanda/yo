# {{name}}

A filter with a frame: a warmer light, and a woven band above and below, the right size on any photo, video or live.

```sh
npx zwo dev      # your filter on phones on this screen, on sample pictures or through your camera
npx zwo test     # draws it and looks at the colours that come out (tests/filter.test.ts)
npx zwo check    # what the gallery would say of it
npx zwo submit   # to the review, and from there to the gallery
```

Draw your own over `band.png`. It repeats from side to side, so its right end has to meet its left one, and its top is what
touches the edge of the photo. `frame.sksl` lays it down, and measures it against the photo, never in points.

For something that lies on the picture as it is, a sticker or a signature, a step does it without a program:

```json
{ "picture": "corner.webp", "fit": "contain", "blend": "over" }
```
