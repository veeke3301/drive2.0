extends Control
## A short, skippable reveal. All positions are relative to the viewport.
const LOGO := preload("vektra.svg")
const SLOGAN := "BEYOND THE LIMIT"
const DURATION := 2.65
var elapsed := 0.0

func _ready():
	set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE

func _process(delta):
	elapsed += delta
	if elapsed >= DURATION:
		hide()
		set_process(false)
	else:
		queue_redraw()

func _draw():
	var center := size*.5
	var width := minf(size.x*.71, size.y*1.52)
	var scale_px := width/960.
	var origin := center-Vector2(width*.5,151*scale_px)
	var alpha := 1.-smoothstep(2.16,DURATION,elapsed)
	draw_rect(Rect2(Vector2.ZERO,size),Color(.055,.062,.078,alpha))
	# Crop in the clear gutters between custom glyphs.
	var stops := [0,150,302,483,643,800,960]
	for i in 6:
		var t := smoothstep(.08+.065*i,.69+.065*i,elapsed)
		var x := float(stops[i])
		var span := Vector2(stops[i+1]-x,154)
		var offset := Vector2(x+22.*(1.-t),-11.*(1.-t))
		draw_texture_rect_region(LOGO,Rect2(origin+offset*scale_px,span*scale_px),
			Rect2(x*2.,0,span.x*2.,308),Color(1,1,1,t*alpha))
	var half := width*.434*smoothstep(.57,1.31,elapsed)
	var y := center.y+66.*scale_px
	draw_line(Vector2(center.x-half,y),Vector2(center.x+half,y),Color(.61,.65,.71,.8*alpha),maxf(1,3*scale_px),true)
	var t := smoothstep(.95,1.62,elapsed)
	var px := maxi(13,roundi(38*scale_px))
	var font := ThemeDB.fallback_font
	var spacing := (17.+6.*(1.-t))*scale_px
	var length := spacing*(SLOGAN.length()-1)
	for ch in SLOGAN:
		length += font.get_string_size(ch,HORIZONTAL_ALIGNMENT_LEFT,-1,px).x
	var pos := Vector2(center.x-length*.5,center.y+(149.+10.*(1.-t))*scale_px)
	for ch in SLOGAN:
		draw_string(font,pos,ch,HORIZONTAL_ALIGNMENT_LEFT,-1,px,Color(.7,.74,.8,t*alpha))
		pos.x += font.get_string_size(ch,HORIZONTAL_ALIGNMENT_LEFT,-1,px).x+spacing
