"""The elf's skeleton and parts, in metres, Blender axes: +Z up, the elf faces -Y, its left is +X.

The feet stand on Z = 0. The game's elf is a 0.35 m ball centred 0.37 m up, and what it carries sits
on a line 0.92 m up (the sim's ELF.overhead, 0.55 m above that centre): the head's top is there, so a
held present rests on the hat's brim and the hat flops back out of its way.
"""
import math

# name: (head, tail, parent, deform)
BONES = {
    "Root": ((0, 0, 0), (0, 0.2, 0), None, False),
    "Hips": ((0, 0, 0.27), (0, 0, 0.38), "Root", True),
    "Spine": ((0, 0, 0.38), (0, 0, 0.47), "Hips", True),
    "Chest": ((0, 0, 0.47), (0, 0, 0.55), "Spine", True),
    "Neck": ((0, 0, 0.55), (0, 0, 0.6), "Chest", True),
    "Head": ((0, 0, 0.6), (0, 0, 0.86), "Neck", True),
    "Hat_1": ((0, 0.01, 0.86), (0, 0.03, 1.0), "Head", True),
    "Hat_2": ((0, 0.03, 1.0), (0, 0.1, 1.11), "Hat_1", True),
    "Hat_3": ((0, 0.1, 1.11), (0, 0.22, 1.17), "Hat_2", True),
    "Scarf_1": ((0.07, -0.13, 0.53), (0.09, -0.16, 0.44), "Chest", True),
    "Scarf_2": ((0.09, -0.16, 0.44), (0.1, -0.17, 0.35), "Scarf_1", True),
}
ARM = 0.16, 0.15, 0.08  # upper arm, forearm, mitten: long enough to reach over the head
A_POSE = math.radians(40)  # arms 40 degrees below level at rest


def _sides():
    out = {}
    for side, x in (("L", 1), ("R", -1)):
        down = (math.cos(A_POSE) * x, 0, -math.sin(A_POSE))
        shoulder = (0.14 * x, 0, 0.53)
        elbow = tuple(s + d * ARM[0] for s, d in zip(shoulder, down))
        wrist = tuple(e + d * ARM[1] for e, d in zip(elbow, down))
        tip = tuple(w + d * ARM[2] for w, d in zip(wrist, down))
        out.update({
            f"Ear.{side}": ((0.15 * x, 0, 0.76), (0.32 * x, 0.04, 0.86), "Head", True),
            f"Shoulder.{side}": ((0.04 * x, 0, 0.53), shoulder, "Chest", True),
            f"UpperArm.{side}": (shoulder, elbow, f"Shoulder.{side}", True),
            f"LowerArm.{side}": (elbow, wrist, f"UpperArm.{side}", True),
            f"Hand.{side}": (wrist, tip, f"LowerArm.{side}", True),
            f"UpperLeg.{side}": ((0.09 * x, 0, 0.28), (0.09 * x, 0, 0.16), "Hips", True),
            f"LowerLeg.{side}": ((0.09 * x, 0, 0.16), (0.09 * x, 0, 0.07), f"UpperLeg.{side}", True),
            f"Foot.{side}": ((0.09 * x, 0, 0.07), (0.09 * x, -0.12, 0.03), f"LowerLeg.{side}", True),
            f"Toe.{side}": ((0.09 * x, -0.12, 0.03), (0.09 * x, -0.2, 0.09), f"Foot.{side}", True),
        })
    return out


BONES.update(_sides())

# Materials: the game's palette (src/view/palette.ts), linear-ish sRGB values as Babylon uses them.
MATERIALS = {
    "Elf_Tunic": (0.18, 0.55, 0.28),
    "Elf_Skin": (1.0, 0.8, 0.66),
    "Elf_Red": (0.8, 0.16, 0.2),
    "Elf_White": (0.97, 0.96, 0.93),
    "Elf_Dark": (0.12, 0.1, 0.1),
    "Elf_Brass": (0.82, 0.64, 0.26),
}

# Empties the game reads (all exported as glTF nodes): where things attach.
SOCKETS = {
    "Socket_Carry": ("Root", (0, 0, 0.92)),  # the bottom middle of what's carried overhead
    "Socket_Hand.L": ("Hand.L", None),  # each mitten's middle
    "Socket_Hand.R": ("Hand.R", None),
    "Socket_HatTip": ("Hat_3", None),  # the bobble
}

# Guides: never exported. The game's collider and a 15 kg present held overhead, for scale.
COLLIDER = {"centre": (0, 0, 0.37), "radius": 0.35}
HELD_PRESENT = 0.45
