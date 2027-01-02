/* Embedded/IoT studio: parts library, pin-to-pin wiring, Arduino sketch and serial monitor. */
(function () {
  const $ = s => document.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const range = (p, from, to) => Array.from({ length: to - from + 1 }, (_, i) => p + (from + i));
  const BOARDS = {
    uno: { name: 'Arduino UNO', color: '#0f6f8c', power: ['5V', '3V3', 'GND', 'GND2'], left: ['5V', '3V3', 'GND', 'GND2', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5'], right: range('D', 2, 13), num: l => l[0] === 'D' ? +l.slice(1) : l[0] === 'A' ? 14 + +l.slice(1) : null, sda: 'A4', scl: 'A5', analog: [14, 15, 16, 17, 18, 19], led: 13, adc: 1023, isAnalog: l => l[0] === 'A' },
    esp32: { name: 'ESP32 DevKit', color: '#27313a', power: ['5V', '3V3', 'GND', 'GND2'], left: ['3V3', '5V', 'GND', 'GND2', 'GPIO32', 'GPIO33', 'GPIO34', 'GPIO35', 'GPIO25', 'GPIO26'], right: ['GPIO2', 'GPIO4', 'GPIO5', 'GPIO12', 'GPIO13', 'GPIO14', 'GPIO15', 'GPIO18', 'GPIO19', 'GPIO21', 'GPIO22', 'GPIO23'], num: l => l.startsWith('GPIO') ? +l.slice(4) : null, sda: 'GPIO21', scl: 'GPIO22', analog: [32, 33, 34, 35, 25, 26], led: 2, adc: 4095, isAnalog: l => /GPIO(3[2-5])/.test(l) },
    pico: { name: 'Raspberry Pi Pico', color: '#17694a', power: ['5V', '3V3', 'GND', 'GND2'], left: ['5V', '3V3', 'GND', 'GND2', ...range('GP', 0, 7)], right: [...range('GP', 8, 15), 'GP16', 'GP26', 'GP27', 'GP28'], num: l => l.startsWith('GP') ? +l.slice(2) : null, sda: 'GP4', scl: 'GP5', analog: [26, 27, 28, 26, 27, 28], led: 25, adc: 1023, isAnalog: l => /GP2[678]/.test(l) }
  };
  /* kind: how the simulator treats the part. */
  const P = (name, pins, kind, extra = {}) => ({ name, pins, kind, ...extra });
  const LIB = {
    led: P('LED + resistor', ['IN', 'GND'], 'led'),
    button: P('Push button', ['OUT', 'GND'], 'button'),
    pot: P('Potentiometer', ['VCC', 'GND', 'OUT'], 'analog', { min: 0, max: 100, val: 50, unit: '%' }),
    buzzer: P('Buzzer', ['IN', 'GND'], 'buzzer'),
    servo: P('Servo motor', ['VCC', 'GND', 'SIG'], 'servo'),
    relay: P('Relay module', ['VCC', 'GND', 'IN'], 'relay'),
    lcd: P('16×2 LCD (I2C)', ['VCC', 'GND', 'SDA', 'SCL'], 'lcd'),
    oled: P('OLED 128×64 (I2C)', ['VCC', 'GND', 'SDA', 'SCL'], 'oled'),
    dht: P('DHT22 temp/humidity', ['VCC', 'GND', 'DATA'], 'dht', { min: -10, max: 60, val: 27, unit: '°C' }),
    sonar: P('HC-SR04 distance', ['VCC', 'GND', 'TRIG', 'ECHO'], 'sonar', { min: 2, max: 400, val: 60, unit: 'cm' }),
    ldr: P('LDR light sensor', ['VCC', 'GND', 'AO'], 'analog', { min: 0, max: 100, val: 60, unit: '%' }),
    soil: P('Soil moisture', ['VCC', 'GND', 'AO'], 'analog', { min: 0, max: 100, val: 38, unit: '%' }),
    gas: P('MQ-2 gas sensor', ['VCC', 'GND', 'AO'], 'analog', { min: 0, max: 100, val: 30, unit: '%' }),
    rain: P('Rain sensor', ['VCC', 'GND', 'AO'], 'analog', { min: 0, max: 100, val: 45, unit: '%' }),
    water: P('Water level', ['VCC', 'GND', 'AO'], 'analog', { min: 0, max: 100, val: 62, unit: '%' }),
    sound: P('Sound sensor', ['VCC', 'GND', 'AO'], 'analog', { min: 0, max: 100, val: 40, unit: '%' }),
    lm35: P('LM35 temperature', ['VCC', 'GND', 'AO'], 'analog', { min: 0, max: 100, val: 28, unit: '%' }),
    pir: P('PIR motion sensor', ['VCC', 'GND', 'OUT'], 'digital'),
    ir: P('IR obstacle sensor', ['VCC', 'GND', 'OUT'], 'digital'),
    hall: P('Hall sensor', ['VCC', 'GND', 'OUT'], 'digital')
  };
  const H = 'void setup() {\n  Serial.begin(9600);\n';
  /* examples: [title, board, parts [key,x,y], wires [partIndex,pin,boardPin], code] */
  const EXAMPLES = {
    blink: ['Blink an LED', 'uno', [['led', 700, 130]], [[0, 'IN', 'D13'], [0, 'GND', 'GND']], 'void setup() {\n  pinMode(13, OUTPUT);\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  digitalWrite(13, HIGH);\n  Serial.println("LED on");\n  delay(700);\n  digitalWrite(13, LOW);\n  Serial.println("LED off");\n  delay(700);\n}\n'],
    button: ['Button controls an LED', 'uno', [['button', 150, 140], ['led', 700, 130]], [[0, 'OUT', 'D2'], [0, 'GND', 'GND'], [1, 'IN', 'D13'], [1, 'GND', 'GND2']], 'void setup() {\n  pinMode(2, INPUT_PULLUP);\n  pinMode(13, OUTPUT);\n}\n\nvoid loop() {\n  int pressed = digitalRead(2) == LOW;\n  digitalWrite(13, pressed);\n  delay(20);\n}\n'],
    dimmer: ['Potentiometer dimmer', 'uno', [['pot', 140, 200], ['led', 720, 170]], [[0, 'VCC', '5V'], [0, 'GND', 'GND'], [0, 'OUT', 'A0'], [1, 'IN', 'D9'], [1, 'GND', 'GND2']], H + '  pinMode(9, OUTPUT);\n}\n\nvoid loop() {\n  int knob = analogRead(A0);\n  int brightness = map(knob, 0, 1023, 0, 255);\n  analogWrite(9, brightness);\n  Serial.println(brightness);\n  delay(200);\n}\n'],
    weather: ['Temperature on an LCD', 'uno', [['dht', 140, 150], ['lcd', 720, 190]], [[0, 'VCC', '5V'], [0, 'GND', 'GND'], [0, 'DATA', 'D2'], [1, 'VCC', '5V'], [1, 'GND', 'GND2'], [1, 'SDA', 'A4'], [1, 'SCL', 'A5']], '#include <DHT.h>\n#include <LiquidCrystal_I2C.h>\n\nDHT dht(2, DHT22);\nLiquidCrystal_I2C lcd(0x27, 16, 2);\n\n' + H + '  dht.begin();\n  lcd.init();\n  lcd.backlight();\n}\n\nvoid loop() {\n  float t = dht.readTemperature();\n  float h = dht.readHumidity();\n  lcd.clear();\n  lcd.setCursor(0, 0);\n  lcd.print("Temp: ");\n  lcd.print(t);\n  lcd.setCursor(0, 1);\n  lcd.print("Humidity: ");\n  lcd.print(h);\n  Serial.println(t);\n  delay(1000);\n}\n'],
    parking: ['Parking distance alarm', 'uno', [['sonar', 150, 130], ['buzzer', 720, 120], ['led', 720, 300]], [[0, 'VCC', '5V'], [0, 'GND', 'GND'], [0, 'TRIG', 'D9'], [0, 'ECHO', 'D10'], [1, 'IN', 'D6'], [1, 'GND', 'GND2'], [2, 'IN', 'D13'], [2, 'GND', 'GND2']], H + '  pinMode(9, OUTPUT);\n  pinMode(10, INPUT);\n  pinMode(6, OUTPUT);\n  pinMode(13, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(9, HIGH);\n  delayMicroseconds(10);\n  digitalWrite(9, LOW);\n  long us = pulseIn(10, HIGH);\n  int cm = us / 58;\n  Serial.print("Distance: ");\n  Serial.println(cm);\n  if (cm < 30) {\n    tone(6, 1000);\n    digitalWrite(13, HIGH);\n  } else {\n    noTone(6);\n    digitalWrite(13, LOW);\n  }\n  delay(250);\n}\n'],
    servo: ['Servo sweep on ESP32', 'esp32', [['servo', 730, 180]], [[0, 'VCC', '5V'], [0, 'GND', 'GND'], [0, 'SIG', 'GPIO18']], '#include <Servo.h>\n\nServo arm;\n\nvoid setup() {\n  arm.attach(18);\n}\n\nvoid loop() {\n  for (int a = 0; a <= 180; a += 10) {\n    arm.write(a);\n    delay(80);\n  }\n  for (int a = 180; a >= 0; a -= 10) {\n    arm.write(a);\n    delay(80);\n  }\n}\n'],
    oled: ['Soil monitor with OLED on ESP32', 'esp32', [['soil', 140, 160], ['oled', 730, 200]], [[0, 'VCC', '3V3'], [0, 'GND', 'GND'], [0, 'AO', 'GPIO34'], [1, 'VCC', '3V3'], [1, 'GND', 'GND2'], [1, 'SDA', 'GPIO21'], [1, 'SCL', 'GPIO22']], '#include <Adafruit_SSD1306.h>\n\nAdafruit_SSD1306 display(128, 64, &Wire, -1);\n\nvoid setup() {\n  display.begin(SSD1306_SWITCHCAPVCC, 0x3C);\n}\n\nvoid loop() {\n  int moisture = map(analogRead(34), 0, 4095, 0, 100);\n  display.clearDisplay();\n  display.setCursor(0, 0);\n  display.println("Soil moisture");\n  display.print(moisture);\n  display.println(" %");\n  if (moisture < 30) display.println("Water the plant");\n  display.display();\n  delay(500);\n}\n']
  };
  const BLANK = H + '}\n\nvoid loop() {\n  delay(500);\n}\n';
  let st, example = 'blink', sel = null, pending = null, sim = null, timer = null, embedded = false, drag = null, serial = '', hist = {};
  function load(k) {
    stop(); example = k; sel = pending = null; serial = '';
    const e = EXAMPLES[k];
    if (!e) { st = { board: st?.board || 'uno', parts: [], wires: [], code: BLANK, next: 1 }; return }
    st = { board: e[1], parts: e[2].map(([key, x, y], i) => part(i + 1, key, x, y)), wires: e[3].map(([i, pin, b]) => ({ p: i + 1, pin, b })), code: e[4], next: e[2].length + 1 };
  }
  function part(id, key, x, y) { return { id, key, x, y, val: LIB[key].val ?? 0 } }
  let saveTimer = null;
  const save = () => {
    try { localStorage.setItem('wl-iot', JSON.stringify(st)) } catch (e) { }
    if (window.wlApi?.state?.user) {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => { window.wlApi.put('/api/projects/iot/default', { data: st }).catch(() => { }) }, 500);
    }
  };
  async function hydrateFromServer() {
    if (!window.wlApi?.state?.user) return;
    try {
      const res = await window.wlApi.get('/api/projects?kind=iot');
      const s = res.projects?.find(p => p.name === 'default')?.data || res.projects?.[0]?.data;
      if (s && BOARDS[s.board] && Array.isArray(s.parts) && s.parts.every(p => LIB[p.key]) && typeof s.code === 'string') {
        st = s; example = ''; if ($('#iot-svg')) show();
      }
    } catch (e) { }
  }
  try { const s = JSON.parse(localStorage.getItem('wl-iot')); if (s && BOARDS[s.board] && s.parts.every(p => LIB[p.key]) && typeof s.code === 'string') { st = s; example = '' } } catch (e) { }
  if (!st) load('blink');
  window.wlApi?.ready.then(hydrateFromServer);

  /* ---------- electrical checks ---------- */
  const wireOf = (p, pin) => st.wires.find(w => w.p === p.id && w.pin === pin);
  const label = b => b === 'GND2' ? 'GND' : b;
  function problem(p) {
    const B = BOARDS[st.board];
    for (const pin of LIB[p.key].pins) {
      const w = wireOf(p, pin);
      if (!w) return 'connect ' + pin;
      if (pin === 'VCC' && !['5V', '3V3'].includes(w.b)) return 'VCC must go to 5V or 3V3';
      if (pin === 'GND' && !w.b.startsWith('GND')) return 'GND must go to GND';
      if (pin !== 'VCC' && pin !== 'GND' && B.num(w.b) === null) return pin + ' must go to a signal pin';
      if (pin === 'SDA' && w.b !== B.sda) return 'SDA must go to ' + B.sda;
      if (pin === 'SCL' && w.b !== B.scl) return 'SCL must go to ' + B.scl;
      if (pin === 'AO' || (p.key === 'pot' && pin === 'OUT')) if (!B.isAnalog(w.b)) return pin + ' needs an analog pin';
    }
    return '';
  }
  const signalPin = p => LIB[p.key].pins.find(n => n !== 'VCC' && n !== 'GND');
  const numOf = (p, pin = signalPin(p)) => { const w = wireOf(p, pin); return w ? BOARDS[st.board].num(w.b) : null };
  const working = (kind, num, pin) => st.parts.filter(p => LIB[p.key].kind === kind && !problem(p) && (num === undefined || numOf(p, pin) === num));

  /* ---------- the board seen by the sketch ---------- */
  function makeHost() {
    const B = BOARDS[st.board], mode = {}, out = {}, tones = {}, state = {};
    const io = n => { if (!Number.isInteger(n) || n < 0 || n > 48) throw Error('Pin ' + n + ' does not exist on this board.') };
    const screen = (kind) => {
      const s = { rows: [''], r: 0, c: 0 }; return {
        s,
        put(t) { String(t).split('\n').forEach((piece, i) => { if (i) { s.r++; s.c = 0 } const row = (s.rows[s.r] || '').padEnd(s.c); s.rows[s.r] = (row.slice(0, s.c) + piece + row.slice(s.c + piece.length)).slice(0, 21); s.c += piece.length }); s.rows.length = Math.min(s.rows.length, 8) },
        clear() { s.rows = ['']; s.r = s.c = 0 }, at(c, r) { s.c = c; s.r = Math.max(0, Math.min(7, r)) }
      }
    };
    const show = (kind, scr) => working(kind).forEach(p => state[p.id] = { rows: [...scr.s.rows] });
    const fmt = v => typeof v === 'number' && !Number.isInteger(v) ? v.toFixed(2) : String(v);
    return {
      mode, out, tones, state, led: B.led, analog: B.analog,
      print(t) { serial = (serial + t).slice(-3000) },
      call(name, a) {
        switch (name) {
          case 'pinMode': io(a[0]); mode[a[0]] = a[1]; return 0;
          case 'digitalWrite': io(a[0]); out[a[0]] = a[1] ? 255 : 0; return 0;
          case 'analogWrite': io(a[0]); out[a[0]] = Math.max(0, Math.min(255, a[1])); return 0;
          case 'digitalRead': {
            io(a[0]); if (mode[a[0]] === 1) return out[a[0]] ? 1 : 0;
            const b = working('button', a[0])[0]; if (b) return b.down ? 0 : mode[a[0]] === 2 ? 1 : 0;
            const d = working('digital', a[0])[0]; if (d) return d.val ? 1 : 0;
            return mode[a[0]] === 2 ? 1 : 0;
          }
          case 'analogRead': { const n = a[0], s = working('analog', n)[0]; return s ? Math.round(s.val / 100 * B.adc) : 0 }
          case 'pulseIn': { const s = working('sonar', a[0], 'ECHO')[0]; return s ? Math.round(s.val * 58) : 0 }
          case 'tone': io(a[0]); tones[a[0]] = a[1]; return 0;
          case 'noTone': delete tones[a[0]]; return 0;
          case 'millis': return Math.round(sim ? sim.time : 0);
          case 'micros': return Math.round(sim ? sim.time * 1000 : 0);
          case 'map': return Math.trunc((a[0] - a[1]) * (a[4] - a[3]) / (a[2] - a[1]) + a[3]);
          case 'constrain': return Math.max(a[1], Math.min(a[2], a[0]));
          case 'random': return a.length > 1 ? a[0] + Math.floor(Math.random() * (a[1] - a[0])) : Math.floor(Math.random() * a[0]);
          case 'min': return Math.min(...a); case 'max': return Math.max(...a); case 'abs': return Math.abs(a[0]);
        }
      },
      object(cls, args) {
        const nothing = () => 0;
        if (cls === 'Servo') { let pin = null; return { attach: n => { pin = n }, write: v => { working('servo', pin).forEach(p => state[p.id] = { angle: Math.max(0, Math.min(180, v)) }) } } }
        if (cls === 'DHT') { const pin = args[0], read = () => working('dht', pin)[0]; return { begin: nothing, readTemperature: () => read() ? +read().val : NaN, readHumidity: () => read() ? 65 : NaN } }
        const kind = cls === 'LiquidCrystal_I2C' ? 'lcd' : 'oled', scr = screen(kind), later = kind === 'oled';
        const draw = () => { if (!later) show(kind, scr) };
        return {
          begin: () => 1, init: nothing, backlight: nothing, noBacklight: nothing, setTextSize: nothing, setTextColor: nothing,
          clear: () => { scr.clear(); draw() }, clearDisplay: () => { scr.clear() }, setCursor: (x, y) => scr.at(later ? Math.floor(x / 6) : x, later ? Math.floor(y / 8) : y),
          print: v => { scr.put(fmt(v ?? '')); draw() }, println: v => { scr.put(fmt(v ?? '') + '\n'); draw() }, display: () => show(kind, scr)
        };
      }
    };
  }
  function status(s, bad) { const el = $('#iot-status'); if (el) { el.textContent = s; el.className = bad ? 'a-err' : 'muted' } }
  function start() {
    stop(); serial = ''; hist = {};
    try {
      const host = makeHost(), gen = window.wlArduino.run(window.wlArduino.parse(st.code), host);
      sim = { host, gen, time: 0, wake: 0 };
    } catch (e) { status(e.message, true); paint(); return }
    const bad = st.parts.map(p => [p, problem(p)]).filter(x => x[1]);
    status(bad.length ? LIB[bad[0][0].key].name + ': ' + bad[0][1] + '.' : 'Running.', bad.length > 0);
    timer = setInterval(step, 50); step();
  }
  function stop() { clearInterval(timer); timer = null; sim = null }
  function step() {
    if (!$('#iot-svg')) { stop(); return }
    if (!sim) return;
    sim.time += 50;
    try {
      for (let budget = 0; budget < 60 && sim.wake <= sim.time; budget++) {
        const r = sim.gen.next(); if (r.done) break;
        if (r.value > 0) sim.wake = Math.max(sim.wake, sim.time - 50) + r.value; else break;
      }
    } catch (e) { const m = e instanceof RangeError ? 'The sketch is too deeply nested.' : e.message; stop(); status(m, true) }
    if (!drag) paint();
  }

  /* ---------- drawing ---------- */
  const BX = 350, BY = 110, BW = 200;
  function boardPin(name) {
    const B = BOARDS[st.board], l = B.left.indexOf(name);
    return l >= 0 ? [BX, BY + 34 + l * 27, -1] : [BX + BW, BY + 34 + B.right.indexOf(name) * 27, 1];
  }
  const WIDTH = { lcd: 176, oled: 132 };
  const size = p => [WIDTH[p.key] || 120, p.key === 'oled' ? 100 : 84];
  function partPin(p, name) {
    const pins = LIB[p.key].pins, [w, h] = size(p), i = pins.indexOf(name);
    return [p.x + (i - (pins.length - 1) / 2) * 30, p.y + h / 2 + 12];
  }
  const wireColor = w => w.pin === 'VCC' ? '#e5483d' : w.pin === 'GND' ? '#3b4148' : ['#f2a51a', '#2d8cf0', '#25b36b', '#a66bea'][(w.p + w.pin.length) % 4];
  function art(p) {
    const L = LIB[p.key], [w, h] = size(p), host = sim?.host, n = numOf(p), level = !problem(p) && host && n !== null ? (host.out[n] || 0) / 255 : 0, state = host?.state[p.id];
    const box = (c) => '<rect x="' + (-w / 2) + '" y="' + (-h / 2) + '" width="' + w + '" height="' + h + '" rx="9" fill="' + c + '" stroke="' + (sel === p.id ? '#f2a51a' : '#0006') + '" stroke-width="' + (sel === p.id ? 4 : 1.5) + '"/>';
    switch (L.kind) {
      case 'led': return box('#2b3440') + '<circle r="30" fill="#ff3b30" opacity="' + level * .4 + '"/><circle r="17" fill="#6b1d19"/><circle r="17" fill="#ff4b40" opacity="' + level + '"/><circle cx="-6" cy="-6" r="4" fill="#fff" opacity=".5"/>';
      case 'button': return box('#2b3440') + '<circle data-press="' + p.id + '" r="' + (p.down ? 20 : 24) + '" fill="' + (p.down ? '#a8322a' : '#e5483d') + '" stroke="#fff" stroke-width="2" style="cursor:pointer"/>';
      case 'buzzer': { const on = !problem(p) && host && (host.tones[n] || host.out[n]); return box('#2b3440') + '<circle r="27" fill="#111" stroke="#555" stroke-width="3"/><circle r="5" fill="#555"/>' + (on ? '<path class="iot-ring" d="M34-16Q46 0 34 16M42-24Q60 0 42 24" fill="none" stroke="#ffd23f" stroke-width="3"/>' : '') }
      case 'servo': return box('#1e5aa8') + '<circle r="22" fill="#dfe6ee"/><path d="M0 0H-34" stroke="#fff" stroke-width="9" stroke-linecap="round" transform="rotate(' + (state?.angle ?? 90) + ')"/><circle r="5" fill="#1e5aa8"/><text x="36" y="32" class="iot-w">' + (state?.angle ?? 90) + '°</text>';
      case 'relay': return box('#17694a') + '<rect x="-28" y="-26" width="56" height="44" fill="#2563c9"/><circle cx="42" cy="-26" r="6" fill="' + (level ? '#ff4b40' : '#4a2220') + '"/><text y="32" class="iot-w">' + (level ? 'ON' : 'OFF') + '</text>';
      case 'lcd': return box('#17694a') + '<rect x="-78" y="-30" width="156" height="52" rx="3" fill="' + (state ? '#9bd11f' : '#5d7a2a') + '"/>' + [0, 1].map(r => '<text x="-72" y="' + (-9 + r * 22) + '" class="iot-lcd">' + esc((state?.rows[r] || '').slice(0, 16)) + '</text>').join('');
      case 'oled': return box('#1c2430') + '<rect x="-58" y="-42" width="116" height="76" rx="3" fill="#000"/>' + (state?.rows || []).slice(0, 6).map((t, r) => '<text x="-53" y="' + (-29 + r * 12) + '" class="iot-oled">' + esc(t.slice(0, 18)) + '</text>').join('');
      case 'sonar': return box('#1e5aa8') + [-27, 27].map(x => '<circle cx="' + x + '" cy="-4" r="22" fill="#cfd6dd"/><circle cx="' + x + '" cy="-4" r="13" fill="#39424b"/>').join('') + '<text y="33" class="iot-w">' + p.val + ' cm</text>';
      case 'dht': return box('#e9eef2') + '<rect x="-28" y="-32" width="56" height="48" rx="5" fill="#fff" stroke="#9aa"/>' + [0, 1, 2, 3].map(k => '<path d="M-20 ' + (-23 + k * 10) + 'H20" stroke="#789" stroke-width="3"/>').join('') + '<text y="33" class="iot-d">' + p.val + ' °C</text>';
      case 'digital': return box('#17694a') + '<circle cy="-6" r="24" fill="' + (p.val ? '#ffe9a8' : '#eef2f5') + '"/><text y="33" class="iot-w">' + (p.val ? 'detected' : 'clear') + '</text>';
      default: return box(p.key === 'pot' ? '#2b3440' : '#7a3f9d') + (p.key === 'pot' ? '<circle cy="-6" r="24" fill="#c9d1d9"/><path d="M0-6V-28" stroke="#222" stroke-width="5" transform="rotate(' + (p.val * 2.7 - 135) + ' 0 -6)"/>' : '<rect x="-26" y="-28" width="52" height="42" rx="4" fill="#d9c27a"/><path d="M-18-18H18M-18-7H18M-18 4H18" stroke="#6b5520" stroke-width="3"/>') + '<text y="33" class="iot-w">' + p.val + L.unit + '</text>';
    }
  }
  function diagram() {
    const B = BOARDS[st.board], h = Math.max(B.left.length, B.right.length) * 27 + 30;
    const pinDot = (key, x, y, name, side, lit) => '<circle data-pin="' + key + '" cx="' + x + '" cy="' + y + '" r="7" fill="' + (pending === key ? '#f2a51a' : lit ? '#5cff8a' : '#e8d08a') + '" stroke="#222"/>';
    const board = '<rect x="' + BX + '" y="' + BY + '" width="' + BW + '" height="' + h + '" rx="14" fill="' + B.color + '"/><rect x="' + (BX + 70) + '" y="' + (BY - 14) + '" width="60" height="34" rx="4" fill="#c3ccd3"/><rect x="' + (BX + 68) + '" y="' + (BY + h / 2 - 32) + '" width="64" height="64" rx="5" fill="#101418"/><text x="' + (BX + 100) + '" y="' + (BY + h - 14) + '" class="iot-w" style="font-size:14px">' + B.name + '</text>' +
      [...B.left, ...B.right].map(n => { const [x, y, s] = boardPin(n), num = B.num(n); return pinDot('b:' + n, x, y, n, s, sim && num !== null && sim.host.out[num] > 0) + '<text x="' + (x - s * 13) + '" y="' + (y + 4) + '" class="iot-pin" style="text-anchor:' + (s < 0 ? 'start' : 'end') + '">' + label(n) + '</text>' }).join('');
    const wires = st.wires.map(w => {
      const p = st.parts.find(p => p.id === w.p); if (!p) return '';
      const [x, y] = partPin(p, w.pin), [u, v, s] = boardPin(w.b);
      return '<path d="M' + x + ' ' + y + 'C' + x + ' ' + (y + 60) + ' ' + (u + s * 90) + ' ' + v + ' ' + u + ' ' + v + '" fill="none" stroke="' + wireColor(w) + '" stroke-width="3.5" stroke-linecap="round"/>';
    }).join('');
    const parts = st.parts.map(p => '<g data-part="' + p.id + '" style="cursor:grab"><g transform="translate(' + p.x + ' ' + p.y + ')">' + art(p) + '<text y="' + (-size(p)[1] / 2 - 8) + '" class="iot-name">' + LIB[p.key].name + '</text></g>' +
      LIB[p.key].pins.map(n => { const [x, y] = partPin(p, n); return '<path d="M' + x + ' ' + (y - 12) + 'V' + y + '" stroke="#999" stroke-width="3"/>' + pinDot('p:' + p.id + ':' + n, x, y, n) + '<text x="' + x + '" y="' + (y + 19) + '" class="iot-pin" style="text-anchor:middle">' + n + '</text>' }).join('') + '</g>').join('');
    return board + parts + wires +/* pins stay clickable above wires */st.parts.map(p => LIB[p.key].pins.map(n => { const [x, y] = partPin(p, n); return pinDot('p:' + p.id + ':' + n, x, y) }).join('')).join('') + [...B.left, ...B.right].map(n => { const [x, y] = boardPin(n); return pinDot('b:' + n, x, y) }).join('');
  }
  function paint() {
    const svg = $('#iot-svg'); if (!svg) return;
    $('#iot-layer').innerHTML = diagram();
    const out = $('#iot-serial'); const text = serial || 'Serial output appears here.'; if (out.textContent !== text) { out.textContent = text; out.scrollTop = out.scrollHeight }
    $('#iot-run').textContent = sim ? '⟳ Restart' : '▶ Run';
    if (sim) {
      const used = [...new Set(st.wires.map(w => w.b).filter(b => BOARDS[st.board].num(b) !== null))].filter(b => sim.host.mode[BOARDS[st.board].num(b)] === 1 || sim.host.out[BOARDS[st.board].num(b)] !== undefined).slice(0, 6);
      if (used.length) window.wlScope?.($('#iot-wave'), used.map(b => { const d = hist[b] || (hist[b] = []); d.push((sim.host.out[BOARDS[st.board].num(b)] || 0) / 255); if (d.length > 200) d.shift(); return { name: b, data: d } }), .05, true);
    }
  }
  function tables() {
    const count = {}; st.parts.forEach(p => count[LIB[p.key].name] = (count[LIB[p.key].name] || 0) + 1);
    $('#iot-guide').innerHTML = st.wires.length ? '<table class="table"><tr><th>From</th><th>To ' + BOARDS[st.board].name + '</th></tr>' + st.wires.map((w, i) => { const p = st.parts.find(p => p.id === w.p); return '<tr><td>' + LIB[p.key].name + ' ' + w.pin + '</td><td>' + label(w.b) + ' <button class="text-btn" data-unwire="' + i + '">Remove</button></td></tr>' }).join('') + '</table>' : '<p class="muted">No wires yet. Click a part pin, then a board pin.</p>';
    $('#iot-bom').innerHTML = '<table class="table"><tr><th>Part</th><th>Qty</th></tr><tr><td>' + BOARDS[st.board].name + '</td><td>1</td></tr>' + Object.entries(count).map(([n, c]) => '<tr><td>' + n + '</td><td>' + c + '</td></tr>').join('') + '</table>';
    document.querySelectorAll('[data-unwire]').forEach(b => b.onclick = () => { st.wires.splice(+b.dataset.unwire, 1); changed() });
  }
  function controls() {
    const el = $('#iot-controls'); if (!el) return;
    const p = st.parts.find(p => p.id === sel);
    if (!p) { el.innerHTML = '<span class="muted">Select a part to change its sensor value or delete it.</span>'; return }
    const L = LIB[p.key];
    el.innerHTML = '<b>' + L.name + '</b> ' + (L.max !== undefined ? '<label>Value <input type="range" id="iot-val" min="' + L.min + '" max="' + L.max + '" value="' + p.val + '"> <output>' + p.val + ' ' + L.unit + '</output></label>' : '') + (L.kind === 'digital' ? '<button class="btn light" id="iot-toggle">Toggle detection</button>' : '') + '<button class="btn orange" id="iot-del">Delete part</button>';
    const v = $('#iot-val'); if (v) v.oninput = () => { p.val = +v.value; el.querySelector('output').textContent = p.val + ' ' + L.unit; save(); paint() };
    const t = $('#iot-toggle'); if (t) t.onclick = () => { p.val = p.val ? 0 : 1; save(); paint() };
    $('#iot-del').onclick = () => { st.parts = st.parts.filter(x => x !== p); st.wires = st.wires.filter(w => w.p !== p.id); sel = pending = null; changed() };
  }
  function changed() { save(); tables(); controls(); paint() }
  function download() {
    const svg = $('#iot-svg').cloneNode(true); svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); svg.setAttribute('width', '900'); svg.setAttribute('height', '560');
    const css = document.createElementNS('http://www.w3.org/2000/svg', 'style'); css.textContent = 'text{font:11px sans-serif;text-anchor:middle;fill:#fff}.iot-name{fill:#222;font-weight:bold}.iot-d,.iot-lcd{fill:#111}.iot-oled{fill:#9ee7ff}.iot-lcd,.iot-oled{text-anchor:start;font-family:monospace}'; svg.prepend(css);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([svg.outerHTML], { type: 'image/svg+xml' })); a.download = 'wiring-diagram.svg'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function show() {
    stop();
    app.innerHTML = header('Component Workbench', 'Wire boards and sensors, write the sketch, and run it.') +
      '<div class="tabs"><button class="tab" id="iot-electronics">Electronics</button><button class="tab active">Embedded/IoT</button><button class="tab" id="vlsi-tab">VLSI</button></div>' +
      '<section class="card iot-bar"><select class="field" id="iot-example" aria-label="Examples">' + (EXAMPLES[example] ? '' : '<option value="">My project</option>') + Object.entries(EXAMPLES).map(([k, e]) => '<option value="' + k + '"' + (k === example ? ' selected' : '') + '>' + e[0] + '</option>').join('') + '</select><select class="field" id="iot-board" aria-label="Board">' + Object.entries(BOARDS).map(([k, b]) => '<option value="' + k + '"' + (k === st.board ? ' selected' : '') + '>' + b.name + '</option>').join('') + '</select><button class="btn" id="iot-run">▶ Run</button><button class="btn light" id="iot-stop">■ Stop</button><button class="btn light" id="iot-new">New project</button>' + (window.self === window.top ? '<button class="btn light" id="iot-save">Download diagram</button>' : '') + '</section>' +
      '<div class="iot-grid"><aside class="card iot-lib"><h3>Parts</h3><input class="field" id="iot-search" placeholder="Search parts"><div id="iot-catalog"></div></aside>' +
      '<section class="card iot-canvas"><svg id="iot-svg" viewBox="0 0 900 560"><defs><pattern id="iot-dots" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="10" cy="10" r="1.2" fill="#9aa9b1"/></pattern></defs><rect width="900" height="560" class="iot-bg"/><rect width="900" height="560" fill="url(#iot-dots)"/><g id="iot-layer"></g></svg><div id="iot-controls" class="iot-controls"></div><p id="iot-status" aria-live="polite" class="muted"></p></section></div>' +
      '<div class="iot-two"><section class="card section"><h3>Arduino sketch</h3><textarea id="iot-code" spellcheck="false" aria-label="Arduino sketch"></textarea></section><section class="card section"><h3>Serial monitor</h3><pre id="iot-serial"></pre><h3>Pin signals</h3><div id="iot-wave"><p class="muted">Run the sketch to see the output pins.</p></div></section></div>' +
      '<div class="iot-two"><section class="card section"><h3>Wiring guide</h3><div id="iot-guide"></div></section><section class="card section"><h3>Parts list</h3><div id="iot-bom"></div><p class="muted">This simulator runs a subset of Arduino C with ideal parts. Check voltages in datasheets before building. For example, ESP32 and Pico pins accept 3.3 V only.</p></section></div>';
    $('#iot-electronics').onclick = () => { embedded = false; stop(); window.render() };
    $('#vlsi-tab').onclick = () => { stop(); go('vlsi') };
    $('#iot-code').value = st.code;
    $('#iot-code').oninput = e => { st.code = e.target.value; save() };
    $('#iot-code').onkeydown = e => { if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); const t = e.target; t.setRangeText('  ', t.selectionStart, t.selectionEnd, 'end'); st.code = t.value; save() } };
    $('#iot-example').onchange = e => { load(e.target.value); save(); show() };
    $('#iot-board').onchange = e => { stop(); st.board = e.target.value; st.wires = []; pending = null; example = ''; changed(); status('Board changed. Wire the parts again and check the pin numbers in the sketch.') };
    $('#iot-run').onclick = start;
    $('#iot-stop').onclick = () => { stop(); paint(); status('Stopped.') };
    $('#iot-new').onclick = e => { if (st.parts.length && !e.target.dataset.armed) { e.target.dataset.armed = 1; e.target.textContent = 'Click again to clear'; return } st.parts = []; st.wires = []; load(''); save(); show() };
    const saveBtn = $('#iot-save'); if (saveBtn) saveBtn.onclick = download;
    function catalog(q) {
      $('#iot-catalog').innerHTML = Object.entries(LIB).filter(([, L]) => L.name.toLowerCase().includes(q)).map(([k, L]) => '<button class="palette-btn" data-add="' + k + '">+ ' + L.name + '</button>').join('') || '<p class="muted">No matching parts.</p>';
      document.querySelectorAll('[data-add]').forEach(b => b.onclick = () => {
        const n = st.parts.length, spots = [[140, 90], [740, 90], [140, 250], [740, 250], [140, 410], [740, 410]], [x, y] = spots[n % 6], p = part(st.next++, b.dataset.add, x + Math.floor(n / 6) * 24, y);
        st.parts.push(p); sel = p.id; example = ''; changed(); status(LIB[p.key].name + ' added. Click its pins, then board pins.');
      });
    }
    catalog(''); $('#iot-search').oninput = e => catalog(e.target.value.toLowerCase());
    const svg = $('#iot-svg'), at = e => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    let held = null;
    svg.onpointerdown = e => {
      const d = e.target.dataset;
      if (d.press) { held = st.parts.find(p => p.id === +d.press); held.down = true; sel = held.id; svg.setPointerCapture(e.pointerId); controls(); paint(); return }
      if (d.pin) {
        if (!pending || pending[0] === d.pin[0]) { pending = d.pin; status('Now click a ' + (d.pin[0] === 'p' ? 'board pin.' : 'part pin.')) }
        else {
          const [a, b] = pending[0] === 'p' ? [pending, d.pin] : [d.pin, pending], [, id, pin] = a.split(':'); pending = null;
          st.wires = st.wires.filter(w => !(w.p === +id && w.pin === pin)); st.wires.push({ p: +id, pin, b: b.slice(2) }); example = ''; changed();
          const why = problem(st.parts.find(p => p.id === +id)); status(why && !why.startsWith('connect') ? why + '.' : 'Connected.', why && !why.startsWith('connect'));
        }
        paint(); return;
      }
      const g = e.target.closest('[data-part]');
      if (g) { const p = st.parts.find(p => p.id === +g.dataset.part), q = at(e); sel = p.id; drag = { p, dx: p.x - q.x, dy: p.y - q.y }; svg.setPointerCapture(e.pointerId) }
      else sel = pending = null;
      controls(); paint();
    };
    svg.onpointermove = e => { if (!drag) return; const q = at(e); drag.p.x = Math.round(Math.max(70, Math.min(830, q.x + drag.dx))); drag.p.y = Math.round(Math.max(65, Math.min(495, q.y + drag.dy))); paint() };
    svg.onpointerup = svg.onpointercancel = () => { if (held) { held.down = false; held = null; paint() } if (drag) { drag = null; save() } };
    tables(); controls(); paint(); status('Press Run to start the sketch.');
  }
  labels.workbench = 'Component Workbench';
  const old = render;
  window.render = function () { if (page === 'workbench' && embedded) return show(); stop(); return old() };
  document.addEventListener('click', e => { if (e.target.closest('[data-page="workbench"]')) embedded = false }, true);
  new MutationObserver(() => {
    const board = $('#cl-svg') || $('#visual-board'); if (!board || $('#iot-tab')) return;
    const b = document.createElement('button'); b.id = 'iot-tab'; b.className = 'tab'; b.textContent = 'Embedded/IoT'; board.closest('.card').before(b); b.onclick = () => { embedded = true; show() };
  }).observe(app, { childList: true, subtree: true });
})();
