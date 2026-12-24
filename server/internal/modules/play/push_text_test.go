package play

import (
	"testing"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/play/engine"
)

func TestGameNamesAreOurs(t *testing.T) {
	want := map[string][5]string{
		"en": {"Maka", "Chess", "Checkers", "4 in a row", "Kota"},
		"pt": {"Maka", "Xadrez", "Damas", "4 em linha", "Kota"},
	}
	for lang, names := range want {
		for i, id := range []string{engine.GameMaka, engine.GameChess, engine.GameCheckers, engine.GameConnect4, engine.GameLife} {
			if got := gameNames[lang][id]; got != names[i] {
				t.Errorf("%s %s: %q", lang, id, got)
			}
		}
	}
}
