(() => {
  // Chromium blocks external SVG masks on file URLs.
  if (location.protocol !== 'file:') document.documentElement.classList.add('web')
  const motion = matchMedia('(prefers-reduced-motion: no-preference)')
  const viewer = document.querySelector('#viewer')
  const preview = viewer.querySelector('.preview')
  const caption = viewer.querySelector('#caption')
  const themeSwitch = viewer.querySelector('.switch')
  const screens = [...document.querySelectorAll('.gallery .screen')]
  const byTheme = ['light', 'dark'].map(theme =>
    screens.filter(screen => screen.closest('.theme').id === theme))
  let theme = 0
  let index = 0

  function showScreen() {
    const group = byTheme[theme]
    const screen = group[index]
    const frame = document.createElement('div')
    frame.className = 'screen'
    frame.style.cssText = screen.style.cssText
    const layers = screen.firstElementChild.cloneNode(true)
    layers.querySelectorAll('img').forEach(image => image.loading = 'eager')
    frame.append(layers)
    preview.replaceChildren(frame)
    const counter = document.createElement('small')
    counter.textContent = (theme ? 'Dark' : 'Light') + ' · ' + (index + 1) + ' / ' + group.length
    caption.replaceChildren(screen.dataset.title, counter)
    themeSwitch.textContent = theme ? 'Light theme' : 'Dark theme'
    viewer.classList.toggle('night', !!theme)
    if (!viewer.open) viewer.showModal()
  }

  function step(direction) {
    const count = byTheme[theme].length
    index = (index + direction + count) % count
    showScreen()
    if (motion.matches) {
      preview.firstChild.animate([
        { opacity: .3, translate: direction * 24 + 'px 0' },
        { opacity: 1, translate: '0 0' }
      ], { duration: 260, easing: 'ease-out' })
    }
  }

  if (typeof viewer.showModal === 'function') {
    document.querySelector('main').addEventListener('click', event => {
      const link = event.target.closest('a')
      if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const screen = link.matches('.screen') ? link : document.getElementById(link.hash.slice(1))
      if (!screens.includes(screen)) return
      event.preventDefault()
      theme = byTheme[1].includes(screen) ? 1 : 0
      index = byTheme[theme].indexOf(screen)
      showScreen()
    })
    themeSwitch.addEventListener('click', () => {
      theme = 1 - theme
      showScreen()
    })
    viewer.querySelector('.prev').addEventListener('click', () => step(-1))
    viewer.querySelector('.next').addEventListener('click', () => step(1))
    viewer.addEventListener('click', event => {
      if (event.target === viewer || event.target === preview || event.target.closest('.close')) viewer.close()
    })
    viewer.addEventListener('keydown', event => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault()
        step(event.key === 'ArrowRight' ? 1 : -1)
      }
    })
    let start
    preview.addEventListener('touchstart', event => {
      start = event.touches.length === 1 ? event.touches[0] : null
    }, { passive: true })
    preview.addEventListener('touchend', event => {
      if (!start) return
      const end = event.changedTouches[0]
      const dx = end.clientX - start.clientX
      const dy = end.clientY - start.clientY
      if (Math.abs(dx) > Math.max(44, 1.4 * Math.abs(dy))) step(dx > 0 ? -1 : 1)
      start = null
    }, { passive: true })
    viewer.addEventListener('close', () => preview.replaceChildren())
  }

  const weights = document.querySelector('.weights')
  weights.addEventListener('click', event => {
    const button = event.target.closest('button')
    if (!button) return
    weights.classList.add('changed')
    for (const weight of weights.children) weight.setAttribute('aria-pressed', weight === button)
    document.querySelector('.sample').style.setProperty('--weight', button.style.getPropertyValue('--weight'))
  })

  if (!motion.matches || !('IntersectionObserver' in window)) return
  const elements = document.querySelectorAll(
    '[data-in], [data-copy], .bloom, .hands, .sweep, .branch, .phone-bottom, .screen, .active-bg, .idle-bg, .fabric > img'
  )
  function revealTitle(title) {
    // Measure the typeset words first. The original text stays in the layout
    // and accessibility tree while the letters move over their exact positions.
    const range = document.createRange()
    const step = Math.min(42, 560 / (title.textContent.length - 1))
    let index = 0
    const words = Array.from(title.children, word => {
      const {left, width} = word.getBoundingClientRect()
      const style = getComputedStyle(word)
      const em = parseFloat(style.fontSize)
      const text = word.firstChild
      const letters = Array.from(text.data, (char, i) => {
        range.setStart(text, i)
        range.setEnd(text, i + 1)
        const letter = document.createElement('i')
        letter.setAttribute('aria-hidden', 'true')
        letter.dataset.char = char
        letter.style.setProperty('--x', (range.getBoundingClientRect().left - left) / em + 'em')
        letter.style.setProperty('--delay', index++ * step + 'ms')
        return letter
      })
      index++ // One extra beat for the existing space between words.
      return {word, letters, color:style.color, width:width / em}
    })
    for (const {word, letters, color, width} of words) {
      word.style.setProperty('--ink', color)
      word.style.setProperty('--word-width', width + 'em')
      word.append(...letters)
    }
    title.classList.add('letter-reveal')
    const effects = title.getAnimations({subtree:true})
    Promise.allSettled(effects.map(effect => effect.finished)).then(() => {
      title.classList.remove('letter-reveal')
      for (const {word, letters} of words) {
        letters.forEach(letter => letter.remove())
        word.style.removeProperty('--word-width')
        word.style.removeProperty('--ink')
      }
    })
  }
  function revealCopy(block) {
    // Read glyph positions before adding anything. A ligature can span
    // several characters with the same rectangle, so paint it only once.
    const origin = block.getBoundingClientRect()
    const range = document.createRange()
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
    const glyphs = []
    while (walker.nextNode()) {
      const node = walker.currentNode
      const ink = getComputedStyle(node.parentElement).color
      for (let i = 0; i < node.length; i++) {
        if (/\s/.test(node.data[i])) continue
        range.setStart(node, i)
        range.setEnd(node, i + 1)
        const box = range.getBoundingClientRect()
        const prev = glyphs[glyphs.length - 1]
        if (prev && prev.box.left === box.left && prev.box.top === box.top) {
          prev.letter.dataset.char += node.data[i]
          continue
        }
        const letter = document.createElement('i')
        letter.className = 'copy-letter'
        letter.setAttribute('aria-hidden', 'true')
        letter.dataset.char = node.data[i]
        letter.style.color = ink
        letter.style.left = box.left - origin.left + 'px'
        letter.style.top = box.top - origin.top + 'px'
        glyphs.push({letter, box, parent:node.parentElement})
      }
    }
    for (const icon of block.querySelectorAll('.inline-icon')) {
      glyphs.push({letter:icon, box:icon.getBoundingClientRect()})
    }
    if (!glyphs.length) return

    // The light travels across all lines together, trailing a little on lower lines.
    const left = Math.min(...glyphs.map(g => g.box.left))
    const right = Math.max(...glyphs.map(g => g.box.right))
    const top = Math.min(...glyphs.map(g => g.box.top))
    const last = Math.max(...glyphs.map(g => g.box.top))
    const em = parseFloat(getComputedStyle(block).fontSize)
    const sweep = Math.min(640, Math.max(300, (right - left) / em * 20))
    const lag = Math.min(360, (last - top) / em * 46)
    for (const {letter, box, parent} of glyphs) {
      const x = (box.left - left) / Math.max(1, right - left)
      const y = (box.top - top) / Math.max(1, last - top)
      letter.style.setProperty('--at', Math.round(100 + sweep * x + lag * y) + 'ms')
      if (parent) parent.append(letter)
    }
    block.classList.add('copy-reveal')
    const effects = block.getAnimations({subtree:true})
    // Discard the measured positions if a resize changes the line breaks.
    const finishOnResize = () => {
      if (block.getBoundingClientRect().width !== origin.width) effects.forEach(effect => effect.finish())
    }
    window.addEventListener('resize', finishOnResize)
    Promise.allSettled(effects.map(effect => effect.finished)).then(() => {
      window.removeEventListener('resize', finishOnResize)
      block.classList.remove('copy-reveal')
      for (const {letter, parent} of glyphs) {
        if (parent) letter.remove()
        else letter.style.removeProperty('--at')
      }
    })
  }
  function reveal(element) {
    observer.unobserve(element)
    element.classList.remove('pending')
    if (!element.matches('h2[data-in], [data-copy]') || !element.getAnimations || element.getBoundingClientRect().bottom <= 0) return
    if (element.hasAttribute('data-copy')) revealCopy(element)
    else revealTitle(element)
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting || entry.boundingClientRect.bottom < 0) reveal(entry.target)
    }
  }, { rootMargin: '0px 0px -6% 0px' })
  for (const element of elements) {
    element.classList.add('pending')
    observer.observe(element)
  }
  // Start transitions after the browser has laid out the initial states.
  requestAnimationFrame(() => elements.forEach(element => element.classList.add('enter')))
  document.addEventListener('focusin', event => {
    for (let node = event.target; node; node = node.parentElement) {
      if (node.classList.contains('pending')) reveal(node)
    }
  })
  motion.addEventListener('change', () => {
    observer.disconnect()
    elements.forEach(element => element.classList.remove('pending', 'enter'))
  }, { once: true })
})()
