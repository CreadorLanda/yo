package play

import (
	"testing"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/play/engine"
)

func TestGameNamesAreOurs(t *testing.T) {
	want := map[string][6]string{
		"en": {"Maka", "Chess", "Checkers", "4 in a row", "Burro", "Kota"},
		"pt": {"Maka", "Xadrez", "Damas", "4 em linha", "Burro", "Kota"},
	}
	for lang, names := range want {
		for i, id := range []string{engine.GameMaka, engine.GameChess, engine.GameCheckers, engine.GameConnect4, engine.GameBurro, engine.GameLife} {
			if got := gameNames[lang][id]; got != names[i] {
				t.Errorf("%s %s: %q", lang, id, got)
			}
		}
		for _, r := range engine.All() {
			if gameNames[lang][r.ID()] == "" {
				t.Errorf("%s: %s has no name", lang, r.ID())
			}
		}
	}
}
