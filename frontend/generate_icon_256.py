"""
Génère un fichier icon.ico de 256x256 pixels valide pour electron-builder (NSIS).
Dessine un cercle bleu médical avec une croix blanche.
"""
import struct, zlib, os

def create_png_bytes(size):
    """Crée un PNG de 'size' x 'size' pixels avec fond bleu et croix blanche."""
    import io
    try:
        from PIL import Image, ImageDraw
        img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        draw = ImageDraw.Draw(img)
        # Blue circle background
        margin = size // 10
        draw.ellipse([margin, margin, size - margin, size - margin], fill=(41, 98, 255, 255))
        # White cross
        cross_w = size // 6
        cross_h = size // 2
        cx, cy = size // 2, size // 2
        # Vertical bar
        draw.rectangle([cx - cross_w // 2, cy - cross_h // 2,
                        cx + cross_w // 2, cy + cross_h // 2], fill=(255, 255, 255, 255))
        # Horizontal bar
        draw.rectangle([cx - cross_h // 2, cy - cross_w // 2,
                        cx + cross_h // 2, cy + cross_w // 2], fill=(255, 255, 255, 255))
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        return buf.getvalue()
    except ImportError:
        # Fallback: minimal valid PNG without PIL
        return _make_minimal_png(size)

def _make_minimal_png(size):
    """Crée un PNG bleu uni (sans PIL) comme fallback."""
    def png_chunk(chunk_type, data):
        c = chunk_type + data
        return struct.pack('>I', len(data)) + c + struct.pack('>I', zlib.crc32(c) & 0xffffffff)

    header = b'\x89PNG\r\n\x1a\n'
    ihdr_data = struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0)
    ihdr = png_chunk(b'IHDR', ihdr_data)

    # Blue pixels: R=41, G=98, B=255
    raw = b''
    for y in range(size):
        row = b'\x00' + b'\x29\x62\xff' * size  # filter byte + RGB * width
        raw += row
    compressed = zlib.compress(raw, 9)
    idat = png_chunk(b'IDAT', compressed)
    iend = png_chunk(b'IEND', b'')
    return header + ihdr + idat + iend

def create_multi_size_ico(output_path):
    """Crée un ICO avec plusieurs tailles: 16, 32, 48, 64, 128, 256."""
    sizes = [16, 32, 48, 64, 128, 256]
    png_data = []

    for s in sizes:
        png_data.append(create_png_bytes(s))

    num_images = len(sizes)
    # ICO header: 6 bytes
    header = struct.pack('<HHH', 0, 1, num_images)  # reserved, type=1 (ICO), count

    # Each directory entry: 16 bytes
    dir_entries = b''
    offset = 6 + num_images * 16

    for i, s in enumerate(sizes):
        data_size = len(png_data[i])
        # width, height (0 = 256), color_count, reserved, planes, bit_count, size, offset
        w = s if s < 256 else 0
        h = s if s < 256 else 0
        entry = struct.pack('<BBBBHHII', w, h, 0, 0, 1, 32, data_size, offset)
        dir_entries += entry
        offset += data_size

    with open(output_path, 'wb') as f:
        f.write(header)
        f.write(dir_entries)
        for data in png_data:
            f.write(data)

    print(f"ICO créé avec succès : {output_path}")
    print(f"Tailles incluses     : {sizes}")

if __name__ == '__main__':
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'icon.ico')
    create_multi_size_ico(out)
