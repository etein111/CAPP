"""Render three original arcade loops with Python 3.11, numpy and macOS afconvert."""
from pathlib import Path
import subprocess
import tempfile
import wave

import numpy as np

OUT = Path(__file__).resolve().parents[1] / 'music'
RATE = 32000
TAU = 2 * np.pi

# MIDI pitches: bass, then four inner voices. Each melody row spans one 4/4 bar;
# the leading digit in an event is its eighth-note position within that bar.
CHORDS = {
    'G': (43, 55, 59, 62, 69), 'D/F#': (42, 57, 62, 64, 69), 'Em': (40, 55, 59, 62, 66),
    'C': (36, 55, 59, 64, 67), 'Am': (45, 55, 60, 64, 67), 'Bm': (47, 54, 57, 62, 66),
    'D7': (38, 54, 60, 64, 69), 'G/B': (35, 55, 59, 62, 67),
    'F': (41, 53, 57, 60, 67), 'C/E': (40, 55, 60, 64, 67), 'Dm': (38, 53, 57, 60, 64),
    'Bb': (34, 53, 57, 62, 65), 'Gm': (43, 53, 58, 62, 69), 'C7': (36, 52, 58, 62, 67),
    'C6': (36, 55, 57, 64, 67), 'A7': (45, 55, 61, 64, 69), 'G7': (43, 53, 59, 62, 69),
    'F6': (41, 57, 60, 62, 65), 'Fm6': (41, 56, 60, 62, 65),
}
# A and B phrases have different endings; the last chord resolves into bar one.
SCORES = {
    'afternoon': (88, 'G D/F# Em C Am Bm C D7 Em Bm C G/B Am G C D7', [
        '071 274 479 681', '078 474 576', '079 271 474 667', '069 271 467',
        '072 276 481 679', '074 371 466', '067 269 472 576 674', '069 366 462 769',
        '071 276 479 681', '083 481 679', '076 279 484 683', '079 474',
        '076 372 469 667', '071 274 479', '076 472 671', '069 466 769',
    ]),
    'window': (68, 'F C/E Dm Am Bb F Gm C7 Dm Am Bb C/E Gm Am Bb C7', [
        '069 372 477', '076 467', '069 272 474', '064 469',
        '065 270 474', '072 469', '067 370 477', '076 472',
        '077 476 674', '072 469', '070 274 477', '079 476',
        '077 474 670', '072 469 667', '065 470 669', '067 364 460',
    ]),
    'market': (108, 'C6 A7 Dm G7 Em A7 Dm G7 C6 C7 F6 Fm6 Em A7 Dm G7', [
        '076 179 481 679', '073 276 467 769', '074 177 481 684', '083 481 579',
        '076 271 474 676', '073 369 467', '065 269 472 574 677', '079 474 767',
        '076 179 481 684', '082 479 676', '081 277 472 674', '080 375 472',
        '079 276 471 774', '076 373 469', '074 377 481 677', '074 471 767',
    ]),
}


def voice(name, note, length, rng):
    t = np.arange(round(RATE * length)) / RATE
    phase = TAU * 440 * 2 ** ((note - 69) / 12) * t
    if name == 'felt':
        tone = (.73*np.sin(phase) + .27*np.sin(phase*1.002) +
                .32*np.sin(phase*2.001)*np.exp(-3*t) + .09*np.sin(phase*3.006)*np.exp(-7*t))
        attack, decay = .009, 1.75
    elif name == 'bell':
        tone = (np.sin(phase) + .23*np.sin(phase*2.003)*np.exp(-5*t) +
                .14*np.sin(phase*3.97)*np.exp(-10*t) + .12*np.sin(phase*1.006))
        attack, decay = .004, 3.3
    elif name == 'pluck':
        tone = (np.sin(phase) + .46*np.sin(phase*2)*np.exp(-4*t) +
                .24*np.sin(phase*3.001)*np.exp(-9*t) + .09*rng.normal(size=t.size)*np.exp(-140*t))
        attack, decay = .002, 5.9
    elif name == 'bass':
        tone = np.sin(phase) + .42*np.sin(phase*2)*np.exp(-2*t) + .1*np.sin(phase*3)
        attack, decay = .012, 2.9
    elif name == 'kick':
        tone = np.sin(TAU*(61*t + 2.1*(1-np.exp(-51*t))))
        attack, decay = .002, 13
    else:
        noise = rng.normal(size=t.size)
        tone = np.diff(noise, prepend=0) * .35 if name=='brush' else np.convolve(noise, np.ones(7)/5, mode='same')
        attack, decay = .002, 24 if name=='brush' else 17
    return tone * (1-np.exp(-t/attack)) * np.exp(-t*decay) * np.minimum(1, (length-t)/.065)


