# Battle artwork

The immersive battle screen uses two original assets generated with the built-in
imagegen tool from the approved Apothecary Quest concept mockup. They contain no
interface text. Questions, answers, meters, frames, feedback and animation are live
SwiftUI/Canvas views in `App/Battle.swift`. The web battle uses copies of the same
assets in `../annastudy/assets/battle/` with live HTML controls and Canvas actors. The existing pixel wizard is drawn in
Canvas; later enemy waves and equipped companions keep their existing symbols.

- `../mobile/ios/App/App/Assets.xcassets/BattleForest.imageset/forest.png`
- `../mobile/ios/App/App/Assets.xcassets/BattleViper.imageset/viper.png`

## Generation prompts

Forest: Portrait production mobile game background in crisp detailed pixel art,
matching the approved mockup. Moonlit navy and teal pine forest, indigo mountains,
pale gold moon at upper right, horizontal mossy violet stone battle platform at
54% height, turquoise mushrooms and golden fireflies at the edges. Quiet dark navy
upper and lower regions for native controls. No text, interface, frames, wizard,
snake, creatures or characters.

Viper: Full-body coiled emerald and olive-green bog viper on a genuinely transparent
background, crisp detailed 16-bit pixel art, facing left. Curved S-shaped neck,
yellow-green belly, tiny gold eyes and small red forked tongue. Friendly fantasy
adventure tone, restrained shading, transparent padding, no scenery, text, frame,
interface, limbs or accessories.
