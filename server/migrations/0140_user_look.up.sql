-- What a person's character looks like in the 3D games, as they made it: a
-- short text that says a number for each choice and two colours
-- (docs/tech/worlds.md, 5.1). Null until they make one.
ALTER TABLE users
    ADD COLUMN look TEXT
        CONSTRAINT users_look_shape
        CHECK (look ~ '^1\.([a-z][0-9]{1,3}){0,16}\.[0-9A-F]{6}\.[0-9A-F]{6}$' AND length(look) <= 96);
