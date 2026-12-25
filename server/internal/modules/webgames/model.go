// Package webgames carries the games that run in a closed page (#753): it says
// which there are and hands out their files.
//
// A game is somebody else's program, even when it is ours, and is treated as
// one. The rules it is held to travel with every file (see policy), so that
// they are the same in the app, in a browser and in whatever opens the address
// by itself: it can read its own folder and nothing else, reach nobody, and
// keep nothing. What it needs from the app it asks for over a line that the app
// holds (mobile/data/web-games/bridge.ts).
//
// The games are written in /games, which puts them in content/ when it builds.
package webgames

// Manifest is a game's zwo-game.json, format "zwo.game" version 1.
type Manifest struct {
	Format  string `json:"format"`
	Version int    `json:"version"`

	ID      string `json:"id"`
	Release string `json:"release"`
	Name    string `json:"name"`
	// About says in a few words what there is to do, for each language.
	About map[string]string `json:"about"`
	Entry string            `json:"entry"`
	// Cover is the name of the pictures, with {hue} and {scheme} in the place of
	// the theme they are for.
	Cover string `json:"cover"`
	// Line is drawn over the cover of an invitation: from start to end, in
	// thousandths across and down.
	Line        [][2]int `json:"line"`
	Engine      string   `json:"engine"`
	Orientation string   `json:"orientation"`
	Players     Players  `json:"players"`
	Permissions []string `json:"permissions"`
	// Network is where the game asks to connect to. Nobody reviews that yet, so
	// a game that asks for it is not let in.
	Network   []string `json:"network"`
	AgeRating string   `json:"age_rating"`
	Locales   []string `json:"locales"`
}

type Players struct {
	Min int `json:"min"`
	Max int `json:"max"`
}

// Game is one that the server carries, as the app is told of it.
type Game struct {
	ID          string            `json:"id"`
	Release     string            `json:"release"`
	Name        string            `json:"name"`
	About       map[string]string `json:"about"`
	URL         string            `json:"url"`
	Entry       string            `json:"entry"`
	Cover       string            `json:"cover"`
	Line        [][2]int          `json:"line"`
	Orientation string            `json:"orientation"`
	Players     Players           `json:"players"`
	Permissions []string          `json:"permissions"`
	AgeRating   string            `json:"age_rating"`
	// Size is what the program weighs, without the covers: what is downloaded to play.
	Size int `json:"size"`

	// Hash is taken from every byte of the package.
	Hash string `json:"-"`
	// Path is where its files are, on whatever host hands them out.
	Path string `json:"-"`
}
