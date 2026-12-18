import {
  CanvasTexture, CatmullRomCurve3, Color, DirectionalLight, Group, HemisphereLight, LatheGeometry, MathUtils, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, NeutralToneMapping, PerspectiveCamera, PlaneGeometry, PMREMGenerator, RepeatWrapping, Scene, SRGBColorSpace, TubeGeometry,
  Vector2, Vector3, WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

// The same colours as the mug's picture, public/samples/mug.svg.
const GLAZE = '#3a72a8'
const RIM = '#e9eef2'

const START = -0.55 // radians: the handle begins at the right, a little towards the viewer
const TURN = Math.PI * 0.9 // how far it turns while the banner scrolls away

/**
 * Draws a stoneware mug on the canvas. It turns as the page scrolls, and draws only when something changed,
 * so it costs nothing while the page is still. Returns a function that cleans up.
 */
export function showMug(canvas, { onReady, onLost }) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)) // more is invisible, and slow on phones
  renderer.toneMapping = NeutralToneMapping // keeps the product's own colours

  const scene = new Scene()
  const room = new RoomEnvironment()
  const pmrem = new PMREMGenerator(renderer)
  const reflections = pmrem.fromScene(room, 0.04)
  scene.environment = reflections.texture
  scene.environmentIntensity = 0.4
  room.dispose()
  pmrem.dispose()
  const sun = new DirectionalLight('#fff4de', 1.9)
  sun.position.set(-3, 4, 4)
  scene.add(sun, new HemisphereLight('#ffffff', '#e8c976', 0.6))

  const mug = buildMug()
  scene.add(mug, buildShadow())
  const camera = new PerspectiveCamera(26, 1, 0.1, 30)
  camera.position.set(0, 2.15, 6.6)
  camera.lookAt(0, -0.06, 0)

  const still = window.matchMedia('(prefers-reduced-motion: reduce)')
  let angle = null
  let frame = 0

  function target() {
    if (still.matches) return START
    const box = canvas.getBoundingClientRect()
    const end = box.bottom + window.scrollY // scrolled this far, the mug has left the screen
    return START + TURN * MathUtils.clamp(window.scrollY / end, 0, 1)
  }

  function draw() {
    frame = 0
    const goal = target()
    // Ease towards the goal, so a mouse wheel's jumps become a smooth turn.
    angle = angle === null || Math.abs(goal - angle) < 0.002 ? goal : angle + (goal - angle) * 0.12
    mug.rotation.y = angle
    renderer.render(scene, camera)
    if (angle !== goal) wake()
  }
  function wake() {
    if (!frame) frame = requestAnimationFrame(draw)
  }

  const resizing = new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = canvas
    if (!width || !height) return
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    wake()
  })
  resizing.observe(canvas)

  // Only listen to scrolling while the mug is on screen.
  const watching = new IntersectionObserver(([entry]) => {
    window.removeEventListener('scroll', wake)
    if (entry.isIntersecting) {
      window.addEventListener('scroll', wake, { passive: true })
      wake()
    }
  })
  watching.observe(canvas)
  still.addEventListener('change', wake)
  canvas.addEventListener('webglcontextlost', onLost)
  requestAnimationFrame(() => requestAnimationFrame(onReady))

  return () => {
    cancelAnimationFrame(frame)
    resizing.disconnect()
    watching.disconnect()
    window.removeEventListener('scroll', wake)
    still.removeEventListener('change', wake)
    canvas.removeEventListener('webglcontextlost', onLost)
    scene.traverse((part) => {
      part.geometry?.dispose()
      part.material?.map?.dispose()
      part.material?.dispose()
    })
    reflections.dispose()
    renderer.dispose()
  }
}

function buildMug() {
  const mug = new Group()
  const points = (list) => list.map(([x, y]) => new Vector2(x, y))

  // Half of the outline, spun around the middle. Outside: from the foot up to the lip.
  const corner = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 8) * (Math.PI / 2)
    return [0.55 + 0.25 * Math.sin(a), -0.7 - 0.25 * Math.cos(a)]
  })
  const outside = [[0, -0.95], ...corner]
  for (let y = -0.55; y < 0.9; y += 0.15) outside.push([0.8, y])
  const geometry = new LatheGeometry(points(outside), 64)
  // Lay the picture over the outside by height, so the glaze line sits where it is painted.
  const { position, uv } = geometry.attributes
  for (let i = 0; i < position.count; i++) uv.setY(i, (position.getY(i) + 0.95) / 1.9)
  mug.add(new Mesh(geometry, new MeshStandardMaterial({ map: paintGlaze(), roughness: 0.34 })))

  const inside = [[0.8, 0.8], [0.8, 0.9], [0.785, 0.935], [0.755, 0.95], [0.725, 0.935], [0.71, 0.9], [0.7, -0.6], [0.6, -0.78], [0.45, -0.83], [0, -0.83]]
  mug.add(new Mesh(new LatheGeometry(points(inside), 64), new MeshStandardMaterial({ color: RIM, roughness: 0.38 })))

  const path = new CatmullRomCurve3([[0.74, 0.5], [0.98, 0.53], [1.25, 0.38], [1.34, 0.03], [1.22, -0.34], [0.96, -0.5], [0.74, -0.46]].map(([x, y]) => new Vector3(x, y, 0)))
  const handle = new Mesh(new TubeGeometry(path, 48, 0.1, 14), new MeshStandardMaterial({ color: GLAZE, roughness: 0.34 }))
  handle.scale.z = 1.35 // flat and wide, like a real one
  mug.add(handle)
  return mug
}

/** The blue glaze with its pale band and the fine specks of stoneware. Painted here, so there is no file to download. */
function paintGlaze() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const paint = canvas.getContext('2d')
  paint.fillStyle = RIM
  paint.fillRect(0, 0, 1024, 512)
  paint.fillStyle = GLAZE
  paint.beginPath()
  paint.moveTo(0, 512)
  for (let x = 0; x <= 1024; x += 8) {
    const a = (x / 1024) * Math.PI * 2 // whole waves, so both ends meet
    paint.lineTo(x, 152 + Math.sin(a * 2) * 4 + Math.sin(a * 5 + 1) * 3)
  }
  paint.lineTo(1024, 512)
  paint.fill()

  let seed = 7 // the same specks every time
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 900; i++) {
    paint.fillStyle = `rgb(24 36 48 / ${0.12 + random() * 0.4})`
    paint.beginPath()
    paint.ellipse(random() * 1024, random() * 512, 0.6 + random() * 1.1, 0.6 + random() * 1.3, 0, 0, Math.PI * 2)
    paint.fill()
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = RepeatWrapping
  texture.anisotropy = 4
  return texture
}

/** A soft painted shadow: far cheaper than calculating a real one. */
function buildShadow() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const paint = canvas.getContext('2d')
  const fade = paint.createRadialGradient(64, 64, 14, 64, 64, 64)
  const { r, g, b } = new Color('#5c4300')
  const rgb = [r, g, b].map((n) => Math.round(n * 255)).join(' ')
  fade.addColorStop(0, `rgb(${rgb} / 0.6)`)
  fade.addColorStop(0.5, `rgb(${rgb} / 0.2)`)
  fade.addColorStop(1, `rgb(${rgb} / 0)`)
  paint.fillStyle = fade
  paint.fillRect(0, 0, 128, 128)
  const shadow = new Mesh(new PlaneGeometry(3, 3), new MeshBasicMaterial({ map: new CanvasTexture(canvas), transparent: true, depthWrite: false }))
  shadow.rotation.x = -Math.PI / 2
  shadow.position.set(0.12, -0.955, 0)
  return shadow
}
