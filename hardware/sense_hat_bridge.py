import json
import os
import select
import signal
import sys

from sense_hat import SenseHat


def stop(_signum, _frame):
    raise SystemExit(0)


def main():
    signal.signal(signal.SIGINT, stop)
    signal.signal(signal.SIGTERM, stop)
    sense = SenseHat()
    previous_gamma = sense.gamma
    stdin = sys.stdin.fileno()
    pending = b""

    try:
        sense.clear()
        # The renderer sends linear LED intensities with its brightness correction applied.
        sense.gamma = list(range(len(previous_gamma)))
        sense.stick.get_events()
        print("ready", flush=True)
        while True:
            readable, _, _ = select.select([stdin], [], [], 0.05)
            if readable:
                chunk = os.read(stdin, 4096)
                if not chunk:
                    break
                lines = (pending + chunk).split(b"\n")
                pending = lines.pop()
                for line in lines:
                    sense.set_pixels(json.loads(line))

            for event in sense.stick.get_events():
                if event.action == "pressed" and event.direction in ("up", "down", "middle"):
                    print(event.direction, flush=True)
    finally:
        sense.clear()
        sense.gamma = previous_gamma


if __name__ == "__main__":
    main()
