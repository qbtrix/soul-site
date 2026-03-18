/* hero.js — Soul Protocol Animated Hero
 * Updated: Physics-based strings using verlet integration.
 * Strings sag with gravity, sway gently, and bounce when bird lands.
 * LED particles flow along the physics strings bidirectionally.
 */

(function () {
  "use strict";

  var NS = "http://www.w3.org/2000/svg";

  // =============================================
  // Verlet Rope Physics
  // =============================================

  function Rope(startX, startY, endX, endY, segments, sag) {
    this.segments = segments || 20;
    this.points = [];
    this.prevPoints = [];
    this.gravity = sag || 0.15;
    this.damping = 0.92;       // more damping = less shaky
    this.stiffness = 0.95;     // stiffer = holds shape better
    this.windTime = Math.random() * 1000;

    // Initialize points along a straight line
    for (var i = 0; i <= this.segments; i++) {
      var t = i / this.segments;
      this.points.push({
        x: startX + (endX - startX) * t,
        y: startY + (endY - startY) * t,
        pinned: i === 0 || i === this.segments,
      });
      this.prevPoints.push({
        x: startX + (endX - startX) * t,
        y: startY + (endY - startY) * t,
      });
    }

    // Rest length between each point
    var dx = endX - startX;
    var dy = endY - startY;
    this.restLength = Math.sqrt(dx * dx + dy * dy) / this.segments;
  }

  Rope.prototype.applyForce = function (index, fx, fy) {
    if (index >= 0 && index < this.points.length && !this.points[index].pinned) {
      this.points[index].x += fx;
      this.points[index].y += fy;
    }
  };

  Rope.prototype.pluck = function (index, force) {
    // Apply sideways force to simulate plucking
    var idx = index || Math.floor(this.segments / 2);
    var spread = 3;
    for (var i = -spread; i <= spread; i++) {
      var pi = idx + i;
      if (pi > 0 && pi < this.segments) {
        var falloff = 1 - Math.abs(i) / (spread + 1);
        this.applyForce(pi, force * falloff * 0.5, force * falloff);
      }
    }
  };

  Rope.prototype.update = function (dt) {
    this.windTime += dt;

    // Verlet integration
    for (var i = 0; i < this.points.length; i++) {
      var p = this.points[i];
      if (p.pinned) continue;

      var prev = this.prevPoints[i];
      var vx = (p.x - prev.x) * this.damping;
      var vy = (p.y - prev.y) * this.damping;

      // Subtle wind
      var wind = Math.sin(this.windTime * 0.0005 + i * 0.3) * 0.02;

      prev.x = p.x;
      prev.y = p.y;
      p.x += vx + wind;
      p.y += vy + this.gravity;
    }

    // Distance constraints (multiple iterations for stability)
    for (var iter = 0; iter < 8; iter++) {
      for (var i = 0; i < this.segments; i++) {
        var a = this.points[i];
        var b = this.points[i + 1];
        var dx = b.x - a.x;
        var dy = b.y - a.y;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist === 0) continue;
        var diff = (dist - this.restLength) / dist * this.stiffness;
        var offsetX = dx * diff * 0.5;
        var offsetY = dy * diff * 0.5;

        if (!a.pinned) { a.x += offsetX; a.y += offsetY; }
        if (!b.pinned) { b.x -= offsetX; b.y -= offsetY; }
      }
    }
  };

  Rope.prototype.toSVGPath = function () {
    if (this.points.length < 2) return "";
    var d = "M" + this.points[0].x.toFixed(1) + "," + this.points[0].y.toFixed(1);
    // Smooth curve through all points using catmull-rom → cubic bezier
    for (var i = 0; i < this.points.length - 1; i++) {
      var p0 = this.points[Math.max(0, i - 1)];
      var p1 = this.points[i];
      var p2 = this.points[i + 1];
      var p3 = this.points[Math.min(this.points.length - 1, i + 2)];

      var cp1x = p1.x + (p2.x - p0.x) / 6;
      var cp1y = p1.y + (p2.y - p0.y) / 6;
      var cp2x = p2.x - (p3.x - p1.x) / 6;
      var cp2y = p2.y - (p3.y - p1.y) / 6;

      d += " C" + cp1x.toFixed(1) + "," + cp1y.toFixed(1) +
           " " + cp2x.toFixed(1) + "," + cp2y.toFixed(1) +
           " " + p2.x.toFixed(1) + "," + p2.y.toFixed(1);
    }
    return d;
  };

  // Get a point along the rope at t (0..1)
  Rope.prototype.getPointAt = function (t) {
    var idx = t * this.segments;
    var i = Math.floor(idx);
    var frac = idx - i;
    if (i >= this.segments) return { x: this.points[this.segments].x, y: this.points[this.segments].y };
    var a = this.points[i];
    var b = this.points[i + 1];
    return {
      x: a.x + (b.x - a.x) * frac,
      y: a.y + (b.y - a.y) * frac,
    };
  };

  // =============================================
  // LED particle helper
  // =============================================

  function createLED(color, r) {
    var g = document.createElementNS(NS, "g");
    g.setAttribute("opacity", "0");

    var glow = document.createElementNS(NS, "circle");
    glow.setAttribute("r", (r || 2) + 4);
    glow.setAttribute("fill", color);
    glow.setAttribute("opacity", "0.25");
    glow.setAttribute("filter", "url(#glow)");
    g.appendChild(glow);

    var main = document.createElementNS(NS, "circle");
    main.setAttribute("r", r || 2);
    main.setAttribute("fill", "white");
    main.setAttribute("opacity", "0.95");
    g.appendChild(main);

    var ring = document.createElementNS(NS, "circle");
    ring.setAttribute("r", (r || 2) + 1.5);
    ring.setAttribute("fill", "none");
    ring.setAttribute("stroke", color);
    ring.setAttribute("stroke-width", "1.5");
    ring.setAttribute("opacity", "0.6");
    g.appendChild(ring);

    document.getElementById("particles").appendChild(g);
    return g;
  }

  function moveLED(el, x, y) {
    for (var c = 0; c < el.children.length; c++) {
      el.children[c].setAttribute("cx", x);
      el.children[c].setAttribute("cy", y);
    }
  }

  // =============================================
  // Main
  // =============================================

  document.addEventListener("DOMContentLoaded", function () {
    var hero = document.getElementById("hero");
    var heroRect = hero.getBoundingClientRect();

    // Compute positions from DOM
    var folderLabel = document.querySelector(".folder-label");
    var folderRect = folderLabel.getBoundingClientRect();
    var originX = folderRect.left + folderRect.width / 2 - heroRect.left;
    var originY = folderRect.bottom - heroRect.top + 8;

    var platformIcons = document.querySelectorAll(".platform-icon");
    var targets = [];
    for (var i = 0; i < platformIcons.length; i++) {
      var r = platformIcons[i].getBoundingClientRect();
      targets.push({
        x: r.left + r.width / 2 - heroRect.left,
        y: r.top - heroRect.top - 4,
      });
    }

    // Create SVG path elements for each rope
    var pathEls = [];
    var linesGroup = document.getElementById("lines");
    for (var i = 0; i < targets.length; i++) {
      var path = document.createElementNS(NS, "path");
      path.setAttribute("fill", "none");
      // Skeleton icons get dimmer strings
      var isSkeleton = i === 0 || i === 6;
      path.setAttribute("stroke", isSkeleton ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.45)");
      path.setAttribute("stroke-width", isSkeleton ? "1.2" : "1.8");
      path.setAttribute("stroke-dasharray", "6,8");
      linesGroup.appendChild(path);
      pathEls.push(path);
    }

    // Create physics ropes
    var ropes = [];
    for (var i = 0; i < targets.length; i++) {
      ropes.push(new Rope(originX, originY, targets[i].x, targets[i].y, 20, 0.12));
    }

    // Let ropes settle into natural sag before first render
    for (var s = 0; s < 120; s++) {
      for (var i = 0; i < ropes.length; i++) {
        ropes[i].update(16);
      }
    }

    // Flowing dash offset per path
    var dashOffsets = [0, 0, 0, 0, 0];

    // ==============================
    // LED particles (bidirectional)
    // ==============================

    var ledColors = [
      "rgba(255,255,255,0.4)", // skeleton left
      "#FDE68A",               // Claude
      "#93C5FD",               // Gemini
      "#FDBA74",               // PocketPaw
      "#A5F3FC",               // Claude Code
      "#86EFAC",               // ChatGPT
      "rgba(255,255,255,0.3)", // skeleton right
    ];

    // Particle state: { el, ropeIndex, speed, offset, direction, time }
    var leds = [];

    for (var ri = 0; ri < ropes.length; ri++) {
      var color = ledColors[ri];

      var isSkel = ri === 0 || ri === 6;
      var downCount = isSkel ? 1 : 3;

      // Downward LEDs
      for (var p = 0; p < downCount; p++) {
        var led = createLED(color, 2);
        leds.push({
          el: led,
          ropeIndex: ri,
          duration: 2000 + Math.random() * 500,
          offset: ri * 300 + p * 800,
          direction: 1, // downward
          time: -(ri * 300 + p * 800), // negative = delay
        });
      }

      var upCount = isSkel ? 0 : 2;

      // Upward LEDs (dimmer)
      for (var p = 0; p < upCount; p++) {
        var ledUp = createLED(color, 1.5);
        ledUp.children[0].setAttribute("opacity", "0.15");
        ledUp.children[2].setAttribute("opacity", "0.4");
        leds.push({
          el: ledUp,
          ropeIndex: ri,
          duration: 2200 + Math.random() * 400,
          offset: 1000 + ri * 400 + p * 1100,
          direction: -1, // upward
          time: -(1000 + ri * 400 + p * 1100),
        });
      }
    }

    // ==============================
    // Bird (HTML div with CSS transforms)
    // ==============================

    var bird = document.getElementById("bird");
    var wing = document.getElementById("bird-wing");
    var birdOffX = 25;
    var birdOffY = 21;

    // Wing flap
    anime({
      targets: wing,
      d: [
        { value: "M-4,-4 Q-12,-20 -6,-8" },
        { value: "M-4,-4 Q-14,-2 -8,2" },
        { value: "M-4,-4 Q-12,-20 -6,-8" },
      ],
      duration: 300,
      easing: "easeInOutSine",
      loop: true,
    });

    // Bird positions
    var folderTopX = originX - birdOffX;
    var folderTopY = originY - 30 - birdOffY;
    // We'll get string positions dynamically from ropes
    var centerRopeMid = ropes[3].getPointAt(0.5);  // PocketPaw (index 3)
    var geminiRopeMid = ropes[2].getPointAt(0.45); // Gemini (index 2)

    var birdTimeline = anime.timeline({
      targets: bird,
      easing: "easeInOutQuad",
      loop: true,
    });

    birdTimeline.add({
      translateX: [-80, folderTopX],
      translateY: [-40, folderTopY],
      rotate: [10, 0],
      duration: 1500,
      delay: 1000,
      easing: "easeOutCubic",
    });

    birdTimeline.add({
      translateY: [folderTopY, folderTopY + 4],
      duration: 250,
      easing: "easeOutBounce",
    });

    birdTimeline.add({
      scaleX: [1, -1],
      duration: 350,
      easing: "easeInOutSine",
    });

    birdTimeline.add({
      scaleX: [-1, 1],
      duration: 350,
      delay: 500,
      easing: "easeInOutSine",
    });

    // Hop to center string — pluck it on landing
    birdTimeline.add({
      translateX: [folderTopX, centerRopeMid.x - birdOffX],
      translateY: [folderTopY + 4, centerRopeMid.y - birdOffY],
      rotate: [0, -5],
      duration: 800,
      easing: "easeInQuad",
      complete: function () {
        ropes[3].pluck(10, 12);
      },
    });

    birdTimeline.add({
      translateY: [centerRopeMid.y - birdOffY, centerRopeMid.y - birdOffY + 8],
      duration: 200,
      easing: "easeOutBounce",
    });

    birdTimeline.add({ duration: 900 });

    // Fly to PocketPaw icon
    birdTimeline.add({
      translateX: [centerRopeMid.x - birdOffX, targets[3].x - birdOffX],
      translateY: [centerRopeMid.y - birdOffY + 8, targets[3].y - 18 - birdOffY],
      rotate: [-5, 5],
      duration: 600,
      easing: "easeInOutQuad",
    });

    birdTimeline.add({
      translateY: [targets[3].y - 18 - birdOffY, targets[3].y - 14 - birdOffY],
      rotate: [5, 0],
      duration: 250,
      easing: "easeOutBounce",
    });

    birdTimeline.add({
      scaleX: [1, -1],
      duration: 300,
      delay: 400,
      easing: "easeInOutSine",
    });

    birdTimeline.add({
      scaleX: [-1, 1],
      duration: 300,
      delay: 700,
      easing: "easeInOutSine",
    });

    // Fly to Gemini string, pluck it
    birdTimeline.add({
      translateX: [targets[3].x - birdOffX, geminiRopeMid.x - birdOffX],
      translateY: [targets[3].y - 14 - birdOffY, geminiRopeMid.y - birdOffY],
      rotate: [0, -8],
      duration: 900,
      easing: "easeInOutCubic",
      complete: function () {
        ropes[2].pluck(9, 15);
      },
    });

    birdTimeline.add({
      translateY: [geminiRopeMid.y - birdOffY, geminiRopeMid.y - birdOffY + 6],
      duration: 200,
      easing: "easeOutBounce",
    });

    birdTimeline.add({ duration: 500 });

    birdTimeline.add({
      translateX: [geminiRopeMid.x - birdOffX, 1300],
      translateY: [geminiRopeMid.y - birdOffY + 6, -60],
      rotate: [-8, 15],
      duration: 1200,
      easing: "easeInCubic",
    });

    birdTimeline.add({
      translateX: -80,
      translateY: -40,
      rotate: 10,
      scaleX: 1,
      duration: 0,
    });

    // Platform bob
    anime({
      targets: ".platform-icon",
      translateY: [-2, 2],
      duration: 2000,
      delay: anime.stagger(300),
      direction: "alternate",
      loop: true,
      easing: "easeInOutSine",
    });

    // ==============================
    // Benchmark bars animate in
    // ==============================

    var bars = document.querySelectorAll(".bench-bar");
    var benchValues = document.querySelectorAll(".bench-value");

    // Initial fill
    setTimeout(function () {
      for (var i = 0; i < bars.length; i++) {
        bars[i].style.width = bars[i].dataset.value + "%";
      }
    }, 300);

    // Continuous subtle fluctuation — like live telemetry
    setInterval(function () {
      for (var i = 0; i < bars.length; i++) {
        var base = parseInt(bars[i].dataset.value);
        var jitter = Math.round((Math.random() - 0.5) * 4); // +/- 2
        var val = Math.max(0, Math.min(100, base + jitter));
        bars[i].style.width = val + "%";
        benchValues[i].textContent = val;
      }
    }, 2000);

    // ==============================
    // Mouse interaction
    // ==============================

    var mouse = { x: 0, y: 0, prevX: 0, prevY: 0, active: false };
    var mouseRadius = 60; // how close mouse needs to be to affect a point

    hero.addEventListener("mousemove", function (e) {
      var rect = hero.getBoundingClientRect();
      mouse.prevX = mouse.x;
      mouse.prevY = mouse.y;
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
      mouse.active = true;
    });

    hero.addEventListener("mouseleave", function () {
      mouse.active = false;
    });


    // Original mouse force (replaced below with spark-emitting version)
    function applyMouseForce() {}

    // ==============================
    // Space particles on string interaction
    // ==============================

    var sparks = [];
    var sparkPool = []; // reuse DOM elements
    var MAX_SPARKS = 80;
    var sparkAccum = 0; // accumulator for spawn throttle

    function getOrCreateSpark() {
      if (sparkPool.length > 0) {
        return sparkPool.pop();
      }
      var el = document.createElementNS(NS, "circle");
      el.setAttribute("r", "1.5");
      el.setAttribute("fill", "white");
      document.getElementById("particles").appendChild(el);
      return el;
    }

    function emitSparks(x, y, forceX, forceY, count) {
      var speed = Math.sqrt(forceX * forceX + forceY * forceY);
      if (speed < 0.3) return;

      for (var i = 0; i < count; i++) {
        if (sparks.length >= MAX_SPARKS) break;

        var angle = Math.random() * Math.PI * 2;
        var spread = 0.6 + Math.random() * 1.2;
        var vx = Math.cos(angle) * spread + forceX * 0.15;
        var vy = Math.sin(angle) * spread + forceY * 0.15;

        var el = getOrCreateSpark();
        var size = 0.8 + Math.random() * 1.8;
        el.setAttribute("r", size.toFixed(1));
        el.setAttribute("cx", x.toFixed(1));
        el.setAttribute("cy", y.toFixed(1));
        el.setAttribute("opacity", "1");
        el.setAttribute("fill", Math.random() > 0.6 ? "#FBBF24" : "white");

        sparks.push({
          el: el,
          x: x,
          y: y,
          vx: vx,
          vy: vy,
          life: 1.0,
          decay: 0.015 + Math.random() * 0.02,
          size: size,
        });
      }
    }

    function updateSparks(dt) {
      for (var i = sparks.length - 1; i >= 0; i--) {
        var s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.97; // friction
        s.vy *= 0.97;
        s.vy += 0.02; // tiny gravity drift
        s.life -= s.decay;

        if (s.life <= 0) {
          s.el.setAttribute("opacity", "0");
          sparkPool.push(s.el);
          sparks.splice(i, 1);
        } else {
          s.el.setAttribute("cx", s.x.toFixed(1));
          s.el.setAttribute("cy", s.y.toFixed(1));
          s.el.setAttribute("opacity", (s.life * s.life).toFixed(2));
          // shrink as they fade
          var r = s.size * s.life;
          s.el.setAttribute("r", Math.max(0.3, r).toFixed(1));
        }
      }
    }

    // Modify applyMouseForce to also emit sparks
    var _origApplyMouseForce = applyMouseForce;
    applyMouseForce = function () {
      if (!mouse.active) return;

      var forceX = (mouse.x - mouse.prevX) * 0.4;
      var forceY = (mouse.y - mouse.prevY) * 0.4;
      var maxForce = 6;
      forceX = Math.max(-maxForce, Math.min(maxForce, forceX));
      forceY = Math.max(-maxForce, Math.min(maxForce, forceY));

      var emitted = false;
      sparkAccum += Math.abs(forceX) + Math.abs(forceY);

      for (var ri = 0; ri < ropes.length; ri++) {
        var rope = ropes[ri];
        for (var pi = 1; pi < rope.points.length - 1; pi++) {
          var p = rope.points[pi];
          var dx = p.x - mouse.x;
          var dy = p.y - mouse.y;
          var dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < mouseRadius) {
            var falloff = 1 - dist / mouseRadius;
            falloff = falloff * falloff;
            rope.applyForce(pi, forceX * falloff, forceY * falloff);

            // Emit sparks at contact points
            if (!emitted && sparkAccum > 2 && dist < mouseRadius * 0.6) {
              var spd = Math.sqrt(forceX * forceX + forceY * forceY);
              var count = Math.min(3, Math.floor(spd * 0.8));
              if (count > 0) {
                emitSparks(p.x, p.y, forceX, forceY, count);
                emitted = true;
                sparkAccum = 0;
              }
            }
          }
        }
      }
    };

    // ==============================
    // Physics render loop
    // ==============================

    var lastTime = performance.now();

    function frame(now) {
      var dt = Math.min(now - lastTime, 32); // cap at ~30fps min
      lastTime = now;

      // Apply mouse force before physics step
      applyMouseForce();

      // Update rope physics
      for (var i = 0; i < ropes.length; i++) {
        ropes[i].update(dt);
        var d = ropes[i].toSVGPath();
        pathEls[i].setAttribute("d", d);

        // Animate dash offset for flowing dashes
        dashOffsets[i] -= dt * 0.014;
        pathEls[i].setAttribute("stroke-dashoffset", dashOffsets[i].toFixed(1));
      }

      // Update space sparks
      updateSparks(dt);

      // Update LED particles
      for (var li = 0; li < leds.length; li++) {
        var led = leds[li];
        led.time += dt;

        if (led.time < 0) {
          led.el.setAttribute("opacity", "0");
          continue;
        }

        var progress = (led.time % led.duration) / led.duration;

        // Fade in/out at edges
        var opacity;
        if (progress < 0.1) opacity = progress / 0.1;
        else if (progress > 0.85) opacity = (1 - progress) / 0.15;
        else opacity = 1;

        if (led.direction === -1) {
          opacity *= 0.7; // dimmer for upward
          progress = 1 - progress;
        }

        led.el.setAttribute("opacity", opacity.toFixed(2));

        var pt = ropes[led.ropeIndex].getPointAt(progress);
        moveLED(led.el, pt.x.toFixed(1), pt.y.toFixed(1));
      }

      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);

    // ==============================
    // Resize: reposition rope endpoints
    // ==============================

    var resizeTimer;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        var newHeroRect = hero.getBoundingClientRect();
        var newFolderRect = folderLabel.getBoundingClientRect();
        var newOriginX = newFolderRect.left + newFolderRect.width / 2 - newHeroRect.left;
        var newOriginY = newFolderRect.bottom - newHeroRect.top + 8;

        for (var i = 0; i < ropes.length; i++) {
          // Update start pin (folder)
          ropes[i].points[0].x = newOriginX;
          ropes[i].points[0].y = newOriginY;
          ropes[i].prevPoints[0].x = newOriginX;
          ropes[i].prevPoints[0].y = newOriginY;

          // Update end pin (platform icon)
          var iconEl = platformIcons[i];
          if (iconEl) {
            var ir = iconEl.getBoundingClientRect();
            var ex = ir.left + ir.width / 2 - newHeroRect.left;
            var ey = ir.top - newHeroRect.top - 4;
            var last = ropes[i].segments;
            ropes[i].points[last].x = ex;
            ropes[i].points[last].y = ey;
            ropes[i].prevPoints[last].x = ex;
            ropes[i].prevPoints[last].y = ey;
          }
        }
      }, 150);
    });
  });
})();
