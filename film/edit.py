"""Cuts the filmed shots into one film: captions, the day counter, the animals' needs and the end card.
usage: edit.py times                                 when each shot starts
       edit.py still <shots> <seconds> <out.png>     one finished picture
       edit.py film  <shots> <folder> [shot ...]     one file per shot, then commit-grove.mp4 and its small version
Name the shots that changed to encode only those again.
"""
import json
import math
import os
import subprocess
import sys
from pathlib import Path

import cairocffi as cairo
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H, FPS = 1920, 1080, 30
HERE = Path(__file__).parent
SHOTS = ''
PLAN = json.loads((HERE / 'shots.json').read_text())
FONT = str(HERE.parent / 'public/fonts/familjen-grotesk.woff2')
WEIGHTS = {'regular': 400, 'medium': 500, 'semibold': 600}
CREAM, COPPER, INK = (255, 233, 220), (240, 171, 149), (28, 5, 12)

# Shot, first second used, seconds used (None: to its end), frames of dissolve from the shot before, captions as
# [from, to, heading, second line], and the chapter that starts here.
CUTS = [
    ('open', 0, None, 0, [[5.4, 9.2, 'title', '']], 'Commit Grove'),
    ('grow', 0, None, 16, [], 'A year of commits'),
    ('herd', 0, None, 16, [
        [0.7, 9.3, 'Each animal weighs its own needs\nand picks what to do next.', 'The bars and routes are read from the running game.'],
        [10.4, 15.6, 'An eagle dives for a fish, and the herd bolts.', 'Deer that stand further away react a moment later.']], 'How the animals decide'),
    ('bear', 0, None, 12, [[0.5, 6.4, 'The bear can only catch a salmon that swims within its reach.', '']], 'The animals'),
    ('salmon', 0, None, 0, [[0.3, 4.2, 'Salmon gather under the falls and leap at the white water.', '']], ''),
    ('goats', 0, None, 0, [[0.3, 5.0, 'Goats climb from ledge to ledge. Two of them settle an argument.', '']], ''),
    ('fawn', 0, None, 0, [[0.3, 5.1, 'The fawn plays, and runs back to its mother when it strays.', '']], ''),
    ('nest', 0, None, 0, [[0.3, 4.1, 'A bluebird builds the nest straw by straw.\nThen the chicks hatch.', '']], ''),
    ('ducks', 0, None, 0, [[0.3, 3.8, 'Ducklings follow their mother\nacross the pond.', '']], ''),
    ('elk', 0, None, 0, [[0.3, 4.3, 'At dawn, the elk bugles.', '']], ''),
    ('wind', 0, None, 16, [[0.6, 4.6, 'Gusts carry petals off the cherry tree.', 'The main tree can be an oak, a cherry or a pine.']], 'Weather'),
    ('storm', 0, None, 14, [[1.4, 7.0, 'A thunderstorm rolls in,\nand the bear heads for cover.', '']], ''),
    ('rainbow', 0, None, 14, [[2.2, 6.2, 'After the rain, a faint rainbow\nstands in the spray.', '']], ''),
    ('snow', 0, None, 16, [[0.5, 5.1, 'Snow settles on every ledge,\nand tracks stay behind in it.', '']], ''),
    ('dusk', 0, None, 16, [[0.6, 5.0, 'The light follows the clock\non your computer.', 'Here, an afternoon and an evening pass in nine seconds.']], 'Night'),
    ('stag', 0, None, 16, [[0.7, 4.2, 'At night, every animal\nwalks to its own bed.', ''], [5.2, 10.1, 'After a year of commits, a white stag\ncomes out under the aurora.', '']], ''),
    ('bearnight', 0, None, 12, [[0.4, 4.5, 'The bear gets up at night to fish.', '']], ''),
    ('journal', 0, None, 16, [[0.9, 3.8, 'The field journal adds a card\nfor every five days of commits.', ''], [4.2, 7.4, 'The wildlife journal dates\nthe first sighting of rare events.', ''],
        [7.8, 10.8, 'The app checks a public repository\nevery ten minutes, without a token.', '']], 'The app'),
    ('end', 0, 7.0, 20, [], ''),
]
MILESTONES = [(0, 'Bare ground'), (1, 'First grass'), (7, 'Meadow sprouts'), (14, 'Wildflowers'), (20, 'A bluebird builds a nest'), (30, 'A second glade'), (45, 'Butterflies and bees'),
    (60, 'Songbirds'), (70, 'Frogs'), (90, 'Chipmunks and rabbits'), (110, 'Fish schools'), (130, 'Ducks and lilies'), (145, 'The salmon run'), (160, 'A bear'), (180, 'Mountain goats'),
    (200, 'Deer'), (260, 'An eagle'), (300, 'Elk'), (320, 'Young animals'), (340, 'Geese'), (365, 'The ancient grove')]


