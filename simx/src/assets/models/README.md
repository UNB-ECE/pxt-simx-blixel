# TT motor and wheel 3D assets

Prepared for UNB-ECE/unb-platform#876. These original procedural GLB 2.0 models are visual approximations reconstructed from the supplied single-view yellow TT motor reference, not manufacturer CAD or calibrated hardware geometry.

| Asset | Root / animation node | Purpose |
|---|---|---|
| tt-motor-3d.glb | TTMotor / RotorPivot | Stationary housing and independently rotatable double-ended output shaft |
| tt-wheel-3d.glb | WheelPivot | Rubber tire, yellow six-spoke rim, hub and tread |

## Coordinate contract

- Right-handed glTF coordinate system; geometry units are meters. The motor's long axis is X and shaft axis is local Z. Shaft center and RotorPivot are at (0, 0, 0).
- WheelPivot is at the wheel center, with rotation about local Z. Wheel approximate diameter is 65 mm; width is approximately 23.6 mm.
- WheelMountPositive is at (0, 0, 0.022) m and WheelMountNegative at (0, 0, -0.022) m relative to TTMotor. Mount the wheel at the desired marker and rotate shaft and wheel about their shared Z axis.
- The motor housing extends approximately 63 mm left of the shaft center; the shaft ends at +/-17.2 mm along Z. The wheel bore is an approximate round visual recess, not a mechanically validated D-shaft fit.
- For two motors, clone the loaded model hierarchy independently, including independent rotor/wheel pivot transforms. Change each instance's world transform for positioning around the board; do not rotate the housing to simulate powered wheel motion.
- The GLBs contain embedded geometry/materials, no external texture URLs, and no built-in animations. Drive rotation from SimX state, respecting brake, disable, zero speed and stopped lifecycle.
- Motor rear/underside, mounting details, wheel shape, dimensions and colors are approximate. No physical RPM, torque, electrical or CAD fit validation is implied.

This asset-only contribution does not implement the runtime renderer or close #876.
