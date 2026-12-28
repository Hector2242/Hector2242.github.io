/** For this many seconds a click presses the object down before it bursts. */
export const PRESSED = 0.12;

/** What every program about the grains needs to know. */
const GRAINS = /* glsl */ `
precision highp float;
precision highp sampler2D;
#define PRESSED ${PRESSED}

/** Where the grains belong on the object, and how exposed each one is to the wind. */
uniform sampler2D uHomes;
uniform mat3 uTurn;
uniform vec3 uMiddle;
/** Pixels per grain, a distance that suits the window, and how far around it the pointer reaches. */
uniform float uSize, uReach, uHand;
/** Pixels from the camera to the object. */
uniform float uDistance;
/** Pixels from the middle of the object down to the ground. */
uniform float uStand;
uniform float uTime;

/** Four numbers between 0 and 1 that belong to one grain. */
vec4 dice(ivec2 cell) {
  uint h = uint(cell.x) * 1664525u ^ uint(cell.y) * 1013904223u;
  uvec4 v = uvec4(h + 17u, h * 747796405u + 101u, h * 2891336453u + 7u, h * 1181783497u + 53u);
  v ^= v >> 16u; v *= 2654435769u; v ^= v >> 13u; v *= 3266489917u; v ^= v >> 16u;
  return vec4(v) / 4294967295.0;
}
`;

export const PASS_VERTEX = /* glsl */ `
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/**
 * The air in front of the visitor, on a coarse grid. The pointer drags it along, and it swirls on
 * by itself. Runs a few times per step, and does something else each time.
 */
export const AIR_FRAGMENT = /* glsl */ `
precision highp float;
precision highp sampler2D;

/** Speed in cells per second (x and y), pressure (z), and how much air gathers in the cell (w). */
uniform sampler2D uAir;
uniform int uPass;
uniform float uSeconds;
/** Where the pointer came from and where it went in this step. */
uniform vec4 uStroke;
/** Speed of the pointer, how firmly it takes the air along, and how far around it, in cells. */
uniform vec4 uPush;
layout(location = 0) out vec4 air;

vec4 at(ivec2 cell) { return texelFetch(uAir, clamp(cell, ivec2(0), textureSize(uAir, 0) - 1), 0); }

void main() {
  ivec2 cell = ivec2(gl_FragCoord.xy);
  vec4 left = at(cell - ivec2(1, 0)), right = at(cell + ivec2(1, 0)), below = at(cell - ivec2(0, 1)), above = at(cell + ivec2(0, 1));
  air = at(cell);
  if (uPass == 0) {
    // The air moves itself along, calms down, and goes with the pointer.
    vec2 from = gl_FragCoord.xy - air.xy * uSeconds;
    air.xy = texture(uAir, from / vec2(textureSize(uAir, 0))).xy * exp(-1.2 * uSeconds);
    vec2 path = uStroke.zw - uStroke.xy, spot = gl_FragCoord.xy - uStroke.xy;
    vec2 miss = spot - path * clamp(dot(spot, path) / max(dot(path, path), 0.0001), 0.0, 1.0);
    air.xy += (uPush.xy - air.xy) * uPush.z * exp(-dot(miss, miss) / (uPush.w * uPush.w));
  } else if (uPass == 1) {
    air.w = 0.5 * (right.x - left.x + above.y - below.y);
    air.z *= 0.8;
  } else if (uPass == 2) {
    // Where air gathers the pressure rises, and spreads to the cells around.
    air.z = 0.25 * (left.z + right.z + below.z + above.z - air.w);
  } else {
    // The pressure pushes the air aside. That is what makes it swirl.
    air.xy -= 0.5 * vec2(right.z - left.z, above.z - below.z);
  }
}`;

/** Moves every grain by one step. Runs once per grain. */
export const GRAIN_FRAGMENT = /* glsl */ `${GRAINS}
/** Distance from where the grain belongs, and its size. */
uniform sampler2D uPlaces;
/** Speed, and how brightly it glows. */
uniform sampler2D uSpeeds;
uniform sampler2D uAir;
/** Pixels per cell of air. */
uniform float uCell;
uniform float uSeconds;
/** True on the first step. */
uniform bool uBegin;
/** Seconds since then. */
uniform float uAge;
/** The object as it stood at the last step. */
uniform sampler2D uOldHomes;
uniform mat3 uOldTurn;
uniform vec3 uOldMiddle;
uniform float uOldSize;
/** Where the pointer is, how much it holds (1 for a visitor's, down to 0 once it has rested a while), and how briskly it moves, up to 1. */
uniform vec4 uPointer;
/** How much of the object the wind may take: below 0 none of it, 1.7 all of it. */
uniform float uLoss;
/** Where the last click was, and how many seconds ago. */
uniform vec3 uBlast;

