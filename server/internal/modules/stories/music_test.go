package stories

import (
	"errors"
	"strings"
	"testing"
)

func TestRequestedMusicNoneWhenURLEmpty(t *testing.T) {
	m, err := requestedMusic(KindImage, CreateRequest{MusicURL: "  ", MusicTitle: "x"})
	if err != nil || m != nil {
		t.Fatalf("got %v, %v; want nil, nil", m, err)
	}
}

func TestRequestedMusicKeepsTrack(t *testing.T) {
	m, err := requestedMusic(KindText, CreateRequest{
		MusicURL: " /api/media/abc ", MusicTitle: "  Song  ", MusicStartMs: 12000,
	})
	if err != nil {
		t.Fatal(err)
	}
	if m.URL != "/api/media/abc" || m.Title != "Song" || m.StartMs != 12000 {
		t.Fatalf("got %+v", m)
	}
}

func TestRequestedMusicRefusesVoiceStoryAndNegativeStart(t *testing.T) {
	if _, err := requestedMusic(KindAudio, CreateRequest{MusicURL: "/api/media/a"}); !errors.Is(err, ErrInvalidMusic) {
		t.Fatalf("voice story: %v", err)
	}
	if _, err := requestedMusic(KindVideo, CreateRequest{MusicURL: "/api/media/a", MusicStartMs: -1}); !errors.Is(err, ErrInvalidMusic) {
		t.Fatalf("negative start: %v", err)
	}
}

func TestRequestedMusicCapsTitleByCharacters(t *testing.T) {
	m, err := requestedMusic(KindImage, CreateRequest{
		MusicURL: "/api/media/a", MusicTitle: strings.Repeat("é", MusicTitleMax+10),
	})
	if err != nil {
		t.Fatal(err)
	}
	if n := len([]rune(m.Title)); n != MusicTitleMax {
		t.Fatalf("title has %d characters, want %d", n, MusicTitleMax)
	}
}

func TestMusicOfOmitsEmpty(t *testing.T) {
	if musicOf(row{}) != nil {
		t.Fatal("a story without music must not carry one")
	}
	url, title := "/api/media/a", "Song"
	got := musicOf(row{MusicURL: &url, MusicTitle: &title, MusicStartMs: 3000})
	if got == nil || got.URL != url || got.Title != title || got.StartMs != 3000 {
		t.Fatalf("got %+v", got)
	}
}
