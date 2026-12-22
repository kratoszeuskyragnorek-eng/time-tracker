# Time Tracker

[View the case study](https://kratoszeuskyragnorek-eng.github.io/time-tracker/)

A static mobile app design case by Lex Guardian. GitHub Pages serves the root of `main`. Open `index.html` to preview it locally.

- `case.css` animates the cover and Project scope waves. Both repeat the same two crests every 16 seconds, with a stationary glow behind the project stages.
- `cover.css` coordinates the phone, headline and menu. `cover.js` renders a full turn around the phone’s vertical axis, followed by a gentle floating motion. WebGL rendering pauses when the cover or tab is hidden.
- `timer.js` draws a live display over the English gallery artwork. The timer starts at 07:34, with one lap per minute. Stop and Resume control the time, both rings and the inner wave. The same display works over the poster in file previews and browsers without WebGL. Reduced motion updates the timer once per second with the phone and waves held still.
- The four cover links jump to the overview, project scope, device showcase and design system.
- The five project stages link to sections of the case. Device mockups and flow nodes open the corresponding screens.
- The gallery pairs each light screen with the dark screen at the same index. Use the arrow keys, swipe, or click the controls to navigate. Escape closes the preview.
- The page uses a 1920-unit reference grid and switches to reading order on small screens. JavaScript runs entry animations once. Reduced motion keeps the finished layout visible.
- `media/` contains the case graphics. `screens/` holds individual mockups and their device frames. The font licenses are in `type/`.
