# {{name}}

A filter that is a small program: `prism.sksl` runs for each point of the picture, thirty times a second, on the graphics
card of the phone. It works on photos, on videos and in lives.

```sh
npx zwo dev      # your filter on phones on this screen, on sample pictures or through your camera
npx zwo test     # draws it and looks at the colours that come out (tests/filter.test.ts)
npx zwo check    # what the gallery would say of it, with the line of what does not compile
npx zwo submit   # to the review, and from there to the gallery
```

Change a number in `prism.sksl` and save: the phones change with it. When it does not compile they keep the last one that
did, and say the line.

- The language is SkSL, the one of Skia. It is almost GLSL: `half4 main(float2 at)` gives the colour of the point `at`.
- `filter.json` gives it its numbers, in `"with"`. A number that begins with `$` is a control that people move.
- A phone has 16 ms for each picture. What costs is `image.eval`: this one looks 21 times, and 64 is the most.
- Colours are premultiplied, from 0 to 1, as a screen has them. Say `"linear": true` in a step to add light as it is.
