// Package server wires platform packages to feature modules. This is the
// only place that knows about every module — modules themselves stay
// independent and self-contained.
package server

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/redis/go-redis/v9"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/config"
	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/activity"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/admin"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/anon"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/applinks"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/auth"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/blocks"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/bots"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/calls"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/channels"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/creators"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/events"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/gifs"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/groups"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/health"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/imports"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/integrations"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/keybackup"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/keys"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/lives"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/media"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/messages"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/notifications"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/play"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/play/engine"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/posts"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/retention"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/rooms"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/shared"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/stickers"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/stories"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/terms"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/users"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/webgames"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/connectors"
	lkplatform "github.com/CreadorLanda/zwosocial/server/internal/platform/livekit"
	pgplatform "github.com/CreadorLanda/zwosocial/server/internal/platform/postgres"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/proxypay"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/pushfrom"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/realtime"
	rdplatform "github.com/CreadorLanda/zwosocial/server/internal/platform/redis"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/stockfish"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/videoprep"
)

// Server is the running API process — owns the routers and the platform
// connections, so shutdown can close everything in one place.
type Server struct {
	cfg          config.Config
	router       http.Handler
	pg           *pgxpool.Pool
	rdb          *redis.Client
	pushWorker   *notifications.Worker
	callSweeper  *calls.Sweeper
	liveSweeper  *lives.Sweeper
	roomSweeper  *rooms.Sweeper
	playSweeper  *play.Sweeper
	mediaSweeper *media.Sweeper
	msgSweeper   *messages.Sweeper
	anonSweeper  *anon.Sweeper
	botSweeper   *bots.Sweeper
	retention    *retention.Sweeper
	billing      *admin.BillingSweeper
	collabRemind *stories.CollabReminders
	eventSweeper *events.Sweeper
	botWebhooks  *bots.WebhookWorker
	creations    *creators.Sweeper
	composio     *connectors.Composio
	stopComposio context.CancelFunc
	integrations *integrations.Worker
	pubSrv       *http.Server
	errCh        chan error
}

// New constructs the Server: opens the platform connections, builds each
// module, and registers routes.
const (
	// maxJSONBody caps JSON request bodies. Chat text, reactions and settings
	// are bytes to a few KB; uploads are not JSON and have their own limit.
	maxJSONBody = 1 << 20
	// maxWritesPerMinute is per account, over every POST/PUT/PATCH/DELETE.
	maxWritesPerMinute = 300
)

