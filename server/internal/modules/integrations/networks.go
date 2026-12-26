package integrations

import (
	"encoding/json"
	"errors"
	"fmt"
	"maps"
	"net/url"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"
	"unicode"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/connectors"
)

// Instagram and Facebook (#337): what each takes, how it is published, and how
// the messages people send there are read and answered. The parameters of every
// action are at docs.composio.dev/toolkits/instagram and /facebook.
//
// Only a professional Instagram account and a Facebook page can do any of
// this: Meta gives no such access to anyone's personal one.

// replyWindow is how long after someone's last message they can be answered.
// It is Meta's rule, for both.
const replyWindow = 24 * time.Hour

// runner runs an action as the person's account.
type runner func(action string, args map[string]any) (json.RawMessage, error)

// publication is one thing on its way to a network, with its files already
// where the network can fetch them.
type publication struct {
	kind    string
	caption string
	files   []sharedFile
}

type sharedFile struct {
	url   string
	video bool
}

// chat is a conversation there. says is what was said last, when the list came
// with it.
type chat struct {
	ref     string
	person  person
	updated time.Time
	says    []message
	// told says that says is all there is to know of it, even when empty.
	told bool
}

// message is one message, newest first in a list of them.
type message struct {
	id   string
	from person
	// handle is unique there, unlike a name. Facebook gives none.
	handle string
	at     time.Time
	text   string
	// attachment is what came with it, and file where that is.
	attachment string
	file       mediaFile
	// quotes is the message this one answers.
	quotes    string
	reactions []reaction
}

// mediaFile is something sent there. The address is the app's own and stops
// working after a while.
type mediaFile struct {
	url, preview  string
	width, height int
}

type reaction struct {
	emoji string
	by    person
}

// abilities are what can be done in a conversation there besides writing.
type abilities struct {
	Quote bool `json:"quote"`
	React bool `json:"react"`
	Photo bool `json:"photo"`
}

// network is a social app. me is who the account is there: the professional
// account, or the page.
type network interface {
	// refuses says why something cannot be published there, or "".
	refuses(kind string, videos []bool, longest time.Duration, caption string) string
	// prepare hands the files over and returns what publish needs. Doing it
	// twice shows nobody anything twice.
	prepare(run runner, me person, p publication) (string, error)
	publish(run runner, me person, p publication, container string) error
	// again says whether publishing the same container twice is harmless.
	again() bool
	// maxStory is the longest video one story takes. A longer one becomes
	// several, in order.
	maxStory() time.Duration
	// maxText is the longest answer it takes, in bytes.
	maxText() int

	chats(run runner, me person) ([]chat, error)
	// messages lists a conversation, newest first, from a cursor on. Only with
	// all does it ask for more than who said what and when: the reactions, what
	// each message answers. next is the cursor of older ones, if there are any.
	messages(run runner, me person, ref, from string, all bool) (list []message, next string, err error)
	// send answers someone, and quotes is the message it answers, if one.
	send(run runner, me person, to, text, quotes string) (id string, err error)
	sendPhoto(run runner, me person, to, address string) (id string, err error)
	// react leaves an emoji on a message, or takes it back when empty.
	react(run runner, me person, to, id, emoji string) error
	can() abilities
	// home is where the messages are at the app itself, and profile what was
	// published.
	home() string
	profile(me person) string
}

// What can be published. A channel's post is a post.
const (
	shareStory = "story"
	sharePost  = "post"
	shareReel  = "reel"
)

// Why something was not published, for the app to say in its own words.
const (
	reasonNeedsPhoto = "needs_photo"
	reasonVideoStory = "video_story"
	reasonMixed      = "mixed"
	reasonLongVideo  = "long_video"
	reasonNeedsPage  = "needs_page"
	reasonRefused    = "refused"
	reasonFormat     = "format"
	reasonGone       = "gone"
	reasonExpired    = "expired"
	reasonUnknown    = "unknown"
	reasonOff        = "disconnected"
)

const (
	// maxCarouselVideo is the longest video among several photos and videos,
	// and maxReel the longest by itself.
	maxCarouselVideo = 60 * time.Second
	maxReel          = 15 * time.Minute
)

// ── Instagram ───────────────────────────────────────────────────────────────

