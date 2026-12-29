extends Control

const GOLD := Color("ffbe67")
const INK := Color("10151def")
const PALE := Color("b8c5ce")
const OPTIONS := {
	"Графика":["Low","Medium","High","Ultra","Extreme"],
	"Трафик":["Выкл","25%","50%","75%","100%"],
	"Руль":["Кнопки","Руль","Наклон"],
	"Звук":["Выкл","25%","50%","75%","100%"],
	"Время":["День","Закат","Ночь","Цикл"],
	"FOV":["50°","60°","70°","80°"],
	"Сиденье":["Ниже","Стандарт","Выше"],
	"ABS":["Выкл","Вкл"],
	"ESC":["Выкл","Вкл"]
}
var prefs := [2,2,0,3,1,1,1,1,1]
var game
var menu := true
var settings := false
var areas := {}
var fingers := {}
var wheel := 0.0
var font := ThemeDB.fallback_font

func _ready():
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
	areas[id] = rect
	var filled := hot or id in fingers.values()
	box(rect,GOLD if filled else INK)
	var px := 24
	var w := font.get_string_size(value,HORIZONTAL_ALIGNMENT_LEFT,-1,px).x
	label(rect.get_center()+Vector2(-w/2,8),value,px,INK if filled else Color.WHITE)

func _draw():
	areas.clear()
	var h := size.y
	var w := size.x
	if settings:
		draw_rect(Rect2(Vector2.ZERO,size),Color("0d1219e8"))
		var left := w/2-498
		label(Vector2(left,90),"НАСТРОЙКИ",38)
		for i in prefs.size():
			var p := Vector2(left+i%3*340,155+floori(i/3.)*124)
			var key = OPTIONS.keys()[i]
			label(p,key,20,PALE)
			button(str(i),Rect2(p+Vector2(0,12),Vector2(316,62)),OPTIONS[key][prefs[i]])
		button("settings",Rect2(left,540,316,72),"Готово",true)
	elif menu:
		draw_rect(Rect2(0,0,w,118),INK)
		label(Vector2(50,76),"DRIVE  2.0",52)
		label(Vector2(368,73),"08   /   DESERT VALLEY",23,GOLD)
		label(Vector2(w-204,72),"0.8.0   TEST",21,PALE)
		draw_rect(Rect2(0,h-146,w,146),INK)
		button("start",Rect2(50,h-112,288,78),"Тест трассы   →",true)
		button("settings",Rect2(358,h-112,235,78),"Настройки")
		label(Vector2(w-410,h-78),"Тест физики и карты",25)
		label(Vector2(w-410,h-44),"Временный кузов для отладки",19,PALE)
	else:
		button("home",Rect2(42,32,144,62),"Гараж")
		button("cam",Rect2(w-212,32,170,62),"Камера")
		button("reset",Rect2(202,32,136,62),"Сброс")
		var m = game.motion
		box(Rect2(w/2-173,h-134,346,107),INK)
		label(Vector2(w/2-146,h-66),"%03d" % roundi(m.speed*3.6),56)
		label(Vector2(w/2-24,h-70),"км/ч   D%d" % m.gear,23,GOLD)
		label(Vector2(w/2-143,h-40),"%04d RPM     /     %.2f км" % [m.rpm,m.distance/1000],18,PALE)
		if prefs[2] == 0:
			button("left",Rect2(42,h-164,130,130),"◀")
			button("right",Rect2(185,h-164,130,130),"▶")
		elif prefs[2] == 1:
			var c := Vector2(166,h-154)
			areas["wheel"] = Rect2(c-Vector2(135,135),Vector2(270,270))
			draw_circle(c,110,INK)
			draw_arc(c,99,0,TAU,64,PALE,9,true)
			var axis := Vector2.RIGHT.rotated(wheel*1.35)*96
			draw_line(c-axis,c+axis,GOLD,14,true)
		button("brake",Rect2(w-326,h-165,130,130),"ТОРМОЗ")
		button("gas",Rect2(w-180,h-236,138,201),"ГАЗ",true)

func touch(index: int, p: Vector2, down: bool):
	if not down:
		if fingers.get(index) == "wheel":
			wheel = 0
		fingers.erase(index)
		return
	for id in areas:
		if not areas[id].has_point(p):
			continue
		match id:
			"start","home":
				fingers.clear()
				wheel = 0
				menu = id == "home"
				game.change_mode()
			"cam": game.switch_camera()
			"reset": game.motion.reset()
			"settings": settings = not settings
			_:
				if settings:
					var i := int(id)
					prefs[i] = (prefs[i]+1)%OPTIONS[OPTIONS.keys()[i]].size()
					var file := ConfigFile.new()
					for j in prefs.size():
						file.set_value("drive",OPTIONS.keys()[j],prefs[j])
					file.save("user://drive.cfg")
					game.configure()
				else:
					fingers[index] = id
		return
	fingers[index] = "look"

func _input(e):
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
				game.change_mode()
			KEY_C: game.switch_camera()
			KEY_R: game.motion.reset()
