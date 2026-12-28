extends SceneTree
## Films one shot of the real game. The simulation runs at a fixed 30 steps a second, without
## drawing until the shot begins, so the same plan always gives the same take.
##
## godot --path <Commit-Grove>/game --fixed-fps 30 --script film.gd -- shots.json <shot> <folder> [stills]
## writes <folder>/<shot>.rgb, raw 8-bit pictures at 30 a second, and <shot>.log if the plan asks for the
## animals' thoughts. With "stills" it saves a few PNGs instead.
const Store := preload("res://save_store.gd")
class Preview extends "res://desktop.gd":
	func _ready() -> void:
		set_process(false)
const FPS := 30.0
var main; var world; var cam: Camera3D; var desk
var home_fov := 33.0
var home_basis := Basis.IDENTITY
var home_at := Vector3.ZERO
var aim := Vector3.INF

func _initialize() -> void:
	call_deferred("run")

func ground(p: Vector2, up := 0.0) -> Vector3:
	return Vector3(p.x, maxf(0.0, world.terrain.height_at(p.x, p.y)) + up, p.y)

## Where a named subject is right now, in the world.
func subject(who) -> Vector3:
	if who is Array:
		return Vector3(who[0], who[1], who[2])
	var v = main.visitors
	if v.minds.has(who):
		return ground(v.minds[who].life.at, 0.9)
	if v.night and v.night.minds.has(who):
		return ground(v.night.minds[who].life.at, 0.6)
	if who == "owl": return v.night.owl.global_position
	if who == "stag": return v.ecology.year.stag.global_position + Vector3(0, 1.4, 0)
	if who == "eagle": return v.ecology.ridge.birds[0].body.global_position
	if who.begins_with("goat"): return v.ecology.crag.herd[int(who.substr(4))].at + Vector3(0, 0.6, 0)
	if who.begins_with("duck"): return ground(v.ecology.shore.mallards[int(who.substr(4))].point, 0.2)
	if who.begins_with("small"):
		var s = v.ecology.understory.residents[int(who.substr(5))]
		return s.at if s.at is Vector3 else ground(s.at, 0.2)
	if who == "nest": return main.nest.global_position
	push_error("Unknown subject " + str(who)); return Vector3.ZERO

func smooth(a: float, b: float, x: float) -> float:
	var u := clampf((x - a) / maxf(0.0001, b - a), 0.0, 1.0)
	return u * u * u * (u * (u * 6.0 - 15.0) + 10.0)

## zoom 1 is the wallpaper's own framing. A larger number looks closer, at the middle of the subjects.
func frame_camera(shot: Dictionary, t: float) -> void:
	var keys: Array = shot.get("camera", [])
	if keys.is_empty():
		return
	var zoom: float = keys[0].zoom
	var spot := look_spot(keys[0])
	for i in range(1, keys.size()):
		var u := smooth(keys[i - 1].t, keys[i].t, t)
		zoom = lerpf(zoom, keys[i].zoom, u)
		spot = spot.lerp(look_spot(keys[i]), u)
	# Follow softly: a camera on a tripod, not one tied to the animal.
	aim = spot if not aim.is_finite() else aim.lerp(spot, 1.0 - exp(-float(shot.get("follow", 2.2)) / FPS))
	var share := clampf((zoom - 1.0) / 0.35, 0.0, 1.0)
	cam.fov = rad_to_deg(2.0 * atan(tan(deg_to_rad(home_fov * 0.5)) / zoom))
	var toward := Basis.looking_at(aim - home_at, Vector3.UP)
	cam.basis = home_basis.slerp(toward, share).orthonormalized()

func look_spot(key: Dictionary) -> Vector3:
	var who = key.get("at", [0.0, 0.0, -4.0])
	var middle := Vector3.ZERO
	if who is Array and who.size() > 0 and who[0] is String:
		for one in who: middle += subject(one) / who.size()
	else:
		middle = subject(who)
	var off: Array = key.get("off", [0.0, 0.0, 0.0])
	return middle + Vector3(off[0], off[1], off[2])

func set_hour(hour: float) -> void:
	var sky = world.lighting
	sky.mode = "fast"
	sky.start_time = world.time - (hour - 5.0) * sky.CYCLE_SECONDS / 24.0

