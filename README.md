# Time Tracker

[View the case study](https://kratoszeuskyragnorek-eng.github.io/time-tracker/)

A static mobile app design case by Lex Guardian. GitHub Pages serves the root of `main`. Open `index.html` to preview it locally.

- `cover.css` times the handset, headline and menu entrance. `cover.js` renders the rotating handset in WebGL during that entrance, then hands off to `media/phone.png`. Local file previews and browsers without WebGL use the still for the upward motion. Reduced motion skips the animation.
- The four cover links jump to the overview, project scope, device showcase and design system.
- The five project stages link to sections of the case. Device mockups and flow nodes open the corresponding screens.
- The gallery pairs each light screen with the dark screen at the same index. Use the arrow keys, swipe, or click the controls to navigate. Escape closes the preview.
- The page uses a 1920-unit reference grid and switches to reading order on small screens. JavaScript runs entry animations once. Reduced motion keeps the finished layout visible.
- `media/` contains the case graphics. `screens/` holds individual mockups and their device frames. The font licenses are in `type/`.
