"""MyoQuest v1 - continuous Serial EMG receiver."""

import sys
import time

import serial

try:
    from .serial_emg import parse_serial_line
except ImportError:
    from serial_emg import parse_serial_line


def receive_serial(
    port_name,
    on_sample,
    stopped,
    baudrate=115200,
    retry_delay=1.5,
    stale_timeout=0.30,
    port_factory=serial.serial_for_url,
):
    """Receive samples until stopped; reconnect after I/O errors."""

    while not stopped.is_set():
        active = False
        last_valid = None
        discard = False

        try:
            with port_factory(
                port_name,
                baudrate=baudrate,
                timeout=0.1,
            ) as port:

                print(
                    f"Serial connected: {port_name}",
                    file=sys.stderr,
                )

                while not stopped.is_set():
                    line = port.read_until(b"\n", size=97)
                    now = time.monotonic()

                    if line:
                        complete = line.endswith(b"\n")

                        if not complete:
                            discard = True

                        elif discard:
                            discard = False

                        else:
                            sample = parse_serial_line(line)

                            if sample is not None:
                                last_valid = now
                                active = True
                                on_sample(sample, now)

                    if (
                        active
                        and last_valid is not None
                        and now - last_valid >= stale_timeout
                    ):
                        active = False
                        on_sample(None, now)

        except (serial.SerialException, OSError) as error:
            print(
                f"Serial error: {error}",
                file=sys.stderr,
            )

        finally:
            if active:
                on_sample(None, time.monotonic())

        stopped.wait(retry_delay)