layout(location = 0) out vec4 place;
layout(location = 1) out vec4 speed;

const mat3 TILT = mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.0, 0.48, 0.64, 0.60);

/** Small swirls that never pile up: a few sizes of the Arnold, Beltrami and Childress flow. */
vec3 curls(vec3 p, float t) {
  vec3 flow = vec3(0.0);
  mat3 tilt = mat3(1.0);
  float size = 1.0, fine = 5.0;
  for (int i = 0; i < 4; i++) {
    vec3 q = tilt * p * fine + t * 0.6 + float(i) * 2.3;
    flow += transpose(tilt) * (sin(q.zxy) + cos(q.yzx)) * size;
    tilt = TILT * tilt;
    fine *= 1.9;
    size *= 0.6;
  }
  return flow;
}

void main() {
  ivec2 cell = ivec2(gl_FragCoord.xy);
  place = texelFetch(uPlaces, cell, 0);
  speed = texelFetch(uSpeeds, cell, 0);
  vec4 home = texelFetch(uHomes, cell, 0);
  vec4 luck = dice(cell);
  vec3 base = uTurn * (home.xyz * uSize) + uMiddle;

  // 0 at its foot, 1 at the tips of its ears.
  float high = clamp((base.y - uMiddle.y + uStand) / (uStand * 2.0), 0.0, 1.0);

  // Until a grain is called it climbs with the others on one of three arms that wind around the object.
  float climb = high * smoothstep(0.0, 1.0, uAge * 1.15 - 0.1);
  if (uBegin && uAge > 1.0) {
    // Somebody waited for this and has seen a picture of it, so it starts out whole.
    place = vec4(0.0, 0.0, 0.0, 1.0);
    speed = vec4(0.0);
  } else if (uBegin) {
    // Start as a low heap of fine dust where it will stand, dense in the middle and thin at the edges.
    float turned = (floor(luck.x * 3.0) + 0.5 + (fract(luck.x * 3.0) - 0.5) * 0.20) * 2.0944 + high * 5.4;
    float far = uReach * (0.02 + 0.075 * sqrt(-log(1.0 - 0.99 * luck.y)));
    vec3 ring = vec3(cos(turned) * far, uReach * (0.005 - 0.045 * log(1.0 - 0.99 * luck.z) * exp(-far * far / (uReach * uReach * 0.02))) - uStand, sin(turned) * far * 0.8);
    place = vec4(uMiddle + ring - base, 0.0);
    speed = vec4(vec3(-ring.z, uReach * 0.05, ring.x) * 2.4, 0.0);
  } else {
    // Grains in the air stay where they are when the object turns or becomes another one, and follow after that. Those at home turn with it, or its surface would tear open.
    vec3 before = texelFetch(uOldHomes, cell, 0).xyz;
    float flying = before == home.xyz ? smoothstep(0.004, 0.03, length(place.xyz) / uReach) : 1.0;
    place.xyz += (uOldTurn * (before * uOldSize) + uOldMiddle - base) * flying;
  }
  vec3 spot = base + place.xyz;
  vec2 seen = spot.xy * uDistance / (uDistance - spot.z);

  // The air carries grains along, those in front more than those at the back.
  vec2 air = texture(uAir, seen / (uCell * vec2(textureSize(uAir, 0))) + 0.5).xy * uCell;
  float gust = length(air) / uReach;
  float grip = smoothstep(0.03, 0.35, gust) * mix(0.35, 1.0, smoothstep(-0.16, 0.08, base.z / uReach)) * (0.35 + 0.65 * luck.x);
  vec3 wind = vec3(air, 0.0) * (0.7 + 0.6 * luck.z) + curls(spot / uReach, uTime) * uReach * min(gust, 1.6) * 0.42;

  // Around a pointer that rests they stay loose.
  vec2 away = seen - uPointer.xy;
  float touch = exp(-dot(away, away) / (uHand * uHand * 1.5)), near = touch * uPointer.z;
  wind += curls(spot / uReach + 7.0, uTime) * uReach * 0.32 * near;
  grip = max(grip, near * 0.7);

  // A click presses it down for a moment (see grain). Then the burst runs through it as a wave, from where it was touched.
  vec3 middle = base - uMiddle;
  vec2 fromBlast = base.xy - uBlast.xy;
  float reached = uBlast.z - PRESSED - length(fromBlast) / (uReach * 5.5);
  if (reached >= 0.0 && reached < uSeconds) {
    vec3 outward = normalize(mix(middle, vec3(fromBlast, uReach * 0.3), 0.45) + curls(base / uReach, 3.0) * uReach * 0.05);
    speed.xyz = outward * uReach * (0.42 + 2.6 * luck.y * luck.y * luck.y + 0.75 * luck.x);
  }
  float afloat = reached < 0.0 ? 0.0 : 1.0 - smoothstep(0.35, 0.80 + 0.40 * luck.w, reached - high * 0.38);
  float taken = smoothstep(0.0, 0.3, home.w + (luck.w - 0.5) * 0.3 - 1.0 + uLoss);
  vec3 swirl = curls(spot / uReach, uTime) * uReach * 0.35;
  // On the way back they circle around it, all in the same direction.
  vec3 off = spot - uMiddle;
  vec3 orbit = vec3(-off.z, uReach * 0.10 - off.y * 0.35, off.x) * 2.6;
  wind = mix(wind, swirl * 0.7 + orbit * smoothstep(0.12, 0.5, reached), afloat * (1.0 - grip));
  wind = mix(wind, vec3(-1.05, 0.50, 0.14) * uReach * (0.6 + 0.9 * luck.x) + swirl, taken);

  // It is built from its foot to its ears.
  float called = smoothstep(0.0, 1.0, uAge * 1.6 - high * 1.45 - luck.w * 0.35);
  float waiting = 1.0 - smoothstep(0.0, 0.35, called);
  float around = max(length(off.xz), 1.0);
  vec3 arm = vec3(-off.z, 0.0, off.x) * 3.0 + vec3(off.x, 0.0, off.z) * ((0.215 + 0.03 * luck.y) * uReach / around - 1.0) * 5.0;
  arm.y = ((climb * 2.0 - 1.0) * uStand - off.y) * 5.0;
  wind = mix(wind, arm + swirl * 0.10, waiting);
  float held = max(max(max(grip, afloat * 0.35), taken), waiting * 0.6);

  // What isn't carried is pulled home, and slows down before it gets there.
  float pull = mix(13.0, 30.0, luck.w) * called * (1.0 - 0.8 * held) * (1.0 - max(afloat, taken));
  speed.xyz += (wind - speed.xyz) * (1.0 - exp(-17.0 * held * uSeconds));
  speed.xyz -= (place.xyz * pull + speed.xyz * 1.7 * sqrt(pull)) * uSeconds;
  place.xyz += speed.xyz * uSeconds;
  if (length(place.xyz) > uReach * 3.0) { place.xyz *= uReach * 3.0 / length(place.xyz); speed.xyz *= 0.0; }
  place.w = min(place.w + uSeconds / 0.9, 1.0);

  // What moves glows, and so does what the pointer touches, some grains more than others. It takes a moment to cool.
  // After a click or a scroll everything moves at once, so only some of it may glow, or the form would drown in light.
  float heat = max(smoothstep(0.10, 1.1, length(speed.xyz) / uReach), touch * uPointer.w * 0.5) * (0.32 + 0.56 * luck.y);
  heat *= mix(1.0, 0.09 + 0.34 * luck.y * luck.y, taken) * mix(1.0, 0.08 + 0.32 * luck.y * luck.y, afloat);
  speed.w = max(speed.w * exp(-3.0 * uSeconds), heat * smoothstep(1.6, 2.4, uAge));
}`;

const SEEN = /* glsl */ `${GRAINS}
uniform sampler2D uPlaces, uSpeeds;
/** Grains in the air fade out below the first and above the second height, so they don't cross the text or the menu. As uSink nears 1, those at home sink below the first one too. */
uniform float uFloor, uCeiling, uSink;
/** How far a click has pressed the object down, from 0 to 1. */
uniform float uPress;
/** The text beside the object, as left, bottom, right and top. Grains in the air fade out before they cross it. */
uniform vec4 uWords;

