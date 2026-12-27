import type { SidebarsConfig } from '@docusaurus/plugin-content-docs';

const sidebars: SidebarsConfig = {
  creations: [
    'creations/quick-start',
    'creations/which-one',
    {
      type: 'category',
      label: 'Mods',
      collapsed: false,
      items: [
        'mods',
        'creations/mods/message',
        'creations/mods/command',
        'creations/mods/page',
        'creations/mods/components',
        'creations/mods/shared',
        'creations/mods/canvas',
        'creations/mods/phone',
        'creations/mods/testing',
        'creations/mods/limits',
      ],
    },
    {
      type: 'category',
      label: '3D worlds',
      collapsed: true,
      items: [
        'creations/worlds/first',
        'creations/worlds/from-roblox',
        'creations/worlds/winning',
        'creations/worlds/editor',
        'creations/worlds/doing',
        'creations/worlds/rules',
        'creations/worlds/rounds',
      ],
    },
    {
      type: 'category',
      label: 'Web games',
      collapsed: true,
      items: [
        'creations/games/sdk',
        'creations/games/together',
        'creations/games/boards',
        'creations/games/javascript',
        'creations/games/godot',
        'creations/games/unity',
        'creations/games/closed-page',
        'creations/games/performance',
      ],
    },
    {
      type: 'category',
      label: 'Themes and filters',
      collapsed: false,
      items: [
        'creations/themes',
        'creations/filters',
      ],
    },
    {
      type: 'category',
      label: 'Tools',
      collapsed: false,
      items: [
        'creations/studio',
        'creations/cli',
        'creations/agents',
      ],
    },
    {
      type: 'category',
      label: 'Out to people',
      collapsed: false,
      items: [
        'creations/testers',
        'creations/permissions',
        'creations/publishing',
        'creations/checks',
        'creations/rules',
      ],
    },
    {
      type: 'category',
      label: 'Reference',
      collapsed: true,
      items: [
        'creations/reference/manifest',
        'creations/reference/mod',
        'creations/reference/games',
        'creations/reference/world',
        'creations/reference/testing',
      ],
    },
  ],
  // Bots. The name of this one is in the addresses of its translations.
  docs: [
    'intro',
    { type: 'category', label: 'Concepts', collapsed: false, items: ['concepts/encryption', 'concepts/privacy-mode'] },
    {
      type: 'category',
      label: 'Guides',
      collapsed: false,
      items: ['guides/commands', 'guides/interactive-messages', 'guides/events', 'guides/integrations', 'guides/build-with-an-llm'],
    },
    { type: 'category', label: 'SDKs', items: ['sdks/typescript', 'sdks/go'] },
    { type: 'category', label: 'API', items: ['api/overview', 'api/reference'] },
    'safety',
    'changelog',
  ],
};

export default sidebars;
