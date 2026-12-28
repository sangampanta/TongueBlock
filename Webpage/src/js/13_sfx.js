      /* ---------- SFX — synthesised interface voices ----------
         Every interface sound is generated live with the Web Audio API: zero bytes,
         zero download, identical behaviour on https and file://, and nothing to decode.

         The NAMES below are the stable contract from 00-Planning/CustomSounds-Plan.md
         ("THE SOUND SHEET"). Call sites speak in names; the engine decides how each one
         is made. Authored MP3s were prototyped and deliberately dropped for size (see
         section 5.6 of that plan) — if they ever come back, only the VOICES bodies change,
         never a call site.

         Signal chain:
           voice → category gain → master → compressor → duck → dry ┐
                                                                └→ room → wet → out

         Design rules applied here (see the plan's section 2):
           - tonal home is D; taps, successes and milestones all draw on D pentatonic
           - taps are woodblock-ish transients, not pure sines
           - a real (generated) room puts everything in one space
           - misses are dull and unpitched, never buzzers
           - slight random detune/level on repeats so 25 prompts never sound machine-gunned
         */

      var Sfx = (function () {
        var ctx = null, master, comp, duckNode, room, dry, wet, out;
        var catGains = {};
        var noiseBuf = null;
        var lastAt = {};
        var debug = { plays: 0, byName: {}, fallbacks: 0, last: null, volume: null };
        /* Interface-sound level, 0…1, owned by `state.sfxVolume` and applied to the master gain.
           Read once at load (boot has already hydrated `state`) and again whenever the Settings
           slider moves — the graph itself is built lazily on the first play, so the value has to
           survive until then. `SFX_BASE` is the calibrated "100%" level. */
        var SFX_BASE = 0.85;
        /* Output calibration, i.e. what "100%" on the Settings slider means. Measured peaks in the
           built app (analyser on the destination node, taps and cues played one at a time) put the
           interface voices far below the spoken voice: a UI tap peaked at -34 dBFS and the loudest
           drill cue at -10 dBFS, against neural speech at roughly -4 dBFS — which is exactly the
           complaint that the chimes had to be hunted for at a voice-comfortable volume. The makeup
           sits AFTER the compressor, so it changes loudness only: the compressor keeps its existing
           dynamic behaviour, the relative balance between voices is untouched, and the slider stays
           a pure output gain instead of doubling as compressor drive. */
        var SFX_MAKEUP = 1.6;
        /* Per-category trim, applied before the compressor, sized from those same measurements so
           the categories relate to each other instead of carrying three different design eras:
           `ui` held the quietest voices by ~15 dB (narrow band-passed taps lose most of their
           envelope), `sys` sat ~5 dB under `drill`, and `drill`/`celebrate` were already sane. */
        var CAT_LEVEL = { ui: 4.5, sys: 1.5, drill: 1.15, celebrate: 1.0 };
        var volume = (typeof state !== 'undefined' && typeof state.sfxVolume === 'number')
          ? Math.max(0, Math.min(1, state.sfxVolume))
          : 1;
        debug.volume = volume;
        /* Desired duck level, remembered even before the graph exists. The AudioContext is built
           lazily on the first play, and `TTS.speak` ducks *before* it asks the player for audio —
           so on a session whose first sound lands inside a spoken prompt the duck used to be lost
           (there was no duckNode to turn down yet, and the graph was then built at level 1). */
        var duckLevel = 1;

        /* Long, dense voices get a longer repeat floor so a stray double-fire cannot
           stack two celebrations on top of each other. */
        var MIN_GAP = {
          'drill_celebration': 0.8,
          'drill_lesson_complete': 0.6,
          'match_board_clear': 0.5,
          'test_finish': 0.5,
          'drill_streak_milestone': 0.4,
          'drill_milestone': 0.25
        };
        var DEFAULT_GAP = 0.035;

        var SEMI = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
        function hz(note) {
          var m = /^([A-G]#?)(-?\d)$/.exec(String(note));
          if (!m) return 440;
          return 440 * Math.pow(2, (((parseInt(m[2], 10) + 1) * 12 + SEMI[m[1]]) - 69) / 12);
        }
        function rnd(a, b) { return a + Math.random() * (b - a); }

        function AudioCtx() { return window.AudioContext || window.webkitAudioContext; }

        /* Exponentially decaying stereo noise — a small plate-ish room. */
        function makeImpulse(seconds, decay) {
          var len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
          var buf = ctx.createBuffer(2, len, ctx.sampleRate);
          for (var ch = 0; ch < 2; ch++) {
            var d = buf.getChannelData(ch);
            for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
          }
          return buf;
        }

        function bus() {
          if (ctx) return ctx;
          var AC = AudioCtx();
          if (!AC) return null;
          ctx = new AC();
          master = ctx.createGain(); master.gain.value = SFX_BASE;
          comp = ctx.createDynamicsCompressor();
          comp.threshold.value = -18; comp.knee.value = 12; comp.ratio.value = 3;
          comp.attack.value = 0.003; comp.release.value = 0.25;
          duckNode = ctx.createGain(); duckNode.gain.value = duckLevel;
          dry = ctx.createGain(); dry.gain.value = 0.93;
          wet = ctx.createGain(); wet.gain.value = 0.13;
          out = ctx.createGain(); out.gain.value = SFX_MAKEUP * volume;
          room = ctx.createConvolver();
          try { room.buffer = makeImpulse(0.55, 2.6); } catch (e) { }
          master.connect(comp); comp.connect(duckNode);
          duckNode.connect(dry); dry.connect(out);
          if (room.buffer) { duckNode.connect(room); room.connect(wet); wet.connect(out); }
          out.connect(ctx.destination);
          return ctx;
        }

        function cat(name) {
          name = name || 'ui';
          if (!catGains[name]) {
            var g = ctx.createGain();
            g.gain.value = CAT_LEVEL[name] || 1;
            g.connect(master);
            catGains[name] = g;
          }
          return catGains[name];
        }

        function noise() {
          if (!noiseBuf) {
            var len = Math.floor(ctx.sampleRate * 0.5);
            noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
            var d = noiseBuf.getChannelData(0);
            for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
          }
          return noiseBuf;
        }

        function env(g, t0, peak, attack, decay) {
          var p = Math.max(peak, 0.0002);
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(p, t0 + attack);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
        }

        /* ---- voice primitives ---- */

        /* 2-operator FM mallet: marimba / kalimba. The modulator decays fast, which is
           what makes it read as a struck wooden bar instead of a beep. */
        function mallet(note, t0, dur, level, o) {
          o = o || {};
          var f = (typeof note === 'number' ? note : hz(note)) * rnd(0.995, 1.005);
          var c = ctx, mod = c.createOscillator(), modG = c.createGain();
          var car = c.createOscillator(), g = c.createGain();
          mod.type = 'sine'; car.type = 'sine';
          mod.frequency.value = f * (o.ratio || 3.01);
          modG.gain.setValueAtTime(f * (o.index || 2.4), t0);
          modG.gain.exponentialRampToValueAtTime(f * 0.02, t0 + (o.bright || 0.05));
          car.frequency.value = f;
          car.detune.value = rnd(-6, 6);
          env(g, t0, level, 0.003, dur);
          mod.connect(modG); modG.connect(car.frequency); car.connect(g);
          g.connect(cat(o.cat || 'drill'));
          mod.start(t0); car.start(t0);
          var end = t0 + dur + 0.08;
          mod.stop(end); car.stop(end);
        }

        /* Band-passed noise burst: woodblock / clack. Optional `body` adds a mallet
           thud underneath so it has weight on phone speakers. */
        function wood(note, t0, dur, level, o) {
          o = o || {};
          var f = (typeof note === 'number' ? note : hz(note)) * rnd(0.99, 1.01);
          var src = ctx.createBufferSource(); src.buffer = noise(); src.loop = true;
          var bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
          bp.Q.value = o.q || 7; bp.frequency.value = f;
          var g = ctx.createGain(); env(g, t0, level, 0.001, dur);
          src.connect(bp); bp.connect(g); g.connect(cat(o.cat || 'ui'));
          src.start(t0); src.stop(t0 + dur + 0.04);
          if (o.body) mallet(o.body, t0, Math.min(dur * 2.2, 0.09), level * 0.45, { cat: o.cat || 'ui', ratio: 2.01, index: 1.1, bright: 0.02, durOverride: true });
        }

        /* Dull, unpitched clay knock — for misses. Never a buzzer. */
        function clay(t0, dur, level, o) {
          o = o || {};
          var src = ctx.createBufferSource(); src.buffer = noise(); src.loop = true;
          var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = o.cut || 420;
          var g = ctx.createGain(); env(g, t0, level, 0.002, dur);
          src.connect(lp); lp.connect(g); g.connect(cat(o.cat || 'drill'));
          src.start(t0); src.stop(t0 + dur + 0.04);
          var osc = ctx.createOscillator(), og = ctx.createGain();
          osc.type = 'sine'; osc.frequency.setValueAtTime((o.base || 190), t0);
          osc.frequency.exponentialRampToValueAtTime((o.base || 190) * 0.68, t0 + dur);
          env(og, t0, level * 0.85, 0.002, dur);
          osc.connect(og); og.connect(cat(o.cat || 'drill'));
          osc.start(t0); osc.stop(t0 + dur + 0.06);
        }

        /* Struck bell / glass: additive with a stretched (inharmonic) partial. */
        function bell(note, t0, dur, level, o) {
          o = o || {};
          var f = (typeof note === 'number' ? note : hz(note));
          [[1, 1, 1], [2.76, 0.34, 0.8], [5.4, 0.11, 0.5]].forEach(function (p) {
            var g = ctx.createGain(), osc = ctx.createOscillator();
            osc.type = 'sine'; osc.frequency.value = f * p[0]; osc.detune.value = rnd(-8, 8);
            env(g, t0, level * p[1], o.attack || 0.004, dur * p[2]);
            osc.connect(g); g.connect(cat(o.cat || 'drill'));
            osc.start(t0); osc.stop(t0 + dur + 0.12);
          });
        }

        /* The signature singing bowl. Inharmonic partials and paired detuning make it
           beat and shimmer the way a real bowl does, instead of sounding like a stack
           of exact multiples. */
        function bowl(t0, level, o) {
          o = o || {};
          var base = o.base || 216;
          var partials = [1, 2.02, 3.07, 4.11, 5.43];
          for (var i = 0; i < partials.length; i++) {
            for (var v = 0; v < 2; v++) {
              var g = ctx.createGain(), osc = ctx.createOscillator();
              osc.type = 'sine';
              osc.frequency.value = base * partials[i];
              osc.detune.value = (v ? 7 : -7);
              var lvl = ((level || 0.12) / (i + 1)) * (v ? 0.5 : 1);
              g.gain.setValueAtTime(0.0001, t0);
              g.gain.exponentialRampToValueAtTime(Math.max(lvl, 0.0002), t0 + 0.05);
              g.gain.exponentialRampToValueAtTime(0.0001, t0 + (o.dur || 2.6));
              osc.connect(g); g.connect(cat(o.cat || 'celebrate'));
              osc.start(t0); osc.stop(t0 + (o.dur || 2.6) + 0.1);
            }
          }
        }

        /* Filtered air — panels opening and closing, whooshes. */
        function air(t0, dur, level, up, o) {
          o = o || {};
          var src = ctx.createBufferSource(); src.buffer = noise(); src.loop = true;
          var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.7;
          bp.frequency.setValueAtTime(up ? 420 : 3600, t0);
          bp.frequency.exponentialRampToValueAtTime(up ? 3600 : 420, t0 + dur);
          var g = ctx.createGain(); env(g, t0, level, dur * 0.4, dur);
          src.connect(bp); bp.connect(g); g.connect(cat(o.cat || 'ui'));
          src.start(t0); src.stop(t0 + dur + 0.06);
        }

        function sparkle(t0, level) {
          for (var i = 0; i < 5; i++) {
            var d = 0.05 + Math.random() * 0.09;
            var st = t0 + i * 0.022;
            var g = ctx.createGain(), osc = ctx.createOscillator();
            osc.type = 'sine'; osc.frequency.value = rnd(4200, 7400);
            env(g, st, (level || 0.05) * (1 - i * 0.14), 0.002, d);
            osc.connect(g); g.connect(cat('celebrate'));
            osc.start(st); osc.stop(st + d + 0.06);
          }
        }

        /* D5 major arpeggio, resolving into the bowl — the app's "well done". */
        function arpeggio(t0, notes, step, dur, level, catName) {
          for (var i = 0; i < notes.length; i++) {
            mallet(notes[i], t0 + i * step, dur, level, { cat: catName || 'celebrate' });
          }
        }

        /* ---- the voices (names are the contract; see the plan's sound sheet) ---- */
        var VOICES = {
          /* interface */
          'ui_tap_primary': function (t) { wood(1500, t, 0.055, 0.17, { body: 330, cat: 'ui', q: 8 }); },
          'ui_tap_secondary': function (t) { wood(1080, t, 0.045, 0.10, { cat: 'ui', q: 6 }); },
          'ui_tap_nav': function (t) { mallet('A5', t, 0.09, 0.045, { cat: 'ui' }); mallet('D6', t + 0.05, 0.09, 0.036, { cat: 'ui' }); },
          'ui_toggle_on': function (t) { mallet('A5', t, 0.07, 0.045, { cat: 'ui' }); mallet('B5', t + 0.05, 0.10, 0.04, { cat: 'ui' }); },
          'ui_toggle_off': function (t) { mallet('B5', t, 0.07, 0.045, { cat: 'ui' }); mallet('A5', t + 0.05, 0.10, 0.04, { cat: 'ui' }); },
          'ui_open_panel': function (t) { air(t, 0.20, 0.085, true, {}); },
          'ui_close_panel': function (t) { air(t, 0.16, 0.07, false, {}); },
          'ui_drawer_open': function (t) { air(t, 0.19, 0.07, true, {}); },
          'ui_drawer_close': function (t) { air(t, 0.15, 0.055, false, {}); },
          'ui_tap_disabled': function (t) { clay(t, 0.05, 0.05, { cut: 300, base: 150, cat: 'ui' }); },
          'ui_keypress': function (t) { wood(2200, t, 0.02, 0.035, { cat: 'ui', q: 10 }); },

          /* the learning loop */
          'drill_correct': function (t) { mallet('D5', t, 0.30, 0.17); mallet('A5', t + 0.075, 0.34, 0.13); sparkle(t + 0.09, 0.035); },
          'drill_incorrect': function (t) { clay(t, 0.17, 0.16, { cut: 460, base: 200 }); },
          'drill_not_quite': function (t) { mallet('D5', t, 0.14, 0.11); mallet('C5', t + 0.09, 0.20, 0.09); },
          /* Hesitation is the method working, so it gets a warm open fifth under a dry tick. */
          'drill_hesitate': function (t) {
            clay(t, 0.05, 0.10, { cut: 520, base: 240 });
            mallet('F3', t + 0.02, 0.30, 0.075, { cat: 'drill', ratio: 2.0, index: 0.9, bright: 0.12 });
            mallet('C4', t + 0.05, 0.30, 0.06, { cat: 'drill', ratio: 2.0, index: 0.9, bright: 0.12 });
          },
          /* Empathy, not a buzzer: a gentle fall that ends on a rising hint note. */
          'drill_struggle': function (t) {
            mallet('F4', t, 0.26, 0.11, { cat: 'drill', ratio: 2.0, index: 1.0, bright: 0.10 });
            mallet('D4', t + 0.13, 0.30, 0.09, { cat: 'drill', ratio: 2.0, index: 1.0, bright: 0.10 });
            mallet('D5', t + 0.30, 0.24, 0.055, { cat: 'drill' });
          },
          'drill_reveal': function (t) { bell('D5', t, 0.26, 0.055); bell('D6', t + 0.07, 0.30, 0.035); },
          'drill_streak_up': function (t, o) {
            var steps = ['D5', 'E5', 'F#5', 'A5', 'B5', 'D6'];
            var n = Math.min(o && o.step ? o.step : 1, steps.length) - 1;
            mallet(steps[Math.max(0, n)], t, 0.22, 0.14);
          },
          'drill_streak_milestone': function (t) { arpeggio(t, ['D5', 'A5', 'D6'], 0.09, 0.34, 0.15); sparkle(t + 0.16, 0.05); bowl(t + 0.24, 0.055, { dur: 0.9 }); },
          'drill_progress_tick': function (t) { mallet('A5', t, 0.05, 0.06, { cat: 'ui' }); },
          'drill_your_turn': function (t) { bell('A5', t, 0.30, 0.085, { attack: 0.03 }); },
          'drill_milestone': function (t) { bowl(t, 0.085, { dur: 1.6, base: 232 }); },
          'drill_lesson_complete': function (t) { arpeggio(t, ['D4', 'A4', 'D5', 'F#5', 'A5'], 0.085, 0.36, 0.13); bowl(t + 0.34, 0.10, { dur: 2.4 }); },
          'drill_celebration': function (t) { arpeggio(t, ['D4', 'A4', 'D5', 'F#5', 'A5', 'D6'], 0.07, 0.40, 0.14); sparkle(t + 0.22, 0.06); air(t + 0.05, 0.35, 0.05, true, { cat: 'celebrate' }); bowl(t + 0.40, 0.11, { dur: 2.6 }); },
          'drill_loop_restart': function (t) { air(t, 0.22, 0.06, true, {}); mallet('D5', t + 0.20, 0.14, 0.09); },

          /* word blocks */
          'block_tile_snap': function (t, o) {
            var ladder = [0, 2, 4, 5, 7];
            var semi = ladder[Math.min((o && o.step ? o.step : 1) - 1, ladder.length - 1)] || 0;
            wood(1450, t, 0.05, 0.16, { body: hz('D4') * Math.pow(2, semi / 12), cat: 'drill', q: 8 });
          },
          'block_tile_lift': function (t) { wood(1080, t, 0.04, 0.10, { cat: 'drill', q: 5 }); },
          'block_tile_drop': function (t) { clay(t, 0.07, 0.10, { cut: 500, base: 240, cat: 'drill' }); },
          'block_shake': function (t) { clay(t, 0.06, 0.09, { cut: 900, base: 300 }); clay(t + 0.05, 0.05, 0.07, { cut: 1100, base: 360 }); clay(t + 0.10, 0.05, 0.06, { cut: 1300, base: 420 }); },
          'block_reveal': function (t) { arpeggio(t, ['D5', 'E5', 'F#5', 'A5'], 0.045, 0.22, 0.10, 'drill'); },
          'block_sentence_complete': function (t) { mallet('D5', t, 0.22, 0.12); mallet('F#5', t + 0.08, 0.24, 0.11); mallet('A5', t + 0.16, 0.30, 0.11); bowl(t + 0.22, 0.05, { dur: 0.9 }); },

          /* matching */
          'match_connect': function (t, o) {
            var scale = ['D5', 'E5', 'F#5', 'A5', 'B5', 'D6', 'E6', 'F#6'];
            var n = Math.min((o && o.step ? o.step : 1) - 1, scale.length - 1);
            bell(scale[Math.max(0, n)], t, 0.14, 0.075);
            wood(2600, t, 0.03, 0.06, { cat: 'drill', q: 10 });
          },
          'match_miss': function (t) { mallet('D5', t, 0.13, 0.10, { cat: 'drill', ratio: 2.0, index: 1.0, bright: 0.09 }); mallet('B4', t + 0.09, 0.20, 0.085, { cat: 'drill', ratio: 2.0, index: 1.0, bright: 0.09 }); },
          'match_board_clear': function (t) { arpeggio(t, ['D5', 'E5', 'F#5', 'A5', 'B5'], 0.075, 0.26, 0.12); bell('D6', t + 0.40, 0.5, 0.06); bowl(t + 0.30, 0.07, { dur: 1.6 }); },

          /* assessment */
          'test_start': function (t) { arpeggio(t, ['D4', 'A4', 'D5'], 0.11, 0.34, 0.13); mallet('D4', t + 0.30, 0.6, 0.06); },
          'test_tick': function (t, o) { var f = 1200 * ((o && o.urgent) ? 1.5 : 1); wood(f, t, 0.035, (o && o.urgent) ? 0.13 : 0.10, { cat: 'ui', q: 9 }); },
          'test_time_up': function (t) { mallet('D5', t, 0.22, 0.12); mallet('A4', t + 0.14, 0.34, 0.10); air(t + 0.05, 0.25, 0.045, false, {}); },
          'test_finish': function (t) { mallet('A4', t, 0.26, 0.12); mallet('D5', t + 0.13, 0.30, 0.13); arpeggio(t + 0.26, ['F#5', 'A5', 'D6'], 0.08, 0.34, 0.11); bowl(t + 0.42, 0.08, { dur: 1.8 }); },
          'test_quit': function (t) { mallet('D5', t, 0.16, 0.10); mallet('B4', t + 0.10, 0.22, 0.085, { cat: 'drill', ratio: 2.0, index: 1.0 }); },

          /* voice practice */
          'speech_listen_start': function (t) { mallet('A5', t, 0.08, 0.09, { cat: 'ui' }); air(t, 0.14, 0.035, true, {}); },
          'speech_success': function (t) { arpeggio(t, ['D5', 'F#5', 'A5', 'D6'], 0.075, 0.30, 0.14); sparkle(t + 0.18, 0.055); bowl(t + 0.30, 0.07, { dur: 1.6 }); },
          'speech_mic_denied': function (t) { mallet('A4', t, 0.16, 0.10, { cat: 'drill', ratio: 2.0, index: 1.0 }); clay(t + 0.06, 0.10, 0.08, { cut: 380, base: 180 }); },

          /* system */
          'sys_error': function (t) { mallet('D4', t, 0.20, 0.11, { cat: 'sys', ratio: 2.0, index: 1.1 }); mallet('A3', t + 0.12, 0.26, 0.095, { cat: 'sys', ratio: 2.0, index: 1.1 }); },
          'sys_offline': function (t) { mallet('A4', t, 0.16, 0.085, { cat: 'sys', ratio: 2.0, index: 1.0 }); clay(t + 0.10, 0.14, 0.045, { cut: 700, base: 150, cat: 'sys' }); },
          'sys_online': function (t) { mallet('D5', t, 0.18, 0.09, { cat: 'sys' }); mallet('A5', t + 0.09, 0.22, 0.085, { cat: 'sys' }); sparkle(t + 0.14, 0.03); },
          'sys_update_ready': function (t) { bell('D5', t, 0.40, 0.09); bell('A5', t + 0.14, 0.60, 0.07); }
        };
        VOICES['speech_mismatch'] = VOICES['drill_struggle'];   /* same emotion, one voice */

        return {
          /* Play a named voice. `opts` may be a fallback function (legacy call style)
             or { fallback, step, urgent }. Returns true when a voice was triggered. */
          play: function (name, opts) {
            if (typeof opts === 'function') opts = { fallback: opts };
            opts = opts || {};
            if (typeof Sound !== 'undefined' && Sound.isEnabled && !Sound.isEnabled()) return false;
            var voice = VOICES[name];
            if (!voice) { debug.fallbacks++; if (opts.fallback) opts.fallback(); return false; }
            var c = bus();
            if (!c) { debug.fallbacks++; if (opts.fallback) opts.fallback(); return false; }
            if (c.state === 'suspended') { try { c.resume(); } catch (e) { } }
            var now = c.currentTime;
            var gap = MIN_GAP[name] || DEFAULT_GAP;
            if (lastAt[name] && now - lastAt[name] < gap) return false;
            lastAt[name] = now;
            try {
              voice(now + 0.006, opts);
            } catch (e) {
              debug.fallbacks++;
              if (opts.fallback) opts.fallback();
              return false;
            }
            debug.plays++;
            debug.byName[name] = (debug.byName[name] || 0) + 1;
            debug.last = { name: name, step: opts.step || null, urgent: !!opts.urgent };
            return true;
          },

          /* Duck everything while the voice is speaking, so interface sounds never
             mask the pronunciation the learner is listening for. */
          duck: function (on) {
            duckLevel = on ? 0.5 : 1;
            if (!ctx || !duckNode) return;   /* applied when bus() builds the graph */
            var t = ctx.currentTime;
            try {
              duckNode.gain.cancelScheduledValues(t);
              duckNode.gain.setTargetAtTime(duckLevel, t, 0.06);
            } catch (e) { }
          },

          /* Level control for the Settings sliders. Live: moves the master gain of an already
             running graph, so the change is audible on the next sound without a reload. */
          setVolume: function (v) {
            volume = Math.max(0, Math.min(1, (typeof v === 'number') ? v : 1));
            debug.volume = volume;
            if (out) {
              try { out.gain.setTargetAtTime(SFX_MAKEUP * volume, ctx.currentTime, 0.02); } catch (e) { }
            }
            return volume;
          },

          getVolume: function () { return volume; },

          has: function (name) { return !!VOICES[name]; },
          names: function () { return Object.keys(VOICES).sort(); },
          /* `gain` is read live off the graph rather than mirrored, so a debug read shows the level
             actually in force — including a duck or a volume change still easing in. */
          debug: function () {
            debug.gain = out ? out.gain.value : null;
            return debug;
          }
        };
      })();

      /* Console/debug surface. The module body is otherwise closed, and both the sound plan's API
         list (`Sfx.names()`, `Sfx.debug()`) and field diagnosis assume it can be reached — the TTS
         facade already exposes `window.__activeTTSUtterances` for the same reason. */
      try { window.Sfx = Sfx; } catch (e) { }

      /* The 67 existing Sound.* call sites keep working: they now speak in voice names.
         The old per-method oscillator code lived here and in Sound; voices are the
         single source of truth now (00-Planning/CustomSounds-Plan.md). */
      (function () {
        if (typeof Sound === 'undefined' || !Sound) return;
        Sound.click = function () { return Sfx.play('ui_tap_primary'); };
        Sound.correct = function () { return Sfx.play('drill_correct'); };
        Sound.error = function () { return Sfx.play('drill_incorrect'); };
        Sound.bowl = function () { return Sfx.play('drill_milestone'); };
      })();

      /* Duck interface sounds for the duration of any spoken playback. Wrapping the TTS
         facade keeps this in one place instead of touching every caller. */
      (function () {
        if (typeof TTS === 'undefined' || !TTS || typeof TTS.speak !== 'function') return;
        var speak = TTS.speak;
        var releaseTimer = null;
        function hold() {
          if (releaseTimer) { clearTimeout(releaseTimer); releaseTimer = null; }
          Sfx.duck(true);
        }
        function release() {
          if (releaseTimer) clearTimeout(releaseTimer);
          releaseTimer = setTimeout(function () { releaseTimer = null; Sfx.duck(false); }, 140);
        }
        TTS.speak = function (input, langCode, rate, onEnd, onProgress) {
          hold();
          return speak.call(TTS, input, langCode, rate, function () { release(); if (onEnd) onEnd(); }, onProgress);
        };
        if (typeof TTS.stop === 'function') {
          var stop = TTS.stop;
          TTS.stop = function () { release(); return stop.apply(TTS, arguments); };
        }
      })();
