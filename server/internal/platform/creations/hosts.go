package creations

import (
	"fmt"
	"net/netip"
	"regexp"
	"slices"
	"strings"
)

var (
	labelShape = regexp.MustCompile(`^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$`)
	hostLetter = regexp.MustCompile(`[a-z]`)

	// Names that never leave a house or a computer, or that anybody can point at one.
	insideNames = []string{"localhost", "localdomain", "local", "internal", "intranet", "lan", "home", "corp", "private", "arpa",
		"onion", "test", "example", "invalid", "nip.io", "sslip.io", "xip.io", "localtest.me", "lvh.me", "vcap.me"}
	// Ours. The server knows more of its own names, and says so (Options.Hosts).
	ownHosts = []string{"zwosocial.com"}
)

// under says whether host is one of names, or inside one of them.
func under(host string, names []string) bool {
	return slices.ContainsFunc(names, func(n string) bool {
		return host == n || (len(host) > len(n) && strings.HasSuffix(host, n) && host[len(host)-len(n)-1] == '.')
	})
}

// CheckHost reads a name of a site as a manifest writes it. What it answers goes
// into the policy of a page and in front of whoever is asked, so it is a plain
// name of the open internet and nothing else.
func CheckHost(raw string) (string, *Text) {
	no := func(pt, en string) (string, *Text) { return "", &Text{pt, en} }
	host := strings.ToLower(strings.TrimSpace(raw))
	shown := clip(host)
	switch {
	case host == "":
		return no("Há um site sem nome na lista.", "There is a site without a name in the list.")
	case strings.Contains(host, "://") || strings.ContainsAny(host, "/?#@"):
		return no(fmt.Sprintf("%q é um endereço, e aqui vai só o nome do site.", shown), fmt.Sprintf("%q is an address, and only the name of the site goes here.", shown))
	case strings.Contains(host, "*"):
		return no(fmt.Sprintf("%q abre sites que ninguém viu.", shown), fmt.Sprintf("%q opens sites that nobody has seen.", shown))
	}
	if _, err := netip.ParseAddr(strings.Trim(host, "[]")); err == nil || !hostLetter.MatchString(host[strings.LastIndexByte(host, '.')+1:]) {
		return no(fmt.Sprintf("%q é um número, e não o nome de um site.", shown), fmt.Sprintf("%q is a number, and not the name of a site.", shown))
	}
	if strings.Contains(host, ":") {
		return no(fmt.Sprintf("%q tem uma porta. Só se fala com sites pela porta do https.", shown), fmt.Sprintf("%q has a port. Sites are only spoken to on the one of https.", shown))
	}
	labels := strings.Split(host, ".")
	if len(host) > 253 || len(labels) < 2 || slices.ContainsFunc(labels, func(l string) bool { return !labelShape.MatchString(l) }) {
		return no(fmt.Sprintf("%q não é o nome de um site.", shown), fmt.Sprintf("%q is not the name of a site.", shown))
	}
	switch {
	case under(host, insideNames):
		return no(fmt.Sprintf("%q não está na internet: fica na rede de casa ou no próprio telemóvel.", shown), fmt.Sprintf("%q is not on the internet: it is in the network of a home, or in the phone itself.", shown))
	case under(host, ownHosts):
		return no(fmt.Sprintf("%q é do Zwo. O que precisas do Zwo vem pelo SDK.", shown), fmt.Sprintf("%q belongs to Zwo. What you need from Zwo comes through the SDK.", shown))
	}
	if name := tracker(host); name != "" {
		return no(fmt.Sprintf("%q serve para seguir pessoas ou mostrar anúncios (%s), e isso não entra no Zwo.", shown, name), fmt.Sprintf("%q is there to follow people or to show ads (%s), and that does not come into Zwo.", shown, name))
	}
	return host, nil
}

// tracker is the name of whoever follows people or shows ads from a host, or
// nothing.
func tracker(host string) string {
	for h := host; h != ""; {
		if name := trackers[h]; name != "" {
			return name
		}
		_, rest, more := strings.Cut(h, ".")
		if !more {
			break
		}
		h = rest
	}
	return ""
}

