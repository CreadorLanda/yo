package activityfeed

import (
	"reflect"
	"strings"
	"testing"
)

func TestMentions(t *testing.T) {
	got := Mentions("@Ana look, @bia_poll. and mail@ana.com, @ana again")
	if want := []string{"ana", "bia_poll"}; !reflect.DeepEqual(got, want) {
		t.Fatalf("Mentions = %v, want %v", got, want)
	}
	if got := Mentions("no one here"); len(got) != 0 {
		t.Fatalf("Mentions = %v, want none", got)
	}
}

func TestTrim(t *testing.T) {
	long := strings.Repeat("é", PreviewMax+10)
	if got := []rune(Trim(long)); len(got) != PreviewMax {
		t.Fatalf("Trim kept %d runes, want %d", len(got), PreviewMax)
	}
	if Trim("  hi  ") != "hi" {
		t.Fatal("Trim should strip spaces")
	}
}
