extends RefCounted
## The small pictures of people, which come inside the message itself, as `data:image/jpeg;base64,…`.


## Puts it on a player, once.
static func show(it: ZwoPlayer, address: Variant) -> void:
	var text := str(address) if address is String else ""
	if text == it.get_meta(&"from", ""):
		return
	it.set_meta(&"from", text)
	it.avatar = from(text)


static func from(address: String) -> Texture2D:
	var at := address.find(";base64,")
	if at < 0:
		return null
	var bytes := Marshalls.base64_to_raw(address.substr(at + 8))
	var image := Image.new()
	var no := ERR_INVALID_DATA
	if bytes.size() > 12:
		if bytes[0] == 0xff:
			no = image.load_jpg_from_buffer(bytes)
		elif bytes[0] == 0x89:
			no = image.load_png_from_buffer(bytes)
		elif bytes[0] == 0x52:
			no = image.load_webp_from_buffer(bytes)
	return ImageTexture.create_from_image(image) if no == OK and not image.is_empty() else null