type instagram struct{}

func (instagram) refuses(kind string, videos []bool, longest time.Duration, _ string) string {
	switch {
	case kind == shareStory && longest > maxReel:
		return reasonLongVideo
	case kind == shareStory:
		return ""
	case len(videos) == 0:
		return reasonNeedsPhoto
	case len(videos) > 1 && longest > maxCarouselVideo+time.Second, longest > maxReel:
		return reasonLongVideo
	}
	return ""
}

func (instagram) prepare(run runner, me person, p publication) (string, error) {
	action, args := "INSTAGRAM_POST_IG_USER_MEDIA", map[string]any{"ig_user_id": me.account()}
	switch {
	case len(p.files) > 1:
		// Its captions are sent as they are; only the other action wants the
		// hash of a hashtag encoded.
		action = "INSTAGRAM_CREATE_CAROUSEL_CONTAINER"
		var photos, videos []string
		for _, f := range p.files {
			if f.video {
				videos = append(videos, f.url)
			} else {
				photos = append(photos, f.url)
			}
		}
		if len(photos) > 0 {
			args["child_image_urls"] = photos
		}
		if len(videos) > 0 {
			args["child_video_urls"] = videos
		}
		if p.caption != "" {
			args["caption"] = p.caption
		}
	default:
		f := p.files[0]
		if f.video {
			args["video_url"] = f.url
		} else {
			args["image_url"] = f.url
		}
		switch {
		case p.kind == shareStory:
			args["media_type"] = "STORIES"
		case f.video:
			args["media_type"], args["share_to_feed"] = "REELS", true
		}
		if p.caption != "" && p.kind != shareStory {
			args["caption"] = strings.ReplaceAll(p.caption, "#", "%23")
		}
	}
	raw, err := run(action, args)
	if err != nil {
		return "", err
	}
	id := find(raw, "creation_id", "container_id", "id")
	if id == "" {
		return "", fmt.Errorf("instagram: no container in the answer")
	}
	return id, nil
}

// publish waits for Instagram to have read the files, for as long as a request
// may last. When that is not enough it fails, and is tried again later.
func (instagram) publish(run runner, me person, _ publication, container string) error {
	_, err := run("INSTAGRAM_POST_IG_USER_MEDIA_PUBLISH", map[string]any{
		"ig_user_id": me.account(), "creation_id": container, "max_wait_seconds": 20, "poll_interval_seconds": 4,
	})
	return err
}

// A container is published once: asking again is refused, not done again.
func (instagram) again() bool { return true }

func (instagram) maxStory() time.Duration { return time.Minute }
func (instagram) maxText() int            { return 1000 }

func (instagram) chats(run runner, me person) ([]chat, error) {
	raw, err := run("INSTAGRAM_LIST_ALL_CONVERSATIONS", map[string]any{
		"platform": "instagram", "limit": 25, "fields": "id,updated_time,participants",
	})
	if err != nil {
		return nil, err
	}
	return readChats(raw, me), nil
}

func (instagram) messages(run runner, _ person, ref, from string, all bool) ([]message, string, error) {
	args := map[string]any{"conversation_id": ref, "limit": 25}
	return readPage(run, "INSTAGRAM_LIST_ALL_MESSAGES", args, from, all, "id,from,created_time,message,attachments", "reactions,reply_to,story,shares")
}

func (instagram) send(run runner, _ person, to, text, quotes string) (string, error) {
	args := map[string]any{"recipient_id": to, "text": text}
	if quotes != "" {
		args["reply_to_message_id"] = quotes
	}
	raw, err := run("INSTAGRAM_SEND_TEXT_MESSAGE", args)
	return find(raw, "message_id", "id"), closed(err)
}

func (instagram) sendPhoto(run runner, _ person, to, address string) (string, error) {
	raw, err := run("INSTAGRAM_SEND_IMAGE", map[string]any{"recipient_id": to, "image_url": address})
	return find(raw, "message_id", "id"), closed(err)
}

func (instagram) react(run runner, _ person, to, id, emoji string) error {
	args := map[string]any{"recipient_id": to, "message_id": id, "action": "react", "reaction": emoji}
	if emoji == "" {
		args["action"] = "unreact"
		delete(args, "reaction")
	}
	_, err := run("INSTAGRAM_REACT_TO_MESSAGE", args)
	return closed(err)
}