func New(cfg config.Config) (*Server, error) {
	ctx := context.Background()

	pg, err := pgplatform.Open(ctx, cfg.Postgres.URL)
	if err != nil {
		return nil, err
	}
	rdb, err := rdplatform.Open(ctx, cfg.Redis.URL)
	if err != nil {
		pg.Close()
		return nil, err
	}

	if cfg.Env == "prod" {
		gin.SetMode(gin.ReleaseMode)
	}
	r := gin.New()
	// Gin trusts every proxy unless told otherwise, which lets any client pick
	// its own IP with X-Forwarded-For. Trust only what the deployment names.
	if err := r.SetTrustedProxies(cfg.HTTP.TrustedProxies); err != nil {
		pg.Close()
		return nil, fmt.Errorf("trusted proxies: %w", err)
	}
	r.Use(middleware.RequestID(), middleware.Recovery(),
		// What somebody opens, tests or looks for of what others made is not in the log.
		middleware.Logger("/g", "/m", "/z", "/api/creations", "/api/creators", "/api/testing",
			// The address of a calendar link is all it takes to read that calendar.
			strings.TrimSuffix(events.FeedPath, "/")),
		middleware.SecureHeaders(),
		middleware.CORS(cfg.HTTP.CORSOrigins),
		// The sealed key backup is bigger than any chat body and caps itself
		// (keybackup.MaxBlobBytes); under 1 MiB a backup with many groups
		// could never be stored. What a connected app tells caps itself too.
		middleware.JSONBodyLimit(maxJSONBody, "/api/keybackup/blob", "/api"+integrations.WebhookPath))
	if cfg.Env == "prod" && len(cfg.HTTP.TrustedProxies) == 0 {
		// Every per-IP limit would see the reverse proxy as the only client.
		// Load() already refuses an unset variable; an empty list is allowed
		// for a direct bind, and tests may construct Config in memory.
		slog.Error("TRUSTED_PROXIES is empty in prod: per-IP rate limits cannot tell clients apart behind a proxy")
	}

	api := r.Group("/api")

	// Health is mounted on /api so a single load-balancer rule covers it.
	health.New(pg, rdb).Register(api)

	// Public routes (no auth required).
	authRepo := auth.NewRepository(pg)
	authSvc := auth.NewService(authRepo, rdb, cfg.JWT)
	authSvc.WithDevVerificationCodes(cfg.CodesInAnswers)
	if cfg.Email.SMTPHost != "" && cfg.Email.From != "" {
		authSvc.WithEmailSender(auth.NewSMTPSender(auth.SMTPConfig{
			Host: cfg.Email.SMTPHost, Port: cfg.Email.SMTPPort,
			Username: cfg.Email.SMTPUser, Password: cfg.Email.SMTPPass, From: cfg.Email.From,
		}))
	}
	if cfg.SMS.WebhookURL != "" {
		authSvc.WithPhoneSender(auth.NewHTTPPhoneSender(cfg.SMS.WebhookURL, cfg.SMS.WebhookToken))
	}
	authSvc.WithSMSBudget(cfg.SMS.MaxPerHour)
	authCtl := auth.NewController(authSvc, cfg)
	// Sending a text and trying codes are the two paths an attacker wants:
	// the per-number limits do not stop one address walking many numbers.
	api.Use(authRateLimits()...)
	auth.Register(api, authCtl)

	// Protected routes — every endpoint past this point needs a valid
	// access token. Mounted as a sub-group so /auth/* stays open.
	authed := api.Group("")
	authed.Use(middleware.AuthWithSession([]byte(cfg.JWT.Secret), authSvc.DeviceSessionActive))
	// A backstop on writes per account (see middleware.UserRateLimit); generous on purpose.
	authed.Use(middleware.UserRateLimit(middleware.NewRedisCounter(rdb), maxWritesPerMinute, time.Minute))
	auth.RegisterAuthed(authed, authCtl)

	usersRepo := users.NewRepository(pg)
	onboardingRepo := users.NewOnboardingPreferenceRepository(pg)
	onboardingSvc := users.NewOnboardingService(onboardingRepo)
	usersSvc := users.NewService(usersRepo)
	usersCtl := users.NewController(usersSvc, onboardingSvc)
	users.Register(authed, usersCtl)
	// The team's admin panel (verification, the team, the audit log). Every
	// route checks the caller's staff role in the database.
	// Paid verification: Multicaixa references through ProxyPay when it is
	// configured, payments recorded by hand always.
	adminRepo := admin.NewRepository(pg)
	var payGateway admin.Gateway
	if cfg.ProxyPay.APIKey != "" {
		payGateway = proxypay.New(cfg.ProxyPay.APIKey, cfg.ProxyPay.Sandbox)
	}
	billing := admin.NewBilling(adminRepo, payGateway, cfg.ProxyPay.Entity, cfg.ProxyPay.ReferenceDays)
	adminSvc := admin.NewService(adminRepo)
	adminCtl := admin.NewController(adminSvc).WithBilling(billing)
	admin.Register(authed, adminCtl)
	admin.RegisterWebhooks(api, adminCtl)
	billingSweeper := admin.NewBillingSweeper(billing, 5*time.Minute)
	// Public landing page for shared profile links (#285). Outside /api and
	// unauthenticated: it is what a link opens when the app is not installed.
	// Anonymous and enumerable by username, so limited per IP.
	users.RegisterPublicPage(r, middleware.IPRateLimit(30, time.Minute), usersSvc, users.PublicPageConfig{
		PlayStoreURL: cfg.HTTP.PlayStoreURL,
		AppStoreURL:  cfg.HTTP.AppStoreURL,
	})

	// The files and landing pages that let our links open the app from outside
	// it (#349). Nothing is looked up: the same page for any code.
	applinks.Register(r, middleware.IPRateLimit(60, time.Minute), applinks.Config{
		AndroidPackage:    cfg.HTTP.AndroidPackage,
		AndroidCertSHA256: cfg.HTTP.AndroidCertSHA256,
		IOSAppID:          cfg.HTTP.IOSAppID,
		PlayStoreURL:      cfg.HTTP.PlayStoreURL,
		AppStoreURL:       cfg.HTTP.AppStoreURL,
	})

	keysRepo := keys.NewRepository(pg)
	keysSvc := keys.NewService(keysRepo, usersRepo).
		WithChangeLimiter(middleware.NewIdentityChangeLimiter(middleware.NewRedisCounter(rdb)))
	keysCtl := keys.NewController(keysSvc).
		WithFetchLimiter(middleware.NewKeysFetchLimiter(middleware.NewRedisCounter(rdb))).
		WithIdentityLimiter(middleware.NewIdentityLookupLimiter(middleware.NewRedisCounter(rdb)))
	keys.Register(authed, keysCtl)

	// PIN key backups. The share of the sealing key is computed from
	// KEY_BACKUP_SECRET, so without it the endpoints answer 503.
	keyBackupCtl := keybackup.NewController(keybackup.NewService(keybackup.NewRepository(pg), cfg.Crypto.KeyBackupSecret)).
		WithAccountPIN(accountPIN{svc: authSvc})
	keybackup.Register(authed, keyBackupCtl, middleware.IPRateLimit(60, time.Hour))

	// Realtime hub (WebSocket fan-out for messaging events).
	hub := realtime.NewHub()
	keysSvc.WithBroadcaster(hub)

	// Bots hear what they may of the same events (#323). The tee gives the
	// hub everything, and turns what a bot installed in the chat is allowed
	// to see into bot events — delivered over the gateway and to webhooks.
	// Built before messages and groups, because they publish through it.
	devEnv := cfg.Env == "dev"
	botsRepo := bots.NewRepository(pg)
	botsSvc := bots.NewService(botsRepo).WithPrivateWebhooks(devEnv).
		// Safety (#343): the platform kill switch, and strikes that suspend
		// a bot that keeps hitting the send limit.
		WithPlatformDisabled(cfg.Bots.Disabled).
		WithStrikeLimiter(bots.NewRedisLimiter(rdb))
	// Deleting an account first asks every bot it shared a chat with to
	// delete what it holds about the person.
	usersSvc.WithBeforeDelete(botsSvc.NotifyDataDeletion)
	botGateway := bots.NewGateway(botsSvc)
	botWebhooks := bots.NewWebhookWorker(botsRepo, devEnv)
	botsSvc.WithEventSink(botGateway).WithWebhookWaker(botWebhooks).WithUpdateNotifier(botsSvc)
	bus := bots.NewTee(hub, botsSvc)
	botsSvc.WithBroadcaster(bus)
	mediaRepo := media.NewRepository(pg)
	mediaSvc := media.NewService(mediaRepo, cfg.Media.Dir, cfg.Media.MaxUploadBytes, cfg.Media.TTL).
		WithVideoLimit(cfg.Media.MaxVideoBytes).
		WithVideoPrep(videoprep.Find(cfg.Media.FFmpegPath))

	// Notifications — device tokens, prefs, Redis push queue + worker.
	notifRepo := notifications.NewRepository(pg)
	notifSvc := notifications.NewService(notifRepo, rdb)
	authSvc.WithCredentialNotifier(notifSvc)
	notifCtl := notifications.NewController(notifSvc)
	notifications.Register(authed, notifCtl)
	pushWorker := notifications.NewWorker(notifRepo, rdb, notifications.WorkerOpts{
		WebhookURL: cfg.Push.WebhookURL,
		FCM: notifications.FCMConfig{
			ProjectID:       cfg.Push.FCMProjectID,
			CredentialsFile: cfg.Push.FCMCredentialsFile,
			CredentialsJSON: []byte(cfg.Push.FCMCredentialsJSON),
		},
		APNs: notifications.APNsConfig{
			KeyID:   cfg.Push.APNSKeyID,
			TeamID:  cfg.Push.APNSTeamID,
			KeyFile: cfg.Push.APNSKeyFile,
			KeyPEM:  cfg.Push.APNSKeyPEM,
			Bundle:  cfg.Push.APNSBundle,
			Sandbox: cfg.Push.APNSSandbox,
		},
	})

	notifSvc.WithVoip(pushWorker.Voip())

	// Native E2E-encrypted messaging (push for offline peers via notifSvc).
	msgRepo := messages.NewRepository(pg, cfg.Crypto.MessageKey)
	groupsRepo := groups.NewRepository(pg)
	groupsSvc := groups.NewService(groupsRepo).WithBroadcaster(bus)
	// Blocking, which both messages and calls consult through a narrow
	// interface rather than importing this module.
	blocksRepo := blocks.NewRepo(pg)
	blocksCtl := blocks.NewController(blocks.NewService(blocksRepo, blockDirectory{
		users: usersRepo, chats: msgRepo,
	}))

	msgSvc := messages.NewService(msgRepo, usersRepo, bus, notifSvc).
		WithBlocks(blocksRepo).
		WithMediaAccess(mediaSvc).
		WithGroupPolicy(groupsSvc).
		WithNicknameNoticeRateLimiter(messages.NewNicknameNoticeRateLimiter(redisNicknameNoticeCounter{client: rdb})).
		WithNudgeRateLimiter(messages.NewNudgeRateLimiter(redisNicknameNoticeCounter{client: rdb})).
		WithWinkRateLimiter(messages.NewWinkRateLimiter(redisNicknameNoticeCounter{client: rdb})).
		WithImportRequestRateLimiter(messages.NewImportRequestRateLimiter(redisNicknameNoticeCounter{client: rdb})).
		WithLocales(notifSvc)
	botsSvc.WithModerator(moderator{groups: groupsSvc, messages: msgSvc})
	// Online and last seen for contacts, from the sockets the hub already counts.
	hub.SetPresenceHook(msgSvc.HandlePresence)
	// WS still marks the session used (refresh-reuse detection). HTTP uses
	// the read-only DeviceSessionActive check on every request.
	msgCtl := messages.NewController(msgSvc, hub, []byte(cfg.JWT.Secret)).WithSessionCheck(authSvc.DeviceHasSession)
	// A revoked session loses its socket at once, not when its token expires (#590).
	authSvc.WithSocketCloser(hub)
	messages.Register(authed, msgCtl)
	// WS lives on the public /api group — token is validated inside the handler.
	messages.RegisterWS(api, msgCtl)
	// What the mods of a chat share in it (#753). Straight to the hub: a bot has no
	// key for any of it.
	shared.Register(authed, shared.NewController(shared.NewService(shared.NewRepository(pg), sharedChats{msgSvc, msgRepo}, hub, redisMemory{rdb})))

	// Media uploads (auth) + public file streaming by UUID.
	mediaCtl := media.NewController(mediaSvc)
	media.Register(authed, mediaCtl)
	// The database takes the rows of a deleted account; its files are ours to
	// remove.
	usersSvc.WithAfterDelete(mediaSvc.RemoveFilesOf)

	// Conversations brought from another app (#771), sealed by the phone.
	imports.Register(authed, imports.NewController(imports.NewService(imports.NewRepository(pg), cfg.Media.ImportsMaxBytes)))

	// The server is a relay for media, not a store: bytes are swept once
	// every recipient has them, or when the deadline passes.
	mediaSweeper := media.NewSweeper(mediaRepo, cfg.Media.Dir, cfg.Media.SweepEvery)
	// Uploads started and never finished are cleared with the rest (#535).
	mediaSweeper.OnSweep(func(ctx context.Context) { mediaSvc.PurgeExpiredUploads(ctx) })

	// Group chats (roles + history settings on chats type=group).
	groupsCtl := groups.NewController(groupsSvc)
	groups.Register(authed, groupsCtl)

	// The activity tab (#547): everything pushed that is not a message is an
	// entry here too, so whoever records it has the push sent from here.
	activitySvc := activity.NewService(activity.NewRepository(pg)).WithBroadcaster(hub).WithNotifier(notifSvc).
		WithLocales(notifSvc)
	authSvc.WithActivity(activitySvc)
	adminSvc.WithActivity(activitySvc)
	msgSvc.WithActivity(activitySvc)
	activity.Register(authed, activity.NewController(activitySvc))

	// Group events (#336): reminders, and each person's calendar link.
	eventsSvc := events.NewService(events.NewRepository(pg), activitySvc, notifSvc, []byte(cfg.JWT.Secret))
	eventsCtl := events.NewController(eventsSvc)
	events.Register(authed, eventsCtl)
	events.RegisterPublic(api, middleware.IPRateLimit(60, time.Minute), eventsCtl)

	// Ephemeral stories (24h feed + views).
	storiesRepo := stories.NewRepository(pg)
	// Collaborative stories also tell their people live, and remind whoever
	// joined and added nothing before one ends (#654).
	storiesSvc := stories.NewService(storiesRepo, chatOpener{msgSvc}).
		WithNotifier(notifSvc).WithActivity(activitySvc).WithBroadcaster(hub).WithLocales(notifSvc)
	storiesCtl := stories.NewController(storiesSvc)
	stories.Register(authed, storiesCtl)

	// Anonymous conversations (#211, #513): server-held, not E2EE, so an
	// alias stays an alias even to a modified client.
	anonSvc := anon.NewService(anon.NewRepository(pg), anonMedia{mediaSvc}, chatOpener{msgSvc}).
		WithBroadcaster(hub).WithNotifier(notifSvc).WithActivity(activitySvc)
	anon.Register(authed, anon.NewController(anonSvc))

	// Profile posts and reels (permanent; bytes live in media_objects).
	postsCtl := posts.NewController(posts.NewService(posts.NewRepository(pg)).WithActivity(activitySvc))
	posts.Register(authed, postsCtl)

	// Bots (#321, ADR 0002). People manage bots and add them to chats on the
	// authed group; bots themselves use /api/bot/v1 with a bot token. That
	// group reuses the person-facing controllers — a bot sends a message, a
	// key bundle or a file exactly as a person's client does, encrypted on
	// its own machine — behind bot auth, per-chat scopes and rate limits.
	botsCtl := bots.NewController(botsSvc)
	bots.Register(authed, botsCtl)

	// Connected apps (#337): a person links a third-party account through the
	// connector provider, and lets verified bots act with it.
	// What happens there reaches the person as activity and pushes.
	composio := connectors.NewComposio(connectors.ComposioConfig{
		APIKey:        cfg.Integrations.ComposioAPIKey,
		BaseURL:       cfg.Integrations.ComposioBaseURL,
		AuthConfigs:   cfg.Integrations.AuthConfigs,
		Toolkits:      integrations.Toolkits(),
		WebhookURL:    cfg.Integrations.WebhookURL,
		WebhookSecret: cfg.Integrations.WebhookSecret,
	})
	integrationsSvc := integrations.NewService(integrations.NewRepository(pg), composio, cfg.Integrations.CallbackURL).
		WithEvents(activitySvc, rdplatform.NewOnce(rdb)).
		WithSocial(integrations.Social{
			Files: sharedFiles{mediaSvc}, Dir: filepath.Join(cfg.Media.Dir, ".share"),
			PublicURL: integrations.PublicURL(cfg.Integrations.WebhookURL),
			Push:      notifSvc, Live: hub, Locales: notifSvc, Phones: keysRepo, Every: cfg.Integrations.InboxEvery,
		})
	integrationsCtl := integrations.NewController(integrationsSvc)
	integrations.Register(authed, integrationsCtl)
	integrations.RegisterWebhook(api, integrationsCtl)
	integrations.RegisterShared(api, integrationsCtl)
	// Nothing stays connected at a provider for an account that is deleted.
	usersSvc.WithBeforeDelete(integrationsSvc.DisconnectAll)

	mountBotAPI(api, botsSvc, botsCtl, botGateway, botAPIHandlers{
		keys: keysCtl, media: mediaCtl, messages: msgCtl, groups: groupsCtl, integrations: integrationsCtl,
	}, bots.NewRedisLimiter(rdb))

	// Imported sticker packs (bytes live in media_objects).
	stickersRepo := stickers.NewRepository(pg)
	stickersCtl := stickers.NewController(stickers.NewService(stickersRepo, mediaCopier{mediaSvc}))
	stickers.Register(authed, stickersCtl)

	// Calls: the server signs who may join which room and nothing else. No
	// audio or video passes through here — the SFU is a separate process, and
	// the streams are encrypted with a key derived on the devices.
	//
	// The history repo records who rang whom and who answered — the call log
	// read from bundled sample data before this.
	callsHistory := calls.NewHistoryRepo(pg)
	// A call whose participants all vanished would otherwise stay "running"
	// forever, and the log would offer to join an empty room.
	callSweeper := calls.NewSweeper(callsHistory, 10*time.Minute, 4*time.Hour)
	callsSvc := calls.NewService(
		calls.Config{
			URL:       cfg.LiveKit.URL,
			APIKey:    cfg.LiveKit.APIKey,
			APISecret: cfg.LiveKit.APISecret,
		},
		chatParticipation{msgRepo},
		userNames{usersRepo},
		callRinger{repo: msgRepo, hub: hub, push: notifSvc, activity: activitySvc},
		callsHistory,
		callTrace{repo: msgRepo, hub: hub},
	).WithBlocks(callBlocks{blocks: blocksRepo, chats: msgRepo}).WithPrivacy(msgRepo).WithContacts(msgRepo).
		WithRoom(callRoom(lkplatform.NewRoom(lkplatform.Config{
			URL:       cfg.LiveKit.URL,
			APIKey:    cfg.LiveKit.APIKey,
			APISecret: cfg.LiveKit.APISecret,
		})))
	// The age sweep is for what nothing else noticed: whoever is no longer in the
	// room is out of the call within a minute, not four hours.
	callSweeper.OnPeople(func(ctx context.Context) {
		if err := callsSvc.DropGone(ctx, time.Now()); err != nil && ctx.Err() == nil {
			slog.Warn("people gone from their calls not looked for", "err", err)
		}
	})
	calls.Register(authed, calls.NewController(callsSvc))
	blocks.Register(authed, blocksCtl)
	terms.Register(authed, terms.NewController(terms.NewService(terms.NewRepository(pg))))

	// Discover channels + posts.
	channelsRepo := channels.NewRepository(pg)
	channelsCtl := channels.NewController(channels.NewService(channelsRepo).WithBroadcaster(hub).WithActivity(activitySvc))
	channels.Register(authed, channelsCtl)

	// Live broadcasts. One person publishing to an audience that cannot
	// publish back — enforced in the token the SFU checks, not in the client.
	livesRepo := lives.NewRepo(pg)
	// A host whose phone dies reports nothing, so a broadcast would stay live
	// forever and offer an empty room. Same fault calls had, same backstop.
	liveSweeper := lives.NewSweeper(livesRepo, 10*time.Minute, 6*time.Hour)
	livesSvc := lives.NewService(
		lkplatform.NewSigner(lkplatform.Config{
			URL:       cfg.LiveKit.URL,
			APIKey:    cfg.LiveKit.APIKey,
			APISecret: cfg.LiveKit.APISecret,
		}),
		livesRepo,
		liveAudience{chats: msgRepo, channels: channelsRepo, groups: groupsRepo},
		userNames{usersRepo},
		liveAnnouncer{hub: hub, activity: activitySvc, channels: channelsRepo},
	).WithRoom(liveRoom(lkplatform.NewRoom(lkplatform.Config{
		URL:       cfg.LiveKit.URL,
		APIKey:    cfg.LiveKit.APIKey,
		APISecret: cfg.LiveKit.APISecret,
	})))
	livesSvc.WithAlerts(liveAlerter{
		push: notifSvc, activity: activitySvc, chats: msgRepo, blocks: callBlocks{blocks: blocksRepo, chats: msgRepo},
	})
	// The age sweep is for what nothing else noticed: a host who is no longer in
	// the room ends the live in two minutes, not six hours.
	liveSweeper.OnHosts(func(ctx context.Context) {
		if err := livesSvc.EndAbandoned(ctx, time.Now()); err != nil && ctx.Err() == nil {
			slog.Warn("lives without a host not checked", "err", err)
		}
	})
	lives.Register(authed, lives.NewController(livesSvc))

	// Hangout rooms (#261): a room in a chat that stays open while anyone is
	// in it, which people drop into without ringing anyone. Same SFU, same
	// end-to-end encryption as calls; everyone in a room publishes.
	roomsSvc := rooms.NewService(
		lkplatform.NewSigner(lkplatform.Config{
			URL:       cfg.LiveKit.URL,
			APIKey:    cfg.LiveKit.APIKey,
			APISecret: cfg.LiveKit.APISecret,
		}),
		rooms.NewRepository(pg),
		roomChats{chatParticipation{msgRepo}, liveAudience{chats: msgRepo, channels: channelsRepo, groups: groupsRepo}},
		userNames{usersRepo},
		roomAnnouncer{hub: hub},
	).WithPrivacy(msgRepo).
		WithBlocks(callBlocks{blocks: blocksRepo, chats: msgRepo}).
		WithSFU(roomSFU(lkplatform.NewRoom(lkplatform.Config{
			URL:       cfg.LiveKit.URL,
			APIKey:    cfg.LiveKit.APIKey,
			APISecret: cfg.LiveKit.APISecret,
		})))
	rooms.Register(authed, rooms.NewController(roomsSvc))
	// A phone that dies in a room reports nothing; this takes it out.
	roomSweeper := rooms.NewSweeper(roomsSvc, 15*time.Second, 45*time.Second, 12*time.Hour)

	// Game tables (#260, #501): cards, chess, draughts and connect four in a
	// video room, with friends or with whoever else wants to play. The server
	// holds the game and judges every move.
	lkConfig := lkplatform.Config{
		URL:       cfg.LiveKit.URL,
		APIKey:    cfg.LiveKit.APIKey,
		APISecret: cfg.LiveKit.APISecret,
	}
	playSvc := play.NewService(play.NewRepository(pg), hub, userNames{usersRepo}).
		WithPush(notifSvc).WithActivity(activitySvc).
		WithMedia(lkplatform.NewSigner(lkConfig), playSFU(lkplatform.NewRoom(lkConfig))).
		WithPlaces(playPlaces{calls: callsHistory, lives: livesSvc})
	if !cfg.PlayNewGames {
		playSvc.WithoutNewGames()
	}
	// Checked here: a nil engine in the interface would not be nil there.
	if chess := stockfish.Find(cfg.StockfishPath); chess != nil {
		openings, err := play.HelioOpenings()
		if err != nil {
			pg.Close()
			return nil, err
		}
		playSvc.WithFounder(chess).WithOpenings(openings)
	}
	play.Register(authed, play.NewController(playSvc))
	gifs.Register(authed, gifs.NewController(cfg.KlipyKey))

	// Games that run in a closed page (#753). Their files are at the root of
	// the host and for anyone: the page of a game has nothing to sign in with.
	webGames, err := webgames.Own()
	if err != nil {
		pg.Close()
		return nil, err
	}
	webGamesCtl, err := webgames.NewController(webGames, webgames.Config{Origin: cfg.GamesOrigin, Apps: cfg.HTTP.CORSOrigins})
	if err != nil {
		pg.Close()
		return nil, err
	}
	webgames.Register(authed, webGamesCtl)
	// What people from outside the team make: games beside ours, mods, themes and
	// filters, with their gallery, their review and their public pages.
	creatorsSvc, err := mountCreators(ctx, r, api, authed, cfg, creatorsDeps{
		pg: pg, rdb: rdb, hub: hub, users: usersSvc, admin: adminCtl, activity: activitySvc, locales: notifSvc, games: webGamesCtl,
		session: authSvc.DeviceSessionActive,
	})
	if err != nil {
		pg.Close()
		return nil, err
	}
	webgames.RegisterFiles(r, middleware.IPRateLimit(filesPerMinute, time.Minute), webGamesCtl)
	// Those games at a table, with friends (#770). A build that somebody is playing
	// keeps its files.
	playSvc.WithWebGames(playPages{house: webGamesCtl, made: creatorsSvc})
	creatorsSvc.WithTables(playSvc)

	return &Server{
		cfg: cfg, router: r, pg: pg, rdb: rdb,
		pushWorker: pushWorker, mediaSweeper: mediaSweeper, callSweeper: callSweeper,
		liveSweeper:  liveSweeper,
		roomSweeper:  roomSweeper,
		playSweeper:  play.NewSweeper(playSvc, time.Second, 45*time.Second),
		msgSweeper:   messages.NewSweeper(msgSvc, 5*time.Minute),
		anonSweeper:  anon.NewSweeper(anonSvc, time.Minute),
		botSweeper:   bots.NewSweeper(botsSvc, time.Hour),
		retention:    retention.NewSweeper(retention.NewRepository(pg), 6*time.Hour),
		billing:      billingSweeper,
		collabRemind: stories.NewCollabReminders(storiesSvc, 10*time.Minute),
		composio:     composio,
		integrations: integrations.NewWorker(integrationsSvc),
		botWebhooks:  botWebhooks,
		eventSweeper: events.NewSweeper(eventsSvc, 15*time.Second),
		creations:    creators.NewSweeper(creatorsSvc),
		errCh:        make(chan error, 2),
	}, nil
}

