"""Make the extra ReWakey sounds for version 2.1.

Every sound is generated here from maths, so ReWakey owns the audio. Calm
tracks use filtered noise and slow pads with no sharp hits, so they can loop
under sleep and study. Alarm sounds use clear tone patterns.

Run: python3 scripts/make_more_sounds.py
"""

import math
import os
import random
import struct
import wave

RATE = 22050
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "sounds")
RAW = os.path.join(
    os.path.dirname(__file__), "..", "modules", "restuder-alarm", "android",
    "src", "main", "res", "raw",
)


def clamp(value):
    return max(-1.0, min(1.0, value))


def sine(freq, t):
    return math.sin(2.0 * math.pi * freq * t)


def square(freq, t):
    return 1.0 if sine(freq, t) >= 0 else -1.0


def save(name, samples):
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name + ".wav")
    with wave.open(path, "w") as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(RATE)
        handle.writeframes(
            b"".join(struct.pack("<h", int(clamp(sample) * 32000)) for sample in samples)
        )
    print("wrote", path)


def loudness(samples, target=0.62):
    peak = max(1e-6, max(abs(value) for value in samples))
    return [value / peak * target for value in samples]


def loopify(samples, fade=0.35):
    """Crossfade the tail into the head, so the loop point is inaudible."""
    out = list(samples)
    tail = int(RATE * fade)
    if len(out) <= tail * 2:
        return out
    for index in range(tail):
        head = index / tail
        out[index] = out[index] * head + out[len(out) - tail + index] * (1.0 - head)
    return out[: len(out) - tail]


def render(length, fn):
    count = int(RATE * length)
    return [fn(i / RATE) for i in range(count)]


class Noise:
    """One-pole filtered noise. Lower cutoff is softer and darker."""

    def __init__(self, cutoff, seed):
        self.state = 0.0
        self.alpha = min(1.0, 2.0 * math.pi * cutoff / RATE)
        self.random = random.Random(seed)

    def next(self):
        value = self.random.random() * 2 - 1
        self.state += self.alpha * (value - self.state)
        return self.state


# ---------------------------------------------------------------- nature ----


def forest_night():
    noise = Noise(900, 11)
    leaves = Noise(2600, 12)
    return lambda t: (
        0.55 * noise.next()
        + 0.10 * leaves.next() * (0.5 + 0.5 * sine(0.09, t))
        + 0.05 * sine(210, t) * (0.5 + 0.5 * sine(0.05, t))
    )


def distant_thunder():
    noise = Noise(520, 13)
    rumble = Noise(60, 14)

    def sample(t):
        level = 0.35 + 0.65 * (0.5 + 0.5 * sine(0.07, t))
        swell = 0.22 * (0.5 + 0.5 * math.sin(2 * math.pi * 0.05 * t))
        return 0.45 * noise.next() * level + swell * rumble.next()

    return sample


def waterfall():
    noise = Noise(1500, 15)
    return lambda t: 0.6 * noise.next() * (0.8 + 0.2 * sine(0.13, t))


def mountain_breeze():
    noise = Noise(420, 16)
    return lambda t: 0.7 * noise.next() * (0.55 + 0.45 * (0.5 + 0.5 * sine(0.04, t)))


def lake_dawn():
    noise = Noise(700, 17)

    def sample(t):
        swell = 0.5 + 0.5 * math.sin(2 * math.pi * 0.06 * t)
        pad = 0.14 * (sine(174.6, t) + 0.6 * sine(261.6, t)) * swell
        return 0.3 * noise.next() * swell + pad

    return sample


# ------------------------------------------------------------------ soft ----


def velvet_pad():
    def sample(t):
        swell = 0.5 + 0.5 * sine(0.03, t)
        voices = [130.8, 196.0, 261.6, 329.6]
        return 0.2 * swell * sum(sine(freq, t) for freq in voices) / len(voices)

    return sample


def still_water():
    noise = Noise(300, 18)
    return lambda t: 0.5 * noise.next() + 0.05 * sine(110, t)


def long_breath():
    def sample(t):
        swell = 0.5 + 0.5 * sine(0.08, t)
        return 0.22 * swell * (sine(146.8, t) + 0.5 * sine(220, t))

    return sample


