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
	"ESC":["Выкл","Вкл"],
	"Детализация машин":["Low","Medium","High","Ultra","Extreme"],
	"Размер кнопок":["85%","100%","115%"],
	"Видимость кнопок":["40%","65%","85%","100%"],
	"Цвет":["Графит","Альпийский","Сапфир","Бордо","Охра"]
}
var prefs := [4,2,0,3,0,1,1,1,1,2,1,2,0]
var game
var menu := true
var settings := false
var section := "home"
var selected := 0
var classic := true
var press := {}
var hud := true
var inside := false
var transition := 0.0
var slide := 0.0
var needle := 0.0
var previews := []
const NAMES := ["Desert Valley","Спринт","Атмосфера"]
const DETAILS := ["100 КМ    /    ПУСТЫННОЕ ШОССЕ","2,5 КМ    /    ГОНКА НА ВРЕМЯ","СВОБОДНЫЙ ЗАЕЗД    /    СУМЕРКИ"]
const COLORS := ["505764","eeeeea","214990","85152c","df951e"]
var areas := {}
var fingers := {}
var wheel := 0.0
var font := ThemeDB.fallback_font

func _ready():
	set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	for i in 3:
		previews.append(load("res://previews/map%d.jpg"%i))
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
		var ink := Color(1.,1.,1.,opacity).lerp(GOLD,down)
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
	box(rect,GOLD if hot else Color("273345ca"))
	var filled := hot
	var px := 21 if pedal else 23
	var w := font.get_string_size(value,HORIZONTAL_ALIGNMENT_LEFT,-1,px).x
	label(rect.get_center()+Vector2(-w/2,8),value,px,INK if filled else Color.WHITE)

func _draw():
	areas.clear()
	var h := size.y
	var w := size.x
	if transition > 0:
		draw_rect(Rect2(Vector2.ZERO,size),Color(.03,.055,.085,transition*.65))
	if settings:
		draw_rect(Rect2(Vector2.ZERO,size),Color("0d1219ed"))
		var left := w/2-498
		label(Vector2(left,73),"НАСТРОЙКИ",36)
		for i in 12:
			var p := Vector2(left+i%3*340,128+floori(i/3.)*110)
			var key = OPTIONS.keys()[i]
			label(p,key,19,PALE)
			button(str(i),Rect2(p+Vector2(0,12),Vector2(316,62)),OPTIONS[key][prefs[i]])
		button("settings",Rect2(left,568,316,72),"Готово",true)
		button("credits",Rect2(left+340,568,316,72),"Лицензии")
	elif menu:
		draw_rect(Rect2(0,0,w,98),Color("0d1219dc"))
		label(Vector2(50,66),"DRIVE  2.0",43)
		label(Vector2(327,62),"08   /   "+NAMES[selected].to_upper(),19,GOLD)
		label(Vector2(w-204,60),"0.8.0   TEST",21,PALE)
		match section:
			"home":
				draw_rect(Rect2(0,h-128,w,128),Color("0d1219dc"))
				button("start",Rect2(44,h-103,220,75),"Играть   →",true)
				button("maps",Rect2(278,h-103,162,75),"Карта")
				button("garage",Rect2(454,h-103,166,75),"Гараж")
				button("settings",Rect2(634,h-103,190,75),"Настройки")
				label(Vector2(w-373,h-70),"BMW M5 Competition",27)
				label(Vector2(w-373,h-39),"2020    /    F90    /    8 AT",18,PALE)
				button("online",Rect2(w-269,110,225,54),"Мультиплеер")
			"maps":
				draw_rect(Rect2(0,98,w,h-98),Color("0c1219f5"))
				var x := w*.5-384+slide
				for j in [-1,0,1]:
					var k := posmod(selected+j,3)
					var r := Rect2(x+j*795,120,768,390)
					draw_texture_rect(previews[k],r,false,Color.WHITE if not j else Color("646977"))
					if j:
						areas["prev" if j<0 else "next"] = r
				box(Rect2(x,409,768,101),INK)
				label(Vector2(x+29,454),NAMES[selected],36)
				label(Vector2(x+30,488),DETAILS[selected],19,GOLD)
				if selected==0:
					button("layout",Rect2(x+485,432,256,57),"Classic   /   2 полосы" if classic else "Highway   /   6 полос",true)
				button("prev",Rect2(34,282,78,78),"←")
				button("next",Rect2(w-112,282,78,78),"→")
				button("back",Rect2(w/2-565,550,160,76),"Назад")
				button("4",Rect2(w/2-386,550,210,76),OPTIONS["Время"][prefs[4]])
				button("1",Rect2(w/2-156,550,274,76),"Трафик   "+OPTIONS["Трафик"][prefs[1]])
				button("start",Rect2(w/2+142,550,242,76),"Выехать   →",true)
			"garage":
				button("back",Rect2(42,h-110,145,72),"Назад")
				button("12",Rect2(201,h-110,274,72),OPTIONS["Цвет"][prefs[12]])
				button("inside",Rect2(489,h-110,190,72),"Кузов" if inside else "Салон")
				button("closer",Rect2(w-212,h-110,72,72),"+")
				button("farther",Rect2(w-126,h-110,72,72),"−")
				box(Rect2(42,120,414,63),INK)
				label(Vector2(65,160),"V8   •   460 кВт   •   750 Н·м   •   AWD",20,GOLD)
			"credits","online":
				draw_rect(Rect2(0,98,w,h-98),Color("0c1219f5"))
				var lines = ["Сетевая игра в разработке","Сейчас доступна одиночная поездка."] if section=="online" else [
					"2020 BMW M5 Competition   /   mdobby26",
					"sketchfab.com/3d-models/2020-bmw-m5-competition-6ef16e31bb474d53a4cbac6ec6c10a2f",
					"CC BY 4.0   •   https://creativecommons.org/licenses/by/4.0/",
					"DEV.ONE — нормали и текстуры. DRIVE — материалы, масштаб и анимация.",
					"Салон экспериментальный. Модель не одобрена производителем.",
					"Godot Engine   •   godotengine.org/license"]
				for i in lines.size():
					label(Vector2(65,190+i*54),lines[i],28 if i==0 else 20,GOLD if i==0 else PALE)
				button("back",Rect2(65,h-120,190,74),"Назад")
	else:
		button("home",Rect2(42,26,100,47),"Гараж")
		button("cam",Rect2(w-150,26,108,47),"Камера")
		button("reset",Rect2(154,26,98,47),"Сброс")
		button("hud",Rect2(w-244,26,82,47),"HUD")
		if game.selected == 1:
			box(Rect2(w/2-165,30,330,64),INK)
			label(Vector2(w/2-137,72),("Финиш   " if game.finished else "Спринт   ")+"%.2f с"%game.timer,27,GOLD)
		var m = game.motion
		if hud and game.mode!=1:
			var c := Vector2(w-166,h-247)
			draw_circle(c,74,Color("10182362"))
			draw_arc(c,72,2.52,6.91,80,Color("ffffff55"),4,true)
			draw_arc(c,72,2.52,2.52+4.39*needle,80,GOLD if needle<.89 else Color.RED,5,true)
			label(c+Vector2(-41,9),"%03d" % roundi(m.speed*3.6),42)
			label(c+Vector2(-44,36),"км/ч   D%d" % m.gear,18,GOLD)
		if prefs[2] == 0:
			button("left",Rect2(42,h-144,116,116),"←")
			button("right",Rect2(166,h-144,116,116),"→")
		elif prefs[2] == 1:
			var c := Vector2(166,h-154)
			areas["wheel"] = Rect2(c-Vector2(135,135),Vector2(270,270))
			draw_circle(c,110,Color("10182368"))
			draw_arc(c,99,0,TAU,64,PALE,9,true)
			var axis := Vector2.RIGHT.rotated(wheel*1.35)*96
			draw_line(c-axis,c+axis,GOLD,14,true)
		button("brake",Rect2(w-281,h-144,116,116),"ТОРМОЗ")
		button("gas",Rect2(w-158,h-160,124,145),"ГАЗ",true)

