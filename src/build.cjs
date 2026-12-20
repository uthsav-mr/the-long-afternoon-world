const fs = require('fs')
const esbuild = require('esbuild')
const read = name => fs.readFileSync(name, 'utf8')

async function build() {
  const bundle = await esbuild.build({
    entryPoints: ['garden.js'],
    format: 'iife',
    write: false,
    minify: true,
    bundle: true,
    target: 'es2020'
  })
  const licenses = ['three', '@fontsource/dm-sans', '@fontsource/cormorant-garamond']
    .map(name => read('node_modules/' + name + '/LICENSE')).join('\n')
  const code = [read('sound.js'), read('peers.js'), bundle.outputFiles[0].text]
    .join('\n;\n').replace(/<\/script/gi, '<\\/script')
  const portraits = await require('sharp')('guides.png').resize(768).webp({quality:91}).toBuffer()
  const music = fs.readFileSync('willow-light.mp3').toString('base64')
  const html = read('index.html')
    .replace('/* SCORE */', () => 'window.SCORE="' + music + '";')
    .replace('/* GUIDES */', () => read('guides.css').replace('PORTRAITS', 'data:image/webp;base64,' + portraits.toString('base64')))
    .replace('/* DATA */', () => 'window.ART=' + read('assets.json') + ';window.NATURE=' + read('nature.json') + ';window.ACTORS=' + read('actors.json') + ';')
    .replace('/* CODE */', () => code)
    .replace('/* CREDITS */', () => licenses + '\n\nCC0 animal and walker rigs from Tevy https://tevy.dev/models.\nCC0 recordings from WhisperingEarth https://freesound.org/people/WhisperingEarth/sounds/798842/ and SoundsLikeYukon https://freesound.org/people/SoundsLikeYukon/sounds/758708/.\nCC0 materials and sky from Poly Haven, polyhaven.com. Foliage atlases created using built-in ImageGen.\n' + read('prompts.json'))
  fs.writeFileSync('../index.html', html)
}
build().catch(error => { console.error(error); process.exitCode = 1 })
