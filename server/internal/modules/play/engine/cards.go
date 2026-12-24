package engine

import (
	"math/rand/v2"
	"slices"
	"strconv"
)

// The four suits: copas, ouros, espadas, paus. Sent, so they never change.
var suits = []string{"h", "d", "s", "c"}

// card is one of a deck of fifty-two. The id is its place in a new deck: it
// says what the card is, so it is sent only with a card someone may see.
type card struct {
	ID   int    `json:"id"`
	Suit string `json:"suit"`
	// Rank is 2 to 14. What beats what is for each game to say.
	Rank int `json:"rank"`
}

const (
	jack  = 11
	queen = 12
	king  = 13
	ace   = 14
)

func (c card) String() string {
	if name, ok := map[int]string{jack: "J", queen: "Q", king: "K", ace: "A"}[c.Rank]; ok {
		return name + c.Suit
	}
	return strconv.Itoa(c.Rank) + c.Suit
}

// frenchDeck is the fifty-two cards, in order and without jokers.
func frenchDeck() []card {
	deck := make([]card, 0, 52)
	for _, suit := range suits {
		for rank := 2; rank <= ace; rank++ {
			deck = append(deck, card{ID: len(deck) + 1, Suit: suit, Rank: rank})
		}
	}
	return deck
}

func shuffle(cards []card, rnd *rand.Rand) {
	rnd.Shuffle(len(cards), func(i, j int) { cards[i], cards[j] = cards[j], cards[i] })
}

// played is a card on the table and whose it is.
type played struct {
	By   string `json:"by"`
	Card card   `json:"card"`
}

// ofSuit is the cards of a hand that follow a suit. Any does when there is none.
func ofSuit(hand []card, suit string) []card {
	out := []card{}
	for _, c := range hand {
		if suit == "" || c.Suit == suit {
			out = append(out, c)
		}
	}
	return out
}

func cardIDs(cards []card) []int {
	out := make([]int, 0, len(cards))
	for _, c := range cards {
		out = append(out, c.ID)
	}
	return out
}

// take removes a card from a hand. Not found is false, and the hand as it was.
func take(hand []card, id int) (card, []card, bool) {
	i := slices.IndexFunc(hand, func(c card) bool { return c.ID == id })
	if i < 0 {
		return card{}, hand, false
	}
	return hand[i], slices.Delete(slices.Clone(hand), i, i+1), true
}
