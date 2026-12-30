extends AudioStreamPlayer
## Four combustion events per crank revolution. Each bank feeds its own pipe.
const RATE := 22050.0
const BANK := [1, -1, 1, -1, -1, 1, -1, 1]
var cylinders := 8
var output: AudioStreamGeneratorPlayback
var rng := RandomNumberGenerator.new()
var phase := 0.0
var frequency := 800.0 / 15.0
var load_level := 0.0
var left_pipe := 0.0
var right_pipe := 0.0
var wind := 0.0
var road := 0.0
var cabin := 0.0
var last_rpm := 0.0
var transient := 0.0
var muffled := Vector2.ZERO

func _ready():
	var generator := AudioStreamGenerator.new()
	generator.mix_rate = RATE
	generator.buffer_length = 0.12
	stream = generator
	play()
	output = get_stream_playback()

func update_sound(rpm: float, gas: float, speed: float, inside: bool):
	if not playing:
		play()
		output = get_stream_playback()
	if last_rpm - rpm > 260.0 and gas > 0.2:
		transient = 1.0
	last_rpm = rpm
	var block := PackedVector2Array()
	block.resize(output.get_frames_available())
	var air := clampf(speed / 85.0, 0.0, 1.0)
	var tires := sqrt(air)
	var target := clampf(rpm, 600, 7500) * cylinders / 120.0
	for i in block.size():
		frequency += (target - frequency) * 0.002
		load_level += (gas - load_level) * 0.001
		cabin += (float(inside) - cabin) * 0.001
		phase = fmod(phase + frequency / RATE, 8.0)
		var pulse := phase - floorf(phase)
		var noise := rng.randf_range(-1, 1)
		var fire := exp(-pulse * 5.0) * sin(pulse * TAU) * (1.0 + 0.1 * noise)
		var bank: int = BANK[int(phase)]
		left_pipe += ((fire if bank > 0 else 0.0) - left_pipe) * 0.23
		right_pipe += ((fire if bank < 0 else 0.0) - right_pipe) * 0.23
		var growl := sin(phase * TAU) * 0.15 + sin(phase * PI) * 0.08
		var motor := Vector2(left_pipe + right_pipe * 0.55, right_pipe + left_pipe * 0.55)
		motor += Vector2.ONE * (growl - 0.054)
		motor *= (0.32 + load_level * 0.64 + air * 0.14) * (1.0 - transient * 0.7)
		road += (noise - road) * 0.36
		wind += (noise - wind) * 0.038
		transient *= 0.9988
		var mix := motor + Vector2.ONE * (wind * air * air * 0.62 + road * tires * 0.14 + transient * road * 0.42)
		muffled += (mix - muffled) * 0.12
		block[i] = mix.lerp(muffled * 0.64, cabin)
	if not block.is_empty():
		output.push_buffer(block)

func _exit_tree():
	stop()
	output = null
