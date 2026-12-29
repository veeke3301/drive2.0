extends Node3D
var world = preload("world.gd").new()
var motion = preload("motion.gd").new()
var car = preload("car.gd").new()
var camera := Camera3D.new()

func _ready():
	add_child(world)
	add_child(motion)
	add_child(car)
	car.add_child(camera)
	camera.position = Vector3(0,2.4,6)
	world.update_world(motion.distance)