// trackers are the best known kits that measure people or show ads, by where
// they speak to. None of it comes into a creation (CONTRIBUTING.md): not even
// what calls itself anonymous.
var trackers = map[string]string{
	"google-analytics.com": "Google Analytics", "analytics.google.com": "Google Analytics", "googletagmanager.com": "Google Tag Manager",
	"app-measurement.com": "Firebase Analytics", "firebase-settings.crashlytics.com": "Crashlytics", "firebaselogging.googleapis.com": "Firebase",
	"firebaselogging-pa.googleapis.com": "Firebase", "crashlyticsreports-pa.googleapis.com": "Crashlytics",
	"doubleclick.net": "Google Ads", "googlesyndication.com": "Google Ads", "googleadservices.com": "Google Ads", "adservice.google.com": "Google Ads",
	"admob.com": "AdMob", "imasdk.googleapis.com": "Google Ads", "googletagservices.com": "Google Ads",
	"connect.facebook.net": "Meta", "graph.facebook.com": "Meta", "pixel.facebook.com": "Meta", "an.facebook.com": "Meta",
	"analytics.tiktok.com": "TikTok", "ads.tiktok.com": "TikTok", "sc-static.net": "Snap", "tr.snapchat.com": "Snap",
	"static.ads-twitter.com": "X", "ads-twitter.com": "X", "ct.pinterest.com": "Pinterest", "bat.bing.com": "Microsoft Ads", "clarity.ms": "Microsoft Clarity",
	"mc.yandex.ru": "Yandex Metrica", "mc.yandex.com": "Yandex Metrica", "an.yandex.ru": "Yandex Ads", "appmetrica.yandex.net": "AppMetrica", "hm.baidu.com": "Baidu",
	"segment.io": "Segment", "segment.com": "Segment", "mixpanel.com": "Mixpanel", "amplitude.com": "Amplitude", "hotjar.com": "Hotjar", "hotjar.io": "Hotjar",
	"fullstory.com": "FullStory", "heap.io": "Heap", "heapanalytics.com": "Heap", "logrocket.io": "LogRocket", "lr-ingest.io": "LogRocket", "mouseflow.com": "Mouseflow",
	"posthog.com": "PostHog", "plausible.io": "Plausible", "matomo.cloud": "Matomo", "cloudflareinsights.com": "Cloudflare", "umami.is": "Umami", "umami.dev": "Umami",
	"countly.com": "Countly", "flurry.com": "Flurry", "kissmetrics.io": "Kissmetrics", "chartbeat.com": "Chartbeat", "chartbeat.net": "Chartbeat", "statcounter.com": "StatCounter",
	"scorecardresearch.com": "Comscore", "quantserve.com": "Quantcast", "newrelic.com": "New Relic", "nr-data.net": "New Relic", "datadoghq.com": "Datadog",
	"datadoghq-browser-agent.com": "Datadog", "sentry.io": "Sentry", "sentry-cdn.com": "Sentry", "bugsnag.com": "Bugsnag", "rollbar.com": "Rollbar", "instabug.com": "Instabug",
	"appsflyer.com": "AppsFlyer", "appsflyersdk.com": "AppsFlyer", "adjust.com": "Adjust", "adjust.io": "Adjust", "branch.io": "Branch", "kochava.com": "Kochava",
	"singular.net": "Singular", "tenjin.io": "Tenjin", "tenjin.com": "Tenjin", "onesignal.com": "OneSignal", "clevertap.com": "CleverTap", "braze.com": "Braze",
	"gameanalytics.com": "GameAnalytics", "unityads.unity3d.com": "Unity Ads", "ads.unity3d.com": "Unity Ads", "deltadna.net": "deltaDNA", "bytebrew.io": "ByteBrew",
	"applovin.com": "AppLovin", "applvn.com": "AppLovin", "ironsrc.com": "ironSource", "supersonicads.com": "ironSource", "is.com": "ironSource", "vungle.com": "Vungle",
	"chartboost.com": "Chartboost", "adcolony.com": "AdColony", "inmobi.com": "InMobi", "mopub.com": "MoPub", "startappservice.com": "Start.io", "tapjoy.com": "Tapjoy",
	"fyber.com": "Fyber", "pangle.io": "Pangle", "mintegral.com": "Mintegral", "smaato.net": "Smaato", "liftoff.io": "Liftoff", "digitalturbine.com": "Digital Turbine",
	"taboola.com": "Taboola", "outbrain.com": "Outbrain", "criteo.com": "Criteo", "criteo.net": "Criteo", "adnxs.com": "Xandr", "pubmatic.com": "PubMatic",
	"rubiconproject.com": "Magnite", "openx.net": "OpenX", "amazon-adsystem.com": "Amazon Ads", "media.net": "Media.net", "propellerads.com": "PropellerAds",
	"adsterra.com": "Adsterra", "popads.net": "PopAds", "exoclick.com": "ExoClick", "monetag.com": "Monetag", "adinplay.com": "AdinPlay", "venatusmedia.com": "Venatus",
	"sdk.crazygames.com": "CrazyGames", "game-cdn.poki.com": "Poki", "gamedistribution.com": "GameDistribution", "gamemonetize.com": "GameMonetize", "gamepix.com": "GamePix",
}