def compose(title):
    bpm, harmony, melody = SCORES[title]
    rng = np.random.default_rng(24)
    beat = 60 / bpm
    total = round(len(melody) * 4 * beat * RATE)
    mix = np.zeros((total + RATE * 5, 2))
    quiet, street = title == 'window', title == 'market'
    swing = .12 if street else (.025 if quiet else .065)

    def play(slot, instrument, note, volume, length, pan=0):
        start = (bar*4 + slot/2 + (swing if round(slot)%2==1 else 0))*beat
        idx = round((start + rng.uniform(.001,.012)) * RATE)
        sound = voice(instrument, note, length, rng)
        gains = np.sqrt([1-pan,1+pan])*volume*rng.uniform(.93,1.05)
        mix[idx:idx+len(sound)] += sound[:,None]*gains

    for bar, (name, phrase) in enumerate(zip(harmony.split(),melody,strict=True)):
        root, *notes = CHORDS[name]
        play(0,'bass',root,.33 if quiet else .48,beat*2.7)
        if not quiet:
            play(4,'bass',root+7,.35,beat*1.8)
        for j,note in enumerate(notes):
            pan = (j-1.5)*.3
            if street:
                for slot in (1,4,7) if bar%2==0 else (1,5):
                    play(slot+j*.028,'pluck',note,.13,.38,pan)
            else:
                play(j*.045,'felt',note,.12,2.4,pan)
                play([0,3,5,6][j],'felt' if quiet else 'pluck',note,.13,1.55,-pan)
        for event in phrase.split():
            slot, note = int(event[0]), int(event[1:])
            play(slot,'felt' if quiet else 'pluck' if street else 'bell',note,.37,2.5 if quiet else 1.25,.09)
            if slot==0 or (bar>=8 and slot==4):
                play(slot,'bell' if quiet or street else 'felt',note+12 if quiet else note-12,.064 if quiet else .14,1.45,-.22)
        if not quiet:
            for slot in (0,4):play(slot,'kick',0,.28 if street else .16,.35)
            for slot in (2,6):play(slot,'snare',0,.13 if street else .075,.23,-.24)
            for slot in range(8):play(slot,'brush',0,.046 if street else .025,.17,.32)

    # Fold note tails, echoes and room reflections over the loop boundary.
    mix[:len(mix)-total] += mix[total:]
    dry=mix[:total].copy()
    loop=dry.copy()
    for delay, gain in ((.031,.05),(.046,.04),(.072,.033),(beat*.75,.09),(beat*1.5,.035)):
        loop += np.roll(dry[:,::-1],round(delay*RATE),axis=0)*gain
    loop *= .093/np.sqrt(np.mean(loop**2))
    return .85*np.tanh(loop/.85)


def render(name):
    data = compose(name)
    path = OUT / f'{name}.m4a'
    with tempfile.TemporaryDirectory() as tmp:
        source = Path(tmp) / 'loop.wav'
        with wave.open(str(source), 'wb') as wav:
            wav.setparams((2, 2, RATE, 0, 'NONE', 'not compressed'))
            wav.writeframes((data*32767).round().astype('<i2').tobytes())
        subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '112000', source, path], check=True)
    print(f'{name}: {len(data)/RATE:.1f}s, peak {np.max(abs(data)):.3f}, {path.stat().st_size//1024} KiB',flush=True)


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    for title in SCORES:
        render(title)