// chatParticipation and userNames adapt existing repositories to the narrow
// interfaces the calls module declares, so it imports neither — same pattern
// as mediaCopier below.
type chatParticipation struct{ repo *messages.Repository }

func (c chatParticipation) IsParticipant(ctx context.Context, chatID, userID uuid.UUID) (bool, error) {
	return c.repo.IsParticipant(ctx, chatID, userID)
}

func (c chatParticipation) MemberIDs(ctx context.Context, chatID uuid.UUID) ([]uuid.UUID, error) {
	return c.repo.ParticipantIDs(ctx, chatID)
}

// callRinger makes the other phones ring.
//
// Live participants get a websocket event, which the app turns into an
// incoming-call screen. Everyone else gets a push — without it a call is
// silent until someone happens to open the app.
type callRinger struct {
	repo     *messages.Repository
	hub      *realtime.Hub
	push     *notifications.Service
	activity activityfeed.Recorder
}

func (c callRinger) Ring(ctx context.Context, chatID, caller uuid.UUID, callerName, mode string) {
	ids, err := c.ringTargets(ctx, chatID, caller)
	if err != nil {
		return
	}
	data := map[string]string{
		"type":        "call.incoming",
		"chat_id":     chatID.String(),
		"caller_id":   caller.String(),
		"caller_name": callerName,
		"mode":        mode,
	}

	for _, uid := range ids {
		c.ringOne(ctx, uid, caller, callerName, mode, chatID, data)
	}
}

