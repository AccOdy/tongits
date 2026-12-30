# Tongits web

Static site. No build step, no server, no environment variables.

## Deploy to Vercel

Option 1, command line (from this folder):

    npm i -g vercel
    vercel --prod

Option 2, GitHub: push this folder to a repo, then on vercel.com choose
Add New > Project, import the repo, keep "Framework Preset: Other", and Deploy.

## Test on your computer

    python3 -m http.server 8000 -d public

## Files

    public/index.html      screens
    public/style.css       layout for phone, tablet and desktop
    public/js/game.js      rules, bots, player actions
    public/js/net.js       online rooms (public MQTT relays)
    public/js/ui.js        drawing, controls, animation, sound
    public/cards, sounds   assets taken from the v28 .exe

Online rooms use the same message format as the v28 .exe, so both can share a room.
