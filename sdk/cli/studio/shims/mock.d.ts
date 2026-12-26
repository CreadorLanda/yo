/** Of mobile/data/mock.ts, only what the modules that the Studio takes from the app look at. */
export type MessageAttachment = { kind: string; game?: string; web?: unknown };
export type Message = {
  id: string;
  text: string;
  time: string;
  fromMe: boolean;
  sentAt?: string;
  senderId?: string;
  senderName?: string;
  system?: boolean;
  call?: unknown;
  attachment?: MessageAttachment;
  deletedAt?: string;
  viewOnce?: boolean;
  linkPreview?: unknown;
  linkWait?: boolean;
  interactive?: unknown;
};
