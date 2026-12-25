package stories

import "testing"

func TestRankStickerShape(t *testing.T) {
	for caption, want := range map[string]bool{
		`{"v":2,"text":"a","stickers":[{"type":"rank","game":"chess","look":"place","scope":"friends","place":1,"points":1216,"played":20,"won":12,"streak":3}]}`: true,
		`{"v":2,"stickers":[{"type":"rank","game":"chess","look":"points","place":1,"points":0}]}`:                                                                true,
		`{"v":2,"stickers":[{"type":"rank","look":"place","place":1,"points":1000}]}`:                                                                             false,
		`{"v":2,"stickers":[{"type":"rank","game":"chess","place":1,"points":1000}]}`:                                                                             false,
		`{"v":2,"stickers":[{"type":"rank","game":"chess","look":"place","place":0,"points":1000}]}`:                                                              false,
		`{"v":2,"stickers":[{"type":"rank","game":"chess","look":"place","place":1,"points":-1}]}`:                                                                false,
	} {
		if got := validateStickers(caption); got != want {
			t.Errorf("%s: %v, want %v", caption, got, want)
		}
	}
}