func (instagram) can() abilities { return abilities{Quote: true, React: true, Photo: true} }

func (instagram) home() string { return "https://www.instagram.com/direct/inbox/" }

func (instagram) profile(me person) string {
	return "https://www.instagram.com/" + url.PathEscape(me.label) + "/"
}

// ── Facebook ────────────────────────────────────────────────────────────────

type facebook struct{}

func (facebook) refuses(kind string, videos []bool, longest time.Duration, caption string) string {
	video := slices.Contains(videos, true)
	switch {
	case kind == shareStory && video:
		// Meta takes them, but the connector has no action that does it.
		return reasonVideoStory
	case kind == shareStory:
		return ""
	case len(videos) == 0 && caption == "":
		return reasonNeedsPhoto
	case len(videos) > 1 && video:
		return reasonMixed
	case longest > maxReel:
		return reasonLongVideo
	}
	return ""
}

// direct is a post that goes out in one action: nothing to hand over first.
const direct = "direct"

func (facebook) prepare(run runner, me person, p publication) (string, error) {
	if p.kind != shareStory {
		return direct, nil
	}
	raw, err := run("FACEBOOK_CREATE_PHOTO_POST", map[string]any{"page_id": me.id, "url": p.files[0].url, "published": false})
	if err != nil {
		return "", err
	}
	id := find(raw, "photo_id", "id")
	if id == "" {
		return "", fmt.Errorf("facebook: no photo in the answer")
	}
	return id, nil
}

func (facebook) publish(run runner, me person, p publication, container string) error {
	action, args := "", map[string]any{"page_id": me.id}
	switch {
	case p.kind == shareStory:
		action, args["photo_id"] = "FACEBOOK_PUBLISH_PAGE_PHOTO_STORY", container
	case len(p.files) == 0:
		action, args["message"] = "FACEBOOK_CREATE_POST", p.caption
	case p.kind == shareReel:
		action, args["file_url"], args["video_state"] = "FACEBOOK_PUBLISH_PAGE_REEL", p.files[0].url, "PUBLISHED"
		if p.caption != "" {
			args["description"] = p.caption
		}
	case p.files[0].video:
		action, args["file_url"] = "FACEBOOK_CREATE_VIDEO_POST", p.files[0].url
		if p.caption != "" {
			args["description"] = p.caption
		}
	default:
		urls := make([]string, len(p.files))
		for i, f := range p.files {
			urls[i] = f.url
		}
		action, args["photo_urls"] = "FACEBOOK_CREATE_MULTI_PHOTO_POST", urls
		if p.caption != "" {
			args["message"] = p.caption
		}
	}
	_, err := run(action, args)
	return err
}

func (facebook) again() bool { return false }

func (facebook) maxStory() time.Duration { return time.Minute }
func (facebook) maxText() int            { return 2000 }

// chats comes with the last of what was said, which saves asking for each.
func (facebook) chats(run runner, me person) ([]chat, error) {
	raw, err := run("FACEBOOK_GET_PAGE_CONVERSATIONS", map[string]any{
		"page_id": me.id, "limit": 25, "fields": "id,updated_time,participants,messages.limit(10){id,from,created_time,message,attachments,sticker}",
	})
	if err != nil {
		return nil, err
	}
	return readChats(raw, me), nil
}

func (facebook) messages(run runner, me person, ref, from string, all bool) ([]message, string, error) {
	args := map[string]any{"page_id": me.id, "conversation_id": ref, "limit": 25}
	return readPage(run, "FACEBOOK_GET_CONVERSATION_MESSAGES", args, from, all, "id,from,created_time,message,attachments,sticker", "shares")
}

func (facebook) send(run runner, me person, to, text, _ string) (string, error) {
	raw, err := run("FACEBOOK_SEND_MESSAGE", map[string]any{
		"page_id": me.id, "recipient_id": to, "message_text": text, "messaging_type": "RESPONSE",
	})
	return find(raw, "message_id", "id"), closed(err)
}

