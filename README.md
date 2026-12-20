# The Long Afternoon

An explorable, single-player garden made for RarePark. Open the site to explore the lake, wildlife, picnic café and flower walks.

The published game is the self-contained `index.html`. Its source and embedded assets are in `src/`.

To rebuild after editing the source, run `npm ci` in `src/`, then run `node build.cjs` there. This regenerates the root `index.html`.

Third-party licenses and asset credits are embedded in the published HTML.

## A first walk

Tap a portrait or use G for field notes. The guides introduce themselves one at a time. Choose Quiet walks in the notebook to turn hints off. Progress and that preference stay in this browser. Your picnic bag lasts for this visit.

- At Rose Walk, sweep over the arch and tap a falling petal. The Catch button also works. Take the petal to June for a rose latte.
- At the café, tap a 3D item or its label to pack it. Pick coffee, choose Pack & brew, select a recipe, then hold down on the scene or choose Pour. Take a sip and put the rest in your bag. You can also tap food on your picnic blanket.
- Visit Biscuit or Pip from the map. Drag across their fur or use the scratch button. Biscuit can join you on a walk or play fetch where there is space for a throw.
- Complete the five optional field notes in any order to unlock Petals on the water. You can replay it from the notebook.

## Testing

With Chrome installed, run `node playtest.cjs` or `node playtest.cjs --mobile` from `src/` after building. These checks use the shipping HTML and an empty browser profile.

## Design notes

The optional activities and unlimited refills draw on [Project Horseshoe’s report on coziness](https://projecthorseshoe.com/reports/featured/ph17r3.htm). The guides give local hints and let players skip ahead. [Andersen and colleagues](https://grail.cs.washington.edu/wp-content/uploads/2015/08/andersen2012tio.pdf) found tutorial benefits varied with game complexity.

The arch bends where the player brushes it, strokes affect the animal’s posture, and letting go of the pot stops the pour. These decisions follow [research on the connection between actions and feedback](https://people.csail.mit.edu/dkao/pdf/3613904.3642656.pdf). For the branch motion, see [Ryan Juckett on damped springs](https://www.ryanjuckett.com/damped-springs/).

The guide portraits were created with built-in ImageGen. See [the original prompt](src/guides-prompt.txt) and [portrait sheet](src/guides.png).

[Willow Light](src/willow-light.mp3) is the two-minute instrumental loop in Sound & play. It was generated once with ElevenLabs Music v2.5 (generation `1ddjzvBInoT3Jb4IKhMo`), then balanced and joined for continuous playback. Its slider is independent of the four nature and movement controls. The music eases down automatically when you play the bells.