// ringTargets is who a call may wake. Ghost mode is reciprocal for typing
// and receipts: a ghost participant neither sends nor receives those
// signals, and must not receive call.incoming either.
func (c callRinger) ringTargets(ctx context.Context, chatID, caller uuid.UUID) ([]uuid.UUID, error) {
	ids, err := c.repo.NonGhostParticipantIDs(ctx, chatID)
	if err != nil {
		return nil, err
	}
	out := make([]uuid.UUID, 0, len(ids))
	for _, uid := range ids {
		if uid == caller {
			continue
		}
		out = append(out, uid)
	}
	return out, nil
}

// ringOne rings one person.
//
// Online, they get the websocket event, which the app turns into the
// incoming-call screen. That is never enough. "Online" is one open socket on
// any of their devices, and the phone in their pocket may be another one, or
// one that left the app and whose socket has not timed out yet: nothing there
// rings. So every device gets the push as well (#810), and an app that is in
// front does not ring twice for it.
func (c callRinger) ringOne(ctx context.Context, uid, caller uuid.UUID, callerName, mode string, chatID uuid.UUID, data map[string]string) {
	// Only the push says who it comes from: what goes over the websocket is the
	// call itself.
	push := pushfrom.Mark(data, pushfrom.ID(pushfrom.Person, &caller), pushfrom.ID(pushfrom.Group, &chatID))
	// The missed call takes the place of the banner that rang.
	push[notifications.CollapseKey] = callCollapse(chatID)
	// An iPhone with a PushKit token rings through CallKit, so the app on it
	// must not also ring itself when the websocket event arrives (#402). Unless
	// that push is one the person does not get: then an open app is what rings.
	if c.push != nil && c.push.HasVoipDevice(ctx, uid) && c.push.Wants(ctx, uid, "calls", push) {
		own := make(map[string]string, len(data)+1)
		for k, v := range data {
			own[k] = v
		}
		own["voip"] = "1"
		data = own
		push = pushfrom.Mark(push)
		push["voip"] = "1"
	}
	if c.hub != nil && c.hub.Online(uid) {
		c.hub.PublishJSON([]uuid.UUID{uid}, "call.incoming", chatID.String(), data)
	}
	if c.push != nil {
		if err := c.push.NotifyUser(ctx, uid, "calls", callerName, callBody(c.push.UserLocale(ctx, uid), mode), push); err != nil {
			log.Warn().Err(err).Str("user", uid.String()).Msg("call push not queued")
		}
	}
}

