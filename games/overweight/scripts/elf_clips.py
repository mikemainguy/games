"""The elf's starter clips. Each key says which way some bones point (armature axes: -Y is the way it
faces, +X its left, +Z up) and how far the hips drop; a bone it doesn't name keeps its rest turn
relative to its parent. They're placeholders to animate over: the names are what the game asks for.

At 24 fps. Loops end on their first pose.
"""


SIDE = {"L": 1, "R": -1}  # which way along X each side lies


def both(name, d):
    return {f"{name}.L": d, f"{name}.R": (-d[0], d[1], d[2])}


ARMS_DOWN = {**both("UpperArm", (0.3, 0, -1)), **both("LowerArm", (0.25, -0.2, -1)), **both("Hand", (0.2, -0.3, -1))}
ARMS_UP = {**both("UpperArm", (0.3, 0, 1)), **both("LowerArm", (-0.05, 0, 1)), **both("Hand", (-0.2, 0, 1))}
HAT_UP = {"Hat_1": (0, 0.15, 1), "Hat_2": (0, 0.6, 0.8), "Hat_3": (0, 1, 0.5)}
HAT_FLOPPED = {"Hat_1": (0, 1, 0.12), "Hat_2": (0, 0.6, -1), "Hat_3": (0, 0.15, -1)}
LEGS_STAND = {**both("UpperLeg", (0, 0, -1)), **both("LowerLeg", (0, 0, -1))}
CROUCH = {**both("UpperLeg", (0, -0.8, -1)), **both("LowerLeg", (0, 0.7, -1)), **both("Foot", (0, -1, -0.33))}


def stride(lead):
    """A walking pose with the `lead` leg ("L" or "R") forward and the other back; arms swing against them."""
    back = "R" if lead == "L" else "L"
    return {
        f"UpperLeg.{lead}": (0, -0.55, -1), f"LowerLeg.{lead}": (0, -0.2, -1),
        f"UpperLeg.{back}": (0, 0.45, -1), f"LowerLeg.{back}": (0, 0.9, -1),
        f"UpperArm.{lead}": (0.3 * SIDE[lead], 0.45, -1),
        f"UpperArm.{back}": (0.3 * SIDE[back], -0.45, -1),
    }


def passing(lead):
    """Between strides: the `lead` leg under the body, the other lifting through."""
    other = "R" if lead == "L" else "L"
    return {f"UpperLeg.{lead}": (0, 0, -1), f"LowerLeg.{lead}": (0, 0, -1),
            f"UpperLeg.{other}": (0, -0.35, -1), f"LowerLeg.{other}": (0, 0.5, -1)}


def walk_keys(arms, hat):
    lean = {"Spine": (0, -0.12, 1)}
    hat_lag = {**hat, "Hat_3": (0.15, hat["Hat_3"][1], hat["Hat_3"][2])}
    hat_lag_r = {**hat, "Hat_3": (-0.15, hat["Hat_3"][1], hat["Hat_3"][2])}
    keys = [
        (0, {**arms, **lean, **hat_lag, **stride("L")}, 0.0),
        (3, {**arms, **lean, **hat, **passing("L")}, 0.03),
        (6, {**arms, **lean, **hat_lag_r, **stride("R")}, 0.0),
        (9, {**arms, **lean, **hat, **passing("R")}, 0.03),
        (12, {**arms, **lean, **hat_lag, **stride("L")}, 0.0),
    ]
    if arms is ARMS_UP:  # carrying: arms stay up, so drop the swing
        keys = [(f, {k: v for k, v in pose.items() if not k.startswith("UpperArm")} | ARMS_UP, h) for f, pose, h in keys]
    return keys


# clip name: (loops, [(frame, {bone: direction}, hips drop in metres)])
CLIPS = {
    "Idle": (True, [
        (0, {**ARMS_DOWN, **HAT_UP, **LEGS_STAND, "Chest": (0, -0.02, 1)}, 0.0),
        (24, {**ARMS_DOWN, **HAT_UP, **LEGS_STAND, "Chest": (0, 0.03, 1), "Hat_3": (0.2, 1, 0.4)}, -0.005),
        (48, {**ARMS_DOWN, **HAT_UP, **LEGS_STAND, "Chest": (0, -0.02, 1)}, 0.0),
    ]),
    "Walk": (True, walk_keys(ARMS_DOWN, HAT_UP)),
    "Carry": (True, [
        (0, {**ARMS_UP, **HAT_FLOPPED, **LEGS_STAND}, 0.0),
        (24, {**ARMS_UP, **HAT_FLOPPED, **LEGS_STAND, "Chest": (0.03, 0, 1)}, -0.01),
        (48, {**ARMS_UP, **HAT_FLOPPED, **LEGS_STAND}, 0.0),
    ]),
    "CarryWalk": (True, walk_keys(ARMS_UP, HAT_FLOPPED)),
    "Jump": (False, [
        (0, {**ARMS_DOWN, **HAT_UP, **CROUCH, "Spine": (0, -0.3, 1)}, -0.04),
        (4, {**both("UpperArm", (0.5, -0.2, 0.8)), **HAT_UP, **LEGS_STAND, "Hat_2": (0, 0.8, 0.2), "Hat_3": (0, 0.6, -1)}, 0.0),
        (12, {**both("UpperArm", (0.8, 0, 0.3)), **HAT_UP, **both("UpperLeg", (0, -0.6, -1)), **both("LowerLeg", (0, 0.6, -1))}, 0.0),
    ]),
    "Grab": (False, [
        (0, {**ARMS_DOWN, **HAT_UP, **LEGS_STAND}, 0.0),
        (5, {**both("UpperArm", (0.25, -1, -0.5)), **both("LowerArm", (0.1, -1, -0.3)), **HAT_UP, **CROUCH, "Spine": (0, -0.5, 1)}, -0.04),
        (10, {**ARMS_UP, **HAT_FLOPPED, **LEGS_STAND}, 0.0),
    ]),
    "Toss": (False, [
        (0, {**ARMS_UP, **HAT_FLOPPED, **LEGS_STAND}, 0.0),
        (4, {**both("UpperArm", (0.3, 0.45, 1)), **both("LowerArm", (0, 0.8, 1)), **HAT_FLOPPED, **LEGS_STAND, "Spine": (0, 0.2, 1)}, 0.0),
        (8, {**both("UpperArm", (0.3, -1, 0.35)), **both("LowerArm", (0.1, -1, 0.1)), **HAT_UP, **LEGS_STAND, "Spine": (0, -0.3, 1)}, -0.01),
        (14, {**ARMS_DOWN, **HAT_UP, **LEGS_STAND}, 0.0),
    ]),
}
