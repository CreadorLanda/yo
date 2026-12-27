import type * as Preset from '@docusaurus/preset-classic';
import type { Config } from '@docusaurus/types';

import { url, baseUrl } from './site';
import { dark, light } from './src/code-colors';

// What somebody who makes something for Zwo reads: creations (#753) in one half,
// bots (#330) in the other. Internal engineering notes stay in docs/.
const config: Config = {
  title: 'ZwoSocial Docs',
  tagline: 'Guides and API references for ZwoSocial mods, bots and creations',
  favicon: 'img/favicon.svg',
  url,
  baseUrl,
  organizationName: 'CreadorLanda',
  projectName: 'yo',
  trailingSlash: false,

  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
  // .md is plain CommonMark (JSON braces in examples stay text); .mdx is MDX.
  markdown: { format: 'detect', hooks: { onBrokenMarkdownLinks: 'throw', onBrokenMarkdownImages: 'throw' } },

  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'pt'],
    localeConfigs: {
      en: { label: 'English', htmlLang: 'en' },
      pt: { label: 'Português', htmlLang: 'pt-PT' },
    },
  },

  presets: [
    [
      'classic',
      {
        docs: {
          routeBasePath: '/',
          sidebarPath: './sidebars.ts',
          editUrl: 'https://github.com/CreadorLanda/yo/edit/dev/developers/',
          // The Bot API is v1; a v2 would be cut with `docusaurus docs:version`.
          lastVersion: 'current',
          versions: { current: { label: 'v1', path: '' } },
        },
        blog: false,
        theme: { customCss: './src/css/custom.css' },
      } satisfies Preset.Options,
    ],
  ],

  themes: [
    [
      '@easyops-cn/docusaurus-search-local',
      { hashed: true, language: ['en', 'pt'], docsRouteBasePath: '/', indexBlog: false },
    ],
  ],

  themeConfig: {
    colorMode: { respectPrefersColorScheme: true },
    docs: { sidebar: { autoCollapseCategories: false } },
    tableOfContents: { minHeadingLevel: 2, maxHeadingLevel: 3 },
    navbar: {
      title: 'ZwoSocial Docs',
      logo: { alt: 'ZwoSocial', src: 'img/favicon.svg' },
      items: [
        { to: '/mods', label: 'Mods', activeBaseRegex: '/(mods|creations/(mods|reference/mod))(/|$)' },
        { to: '/bots', label: 'Bots', activeBaseRegex: '/(bots|concepts|guides|sdks|safety|changelog)(/|$)' },
        { to: '/creations/quick-start', label: 'Creations', activeBaseRegex: '/creations/(?!mods/|reference/mod$)' },
        { to: '/api/reference', label: 'API', activeBasePath: '/api' },
        { type: 'localeDropdown', position: 'right' },
        { href: 'https://github.com/CreadorLanda/yo/tree/dev/sdk', label: 'GitHub', position: 'right' },
      ],
    },
    footer: {
      links: [
        { label: 'llms.txt', href: 'pathname:///llms.txt' },
        { label: 'GitHub', href: 'https://github.com/CreadorLanda/yo' },
      ],
    },
    prism: { theme: light, darkTheme: dark, additionalLanguages: ['bash', 'json', 'go', 'csharp', 'gdscript'] },
  } satisfies Preset.ThemeConfig,
};

export default config;
