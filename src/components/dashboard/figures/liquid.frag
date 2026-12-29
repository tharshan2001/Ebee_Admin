#version 300 es
// The green liquid at the bottom of a dashboard figure. It runs on from card to card, as if all
// five were windows onto one tank. Everything that never stops moves on u_t, which runs from
// 0 to 1 and starts again, so each of those movements has to end where it began.
precision highp float; precision highp int;
uniform vec2 u_size;                 // card, CSS px
uniform float u_dpr, u_t;
uniform float u_left;                // where the card is in the row, CSS px
uniform float u_level;               // how full, 0 to 1
uniform float u_drop;                // a drop falling in, 0 to 1; 0 when there is none
uniform vec2 u_pointer;              // x, strength
out vec4 fragColor;
#define TAU 6.28318530718

vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
vec3 srgb(vec3 c) { return pow(max(c, 0.), vec3(1. / 2.2)); }
uint mixu(uint x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
float rand(uvec2 c) { return float(mixu(c.x * 0x8da6b343u ^ mixu(c.y * 0xd8163841u)) >> 8) / 16777216.; }

const float FALL = .13;              // the part of u_drop spent in the air

void main() {
  vec2 p = gl_FragCoord.xy / u_dpr;
  float a = TAU * u_t, X = p.x + u_left, H = u_size.y, x = p.x / u_size.x;
  float base = u_level * H, some = smoothstep(0., .04, u_level);

  // The drop lands under the icon; rings run out from there and settle
  float dropX = u_size.x - 47., since = max(u_drop - FALL, 0.), landed = step(.0001, since);
  float r = abs(p.x - dropX);
  float ring = landed * 3.5 * exp(-since * 5.5 - r / 75.) * cos(r * .15 - since * 46.) * smoothstep(0., 14., since * 900. - r);
  float stir = .7 + landed * .65 * exp(-since * 4.) * smoothstep(0., .1, since);
  float away = p.x - u_pointer.x, lift = u_pointer.y * 5. * exp(-away * away / 1100.);

  float back = base + 3.5 + stir * (2.6 * sin(X * .024 + a * 5. + 2.) + 1.1 * sin(X * .055 - a * 8.)) + ring * .5 + lift * .6;
  float front = base + stir * (2.3 * sin(X * .029 - a * 6.) + sin(X * .066 + a * 9. + 1.)) + ring + lift;

  vec3 deep = lin(vec3(.66, .915, .81));
  vec3 c = mix(vec3(1.), lin(vec3(.975, .995, .986)), smoothstep(-.1, 1.1, x));
  c = mix(c, lin(vec3(.88, .98, .94)), smoothstep(-.7, .7, back - p.y) * .62 * some);

  float d = front - p.y;
  vec3 body = mix(lin(vec3(.835, .97, .915)), deep, clamp(d / (H * .7), 0., 1.) * .75 + .28 * smoothstep(.25, 1.1, x));
  // Light bent by the surface
  vec2 q = vec2(X, p.y) * .034;
  q += .7 * vec2(sin(q.y * 1.7 + a * 3.), sin(q.x * 1.3 - a * 4.));
  float web = pow(1. - abs(sin(q.x * 1.6 + sin(q.y * 2.1 + a * 2.))), 5.) + pow(1. - abs(sin(q.y * 2.2 - q.x * .7 + 1.)), 5.);
  body += web * .03 * smoothstep(1., 16., d) * (.35 + .65 * x);
  // A bright line along the surface, and a darker one under it
  body = mix(body, lin(vec3(.62, .88, .775)), .2 * exp(-pow((d - 4.2) / 2.6, 2.)));
  body = mix(body, vec3(1.), .8 * exp(-pow((d - 1.1) / .85, 2.)));
  c = mix(c, body, smoothstep(-.7, .7, d) * some * .94);

  if (u_drop > 0. && u_drop < FALL) {
    float fallen = u_drop / FALL;
    vec2 v = p - vec2(dropX, mix(H + 6., base, fallen * fallen));
    v.y *= v.y > 0. ? .62 : 1.;
    vec2 shine = v + vec2(1., -1.);
    c = mix(c, mix(deep, vec3(1.), .55 * exp(-dot(shine, shine) / 1.6)), 1. - smoothstep(-.6, .6, length(v) - 3.4));
  }
  // Under one step of noise, so the pale colours don't show bands
  fragColor = vec4(clamp(srgb(c) + (rand(uvec2(gl_FragCoord.xy)) - .5) * .01, 0., 1.), 1.);
}
