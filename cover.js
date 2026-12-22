// The cover uses a millimetre-scale handset. Only the entrance needs a live
// renderer. The still is the same model at its final pose.
(() => {
  const device = document.querySelector('.device')
  const canvas = device.querySelector('canvas')
  const motion = matchMedia('(prefers-reduced-motion: no-preference)')
  if (!motion.matches || location.protocol === 'file:' || !device.getAnimations) return

  const vertexSource = `
    attribute vec3 position;
    attribute vec3 normal;
    attribute float material;
    uniform mat3 rotation;
    varying vec3 local, point, n;
    varying float finish;
    void main() {
      local = position;
      point = rotation * position;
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
        vec2 uv = vec2(.5 + local.x / 66., .5 - local.y / 143.);
        color = texture2D(screen, uv).rgb;
        float glass = .033 * smoothstep(.06,.98,uv.y + .32 - uv.x);
        color = color * .982 + vec3(glass);
      } else {
        color *= .31;
      }
      gl_FragColor = vec4(color,1.);
    }
  `

  function buildPhone() {
    const data = []
    const rail = 0, polished = 1, black = 2, display = 3, graphite = 4

    // Each profile row describes depth, inset, normal angle and finish.
    // The switches use the same rounded extrusion, turned onto the left rail.
    function solid(width, height, radius, profile, cap, sideY) {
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
            ring.push(sideY === undefined
              ? [x,y,depth,nx,ny,nz]
              : [-36-depth,y+sideY,x,-nz,ny,nx])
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
    for (const [y,length] of [[43,7.3],[28,11.3],[13.4,11.3]]) {
      solid(3.48, length, 1.74, [
        [-.05,0,0], [.12,.04,24,black], [.16,.29,54,black], [.66,.32,10,polished],
        [.92,.47,48,polished], [.97,.66,90,graphite]
      ], graphite, y)
    }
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

  // Localized cover UI. The dial, status bar and controls use the same
  // artwork as the dark timer in the gallery.
  function displayTexture(timer) {
    const face = document.createElement('canvas')
    face.width = 782
    face.height = 1694
    const ctx = face.getContext('2d')
    ctx.scale(2, 2)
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
    for (const [name, size, offset] of [['position',3,0],['normal',3,3],['material',1,6]]) {
      const location = gl.getAttribLocation(program, name)
      gl.enableVertexAttribArray(location)
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, 28, offset*4)
    }
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, displayTexture(timer))
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.viewport(0,0,canvas.width,canvas.height)
    gl.enable(gl.DEPTH_TEST)
    const rotation = gl.getUniformLocation(program, 'rotation')
    return progress => {
      const turn = Math.pow(1-progress, 3)
      // Keep the entire tilted rim inside the 107 mm camera width.
      const pose = orientation(29+34*turn, -14-12*turn, -2.55+8*turn)
      gl.uniformMatrix3fv(rotation, false, pose)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES, 0, vertices.length/7)
    }
  }

  const entrance = device.getAnimations()[0]
  if (!entrance || entrance.currentTime > entrance.effect.getTiming().delay) return
  const still = device.querySelector('img')
  const transitions = [entrance, ...document.querySelector('.activity').getAnimations(),
    ...document.querySelector('.cover h1').getAnimations({ subtree:true })]
  // Keep the first frame below the fold while the GPU and texture warm up.
  // The navigation remains usable even on a slow connection.
  transitions.forEach(animation => {
    animation.pause()
    animation.currentTime = 0
  })
  let started = false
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
    if (started || !motion.matches) return
    const density = Math.min(8, Math.ceil(device.offsetHeight * devicePixelRatio * 1.2 / 186))
    canvas.width = 107 * density
    canvas.height = 186 * density
    const gl = canvas.getContext('webgl', { alpha:true, antialias:true, powerPreference:'low-power' })
    if (!gl) return
    const draw = renderer(gl, timer)
    if (!draw) return
    const { delay, duration } = entrance.effect.getTiming()
    function finish() {
      device.classList.remove('rendering')
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
    function animate() {
      const t = Math.max(0, Math.min(1, (entrance.currentTime - delay) / duration))
      if (!motion.matches || entrance.playState === 'idle' || gl.isContextLost()) {
        device.classList.remove('rendering')
        return
      }
      draw(t)
      device.classList.add('rendering')
      if (t < 1) requestAnimationFrame(animate)
      else still.decode().then(finish, () => {})
    }
    animate()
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
