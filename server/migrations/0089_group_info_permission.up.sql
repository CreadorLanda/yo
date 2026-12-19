-- Who may change a group's name, photo and description (#587). Admins by
-- default, as before; an admin can open it to every member.
ALTER TABLE chats
    ADD COLUMN IF NOT EXISTS info_permission TEXT NOT NULL DEFAULT 'admin'
        CHECK (info_permission IN ('member', 'moderator', 'admin'));
