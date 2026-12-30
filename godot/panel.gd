extends Control

const SILVER := Color("e1e6ed")
const INK := Color("101115f2")
const PALE := Color("b7bdc8")
const OPTIONS := {
	"Графика":["Low","Medium","High","Ultra","Extreme"],
	"Трафик":["Выкл","25%","50%","75%","100%"],
	"Руль":["Кнопки","Руль","Наклон"],
	"Звук":["Выкл","25%","50%","75%","100%"],
	"Время":["День","Закат","Ночь","Цикл"],
	"FOV":["50°","60°","70°","80°"],
	"Сиденье":["Ниже","Стандарт","Выше"],
	"ABS":["Выкл","Вкл"],
	"ESC":["Выкл","Вкл"],
	"Детализация машин":["Low","Medium","High","Ultra","Extreme"],
	"Размер кнопок":["85%","100%","115%"],
	"Видимость кнопок":["40%","65%","85%","100%"],
	"Цвет":["Графит","Альпийский","Сапфир","Бордо","Охра"]
}
var prefs := [4,2,0,3,0,1,1,1,1,2,1,2,0]
const WORDMARK := preload("brand/vektra.svg")
var intro := preload("brand/intro.gd").new()
var game
var menu := true
var settings := false
var section := "home"
var press := {}
var hud := true
var inside := false
var choosing_car := false
var transition := 0.0
var zoom_target := 6.3
var needle := 0.0
const COLORS := ["505764","eeeeea","214990","85152c","df951e"]
var areas := {}
var fingers := {}
var wheel := 0.0
var font := ThemeDB.fallback_font

func _ready():
	add_child(intro)
	set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	var file := ConfigFile.new()
	if file.load("user://drive.cfg") == OK:
		for i in prefs.size():
			var key = OPTIONS.keys()[i]
			prefs[i] = clampi(file.get_value("drive",key,prefs[i]),0,OPTIONS[key].size()-1)

func label(p: Vector2, value: String, px: int, color := Color.WHITE):
	draw_string(font,p,value,HORIZONTAL_ALIGNMENT_LEFT,-1,px,color)

func box(rect: Rect2, color: Color):
	var style := StyleBoxFlat.new()
	style.bg_color = color
	style.set_corner_radius_all(12)
	draw_style_box(style,rect)

func button(id: String, rect: Rect2, value: String, hot := false):
	var pedal := id in ["gas","brake","left","right"]
	if pedal:
		var factor: float = .85+.15*prefs[10]
		rect = Rect2(rect.get_center()-rect.size*factor*.5,rect.size*factor)
	areas[id] = rect
	if not menu:
		var c := rect.get_center()
		var down: float = press.get(id,0.)
		var opacity: float = [.4,.65,.85,1.][prefs[11]]
		var ink := Color(1.,1.,1.,opacity).lerp(SILVER,down)
		var radius := minf(rect.size.x,rect.size.y)*(.38-.03*down)
		var bg := Color(.045,.07,.095,.34*opacity+.21*down)
		if pedal:
			draw_circle(c,radius,bg,true,-1,true)
			draw_arc(c,radius,0,TAU,48,ink,2,true)
			if id in ["left","right"]:
				var sign_x := 1 if id=="right" else -1
				draw_polyline([c+Vector2(-9*sign_x,-15),c+Vector2(7*sign_x,0),c+Vector2(-9*sign_x,15)],ink,5,true)
			else:
				var dims := Vector2(22,42) if id=="gas" else Vector2(39,26)
				draw_rect(Rect2(c-dims*.5,dims),ink,false,2,true)
				for i in [-1,0,1]:
					draw_line(c+Vector2(i*5,-dims.y*.31),c+Vector2(i*5,dims.y*.31),ink,2,true)
		else:
			box(rect,bg)
			label(c+Vector2(-font.get_string_size(value,HORIZONTAL_ALIGNMENT_LEFT,-1,18).x/2,6),value,18)
		return
	box(rect,SILVER if hot else Color("32353cdd"))
	var filled := hot
	var px := 21 if pedal else 23
	var w := font.get_string_size(value,HORIZONTAL_ALIGNMENT_LEFT,-1,px).x
	label(rect.get_center()+Vector2(-w/2,8),value,px,INK if filled else Color.WHITE)

