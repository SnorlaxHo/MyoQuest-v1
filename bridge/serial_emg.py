"""MyoQuest v1 - Arduino Uno Serial EMG protocol."""

MAX_ADC = 1023
MAX_UINT32 = 4294967295


def parse_serial_line(line):
    """Parse and validate one MQEMG serial packet."""

    try:
        if isinstance(line, bytes):
            line = line.decode("ascii")

        if not isinstance(line, str) or len(line) > 96:
            return None

        fields = line.strip().split(",")

        if len(fields) != 6:
            return None

        header, version, source, seq, timestamp, adc = fields

        if header != "MQEMG" or version != "1":
            return None

        if source not in ("sim", "bench"):
            return None

        if not all(
            value.isascii() and value.isdecimal()
            for value in (seq, timestamp, adc)
        ):
            return None

        seq = int(seq)
        timestamp = int(timestamp)
        adc = int(adc)

        if not 0 <= seq <= MAX_UINT32:
            return None

        if not 0 <= timestamp <= MAX_UINT32:
            return None

        if not 0 <= adc <= MAX_ADC:
            return None

        return {
            "source": source,
            "seq": seq,
            "device_t_ms": timestamp,
            "adc": adc,
            "adc_fraction": adc / MAX_ADC,
        }

    except (UnicodeError, ValueError, TypeError):
        return None
