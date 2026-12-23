# Time Tracker

[View the case study](https://kratoszeuskyragnorek-eng.github.io/time-tracker/)

A static mobile app design case by Lex Guardian. GitHub Pages serves the root of `main`. Open `index.html` to preview it locally.

- `case.css` animates the cover and Project scope waves. Both repeat the same two crests every 16 seconds, with a stationary glow behind the project stages.
- The phone rises with a half turn once the first frame is ready. Tapping the phone tilts it away at the point of contact, then it settles back into its float. Keyboard users can focus “Tilt phone” and press Enter or Space.
- `cover.js` supersamples the WebGL model, filters reflections on the metal and pauses rendering when the cover or tab is hidden. File previews and browsers without WebGL use front and rear renders for the turn and tilt.
- `timer.js` draws a live display over the English gallery artwork. The timer starts at 07:34, with one lap per minute. Stop and Resume control the time, both rings and the inner wave. The same display works over the poster in file previews and browsers without WebGL. Reduced motion updates the timer once per second with the phone and waves held still.
- The four cover links jump to the overview, project scope, device showcase and design system.
- Each section heading rises into focus one letter at a time. The stagger is continuous across words and spans at most 560 ms. Temporary letters follow the original typesetting and are removed after the glow fades.
- Body text reveals with a blue and violet highlight. The timing follows each letter's position on the page, so lines light up together with a slight delay down the paragraph. The original text stays in place for layout, selection and screen readers.
- The five project stages link to sections of the case. Device mockups and flow nodes open the corresponding screens.
- The gallery pairs each light screen with the dark screen at the same index. Use the arrow keys, swipe, or click the controls to navigate. Escape closes the preview.
- The page uses a 1920-unit reference grid and switches to reading order on small screens. JavaScript runs entry animations once. Reduced motion keeps the finished layout visible.
- `media/` contains the case graphics. `screens/` holds individual mockups and their device frames. The font licenses are in `type/`.
