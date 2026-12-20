-- PushKit token of an iPhone, kept apart from the ordinary push token (#402).
-- It is not interchangeable: it goes to APNs with its own topic, and only a
-- ringing call uses it.
ALTER TABLE push_devices ADD COLUMN voip_token TEXT;
