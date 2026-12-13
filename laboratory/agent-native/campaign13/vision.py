"""Pure, fail-closed state classification in device pixels."""

import re
from dataclasses import dataclass
from PIL import ImageChops
from photos import ID

COLORS = dict(
    green="00D62F", blue="0088FF", magenta="FF00A8", purple="9B00FF", yellow="FFE000"
)


@dataclass(frozen=True)
class State:
    fixture: str | None
    position: int
    total: int
    state: str
    vision: bool


def parse(title):
    m = re.fullmatch(
        r"Bungle Research Lab \| (?:CATALOG|EXPANDED \| ("
        + ID
        + r") \| (\d{1,4})/(\d{1,4}) \| (READY|LOADING|UNAVAILABLE))( \| MACHINE VISION)?(?: (?:-|–) (?:Google Chrome(?: for Testing)?|Chromium))?",
        title,
    )
    if not m:
        raise ValueError("TAB_CHANGED")
    photo, pos, total, phase, mode = m.groups()
    s = State(photo, int(pos or 0), int(total or 0), phase or "CATALOG", bool(mode))
    if s.position > s.total or s.total > 1040:
        raise ValueError("PHOTO_POSITION")
    return s


def adjacent(ids, current, delta, visited):
    if not ids:
        return None
    i = ids.index(current) if current in ids else -1 if delta > 0 else 0
    candidate = ids[(i + delta) % len(ids)]
    return None if candidate == current or candidate in visited else candidate


def center(box):
    l, t, r, b = box
    return (l + r) // 2, (t + b) // 2


def inside(outer, inner, margin=0):
    l, t, r, b = outer
    x, y, u, v = inner
    return l + margin <= x < u <= r - margin and t + margin <= y < v <= b - margin


def marker_mask(image, color):
    # Operate on C-level channel masks and long runs, not a Python pixel walk.
    rgb = bytes.fromhex(COLORS[color])
    masks = [
        ch.point([255 if abs(i - c) <= 6 else 0 for i in range(256)])
        for ch, c in zip(image.split(), rgb)
    ]
    return ImageChops.darker(ImageChops.darker(*masks[:2]), masks[2])


def rectangles(image, color):
    mask = marker_mask(image, color)
    w, h = mask.size
    data = mask.tobytes()
    if color == "purple":
        # Sticky header / related grid paint over horizontal strokes in the pinned build.
        box = mask.getbbox()
        if not box:
            return []
        l, t, r, b = box
        if r - l < 160 or b - t < 150:
            return []
        for x in [l, r - 4]:
            stripe = mask.crop((x, t, x + 4, b))
            if sum(
                bool(stripe.crop((0, y, 4, y + 1)).getbbox()) for y in range(b - t)
            ) < 0.92 * (b - t):
                return []
        if any(not mask.crop((r - 12, y, r, y + 4)).getbbox() for y in (t, b - 4)):
            return []
        return [box]
    minimum = 9 if color == "yellow" else 28
    runs = re.compile(b"\xff{%d,}" % minimum)
    edges = []
    for y in range(h):
        for m in runs.finditer(data[y * w : (y + 1) * w]):
            a, b = m.span()
            if edges and edges[-1][0] == a and edges[-1][1] == b and edges[-1][3] == y:
                edges[-1][3] += 1
            else:
                edges.append([a, b, y, y + 1])
    if len(edges) > 800:
        raise ValueError("AMBIGUOUS_GEOMETRY")
    found = []
    for i, (l, r, t, top) in enumerate(edges):
        for x, u, bt, b in edges[i + 1 :]:
            if abs(x - l) > 2 or abs(u - r) > 2 or bt - top < minimum // 2:
                continue
            if not 0.06 < (r - l) / (b - t) < 32:
                continue

            def solid(start, end):
                return sum(
                    bool(data[y * w + start : y * w + end].count(255))
                    for y in range(top, bt)
                ) >= 0.97 * (bt - top)

            if not solid(l, l + 3) or not solid(r - 3, r):
                continue
            if color == "yellow" and (
                not 0.78 < (r - l) / (b - t) < 1.28 or r - l > 52
            ):
                continue
            if color != "yellow" and (b - t < 14 or r - l < 32):
                continue
            box = (l, t, r, b)
            if not any(max(abs(a - b) for a, b in zip(box, old)) <= 9 for old in found):
                found.append(box)
    return found


def unique(items, code="AMBIGUOUS_GEOMETRY"):
    items = list(items)
    if len(items) != 1:
        raise ValueError(code)
    return items[0]


def catalog(image, card):
    bounds = (0, 0, *image.size)
    # A green lower edge may be painted over by the adjacent blue label.
    greens = rectangles(image, "green")
    # Thumbnail green strokes obscure the top of the blue label. Require both
    # side strokes plus the full bottom edge, tied to the accessible card.
    labels = []
    bottom = min(image.height, card[3] + 10)
    for g in greens:
        l, t, r, b = g
        if not card[1] < b < bottom:
            continue
        raw = image.crop((0, b - 1, image.width, bottom))
        blue = bytes.fromhex(COLORS["blue"])
        pixels = raw.tobytes()
        stride = 3 * raw.width
        for y in range(14, raw.height):
            for edge in re.finditer(
                b"(?:" + re.escape(blue) + b"){35,}",
                pixels[y * stride : (y + 1) * stride],
            ):
                x, u = edge.start() // 3, edge.end() // 3
                if abs((x + u) // 2 - center(g)[0]) > 12:
                    continue
                if all(
                    sum(
                        blue in pixels[j * stride + 3 * a : j * stride + 3 * (a + 4)]
                        for j in range(y)
                    )
                    >= y * 0.72
                    for a in [x, u - 4]
                ):
                    labels.append((x, b, u, b + y))
                    break
            else:
                continue
            break
    pairs = [
        (g, l)
        for g in greens
        for l in labels
        if inside(bounds, g, 2)
        and inside(bounds, l, 1)
        and inside(card, (*center(g), center(g)[0] + 1, center(g)[1] + 1))
        and abs(center(l)[0] - center(g)[0]) < 12
        and abs(l[1] - g[3]) < 18
        and card[1] < l[1] < card[3]
    ]
    return unique(pairs, "CARD_NOT_READY")


def expanded(image, row, state, position, total):
    if state.state == "UNAVAILABLE":
        raise ValueError("SOURCE_UNAVAILABLE")
    if state != State(row["id"], position, total, "READY", True):
        raise ValueError("PHOTO_NOT_READY")
    viewer = unique(rectangles(image, "purple"), "NO_VIEWER")
    original = unique(
        (r for r in rectangles(image, "magenta") if inside(viewer, r, 4)), "NO_ORIGINAL"
    )
    x, y, u, v = original
    ratio = row["width"] / row["height"]
    if abs((u - x) / (v - y) / ratio - 1) > 0.14 or min(u - x, v - y) < 40:
        raise ValueError("IMAGE_ASPECT")
    light = unique(
        (
            r
            for r in rectangles(image, "yellow")
            if inside(viewer, r) and r[3] < y and r[0] > center(viewer)[0]
        ),
        "NO_READY_LIGHT",
    )
    return dict(viewer=viewer, original=original, light=light)
