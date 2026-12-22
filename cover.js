// Millimetre-scale handset. The poster shows the neutral pose of its idle motion.
(() => {
  const device = document.querySelector('.device')
  const canvas = device.querySelector('canvas')
  const motion = matchMedia('(prefers-reduced-motion: no-preference)')
  if (!motion.matches || location.protocol === 'file:' || !device.getAnimations) return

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
      return 1.0 - smoothstep(size, size + edge, abs(offset));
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
        color *= .94;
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

  function pose(progress, seconds) {
    // Let the rim clear the bottom of the viewport before accelerating.
    const u = Math.max(0, (progress - .1) / .9)
    const spin = -360 * (1-u)**3 * (1+3*u) + 6 * Math.sin(Math.PI * smooth((progress-.7)/.3))
    const lift = 1 - smooth((progress-.06)/.76)
    const drift = smooth((progress-.58)/.42)
    // Different periods keep the small rotations and vertical float out of sync.
    const wave = (period, phase = 0) => drift * Math.sin(seconds*2*Math.PI/period + phase)
    const basis = orientation(
      29 + 5.2*wave(6.7) + 1.25*wave(3.9,.75),
      -14 - 7*lift + 3.1*wave(5.3,.9) + .65*wave(3.1),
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
      rotation:basis,
      offset:[.92*wave(7.4), 3.35*wave(4.35) + .58*wave(2.85,1.1), 7*wave(6.2,.3)]
    }
  }

  // Localized cover UI. The dial, status bar and controls use the same
  // artwork as the dark timer in the gallery.
  function displayTexture(timer) {
    const face = document.createElement('canvas')
    // Power-of-two dimensions allow mipmaps on WebGL 1 during the spin.
    face.width = 1024
    face.height = 2048
    const ctx = face.getContext('2d')
    ctx.scale(face.width / 391, face.height / 847)
    const slice = (y, height) => ctx.drawImage(timer, 0,y,391,height, 0,y,391,height)
    ctx.fillStyle = '#1b1b1b'
    ctx.fillRect(0,0,391,847)
    slice(0, 76)
    slice(162, 685)
    ctx.fillStyle = '#242424'
    ctx.fillRect(100,190,147,25)
    ctx.fillRect(171,628,57,32)
    ctx.fillRect(38,784,316,15)
    ctx.textAlign = 'center'
    function label(value, x, y, font, color = '#fff') {
      ctx.font = font
      ctx.fillStyle = color
      ctx.fillText(value, x, y)
    }
    label('Проект в работе!', 196, 128, 'bold 23px Arial', '#958efe')
    label('Среда, 12 ноября', 196, 150, '16px Arial')
    label('SaaS анимация', 175, 209, '16px Arial')
    label('Стоп', 196, 651, 'bold 16px Arial', '#cbc7ff')
    const tabs = ['Главная','Проекты','Чаты','Финансы','Профиль']
    tabs.forEach((value,i) =>
      label(value, 62+i*67, 795, 'bold 10px Arial', i === 0 ? '#fff' : '#666'))
    return face
  }

  function renderer(gl, timer) {
    const program = gl.createProgram()
    for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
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
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, displayTexture(timer))
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.enable(gl.DEPTH_TEST)
    const rotation = gl.getUniformLocation(program, 'rotation')
    const offset = gl.getUniformLocation(program, 'offset')
    return ({rotation:matrix, offset:shift}) => {
      gl.uniformMatrix3fv(rotation, false, matrix)
      gl.uniform3fv(offset, shift)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES, 0, vertices.length/stride)
    }
  }

  const entrance = device.getAnimations()[0]
  if (!entrance) return
  const { delay, duration } = entrance.effect.getTiming()
  const still = device.querySelector('img')
  const transitions = [entrance, ...document.querySelector('.cover-wave').getAnimations(),
    ...document.querySelector('.cover h1').getAnimations({ subtree:true })]
  // Keep the first frame below the fold while the GPU and texture warm up.
  // The navigation remains usable even on a slow connection.
  let started = entrance.currentTime > delay
  if (!started) transitions.forEach(animation => {
    animation.pause()
    animation.currentTime = 0
  })
  function start() {
    if (started) return
    started = true
    if (motion.matches) transitions.forEach(animation => {
      if (animation.playState !== 'idle') animation.play()
    })
  }
  const timeout = setTimeout(start, 1100)

  async function prepare() {
    const timer = new Image()
    timer.src = 'screens/dark-timer.png'
    await timer.decode()
    // A cached CSS file can start before the script or the timer texture arrives.
    // In that case join the float after the CSS rise instead of replaying it.
    const late = started
    if (late) await entrance.finished
    if (!motion.matches) return
    const gl = canvas.getContext('webgl', { alpha:true, antialias:true, powerPreference:'low-power' })
    if (!gl) return
    function resize() {
      const density = Math.min(8, Math.ceil(device.offsetHeight * devicePixelRatio * 1.3 / 186))
      if (canvas.width === 107*density) return
      canvas.width = 107 * density
      canvas.height = 186 * density
      gl.viewport(0,0,canvas.width,canvas.height)
    }
    resize()
    const draw = renderer(gl, timer)
    if (!draw) return
    let visible = true, frame, lastTime, seconds = 0
    function animate(now) {
      const progress = Math.max(0, Math.min(1, (entrance.currentTime - delay) / duration))
      frame = requestAnimationFrame(animate)
      // Cap the continuous render on high-refresh screens. Pause the idle
      // clock outside the viewport so the phone never jumps on return.
      if (progress === 1 && now - lastTime < 15) return
      if (lastTime != null) seconds += Math.min(now - lastTime, 80) / 1000
      lastTime = now
      draw(pose(progress, seconds))
    }
    function update() {
      cancelAnimationFrame(frame)
      lastTime = null
      if (visible && !document.hidden) frame = requestAnimationFrame(animate)
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      update()
    })
    function stop() {
      observer.disconnect()
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', update)
      window.removeEventListener('resize', resize)
      motion.removeEventListener('change', stop)
      canvas.removeEventListener('webglcontextlost', stop)
      device.classList.remove('rendering')
      if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
    observer.observe(device.closest('.cover'))
    document.addEventListener('visibilitychange', update)
    window.addEventListener('resize', resize)
    motion.addEventListener('change', stop)
    canvas.addEventListener('webglcontextlost', stop)
    draw(pose(late ? 1 : 0, 0))
    device.classList.add('rendering')
    update()
    return true
  }
  async function begin() {
    try {
      const ready = await prepare().catch(() => false)
      if (!ready) await still.decode().catch(() => {})
    } finally {
      clearTimeout(timeout)
      start()
    }
  }
  begin()
})()
