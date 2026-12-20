package notifications

import "testing"

func TestCleanLocale(t *testing.T) {
	cases := map[string]string{
		"pt":                 "pt",
		" pt-BR ":            "pt-BR",
		"en_US":              "en_US",
		"":                   "",
		"p":                  "",
		"pt;DROP":            "",
		"aaaaaaaaaaaaaaaaaa": "",
	}
	for in, want := range cases {
		if got := cleanLocale(in); got != want {
			t.Errorf("cleanLocale(%q) = %q, want %q", in, got, want)
		}
	}
}
