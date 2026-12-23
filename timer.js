// The English gallery screen supplies the header, project, controls and tabs.
// The dial and liquid behind it are drawn in the same 391 × 847 coordinates.
class TimerDisplay {
  constructor(element, artwork, wake) {
    this.element = element
    this.artwork = artwork
    this.canvas = element.querySelector('canvas')
    this.ctx = this.canvas.getContext('2d')
    this.ctx.scale(this.canvas.width / 391, this.canvas.height / 847)
    this.button = element.querySelector('.timer-control')
    this.readout = element.querySelector('[role=timer]')
    this.base = 7 * 60 + 34
    this.started = performance.now()
    this.running = true
    this.version = 0
    this.button.addEventListener('click', () => {
      const now = performance.now()
      this.base = this.elapsed(now)
      this.started = now
      this.running = !this.running
      this.button.setAttribute('aria-label', this.running ? 'Stop timer' : 'Resume timer')
      this.controls()
      wake()
    })
    this.prepareDial()
    this.controls()
  }

  elapsed(now) {
    return this.base + (this.running ? Math.max(0, now - this.started) / 1000 : 0)
  }

  controls() {
    const ctx = this.ctx
    ctx.clearRect(0,0,391,847)
    ctx.drawImage(this.artwork, 0,0,391,847)
    if (!this.running) {
      ctx.fillStyle = '#1b1b1b'
      ctx.fillRect(75,94,240,41)
      ctx.textAlign = 'center'
      ctx.fillStyle = '#958eff'
      ctx.font = '600 24px Geologica, sans-serif'
      ctx.fillText('Timer paused', 195.5, 127)
      ctx.fillStyle = '#252525'
      ctx.fillRect(121,625,101,39)
      ctx.fillStyle = '#dad7ff'
      ctx.font = '500 16px Geologica, sans-serif'
      ctx.fillText('Resume', 188, 651)
      ctx.beginPath()
      ctx.moveTo(129,633)
      ctx.lineTo(146,644.5)
      ctx.lineTo(129,656)
      ctx.fill()
    }
    this.lastDraw = null
  }

  prepareDial() {
    // Cache the bevel and soft shadow instead of blurring them every frame.
    const plate = document.createElement('canvas')
    plate.width = plate.height = this.canvas.width
    const g = plate.getContext('2d')
    const scale = plate.width / 391
    g.scale(scale,scale)
    g.translate(195.5,195.5)
    function disk(radius, color) {
      g.beginPath()
      g.arc(0,0,radius,0,2*Math.PI)
      g.fillStyle = color
      g.fill()
    }
    g.shadowColor = '#100a3866'
    g.shadowBlur = 14 * scale
    g.shadowOffsetY = 6 * scale
    disk(173,'#414141')
    g.shadowColor = 'transparent'
    disk(170,'#323232')
    disk(135.5,'#414141')
    disk(132.5,'#252525')
    this.plate = plate
    this.ticks = new Path2D()
    for (let i=0; i<60; i++) {
      const angle = i*Math.PI/30
      const inner = i%5 === 0 ? 141 : 150
      this.ticks.moveTo(inner*Math.sin(angle), -inner*Math.cos(angle))
      this.ticks.lineTo(161*Math.sin(angle), -161*Math.cos(angle))
    }
    const wash = this.ctx.createLinearGradient(0,360,0,616)
    wash.addColorStop(0,'#e1dffc')
    wash.addColorStop(1,'#a6a2f1')
    this.wash = wash
    const stroke = this.ctx.createLinearGradient(195,258,309,547)
    stroke.addColorStop(0,'#b6b0fa')
    stroke.addColorStop(.33,'#726beb')
    stroke.addColorStop(1,'#dfdcff')
    this.stroke = stroke
  }

  liquid(seconds) {
    const ctx = this.ctx
    const phase = seconds * 2*Math.PI / 5.6
    ctx.fillStyle = '#1b1b1b'
    ctx.fillRect(0,236,391,252)
    ctx.fillStyle = this.wash
    ctx.beginPath()
    ctx.moveTo(0,615)
    for (let x=0; x<=392; x+=4) {
      const angle = x * 2*Math.PI / 660 - phase
      ctx.lineTo(x, 422 + 52*Math.sin(angle) + 7*Math.sin(2*angle+.6))
    }
    ctx.lineTo(391,615)
    ctx.fill()
  }

  draw(now, motion) {
    const elapsed = this.elapsed(now)
    const seconds = motion ? elapsed : Math.floor(elapsed)
    if (this.lastDraw != null && seconds - this.lastDraw < 1/30) return
    this.lastDraw = seconds
    const two = n => String(n).padStart(2,'0')
    const time = two(Math.floor(seconds/60)) + ':' + two(Math.floor(seconds%60))
    if (time !== this.readout.textContent) this.readout.textContent = time
    const ctx = this.ctx
    ctx.save()
    ctx.beginPath()
    ctx.rect(0,236,391,378)
    ctx.clip()
    this.liquid(motion ? elapsed : 0)
    ctx.drawImage(this.plate,0,224.5,391,391)
    // Both traces and the readout share the same clock. A full lap is one minute.
    const start = -Math.PI/2
    const lap = seconds % 60
    const sweep = lap * Math.PI/30
    ctx.strokeStyle = this.stroke
    ctx.lineCap = 'round'
    for (const [radius, width, opacity] of [[149,28,1],[122.5,17,.42]]) {
      ctx.lineWidth = width
      // Fade the completed lap as the next one begins.
      if (motion && lap < .6) {
        ctx.beginPath()
        ctx.arc(195.5,420,radius,0,2*Math.PI)
        ctx.globalAlpha = opacity * (1 - lap/.6)
        ctx.stroke()
      }
      const cap = Math.min(sweep*.49, width/(2*radius))
      ctx.beginPath()
      ctx.arc(195.5,420,radius,start+cap,start+sweep-cap)
      ctx.globalAlpha = opacity * Math.min(1, sweep*radius/width)
      ctx.stroke()
    }
    ctx.translate(195.5,420)
    ctx.globalAlpha = 1
    ctx.strokeStyle = '#fff3'
    ctx.lineCap = 'butt'
    ctx.lineWidth = 2.4
    ctx.stroke(this.ticks)
    ctx.fillStyle = 'white'
    ctx.textAlign = 'center'
    ctx.font = '500 64px Geologica, sans-serif'
    // Keep the colon and minute digits still when a narrow digit comes up.
    const step = Math.min(39, 205/(time.length-.5))
    let x = -step * (time.length-.5) / 2
    for (const digit of time) {
      const width = digit === ':' ? step/2 : step
      ctx.fillText(digit,x+width/2,23,step)
      x += width
    }
    ctx.restore()
    this.version++
  }
}