func (facebook) sendPhoto(run runner, me person, to, address string) (string, error) {
	raw, err := run("FACEBOOK_SEND_MEDIA_MESSAGE", map[string]any{
		"page_id": me.id, "recipient_id": to, "media_url": address, "media_type": "image", "messaging_type": "RESPONSE",
	})
	return find(raw, "message_id", "id"), closed(err)
}

// The connector has no action to react as a page, nor to quote.
func (facebook) react(runner, person, string, string, string) error { return ErrUnavailable }

func (facebook) can() abilities { return abilities{Photo: true} }

func (facebook) home() string { return "https://business.facebook.com/latest/inbox/all" }

func (facebook) profile(me person) string { return "https://www.facebook.com/" + url.PathEscape(me.id) }

// ── What they answer ────────────────────────────────────────────────────────

// account is how the person's account is named in an action.
func (p person) account() string {
	if p.id == "" {
		return "me"
	}
	return p.id
}

// windowClosed is how Meta says that it is too late to answer: a code of its
// own for Instagram, and the same sentence for both.
var windowClosed = regexp.MustCompile(`2534022|2018278|(?i)outside (of )?(the )?allowed window`)

func closed(err error) error {
	if err != nil && windowClosed.MatchString(err.Error()) {
		return fmt.Errorf("%w: %w", ErrWindowClosed, err)
	}
	return err
}

// objects is the first list, from the outside in, whose things have the field:
// the connector wraps what the service answered, differently for each action.
func objects(raw json.RawMessage, field string) []data {
	level := []any{decode(raw)}
	for len(level) > 0 {
		var next []any
		for _, v := range level {
			switch x := v.(type) {
			case []any:
				var out []data
				for _, it := range x {
					if m, ok := it.(map[string]any); ok && m[field] != nil {
						out = append(out, m)
					}
				}
				if len(out) > 0 {
					return out
				}
				next = append(next, x...)
			case map[string]any:
				for _, k := range slices.Sorted(maps.Keys(x)) {
					next = append(next, x[k])
				}
			}
		}
		level = next
	}
	return nil
}

func readChats(raw json.RawMessage, me person) []chat {
	var out []chat
	for _, d := range objects(raw, "updated_time") {
		c := chat{ref: d.text("id"), updated: metaTime(d.text("updated_time"))}
		if c.ref == "" || c.updated.IsZero() {
			continue
		}
		in, _ := d["participants"].(map[string]any)
		for _, p := range data(in).list("data") {
			who := person{id: p.text("id"), label: p.text("name", "username")}
			if !me.is(p.text("id"), p.text("username")) && who.id != "" {
				c.person = who
				break
			}
		}
		if ms, ok := d["messages"].(map[string]any); ok {
			c.told, c.says = true, readList(data(ms).list("data"))
		}
		out = append(out, c)
	}
	return out
}

// by says whether the account wrote it.
func (m message) by(me person) bool { return me.is(m.from.id, m.handle) }

// readPage reads one page of a conversation. What is asked for besides the words
// depends on the account: one that is refused some of it still shows them.
func readPage(run runner, action string, args map[string]any, from string, all bool, fields, more string) ([]message, string, error) {
	if from != "" {
		args["after"] = from
	}
	args["fields"] = fields
	if all {
		args["fields"] = fields + "," + more
	}
	raw, err := run(action, args)
	if all && errors.Is(err, connectors.ErrAction) {
		args["fields"] = fields
		raw, err = run(action, args)
	}
	if err != nil {
		return nil, "", err
	}
	next := ""
	if find(raw, "paging.next") != "" {
		next = find(raw, "paging.cursors.after")
	}
	return readList(objects(raw, "created_time")), next, nil
}

func readList(list []data) []message {
	var out []message
	for _, d := range list {
		m := message{
			id: d.text("id"), at: metaTime(d.text("created_time")), text: written(d["message"]),
			from: person{id: d.text("from.id"), label: d.text("from.username", "from.name")}, handle: d.text("from.username"),
			quotes: d.text("reply_to.mid", "reply_to.id"), reactions: reactions(d),
		}
		if m.id == "" || m.at.IsZero() {
			continue
		}
		m.attachment, m.file = attachment(d)
		if m.attachment == "" && m.text == "" {
			// Something Meta does not describe: it is only seen there.
			m.attachment = "other"
		}
		out = append(out, m)
	}
	slices.SortStableFunc(out, func(a, b message) int { return b.at.Compare(a.at) })
	return out
}