/** Where a grain is, and how much of it to show. */
vec4 grain(vec4 luck, vec4 home, vec4 place) {
  // A grain moved by less than its own width would only open a gap to the inside, so it is shown at home.
  vec3 center = uTurn * (home.xyz * uSize) + uMiddle + place.xyz * smoothstep(0.0, 1.8, length(place.xyz) / uSize);
  // Pressed, it's a little lower and wider, and its foot stays on the ground.
  vec3 foot = uMiddle - vec3(0.0, uStand, 0.0);
  center = foot + (center - foot) * (1.0 + uPress * vec3(0.035, -0.075, 0.035));
  // Not all at the same height, or it would look cut off.
  float high = center.y * uDistance / (uDistance - center.z) / uReach;
  vec2 seen = center.xy * uDistance / (uDistance - center.z);
  float beside = length(max(max(uWords.xy - seen, seen - uWords.zw), 0.0)) / uReach;
  float clear = smoothstep(0.0, 0.08, beside - luck.z * 0.20) * smoothstep(0.0, 0.05, high - uFloor / uReach - luck.x * mix(0.11, 0.24, uSink) + 0.035) * smoothstep(-0.01, 0.03, uCeiling / uReach - high - mix(luck.y * 0.16, luck.y * 0.36, uSink));
  return vec4(center, place.w * mix(1.0, clear, max(smoothstep(uReach * 0.01, uReach * 0.05, length(place.xyz)), uSink)));
}