// kits are the names that the same things have as packages. In a bundle they
// stay behind in the text, between quotes.
var kits = map[string]string{
	"@sentry/browser": "Sentry", "@sentry/react": "Sentry", "@sentry/core": "Sentry", "posthog-js": "PostHog", "mixpanel-browser": "Mixpanel",
	"amplitude-js": "Amplitude", "@amplitude/analytics-browser": "Amplitude", "@segment/analytics-next": "Segment",
	"@datadog/browser-rum": "Datadog", "@datadog/browser-logs": "Datadog", "logrocket": "LogRocket", "@fullstory/browser": "FullStory",
	"@hotjar/browser": "Hotjar", "react-ga": "Google Analytics", "react-ga4": "Google Analytics", "react-gtm-module": "Google Tag Manager",
	"@firebase/analytics": "Firebase Analytics", "firebase/analytics": "Firebase Analytics", "@firebase/performance": "Firebase", "gameanalytics": "GameAnalytics",
	"@bugsnag/js": "Bugsnag", "@newrelic/browser-agent": "New Relic", "matomo-tracker": "Matomo", "plausible-tracker": "Plausible", "@vercel/analytics": "Vercel Analytics",
	"@microsoft/clarity": "Microsoft Clarity", "@bytebrew/web-sdk": "ByteBrew",
}

// These are named inside engines and libraries, in what they say to whoever
// writes a game. Nothing connects to them.
var quietHosts = []string{
	"w3.org", "whatwg.org", "ietf.org", "ecma-international.org", "tc39.es", "khronos.org", "json-schema.org", "schema.org", "xmlsoap.org", "purl.org", "xml.org",
	"mozilla.org", "webkit.org", "chromium.org", "chromestatus.com", "crbug.com", "caniuse.com", "web.dev", "developer.chrome.com", "developer.apple.com", "developers.google.com", "goo.gl",
	"github.com", "github.io", "gitlab.com", "bitbucket.org", "npmjs.com", "npmjs.org", "nodejs.org", "stackoverflow.com", "stackexchange.com", "wikipedia.org", "creativecommons.org",
	"opensource.org", "apache.org", "gnu.org", "unlicense.org", "mit-license.org", "typescriptlang.org", "babeljs.io", "webpack.js.org", "vitejs.dev", "vite.dev", "rollupjs.org", "esbuild.github.io",
	"reactjs.org", "react.dev", "fb.me", "vuejs.org", "svelte.dev", "emscripten.org", "webassembly.org", "sqlite.org", "zlib.net",
	"phaser.io", "photonstorm.com", "pixijs.com", "pixijs.io", "threejs.org", "babylonjs.com", "playcanvas.com", "godotengine.org", "unity3d.com", "unity.com", "gdevelop.io", "construct.net",
	"esotericsoftware.com", "gsap.com", "greensock.com", "howlerjs.com", "tonejs.org", "box2d.org", "shadertoy.com", "adobe.com", "lottiefiles.com", "paulirish.com", "my.opera.com", "quirksmode.org",
	"example.com", "example.org", "example.net", "zwosocial.com",
}

// codeHosts give out programs. A page here runs only what is in its package.
var codeHosts = []string{"jsdelivr.net", "unpkg.com", "cdnjs.cloudflare.com", "esm.sh", "skypack.dev", "jspm.dev", "jspm.io", "raw.githubusercontent.com",
	"gist.githubusercontent.com", "ajax.googleapis.com", "code.jquery.com", "statically.io", "bootcdn.net", "aspnetcdn.com"}
