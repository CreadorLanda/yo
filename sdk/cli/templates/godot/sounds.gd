class_name Sounds
extends Node
## Notes that are made here, with no sound files.

## Of a scale where everything sounds well together.
const SCALE: Array[float] = [1.0, 1.125, 1.25, 1.5, 1.6875]
const VOICES := 6

var _voices: Array[AudioStreamPlayer] = []
var _next := 0


func _ready() -> void:
	var pluck := AudioStreamWAV.new()
	pluck.format = AudioStreamWAV.FORMAT_16_BITS
	pluck.mix_rate = 22050
	var wave := PackedByteArray()
	wave.resize(22050)
	for i in 11025:
		var t := i / 22050.0
		var loud := exp(-t * 9) * minf(1, t * 400)
		wave.encode_s16(i * 2, int((sin(t * TAU * 262) + sin(t * TAU * 524) * 0.3) * loud * 14000))
	pluck.data = wave
	for i in VOICES:
		_voices.append(AudioStreamPlayer.new())
		_voices[-1].stream = pluck
		add_child(_voices[-1])


## [param step] of the scale, from 0 up, or below 0 for low ones.
func note(step: int, loud := 1.0) -> void:
	var voice := _voices[_next % VOICES]
	_next += 1
	voice.pitch_scale = SCALE[posmod(step, 5)] * pow(2, floorf(step / 5.0))
	voice.volume_db = linear_to_db(loud)
	voice.play()
