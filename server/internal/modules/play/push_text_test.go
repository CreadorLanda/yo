package play

import (
	"testing"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/play/engine"
)

func TestGameNamesAreOurs(t *testing.T) {
	want := map[string][4]string{
		"en": {"Maka", "Chess", "Checkers", "4 in a row"},
		"pt": {"Maka", "Xadrez", "Damas", "4 em linha"},
	}
	for lang, names := range want {
		for i, id := range []string{engine.GameMaka, engine.GameChess, engine.GameCheckers, engine.GameConnect4} {
			if got := gameNames[lang][id]; got != names[i] {
				t.Errorf("%s %s: %q", lang, id, got)
			}
		}
	}
}