# ----------------------------------------------------------------- study ----


def pink_noise():
    noise = Noise(1100, 19)
    soft = Noise(180, 20)
    return lambda t: 0.45 * noise.next() + 0.35 * soft.next()


def rainy_library():
    noise = Noise(1200, 21)
    page = Noise(3000, 22)
    return lambda t: (
        0.45 * noise.next()
        + 0.06 * page.next() * max(0.0, math.sin(2 * math.pi * 0.11 * t)) ** 6
    )


def slow_ticks():
    def sample(t):
        local = t % 2.0
        tick = 0.0
        if local < 0.05:
            tick = 0.25 * sine(1400, t) * (1 - local / 0.05)
        return 0.18 * (sine(98, t) + 0.4 * sine(196, t)) + tick

    return sample


def warm_drone():
    def sample(t):
        return 0.24 * (
            sine(65.4, t) + 0.7 * sine(98, t) + 0.4 * sine(130.8, t) * (0.5 + 0.5 * sine(0.05, t))
        )

    return sample


def quiet_room():
    noise = Noise(240, 23)
    return lambda t: 0.42 * noise.next() + 0.06 * sine(87.3, t)


def page_turns():
    noise = Noise(2200, 24)

    def sample(t):
        gate = max(0.0, math.sin(2 * math.pi * 0.07 * t)) ** 10
        return 0.3 * noise.next() * (0.4 + 0.6 * gate)

    return sample


# ----------------------------------------------------------------- lo-fi ----


def lofi_chords(root=130.8):
    chords = [
        [1.0, 1.26, 1.5],
        [1.12, 1.41, 1.68],
        [0.94, 1.19, 1.41],
    ]

    def sample(t):
        chord = chords[int(t / 4.0) % len(chords)]
        swell = 0.5 + 0.5 * math.sin(2 * math.pi * 0.08 * t)
        value = sum(sine(root * step, t) for step in chord)
        hiss = 0.02 * math.sin(2 * math.pi * 7000 * t) * (0.5 + 0.5 * sine(0.2, t))
        return 0.2 * value * swell + hiss

    return sample


def soft_groove():
    """A gentle pulse with no sharp attack, so it never jolts the listener."""
    return lambda t: 0.2 * (
        sine(82.4, t) * (0.5 + 0.5 * sine(0.9, t))
        + 0.6 * sine(164.8, t) * (0.5 + 0.5 * sine(0.45, t))
    )


def rainy_loop():
    noise = Noise(1000, 25)
    return lambda t: 0.5 * noise.next() + 0.08 * sine(98, t) * (0.5 + 0.5 * sine(0.12, t))


def dusty_piano():
    notes = [261.6, 329.6, 392.0, 523.3]

    def sample(t):
        index = int(t / 2.0) % len(notes)
        local = t % 2.0
        decay = math.exp(-local * 1.2)
        return 0.32 * decay * (sine(notes[index], t) + 0.25 * sine(notes[index] * 2, t))

    return sample


def midnight_keys():
    return lofi_chords(110.0)


def evening_tape():
    noise = Noise(600, 26)
    return lambda t: 0.3 * noise.next() + 0.12 * sine(130.8, t) * (0.5 + 0.5 * sine(0.05, t))


# --------------------------------------------------------------- alarms -----


def old_bell(t):
    local = t % 2.0
    strike = local < 0.01
    decay = math.exp(-local * 2.2)
    ring = sine(660, t) + 0.5 * sine(990, t) + 0.3 * sine(1320, t)
    return (0.5 if strike else 0.0) + 0.4 * ring * decay


TORNADO_NOISE = Noise(700, 27)


def tornado(t):
    rise = 0.5 + 0.5 * math.sin(2 * math.pi * 0.25 * t)
    return 0.5 * TORNADO_NOISE.next() * (0.4 + 0.6 * rise) + 0.2 * square(120, t) * rise


def blast():
    def sample(t):
        local = t % 0.7
        return 0.55 * math.exp(-local * 6) * (sine(70, t) + 0.4 * square(140, t))

    return sample


def machine_gun():
    def sample(t):
        local = t % 0.16
        hit = math.exp(-local * 40)
        return 0.45 * hit * ((random.random() * 2 - 1) + 0.5 * sine(180, t))

    return sample


