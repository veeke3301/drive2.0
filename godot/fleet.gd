extends RefCounted

## Shared by the garage and traffic. Models own their mesh, paint and light setup.
## Set traffic and tint before adding an AI car to the scene tree.
const CARS := [preload("res://m5.gd")]
