// Opens the shutter once the shop has drawn its page (shop.jsx calls window.shopReady).
(function () {
  var boot = document.getElementById('boot')
  var root = document.documentElement
  root.classList.add('booting')
  var WORDS = {
    en: ['Opening the shop…', 'Still opening. The connection is slow.', "The shop isn't opening. Check your internet and try again.", 'Try again'],
    hi: ['दुकान खुल रही है…', 'अभी खुल रही है। इंटरनेट धीमा है।', 'दुकान नहीं खुल पाई। इंटरनेट जाँचें और फिर कोशिश करें।', 'फिर कोशिश करें'],
    mr: ['दुकान उघडत आहे…', 'अजून उघडत आहे. इंटरनेट हळू आहे.', 'दुकान उघडले नाही. इंटरनेट तपासा आणि पुन्हा प्रयत्न करा.', 'पुन्हा प्रयत्न करा'],
  }
  var lang = 'en', again = false
  try {
    lang = localStorage.getItem('shop.lang') || 'en'
    again = sessionStorage.getItem('shop.shutter') === '1' // opened once this visit: open quickly
    sessionStorage.setItem('shop.shutter', '1')
  } catch (e) {}
  var words = WORDS[lang] || WORDS.en
  var text = document.getElementById('boot-text')
  var retry = document.getElementById('boot-retry')
  text.textContent = words[0]
  retry.textContent = words[3]
  retry.onclick = function () { location.reload() }
  var slow = setTimeout(function () { text.textContent = words[1] }, 8000)
  var stuck = setTimeout(function () { text.textContent = words[2]; retry.hidden = false }, 25000)

  var started = performance.now()
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  var opening = false, finished = false
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms) }) }
  var frame = function () { return new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(r) }) }) }

  function finish() {
    if (finished) return
    finished = true
    boot.classList.add('gone')
    setTimeout(function () { boot.remove(); root.classList.remove('booting') }, 230)
  }
  // A tap or key once it's opening skips straight to the shop.
  boot.addEventListener('click', function (e) { if (opening && e.target !== retry) finish() })
  addEventListener('keydown', function () { if (opening) finish() })

  window.shopReady = async function () {
    if (opening) return
    opening = true
    clearTimeout(slow); clearTimeout(stuck)
    await frame() // the page is drawn underneath
    if (document.fonts) await Promise.race([document.fonts.ready, wait(1500)]) // the sign's lettering sets its size
    await wait(Math.max(0, (again ? 0 : 700) - (performance.now() - started))) // never just a flash
    if (finished) return
    if (reduce) return finish()

    // On the front page the shutter stops at the striped band under the sign; elsewhere it rolls up behind the header.
    var height = innerHeight
    var band = document.querySelector('.sign .shutter')
    var header = document.querySelector('.header')
    var b = band && band.getBoundingClientRect()
    // The band must end on screen to rest on it (phones: it runs past the bottom, so roll right up instead).
  var onBand = b && b.top >= 0 && b.bottom <= height - 24
    // The line the shutter disappears behind: the bottom of the sign board if it's on screen, else the header.
  var top = Math.max(0, Math.round(b && b.top > 0 && b.top < height ? b.top : header ? header.getBoundingClientRect().bottom : 0))
    var stop = onBand ? Math.round(b.bottom) : top
    boot.style.setProperty('--top', top + 'px')
    boot.style.setProperty('--lift', (stop - height) + 'px')
    boot.style.setProperty('--rise', again ? '0.55s' : '1.1s')

    boot.classList.add('ready') // the sign board appears above the closed shutter
    await wait(again ? 120 : 320)
    if (finished) return
    boot.classList.add('unlock') // the padlock clicks open and drops away
    await wait(again ? 120 : 420)
    if (finished) return
    boot.classList.add('rise')
    await wait(again ? 560 : 1120)
    finish() // the live band underneath takes over
  }
})()
