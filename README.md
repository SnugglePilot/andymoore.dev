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

# John CompanAI: a smaller viewport, so the text is readable at card size
node tools/shot.mjs https://snugglepilot.github.io/john-companai/ images/john-companai.jpg --size 960x600 --width 800 --wait 4000

# Suckers!: wait for the title screen to settle
node tools/shot.mjs https://camo.radialgames.com images/suckers.jpg --width 800 --wait 5000
```

VanChat's card is the app icon, not a screenshot: the 1024px iOS icon from the `vanchat` repo, widened to the card shape with the icon's own background colour:

```sh
sips -Z 500 ios/VanChat/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png --out images/vanchat.png
sips -p 500 800 --padColor 00C9E3 images/vanchat.png
```

Rabbitat has no public address, so its card has no link and its image comes from the game's own screenshot tool, run in the `rabbitat` repo (the title's moon is random, so each capture differs):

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
