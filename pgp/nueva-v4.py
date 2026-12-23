#!/usr/bin/env python3
"""Genera una clave OpenPGP v4 (Ed25519 + cv25519) que GnuPG puede importar.
Solo usa la biblioteca estándar. La secreta queda sin contraseña: no la envíes."""
import hashlib
import os
import sys
import time

UID = "xLFr4n <xlfr4n@proton.me>"
TWO_YEARS = 2 * 365 * 24 * 3600

P = 2**255 - 19
L = 2**252 + 27742317777372353535851937790883648493
D = (-121665 * pow(121666, P - 2, P)) % P
BX = 15112221349535400772501151409588531511454012693041857206046113283949847762202
BY = 46316835694926478169428394003475163141307993866256225615783033603165251855960
B = (BX % P, BY % P, 1, (BX * BY) % P)


def sha512(data):
    return hashlib.sha512(data).digest()


def inv(x):
    return pow(x, P - 2, P)


def edwards_add(p1, p2):
    a = p1[0] * p2[0] % P
    b = p1[1] * p2[1] % P
    c = p1[3] * p2[3] * D % P
    d = p1[2] * p2[2] % P
    e = ((p1[0] + p1[1]) * (p2[0] + p2[1]) - a - b) % P
    f = (d - c) % P
    g = (d + c) % P
    h = (b + a) % P
    return (e * f % P, g * h % P, f * g % P, e * h % P)


def scalarmult(point, scalar):
    result = (0, 1, 1, 0)
    while scalar:
        if scalar & 1:
            result = edwards_add(result, point)
        point = edwards_add(point, point)
        scalar >>= 1
    return result


def encode_point(point):
    zinv = inv(point[2])
    x = point[0] * zinv % P
    y = point[1] * zinv % P
    raw = bytearray(y.to_bytes(32, "little"))
    raw[31] = (raw[31] & 127) | ((x & 1) << 7)
    return bytes(raw)


def expand_seed(seed):
    hashed = sha512(seed)
    scalar = int.from_bytes(hashed[:32], "little")
    scalar &= (1 << 254) - 8
    scalar |= 1 << 254
    return scalar, hashed[32:]


def ed25519_public(seed):
    scalar, _prefix = expand_seed(seed)
    return encode_point(scalarmult(B, scalar))


def ed25519_sign(seed, message):
    scalar, prefix = expand_seed(seed)
    public = ed25519_public(seed)
    nonce = int.from_bytes(sha512(prefix + message), "little") % L
    commitment = encode_point(scalarmult(B, nonce))
    challenge = int.from_bytes(sha512(commitment + public + message), "little") % L
    proof = (nonce + challenge * scalar) % L
    return commitment + proof.to_bytes(32, "little")