func _draw():
	areas.clear()
	var shop = game.workshop
	var h := size.y
	var w := size.x
	if transition > 0 and menu:
		draw_set_transform(Vector2(0,18*transition*transition))
		draw_rect(Rect2(Vector2.ZERO,size),Color(.03,.055,.085,transition*.45))
	if settings:
		draw_rect(Rect2(Vector2.ZERO,size),Color("0e1014ed"))
		var left := w/2-498
		label(Vector2(left,73),"НАСТРОЙКИ",36)
		draw_texture_rect(WORDMARK,Rect2(left+724,48,154,24.7),false)
		label(Vector2(left+901,71),"v"+str(ProjectSettings.get_setting("application/config/version")),22,PALE)
		for i in 12:
			var p := Vector2(left+i%3*340,128+floori(i/3.)*110)
			var key = OPTIONS.keys()[i]
			label(p,key,19,PALE)
			button(str(i),Rect2(p+Vector2(0,12),Vector2(316,62)),OPTIONS[key][prefs[i]])
		button("settings",Rect2(left,568,316,72),"Готово",true)
		button("credits",Rect2(left+340,568,316,72),"Лицензии")
		if shop.available().size() < shop.Catalog.IDS.size():
			button("import",Rect2(left+680,568,316,72),"Импорт GLB")
	elif menu:
		draw_rect(Rect2(0,0,w,98),Color("0e1014dc"))
		draw_texture_rect(WORDMARK,Rect2(44,30,242,38.82),false)
		label(Vector2(327,62),"DESERT VALLEY    /    2 ПОЛОСЫ",19,SILVER)
		label(Vector2(w-275,58),"B E Y O N D   T H E   L I M I T",15,PALE)
		match section:
			"home":
				draw_rect(Rect2(0,h-128,w,128),Color("0e1014dc"))
				draw_line(Vector2(44,h-128),Vector2(w-44,h-128),Color("ffffff38"),1.)
				draw_line(Vector2(44,h-128),Vector2(299,h-128),SILVER,2.)
				button("start",Rect2(44,h-103,255,75),"На трассу   →",true)
				button("garage",Rect2(313,h-103,166,75),"Гараж")
				button("settings",Rect2(493,h-103,190,75),"Настройки")
				label(Vector2(w-373,h-70),shop.spec.title,25)
				label(Vector2(w-373,h-39),shop.spec.year,18,PALE)
			"garage":
				button("back",Rect2(42,h-110,145,72),"Назад")
				if shop.selected!="clk":
					button("12",Rect2(201,h-110,274,72),"Оригинал" if shop.rig and shop.original else OPTIONS["Цвет"][prefs[12]])
				button("cars",Rect2(w-423,120,381,63),"Скрыть список   ↑" if choosing_car else shop.spec.title+"   ↓")
				if choosing_car:
					var available: Array = shop.available()
					for i in shop.Catalog.IDS.size():
						var id: String = shop.Catalog.IDS[i]
						var row := Rect2(w-423,191+i*66,381,61)
						var info: Dictionary = shop.Catalog.DATA[id]
						var active: bool = id==shop.selected
						var present := id in available
						if present: areas["car/"+id] = row
						box(row,SILVER if active else Color("101318f5"))
						label(row.position+Vector2(18,26),info.title,21,INK if active else (Color.WHITE if present else PALE))
						label(row.position+Vector2(18,48),info.year if present else "Нет в сборке",15,INK if active else PALE)
						if active: label(row.position+Vector2(340,39),"✓",22,INK)
				if shop.busy or shop.message!="":
					box(Rect2(42,196,560,52),INK)
					label(Vector2(58,230),"Загрузка модели…" if shop.busy else shop.message,20)
				button("inside",Rect2(489,h-110,190,72),"Кузов" if inside else "Салон")
				button("closer",Rect2(w-212,h-110,72,72),"+")
				button("farther",Rect2(w-126,h-110,72,72),"−")
				box(Rect2(42,120,414,63),INK)
				label(Vector2(65,160),shop.spec.spec,20,SILVER)
			"credits":
				draw_rect(Rect2(0,98,w,h-98),Color("0c1219f5"))
				var lines = [
					"2020 BMW M5 Competition   /   mdobby26",
					"sketchfab.com/3d-models/2020-bmw-m5-competition-6ef16e31bb474d53a4cbac6ec6c10a2f",
					"CC BY 4.0   •   https://creativecommons.org/licenses/by/4.0/",
					"DEV.ONE — нормали и текстуры. VEKTRA — материалы, масштаб и анимация.",
					"Godot Engine   •   godotengine.org/license",
					"2018 BMW M5 F90   /   Res1n   •   CC BY 4.0",
					"BMW M5 CS   /   fvrenbld   •   CC BY 4.0",
					"BMW E36 318ti   /   Nothing Software   •   CC BY-NC 4.0   •   некоммерческое использование",
					"2002 Mercedes-Benz CLK DTM   /   Dave Love SketchFab   •   CC BY 4.0",
					"VEKTRA — привязка колёс, света, камер и коррекция отображения.",
					"https://creativecommons.org/licenses/by-nc/4.0/    •    Источники в ASSETS_LICENSES.md"]
				for i in lines.size():
					label(Vector2(65,154+i*39),lines[i],28 if i==0 else 20,SILVER if i==0 else PALE)
				button("back",Rect2(65,h-120,190,74),"Назад")
	else:
		button("home",Rect2(42,26,100,47),"Гараж")
		button("cam",Rect2(w-150,26,108,47),"Камера")
		button("reset",Rect2(154,26,98,47),"Сброс")
		button("hud",Rect2(w-244,26,82,47),"HUD")
		var m = game.motion
		if hud and game.mode!=1:
			var c := Vector2(w-166,h-247)
			draw_circle(c,74,Color("10182362"))
			draw_arc(c,72,2.52,6.91,80,Color("ffffff55"),4,true)
			draw_arc(c,72,2.52,2.52+4.39*needle,80,SILVER if needle<.89 else Color.RED,5,true)
			label(c+Vector2(-41,9),"%03d" % roundi(m.speed*3.6),42)
			label(c+Vector2(-44,36),"км/ч   D%d" % m.gear,18,SILVER)
		if prefs[2] == 0:
			button("left",Rect2(42,h-144,116,116),"←")
			button("right",Rect2(166,h-144,116,116),"→")
		elif prefs[2] == 1:
			var c := Vector2(166,h-154)
			areas["wheel"] = Rect2(c-Vector2(135,135),Vector2(270,270))
			draw_circle(c,110,Color("10182368"))
			draw_arc(c,99,0,TAU,64,PALE,9,true)
			var axis := Vector2.RIGHT.rotated(wheel*1.35)*96
			draw_line(c-axis,c+axis,SILVER,14,true)
		button("brake",Rect2(w-281,h-144,116,116),"ТОРМОЗ")
		button("gas",Rect2(w-158,h-160,124,145),"ГАЗ",true)

