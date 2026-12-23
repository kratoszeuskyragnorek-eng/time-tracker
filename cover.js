// Millimetre-scale handset. The poster shows the neutral pose of its idle motion.
(() => {
  const device = document.querySelector('.device')
  const cover = device.closest('.cover')
  const handset = device.querySelector('.handset')
  const nudge = device.querySelector('.nudge')
  const canvas = device.querySelector('.model')
  const motion = matchMedia('(prefers-reduced-motion: no-preference)')

  const vertexSource = `
    attribute vec3 position;
    attribute vec3 normal;
    attribute vec2 surface;
    attribute float material;
    uniform mat3 rotation;
    uniform vec3 offset;
    varying vec3 local, point, n;
    varying vec2 uv;
    varying float finish;
    void main() {
      local = position;
      point = rotation * position + offset;
      uv = surface;
      n = rotation * normal;
      finish = material;
      float w = 1.0 - point.z / 1030.0;
      gl_Position = vec4(point.xy / vec2(53.5, 93.0), -point.z / 125.0, w);
    }
  `
  const fragmentSource = `
    precision highp float;
    uniform sampler2D screen;
    varying vec3 local, point, n;
    varying vec2 uv;
    varying float finish;

    // Long studio strip lights and two flags reflected in the polished rim.
    float softbox(float offset, float size, float edge) {
      #ifdef FILTER_REFLECTIONS
      // Small, curved switches can compress an entire reflection into a pixel.
      // Broaden it by its footprint and preserve the energy of narrow highlights.
      float halfWidth = size + .5 * edge;
      float feather = max(.5 * edge, min(.65, .85 * fwidth(offset)));
      return smoothstep(-feather, feather, offset + halfWidth)
           - smoothstep(-feather, feather, offset - halfWidth);
      #else
      return 1.0 - smoothstep(size, size + edge, abs(offset));
      #endif
    }
    void main() {
      vec3 N = normalize(n);
      vec3 eye = normalize(vec3(0.,0.,1030.) - point);
      vec3 ray = reflect(-eye, N);
      float y = local.y / 75.;
      float light = .09 + .14 * max(0., dot(N,normalize(vec3(-.9,.4,.6))));
      light += .30 * softbox(ray.y + .08 + .002*point.y, .26, .15);
      light += .63 * softbox(ray.y - .54 + .002*point.x, .09, .12);
      light += .62 * softbox(ray.y + .70, .03, .14);
      light += .44 * softbox(ray.x + .59 - .001*point.y, .04, .09);
      light *= 1. - .83 * softbox(ray.y + .47, .07, .08);
      vec3 color = vec3(.99, .985, 1.) * light;
      if (finish < .5) {
        // Brushed titanium. The antenna joins follow the curved side wall.
        float strip = .39 + .15*y + .10*sin(8.*y + 1.2) + .055*sin(17.*y);
        float highlight = .35 * softbox(y-.88,.025,.04) + .2 * softbox(y+.9,.018,.05);
        float band = softbox(abs(local.y)-57., .51, .12);
        float edge = smoothstep(.02,.62,abs(local.z)/7.);
        color = vec3(.97,.96,.96) * mix(strip + highlight, light, .34 + edge*.25);
        color *= 1. - .65*band;
      } else if (finish < 1.5) {
        // Blend subpixel reflections into a continuous satin edge at grazing angles.
        color = mix(vec3(.43,.42,.45), color * .94, smoothstep(.0,.44,abs(dot(N,eye))));
      } else if (finish < 2.5) {
        color = vec3(.019,.019,.022) + color * .048;
      } else if (finish < 3.5) {
        vec2 st = vec2(.5 + local.x / 66., .5 - local.y / 143.);
        color = texture2D(screen, st).rgb;
        float glass = .033 * smoothstep(.06,.98,st.y + .32 - st.x);
        color = color * .982 + vec3(glass);
      } else if (finish < 4.5) {
        color *= .31;
      } else if (finish < 5.5) {
        // Satin back glass catches the violet studio light as it turns.
        float sweep = softbox(ray.x + .26*y - .18, .04, .85);
        color = vec3(.108,.095,.14) + vec3(.18,.15,.23)*sweep;
        color += vec3(.06,.046,.09)*(y+.6) + vec3(.11,.09,.16)*pow(max(0.,1.-abs(dot(N,eye))),3.);
      } else if (finish < 6.5) {
        // Concentric rings and a moving reflection under the lens cover.
        float radius = length(uv);
        color = vec3(.022,.021,.036);
        color += vec3(.16,.15,.2) * softbox(radius-.83,.007,.023);
        color += vec3(.05,.06,.12) * softbox(radius-.53,.035,.16);
        color += vec3(.08,.14,.23) * softbox(radius-.32,.023,.055);
        color += vec3(.36,.43,.65) * softbox(length(uv-vec2(.21*ray.x,-.14)),.015,.15);
        color += vec3(.31,.22,.48) * softbox(uv.x+.47*uv.y+ray.x,.015,.32);
      } else {
        color = mix(vec3(.94,.88,.79),vec3(.52,.48,.43),smoothstep(.48,.91,length(uv)));
      }
      gl_FragColor = vec4(color,1.);
    }
  `

  function buildPhone() {
    const data = []
    const rail = 0, polished = 1, black = 2, display = 3, graphite = 4
    const satin = 5, lens = 6, flash = 7
    const rear = (cx, cy) => (x,y,z,nx,ny,nz) => [-x-cx, y+cy, -z, -nx, ny, -nz]
    const side = (sign, cy) => (x,y,z,nx,ny,nz) => [sign*(36+z), y+cy, -sign*x, sign*nz, ny, -sign*nx]

    // Each profile row describes depth, inset, normal angle and finish.
    // The switches use the same rounded extrusion, turned onto the left rail.
    function solid(width, height, radius, profile, cap, position) {
      let previous
      for (const [depth, inset, angle, finish] of profile) {
        const ring = []
        const bevel = angle * Math.PI / 180
        for (let corner = 0; corner < 4; corner++) {
          const cx = (corner === 0 || corner === 3 ? 1 : -1) * (width/2 - radius)
          const cy = (corner < 2 ? 1 : -1) * (height/2 - radius)
          for (let j = 0; j <= 20; j++) {
            const a = (corner + j/20) * Math.PI / 2
            const x = cx + (radius-inset)*Math.cos(a)
            const y = cy + (radius-inset)*Math.sin(a)
            const nx = Math.cos(a)*Math.cos(bevel)
            const ny = Math.sin(a)*Math.cos(bevel)
            const nz = Math.sin(bevel)
            const vertex = position ? position(x,y,depth,nx,ny,nz) : [x,y,depth,nx,ny,nz]
            ring.push([...vertex, x*2/width, y*2/height])
          }
        }
        if (previous) {
          for (let j = 0; j < ring.length; j++) {
            const k = (j+1) % ring.length
            data.push(...previous[j], finish, ...previous[k], finish, ...ring[j], finish,
                      ...ring[j], finish, ...previous[k], finish, ...ring[k], finish)
          }
        }
        previous = ring
      }
      for (let j = 1; j < previous.length-1; j++) {
        data.push(...previous[0], cap, ...previous[j], cap, ...previous[j+1], cap)
      }
    }

    solid(72, 149, 13.1, [
      [-4.3,1.9,-90], [-4.2,1.1,-58,graphite], [-3.88,.55,-39,polished],
      [-3.46,.19,-25,polished], [-2.9,0,0,polished], [2.91,0,0,rail],
      [3.36,.1,18,polished], [3.8,.4,42,polished], [4.06,.77,61,polished],
      [4.12,1,82,graphite], [4.13,1.32,88,black], [4.38,1.74,71,graphite],
      [4.44,2.1,90,black]
    ], black)
    solid(66, 143, 10.1, [[4.5,0,90]], display)
    for (const [y,length,sign] of [[43,7.3,-1],[28,11.3,-1],[13.4,11.3,-1],[19,17,1]]) {
      solid(3.48, length, 1.74, [
        [-.05,0,0], [.12,.04,24,black], [.16,.29,54,black], [.66,.32,10,polished],
        [.92,.47,48,polished], [.97,.66,90,graphite]
      ], graphite, side(sign,y))
    }

    solid(68.2,145.2,11.2, [[4.3,0,90]], satin, rear(0,0))
    solid(39.6,40.2,10, [
      [4.27,0,8], [5.36,.1,18,graphite], [5.73,.33,47,polished], [5.9,.75,90,satin]
    ], satin, rear(-12,50.5))
    for (const [x,y] of [[-22.1,59.3],[-22.1,41.7],[-6.5,50.5]]) {
      solid(15.7,15.7,7.85, [
        [5.8,0,0], [6.24,.05,12,black], [7.95,.1,5,rail], [8.36,.31,38,polished],
        [8.45,.62,83,graphite], [8.35,.93,90,black]
      ], lens, rear(x,y))
    }
    solid(5.8,5.8,2.9, [[5.87,0,0],[6.06,.16,70,graphite]], flash, rear(-6.5,63.4))
    solid(6.6,6.6,3.3, [[5.87,0,0],[6.06,.18,60,graphite]], black, rear(-6.5,37.6))
    solid(1.65,1.65,.825, [[5.93,0,90]], black, rear(.65,41.2))
    return new Float32Array(data)
  }

  function orientation(yaw, pitch, roll) {
    const [a,b,c] = [yaw,pitch,roll].map(deg => deg*Math.PI/180)
    const [sa,sb,sc] = [a,b,c].map(Math.sin)
    const [ca,cb,cc] = [a,b,c].map(Math.cos)
    return [
      cc*ca, sc*ca, -sa,
      cc*sa*sb-sc*cb, sc*sa*sb+cc*cb, ca*sb,
      cc*sa*cb+sc*sb, sc*sa*cb-cc*sb, ca*cb
    ]
  }

  function smooth(t) {
    const u = Math.max(0, Math.min(1, t))
    return u*u*(3 - 2*u)
  }

  // Each tap adds an impulse to a damped spring. Contacts at opposite ends
  // exert opposite torques, while a central push only moves the phone back.
  const taps = []
  function deflection(now) {
    let x = 0, y = 0, depth = 0
    while (taps.length && now - taps[0].time > 1200) taps.shift()
    for (const tap of taps) {
      const age = Math.max(0, now - tap.time) / 1000
      const pulse = 1.9 * Math.exp(-6 * age) * Math.sin(13 * age)
      x += tap.x * pulse
      y += tap.y * pulse
      depth += pulse
    }
    return {yaw:11*Math.tanh(x), pitch:8*Math.tanh(y), z:-29*Math.tanh(depth)}
  }

  function pose(progress, seconds, push) {
    // Show the cameras during the rise, then ease through a half turn.
    const spin = -180 * (1-smooth((progress-.11)/.67)) + 4 * Math.sin(Math.PI * smooth((progress-.72)/.28))
    const lift = 1 - smooth((progress-.06)/.76)
    const drift = smooth((progress-.58)/.42)
    // Different periods keep the small rotations and vertical float out of sync.
    const wave = (period, phase = 0) => drift * Math.sin(seconds*2*Math.PI/period + phase)
    const basis = orientation(
      29 + 5.2*wave(6.7) + 1.25*wave(3.9,.75) + push.yaw,
      -14 - 7*lift + 3.1*wave(5.3,.9) + .65*wave(3.1) + push.pitch,
      -2.55 + 8*lift + 1.7*wave(7.6,1.9) + .55*wave(4.7)
    )
    // Rotate around the tilted handset's own vertical axis, preserving its Y basis.
    const c = Math.cos(spin*Math.PI/180), s = Math.sin(spin*Math.PI/180)
    for (let i=0; i<3; i++) {
      const x = basis[i], z = basis[6+i]
      basis[i] = c*x - s*z
      basis[6+i] = s*x + c*z
    }
    return {
      rotation:basis, spin,
      offset:[.92*wave(7.4), 3.35*wave(4.35) + .58*wave(2.85,1.1), 7*wave(6.2,.3) + push.z]
    }
  }

  // Project CSS controls onto the same plane as the WebGL display. When WebGL
  // is unavailable this transform also places the live canvas over the poster.
  function project(element, {rotation:m,offset}, zoom) {
    const x = 66/391, y = 143/847, z = 4.5
    const matrix = [
       zoom*m[0]*x, -zoom*m[1]*x, 0, -m[2]*x/1030,
      -zoom*m[3]*y,  zoom*m[4]*y, 0,  m[5]*y/1030,
      0, 0, 1, 0,
       zoom*(m[6]*z + offset[0]), -zoom*(m[7]*z + offset[1]), 0, 1-(m[8]*z+offset[2])/1030
    ]
    element.style.transform = 'matrix3d(' + matrix.join(',') + ')'
  }

  function renderer(gl, timer) {
    const program = gl.createProgram()
    const filter = gl.getExtension('OES_standard_derivatives')
      ? '#extension GL_OES_standard_derivatives : enable\n#define FILTER_REFLECTIONS\n' : ''
    for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, filter + fragmentSource]]) {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return
    gl.useProgram(program)
    const vertices = buildPhone()
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
    const stride = 9
    for (const [name, size, offset] of [['position',3,0],['normal',3,3],['surface',2,6],['material',1,8]]) {
      const location = gl.getAttribLocation(program, name)
      gl.enableVertexAttribArray(location)
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride*4, offset*4)
    }
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, timer.canvas.width, timer.canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.enable(gl.DEPTH_TEST)
    gl.enable(gl.CULL_FACE)
    const rotation = gl.getUniformLocation(program, 'rotation')
    const offset = gl.getUniformLocation(program, 'offset')
    let version = -1
    return ({rotation:matrix, offset:shift}) => {
      if (version !== timer.version) {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, timer.canvas)
        // Filter the fine tick marks and lettering as the screen turns edge-on.
        gl.generateMipmap(gl.TEXTURE_2D)
        version = timer.version
      }
      gl.uniformMatrix3fv(rotation, false, matrix)
      gl.uniform3fv(offset, shift)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES, 0, vertices.length/stride)
    }
  }

  const entrance = device.getAnimations?.().find(a => a.animationName === 'phone-in')
  const timing = entrance?.effect.getTiming()
  const neutral = {rotation:orientation(29,-14,-2.55), offset:[0,0,0]}

  function run(artwork) {
    const timer = new TimerDisplay(device.querySelector('.timer-display'), artwork, wake)
    let gl, draw, zoom, frame, tick, lastTime, seconds = 0
    let visible = cover.getBoundingClientRect().bottom > 0

    function resize() {
      const {width, height} = device.getBoundingClientRect()
      zoom = width / 107
      project(timer.element, neutral, zoom)
      if (!gl) return
      // Render at two samples per physical pixel along each axis. Keep the
      // render target bounded on very large displays and high-DPI phones.
      const scale = Math.min(2 * devicePixelRatio, 2304 / height)
      const w = 2*Math.round(width * scale/2), h = 2*Math.round(height * scale/2)
      if (canvas.width === w && canvas.height === h) return
      canvas.width = w
      canvas.height = h
      gl.viewport(0,0,w,h)
    }

    nudge.addEventListener('click', event => {
      // The browser maps the click back through the same perspective matrix
      // as the display. Keyboard activation gives the right edge a small tap.
      const x = event.detail ? 2 * event.offsetX / nudge.offsetWidth - 1 : .72
      const y = event.detail ? 2 * event.offsetY / nudge.offsetHeight - 1 : 0
      taps.push({x,y,time:performance.now()})
    })

    function paint(now) {
      const elapsed = entrance && entrance.playState !== 'idle'
        ? (entrance.currentTime - timing.delay) / timing.duration : 1
      const progress = Math.max(0, Math.min(1, elapsed))
      const animate = motion.matches
      const disabled = animate && progress < .78
      if (timer.button.disabled !== disabled) timer.button.disabled = disabled
      const nudgeDisabled = !animate || disabled
      if (nudge.disabled !== nudgeDisabled) nudge.disabled = nudgeDisabled
      if (animate) frame = requestAnimationFrame(paint)
      if (progress === 1 && now - lastTime < 15) return
      if (lastTime != null) seconds += Math.min(now - lastTime, 80) / 1000
      lastTime = now
      timer.draw(now, animate)
      if (animate) {
        const push = deflection(now)
        const transform = pose(progress, seconds, push)
        if (draw) {
          draw(transform)
          project(timer.element, transform, zoom)
        } else {
          // File previews and browsers without WebGL use two rendered views.
          const yaw = transform.spin + push.yaw + 5*Math.sin(seconds*.94)
          const pitch = push.pitch + 2*Math.sin(seconds*1.18)
          handset.style.transform = 'perspective(1200px) translateY(' + (-transform.offset[1]*zoom) +
            'px) rotateY(' + yaw + 'deg) rotateX(' + pitch + 'deg) scale(' + (1+push.z/1030) + ')'
        }
      } else if (timer.running) {
        tick = setTimeout(wake, Math.ceil(1000 * (1 - timer.elapsed(now)%1)))
      }
    }

    function wake() {
      cancelAnimationFrame(frame)
      clearTimeout(tick)
      lastTime = null
      const onScreen = visible && !document.hidden
      if (entrance && entrance.playState !== 'finished' && entrance.playState !== 'idle') {
        if (!onScreen) entrance.pause()
        else if (entrance.playState === 'paused') entrance.play()
      }
      if (onScreen) paint(performance.now())
    }

    function setMode() {
      if (motion.matches && !gl && location.protocol !== 'file:') {
        try {
          gl = canvas.getContext('webgl', { alpha:true, antialias:true, powerPreference:'low-power' })
          if (gl && !gl.isContextLost()) draw = renderer(gl, timer)
        } catch {
          draw = null
        }
      }
      resize()
      timer.lastDraw = null
      taps.length = 0
      handset.style.transform = ''
      device.classList.toggle('rendering', !!draw && motion.matches)
      device.classList.toggle('fallback', !draw && motion.matches)
      wake()
    }

    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault()
      draw = null
      setMode()
    })
    canvas.addEventListener('webglcontextrestored', () => {
      gl = null
      setMode()
    })
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting
        wake()
      })
      observer.observe(cover)
    }
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('resize', resize)
    motion.addEventListener('change', setMode)
    setMode()
    timer.element.hidden = false
  }

  async function begin() {
    device.dataset.initializing = ''
    const artwork = new Image()
    artwork.src = 'screens/dark-timer.png'
    try {
      await Promise.all([
        artwork.decode(),
        document.fonts.load('500 64px Geologica').catch(() => {})
      ])
      run(artwork)
    } catch (error) {
      console.warn('Using the English timer poster.', error)
    } finally {
      delete device.dataset.initializing
      document.documentElement.classList.remove('preparing-cover')
    }
  }
  begin()
})()
