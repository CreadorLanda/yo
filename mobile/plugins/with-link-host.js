/**
 * Let links on our domain open the app (#349).
 *
 * Android App Links and iOS Universal Links need the app to say which host it
 * answers for, and that is baked into the manifest and entitlements at build
 * time. The host is the deployment's choice, so it comes from
 * EXPO_PUBLIC_LINK_HOST when the build runs; without it this does nothing and
 * the app keeps only its zwosocial:// scheme.
 *
 * The www. form of the host is claimed too, so a link someone typed with www
 * opens the app as well; both hosts must then serve the files below.
 *
 * The other half is on the server: /.well-known/assetlinks.json and
 * /.well-known/apple-app-site-association must be served from the same host
 * (see server/.env.example), or the system will not trust the link.
 */
const { withAndroidManifest, withEntitlementsPlist } = require('expo/config-plugins');

// The prefixes in mobile/data/link-policy.ts, plus a (anonymous group invites).
const PREFIXES = ['a', 'i', 'c', 'u', 'b', 'l', 'p', 's', 'z'];

function host() {
  const h = (process.env.EXPO_PUBLIC_LINK_HOST || '').trim().toLowerCase();
  return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(h) ? h : '';
}

/** The link host and its www. form, the order officialHosts() reads them in. */
function linkHosts(linkHost) {
  return linkHost.startsWith('www.') ? [linkHost] : [linkHost, `www.${linkHost}`];
}

module.exports = function withLinkHost(config) {
  const linkHost = host();
  if (!linkHost) return config;
  const hosts = linkHosts(linkHost);

  config = withAndroidManifest(config, (cfg) => {
    const main = cfg.modResults.manifest.application?.[0]?.activity?.find(
      (a) => a.$['android:name'] === '.MainActivity',
    );
    if (!main) return cfg;
    main['intent-filter'] = main['intent-filter'] ?? [];
    const already = main['intent-filter'].some((f) =>
      (f.data ?? []).some((d) => d.$['android:host'] === linkHost),
    );
    if (!already) {
      main['intent-filter'].push({
        $: { 'android:autoVerify': 'true' },
        action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }],
        category: [
          { $: { 'android:name': 'android.intent.category.DEFAULT' } },
          { $: { 'android:name': 'android.intent.category.BROWSABLE' } },
        ],
        data: hosts.flatMap((h) =>
          PREFIXES.map((p) => ({
            $: {
              'android:scheme': 'https',
              'android:host': h,
              'android:pathPrefix': `/${p}/`,
            },
          })),
        ),
      });
    }
    return cfg;
  });

  return withEntitlementsPlist(config, (cfg) => {
    const key = 'com.apple.developer.associated-domains';
    const domains = new Set(cfg.modResults[key] ?? []);
    for (const h of hosts) domains.add(`applinks:${h}`);
    cfg.modResults[key] = [...domains];
    return cfg;
  });
};
module.exports.linkHosts = linkHosts;
module.exports.PREFIXES = PREFIXES;