// RingUsers reaches a named few rather than everyone in the chat.
//
// Used when people are pulled into a call already running: they may not be in
// the conversation at all, so "everyone in the chat" would both miss them and
// ring people who are already talking.
func (c callRinger) RingUsers(ctx context.Context, chatID, caller uuid.UUID, users []uuid.UUID, callerName, mode string) {
	data := map[string]string{
		"type":        "call.incoming",
		"chat_id":     chatID.String(),
		"caller_id":   caller.String(),
		"caller_name": callerName,
		"mode":        mode,
	}
	visible, err := c.repo.NonGhostIDs(ctx, users)
	if err != nil {
		return
	}
	for _, uid := range visible {
		c.ringOne(ctx, uid, caller, callerName, mode, chatID, data)
	}
}

// Stopped tells the phones still ringing that the call is over.
//
// Silent: it only stops the ringing. What is left to read is Missed.
func (c callRinger) Stopped(ctx context.Context, chatID uuid.UUID, users []uuid.UUID) {
	data := map[string]string{
		"type":    "call.ended",
		"chat_id": chatID.String(),
	}
	for _, uid := range users {
		if c.hub != nil && c.hub.Online(uid) {
			c.hub.PublishJSON([]uuid.UUID{uid}, "call.ended", chatID.String(), data)
		}
		// A phone that is asleep hears about it only this way, an iPhone
		// ringing through CallKit and an Android ringing with the app closed.
		if c.push != nil {
			c.push.EndCallVoip(ctx, uid, data)
			// Online too: the app that rang may be asleep behind an open socket.
			c.push.EndCallNative(ctx, uid, data)
		}
	}
}

// Ended only over the websocket: nothing is ringing on these phones, so there is
// nothing to stop on one that is asleep, and it reads the log when it opens.
func (c callRinger) Ended(_ context.Context, chatID uuid.UUID, users []uuid.UUID) {
	if c.hub == nil {
		return
	}
	c.hub.PublishJSON(users, "call.ended", chatID.String(), map[string]string{
		"type":    "call.ended",
		"chat_id": chatID.String(),
	})
}

// Left only over the websocket: whoever is in the call has the app running, and
// one that does not hear it finds out by waiting.
func (c callRinger) Left(_ context.Context, chatID, who uuid.UUID, users []uuid.UUID) {
	if c.hub == nil {
		return
	}
	c.hub.PublishJSON(users, "call.left", chatID.String(), map[string]string{
		"type":    "call.left",
		"chat_id": chatID.String(),
		"user_id": who.String(),
	})
}

// Declined tells the caller, who is looking at the call screen: only over the
// websocket, because a phone that is not connected has no call on screen either.
func (c callRinger) Declined(_ context.Context, chatID, caller uuid.UUID) {
	if c.hub == nil {
		return
	}
	c.hub.PublishJSON([]uuid.UUID{caller}, "call.declined", chatID.String(), map[string]string{
		"type":    "call.declined",
		"chat_id": chatID.String(),
	})
}

// Missed leaves a notification, and an entry in the activity tab, that open the
// conversation when tapped.
func (c callRinger) Missed(ctx context.Context, chatID uuid.UUID, users []uuid.UUID, caller uuid.UUID, callerName, mode string) {
	if c.push == nil || c.activity == nil {
		return
	}
	detail := "voice"
	if mode == "video" {
		detail = "video"
	}
	data := map[string]string{"type": "call.missed", "chat_id": chatID.String(), notifications.CollapseKey: callCollapse(chatID)}
	for _, uid := range users {
		c.activity.Record(ctx, activityfeed.Item{
			UserID: uid, ActorID: &caller, Kind: activityfeed.CallMissed, ChatID: &chatID, Detail: detail,
			Push: &activityfeed.Push{
				Category: "calls", Title: callerName,
				Body: missedCallBody(c.push.UserLocale(ctx, uid), mode), Data: data,
			},
		})
	}
}

// callCollapse names the one notification that a call in a chat has.
func callCollapse(chatID uuid.UUID) string { return "call-" + chatID.String() }

// blockDirectory lets the blocks module ask whether a person exists and who
// the other side of a chat is, without importing users or messages.
type blockDirectory struct {
	users *users.Repository
	chats *messages.Repository
}

func (d blockDirectory) Exists(ctx context.Context, userID uuid.UUID) (bool, error) {
	_, err := d.users.ByID(ctx, userID)
	if err != nil {
		return false, nil
	}
	return true, nil
}

func (d blockDirectory) PeerOf(ctx context.Context, chatID, userID uuid.UUID) (uuid.UUID, error) {
	peer, err := d.chats.PeerUser(ctx, chatID, userID)
	if err != nil {
		return uuid.Nil, err
	}
	if peer == nil {
		// A group, which has no single peer. Calls read this as "not a
		// one-to-one call" and let it through, which is the intended rule.
		return uuid.Nil, errNoPeer
	}
	return peer.ID, nil
}

var errNoPeer = errors.New("no_peer")

// accountPIN lets keybackup demand the account PIN without importing auth.
type accountPIN struct{ svc *auth.Service }

func (a accountPIN) RequireWhenSet(ctx context.Context, userID uuid.UUID, pin string) error {
	err := a.svc.RequirePinWhenSet(ctx, userID, pin)
	switch {
	case err == nil:
		return nil
	case errors.Is(err, auth.ErrPinLocked):
		return keybackup.ErrPinLocked
	case errors.Is(err, auth.ErrInvalidPin), errors.Is(err, auth.ErrNoPinSet):
		return keybackup.ErrInvalidPin
	default:
		return err
	}
}

// callBlocks is the same pair of questions, for the calls module.
type callBlocks struct {
	blocks *blocks.Repo
	chats  *messages.Repository
}

// EitherWay answers "must these two be kept apart". A block does, and so does a
// no-contact period after a report, which an unblock does not lift. The calls
// module asks one question and gets both reasons.
func (c callBlocks) EitherWay(ctx context.Context, a, b uuid.UUID) (bool, error) {
	blocked, err := c.blocks.EitherWay(ctx, a, b)
	if err != nil || blocked {
		return blocked, err
	}
	until, err := c.chats.CooldownUntil(ctx, a, b)
	return until != nil, err
}

func (c callBlocks) PeerOf(ctx context.Context, chatID, userID uuid.UUID) (uuid.UUID, error) {
	return blockDirectory{chats: c.chats}.PeerOf(ctx, chatID, userID)
}

// liveAudience answers the two questions a broadcast asks, from the modules
// that already know: who is in a chat, and what a channel lets someone do.
//
// The same adapter pattern as chatParticipation — the lives module imports
// neither messages nor channels.
type liveAudience struct {
	chats    *messages.Repository
	channels *channels.Repository
	groups   *groups.Repository
}

// CanBroadcastToChannel mirrors who may post: a live is a post that happens
// now, and a channel that lets you write to it lets you speak to it.
func (a liveAudience) CanBroadcastToChannel(ctx context.Context, channelID, userID uuid.UUID) (bool, error) {
	c, err := a.channels.Get(ctx, channelID, userID)
	if err != nil {
		return false, err
	}
	switch c.Role {
	case string(channels.RoleOwner), string(channels.RoleAdmin):
		return true, nil
	case string(channels.RolePublisher):
		return c.WhoCanPost == string(channels.PostPublishers) ||
			c.WhoCanPost == string(channels.PostEveryone), nil
	default:
		return c.WhoCanPost == string(channels.PostEveryone) && c.Following, nil
	}
}

// CanWatchChannel: a public channel is public — that is the whole meaning of
// the setting. A private one admits the people who joined it.
func (a liveAudience) CanWatchChannel(ctx context.Context, channelID, userID uuid.UUID) (bool, error) {
	c, err := a.channels.Get(ctx, channelID, userID)
	if err != nil {
		return false, err
	}
	if c.Visibility == string(channels.VisPublic) {
		return true, nil
	}
	return c.Following, nil
}

