# Hold the board flat, LEDs facing up, USB edge away from you.
# The dot follows the X axis. A and B are sampled independently.
from microbit import accelerometer, button_a, button_b, display, running_time, sleep, uart

uart.init(baudrate=115200, bits=8, parity=None, stop=1)
display.clear()
last = -1
next_tick = running_time()

while True:
    x = accelerometer.get_x()
    y = accelerometer.get_y()
    a = int(button_a.is_pressed())
    b = int(button_b.is_pressed())
    line = "PT1,%d,%d,%d,%d\n" % (x, y, a, b)
    uart.write(line.encode())

    column = max(0, min(4, 2 + (x + 150) // 300))
    if column != last:
        if last >= 0:
            display.set_pixel(last, 2, 0)
        display.set_pixel(column, 2, 9)
        last = column

    # Compensate for the work above, and resync after a long pause or wrap.
    next_tick += 50
    delay = next_tick - running_time()
    if delay <= 0 or delay > 50:
        next_tick = running_time() + 50
        delay = 50
    sleep(delay)