CLAP_NOISE = Noise(1200, 28)
CLAP_RUMBLE = Noise(70, 29)


def thunder_clap(t):
    local = t % 2.5
    crack = math.exp(-local * 8) * CLAP_NOISE.next()
    return 0.55 * crack + 0.3 * CLAP_RUMBLE.next()


STORM_NOISE = Noise(1800, 30)


def electric_storm(t):
    return 0.4 * STORM_NOISE.next() + 0.25 * square(220 + 120 * math.sin(2 * math.pi * 0.3 * t), t)


def final_boss():
    notes = [110, 110, 146.8, 164.8, 110, 196, 164.8, 146.8]

    def sample(t):
        freq = notes[int(t / 0.25) % len(notes)]
        local = t % 0.25
        return 0.5 * ((t * freq) % 1.0 * 2 - 1) * math.exp(-local * 4)

    return sample


def yodel():
    def sample(t):
        local = t % 1.0
        freq = 520 + 260 * math.sin(2 * math.pi * 3 * local)
        return 0.4 * sine(freq, t) * (0.5 + 0.5 * sine(2.0, t))

    return sample


def kazoo():
    def sample(t):
        notes = [392, 523, 392, 587]
        freq = notes[int(t / 0.5) % len(notes)]
        return 0.35 * (square(freq, t) * 0.5 + sine(freq, t) * 0.5) * (0.6 + 0.4 * sine(6.0, t))

    return sample


CALM = {
    "forestNight": (forest_night, 10.0),
    "distantThunder": (distant_thunder, 10.0),
    "waterfall": (waterfall, 10.0),
    "mountainBreeze": (mountain_breeze, 10.0),
    "lakeDawn": (lake_dawn, 10.0),
    "velvetPad": (velvet_pad, 10.0),
    "stillWater": (still_water, 10.0),
    "longBreath": (long_breath, 10.0),
    "pinkNoise": (pink_noise, 10.0),
    "rainyLibrary": (rainy_library, 10.0),
    "slowTicks": (slow_ticks, 10.0),
    "warmDrone": (warm_drone, 10.0),
    "quietRoom": (quiet_room, 10.0),
    "pageTurns": (page_turns, 10.0),
    "lofiChords": (lambda: lofi_chords(130.8), 10.0),
    "softGroove": (soft_groove, 10.0),
    "rainyLoop": (rainy_loop, 10.0),
    "dustyPiano": (dusty_piano, 10.0),
    "midnightKeys": (midnight_keys, 10.0),
    "eveningTape": (evening_tape, 10.0),
}

ALARMS = {
    "oldBell": (old_bell, 8.0),
    "tornado": (tornado, 8.0),
    "blast": (blast, 8.0),
    "machineGun": (machine_gun, 8.0),
    "thunderClap": (thunder_clap, 8.0),
    "electricStorm": (electric_storm, 8.0),
    "finalBoss": (final_boss, 8.0),
    "yodel": (yodel, 8.0),
    "kazoo": (kazoo, 8.0),
}


def native_copy(name, source):
    os.makedirs(RAW, exist_ok=True)
    target = os.path.join(RAW, name.lower() + ".ogg")
    os.system(
        "ffmpeg -y -loglevel error -i '%s' -c:a libvorbis -q:a 3 '%s'" % (source, target)
    )


if __name__ == "__main__":
    random.seed(21)
    def sample_function(entry):
        """Accept a plain sample(t) function or a factory that returns one."""
        if getattr(entry, "__code__", None) is not None and entry.__code__.co_argcount == 0:
            return entry()
        return entry

    for name, (factory, length) in CALM.items():
        fn = sample_function(factory)
        samples = loopify(loudness(render(length, fn), 0.6))
        save(name, samples)
    for name, (entry, length) in ALARMS.items():
        samples = loudness(render(length, sample_function(entry)), 0.8)
        save(name, samples)
    for filename in sorted(os.listdir(OUT)):
        if not filename.endswith(".wav"):
            continue
        native_copy(filename[:-4], os.path.join(OUT, filename))
    print("native resources:", len(os.listdir(RAW)))
