# GeoFS Boeing 737-800 Cockpit (v0.1)

A detailed 737-800 flight deck for GeoFS, loaded by a Tampermonkey userscript. **Untested in GeoFS; static model (no moving levers yet).**

## Install
1. Install Tampermonkey and add `GeoFS_B738_Cockpit.user.js` as a new script.
2. In GeoFS pick a Boeing 737 and click the **738** button (top-left).
3. Choose `b738_cockpit_geofs.glb` (once), then **Use for this aircraft** -> **Reload aircraft** -> cockpit camera.
4. Adjust scale / eye offset / shift / rotation in the menu if needed.

## Credit
This work is based on ["Boeing 737-800 Cockpit"](https://sketchfab.com/3d-models/boeing-737-800-cockpit-d463256f98654b36af019d2d88bd5bbe) by [hakai315](https://sketchfab.com/hakai315), licensed under [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/).
Changes: fuselage skin removed, polygon count reduced (1.74M -> 260k tris), parts merged, scaled x2, re-oriented for GeoFS.
The userscript's loader approach is modelled on the public GeoFS A320 cockpit addon.