func run() -> void:
	var args := OS.get_cmdline_user_args()
	var plan = JSON.parse_string(FileAccess.get_file_as_string(args[0]))
	var shot: Dictionary = plan[args[1]]
	var folder: String = args[2]
	var stills := args.size() > 3 and args[3] == "stills"
	preload("res://world/wildlife/visitors.gd").fixed_seed = int(shot.get("seed", 3))
	seed(int(shot.get("seed", 3)))
	var size := Vector2i(1920, 1080) if shot.has("panels") else Vector2i(960, 540)
	root.size = size
	root.content_scale_mode = Window.CONTENT_SCALE_MODE_DISABLED
	desk = Preview.new()
	desk.quality = "sharp" if shot.has("panels") else "native"
	desk.lighting = shot.get("lighting", "day")
	desk.weather = shot.get("weather", "clear")
	root.add_child(desk)
	RenderingServer.render_loop_enabled = false
	desk.add_screen(Rect2i(Vector2i.ZERO, size), Store.new("user://film_%s_%d" % [args[1], Time.get_unix_time_from_system()]))
	main = desk.primary; world = main.world; cam = world.get_node("Camera")
	main.landscape.view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	home_fov = cam.fov; home_basis = cam.basis; home_at = cam.position
	if shot.get("species", "Oak") != "Oak": main.change_species(main.Grove.SPECIES.find(shot.species))
	# The journal shows what has really been earned, so those shots earn the days in the practice save.
	if shot.has("panels"): main.advance(int(shot.day))
	else: main.preview_day(int(shot.day))
	var length: float = shot.length
	var from: float = shot.get("from", 0.0)
	var switches: Array = shot.get("switch", [])
	var start: float = world.time
	# Up to the first picture, only the valley runs.
	while world.time - start < from - 0.0001:
		turn(shot, switches, world.time - start)
		if world.time - start > from - 2.0: frame_camera(shot, 0.0)
		await process_frame
	if shot.has("msaa") and not shot.msaa: main.landscape.view.msaa_3d = Viewport.MSAA_DISABLED
	aim = Vector3.INF
	frame_camera(shot, 0.0)
	var frames := int(round(length * FPS))
	var picks := []
	if stills:
		for share in shot.get("stills", [0.0, 0.5, 1.0]): picks.append(clampi(int(share * frames), 0, frames - 1))
	var out: FileAccess = null if stills else FileAccess.open(folder.path_join(args[1] + ".rgb"), FileAccess.WRITE)
	var notes: FileAccess = FileAccess.open(folder.path_join(args[1] + ".log"), FileAccess.WRITE) if shot.get("log", false) else null
	RenderingServer.render_loop_enabled = true
	for i in 2: await RenderingServer.frame_post_draw
	var clock := Time.get_ticks_msec(); var drawn := 0
	for i in frames:
		var wanted := not stills or i in picks
		RenderingServer.render_loop_enabled = wanted
		if wanted:
			await RenderingServer.frame_post_draw
			drawn += 1
			if notes: notes.store_line(JSON.stringify(thoughts()))
			var picture := root.get_texture().get_image()
			picture.convert(Image.FORMAT_RGB8)
			if stills: picture.save_png(folder.path_join("%s_%d.png" % [args[1], picks.find(i)]))
			else: out.store_buffer(picture.get_data())
			if not stills and i % 60 == 0: print("FILM %s %d/%d %.2f s per picture" % [args[1], i, frames, (Time.get_ticks_msec() - clock) / 1000.0 / drawn])
		turn(shot, switches, from + (i + 1) / FPS)
		frame_camera(shot, (i + 1) / FPS)
		await process_frame
		RenderingServer.render_loop_enabled = false
		for more in steps_at(shot, float(i) / frames) - 1: await process_frame
	if out: out.close()
	if notes: notes.close()
	print("FILM %s done, %d pictures, %.2f s each" % [args[1], drawn, (Time.get_ticks_msec() - clock) / 1000.0 / maxi(1, drawn)])
	quit()

## What the plan changes on the way: the day, the hour or the weather.
func turn(shot: Dictionary, switches: Array, t: float) -> void:
	for change in switches:
		if change.get("done", false) or t < change.t: continue
		change.done = true
		if change.has("weather"): world.weather.mode = change.weather
		if change.has("panel"): show_panel(change.panel)
		if change.has("lighting"): world.lighting.select(change.lighting, world.time)
		if change.has("start"): main.visitors.minds[change.who].start(change.start, change.get("seconds", 0.0))
	if shot.has("hours"):
		var span: Array = shot.hours
		var u := clampf((t - float(shot.get("from", 0.0))) / float(shot.length), 0.0, 1.0)
		set_hour(lerpf(span[0], span[1], u))
	if shot.has("days"):
		var u := clampf((t - float(shot.get("from", 0.0))) / float(shot.length), 0.0, 1.0)
		var day := int(round(day_at(u, shot.days)))
		main.preview_day(day)
		grow_trees(t)