// reactions are the emoji left on a message. Some come as a word.
func reactions(d data) []reaction {
	in, _ := d["reactions"].(map[string]any)
	var out []reaction
	for _, r := range data(in).list("data") {
		emoji := r.text("emoji")
		if emoji == "" || isWord(emoji) {
			emoji = "❤️"
		}
		who := r.list("users")
		if inner, ok := r["users"].(map[string]any); ok {
			who = data(inner).list("data")
		}
		if len(who) == 0 {
			out = append(out, reaction{emoji: emoji})
		}
		for _, p := range who {
			out = append(out, reaction{emoji: emoji, by: person{id: p.text("id"), label: p.text("username", "name")}})
		}
	}
	return out
}

func isWord(s string) bool {
	return strings.IndexFunc(s, func(r rune) bool { return r > unicode.MaxASCII }) < 0
}

// written is a message as it was typed, line breaks and all.
func written(v any) string {
	s, _ := v.(string)
	return strings.TrimSpace(s)
}

// attachment names what came with a message, and says where it is.
func attachment(d data) (string, mediaFile) {
	if u := written(d["sticker"]); u != "" {
		return "sticker", mediaFile{url: metaAddress(u)}
	}
	in, _ := d["attachments"].(map[string]any)
	if all := data(in).list("data"); len(all) > 0 {
		return attached(all[0])
	}
	story, _ := d["story"].(map[string]any)
	if at, ok := story["mention"].(map[string]any); ok {
		return "story_mention", mediaFile{url: metaAddress(written(at["link"]))}
	}
	if at, ok := story["reply_to"].(map[string]any); ok {
		return "story_reply", mediaFile{url: metaAddress(written(at["link"]))}
	}
	in, _ = d["shares"].(map[string]any)
	if all := data(in).list("data"); len(all) > 0 {
		return "share", mediaFile{url: metaAddress(written(all[0]["link"]))}
	}
	return "", mediaFile{}
}

func attached(a data) (string, mediaFile) {
	picture := func(key string) mediaFile {
		in, _ := a[key].(map[string]any)
		d := data(in)
		w, _ := strconv.Atoi(d.text("width"))
		h, _ := strconv.Atoi(d.text("height"))
		return mediaFile{url: metaAddress(written(in["url"])), preview: metaAddress(written(in["preview_url"])), width: w, height: h}
	}
	file := mediaFile{url: metaAddress(written(a["file_url"]))}
	kind, _, _ := strings.Cut(a.text("mime_type"), "/")
	switch {
	case a["image_data"] != nil:
		return "photo", picture("image_data")
	case a["video_data"] != nil:
		return "video", picture("video_data")
	case kind == "image":
		return "photo", file
	case kind == "video":
		return "video", file
	case kind == "audio":
		return "audio", file
	case file.url != "", kind != "":
		return "file", file
	}
	return "other", mediaFile{}
}

// metaHosts are where Meta keeps what people send. An address anywhere else is
// not given to the app, which would open it by itself.
var metaHosts = []string{"fbcdn.net", "cdninstagram.com", "fbsbx.com", "instagram.com", "facebook.com"}

func metaAddress(s string) string {
	u, err := url.Parse(s)
	if err != nil || u.Scheme != "https" || u.User != nil || u.Port() != "" {
		return ""
	}
	for _, h := range metaHosts {
		if u.Hostname() == h || strings.HasSuffix(u.Hostname(), "."+h) {
			return s
		}
	}
	return ""
}

// metaTime reads the two ways a time is written there.
func metaTime(s string) time.Time {
	for _, layout := range []string{time.RFC3339, "2006-01-02T15:04:05-0700"} {
		if t, err := time.Parse(layout, s); err == nil {
			return t.UTC()
		}
	}
	return time.Time{}
}

// ErrWindowClosed is an answer too late: the other person has to write first.
var ErrWindowClosed = errors.New("window_closed")

var pageID = regexp.MustCompile(`^\d{3,30}$`)

// social says whether people post to it, and get messages from it.
func (t Toolkit) social() bool { return t.Network != nil }
