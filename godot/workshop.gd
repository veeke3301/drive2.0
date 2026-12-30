extends Node
const Catalog = preload("vehicle_profiles.gd")
var selected := "m5_2020"
var spec: Dictionary = Catalog.DATA[selected]
var rig
var thread: Thread
var busy := false
var message := ""
var original := true
var picker: FileDialog
var game

func available() -> Array:
	var result := ["m5_2020"]
	for id in Catalog.IDS.slice(1):
		if FileAccess.file_exists(path_for(id)): result.append(id)
	return result

func path_for(id: String) -> String:
	var local := "res://models/"+id+".vcar"
	return local if FileAccess.file_exists(local) else "user://"+id+".glb"

func pick():
	if busy: return
	if not picker:
		picker = FileDialog.new()
		picker.use_native_dialog = true
		picker.access = FileDialog.ACCESS_FILESYSTEM
		picker.file_mode = FileDialog.FILE_MODE_OPEN_FILE
		picker.title = "VEKTRA · GLB"
		picker.file_selected.connect(func(path): select("",path))
		add_child(picker)
	picker.popup_centered_ratio(.8)

func cycle(step: int):
	var ids = available()
	select(ids[posmod(ids.find(selected)+step,ids.size())])

func select(id: String, path := ""):
	if busy or id==selected or not game.panel.menu: return
	message = ""
	if id=="m5_2020":
		install(id,null)
		return
	busy = true
	get_viewport().disable_3d = true
	game.panel.queue_redraw()
	thread = Thread.new()
	if thread.start(decode.bind(path if id=="" else path_for(id),id))!=OK:
		busy = false
		thread = null
		get_viewport().disable_3d = false
		message = "Не удалось запустить загрузку"

func decode(path: String, id: String) -> Dictionary:
	var file := FileAccess.open(path,FileAccess.READ)
	if not file or file.get_length()>60000000: return {}
	var bytes := file.get_buffer(60000000 if file.get_length()<=0 else file.get_length())
	file.close()
	var hash := HashingContext.new()
	hash.start(HashingContext.HASH_SHA256)
	hash.update(bytes)
	var digest := hash.finish().hex_encode()
	var key := ""
	for item in Catalog.IDS:
		if Catalog.DATA[item].get("hash","")==digest: key = item
	if key=="" or (id!="" and id!=key): return {}
	var doc := GLTFDocument.new()
	var state := GLTFState.new()
	if doc.append_from_buffer(bytes,"",state)!=OK: return {}
	if id=="":
		var out := FileAccess.open("user://"+key+".glb",FileAccess.WRITE)
		if not out or not out.store_buffer(bytes): return {}
		out.close()
	return {"key":key,"doc":doc,"state":state}

func _process(_dt):
	if not busy or thread.is_alive(): return
	var result: Dictionary = thread.wait_to_finish()
	thread = null
	busy = false
	get_viewport().disable_3d = false
	message = "Нужен оригинальный GLB из списка VEKTRA"
	if not result.is_empty():
		var model = result.doc.generate_scene(result.state)
		if model:
			install(result.key,model)
			message = ""
	game.panel.queue_redraw()

func install(id: String, model):
	if rig:
		rig.free()
		rig = null
	selected = id
	spec = Catalog.DATA[id]
	original = true
	game.car.transform = Transform3D.IDENTITY
	for node in game.car.get_children():
		if node is Node3D and node!=game.camera and not (node is MeshInstance3D and node in game.mirrors.surfaces):
			node.visible = model==null and not node is Light3D
	if model:
		rig = preload("vehicle_rig.gd").new()
		game.car.add_child(rig)
		rig.bind(model,id)
	game.motion.set_profile(id)
	game.sound.cylinders = 4 if id=="e36" else 8
	game.mirrors.configure(spec,rig)
	game.change_mode()
	game.panel.queue_redraw()

func _exit_tree():
	if thread: thread.wait_to_finish()
