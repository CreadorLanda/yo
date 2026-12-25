package integrations

import (
	"encoding/json"
	"errors"
	"fmt"
	"maps"
	"net/url"
	"regexp"
	"slices"
	"strings"
	"time"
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
	handle     string
	at         time.Time
	text       string
	attachment string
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
	// messages lists a conversation, newest first. What was said is only asked
	// for with text.
	messages(run runner, me person, ref string, text bool) ([]message, error)
	send(run runner, me person, to, text string) (id string, err error)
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

func (instagram) messages(run runner, _ person, ref string, text bool) ([]message, error) {
	fields := "id,from,created_time"
	if text {
		fields = "id,from,to,message,created_time,attachments"
	}
	raw, err := run("INSTAGRAM_LIST_ALL_MESSAGES", map[string]any{"conversation_id": ref, "limit": 25, "fields": fields})
	if err != nil {
		return nil, err
	}
	return readMessages(raw), nil
}

func (instagram) send(run runner, _ person, to, text string) (string, error) {
	raw, err := run("INSTAGRAM_SEND_TEXT_MESSAGE", map[string]any{"recipient_id": to, "text": text})
	return find(raw, "message_id", "id"), closed(err)
}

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

// chats comes with who said what and when, but never with the words: nobody
// asked to read them yet.
func (facebook) chats(run runner, me person) ([]chat, error) {
	raw, err := run("FACEBOOK_GET_PAGE_CONVERSATIONS", map[string]any{
		"page_id": me.id, "limit": 25, "fields": "id,updated_time,participants,messages.limit(10){id,from,created_time}",
	})
	if err != nil {
		return nil, err
	}
	return readChats(raw, me), nil
}

func (facebook) messages(run runner, me person, ref string, text bool) ([]message, error) {
	fields := "id,from,created_time"
	if text {
		fields = "id,from,created_time,message,attachments,sticker"
	}
	raw, err := run("FACEBOOK_GET_CONVERSATION_MESSAGES", map[string]any{
		"page_id": me.id, "conversation_id": ref, "limit": 25, "fields": fields,
	})
	if err != nil {
		return nil, err
	}
	return readMessages(raw), nil
}

func (facebook) send(run runner, me person, to, text string) (string, error) {
	raw, err := run("FACEBOOK_SEND_MESSAGE", map[string]any{
		"page_id": me.id, "recipient_id": to, "message_text": text, "messaging_type": "RESPONSE",
	})
	return find(raw, "message_id", "id"), closed(err)
}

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

func readMessages(raw json.RawMessage) []message { return readList(objects(raw, "created_time")) }

func readList(list []data) []message {
	var out []message
	for _, d := range list {
		m := message{
			id: d.text("id"), at: metaTime(d.text("created_time")), text: written(d["message"]),
			from: person{id: d.text("from.id"), label: d.text("from.username", "from.name")}, handle: d.text("from.username"),
		}
		if m.id == "" || m.at.IsZero() {
			continue
		}
		m.attachment = attachment(d)
		out = append(out, m)
	}
	slices.SortStableFunc(out, func(a, b message) int { return b.at.Compare(a.at) })
	return out
}

// written is a message as it was typed, line breaks and all.
func written(v any) string {
	s, _ := v.(string)
	return strings.TrimSpace(s)
}

// attachment names what came with a message. It is only seen at the app.
func attachment(d data) string {
	if d.text("sticker") != "" {
		return "sticker"
	}
	in, _ := d["attachments"].(map[string]any)
	all := data(in).list("data")
	if len(all) == 0 {
		return ""
	}
	a := all[0]
	kind, _, _ := strings.Cut(a.text("mime_type"), "/")
	switch {
	case a["image_data"] != nil, kind == "image":
		return "photo"
	case a["video_data"] != nil, kind == "video":
		return "video"
	case kind == "audio":
		return "audio"
	case a.text("file_url") != "", kind != "":
		return "file"
	}
	return "other"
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
