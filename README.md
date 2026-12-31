# Optical Bench Studio

Build a lens train in Markdown. Compare its paraxial matrix with exact meridional rays, inspect glass dispersion, and calculate camera depth of field and diffraction. Mardo 1.2.8+ · API v1 · MIT.

```sh
mardo plugin install mardo.optics-lens-raytrace
```

For a local checkout run `mardo plugin install ./optics-lens-raytrace` from the repository root.

Put the caret in an `optics`, `lens` or `dof` fence. Open **View → Command Palette** and search **Optics**. Choose **Open Optical Bench Studio** for a snapshot, or copy the standalone SVG, report, ray-path CSV or example. Escape closes the studio. A single matching fence can be run from anywhere in the document.

```optics
object 240
wavelength 550
fan 11 11
thick 44 -55 8 N-BK7 13
space 6
stop 10
space 4
thick -90 130 4 N-SF11 12
dof 50 4 3000 full-frame
```

The doublet gives **100.648 mm EFL** and a 154.336 mm image distance for the 240 mm object. Its parallel marginal rays cross the axis 8.766 mm before the paraxial focus. The camera line is a separate 50 mm photography calculation.

![Two-lens optical bench with the spectral fan, cardinal points, camera depth and glass table](docs/example.svg)

## Bench reference

One instruction per line, with spaces, commas or `=` as separators. A `#` starts a comment. Distances are **mm**, wavelengths **nm**, angles **degrees**. All three fence names share this grammar. Elements run in written order.

| Instruction | Meaning |
| --- | --- |
| `medium air` | Initial medium. Defaults to the first explicit incident index or air for a lens. |
| `space 20` | Propagate along the current axis through the current medium. |
| `thin f [a]` | Ideal thin lens. A negative focal length diverges. |
| `surface R n1 n2 [a]` | Single spherical interface. Use `flat`, `inf` or `Infinity` for a plane. The incident medium must match the previous exit. |
| `thick R1 R2 t glass [a]` | Two refracting faces separated by centre thickness t, returning to the original medium. |
| `mirror R [a]` | Spherical mirror. Positive R is concave. The physical axis folds at reflection. |
| `stop a` or `aperture a` | Clear semi-aperture. Clips rays and leaves the matrix unchanged. |
| `object 240` | Positive distance before the entrance plane for paraxial conjugates. Defaults to `inf`. |
| `fan h [count] [angle]` | Parallel input heights from −h to +h at the entrance plane. Odd count 3–41. Defaults to 80% of the first semi-aperture, 9 rays, 0°. |
| `wavelength 550` | Primary wavelength from 380 to 1000. Default is the 587.5618 nm d line. |
| `spectrum off` | Hide the F and C ray overlays. Chromatic EFL and BFL differences remain in the report. |
| `glass fused-silica` | Include a glass in the index and Abbe table. Works without a bench. |

The optional clear **semi-aperture** a defaults to 12 mm. For refraction, positive R places the sphere centre downstream. Use `thick 50 -50 8 crown` for biconvex, `thick -50 50 5 flint` for biconcave or `thick 50 90 5 water` for a meniscus.

Media accept a constant index from 1 to 4 or `air`, `N-BK7`, `N-SF11`, `fused-silica`, `water`, `crown` or `flint`. The first two glasses use Schott Sellmeier coefficients, silica uses Malitson and water uses the 20 °C Daimon–Masumura fit. Crown and flint are representative Cauchy fits with (nd, Vd) of (1.52, 60) and (1.62, 36). Abbe Vd is `(nd−1)/(nF−nC)`. The F and C reference wavelengths are 486.1327 and 656.2725 nm.

### Total internal reflection

```lens
surface flat 1.5 air 15
fan 8 5 50
```

All five rays reflect above the 41.8103° critical angle. At the critical angle, transmission is grazing (90°). The report lists chief-ray angles. The CSV includes each wavelength, ray, surface hit and TIR event. Its final column `reflected_deg` measures reflection relative to the reversed surface normal, with the opposite sign to incidence. The transmitted field is blank for TIR.

### Camera

```dof
dof 85 1.4 hyper aps-c
wavelength 550
```

Use `dof focalLength fNumber focus [format]`. Focus accepts a distance in mm greater than the focal length, `hyper` or `inf`. Circle of confusion defaults are 0.030 mm for `full-frame`, 0.020 for `aps-c`, 0.015 for `mft` and 0.045 for `medium-format`. A numeric CoC in mm overrides these conventions.

With `q = f²/(N·CoC)`, hyperfocal H is `q + f`. At subject distance s the near and far limits are `sq/[q ± (s−f)]`. The far limit is ∞ at or beyond H. Airy radius uses `1.22λN` and Rayleigh resolution uses `1.22λ/D` with pupil diameter `D = f/N`.

## Reading the bench

- The row-major ABCD matrix acts on height and angle. The determinant must agree with the input/output index ratio within 10⁻¹². EFL is `−1/C`. Front and back focal distances are `−D/C` and `−A/C`, positive toward the object and image respectively.
- An object at the front focal point gives an image at ∞. Two thin lenses separated by the sum of their signed focal lengths form an afocal telescope (C = 0, infinite EFL). For parallel input the magnification field then gives the signed beam-height ratio A. The angular ratio is D.
- H1 and H2 are signed downstream from the entrance and exit reference planes. The paraxial axis unfolds through mirrors. The SVG uses physical positions with independent x and y scales. Very distant cardinal points remain in the table.
- Physical surfaces use ray–sphere or ray–plane intersections and Snell’s law. Thin elements use an ideal slope change. The central fan ray passes through the entrance centre. The two edge rays are marginal. On-axis spread uses the range of transmitted axial intercepts. Marginal longitudinal spherical aberration compares a marginal intercept with the paraxial focus.
- The trace follows the specified element order. TIR reverses traversal, with a trapped-ray stop at eight internal reflections. The model omits coatings, partial reflection and diffraction inside the lens train.

## Operation and checks

Offline, dependency-free, with no default shortcuts. The only permission is `clipboard`, used to write explicit copies. The editor reads one matching block in Markdown or text and leaves source unchanged. Blocks allow 16,384 UTF-16 units, 96 instructions, 32 optical elements and 12 distinct media.

From this directory run `npm test` for Node, `npm run bench` for 500 systems × 21 rays and 50 SVGs, or `node test/verify.mjs` for both working directories, Node and Apple JSC, byte comparisons and offline XML validation. No package install is required.
