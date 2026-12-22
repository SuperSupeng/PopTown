"""Protocol smoke test with a fake board. Never opens a device or serial port."""

from pathlib import Path
import runpy
import sys
from types import ModuleType, SimpleNamespace

source = Path(__file__).resolve().parents[1] / "public" / "controller" / "poptown.py"
samples = [
    # x, y, A, B, expected lit column
    (-1000, 25, False, False, 0),
    (-290, -410, True, False, 1),
    (0, 1000, False, True, 2),
    (280, -60, True, True, 3),
    (1024, 0, False, False, 4),
    (1024, 0, False, False, 4),
] * 10


class Done(Exception):
    pass


class Board:
    time = 0
    frame = 0
    sent = 0
    pixels = [0] * 5

    def init(self, **kwargs):
        assert kwargs == dict(baudrate=115200, bits=8, parity=None, stop=1)

    def write(self, packet):
        x, y, a, b, _ = samples[self.frame]
        assert packet == f"PT1,{x},{y},{int(a)},{int(b)}\n".encode("ascii")
        assert self.time == self.frame * 50
        self.sent += 1
        self.time += 1 + self.frame % 5

    def set_pixel(self, x, y, value):
        assert y == 2 and 0 <= x <= 4 and 0 <= value <= 9
        self.pixels[x] = value
        self.time += 1

    def sleep(self, ms):
        assert self.sent == self.frame + 1
        assert 0 < ms <= 50
        assert sum(self.pixels) == 9 and self.pixels[samples[self.frame][4]] == 9
        self.time += ms
        self.frame += 1
        if self.frame == len(samples):
            raise Done()


board = Board()
module = ModuleType("microbit")
module.uart = board
module.running_time = lambda: board.time
module.sleep = board.sleep
module.accelerometer = SimpleNamespace(
    get_x=lambda: samples[board.frame][0], get_y=lambda: samples[board.frame][1]
)
module.button_a = SimpleNamespace(is_pressed=lambda: samples[board.frame][2])
module.button_b = SimpleNamespace(is_pressed=lambda: samples[board.frame][3])
module.display = SimpleNamespace(clear=lambda: None, set_pixel=board.set_pixel)
sys.modules["microbit"] = module
try:
    runpy.run_path(str(source))
except Done:
    assert board.sent == len(samples)
    print(f"Checked {board.sent} PT1 frames in {board.time} simulated milliseconds.")
else:
    raise AssertionError("Controller stopped before all samples were sent.")