func touch(index: int, p: Vector2, down: bool):
	if not down:
		if fingers.get(index) == "wheel":
			wheel = 0
		fingers.erase(index)
		return
	for id in areas:
		if not areas[id].has_point(p):
			continue
		transition = .65
		match id:
			"maps","garage","online","credits":
				settings = false
				section = id
			"next","prev": cycle(1 if id=="next" else -1)
			"inside": inside = not inside
			"closer","farther": game.zoom = clampf(game.zoom+(.45 if id=="farther" else -.45),4.,7.)
			"layout": classic = not classic
			"hud": hud = not hud
			"back":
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
	fingers[index] = "look"

func _input(e):
	if e is InputEventScreenTouch:
		touch(e.index,e.position,e.pressed)
	elif e is InputEventScreenDrag:
		if fingers.get(e.index) == "wheel":
			wheel = clampf((e.position.x-166)/105.,-1,1)
		elif fingers.get(e.index) == "look" and not settings:
			if section=="maps":
				slide += e.relative.x
				if absf(slide)>100:
					cycle(-signi(int(slide)))
					fingers.erase(e.index)
			else:
				game.pan(e.relative)
	elif e is InputEventKey and e.pressed and not e.echo:
		match e.keycode:
			KEY_ENTER, KEY_ESCAPE:
				settings = false
				menu = not menu
				section = "home"
				game.change_mode()
			KEY_C: game.switch_camera()
			KEY_R: game.change_mode()

func cycle(direction: int):
	selected = posmod(selected+direction,3)
	slide = direction*290.

func _process(dt):
	for id in ["gas","brake","left","right"]:
		press[id] = move_toward(press.get(id,0.),float(id in fingers.values()),dt*8.)
	transition = move_toward(transition,0,dt*4.)
	if "look" not in fingers.values():
		slide = lerpf(slide,0,1.-exp(-dt*13.))
	needle = lerpf(needle,game.motion.rpm/7200.,1.-exp(-dt*14.))
