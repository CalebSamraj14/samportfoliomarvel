# Caleb Samraj D — Cinematic Portfolio

A film-style interactive portfolio built with **Vite**, **plain JavaScript**, and **Three.js** for desktop Chrome (`1440×900`).

**Software Developer | Python & AI-Integrated Applications | Data Analytics & Automation**  
Web apps, AI automation bots, and data analytics, built in Chennai.

## Highlights

- **Comic Opening Sequence**: Full-page comic artwork with detail-to-full pullbacks, golden-light melt transitions, dark-red-to-gold progression, yellow comic sound lettering (`CLACK!`, `THUD!`, `ZAP!`, `SHIP!`), and an 8-frame typing flipbook.
- **Layered Monitor Transition**: Separated foreground subject and filled-in room background with the **live 3D corridor running behind the monitor glass** and a smooth ~2.6s over-the-shoulder glide into the screen.
- **Single-Spline 3D Title Reveal**: Original chunky capital `CALEB` letters cut as deep holes through a brushed metal plate with `PORTFOLIO` beside it in solid metal letters. One arc-length-parameterized `CatmullRomCurve3` spline flies through the picture-lined corridor and pulls back as the backdrop transitions from black to `#D4121A` crimson red.
- **60 fps Side-by-Side Cutout Walk**: Green-screen keyed and despilled video (`walk-sbs.mp4`) rendered with a soft shadow on the red wall while the `CALEB` plate lifts to the top-left logo, `PORTFOLIO` swings shut letter by letter, and the job title plaque swings open.
- **Interactive Post-Intro Experience**: Mouse-following metallic specular light, tabbed **Portfolio Dossier** matching the crimson/obsidian/gold theme featuring:
  - **About** (Professional Summary & key stats)
  - **Technical Skills** (Languages, Data Analytics, AI & Automation, Database & Backend, Embedded & IoT, Tools)
  - **Internship Experience** (Software Developer Intern, Larsen & Toubro (L&T) · 2025)
  - **Projects** (AI-Powered IT Incident Management System, IoT-Based Weather Monitoring System, LFSR-Based Pseudo-Random Sequence Generator)
  - **Education & Certifications** (B.E. ECE Saveetha Engineering College, HSC, SSLC, NPTEL IoT & Cloud Computing, TechVedhu Academy)
  - **Contact** (Email, Phone, GitHub, LinkedIn + copy email)
- **Controls & Accessibility**: `Skip intro` button, `R` to replay, `V` to toggle the camera spline speed profile plot, and `prefers-reduced-motion: reduce` support.

## Local Development

```bash
npm install
npm run dev
```

Open the localhost URL in desktop Chrome (`1440×900`).

## Production Build

```bash
npm run build
npm run preview
```

## Deployment (Vercel)

This repository includes `vercel.json` preconfigured for Vite (`dist` output). Connect the GitHub repository in Vercel or run:

```bash
vercel --prod
```

## Contact

- **Email**: [calebsamraj0@gmail.com](mailto:calebsamraj0@gmail.com)
- **GitHub**: [github.com/CalebSamraj14](https://github.com/CalebSamraj14)
- **LinkedIn**: [linkedin.com/in/caleb-samraj-d](https://www.linkedin.com/in/caleb-samraj-d)