func (a liveAudience) InChat(ctx context.Context, chatID, userID uuid.UUID) (bool, error) {
	return a.chats.IsParticipant(ctx, chatID, userID)
}

func (a liveAudience) ChatMembers(ctx context.Context, chatID uuid.UUID) ([]uuid.UUID, error) {
	return a.chats.ParticipantIDs(ctx, chatID)
}

func (a liveAudience) ChannelFollowers(ctx context.Context, channelID uuid.UUID) ([]uuid.UUID, error) {
	return a.channels.MemberIDs(ctx, channelID)
}

// DirectPeer: a live in a direct chat is hosted by both people in it.
func (a liveAudience) DirectPeer(ctx context.Context, chatID, userID uuid.UUID) (*uuid.UUID, error) {
	c, err := a.chats.GetChat(ctx, chatID)
	if err != nil || c.Type != messages.ChatDirect {
		return nil, err
	}
	ids, err := a.chats.ParticipantIDs(ctx, chatID)
	if err != nil {
		return nil, err
	}
	for _, id := range ids {
		if id != userID {
			return &id, nil
		}
	}
	return nil, nil
}

func (a liveAudience) IsContact(ctx context.Context, x, y uuid.UUID) (bool, error) {
	c, err := a.chats.FindDirectChat(ctx, x, y)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return false, nil
		}
		return false, err
	}
	return c.Status == messages.ChatStatusActive, nil
}

func (a liveAudience) Contacts(ctx context.Context, userID uuid.UUID) ([]uuid.UUID, error) {
	return a.chats.DirectPeerIDs(ctx, userID)
}

// ModeratesChat: group admins and moderators look after a live in their group.
func (a liveAudience) ModeratesChat(ctx context.Context, chatID, userID uuid.UUID) (bool, error) {
	role, err := a.groups.MemberRole(ctx, chatID, userID)
	if err != nil {
		return false, nil
	}
	return role == groups.RoleAdmin || role == groups.RoleModerator, nil
}

// ModeratesChannel: a channel's owner and admins, likewise.
func (a liveAudience) ModeratesChannel(ctx context.Context, channelID, userID uuid.UUID) (bool, error) {
	c, err := a.channels.Get(ctx, channelID, userID)
	if err != nil {
		return false, nil
	}
	return c.Role == string(channels.RoleOwner) || c.Role == string(channels.RoleAdmin), nil
}

// roomChats is the chat questions a hangout room asks: who is in it, and who
// moderates it.
type roomChats struct {
	chatParticipation
	audience liveAudience
}

func (c roomChats) ModeratesChat(ctx context.Context, chatID, userID uuid.UUID) (bool, error) {
	return c.audience.ModeratesChat(ctx, chatID, userID)
}

// callRoom keeps a nil *Room a nil interface, as liveRoom does.
func callRoom(r *lkplatform.Room) calls.RoomControl {
	if r == nil {
		return nil
	}
	return r
}

// roomSFU keeps a nil *Room a nil interface, as liveRoom does.
func roomSFU(r *lkplatform.Room) rooms.RoomControl {
	if r == nil {
		return nil
	}
	return r
}

// playPlaces is where a game can happen besides a table of its own: in a
// running call, for whoever is in it, and on the stage of a live.
type playPlaces struct {
	calls *calls.HistoryRepo
	lives *lives.Service
}

func (p playPlaces) Call(ctx context.Context, chat, user uuid.UUID) (play.Place, error) {
	id, running, err := p.calls.Running(ctx, chat)
	if err != nil {
		return play.Place{}, err
	}
	if !running {
		return play.Place{}, play.ErrNoTable
	}
	present, err := p.calls.Present(ctx, id)
	if err != nil {
		return play.Place{}, err
	}
	if !slices.Contains(present, user) {
		return play.Place{}, play.ErrNoTable
	}
	return play.Place{ID: id, ChatID: &chat, Sit: true, Run: true}, nil
}

func (p playPlaces) Live(ctx context.Context, live, user uuid.UUID) (play.Place, error) {
	part, err := p.lives.PartOf(ctx, live, user)
	if errors.Is(err, lives.ErrNoLive) || errors.Is(err, lives.ErrBanned) || errors.Is(err, lives.ErrNotAllowed) {
		return play.Place{}, play.ErrNoTable
	}
	if err != nil {
		return play.Place{}, err
	}
	return play.Place{ID: live, Sit: part.Stage, Run: part.Host}, nil
}

func (p playPlaces) Present(ctx context.Context, kind play.Origin, id uuid.UUID) ([]uuid.UUID, error) {
	if kind == play.OriginCall {
		return p.calls.Present(ctx, id)
	}
	ids, err := p.lives.Present(ctx, id)
	if errors.Is(err, lives.ErrNoLive) {
		return nil, nil
	}
	return ids, err
}

// playPages is what a table asks of a game that runs in a page: one of ours, or
// one that a creator made.
type playPages struct {
	house *webgames.Controller
	made  *creators.Service
}

func (p playPages) WebGame(ctx context.Context, user uuid.UUID, id, build string) (play.Web, error) {
	for _, g := range p.house.Games() {
		if g.ID != id {
			continue
		}
		if !slices.Contains(g.Permissions, "rooms") {
			return play.Web{}, engine.ErrUnknownGame
		}
		// The server carries one build of each of ours.
		if build != "" && build != g.Hash {
			return play.Web{}, play.ErrOldBuild
		}
		return play.Web{Build: g.Hash, Name: g.Name, Seats: g.Players.Max}, nil
	}
	var at *uuid.UUID
	if build != "" {
		b, err := uuid.Parse(build)
		if err != nil {
			return play.Web{}, engine.ErrUnknownGame
		}
		at = &b
	}
	g, err := p.made.Game(ctx, user, id, at)
	if errors.Is(err, creators.ErrNotTesting) {
		return play.Web{}, play.ErrTestOnly
	}
	if errors.Is(err, creators.ErrNotFound) || err == nil && !g.Rooms {
		return play.Web{}, engine.ErrUnknownGame
	}
	if err != nil {
		return play.Web{}, err
	}
	return play.Web{Build: g.Build.String(), Name: g.Name, Seats: g.Players.Max, Channel: string(g.Channel), By: g.By}, nil
}

// playSFU keeps a nil *Room a nil interface, as roomSFU does.
func playSFU(r *lkplatform.Room) play.SFU {
	if r == nil {
		return nil
	}
	return r
}

// roomAnnouncer tells a chat's members over the websocket. No push: opening a
// room rings nobody (#263 adds an opt-in alert).
type roomAnnouncer struct{ hub *realtime.Hub }

func (a roomAnnouncer) Announce(_ context.Context, users []uuid.UUID, event string, chatID uuid.UUID, body map[string]any) {
	if a.hub == nil || len(users) == 0 {
		return
	}
	body["type"] = event
	a.hub.PublishJSON(users, event, chatID.String(), body)
}

// liveRoom keeps a nil *Room a nil interface, so "no SFU" stays "nothing to
// tell it" instead of a call on a nil pointer.
func liveRoom(r *lkplatform.Room) lives.RoomControl {
	if r == nil {
		return nil
	}
	return r
}

// liveAnnouncer tells people over the websocket. Phones with the app closed are
// liveAlerter's, except for a channel's followers, who are told through their
// activity.
type liveAnnouncer struct {
	hub      *realtime.Hub
	activity activityfeed.Recorder
	channels *channels.Repository
}

func (a liveAnnouncer) Started(ctx context.Context, users []uuid.UUID, live lives.Live) {
	// A channel going live is an entry in its followers' activity tab, for
	// those who left the channel's notifications on (#547).
	if live.ChannelID != nil && a.activity != nil && a.channels != nil {
		go a.channelLive(context.WithoutCancel(ctx), users, live)
	}
	if a.hub == nil {
		return
	}
	a.hub.PublishJSON(users, "live.started", live.ID.String(), map[string]any{
		"type": "live.started", "live": live,
	})
}