def x25519_public(secret):
    e = bytearray(secret)
    e[0] &= 248
    e[31] &= 127
    e[31] |= 64
    x1 = 9
    x2, z2, x3, z3 = 1, 0, x1, 1
    swap = 0
    for bit in range(254, -1, -1):
        k_t = (e[bit // 8] >> (bit & 7)) & 1
        swap ^= k_t
        if swap:
            x2, x3 = x3, x2
            z2, z3 = z3, z2
        swap = k_t
        a = (x2 + z2) % P
        aa = a * a % P
        b = (x2 - z2) % P
        bb = b * b % P
        e_ = (aa - bb) % P
        c = (x3 + z3) % P
        d = (x3 - z3) % P
        da = d * a % P
        cb = c * b % P
        x3 = (da + cb) ** 2 % P
        z3 = x1 * (da - cb) ** 2 % P
        x2 = aa * bb % P
        z2 = e_ * (aa + 121665 * e_) % P
    if swap:
        x2, x3 = x3, x2
        z2, z3 = z3, z2
    return (x2 * pow(z2, P - 2, P) % P).to_bytes(32, "little")


def mpi(data):
    bits = len(data) * 8
    if data[0] & 0x80:
        bits += 0  # ya cabe el bit alto en el primer octeto
        # si el primer bit es 1, la longitud en bits sigue siendo 8*n
    # GnuPG usa la longitud mínima sin ceros a la izquierda.
    value = int.from_bytes(data, "big")
    raw = value.to_bytes((value.bit_length() + 7) // 8, "big")
    return value.bit_length().to_bytes(2, "big") + raw


def oid_field(oid):
    return bytes([len(oid)]) + oid


def packet(tag, body):
    if len(body) >= 192:
        raise RuntimeError("paquete demasiado largo")
    return bytes([0xC0 | tag, len(body)]) + body


def subpacket(kind, data):
    body = bytes([kind]) + data
    if len(body) >= 192:
        raise RuntimeError("subpaquete demasiado largo")
    return bytes([len(body)]) + body


def signature(sig_type, seed, public, signed_prefix, created, extra):
    hashed = b"".join([
        subpacket(33, b"\x04" + fingerprint(public)),
        subpacket(2, created.to_bytes(4, "big")),
        subpacket(27, extra["flags"]),
        subpacket(9, TWO_YEARS.to_bytes(4, "big")),
        *extra.get("prefs", []),
    ])
    head = bytes([4, sig_type, 22, 8]) + len(hashed).to_bytes(2, "big") + hashed
    trailer = b"\x04\xff" + len(head).to_bytes(4, "big")
    digest = hashlib.sha256(signed_prefix + head + trailer).digest()
    raw = ed25519_sign(seed, digest)
    unhashed = subpacket(16, fingerprint(public)[-8:])
    return packet(2, head + len(unhashed).to_bytes(2, "big") + unhashed + digest[:2] + mpi(raw[:32]) + mpi(raw[32:]))


def fingerprint(body):
    return hashlib.sha1(b"\x99" + len(body).to_bytes(2, "big") + body).digest()


def secret_tail(secret):
    material = mpi(secret)
    checksum = sum(material) & 0xFFFF
    return b"\x00" + material + checksum.to_bytes(2, "big")


def armor(kind, blob):
    import base64
    text = base64.b64encode(blob).decode()
    lines = [text[i:i + 64] for i in range(0, len(text), 64)]
    crc = 0xB704CE
    for byte in blob:
        crc ^= byte << 16
        for _ in range(8):
            crc <<= 1
            if crc & 0x1000000:
                crc ^= 0x1864CFB
    crc &= 0xFFFFFF
    tail = base64.b64encode(crc.to_bytes(3, "big")).decode()
    return "\n".join([
        f"-----BEGIN PGP {kind}-----",
        "",
        *lines,
        "=" + tail,
        f"-----END PGP {kind}-----",
        "",
    ])


def build():
    created = int(time.time())
    sign_seed = bytearray(os.urandom(32))
    sign_seed[0] |= 0x80
    sign_seed = bytes(sign_seed)
    crypt_seed = bytearray(os.urandom(32))
    crypt_seed[0] &= 248
    crypt_seed[31] &= 127
    crypt_seed[31] |= 64
    crypt_seed = bytes(crypt_seed)

    sign_point = b"\x40" + ed25519_public(sign_seed)
    crypt_point = b"\x40" + x25519_public(crypt_seed)
    primary = bytes([4]) + created.to_bytes(4, "big") + bytes([22]) + oid_field(bytes.fromhex("2b06010401da470f01")) + mpi(sign_point)
    uid = UID.encode()
    prefs = [
        subpacket(11, bytes([9, 8, 7, 2])),
        subpacket(21, bytes([10, 9, 8, 11, 2])),
        subpacket(22, bytes([2, 3, 1])),
        subpacket(30, b"\x01"),
        subpacket(23, b"\x80"),
    ]
    primary_hash = b"\x99" + len(primary).to_bytes(2, "big") + primary
    uid_hash = b"\xb4" + len(uid).to_bytes(4, "big") + uid
    uid_sig = signature(0x13, sign_seed, primary, primary_hash + uid_hash, created, {"flags": b"\x03", "prefs": prefs})
    sub_created = created
    sub = bytes([4]) + sub_created.to_bytes(4, "big") + bytes([18]) + oid_field(bytes.fromhex("2b060104019755010501")) + mpi(crypt_point) + bytes([3, 1, 8, 7])
    sub_hash = b"\x99" + len(sub).to_bytes(2, "big") + sub
    sub_sig = signature(0x18, sign_seed, primary, primary_hash + sub_hash, sub_created, {"flags": b"\x0c"})
    public = packet(6, primary) + packet(13, uid) + uid_sig + packet(14, sub) + sub_sig
    secret = packet(5, primary + secret_tail(sign_seed)) + packet(13, uid) + uid_sig + packet(7, sub + secret_tail(crypt_seed[::-1])) + sub_sig
    return armor("PUBLIC KEY BLOCK", public), armor("PRIVATE KEY BLOCK", secret), fingerprint(primary).hex().upper()


def main():
    sys.stdout.write("Generando la clave versión 4. En el iPhone puede tardar un minuto.\n")
    sys.stdout.flush()
    public, secret, fpr = build()
    folder = os.path.expanduser("~/Documents")
    try:
        os.makedirs(folder, exist_ok=True)
    except OSError:
        folder = "."
    public_path = os.path.join(folder, "xlfr4n-publica.asc")
    secret_path = os.path.join(folder, "xlfr4n-secreta.asc")
    with open(public_path, "w", encoding="utf-8") as handle:
        handle.write(public)
    with open(secret_path, "w", encoding="utf-8") as handle:
        handle.write(secret)
    sys.stdout.write(public)
    sys.stdout.write("\nHuella " + " ".join(fpr[i:i + 4] for i in range(0, len(fpr), 4)) + "\n")
    sys.stdout.write("Pública: " + public_path + "\n")
    sys.stdout.write("Secreta: " + secret_path + "  (no la pegues en el chat)\n")


if __name__ == "__main__":
    main()
