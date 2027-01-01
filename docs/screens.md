# 🖥️ ZwoSocial Screens

> Complete overview of all screens in ZwoSocial messaging app.

---

## 🎯 Screen List

| Screen | Status | Priority |
|--------|--------|----------|
| Terms of Use | ✅ Built | - |
| Login | ✅ Built | - |
| Registration | ✅ Built | - |
| Chats (Home) | ✅ Built | - |
| Messages | ✅ Built | - |
| Story Viewer | ✅ Built | - |
| Communities | 🚧 In Progress | High |
| Profile | 🔄 To Build | High |
| Settings | 🔄 To Build | High |
| Calls | 🔄 To Build | Medium |
| Notifications | 🔄 To Build | Low |

---

## Terms of Use ✅

Before registration and before anything else in the app (`components/terms/terms-gate.tsx`).

### Elements
- Logo, title and four points in short: privacy, rules, data and minimum age
- Terms of Use, in full inside the app; Privacy Policy, in the in-app browser
- A box to tick, then "Accept and continue"
- "I do not accept": explains that it is not possible to continue; with an account, offers to log out or to delete it

### Behaviour
- It lies over the navigator, like the app lock, so no link or notification goes round it. What was about to open is there once the terms are accepted
- The app lock opens first. An incoming call rings over it, and the terms are back when the call screen is left
- Whoever already has an account is asked too. A new version asks everybody again
- Logging out forgets it, so the next person to register on the phone is asked. A session that ended by itself does not
- The terms stay available in Settings → About

---

## Login Screen ✅

### Elements
- Logo
- Phone input (+55...)
- Password input
- "Forgot Password" button
- Login button (primary)
- "Create Account" link

---

## Registration Screen ✅

### Elements
- Phone verification (OTP)
- Photo picker
- Display name input
- Username input (optional)
- Continue button

---

## Welcome and what's new ✅

A sheet of cards that come up over the chat list. Each has a drawing of its own, a title, two or three lines and, on some, a button that leads to what it explains.

- **Welcome**: for an account less than 7 days old. What is in the app, privacy, stories, games, the account PIN.
- **What's new**: for everybody else, only the cards they have not seen, at most five.
- Each account sees a card once per device, and closing the sheet is what counts as seen. Both open again from *Settings › Help*.
- Never over the app lock, a ringing call, a question or another sheet, nor when the app was opened to go somewhere else.

To announce something, see `mobile/data/intro-cards.ts` and [design-system.md, 5.8](tech/design-system.md).

---

## Chats Screen (Home) ✅

### Elements
- AppBar with logo
- Stories ring (top)
  - Your story circle
  - Contacts' stories
- Search bar
- Chat list
  - Avatar
  - Name
  - Last message preview
  - Timestamp
  - Unread badge
- FAB: New Chat

### Features
- Pull to refresh
- Long press for options
- Swipe to archive

---

## Messages Screen ✅

### Header
- Back button
- Avatar
- Name
- Online status
- Call buttons (voice/video)
- More button (⋮)

### Message List
- Text messages
- Image messages
- Voice notes
- Sticker reactions

### Input Area
- Attachment button
- Text input
- Emoji button
- Microphone

### Features
- Long press for reactions
- Double tap for like
- Link preview

---

## Story Viewer ✅

### Your Stories
- Add story button
- Story thumbnails (24h)

### Viewing Stories
- Progress bar
- Tap left/right to navigate
- Long press for reactions

---

## Communities Screen 🚧

### Elements
- Community list
- Search
- Create community FAB

### Community Card
- Avatar
- Name
- Members count
- Last activity

---

## Profile Screen 🔄

### Header
- Large avatar
- Edit button
- Cover photo area

### Info Section
- Display name
- Username (@username)
- Bio
- Stats (posts, followers, following)

### Action Buttons
- Edit Profile
- Share Profile
- More options

### Tabs
- Media
- Stories
- Notes

---

## Settings Screen 🔄

### Sections
- Account
  - Change phone
  - Change email
  - Delete account
- Privacy
  - Last seen
  - Profile photo
  - Read receipts
  - Who can add me to groups: everyone, contacts, or invite link only
- Notifications
  - Message notifications
  - Group notifications
  - Call ringtones
  - Specific notifications: for each category, all, only from the people, groups, channels or games selected, or none
- Theme
  - Dark mode
  - Theme selection
  - Wallpaper
- Storage
  - Storage usage
  - Clear cache
- Help
  - FAQ
  - Contact us
  - Privacy policy
- About
  - Version
  - Terms

---

## Calls Screen 🔄

### Tabs
- All
- Missed

### Call Card
- Avatar
- Name
- Timestamp
- Call type icon
- Callback button

---

## Community Detail (In Progress) 🚧

### Header
- Community avatar
- Name
- Description
- Members count
- Admin badge

### Channels List
- #general
- #announcements
- Custom channels

### Members Tab
- Admin list
- Moderator list
- Member list
- Invite button

### Settings
- Edit community
- Mute notifications
- Leave community

---

## Dandara AI Screen (Features)

### AI Companion Features

1. **Message Summary**
   - Summarize group chat history
   - Key points extraction
   
2. **Smart Replies**
   - AI-generated quick responses
   
3. **Group Humor**
   - Join group chats (with permission)
   - Add humor/comments
   - Keep group alive
   
4. **Voice Assistant**
   - Voice commands
   - Call Dandara to summarize
   
5. **Personal Assistant**
   - Answer questions
   - Send messages
   - Schedule reminders
   
6. **Mini Games**
   - Trivia
   - Quiz
   - Dice
   - Rock Paper Scissors

---

## Screen Flow

```
Splash → Login → Registration → Chats (Home)
                              ↓
         ┌─────────────────────┼─────────────────────┐
         ↓                     ↓                     ↓
    Messages              Stories              Communities
         ↓
    Settings ←────────── Profile
```

---

## Screen Requirements

### Login → Registration
- [x] Phone input validation
- [x] OTP verification
- [ ] Profile photo picker (basic)
- [ ] Username availability check

### Chats → Messages
- [x] Chat list loading
- [x] Message display
- [x] Message input
- [ ] Message reactions
- [ ] Link preview

### Stories
- [x] Story viewer
- [x] Add story
- [ ] Multi-emoji reactions
- [ ] Comments on stories

### Communities
- [x] Community list
- [ ] Create community
- [ ] Channel management
- [ ] Member management