func day_at(u: float, keys: Array) -> float:
	for i in range(1, keys.size()):
		if u <= keys[i][0]:
			return lerpf(keys[i - 1][1], keys[i][1], (u - keys[i - 1][0]) / maxf(0.0001, keys[i][0] - keys[i - 1][0]))
	return keys[-1][1]


## The app plays each stage of a tree over a few seconds. Here days pass faster than that, so every
## crown opens on the film's own clock, between the same two sizes.
var crowns := {}
func grow_trees(t: float) -> void:
	for id in world.garden_view.trees:
		var tree = world.garden_view.trees[id]
		if tree.tween: tree.tween.kill()
		tree.tween = null
		var state: Dictionary = crowns.get(id, {"stage": tree.stage, "at": -9.0, "from": tree.scale, "last": tree.scale, "wood": false})
		if state.stage != tree.stage:
			state.wood = state.stage in tree.WOODY and tree.stage in tree.WOODY
			state.stage = tree.stage; state.at = t; state.from = state.last
		tree.drop_leaving()
		var goal: Vector3 = (tree.figure if tree.stage in tree.WOODY else Vector3.ONE) * tree.stage_scale(tree.stage, tree.age)
		var u := smoothstep(0.0, 1.0, (t - state.at) / 0.9)
		if u >= 1.0:
			tree.scale = goal
			if state.get("open", false): tree.restore_leaves(); state.open = false
		else:
			tree.scale = state.from.lerp(goal, u) if state.wood else goal
			state.open = true
			for i in tree.parts.size():
				if tree.stage in tree.WOODY:
					tree.parts[i].scale = Vector3.ONE
					if i > 0: tree.unfurl(tree.parts[i], lerpf(0.78, 1.0, u) if state.wood else lerpf(0.4, 1.0, u))
				else: tree.parts[i].scale = Vector3.ONE * lerpf(0.4, 1.0, u)
		state.last = tree.scale
		crowns[id] = state

func show_panel(which: String) -> void:
	main.panel.visible = which != ""
	match which:
		"journal": main.panel.open_journal()
		"wildlife": main.panel.open_wildlife()
		"source":
			main.panel.open_source()
			var fields = main.panel.sheet_body.find_children("*", "LineEdit", true, false)
			fields[0].text = "Hector2242/Commit-Grove"; fields[1].text = "Hector2242"; fields[2].text = "2026-12-21"
		"bar": main.panel.close_sheet()

func on_screen(p: Vector2, up: float) -> Array:
	var s := cam.unproject_position(ground(p, up))
	return [snappedf(s.x, 0.1), snappedf(s.y, 0.1)]

## What every animal wants, what it is doing and the route it has planned, straight from the game.
func thoughts() -> Array:
	var out := []
	var minds := {}
	minds.merge(main.visitors.minds)
	if main.visitors.night: minds.merge(main.visitors.night.minds)
	for kind in minds:
		var m = minds[kind]
		var route := []
		if m.life.travelling():
			route.append(on_screen(m.life.at, 0.05))
			for i in range(m.life.leg, m.life.path.size()): route.append(on_screen(m.life.path[i], 0.05))
		var where: Vector3 = main.visitors.bodies[kind].global_position if main.visitors.bodies.has(kind) else ground(m.life.at)
		out.append({"kind": kind, "action": m.action, "foot": on_screen(m.life.at, 0.0), "back": on_screen(m.life.at, 1.4), "top": on_screen(m.life.at, 2.4), "yaw": snappedf(m.life.yaw, 0.01), "speed": snappedf(m.life.speed, 0.01),
			"hunger": snappedf(m.hunger, 0.001), "thirst": snappedf(m.thirst, 0.001), "tired": snappedf(m.tired, 0.001), "curious": snappedf(m.curious, 0.001), "lonely": snappedf(m.lonely, 0.001), "playful": snappedf(m.playful, 0.001), "fear": snappedf(m.fear, 0.001),
			"threat": m.threat.kind if m.threat else "", "route": route, "drinking": m.life.drinking, "eating": snappedf(m.life.head_down(), 0.01), "bed": snappedf(m.life.bed, 0.01), "z": snappedf(where.z, 0.01)})
	return out

func steps_at(shot: Dictionary, share: float) -> int:
	var pace = shot.get("pace", 1)
	if not pace is Array: return int(pace)
	var now := 1
	for step in pace:
		if share >= step[0]: now = int(step[1])
	return now
