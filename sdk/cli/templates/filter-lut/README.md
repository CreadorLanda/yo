# {{name}}

A filter of colour for the camera of Zwo: it works on photos, on videos and in lives.

```sh
npx zwo dev      # your filter on phones on this screen, on sample pictures or through your camera
npx zwo test     # draws it and looks at the colours that come out (tests/filter.test.ts)
npx zwo check    # what the gallery would say of it
npx zwo submit   # to the review, and from there to the gallery
```

## Another look

`look.png` is a table: for each colour that the camera sees, the one that comes out. To make your own:

1. Open a photo in any editor, and on top of it paste `tools/neutral.png`, a table that changes nothing.
2. Change the light and the colours until you like the photo. Whatever is done to the photo is done to the table.
   Only colours: no blur, no grain and no vignette, which are not in a table.
3. Cut the table out, 1024 by 32 points, and save it as a PNG over `look.png`.

The phones on your screen change as you save. A table of 512 by 512, as other apps use, works too.

`filter.json` says the steps and what people can change. All of this folder goes in the package: `tools/` and this file may be
deleted before you publish.
