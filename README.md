# andymoore.dev

Personal site listing my projects. Served by GitHub Pages at https://andymoore.dev.

## The rocket

`images/rocket.png` is the orange rocket from ROCKETSROCKETSROCKETS, cut from the game's sprite sheet (`Assets/Arts/Data/Skins/None/rocketSprites.png` in the `RadialGames/Rockets` repo, bottom-left of the 4x4 grid). The sheet has 16 colours; to use another, cut its 256x512 cell to the same 208x506 crop and replace the file.

## Card screenshots

`tools/shot.mjs` takes a screenshot of a site (or of `index.html`) with headless Chrome. It needs Node 22+ and Chrome, and nothing else. All options are listed at the top of the file.

The project card images are 800x500. To refresh one:

```sh
# EelNet: wait for the intro animation
node tools/shot.mjs https://eelnet.dev images/eelnet.jpg --width 800 --wait 6000

# Terns: "d" closes the hangar doors on the title screen
node tools/shot.mjs https://terns.radialgames.com images/terns.jpg --width 800 --wait 4000 --keys d --settle 5000

# SnuggleBugs: hide the level menu and centre the logo over the bowl
node tools/shot.mjs https://bugbowl.radialgames.com images/bugbowl.jpg --width 800 --wait 5000 \
  --css '#levels, #credits-button { display: none !important; } #stage { transform: translate(-50%, -50%) scale(1.1112) !important; } #menu .logo { top: 37%; bottom: auto; left: 6%; width: 88%; height: auto; translate: 0 -50%; }'

# Suckers!: wait for the title screen to settle
node tools/shot.mjs https://camo.radialgames.com images/suckers.jpg --width 800 --wait 5000

# What'll it be, ↨εφδ∩? (the barspace repo): wait for the title screen
node tools/shot.mjs https://radialgames.github.io/barspace/ images/barspace.jpg --width 800 --wait 5000

# Lossif: enlarge the 16:9 picture to fill the 16:10 card
node tools/shot.mjs https://radialgames.github.io/lossif/ images/lossif.jpg --width 800 --wait 4000 --css 'canvas { transform: scale(1.1112); }' --settle 500
```

VanChat's card is the app icon, not a screenshot: the 1024px iOS icon from the `vanchat` repo, widened to the card shape with the icon's own background colour:

```sh
sips -Z 500 ios/VanChat/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png --out images/vanchat.png
sips -p 500 800 --padColor 00C9E3 images/vanchat.png
```

John CompanAI's card is the Crown's portrait from the site's Setup page, not a screenshot. The page below lays the live drawing on the site's paper colour, tilted and shadowed the way the site shows it:

```sh
node tools/shot.mjs 'data:text/html,<body style="margin:0;height:100vh;display:grid;place-items:center;background:rgb(233 237 243)"><img src="https://snugglepilot.github.io/john-companai/img/the-crown.svg" style="height:84vh;border-radius:3px;rotate:1.2deg;box-shadow:0 2px 3px rgb(20 27 51/.25),0 16px 36px -14px rgb(20 27 51/.45)">' \
  images/john-companai.jpg --size 800x500 --wait 1500 --quality 90
```

Radial Games' card is the studio logo itself: `images/radialgames.png` is a copy of `art/logo-radial-white_x2.png` from the `radialgames.com` repo. It is white on transparent, so the card sets the backdrop (the site's own `#0c0407`) and the `logo` class keeps the image whole and centred instead of cropping it.

Cards in the Workshop section have no links, on purpose. Rabbitat has no public address, so its image comes from the game's own screenshot tool, run in the `rabbitat` repo (the title's moon is random, so each capture differs):

```sh
npm run shot -- --url '/?title=1' --size 1280x800 --out /tmp/rabbitat.png \
  --eval "document.querySelectorAll('.build-mark').forEach(e => e.style.display = 'none')"
sips -s format jpeg -s formatOptions 85 -z 500 800 /tmp/rabbitat.png --out images/rabbitat.jpg
```

To check this page after an edit (`--reduced-motion` skips the rocket's flight):

```sh
node tools/shot.mjs index.html /tmp/page.png --full --reduced-motion
node tools/shot.mjs index.html /tmp/about-dark.png --clip "#about" --dark --reduced-motion
```