func (a liveAnnouncer) channelLive(ctx context.Context, audience []uuid.UUID, live lives.Live) {
	notified, err := a.channels.NotifiedFollowers(ctx, *live.ChannelID)
	if err != nil {
		return
	}
	in := make(map[uuid.UUID]bool, len(audience))
	for _, id := range audience {
		in[id] = true
	}
	chID, liveID := *live.ChannelID, live.ID
	items := make([]activityfeed.Item, 0, len(notified))
	for _, uid := range notified {
		if !in[uid] {
			continue
		}
		items = append(items, activityfeed.Item{
			UserID: uid, Kind: activityfeed.ChannelLive,
			ChannelID: &chID, LiveID: &liveID, Preview: live.Title,
		})
	}
	a.activity.Record(ctx, items...)
}

func (a liveAnnouncer) Ended(_ context.Context, users []uuid.UUID, liveID uuid.UUID) {
	if a.hub == nil {
		return
	}
	a.hub.PublishJSON(users, "live.ended", liveID.String(), map[string]string{
		"type": "live.ended", "live_id": liveID.String(),
	})
}

// Notify carries everything that happens inside a live: comments, the stage,
// bans. The body gets the type and live id added so the client can route it
// without knowing which event it asked for.
func (a liveAnnouncer) Notify(_ context.Context, users []uuid.UUID, event string, liveID uuid.UUID, data map[string]any) {
	if a.hub == nil || len(users) == 0 {
		return
	}
	body := map[string]any{"type": event, "live_id": liveID.String()}
	for k, v := range data {
		body[k] = v
	}
	a.hub.PublishJSON(users, event, liveID.String(), body)
}

func (a liveAnnouncer) Viewers(_ context.Context, users []uuid.UUID, liveID uuid.UUID, n int) {
	if a.hub == nil {
		return
	}
	a.hub.PublishJSON(users, "live.viewers", liveID.String(), map[string]any{
		"type": "live.viewers", "live_id": liveID.String(), "viewers": n,
	})
}

func callBody(locale, mode string) string {
	pt := strings.HasPrefix(strings.ToLower(locale), "pt")
	switch {
	case pt && mode == "video":
		return "Videochamada a tocar"
	case pt:
		return "Chamada a tocar"
	case mode == "video":
		return "Incoming video call"
	}
	return "Incoming call"
}

func missedCallBody(locale, mode string) string {
	pt := strings.HasPrefix(strings.ToLower(locale), "pt")
	switch {
	case pt && mode == "video":
		return "Videochamada perdida"
	case pt:
		return "Chamada perdida"
	case mode == "video":
		return "Missed video call"
	}
	return "Missed call"
}

// callTrace writes the row a call leaves in the conversation.
//
// The content is the call id and mode, not a sentence: the outcome — answered,
// missed, how long it lasted — is not known when the row is written, and the
// client resolves it from the call log when rendering.
type callTrace struct {
	repo *messages.Repository
	hub  *realtime.Hub
}

func (c callTrace) RecordCall(ctx context.Context, chatID, caller, callID uuid.UUID, mode string) {
	body := fmt.Sprintf(`{"call_id":%q,"mode":%q}`, callID.String(), mode)
	id, err := c.repo.InsertMessage(ctx, chatID, caller, body, messages.MsgCall, nil, nil, messages.Origin{}, nil)
	if err != nil || c.hub == nil {
		return
	}
	// Live participants see the row appear as the call starts, which is what
	// makes "join" reachable without leaving the conversation. The whole
	// message, like any other: without its time the open chat showed no hour
	// on the row, and the phone could not store it.
	ctx = context.WithoutCancel(ctx)
	msg, err := c.repo.GetMessage(ctx, chatID, id)
	if err != nil {
		return
	}
	ids, err := c.repo.ParticipantIDs(ctx, chatID)
	if err != nil {
		return
	}
	c.hub.PublishJSON(ids, "message.new", chatID.String(), msg)
}

type userNames struct{ repo *users.Repository }

func (u userNames) DisplayName(ctx context.Context, userID uuid.UUID) (string, error) {
	usr, err := u.repo.ByID(ctx, userID)
	if err != nil || usr == nil {
		return "", err
	}
	return usr.DisplayName, nil
}

// mediaCopier adapts media.Service to the narrow interface the stickers
// module declares, so neither module has to know the other's shape.
type mediaCopier struct{ svc *media.Service }

func (m mediaCopier) Duplicate(ctx context.Context, srcID, newOwner uuid.UUID) (uuid.UUID, error) {
	// Only what the new owner may already read can be copied to them: a sticker
	// or its sound that came to them in a chat, never a file picked by its id.
	allowed, err := m.svc.CanRead(ctx, srcID, newOwner)
	if err != nil {
		return uuid.Nil, err
	}
	if !allowed {
		return uuid.Nil, media.ErrNotFound
	}
	obj, err := m.svc.Duplicate(ctx, srcID, newOwner)
	if err != nil {
		return uuid.Nil, err
	}
	return obj.ID, nil
}

func (m mediaCopier) SameAs(ctx context.Context, id uuid.UUID, among []uuid.UUID) (uuid.UUID, error) {
	return m.svc.SameAs(ctx, id, among)
}

func (s *Server) Handler() http.Handler { return s.router }

// ListenAndServe starts all listeners in the background.
// Returns immediately. Errors are sent to s.errCh.
func (s *Server) ListenAndServe() {
	s.pubSrv = &http.Server{
		Addr:              s.cfg.HTTP.Addr,
		Handler:           s.router,
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       2 * time.Minute,
		WriteTimeout:      2 * time.Minute,
		IdleTimeout:       2 * time.Minute,
	}
	go func() {
		err := s.pubSrv.ListenAndServe()
		if err != nil && !errors.Is(err, http.ErrServerClosed) {
			s.errCh <- err
		}
	}()

	if s.callSweeper != nil {
		s.callSweeper.Start()
	}
	if s.playSweeper != nil {
		s.playSweeper.Start()
	}
	if s.roomSweeper != nil {
		s.roomSweeper.Start()
	}
	if s.liveSweeper != nil {
		s.liveSweeper.Start()
	}
	if s.pushWorker != nil {
		s.pushWorker.Start()
	}
	if s.mediaSweeper != nil {
		s.mediaSweeper.Start()
	}
	if s.msgSweeper != nil {
		s.msgSweeper.Start()
	}
	if s.anonSweeper != nil {
		s.anonSweeper.Start()
	}
	if s.botWebhooks != nil {
		s.botWebhooks.Start()
	}
	if s.botSweeper != nil {
		s.botSweeper.Start()
	}
	if s.retention != nil {
		s.retention.Start()
	}
	if s.billing != nil {
		s.billing.Start()
	}
	if s.collabRemind != nil {
		s.collabRemind.Start()
	}
	if s.eventSweeper != nil {
		s.eventSweeper.Start()
	}
	if s.creations != nil {
		s.creations.Start()
	}
	if s.composio != nil {
		ctx, cancel := context.WithCancel(context.Background())
		s.stopComposio = cancel
		go s.composio.Run(ctx)
	}
	if s.integrations != nil {
		s.integrations.Start()
	}
}

// Err returns a channel that receives the first listener error.
func (s *Server) Err() <-chan error { return s.errCh }

// Close releases platform connections and stops all listeners.
// Safe to call multiple times.
func (s *Server) Close() {
	// Stop, not Start. This said Start, so shutting the server down launched
	// the sweeper's goroutine and ticker instead of cancelling them — the one
	// thing Close exists to do, done backwards.
	if s.callSweeper != nil {
		s.callSweeper.Stop()
	}
	if s.playSweeper != nil {
		s.playSweeper.Stop()
	}
	if s.roomSweeper != nil {
		s.roomSweeper.Stop()
	}
	if s.liveSweeper != nil {
		s.liveSweeper.Stop()
	}
	if s.pushWorker != nil {
		s.pushWorker.Stop()
	}
	if s.mediaSweeper != nil {
		s.mediaSweeper.Stop()
	}
	if s.msgSweeper != nil {
		s.msgSweeper.Stop()
	}
	if s.anonSweeper != nil {
		s.anonSweeper.Stop()
	}
	if s.botWebhooks != nil {
		s.botWebhooks.Stop()
	}
	if s.botSweeper != nil {
		s.botSweeper.Stop()
	}
	if s.retention != nil {
		s.retention.Stop()
	}
	if s.billing != nil {
		s.billing.Stop()
	}
	if s.collabRemind != nil {
		s.collabRemind.Stop()
	}
	if s.eventSweeper != nil {
		s.eventSweeper.Stop()
	}
	if s.creations != nil {
		s.creations.Stop()
	}
	if s.stopComposio != nil {
		s.stopComposio()
	}
	if s.integrations != nil {
		s.integrations.Stop()
	}
	if s.pubSrv != nil {
		_ = s.pubSrv.Close()
	}
	if s.rdb != nil {
		_ = s.rdb.Close()
	}
	if s.pg != nil {
		s.pg.Close()
	}
}

