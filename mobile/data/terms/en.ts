import type { TermsText } from './model';

/** The Terms of Use. After changing them, run `bun scripts/terms.mjs`. */
export const en: TermsText = {
  title: 'Terms of Use',
  intro:
    'These terms are the agreement between the people who use ZwoSocial and the person who provides it. They apply to the app, to the server and to everything published through them. The Privacy Policy explains which data is processed and is part of this agreement.',
  sections: [
    {
      title: 'Who provides the service',
      body: [
        'ZwoSocial is provided by the person named as responsible in the Privacy Policy. The contact given there is also the one for any matter about these terms.',
      ],
    },
    {
      title: 'Who may use it',
      body: [
        'You must be 13 years old, or the minimum age for digital consent in your country if that is higher. Anyone who is not old enough to enter into a contract in their country needs the authorisation of their legal representative.',
        'Some features, such as playing with people you do not know, require you to be 18 and ask you to confirm it.',
      ],
    },
    {
      title: 'Your account',
      body: [
        'An account is personal and is linked to a phone number that belongs to you.',
        [
          'Provide true information and do not pretend to be another person or organisation.',
          'Do not share your verification codes, your account PIN or your lock code. ZwoSocial never asks for them in a message.',
          'If you suspect that someone else has access, end the sessions you do not recognise in Settings.',
        ],
        'You are responsible for what is done from your account, unless it was used without authorisation and through no fault of yours.',
      ],
    },
    {
      title: 'What is not allowed',
      body: [
        'By using ZwoSocial, you agree not to:',
        [
          'threaten, harass, humiliate or incite hatred or violence;',
          'create, request or share sexual content that involves minors, in any form;',
          'disclose intimate images or personal data of another person without their consent;',
          'defraud, deceive, impersonate others or send bulk messages that nobody asked for;',
          'promote or sell illegal goods and services;',
          'infringe copyright, trade marks or other rights of third parties;',
          'distribute malicious software, attack the service, bypass its limits or collect the data of other people automatically;',
          'use unfair means in the games or in their rankings.',
        ],
        'Bots are allowed through their own platform and under the rules it publishes.',
      ],
    },
    {
      title: 'Your content',
      body: [
        'What you write, send and publish remains yours. You must have the right to share it.',
        'For the service to work, you authorise ZwoSocial to store, transmit, adapt (for example, reduce an image) and show that content to the people you choose. This authorisation is free of charge, serves only to provide the service and ends when you delete the content or the account, except for the copies that other people have already received.',
      ],
    },
    {
      title: 'Encrypted conversations and backups',
      body: [
        'Private and group conversations are end-to-end encrypted: the server cannot read the messages. For the same reason, it cannot recover them either. If you lose your phone and do not have the backup protected by the PIN, or if you forget the PIN, that history is lost.',
        'Stories, channels, comments, lives and group calls are not end-to-end encrypted. The Privacy Policy states what is encrypted and what is not.',
      ],
    },
    {
      title: 'Reports and measures',
      body: [
        'You may report people, conversations and posts in the app. When you report a conversation, the messages you select are sent as a copy to the moderation team.',
        'If these terms or the law are breached, the content may be removed and the account may be limited, suspended or closed, depending on how serious the breach is. If you believe a measure is unfair, you may ask for a review through the contact in the Privacy Policy.',
      ],
    },
    {
      title: 'Bots, connected apps and other services',
      body: [
        'Third-party bots, the accounts of other services that you decide to connect and the links you open are managed by other organisations, under their own terms. What each bot or connection may do is shown before you authorise it, and you may withdraw that authorisation at any time.',
      ],
    },
    {
      title: 'The service',
      body: [
        'ZwoSocial aims to be available at all times, but it may have failures, maintenance interruptions or features that change or cease to exist. If a feature has a cost, the price is shown before any payment.',
        'ZwoSocial does not replace the telephone network and does not allow calls to emergency numbers.',
      ],
    },
    {
      title: 'Open source',
      body: [
        'The ZwoSocial code is published under the AGPL-3.0 licence. These terms govern the service and do not limit the rights that licence grants over the code.',
      ],
    },
    {
      title: 'Liability',
      body: [
        'The service is provided as it is. To the extent permitted by law, there is no liability for indirect damage, for content published by other people or for failures of third-party services.',
        'Nothing in these terms excludes liability that the law does not allow to be excluded, nor the rights that the law guarantees to consumers.',
      ],
    },
    {
      title: 'Ending',
      body: [
        'You may stop using ZwoSocial whenever you wish and delete your account in Settings. Deletion is immediate and permanent.',
      ],
    },
    {
      title: 'Changes to these terms',
      body: [
        'If these terms change in a relevant way, the new version is shown in the app and must be accepted in order to continue. The date at the beginning indicates the version in force.',
      ],
    },
    {
      title: 'Applicable law',
      body: [
        'These terms are governed by the law of the Republic of Angola, without prejudice to the consumer protection rules that are mandatory in the country where you live.',
      ],
    },
  ],
};