func touch(index: int, p: Vector2, down: bool):
	if game.workshop.busy: return
	if not down:
		if fingers.get(index) == "wheel":
			wheel = 0
		fingers.erase(index)
		return
	for id in areas:
		if not areas[id].has_point(p):
			continue
		queue_redraw()
		if id.begins_with("car/"):
			choosing_car = false
			game.workshop.select(id.trim_prefix("car/"))
			return
		transition = .85
		match id:
			"garage","credits":
				settings = false
				section = id
				choosing_car = id=="garage"
			"cars": choosing_car = not choosing_car
			"import":
				settings = false
				section = "garage"
				choosing_car = false
				game.workshop.pick()
			"inside":
				choosing_car = false
				inside = not inside
				game.glance = Vector2.ZERO
				game.look = Vector2.ZERO
			"closer","farther": zoom_target = clampf(zoom_target+(.45 if id=="farther" else -.45),4.,7.)
			"hud": hud = not hud
			"back":
				choosing_car = false
				inside = false
				section = "home"
			"start","home":
				fingers.clear()
				wheel = 0
				menu = id == "home"
				section = "home"
				game.change_mode()
			"cam": game.switch_camera()
			"reset": game.change_mode()
			"settings": settings = not settings
			_:
				if id.is_valid_int():
					var i := int(id)
					if i==12 and game.workshop.rig:
						game.workshop.original = not game.workshop.original and prefs[i]==COLORS.size()-1
						prefs[i] = (prefs[i]+1)%COLORS.size() if not game.workshop.original else 0
					else:
						prefs[i] = (prefs[i]+1)%OPTIONS[OPTIONS.keys()[i]].size()
					var file := ConfigFile.new()
					for j in prefs.size():
						file.set_value("drive",OPTIONS.keys()[j],prefs[j])
					file.save("user://drive.cfg")
					game.configure()
				else:
					transition = 0
					fingers[index] = id
		return
	if choosing_car:
		choosing_car = false
		queue_redraw()
	fingers[index] = "look"

func _input(e):
	if game.workshop.busy: return
	if intro.visible:
		if (e is InputEventScreenTouch or e is InputEventKey) and e.pressed:
			intro.hide()
			intro.set_process(false)
		return
	if e is InputEventScreenTouch:
		touch(e.index,e.position,e.pressed)
	elif e is InputEventScreenDrag:
		if fingers.get(e.index) == "wheel":
			wheel = clampf((e.position.x-166)/105.,-1,1)
		elif fingers.get(e.index) == "look" and not settings:
			game.pan(e.relative)
	elif e is InputEventKey and e.pressed and not e.echo:
		match e.keycode:
			KEY_ENTER, KEY_ESCAPE:
				settings = false
				menu = not menu
				inside = false
				queue_redraw()
				section = "home"
				game.change_mode()
			KEY_C: game.switch_camera()
			KEY_R: game.change_mode()

func release_inputs():
	fingers.clear()
	wheel = 0.

func _notification(what):
	if what == NOTIFICATION_RESIZED:
		queue_redraw()

func _process(dt):
	for id in ["gas","brake","left","right"]:
		press[id] = move_toward(press.get(id,0.),float(id in fingers.values()),dt*8.)
	if transition>0:
		transition = move_toward(transition,0,dt*3.)
		queue_redraw()
	game.zoom = lerpf(game.zoom,zoom_target,1.-exp(-dt*10.))
	needle = lerpf(needle,game.motion.rpm/7200.,1.-exp(-dt*14.))