// chatOpener lets a blind story thread graduate into a real conversation
// without the stories module importing the messages one.
// anonMedia is the media module as anonymous conversations see it. Errors
// become anon.ErrNotFound: a missing or swept file is the same to the reader.
type anonMedia struct{ svc *media.Service }

func (m anonMedia) OwnedKind(ctx context.Context, id, owner uuid.UUID) (string, error) {
	obj, err := m.svc.Get(ctx, id, owner)
	if err != nil {
		return "", err
	}
	if obj.OwnerID != owner {
		return "", anon.ErrInvalidMedia
	}
	return string(obj.Kind), nil
}

func (m anonMedia) ExpireAt(ctx context.Context, id uuid.UUID, at time.Time) error {
	return m.svc.ExpireAt(ctx, id, at)
}

func (m anonMedia) Open(ctx context.Context, id uuid.UUID) (string, time.Time, *os.File, error) {
	obj, f, err := m.svc.OpenGranted(ctx, id)
	if errors.Is(err, media.ErrNotFound) {
		return "", time.Time{}, nil, anon.ErrNotFound
	}
	if err != nil {
		return "", time.Time{}, nil, err
	}
	return obj.MimeType, obj.CreatedAt, f, nil
}

// sharedFiles makes what goes to Instagram and Facebook out of what people
// uploaded here.
type sharedFiles struct{ svc *media.Service }

func (f sharedFiles) CanFlatten() bool { return f.svc.CanFlatten() }

func (f sharedFiles) Own(ctx context.Context, owner, id uuid.UUID) (bool, time.Duration, error) {
	video, length, err := f.svc.Own(ctx, owner, id)
	return video, length, sharedFileErr(err)
}

func (f sharedFiles) DropAt(ctx context.Context, owner, id uuid.UUID, at time.Time) error {
	return sharedFileErr(f.svc.DropAt(ctx, owner, id, at))
}

func (f sharedFiles) Flatten(ctx context.Context, owner uuid.UUID, r integrations.FileRequest, out string) error {
	return sharedFileErr(f.svc.Flatten(ctx, owner, media.FlatRequest{
		Media: r.Media, Overlay: r.Overlay, Story: r.Story, Among: r.Among, Whole: r.Whole, From: r.From, Length: r.Length,
	}, out))
}

func sharedFileErr(err error) error {
	switch {
	case errors.Is(err, media.ErrNotFound):
		return integrations.ErrFileGone
	case errors.Is(err, media.ErrUnsupported):
		return integrations.ErrFileFormat
	}
	return err
}

type chatOpener struct{ svc *messages.Service }

func (c chatOpener) OpenDirectChat(ctx context.Context, a, b uuid.UUID) (uuid.UUID, error) {
	chat, err := c.svc.CreateDirectChat(ctx, a, b)
	if err != nil {
		return uuid.Nil, err
	}
	return chat.ID, nil
}

// botAPIHandlers are the person-facing controllers the bot API reuses.
type botAPIHandlers struct {
	keys     *keys.Controller
	media    *media.Controller
	messages *messages.Controller
	groups   *groups.Controller
	// Optional: the connected-apps calls a verified bot makes (#337).
	integrations *integrations.Controller
}

// mountBotAPI is /api/bot/v1: bot-token auth, rate limits, and per-chat
// scopes in front of the same handlers a person's client calls. A bot sends a
// message, a key bundle or a file exactly as a client does — encrypted on its
// own machine (ADR 0002). Shared with the integration test so the two cannot
// drift.
func mountBotAPI(api *gin.RouterGroup, svc *bots.Service, ctl *bots.Controller, gw *bots.Gateway, h botAPIHandlers, limiter bots.Limiter) {
	g := api.Group("/bot/v1")
	g.Use(bots.Auth(svc), bots.RateLimit(limiter, svc.Strike))
	g.GET("/me", ctl.GetMe)
	if h.integrations != nil {
		integrations.RegisterBot(g, h.integrations)
	}
	// Slash commands (#324): global, or for one chat it is installed in.
	g.GET("/commands", ctl.GetBotCommands)
	g.PUT("/commands", ctl.PutCommands)
	g.POST("/autocomplete/:request_id", ctl.PostAutocompleteAnswer)
	// Envelopes addressed to the bot in privacy mode (#322); asking with an
	// offset confirms everything before it.
	g.GET("/updates", ctl.GetUpdates)
	// Events pushed live, with heartbeats, intents and resume (#323).
	if gw != nil {
		g.GET("/gateway", gw.Handler)
	}
	g.PUT("/keys", h.keys.PutKeys)
	g.GET("/keys/count", h.keys.GetMyCount)
	g.GET("/users/by-username/:username/keys", h.keys.GetBundle)
	g.GET("/users/by-username/:username/identity", h.keys.GetIdentity)
	g.POST("/media/upload", h.media.PostUpload)

	send := bots.RequireChatScope(svc, bots.ScopeSend)
	chat := g.Group("/chats/:id")
	chat.GET("", ctl.GetChat)
	chat.GET("/members", ctl.GetMembers)
	chat.GET("/commands", bots.RequireInstalled(svc), ctl.GetBotCommands)
	// A reply only one member sees (#325); checked inside, so it also works
	// in a direct chat with the bot, which has no installation.
	chat.POST("/ephemeral", ctl.PostEphemeral)
	chat.PUT("/commands", bots.RequireInstalled(svc), ctl.PutCommands)
	chat.POST("/messages", send, h.messages.PostMessage)
	chat.PATCH("/messages/:mid", send, h.messages.PatchMessage)
	chat.DELETE("/messages/:mid", send, h.messages.DeleteMessage)
	chat.POST("/messages/:mid/reactions", send, h.messages.PostReact)
	chat.DELETE("/messages/:mid/reactions", send, h.messages.DeleteReact)
	// Only a bot granted full read can page through a chat's history; in
	// privacy mode it could not decrypt it anyway (ADR 0002).
	chat.GET("/messages", bots.RequireChatScope(svc, bots.ScopeReadAll), h.messages.GetMessages)

	// Moderation (#333): only with members.manage, which admins grant openly.
	mod := chat.Group("/moderation", bots.RequireChatScope(svc, bots.ScopeManage))
	mod.POST("/members/:uid/mute", ctl.PostMute)
	mod.DELETE("/members/:uid/mute", ctl.DeleteMute)
	mod.POST("/members/:uid/kick", ctl.PostKick)
	mod.POST("/members/:uid/ban", ctl.PostBan)
	mod.DELETE("/members/:uid/ban", ctl.DeleteBan)
	mod.DELETE("/messages/:mid", ctl.DeleteModMessage)

	// Group sender keys. A bot distributes its own key to send into a group,
	// and collects the keys addressed to it — which exist only once it has
	// full read, because the server drops any others.
	grp := g.Group("/groups/:id")
	grp.POST("/sender-keys", send, h.groups.PostSenderKeys)
	grp.GET("/sender-keys", bots.RequireInstalled(svc), h.groups.GetSenderKeys)
}

// authRateLimits are the per-address limits in front of the public auth
// routes. Sending a text, trying codes and trying account PINs are what an
// attacker wants, and the per-number and per-account limits do not stop one
// address walking many of them (#590).
//
// One address is not one person: a mobile operator puts many behind the same
// one, and so does a school or a shop. They leave room for that (#813); the bill
// for texts has a budget of its own, and a number has its own limits.
func authRateLimits() []gin.HandlerFunc {
	return []gin.HandlerFunc{
		middleware.OnPaths(middleware.IPRateLimit(40, 10*time.Minute), "/api/auth/start"),
		middleware.OnPaths(middleware.IPRateLimit(120, 10*time.Minute), "/api/auth/verify"),
		// Account lockout already follows the PIN per account; this is the
		// bucket in front of it, against guessing spread across accounts.
		middleware.OnPaths(middleware.IPRateLimit(20, 10*time.Minute), "/api/auth/pin/verify"),
	}
}
