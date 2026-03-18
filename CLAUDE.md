# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Static marketing site for [Soul Protocol](https://github.com/qbtrix/soul-protocol) — a landing page with interactive hero animation and a full whitepaper. Deployed to GitHub Pages at soul.qbtrix.com.

## Development

No build step, no dependencies, no package manager. Open `index.html` in a browser to preview. Deployment is automatic via GitHub Actions on push to `main`.

## Architecture

**Pure static site** — vanilla HTML/CSS/JS with no framework or bundler.

- `index.html` — Landing page. Sections numbered 01–05: Problem, Solution, Proof, Get Started, CTA. Uses a Swiss/International Typographic grid layout (asymmetric 2-column: marker + main).
- `whitepaper.html` — Self-contained whitepaper (14 sections) with its own inline `<style>` block and sidebar navigation. Does not share `style.css`.
- `style.css` — Design system for the landing page. CSS custom properties in `:root` define the color palette (orange-centric), typography (Instrument Serif / DM Sans / JetBrains Mono), and 8px unit grid. Responsive breakpoint at 768px collapses the 2-column grid to single column.
- `hero.js` — Interactive hero animation using verlet-integrated rope physics for connection strings between a central `.soul` folder icon and platform icons. Includes: bird SVG animated via anime.js timeline, LED particles flowing along ropes, mouse-driven string interaction with spark effects, benchmark bar jitter. Depends on anime.js loaded from CDN.
- `page.js` — Scroll-triggered reveal animations via IntersectionObserver, animated stat counters (ease-out cubic), and thread dash-offset animation. No external dependencies.

## Key Conventions

- The hero section physics (ropes, bird, LEDs, sparks) are tightly coupled to DOM element positions computed at DOMContentLoaded. Changes to hero HTML structure require corresponding updates in `hero.js`.
- The whitepaper has its own complete styling inline — it does not use `style.css`. Style changes to the landing page do not affect the whitepaper and vice versa.
- External dependency: only anime.js v3.2.2 via CDN (`hero.js` bird animation and platform bob).
- Google Fonts loaded: Instrument Serif, DM Sans, JetBrains Mono.
- CNAME file points to `soul.qbtrix.com`.
