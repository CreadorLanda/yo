package integrations

import (
	"net/url"
	"regexp"
	"slices"
	"strings"
	"time"
)

// catalog is every service that can be connected. One the provider cannot sign
// people in to, or that has nothing to be connected for, is listed as
// unavailable.
//
// Only GitHub has a bot, so only GitHub has actions: the others are read for
// their events and nothing else. What each event is called, and what it
// carries, is at docs.composio.dev/toolkits/<slug>.
var catalog = map[string]Toolkit{
	"instagram": {
		Slug: "instagram", Name: "Instagram", Group: "social",
		WhoAmI: "INSTAGRAM_GET_USER_INFO", WhoAmIArgs: map[string]any{"fields": "id,user_id,username"},
		Label: []string{"username"}, Ref: []string{"user_id", "id"},
		Hosts:   []string{"instagram.com"},
		Network: instagram{},
	},
	"facebook": {
		Slug: "facebook", Name: "Facebook", Group: "social",
		WhoAmI: "FACEBOOK_GET_CURRENT_USER", WhoAmIArgs: map[string]any{"fields": "id,name"},
		Label: []string{"name"}, Ref: []string{"id"},
		Hosts: []string{"facebook.com"},
		Targets: &TargetList{
			// The pages' own keys come with the list unless it is told what to
			// bring. They are none of our business.
			Kind: "page", Action: "FACEBOOK_LIST_MANAGED_PAGES", Args: map[string]any{"fields": "id,name", "limit": 100},
			ID: "id", Name: "name",
			Config: func(id string) (map[string]any, bool) { return nil, pageID.MatchString(id) },
		},
		Network: facebook{},
	},
	"googlecalendar": {
		Slug: "googlecalendar", Name: "Google Calendar", Group: "calendar",
		WhoAmI: "GOOGLECALENDAR_GET_CALENDAR", WhoAmIArgs: map[string]any{"calendar_id": "primary"}, Label: []string{"id"},
		Hosts: []string{"calendar.google.com", "www.google.com", "meet.google.com"},
		Events: []Event{
			{
				Key: "starting_soon", Trigger: "GOOGLECALENDAR_EVENT_STARTING_SOON_TRIGGER", Default: true, Alone: true,
				Config: map[string]any{"calendarId": "primary", "minutesBeforeStart": 10},
				// The way in to the call, when there is one.
				Read: calendarEvent("hangout_link", "html_link"),
				EN:   [2]string{"Starting soon", "%d events starting soon"},
				PT:   [2]string{"Começa daqui a pouco", "%d eventos começam daqui a pouco"},
			},
			{
				Key: "event_created", Trigger: "GOOGLECALENDAR_GOOGLE_CALENDAR_EVENT_CREATED_TRIGGER", Default: true,
				Config: map[string]any{"calendarId": "primary"},
				Read:   notBy(calendarEvent("html_link"), "organizer_email"),
				EN:     [2]string{"New event", "%d new events"},
				PT:     [2]string{"Evento novo", "%d eventos novos"},
			},
		},
	},
	"gmail": {
		Slug: "gmail", Name: "Gmail", Group: "mail",
		WhoAmI: "GMAIL_GET_PROFILE", Label: []string{"emailAddress"},
		Hosts: []string{"mail.google.com"},
		Events: []Event{{
			Key: "new_message", Trigger: "GMAIL_NEW_GMAIL_MESSAGE", Default: true,
			Config: map[string]any{"labelIds": "INBOX", "userId": "me"},
			Read: func(d data, me person) (Notice, bool) {
				name, address := sender(d.text("sender"))
				if me.is(address) {
					return Notice{}, false
				}
				link := ""
				if id := d.text("thread_id", "message_id"); id != "" {
					link = "https://mail.google.com/mail/u/0/#inbox/" + url.PathEscape(id)
				}
				return tell(said(name, d.text("subject")), link)
			},
			EN: newMail.EN, PT: newMail.PT,
		}},
	},
	"outlook": {
		Slug: "outlook", Name: "Outlook", Group: "mail",
		WhoAmI: "OUTLOOK_GET_PROFILE", Label: []string{"mail", "userPrincipalName"},
		Hosts: []string{"outlook.live.com", "outlook.office.com", "outlook.office365.com"},
		Events: []Event{{
			Key: "new_message", Trigger: "OUTLOOK_MESSAGE_TRIGGER", Default: true,
			Read: func(d data, me person) (Notice, bool) {
				address := d.text("outlook_message.from.emailAddress.address", "message.from_address.email_address.address")
				if me.is(address) || d.text("outlook_message.isDraft", "message.is_draft") != "" {
					return Notice{}, false
				}
				name := d.text("outlook_message.from.emailAddress.name", "message.from_address.email_address.name")
				if name == "" {
					name = address
				}
				return tell(said(name, d.text("outlook_message.subject", "message.subject")),
					d.text("outlook_message.webLink", "message.web_link"))
			},
			EN: newMail.EN, PT: newMail.PT,
		}},
	},
	"calendly": {
		Slug: "calendly", Name: "Calendly", Group: "calendar",
		WhoAmI: "CALENDLY_GET_USER", WhoAmIArgs: map[string]any{"uuid": "me"}, Label: []string{"email", "name"},
		Hosts: []string{"calendly.com"},
		Events: []Event{
			{
				Key: "meeting_booked", Trigger: "CALENDLY_MEETING_SCHEDULED", Default: true,
				Config: map[string]any{"scope": "user"},
				Read:   booking,
				EN:     [2]string{"Meeting booked", "%d meetings booked"},
				PT:     [2]string{"Reunião marcada", "%d reuniões marcadas"},
			},
			{
				Key: "meeting_canceled", Trigger: "CALENDLY_MEETING_CANCELED", Default: true,
				Config: map[string]any{"scope": "user"},
				Read: func(d data, me person) (Notice, bool) {
					// Moved to another time is told as booked, and what the
					// person called off is no news to them.
					if d.text("rescheduled") != "" || d.text("cancellation.canceler_type") == "host" {
						return Notice{}, false
					}
					return booking(d, me)
				},
				EN: [2]string{"Meeting cancelled", "%d meetings cancelled"},
				PT: [2]string{"Reunião cancelada", "%d reuniões canceladas"},
			},
		},
	},
	"trello": {
		Slug: "trello", Name: "Trello", Group: "tasks",
		WhoAmI: "TRELLO_GET_MEMBERS_ME", Label: []string{"username"}, Ref: []string{"id"},
		Hosts: []string{"trello.com"},
		Targets: &TargetList{
			Kind: "board", Action: "TRELLO_GET_MEMBERS_BOARDS_BY_ID_MEMBER",
			Args: map[string]any{"idMember": "me", "filter": "open", "fields": "name", "lists": "none"},
			ID:   "id", Name: "name",
			Config: func(id string) (map[string]any, bool) {
				return map[string]any{"board_id": id}, trelloID.MatchString(id)
			},
		},
		Events: []Event{
			{
				Key: "assigned", Trigger: "TRELLO_MEMBER_ASSIGNED_TO_CARD", Targeted: true,
				Read: func(d data, me person) (Notice, bool) {
					if !me.is(d.text("id_member")) {
						return Notice{}, false
					}
					return card(d, me)
				},
				EN: assigned.EN, PT: assigned.PT,
			},
			{
				Key: "new_card", Trigger: "TRELLO_CARD_CREATED", Targeted: true,
				Read: card,
				EN:   [2]string{"New card", "%d new cards"},
				PT:   [2]string{"Cartão novo", "%d cartões novos"},
			},
			{
				Key: "comment", Trigger: "TRELLO_COMMENT_ADDED_TO_CARD", Targeted: true,
				Read: card,
				EN:   newComment.EN, PT: newComment.PT,
			},
		},
	},
	"linear": {
		Slug: "linear", Name: "Linear", Group: "tasks",
		WhoAmI: "LINEAR_GET_CURRENT_USER", Label: []string{"email", "name"}, Ref: []string{"user.id"},
		Hosts: []string{"linear.app"},
		// For the whole workspace, so nothing starts on.
		Events: []Event{
			{
				Key: "issue", Trigger: "LINEAR_PUBLIC_TEAM_ISSUE_CREATED",
				Read: linearIssue("data"),
				EN:   newIssue.EN, PT: newIssue.PT,
			},
			{
				Key: "comment", Trigger: "LINEAR_PUBLIC_TEAM_COMMENT_CREATED",
				Read: linearIssue("data.issue"),
				EN:   newComment.EN, PT: newComment.PT,
			},
		},
	},
	"notion": {
		Slug: "notion", Name: "Notion", Group: "files",
		WhoAmI: "NOTION_GET_ABOUT_ME", Label: []string{"bot.workspace_name", "name"}, Ref: []string{"bot.owner.user.id"},
		Hosts: []string{"notion.so", "notion.com"},
		Events: []Event{{
			Key: "comment", Trigger: "NOTION_COMMENT_CREATED", Default: true,
			// Notion says where, and not what.
			Read: func(d data, me person) (Notice, bool) {
				page := strings.ReplaceAll(d.text("data.page_id"), "-", "")
				for _, a := range d.list("authors") {
					if me.is(a.text("id")) {
						return Notice{}, false
					}
				}
				return Notice{URL: "https://www.notion.so/" + url.PathEscape(page)}, page != ""
			},
			EN: newComment.EN, PT: newComment.PT,
		}},
	},
	"googledrive": {
		Slug: "googledrive", Name: "Google Drive", Group: "files",
		WhoAmI: "GOOGLEDRIVE_GET_ABOUT", WhoAmIArgs: map[string]any{"fields": "user"}, Label: []string{"user.emailAddress"},
		Hosts: []string{"drive.google.com", "docs.google.com"},
		Events: []Event{{
			Key: "comment", Trigger: "GOOGLEDRIVE_COMMENT_ADDED_TRIGGER", Default: true,
			Read: func(d data, _ person) (Notice, bool) {
				file := d.text("file_id")
				if d.text("commenter.me") != "" || file == "" {
					return Notice{}, false
				}
				return tell(said(d.text("commenter.displayName"), d.text("comment_text")), "https://drive.google.com/open?id="+url.QueryEscape(file))
			},
			EN: newComment.EN, PT: newComment.PT,
		}},
	},
	"github": {
		Slug: "github", Name: "GitHub", Group: "code",
		WhoAmI: "GITHUB_GET_THE_AUTHENTICATED_USER", Label: []string{"login"},
		Hosts: []string{"github.com"},
		Actions: set(
			"GITHUB_GET_THE_AUTHENTICATED_USER",
			// Reading (#340).
			"GITHUB_GET_A_REPOSITORY",
			"GITHUB_LIST_REPOSITORIES_FOR_THE_AUTHENTICATED_USER",
			"GITHUB_LIST_BRANCHES",
			"GITHUB_LIST_LABELS_FOR_A_REPOSITORY",
			"GITHUB_LIST_REPOSITORY_ISSUES",
			"GITHUB_LIST_PULL_REQUESTS",
			"GITHUB_GET_AN_ISSUE",
			"GITHUB_GET_A_PULL_REQUEST",
			"GITHUB_COMPARE_TWO_COMMITS",
			// Changing. Nothing here deletes, writes code, or touches
			// settings, secrets or who has access.
			"GITHUB_CREATE_AN_ISSUE",
			"GITHUB_UPDATE_AN_ISSUE",
			"GITHUB_CREATE_AN_ISSUE_COMMENT",
			"GITHUB_CREATE_A_PULL_REQUEST",
			"GITHUB_MERGE_A_PULL_REQUEST",
		),
		Targets: &TargetList{
			Kind: "repo", Action: "GITHUB_LIST_REPOSITORIES_FOR_THE_AUTHENTICATED_USER",
			Args: map[string]any{"per_page": 100, "sort": "pushed"},
			ID:   "full_name", Name: "full_name",
			Config: func(id string) (map[string]any, bool) {
				if !repoName.MatchString(id) {
					return nil, false
				}
				owner, repo, _ := strings.Cut(id, "/")
				return map[string]any{"owner": owner, "repo": repo}, true
			},
		},
		Events: []Event{
			{
				Key: "assigned", Trigger: "GITHUB_ISSUE_ASSIGNED_TO_ME_TRIGGER", Default: true,
				Read: notBy(func(d data, _ person) (Notice, bool) {
					return tell(said(d.text("repository.full_name"), numbered("#"+d.text("number"), d.text("title"))), d.text("html_url"))
				}, "user.login"),
				EN: assigned.EN, PT: assigned.PT,
			},
			{
				Key: "pull_request", Trigger: "GITHUB_PULL_REQUEST_EVENT", Targeted: true,
				Read: opened,
				EN:   [2]string{"New pull request", "%d new pull requests"},
				PT:   [2]string{"Pull request novo", "%d pull requests novos"},
			},
			{
				Key: "issue", Trigger: "GITHUB_ISSUE_ADDED_EVENT", Targeted: true,
				Read: opened,
				EN:   newIssue.EN, PT: newIssue.PT,
			},
			{
				Key: "commit", Trigger: "GITHUB_COMMIT_EVENT", Targeted: true,
				Read: notBy(func(d data, _ person) (Notice, bool) {
					// Only the first line of what it says.
					raw, _ := d["message"].(string)
					line, _, _ := strings.Cut(strings.TrimSpace(raw), "\n")
					return tell(said(d.text("author"), oneLine(line)), d.text("url"))
				}, "author"),
				EN: [2]string{"New commit", "%d new commits"},
				PT: [2]string{"Commit novo", "%d commits novos"},
			},
			{
				Key: "star", Trigger: "GITHUB_STAR_ADDED_EVENT", Targeted: true,
				Read: func(d data, _ person) (Notice, bool) {
					if d.text("action") == "deleted" {
						return Notice{}, false
					}
					return tell(d.text("starred_by"), d.text("repository_url"))
				},
				EN: [2]string{"New star", "%d new stars"},
				PT: [2]string{"Estrela nova", "%d estrelas novas"},
			},
		},
	},
	"slack": {
		Slug: "slack", Name: "Slack", Group: "chat",
		WhoAmI: "SLACK_TEST_AUTH", Label: []string{"team", "user"}, Ref: []string{"user_id"},
		Hosts: []string{"slack.com"},
		Events: []Event{{
			Key: "direct_message", Trigger: "SLACK_DIRECT_MESSAGE_RECEIVED", Default: true,
			// Only that there is one: what people say to each other there is
			// not ours to keep.
			Read: func(d data, me person) (Notice, bool) {
				channel := d.text("channel")
				if channel == "" || me.is(d.text("user")) || strings.HasPrefix(d.text("subtype"), "message_") {
					return Notice{}, false
				}
				return Notice{URL: "https://app.slack.com/client/" + url.PathEscape(d.text("team_id")) + "/" + url.PathEscape(channel)}, true
			},
			EN: [2]string{"New message", "%d new messages"},
			PT: [2]string{"Mensagem nova", "%d mensagens novas"},
		}},
	},
}

