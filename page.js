/* page.js — Scroll-triggered reveals and animated counters
 * Uses IntersectionObserver for performant scroll detection.
 * Counters animate up when stats section enters viewport.
 * Thread dash offsets animate continuously.
 */

(function () {
  "use strict";

  // ==============================
  // Scroll-triggered reveals
  // ==============================

  var observer = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          // Don't unobserve — allow re-triggering is fine, but we keep it simple
        }
      });
    },
    {
      threshold: 0.15,
      rootMargin: "0px 0px -40px 0px",
    }
  );

  document.querySelectorAll(".reveal").forEach(function (el) {
    observer.observe(el);
  });

  // ==============================
  // Animated counters
  // ==============================

  var countersAnimated = false;

  var statsObserver = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting && !countersAnimated) {
          countersAnimated = true;
          animateCounters();
        }
      });
    },
    { threshold: 0.3 }
  );

  var statsSection = document.getElementById("proof");
  if (statsSection) {
    statsObserver.observe(statsSection);
  }

  function animateCounters() {
    var counters = document.querySelectorAll(".stat-number[data-target]");

    counters.forEach(function (el) {
      var target = parseFloat(el.dataset.target);
      var suffix = el.dataset.suffix || "";
      var prefix = el.dataset.prefix !== undefined ? el.dataset.prefix : "";
      var isFloat = String(target).includes(".");
      var duration = 1600;
      var startTime = null;

      function step(timestamp) {
        if (!startTime) startTime = timestamp;
        var progress = Math.min((timestamp - startTime) / duration, 1);

        // Ease out cubic
        var eased = 1 - Math.pow(1 - progress, 3);
        var current = eased * target;

        if (isFloat) {
          el.textContent = prefix + current.toFixed(1) + suffix;
        } else {
          el.textContent = prefix + Math.round(current).toLocaleString() + suffix;
        }

        if (progress < 1) {
          requestAnimationFrame(step);
        }
      }

      requestAnimationFrame(step);
    });
  }

  // ==============================
  // Thread dash animation
  // ==============================

  var threads = document.querySelectorAll(".thread-line");
  var offset = 0;

  function animateThreads() {
    offset -= 0.3;
    threads.forEach(function (line) {
      line.setAttribute("stroke-dashoffset", offset.toFixed(1));
    });
    requestAnimationFrame(animateThreads);
  }

  if (threads.length > 0) {
    requestAnimationFrame(animateThreads);
  }
})();
