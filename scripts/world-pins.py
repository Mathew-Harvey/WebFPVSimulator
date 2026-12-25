# world-pins.py: the little pictures on the globe's pins, assets/world/ID.jpg,
# cut from assets/thumbs/ so the page does not fetch forty big ones.
#
#   python3 scripts/world-pins.py
#
# This file is part of WebFPVSimulator.
#
# WebFPVSimulator is free software: you can redistribute it and/or modify
# it under the terms of the GNU General Public License as published by
# the Free Software Foundation, either version 3 of the License, or (at
# your option) any later version.
#
# WebFPVSimulator is distributed in the hope that it will be useful, but
# WITHOUT ANY WARRANTY, without even the implied warranty of
# MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU
# General Public License for more details.
#
# You should have received a copy of the GNU General Public License
# along with WebFPVSimulator. If not, see <https://www.gnu.org/licenses/>.

import os
from PIL import Image, ImageOps

os.makedirs("assets/world", exist_ok=True)
total = 0
for f in sorted(os.listdir("assets/thumbs")):
    out = os.path.join("assets/world", f)
    ImageOps.fit(Image.open(os.path.join("assets/thumbs", f)).convert("RGB"), (132, 98), Image.LANCZOS).save(out, quality=80, optimize=True)
    total += os.path.getsize(out)
print(total, "bytes")