// order is how the screen lists them.
var order = []string{
	"instagram", "facebook", "googlecalendar", "gmail", "outlook", "calendly", "trello", "linear", "notion", "googledrive", "github", "slack",
}

// words for the same thing at different services.
type words struct{ EN, PT [2]string }

var (
	newMail    = words{EN: [2]string{"New e-mail", "%d new e-mails"}, PT: [2]string{"E-mail novo", "%d e-mails novos"}}
	newIssue   = words{EN: [2]string{"New issue", "%d new issues"}, PT: [2]string{"Issue nova", "%d issues novas"}}
	newComment = words{EN: [2]string{"New comment", "%d new comments"}, PT: [2]string{"Comentário novo", "%d comentários novos"}}
	assigned   = words{EN: [2]string{"Assigned to you", "%d tasks assigned to you"}, PT: [2]string{"Tarefa para si", "%d tarefas para si"}}
)

var trelloID = regexp.MustCompile(`^[0-9a-f]{24}$`)

var repoName = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9-]{0,38}/[A-Za-z0-9._-]{1,100}$`)

// Toolkits is every slug in the catalog.
func Toolkits() []string { return slices.Clone(order) }

func set(names ...string) map[string]bool {
	m := make(map[string]bool, len(names))
	for _, n := range names {
		m[n] = true
	}
	return m
}

// tell is a notice worth sending: one with something to say.
func tell(text, url string) (Notice, bool) {
	return Notice{Text: text, URL: url}, text != ""
}

// notBy leaves out what the person did themselves. by is where the event says
// who did it.
func notBy(read reader, by ...string) reader {
	return func(d data, me person) (Notice, bool) {
		if me.is(d.text(by...)) {
			return Notice{}, false
		}
		return read(d, me)
	}
}

// opened is a pull request or an issue that was, and not what happens to it
// later.
func opened(d data, me person) (Notice, bool) {
	who := d.text("createdBy")
	if a := d.text("action"); me.is(who) || (a != "" && a != "opened" && a != "reopened") {
		return Notice{}, false
	}
	return tell(said(who, numbered("#"+d.text("number"), d.text("title"))), d.text("url"))
}

// card is something someone else did to a card of a board.
func card(d data, me person) (Notice, bool) {
	what, link := d.text("card.name"), ""
	if me.is(d.text("member_creator.id")) || what == "" {
		return Notice{}, false
	}
	if short := d.text("card.short_link"); short != "" {
		link = "https://trello.com/c/" + url.PathEscape(short)
	}
	return tell(said(d.text("member_creator.full_name", "member_creator.username"), what), link)
}

// linearIssue is something someone else did to an issue, which is at the path at.
func linearIssue(at string) reader {
	return notBy(func(d data, _ person) (Notice, bool) {
		what := numbered(d.text(at+".identifier"), d.text(at+".title"))
		return Notice{Text: said(d.text("actor.name"), what), URL: d.text("url"), Where: d.text(at + ".team.name")}, what != ""
	}, "actor.id")
}

func booking(d data, _ person) (Notice, bool) {
	return tell(said(d.text("name", "email"), d.text("scheduled_event.name")), "https://calendly.com/app/scheduled_events/user/me")
}

// calendarEvent is "14:30 · Dentist". The hour is the one on the calendar, so
// it is only shown when the calendar says where that is.
func calendarEvent(links ...string) reader {
	return func(d data, _ person) (Notice, bool) {
		what := d.text("summary")
		if at, err := time.Parse(time.RFC3339, d.text("start_time")); err == nil && what != "" {
			if _, offset := at.Zone(); offset != 0 {
				what = at.Format("15:04") + " · " + what
			}
		}
		link := d.text(links...)
		if link == "" {
			link = "https://calendar.google.com/calendar/r"
		}
		return tell(what, link)
	}
}

// numbered is "#7 Fix the login".
func numbered(number, title string) string {
	if strings.Trim(number, "#") == "" || title == "" {
		return title
	}
	return number + " " + title
}

// sender reads `Ana <ana@example.com>`. Without a name, the address is one.
func sender(from string) (name, address string) {
	name, address, found := strings.Cut(from, "<")
	name = strings.Trim(strings.TrimSpace(name), `"' `)
	if !found {
		return name, name
	}
	address = strings.TrimSuffix(strings.TrimSpace(address), ">")
	if name == "" {
		name = address
	}
	return name, address
}