/** From a dull red to a bright orange. */
vec3 ember(float heat) { return mix(vec3(0.93, 0.20, 0.07), vec3(1.0, 0.62, 0.32), heat * heat) * (0.60 + 0.55 * heat); }
`;

/** Draws a grain as a small cube. Only the three sides that face the camera are sent, and each instance mirrors them to fit its angle. */
export const CUBE_VERTEX = /* glsl */ `${SEEN}
uniform sampler2D uLooks, uLeans, uOldLooks;
/** 0 shows the colors of the object before this one, 1 the colors of this one. */
uniform float uBlend;
uniform vec3 uLight;
in vec3 side;
flat out vec3 vColor;

mat3 spin(vec3 axis, float angle) {
  vec3 a = normalize(axis);
  float s = sin(angle), c = cos(angle), o = 1.0 - c;
  return mat3(a.x * a.x * o + c, a.y * a.x * o + a.z * s, a.z * a.x * o - a.y * s,
              a.x * a.y * o - a.z * s, a.y * a.y * o + c, a.z * a.y * o + a.x * s,
              a.x * a.z * o + a.y * s, a.y * a.z * o - a.x * s, a.z * a.z * o + c);
}

void main() {
  ivec2 cell = ivec2(gl_InstanceID % COLUMNS, gl_InstanceID / COLUMNS);
  vec4 home = texelFetch(uHomes, cell, 0), place = texelFetch(uPlaces, cell, 0), speed = texelFetch(uSpeeds, cell, 0);
  vec4 look = texelFetch(uLooks, cell, 0), lean = texelFetch(uLeans, cell, 0), luck = dice(cell);
  vec4 here = grain(luck, home, place);
  vec3 center = here.xyz;
  float far = length(place.xyz) / uReach;
  float loose = smoothstep(0.01, 0.12, far);

  // At rest the grains lie almost in line, like carved wood. In the air every one tumbles its own way.
  mat3 facing = spin(luck.xyz - 0.5, (luck.w - 0.5) * mix(0.55, 6.28, loose) + far * (5.0 + 14.0 * luck.y)) * uTurn;
  float edge = uSize * here.w * mix(mix(1.24, 1.44, luck.z), mix(1.05, 1.40, luck.z), loose);
  vec3 toCamera = transpose(facing) * (cameraPosition - center);
  vec3 flip = vec3(toCamera.x < 0.0 ? -1.0 : 1.0, toCamera.y < 0.0 ? -1.0 : 1.0, toCamera.z < 0.0 ? -1.0 : 1.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(center + facing * (position * flip * edge), 1.0);

  vec3 smoothed = uTurn * normalize(lean.xyz * 2.0 - 1.004);
  vec3 normal = normalize(mix(smoothed, facing * (side * flip), mix(0.15, 1.0, loose)));
  float sun = mix(lean.a, 1.0, loose), sky = mix(pow(look.a, 1.35), 1.0, loose);
  float key = max(dot(normal, uLight), 0.0) * sun;
  float rim = pow(max(dot(normal, vec3(0.76, 0.36, -0.54)), 0.0), 1.4) * sky * 1.7;
  // The far side can show through a gap for a moment. A little light keeps it from looking like a black dot.
  float inside = smoothstep(-0.05, -0.45, smoothed.z) * (1.0 - loose);
  vec3 light = key * vec3(1.78, 1.58, 1.34) + mix(vec3(0.20, 0.07, 0.10), vec3(0.44, 0.29, 0.33), normal.y * 0.5 + 0.5) * sky + rim * vec3(1.0, 0.36, 0.28) + inside * vec3(0.62, 0.48, 0.42);
  vec3 dye = pow(mix(texelFetch(uOldLooks, cell, 0).rgb, look.rgb, uBlend), vec3(2.2)) * (0.92 + 0.16 * luck.x);
  // Two coats of varnish: a wide sheen and a small, sharp one.
  float facingLight = max(dot(normal, normalize(uLight + normalize(cameraPosition - center))), 0.0);
  float shine = (pow(facingLight, 12.0) * 0.10 + pow(facingLight, 80.0) * 0.72) * sun * (1.0 - 0.7 * loose);
  vec3 color = mix(dye * light + shine * vec3(1.0, 0.90, 0.78), ember(speed.w) * (0.55 + 0.75 * max(dot(normal, uLight), 0.0)), min(speed.w * 0.8, 0.28));
  // Far ones sink into the background.
  color = mix(color, vec3(0.115, 0.012, 0.032), loose * smoothstep(0.0, 1.1, -center.z / uReach) * 0.8 * (1.0 - speed.w));
  vColor = pow(color / (1.0 + color * 0.30), vec3(1.0 / 2.2));
}`;

export const CUBE_FRAGMENT = /* glsl */ `
precision highp float;
flat in vec3 vColor;
out vec4 color;
void main() { color = vec4(vColor, 1.0); }`;

/** The light around the grains that glow: soft discs that add up. */
export const HAZE_VERTEX = /* glsl */ `${SEEN}
flat out vec3 vGlow;
out vec2 vSpot;
void main() {
  int index = gl_InstanceID * EVERY;
  ivec2 cell = ivec2(index % COLUMNS, index / COLUMNS);
  vec4 here = grain(dice(cell), texelFetch(uHomes, cell, 0), texelFetch(uPlaces, cell, 0));
  float heat = texelFetch(uSpeeds, cell, 0).w;
  float wide = heat > 0.1 ? uHand * 0.52 * here.w * (0.5 + 0.5 * heat) : 0.0;
  vSpot = position.xy;
  vGlow = ember(heat) * heat * BRIGHT;
  gl_Position = projectionMatrix * (viewMatrix * vec4(here.xyz, 1.0) + vec4(position.xy * wide, 0.0, 0.0));
}`;

export const HAZE_FRAGMENT = /* glsl */ `
precision highp float;
flat in vec3 vGlow;
in vec2 vSpot;
out vec4 color;
void main() {
  float fall = max(1.0 - dot(vSpot, vSpot), 0.0);
  color = vec4(vGlow * fall * fall, 0.0);
}`;

/** Lays the haze, drawn small, over the whole opening. */
export const LAY_VERTEX = /* glsl */ `
out vec2 vPlace;
void main() { vPlace = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
export const LAY_FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D uHaze;
in vec2 vPlace;
out vec4 color;
void main() {
  // However much of it adds up, it keeps its color and never burns out to white.
  vec3 haze = texture(uHaze, vPlace).rgb;
  float most = max(haze.r, 0.0001);
  color = vec4(haze * (0.62 * (1.0 - exp(-most * 1.5)) / most), 0.0);
}`;

/** The shadow it stands on: dark where it touches the ground, soft away from the light. */
export const SHADE_VERTEX = /* glsl */ `
uniform mat3 uTurn;
uniform vec3 uMiddle;
uniform float uSize;
/** Where it touches the ground, and how far its foot reaches, in grains. */
uniform vec4 uFoot;
out vec2 vSpot;
void main() {
  vSpot = position.xy * 3.2;
  vec3 spot = uFoot.xyz + vec3(vSpot.x, 0.0, vSpot.y) * uFoot.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(uTurn * (spot * uSize) + uMiddle, 1.0);
}`;
export const SHADE_FRAGMENT = /* glsl */ `
precision highp float;
uniform mat3 uTurn;
uniform vec3 uLight;
uniform float uShade;
in vec2 vSpot;
out vec4 color;
void main() {
  vec3 away = transpose(uTurn) * vec3(-uLight.x, 0.0, -uLight.z);
  vec2 behind = normalize(away.xz);
  float touching = 0.72 * exp(-pow(max(length(vSpot) - 0.94, 0.0) / 0.16, 1.2));
  float along = dot(vSpot, behind), aside = dot(vSpot, vec2(-behind.y, behind.x));
  float falling = 0.50 * smoothstep(3.1, 0.2, along) * exp(-pow(max(abs(aside) - 0.62, 0.0) / (0.30 + 0.16 * max(along, 0.0)), 2.0)) * smoothstep(-1.1, -0.2, along);
  float dark = (1.0 - (1.0 - touching) * (1.0 - falling)) * uShade * smoothstep(3.2, 2.4, length(vSpot));
  color = vec4(vec3(0.085, 0.006, 0.022) * dark, dark);
}`;