def font(kind, size):
    f = ImageFont.truetype(FONT, size)
    f.set_variation_by_axes([WEIGHTS[kind]])
    return f


def ease(a, b, x):
    u = min(1.0, max(0.0, (x - a) / max(1e-6, b - a)))
    return u * u * (3 - 2 * u)


class Layer:
    """A picture with transparency that is laid over a part of the frame."""
    def __init__(self, rgba, x, y):
        a = rgba[..., 3:4].astype(np.uint16)
        self.colour = ((rgba[..., :3].astype(np.uint16) * a + 127) // 255).astype(np.uint8)
        self.alpha = np.repeat(rgba[..., 3:4], 3, axis=2)
        self.x, self.y = x, y

    def over(self, frame, share=1.0):
        if share <= 0.003:
            return
        h, w = self.alpha.shape[:2]
        spot = frame[self.y:self.y + h, self.x:self.x + w]
        alpha, colour = self.alpha, self.colour
        if share < 0.997:
            alpha, colour = cv2.convertScaleAbs(alpha, alpha=share), cv2.convertScaleAbs(colour, alpha=share)
        spot[:] = cv2.add(cv2.multiply(spot, 255 - alpha, scale=1 / 255), colour)


def text_layer(lines, x, y, strength=0.80, spread=54, bare=False, ground=INK):
    """Lines of (text, font, colour, gap above) on a soft shadow, with (x, y) at the lower left of the last line."""
    height = sum(f.size * 1.16 + gap for _, f, _, gap in lines)
    width = max(f.getlength(t) for t, f, _, _ in lines)
    pad = spread * 3
    left, top = max(0, int(x - pad)), max(0, int(y - height - pad))
    right, bottom = min(W, int(x + width + pad)), min(H, int(y + pad))
    shade = Image.new('L', (right - left, bottom - top), 0)
    # Each line shades only what is behind it.
    at = y - height - top
    for t, f, _, gap in lines:
        ImageDraw.Draw(shade).rectangle((x - left - 22, at - 8, x - left + f.getlength(t) + 22, at + gap + f.size * 1.16 + 10), fill=int(255 * strength))
        at += gap + f.size * 1.16
    small = cv2.resize(np.asarray(shade), None, fx=0.25, fy=0.25, interpolation=cv2.INTER_AREA)
    # The frame's edge must not let the shadow run dry, so blur with the edge repeated.
    small = cv2.GaussianBlur(small, (0, 0), spread / 4, borderType=cv2.BORDER_REPLICATE)
    alpha = cv2.resize(small, shade.size, interpolation=cv2.INTER_LINEAR)
    shadow = Image.merge('RGBA', [Image.new('L', shade.size, c) for c in ground] + [Image.fromarray(alpha)])
    ink = Image.new('RGBA', shade.size, lines[0][2] + (0,))
    draw = ImageDraw.Draw(ink)
    at = y - height - top
    for t, f, colour, gap in lines:
        at += gap
        if not bare:
            draw.text((x - left, at + f.size * 0.98), t, font=f, fill=colour + (255,), anchor='ls')
        at += f.size * 1.16
    return Layer(np.asarray(Image.alpha_composite(shadow, ink)), left, top)


LEFT, FOOT = 84, 1000
cache = {}


def wrap(words, f, width):
    """Two even lines where one would reach into the middle of the picture."""
    if '\n' in words or f.getlength(words) <= width:
        return words.split('\n')
    gaps = [i for i, letter in enumerate(words) if letter == ' ']
    cut = min(gaps, key=lambda i: abs(f.getlength(words[:i]) - f.getlength(words[i + 1:])))
    return [words[:cut], words[cut + 1:]]


def caption(heading, second):
    key = (heading, second)
    if key not in cache:
        if heading == 'title':
            lines = [('Commit Grove', font('semibold', 150), CREAM, 0), ('A living desktop wallpaper', font('medium', 50), CREAM, 10), ('that grows with your commits', font('medium', 50), CREAM, 0),
                     ('Designed and built by Hector Mendez-Garcia', font('regular', 36), COPPER, 14)]
        else:
            lines = [(part, font('semibold', 52), CREAM, 0) for part in wrap(heading, font('semibold', 52), 1000)] if heading else []
            if second:
                lines.append((second, font('regular' if heading else 'semibold', 36 if heading else 52), CREAM if not heading else (255, 214, 196), 8))
        if heading.startswith('Snow'):
            # Dark on light here. Pale letters would need a black cloud behind them.
            lines = [(words, f, (47, 8, 21), gap) for words, f, _, gap in lines]
            cache[key] = text_layer(lines, LEFT, FOOT, 0.85, ground=(226, 238, 248))
        else:
            cache[key] = text_layer(lines, LEFT, FOOT, 0.7 if heading == 'title' else 0.8)
    return cache[key]


def day_of(share):
    keys = PLAN['grow']['days']
    for (a, x), (b, y) in zip(keys, keys[1:]):
        if share <= b:
            return round(x + (y - x) * (share - a) / max(1e-4, b - a))
    return keys[-1][1]


OPENING_LINE = 'Every date with a commit grows the valley by one day.'


def counter(frame, k):
    """The day, and what arrived on it."""
    t, end = k / FPS, PLAN['grow']['length']
    day = day_of(k / round(end * FPS))
    show = ease(0.6, 1.1, t) * (1 - ease(end - 0.45, end, t))
    if show <= 0:
        return
    if 'shade' not in cache:
        cache['shade'] = text_layer([('Day 365', font('semibold', 150), INK, 0), ('A bluebird builds a nest', font('medium', 50), INK, 6)], LEFT, FOOT, 0.72, 60, bare=True)
        cache['wide shade'] = text_layer([(OPENING_LINE, font('medium', 50), INK, 0)], LEFT, FOOT, 0.72, 60, bare=True)
    cache['shade'].over(frame, show)
    sentence = show * (1 - ease(4.3, 4.7, t))
    cache['wide shade'].over(frame, sentence)
    what = [name for first, name in MILESTONES if day >= first][-1]
    for words, kind, size, colour, foot, share in (('Day %d' % day, 'semibold', 150, CREAM, FOOT - 74, show), (OPENING_LINE, 'medium', 50, CREAM, FOOT - 6, sentence), (what, 'medium', 50, COPPER, FOOT - 6, show * ease(4.7, 5.0, t))):
        key = ('count', words)
        if key not in cache:
            cache[key] = plain(words, kind, size, colour, LEFT, foot)
        cache[key].over(frame, share)


def plain(words, kind, size, colour, x, foot):
    f = font(kind, size)
    w, h = int(f.getlength(words)) + 12, int(size * 1.35)
    ink = Image.new('RGBA', (w, h), colour + (0,))
    ImageDraw.Draw(ink).text((4, size), words, font=f, fill=colour + (255,), anchor='ls')
    return Layer(np.asarray(ink), x - 4, foot - size)


# ---- What the animals think -------------------------------------------------------------------------------------
SAYS = {'graze': 'Grazing', 'drink': 'Going to drink', 'rest': 'Lying down', 'travel': 'Moving on', 'follow': 'Following', 'greet': 'Greeting', 'play': 'Playing', 'flee': 'Running', 'yield': 'Making way',
        'slip': 'Slipping past', 'wary': 'On alert', 'shelter': 'Taking cover', 'thrash': 'Thrashing a bush', 'bugle': 'Bugling', 'fish': 'Fishing', 'sit': 'Sitting', 'stand': 'Standing up', 'rub': 'Scratching',
        'forage': 'Looking for berries', 'gather': 'Fetching the calf', 'idle': 'Looking around', '': 'Deciding'}
# Card position for each animal: left, top.
CARDS = {'Bear': (700, 250), 'Elk': (1330, 150), 'Buck': (1612, 336), 'Doe': (1590, 770), 'Fawn': (560, 610)}
CARD = (262, 176)
# Where on the body the line ends, in meters above the ground.
BACK = {'Bear': 1.25, 'Elk': 1.25, 'Buck': 1.05, 'Doe': 0.95, 'Fawn': 0.6}
NEEDS = [('hunger', 'Hunger'), ('thirst', 'Thirst'), ('tired', 'Fatigue'), ('curious', 'Curiosity')]
notes = None


def rounded(c, x, y, w, h, r):
    c.new_sub_path()
    for cx, cy, a in ((x + w - r, y + r, -90), (x + w - r, y + h - r, 0), (x + r, y + h - r, 90), (x + r, y + r, 180)):
        c.arc(cx, cy, r, math.radians(a), math.radians(a + 90))
    c.close_path()


def tint(c, colour, alpha=1.0):
    c.set_source_rgba(*(v / 255 for v in colour), alpha)


def minds(frame, k):
    global notes
    t = k / FPS
    show = ease(0.7, 1.3, t) * (1 - ease(9.0, 9.7, t))
    if show <= 0:
        return
    if notes is None:
        notes = [{a['kind']: a for a in json.loads(line)} for line in open(f'{SHOTS}/herd.log')]
    now = notes[min(k, len(notes) - 1)]
    surface = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
    c = cairo.Context(surface)
    words = []
    for kind, (x, y) in CARDS.items():
        a = now.get(kind)
        if not a:
            continue
        back = [2 * (low + (high - low) * BACK[kind] / 1.4) for low, high in zip(a['foot'], a['back'])]
        # Its planned way, as dots, with a ring at the end.
        if len(a['route']) > 1:
            points = [(px * 2, py * 2) for px, py in a['route']]
            c.set_line_width(5); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_dash([0.1, 15])
            for colour, wide in ((INK, 9), (COPPER, 5)):
                tint(c, colour, 0.55 if colour is INK else 1); c.set_line_width(wide)
                c.move_to(*points[0])
                for p in points[1:]:
                    c.line_to(*p)
                c.stroke()
            c.set_dash([])
            tint(c, COPPER); c.set_line_width(4); c.save(); c.translate(*points[-1]); c.scale(1, 0.5); c.new_sub_path(); c.arc(0, 0, 15, 0, math.tau); c.restore(); c.stroke()
        # A thin line from the card to the animal.
        cx, cy = min(max(back[0], x), x + CARD[0]), min(max(back[1], y), y + CARD[1])
        for colour, wide, alpha in ((INK, 5, 0.45), (CREAM, 2, 0.95)):
            tint(c, colour, alpha); c.set_line_width(wide); c.move_to(cx, cy); c.line_to(*back); c.stroke()
        tint(c, CREAM); c.arc(*back, 6, 0, math.tau); c.fill()
        tint(c, INK, 0.86); rounded(c, x, y, *CARD, 10); c.fill()
        words.append((kind, x + 18, y + 38, 'semibold', 30, CREAM))
        action = SAYS.get(a['action'], a['action'])
        if a['drinking']:
            action = 'Drinking'
        words.append((action, x + 18, y + 66, 'medium', 23, COPPER))
        needs = NEEDS if kind != 'Fawn' else NEEDS[:3] + [('playful', 'Playfulness')]
        for i, (need, name) in enumerate(needs):
            row = y + 92 + i * 21
            words.append((name, x + 18, row + 6, 'regular', 18, CREAM))
            tint(c, CREAM, 0.22); rounded(c, x + 124, row - 4, 120, 8, 4); c.fill()
            tint(c, COPPER); rounded(c, x + 124, row - 4, max(8, 120 * a[need]), 8, 4); c.fill()
    surface.flush()
    picture = np.frombuffer(surface.get_data(), np.uint8).reshape(H, W, 4)
    alpha = np.repeat(picture[..., 3:4], 3, axis=2)
    colour = picture[..., 2::-1]
    frame[:] = cv2.add(cv2.multiply(frame, 255 - cv2.convertScaleAbs(alpha, alpha=show), scale=1 / 255), cv2.convertScaleAbs(np.ascontiguousarray(colour), alpha=show))
    for word, x, foot, kind, size, colour in words:
        key = ('word', word, kind, size, colour)
        if key not in cache:
            cache[key] = plain(word, kind, size, colour, 0, 0)
        layer = cache[key]
        layer.x, layer.y = x - 4, foot - size
        layer.over(frame, show)


# ---- Shots ------------------------------------------------------------------------------------------------------
raw = {}


def picture(shot, k):
    if shot == 'end':
        return end_card()
    if shot not in raw:
        big = 'panels' in PLAN[shot]
        w, h = (1920, 1080) if big else (960, 540)
        size = os.path.getsize(f'{SHOTS}/{shot}.rgb') // (w * h * 3)
        raw[shot] = np.memmap(f'{SHOTS}/{shot}.rgb', np.uint8, 'r', shape=(size, h, w, 3))
    frames = raw[shot]
    one = frames[min(k, len(frames) - 1)]
    if one.shape[0] == 1080:
        zoom = 1 + 0.42 * ease(0.2, 1.7, k / FPS)
        if zoom > 1.001:
            return cv2.warpAffine(np.asarray(one), np.float32([[zoom, 0, 960 * (1 - zoom)], [0, zoom, 540 * (1 - zoom)]]), (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        return np.array(one)
    return cv2.resize(np.asarray(one), (W, H), interpolation=cv2.INTER_NEAREST)


def end_card():
    if 'end' not in cache:
        base = picture('open', 10 ** 6)
        # The valley, dimmed, in the color of the site.
        dim = cv2.addWeighted(cv2.GaussianBlur(base, (0, 0), 7), 0.24, np.full_like(base, (43, 8, 19)), 0.76, 0)
        ink = Image.fromarray(dim); draw = ImageDraw.Draw(ink)
        y = 330
        for words, kind, size, colour, gap in [
                ('Commit Grove', 'semibold', 150, CREAM, 0), ('Godot and GDScript, with a C# tray app for Windows', 'medium', 50, CREAM, 86), ('github.com/Hector2242/Commit-Grove', 'medium', 50, COPPER, 72),
                ('Filmed in the running game. Close-ups use a second camera, and on the desktop the view stays wide.', 'regular', 31, CREAM, 190),
                ('Adapted models: trees and flowers by Márcio Meireles and Oxygen3D, salmon by Atlas, all CC BY 4.0.', 'regular', 31, CREAM, 46),
                ('Bear by Poly by Google, deer by Quaternius, frog by an unnamed author.', 'regular', 31, CREAM, 46)]:
            y += gap
            draw.text((LEFT + 60, y), words, font=font(kind, size), fill=colour, anchor='ls')
        cache['end'] = np.asarray(ink)
    return cache['end'].copy()


def compose(i, k):
    """Picture k of cut i, finished except for the dissolve."""
    shot, start, _, _, captions, _ = CUTS[i]
    frame = picture(shot, k + round(start * FPS))
    if shot == 'herd':
        minds(frame, k)
    if shot == 'grow':
        counter(frame, k)
    for a, b, heading, second in captions:
        t = k / FPS
        slow = 0.9 if heading == 'title' else 0.35
        show = ease(a, a + slow, t) * (1 - ease(b - 0.35, b, t))
        if show > 0:
            caption(heading, second).over(frame, show)
    return frame


def length(i):
    shot, start, seconds = CUTS[i][:3]
    return round((seconds if seconds else PLAN[shot]['length'] - start) * FPS)


def frames_of(i):
    """Cut i in the finished film: its own dissolve from the one before, up to where the next one starts."""
    fade = CUTS[i][3]
    last = length(i) - (CUTS[i + 1][3] if i + 1 < len(CUTS) else 0)
    for k in range(last):
        frame = compose(i, k)
        if k < fade:
            before = compose(i - 1, length(i - 1) - fade + k)
            frame = cv2.addWeighted(before, 1 - (k + 1) / (fade + 1), frame, (k + 1) / (fade + 1), 0)
        yield frame


def starts():
    at, out = 0, []
    for i in range(len(CUTS)):
        out.append(at)
        at += length(i) - (CUTS[i + 1][3] if i + 1 < len(CUTS) else 0)
    return out, at


def at_time(seconds):
    begin, total = starts()
    f = min(total - 1, round(seconds * FPS))
    i = max(j for j, b in enumerate(begin) if b <= f)
    k = f - begin[i]
    frame = compose(i, k)
    fade = CUTS[i][3]
    if k < fade:
        frame = cv2.addWeighted(compose(i - 1, length(i - 1) - fade + k), 1 - (k + 1) / (fade + 1), frame, (k + 1) / (fade + 1), 0)
    return frame


ENCODE = ['-c:v', 'libx264', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-g', '60', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']


def ffmpeg(*args, **more):
    return subprocess.Popen(['ffmpeg', '-v', 'error', '-y', *args], **more)


def film(folder, only):
    """One file per shot, so that a change only costs the shots it touches."""
    folder.mkdir(parents=True, exist_ok=True)
    parts = [folder / f'{i:02d}-{cut[0]}.mp4' for i, cut in enumerate(CUTS)]
    for i, (cut, out) in enumerate(zip(CUTS, parts)):
        if cut[0] not in only if only else out.exists():
            continue
        # A stopped run must not leave half a file that looks finished.
        half = out.with_suffix('.half.mp4')
        pipe = ffmpeg('-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', *ENCODE, '-crf', '33', str(half), stdin=subprocess.PIPE)
        for frame in frames_of(i):
            pipe.stdin.write(frame.tobytes())
        pipe.stdin.close()
        if pipe.wait():
            sys.exit(f'ffmpeg failed on {cut[0]}')
        half.replace(out)
        print(out, flush=True)
    (folder / 'parts.txt').write_text(''.join(f"file '{part.name}'\n" for part in parts))
    whole, small = folder / 'commit-grove.mp4', folder / 'commit-grove-small.mp4'
    ffmpeg('-f', 'concat', '-safe', '0', '-i', str(folder / 'parts.txt'), '-c', 'copy', '-movflags', '+faststart', str(whole)).wait()
    ffmpeg('-i', str(whole), '-vf', 'scale=960:540:flags=area', *ENCODE, '-crf', '34', '-movflags', '+faststart', str(small)).wait()


if __name__ == '__main__':
    what, *rest = sys.argv[1:] or ['help']
    if what == 'times':
        begin, total = starts()
        for b, cut in zip(begin, CUTS):
            print(f'{b / FPS:7.2f}  {cut[0]:10s} {cut[5]}')
        print(f'{total / FPS:7.2f}  end')
    elif what == 'still':
        SHOTS = rest[0]
        Image.fromarray(at_time(float(rest[1]))).save(rest[2])
    elif what == 'film':
        SHOTS = rest[0]
        film(Path(rest[1]), rest[2:])
    else:
        print(__doc__)
