/**
 * What to make for her, one entry per asset (docs/素材规格与提示词.md is
 * written from this, and so is the Asset Guide page): where it appears, its
 * dimensions, the constraints a clip must follow, and a prompt to copy into
 * an image or video tool. We do not create the pictures: the user does, with
 * their preferred tool.
 *
 * Everything starts from one character: her character design portrait, then
 * her three-view turnaround. Every later picture and clip is made with those
 * as references, so she remains the same person everywhere.
 */

/**
 * The six starter templates: our Whale Girl four ways (anime, a photographed
 * real cosplayer, chibi, pixel art), and a photorealistic girlfriend and
 * boyfriend. Each has its own character, visual style, scenes, and opening.
 */
export type GuideStyle = 'anime' | 'real' | 'chibi' | 'pixel' | 'gf' | 'bf'

export const GUIDE_STYLES: GuideStyle[] = ['anime', 'real', 'chibi', 'pixel', 'gf', 'bf']

interface Template {
  label: string
  /** The character, described in enough detail for a character design portrait. */
  who: string
  /** How every picture is rendered, stated once per prompt. */
  look: string
  /** The small self standing on the chat box. */
  chibi: string
  /** Our Whale Girl: the three must-haves, and her tail in every clip. */
  whale: boolean
  /** He, not she. */
  he: boolean
  purpose: string
  /** Where the desktop scenes are, and how they move. */
  scene: Record<'窗边' | '窗外' | '远处' | '窗外动' | '夜景' | '夜景动' | '色调' | '皮肤底', string>
  /** The opening clip: how they come on. */
  opening: string
  /** Stated in every clip prompt (clips have no visual-style line): pixel art keeps its grid. */
  clip?: string
}

const DRAWN_LOOK = 'High-quality anime illustration in a polished Japanese animation style, with clean, refined linework, soft layered lighting and shading, intricate details in the clothing fabrics, embroidery, and accessories, high detail, and high definition.'
const REAL_LOOK = 'High-end commercial photography, photorealistic person, realistic skin and fabric textures, expertly crafted clothing, soft studio lighting, and high definition; use a slightly low camera angle for full-body shots to make the legs look longer; no illustrated look and no plastic appearance.'
const DRAWN_CHIBI = 'a chibi character, approximately two heads tall, with a large head and small body and a cute rounded design'
const REAL_CHIBI = 'a chibi resin figurine (Nendoroid-like texture), approximately two heads tall, with a large head and small body, photographed as a realistic macro shot'

/** Pixel art (docs/像素动画设计.md §11): crisp squares, few colours, and a clip keeps its grid. */
const PIXEL_LOOK = '16-bit pixel art, like SNES-era character illustrations and scenes: crisp square pixel edges, uniform pixel size, a limited palette (no more than 32 colors), flat color blocks with a small amount of regular dithering, no anti-aliasing, no blurring, no gradient noise, and no photorealistic lighting; intricate details and clean outlines. For video: maintain the pixel-art style and a constant pixel size throughout, move one pixel at a time from frame to frame, and use no smooth interpolation or motion blur.'
const PIXEL_CHIBI = 'a chibi pixel-art character, approximately two heads tall, with a large head and small body, proportions of approximately 32 × 48 pixels, and a cute rounded design'

const PIXEL_SEA: Template['scene'] = {
  窗边: 'by the window of a pixel-art seaside cottage',
  窗外: 'a calm pixel-art sea, several blocky clouds, and a small lighthouse in the distance',
  远处: 'pixel-art sea',
  窗外动: 'the pixel-art sea outside the window sparkles one pixel at a time, and the blocky clouds move extremely slowly',
  夜景: 'a pixel-art starry sky and a pixel-art sea beneath moonlight',
  夜景动: 'pixel-art stars twinkle, and the moonlit sea sparkles one pixel at a time',
  色调: 'primarily sea blue and white with a little coral pink, with no more than 32 colors in the palette',
  皮肤底: 'a top-down view of shallow pixel-art seawater, with several one-pixel-wide pale ripples and sparse pixel-art points of light, colored very pale sea blue fading to white in flat color blocks',
}

const SEA: Template['scene'] = {
  窗边: 'by a window overlooking the sea',
  窗外: 'a calm daytime sea and several clouds',
  远处: 'sea',
  窗外动: 'the sea outside the window shimmers faintly, and the clouds move extremely slowly',
  夜景: 'a starry sky and a sea beneath moonlight',
  夜景动: 'stars twinkle faintly, and slow ripples of light move across the moonlit sea',
  色调: 'primarily sea blue and white',
  皮肤底: 'a top-down view of calm, shallow seawater, with extremely faint ripples and a few patches of light, in a soft gradient from very pale sea blue to white',
}

const WHALE_PURPOSE = 'This is one of the Whale Girl character assets designed for deepseek-harness. Requirements:'

/**
 * Our Whale Girl (original, adult; no maid outfit). The three things every
 * picture of her keeps are in each version: the whale-tail hair accessory on
 * top of her head, the DeepSeek whale logo on her skirt, the blue whale tail
 * behind her.
 */
const TEMPLATES: Record<GuideStyle, Template> = {
  anime: {
    label: 'Anime Whale Girl',
    who: [
      'An adult female Whale Girl, approximately twenty-two years old, rendered as a beautiful anime-style character illustration. She has a tall, slender figure of approximately eight heads in height, elegant shoulders and neckline, a high, narrow waist, and long, straight legs, with the overall proportions of an adult female character in a fashion illustration.',
      'She has waist-length silver-white hair, soft and lustrous, with the ends gradually transitioning into a clear, pale sea blue as though soaked in seawater. Light, side-swept bangs fall across her forehead, with two long, fine locks framing her face. A thin three-strand braid sits in front of her left ear, finished with a small pearl at its end.',
      'She has a small oval face and delicate features. Her eyes are a clear, pale sea-green, with irises that transition from deep teal around the outer edge to a translucent light green at the center, scattered with tiny rippling-water highlights. Her eyelashes are long and fine, the outer corners of her eyes lift slightly, and her expression is gentle and lively, with a faint smile at the corners of her mouth.',
      'A silver, openwork whale-tail hair accessory is worn at a slant on the upper right side of her head. Its two flukes sweep upward, their surfaces inlaid with a row of tiny pearls and sea-blue rhinestones, and two short pearl tassels hang from its tip.',
      'She wears a formal dress inspired by ocean waves. The bodice is a fitted, pearl-white satin top with a stand collar and no sleeves. A ring of fine silver-thread wave embroidery circles the neckline, and a row of small mother-of-pearl buttons runs down the chest. A short, sheer, deep-ocean-blue tulle capelet drapes over her shoulders, its edges gently curled like breaking waves. A fine silver chain belt with a small seashell clasp at the center cinches her slender waist.',
      'The skirt has an asymmetrical high-low cut: the front hem falls above the knees, while the back reaches her ankles. Layers of tulle form the skirt, transitioning gradually from pearl white at the waist through misty blue and sea blue to deep ocean blue at the bottom, like the progression from a shallow shore into the deep sea. Tiny silver sequins along the hem shimmer like light on the water. The small DeepSeek blue whale logo is embroidered in silver-blue silk thread on the lower-left front of the skirt, approximately palm-sized and clearly visible.',
      'She wears nearly transparent, pale, sheer stockings and silver-white, strappy high-heeled sandals, each ankle strap decorated with a small pearl.',
      'A delicate pearl choker circles her neck, with a translucent sea-glass teardrop pendant hanging at its center. She wears a small silver whale-tail earring on each ear and a fine silver chain bracelet on her left wrist.',
      'A long, flowing, deep-ocean-blue whale tail extends from behind her waist, reaching her calves. It has a soft, silken sheen and curves gracefully to one side. Its pale-blue underside bears several parallel fine white lines resembling the ventral grooves of a blue whale. Two broad flukes spread from its tip, their edges fading into translucent pale cyan.',
      'Her demeanor is gentle, elegant, and lively, like a songstress performing by the sea beneath moonlight. The palette consists primarily of pearl white, silver white, misty blue, sea blue, and deep ocean blue, accented with silver; do not use gold.',
      'Avoid: short or stocky proportions, short legs, an oversized head with a small body, disproportionate anatomy, cheap or crude clothing, and a plastic appearance.',
    ].join('\n'),
    look: DRAWN_LOOK, chibi: DRAWN_CHIBI, whale: true, he: false, purpose: WHALE_PURPOSE, scene: SEA,
    opening: 'A wave surges up from the bottom of the frame and scatters into spray. She leaps lightly out of the wave, turns half a circle with her whale tail tracing an arc behind her, lands steadily, smiles and waves at the camera, then holds the pose in the final frame. The spray is translucent sea blue and sparkles as it falls.',
  },
  real: {
    label: 'Photorealistic Whale Girl',
    who: [
      'Photorealistic live-action photography, a commercial-quality cosplay character design sheet showing a tall, slender adult Asian female cosplayer portraying a blue Whale Girl. She is approximately twenty-three years old and about 172 cm tall, with nine-head-tall proportions, elegant shoulders and neckline, a high, narrow waist, long straight legs, and a poised, upright posture.',
      'She wears a waist-length silver-white wig with smooth, lustrous hair and translucent pale-sea-blue highlights at the ends. Light side-swept bangs and two long, fine locks frame her face. A thin three-strand braid sits in front of her left ear, tied at the end with a genuine pearl.',
      'She has an oval face with delicate, sculpted features and wears pale sea-green colored contact lenses. Her makeup is sheer and refined: a flawless base, a touch of pale-blue pearlescent eyeshadow at the outer corners, a few tiny sparkles on the lower eyelids, and peach-colored lip gloss. Her expression is gentle and bright.',
      'A silver-blue whale-tail hair accessory is worn at a slant on the upper left side of her head (the right side of the front view, on the same side as the braid). Its two flukes sweep upward, with two short pearl tassels hanging from its tip.',
      'She wears a custom formal dress inspired by ocean waves. The bodice is a fitted, pearl-white silk-satin top with a stand collar and no sleeves. Fine wave patterns are hand-embroidered in silver thread around the neckline, and a row of mother-of-pearl buttons runs down the chest. A short, deep-ocean-blue organza capelet drapes over her shoulders, its edges shaped into gently curling waves. A fine silver chain belt with a seashell clasp at the center cinches her slender waist.',
      'The high-low skirt of layered organza falls from above the knees at the front to her ankles behind her, with pearl white transitioning through misty blue and sea blue to deep ocean blue, edged in silver sequins. Only one palm-sized DeepSeek blue whale embroidery appears on the right-front of the skirt (the left side of the front view).',
      'She wears nearly transparent, pale skin-toned sheer stockings and silver-white, strappy high-heeled sandals, each ankle strap decorated with a small pearl.',
      'A delicate pearl choker circles her neck, with a translucent sea-glass teardrop pendant hanging at its center. She wears a small silver whale-tail earring on each ear and a fine silver chain bracelet on her left wrist.',
      'A long, deep-ocean-blue whale-tail prop is attached behind her waist. Its outer layer is stretch satin with a soft sheen, and an internal support gives it a naturally elegant curve. It reaches her calves. Its pale-blue underside is sewn with several parallel fine white stripes. Two broad flukes form the tip, with gradient, translucent pale-cyan stiff tulle at their edges.',
      'Her demeanor is gentle, elegant, and lively. The palette consists primarily of pearl white, silver white, misty blue, sea blue, and deep ocean blue, accented with silver; do not use gold. The costume is expertly crafted, with realistic, finely detailed fabric textures, photographed as high-end commercial cosplay.',
      'Avoid: short or stocky proportions, short legs, an oversized head with a small body, disproportionate anatomy, cheap or crude clothing, and a plastic appearance.',
    ].join('\n'),
    look: REAL_LOOK, chibi: REAL_CHIBI, whale: true, he: false, purpose: WHALE_PURPOSE, scene: SEA,
    opening: 'A string of translucent bubbles and several sea-blue ribbons of light rise from the bottom of the frame, as though looking upward from underwater. More bubbles gather, then gently disperse at the center of the frame. She walks out of the light, gives the whale-tail prop behind her a gentle flick, forms a small whale-tail gesture with her hands in front of her chest, smiles at the camera, and holds the pose in the final frame. The bubbles and ribbons of light have realistic textures; do not make them cartoonish.',
  },
  chibi: {
    label: 'Chibi Whale Girl',
    who: [
      'A chibi anime character with an approximately two-head-tall body: her head and body are roughly the same size, with a round face, tiny short arms and legs, and a cute, rounded yet detailed design. She is a chibi depiction of an elegant adult Whale Girl.',
      'Fluffy silver-white hair falls to her waist, with the ends fading into translucent pale sea blue and a single cowlick sticking up from the top of her head. A tiny three-strand braid sits in front of her left ear, finished with a small pearl.',
      'Her enormous pale sea-green eyes occupy one-third of her face, each containing two star-like highlights and a ring of rippling-water reflections. Her tiny mouth often opens in a smile, and her cheeks have two round patches of pink blush.',
      'An oversized silver whale-tail hair accessory sits on the upper right side of her head. Its two flukes sweep upward, decorated with small pearls and two short hanging pearl tassels, making it highly visible.',
      'She wears a chibi ocean-wave formal dress: a small pearl-white stand-collar sleeveless top with silver wave patterns around the neckline; a tiny deep-ocean-blue tulle capelet over her shoulders; and a puffy, multilayered tulle skirt fading from pearl white through misty blue and sea blue to deep ocean blue, with a ring of tiny silver sequins around its hem. A large DeepSeek blue whale logo is embroidered on the front of the skirt, instantly recognizable even in chibi form. A fine silver chain circles her waist.',
      'She wears silver-white, round-toed little sandals with a small pearl on each strap. A sea-glass teardrop pendant hangs around her neck.',
      'A rounded, glossy, deep-ocean-blue whale tail extends behind her, almost as long as her body and curling upward at the tip. Its pale-blue underside has fine white lines, and the edges of its flukes are translucent pale cyan.',
      'Her personality is energetic, playful, and a little proud of herself. The palette consists primarily of pearl white, silver white, misty blue, sea blue, and deep ocean blue, accented with silver.',
      'Avoid: crude artwork, messy linework, and a plastic appearance.',
    ].join('\n'),
    look: 'Detailed chibi anime illustration, approximately two heads tall, with a large head and small body, a cute rounded design, clean smooth linework, soft color blocks, delicate luster, and high detail.',
    chibi: 'a chibi character (her natural appearance), approximately two heads tall, with a large head and small body and a cute rounded design',
    whale: true, he: false, purpose: WHALE_PURPOSE, scene: SEA,
    opening: 'A round, sea-blue bubble slowly floats up from the bottom of the frame and stops at the center. It quivers gently and bursts with a soft pop. Her chibi self jumps out, spins once in the air, gives her little tail a flick, lands steadily, makes a V sign with both hands, winks once, and holds the pose in the final frame. Several tiny droplets splash out when the bubble bursts.',
  },
  pixel: {
    label: 'Pixel Art Whale Girl',
    who: [
      'A 16-bit pixel-art character illustration of an adult female Whale Girl, approximately twenty-two years old. Although rendered in pixel art, her proportions must look like those of an adult woman: tall and slender, approximately seven to eight heads tall, with a high, narrow waist, long straight legs, and an upright stance.',
      'She has waist-length silver-white hair, shaded with three or four tonal steps to create luster, with the ends fading into pale sea blue. Side-swept bangs and two long, fine locks frame her face. A thin three-strand braid sits in front of her left ear, with a single white pixel representing a pearl at its end.',
      'Her face is small. Her large pixel-art eyes are pale sea-green, each containing one or two white highlight pixels. Her gaze is gentle, the corners of her mouth hold a smile, and each cheek has a pale-pink pixel.',
      'A silver whale-tail hair accessory is worn at a slant on the upper right side of her head. Its two flukes sweep upward, with silver-white and pale-blue tonal steps creating an openwork effect, and two one-pixel-wide pearl tassels hang from its tip.',
      'She wears a pixel-art ocean-wave formal dress: a pearl-white stand-collar sleeveless bodice with a ring of silver pixel waves around the neckline and a row of tiny buttons down the chest; a short, translucent, deep-ocean-blue tulle capelet over her shoulders, with dithering used to depict transparency and edges curled like waves; and a fine silver chain belt with a small seashell clasp at the center.',
      'The skirt has an asymmetrical high-low cut: the front hem falls above the knees, while the back reaches her ankles. It is divided into multiple layers that transition from pearl white through misty blue and sea blue to deep ocean blue, with a row of sparkling pixels along each layer’s edge resembling light on the sea. The DeepSeek blue whale logo appears on the lower-left front of the skirt, clearly rendered in pixel art and instantly recognizable.',
      'She wears pale stockings and silver-white, strappy high-heeled sandals. A pearl choker circles her neck, with a sea-glass teardrop pendant at its center, represented by two or three pale-cyan pixels.',
      'A long, deep-ocean-blue whale tail extends from behind her waist, reaching her calves and curving gracefully to one side. Its pale-blue underside has several parallel fine white pixel lines. Two broad flukes form the tip, with pale-cyan edges.',
      'Her demeanor is gentle, elegant, and lively. The palette consists primarily of pearl white, silver white, misty blue, sea blue, and deep ocean blue, accented with silver; do not use gold. The complete palette must contain no more than 32 colors.',
      'Avoid: short or stocky proportions, short legs, an oversized head with a small body, disproportionate anatomy, inconsistent pixel sizes, blurring, anti-aliasing, and photorealistic textures.',
    ].join('\n'),
    look: PIXEL_LOOK, chibi: PIXEL_CHIBI, whale: true, he: false, purpose: WHALE_PURPOSE, scene: PIXEL_SEA,
    clip: 'Maintain the 16-bit pixel-art style: keep the pixel size constant throughout, use flat color blocks, move one pixel at a time from frame to frame, and use no smooth interpolation or motion blur; do not change into photorealistic or ordinary animation.',
    opening: 'A pixel-art wave surges up from the bottom of the frame one pixel at a time, its crest breaking into blocky spray. A deep-ocean-blue pixel-art whale tail rises from the wave and slaps down hard, sending spray in every direction. She jumps out of the spray, lands, smiles and waves at the camera, then holds the pose in the final frame. Everything remains pixel art with a constant pixel size, and the spray consists of pale-blue and white blocks. (If you do not want to make a video: select the built-in “Whale Tail Emerging from the Water” in “Pixel Animation” as the startup animation for a similar effect.)',
  },
  gf: {
    label: 'Photorealistic Girlfriend',
    who: [
      'Photorealistic live-action photography, a character design sheet. A fictional adult Asian woman, approximately twenty-five years old, who does not resemble any real celebrity or public figure. She is approximately 166 cm tall, with a slender, tall-looking figure, elegant shoulders and neckline, a narrow waist, long legs, attractive proportions, and a light, graceful posture.',
      'Her dark chestnut hair falls below her chest in natural, loose waves with lustrous strands and light, airy bangs. A small pearl hair clip is pinned above her left ear.',
      'She has a small oval face with soft, delicate features; gentle almond-shaped eyes with dark-brown irises and subtle under-eye fullness; and a shallow dimple in her right cheek when she smiles. Her makeup is fresh and natural for everyday wear: pale-apricot eyeshadow, muted rose-brown lip gloss, and a light touch of blush.',
      'She wears a cream-white, fine-knit cardigan with a cashmere texture, a V-neck, a row of pale wooden toggle buttons, and sleeves extending to the backs of her hands. Underneath is a light-oatmeal crew-neck top with a silk-like texture.',
      'Below, she wears a high-waisted, pale-apricot satin midi skirt reaching mid-calf, with a soft drape and sheen as she walks.',
      'She wears nude pointed-toe low heels that elongate the line of her legs.',
      'A delicate gold chain rests at her collarbone, with a tiny crescent-moon pendant. She wears a small pearl stud in her right ear, a small round watch with a thin brown leather strap on her left wrist, and a thin plain silver ring on the ring finger of her right hand.',
      'Her demeanor is gentle and cheerful, with an endearingly absent-minded streak, like a girlfriend who would pick up a hot milk tea for you on her way home from work.',
      'Overall palette: cream white, oatmeal, and pale apricot, with warm tones and a clean, refined feel. The fabric textures are realistic and finely detailed.',
      'Avoid: short or stocky proportions, short legs, an oversized head with a small body, disproportionate anatomy, cheap or crude clothing, and a plastic appearance.',
    ].join('\n'),
    look: REAL_LOOK, chibi: REAL_CHIBI, whale: false, he: false,
    purpose: 'This is one of the photorealistic girlfriend character assets designed for deepseek-harness. Requirements:',
    scene: {
      窗边: 'by an apartment window filled with afternoon sunlight',
      窗外: 'a quiet street, a row of plane trees, and several clouds',
      远处: 'streetscape',
      窗外动: 'the plane-tree leaves outside the window sway gently, and patches of sunlight move slowly across the windowsill',
      夜景: 'city lights twinkling in the distance and the night sky',
      夜景动: 'distant lights twinkle faintly, and clouds drift slowly across the night sky',
      色调: 'primarily cream white and warm wood tones',
      皮肤底: 'soft light and shadows cast by afternoon sunlight through sheer curtains onto a pale wall, in a gentle gradient from very pale cream white to light apricot',
    },
    opening: 'A warm breeze blows in from the left, carrying several pale-pink petals. She walks in from the right and raises a hand to gather her hair in the wind. She turns, notices the camera, and her eyes light up. She tucks her hair behind her ear, smiles and waves gently, then holds the pose in the final frame as the petals drift slowly out of view.',
  },
  bf: {
    label: 'Photorealistic Boyfriend',
    who: [
      'Photorealistic live-action photography, a character design sheet. A fictional adult Asian man, approximately twenty-seven years old, who does not resemble any real celebrity or public figure. He is approximately 183 cm tall, with broad shoulders, a narrow waist, a lean and toned build, long legs, and an upright posture.',
      'He has short black hair, clipped close at the sides and left slightly longer on top, naturally voluminous and swept back, with a few loose strands falling over his forehead. The haircut is neat and clean.',
      'His face is well-defined, with balanced, sculpted features: thick, tidy eyebrows; bright, gentle eyes with subtle double eyelids; a straight nose bridge; a crisp jawline; and a clean-shaven face. His eyes curve into crescents when he smiles.',
      'He wears a high-quality white crew-neck T-shirt under an open, light-gray-blue linen shirt with a tailored fit, sleeves rolled to his forearms, and a patch pocket on the left chest.',
      'He wears khaki high-waisted, straight-leg suit trousers cropped above the ankles, with sharp creases and a little ankle showing, secured with a thin dark-brown leather belt with a silver buckle.',
      'On his feet are clean, crease-free white low-top leather sneakers.',
      'He wears a watch with a silver dial and a dark-brown leather strap on his left wrist, and a black braided-cord bracelet on his right wrist.',
      'His demeanor is gentle and dependable. He is quiet but quick to smile, remembers the little things you mention, and feels like a boyfriend who would join you for a weekend walk.',
      'Overall palette: white, light gray-blue, khaki, and dark brown, clean and fresh. The fabric textures are realistic and finely detailed.',
      'Avoid: short or stocky proportions, short legs, disproportionate anatomy, cheap or crude clothing, and a plastic appearance.',
    ].join('\n'),
    look: REAL_LOOK, chibi: REAL_CHIBI, whale: false, he: true,
    purpose: 'This is one of the photorealistic boyfriend character assets designed for deepseek-harness. Requirements:',
    scene: {
      窗边: 'by the large window of a study',
      窗外: 'a distant city skyline, blue sky, and several clouds',
      远处: 'city',
      窗外动: 'clouds outside the window move extremely slowly, and sunlight shifts gently across the desk',
      夜景: 'the city at night and its scattered lights',
      夜景动: 'distant lights twinkle faintly, and clouds drift slowly across the night sky',
      色调: 'primarily light gray, navy, and warm wood tones',
      皮肤底: 'soft window-grid light and shadows falling across pale morning linen, in a gentle gradient from very pale gray-white to light misty blue',
    },
    opening: 'He walks in from the right, one hand holding a jacket draped over his shoulder and the other in his trouser pocket. He stops at the center of the frame as though he has heard someone call him, turns to look at the camera, and smiles. He shifts the jacket to his other hand, raises his free hand in greeting, and holds the pose in the final frame.',
  },
}

export const DEFAULT_WHO = Object.fromEntries(GUIDE_STYLES.map(st => [st, TEMPLATES[st].who])) as Record<GuideStyle, string>
export const STYLE_LABEL = Object.fromEntries(GUIDE_STYLES.map(st => [st, TEMPLATES[st].label])) as Record<GuideStyle, string>
/** Is this template our Whale Girl (the three must-haves go into its prompts)? */
export const isWhale = (style: GuideStyle) => TEMPLATES[style].whale

/** In every prompt that shows her. */
export const MUST = 'These three features must be retained: the whale-tail hair accessory on top of her head; the small DeepSeek blue whale logo on her skirt (or shorts or trousers); and the blue whale tail behind her.'

/** The markers in a prompt: the character description, visual style, and her chibi self. */
export const WHO = '{人物}'
const STYLE = '{画风}'
const Q = '{Q版}'

export type GuideGroup = 'base' | 'avatar' | 'desktop' | 'pet' | 'intro' | 'skin'

export interface GuideItem {
  id: string
  group: GuideGroup
  title: string
  /** Where it is seen. */
  where: string
  tool: '生图' | '图生视频'
  size: string
  format: string
  length?: string
  rules: string[]
  /** What to give the tool beside the prompt (reference pictures, first and last frame). */
  how: string
  prompt: string
  /** Where it goes once made. */
  upload: string
  /** Choreography: the scene to put it in, and when that scene appears. */
  stage?: string
  /** She is not in it (a skin background): no must-have line. */
  noHer?: boolean
}

export const GUIDE_GROUPS: Array<{ id: GuideGroup; title: string; about: string }> = [
  { id: 'base', title: '1. Base Character (Create This First)', about: 'Establish the character first. All subsequent images and videos will use these images as references so that she remains the same person.' },
  { id: 'avatar', title: '2. Avatar (Chibi Character on the Chat Box)', about: 'A small chibi full-body character standing on the upper edge of the dsh chat box. She usually stands still, but can take a few steps back and forth, do a somersault, or roll around; she also has separate clips for speaking, listening to you, thinking, having her head patted, and greeting you. Use a green screen for all of them, then click “Remove Background” after uploading.' },
  { id: 'desktop', title: '3. Desktop (Inside the Wallpaper)', about: 'Fills the entire screen behind all windows. She appears within the scene: by the window, at the desk, or outside the window at night.' },
  { id: 'pet', title: '4. Pet (Desktop Pet Floating Above the Desktop and Web Pages)', about: 'Only the character herself, with a transparent background, floating above all windows and available to drag and click.' },
  { id: 'intro', title: '5. Startup Animation', about: 'A short clip that plays once when she appears. Each of the six templates has its own startup image; alternatively, instead of using a video, choose a code-drawn animation in “Pixel Animation”.' },
  { id: 'skin', title: '6. Skin Background Image', about: 'A background image used to restyle the entire dsh interface (the rest of a skin consists of colors and fonts, with no artwork required).' },
]

/** Rules followed by every clip. */
export const VIDEO_RULES = [
  'Fixed camera: no pushing in, pulling out, panning, zooming, or cuts.',
  'Use the same image for the first and last frames: this makes the loop seamless, with no visible break.',
  'Do not include any text in the image: no subtitles, watermarks, logos, or UI elements (subtitles are displayed by the program in real time).',
  'No sound: her voice is synthesized by the program in real time.',
  'Keep the same person and the same outfit; an outfit change requires a separate set of assets, starting with a new character design portrait.',
  'Export as MP4 (H.264). Keep file sizes modest: ideally no more than 5 MB for avatars, 20 MB for pets, and 40 MB for desktop assets.',
]

const SAME = `The person must be identical to the reference: keep the same hairstyle, hair color, facial features, clothing, and color scheme, without changes.`
const NO_TEXT = 'No text, subtitles, watermarks, or logos in the image.'
const STILL_CAMERA = 'Fixed camera, completely motionless, with no pushing in or out, panning, zooming, or cuts.'
const LOOP = 'At the end of the action, return to exactly the same pose and expression as at the beginning, creating a seamless loop.'
const GREEN = 'The background is solid green (#00B140), perfectly uniform, with no floor, shadows, gradients, or objects.'

// The chat figure is rendered at about 80 px. Its silhouette should make the
// action clear even without a voice. Keep the same resting pose across cuts.
const REAL_AVATAR_ACTIONS: Record<string, string> = {
  'avatar-idle': 'Her hands rest relaxed and she breathes with her mouth closed. Her eyelids slowly close and open again, her shoulders settle gently, and her tail flukes swing back half a beat later.',
  'avatar-listen': 'Mouth closed, she leans forward slightly and cups her right hand to her ear, her tail growing quiet. She gives a small nod, then lifts her eyes to look at the other person.',
  'avatar-think': 'One hand supports her elbow while the index finger of the other rests against her chin, her gaze drifting diagonally upward. The tip of her tail traces a slow arc, and she lifts her index finger slightly as the answer comes to her.',
  'avatar-speak': 'She looks at the camera with one hand open, palm up. Her mouth alternates between closed lips, a small round opening, and an open smile; she closes her lips during brief pauses and gives a small nod before lowering her hand.',
  'avatar-touch': 'Within the first half-second she squints and pulls her shoulders in, her tail flukes lifting; she cups her face in both hands and smiles, then cautiously opens one eye. Do not draw any hand other than her own.',
  'avatar-hello': 'Her eyes light up and she waves her right hand outward twice. Then her wrists touch, palms up, and open into a whale-tail shape beneath her chin; she lowers her hands with a smile.',
  'avatar-sleepy': 'Her eyelids grow heavy; she rubs her right eye, gives a small yawn, and presses her hands together beside her face as she dozes off. Her tail flukes droop with her, then she slowly opens her eyes.',
}

function realWhalePrompt(item: GuideItem): string {
  const action = REAL_AVATAR_ACTIONS[item.id]
  if (action !== undefined) {
    return `The first and last frames are the same image of her standing with her mouth closed. ${STILL_CAMERA}\n${Q}, with the position of her feet and her size kept fixed. ${action}\n${LOOP}The action returns naturally; do not join the first and last frames with a crossfade or reversed playback. ${GREEN}${NO_TEXT} No sound.`
  }
  if (item.id === 'avatar-still') {
    return `Using the three-view turnaround as the reference for her look, create ${Q} of the same character. She stands facing forward, her full body taking up about 80% of the image height, the soles of her shoes about 5% from the bottom edge, with empty space on both sides, and her hair accessory and tail flukes fully in frame. Her hands hang naturally, with a faint closed-mouth smile, looking straight ahead. Square 1:1. ${GREEN}${NO_TEXT}`
  }
  if (item.id === 'desktop-night') {
    return `The first and last frames are the same night image. ${STILL_CAMERA}\nKeep the daytime window frame, horizon line, and the seated pose on the right with one hand supporting her cheek, leaving a clean deep-blue sky on the left. The moon stays in place, fine silver reflections on the sea rise and fall slowly, two boat lights shine in the distance, and a small lamp on the right warms the side of her face. She blinks occasionally, the tips of her hair move faintly, and the whole clip stays dim.\n${LOOP}${NO_TEXT} No sound.`
  }
  if (item.id === 'desktop-play') {
    return `The first and last frames are the same scene image of a seaside bookshop. ${STILL_CAMERA}\nShe sits by the window on the right of the frame reading a deep-blue hardcover collection of sea stories. Hearing the wind chime, she looks up from the page toward the sea, smiles, and lowers her head to keep reading. A blue ribbon bookmark sways gently in the breeze, with a clean sea, sky, and window frame on the left.\n${LOOP}${NO_TEXT} No sound.`
  }
  if (item.id === 'pet-move') {
    return `The first and last frames are the same full-body standing image. ${STILL_CAMERA}\nWith both feet still, she slides the fingertips of her left hand gently along the braid on her left down to the pearl at its end, lowers her eyes with a smile, then lets go. The pearl swings once and stops, and her tail flukes settle back half a beat later. Her hand stays below her cheek at all times and never passes through her hair or capelet.\n${LOOP}${GREEN}${NO_TEXT} No sound.`
  }
  if (item.id === 'pet-sleep') {
    return `The first and last frames are the same full-body image of her sitting asleep with her knees hugged. ${STILL_CAMERA}\nHer eyes closed, she rests her head on her folded forearms, her arms loosely around her knees. She breathes quietly twice in eight seconds, her shoulders and back rising and falling slightly, and the braid at her side droops along with them. Her knees, wrists, and the tips of her shoes stay in place, with her tail flukes curled around her feet. She remains seated throughout and never opens her eyes.\n${LOOP}${GREEN}${NO_TEXT} No sound.`
  }
  return item.prompt
}

export const GUIDE: GuideItem[] = [
  // ── base ────────────────────────────────────────────────────────────
  {
    id: 'base-portrait', group: 'base', title: 'Character Design Portrait (Front Full Body)', where: 'Not displayed directly; it is the reference image for all subsequent assets.', tool: '生图',
    size: '1024×1536 (portrait 2:3)', format: 'PNG',
    rules: ['Front-facing, full-body view; upright, natural standing pose; arms hanging naturally; mouth closed.', 'Pure white background, even lighting, and no shadows.', 'Generate several versions, choose the one you like best, and use it for everything that follows.'],
    how: 'Use only the prompt. Replace “Character” with your own settings (enter them once at the top of the Asset Guide page, and every prompt below will include them).',
    prompt: `${WHO}\n\nCharacter design portrait: front-facing, full-body view, in a natural, elegant standing pose with an upright body and weight resting on one leg. Her hands hang naturally at her sides, she looks at the camera, and her mouth is closed in a gentle, faint smile.\nPure white, perfectly uniform background with no ground line, shadows, or objects. Soft, even lighting.\nPortrait composition, 2:3, with the character centered and a little empty space above her head and below her feet. ${STYLE}\n${NO_TEXT}`,
    upload: 'Keep it on your computer as a reference image (you can also store it in Asset Library → Three-View Turnaround).',
  },
  {
    id: 'base-sheet', group: 'base', title: 'Three-View Turnaround (Front, Side, Back)', where: 'Displayed beside her profile card in the “Overview”; more importantly, provide it to the tool as a reference whenever you create any image or video in the future.', tool: '生图',
    size: '2048×1152 (landscape 16:9)', format: 'PNG',
    rules: ['Three full-body views in the same image: front, right side, and back, arranged from left to right.', 'All three figures must be the same height, with their feet on the same line, standing naturally (arms held slightly away from the body so the clothing is easy to see).', 'Pure white or light gray background, with no text labels.', 'Hairstyle, clothing, accessories〔, and tail〕 must match across all three angles.'],
    how: 'Provide the “Character Design Portrait” from the previous step to the tool as a reference image, then use the prompt.',
    prompt: `The reference image is this character’s design portrait. ${SAME}\n\nDraw a three-view character design sheet: three full-body views in the same image, arranged from left to right as front, right side, and back. All three figures are the same height, with their feet on the same horizontal line, standing naturally with their arms held slightly away from their bodies.\nPure white background, even lighting, and no shadows. Landscape 16:9, with the three figures evenly spaced and not overlapping. ${STYLE}\n${NO_TEXT} No labels or arrows.\n\nCharacter settings: ${WHO}`,
    upload: 'Asset Library → Three-View Turnaround. After uploading, click “Set as Her Three-View Turnaround” there.',
  },
  {
    id: 'base-faces', group: 'base', title: 'Expression Sheet (Optional)', where: 'Not displayed directly; use it as a reference for clips such as speaking, happiness, and sleepiness to keep her expressions consistent.', tool: '生图',
    size: '1536×1024 (landscape 3:2)', format: 'PNG',
    rules: ['Six portraits arranged in two rows and three columns: calm, smiling, laughing happily, surprised, shy, and sleepy.', 'The same angle (front, turned slightly to one side) and the same size.'],
    how: 'Provide the “Three-View Turnaround” to the tool as a reference image.',
    prompt: `The reference image is this character’s three-view turnaround. ${SAME}\n\nDraw an expression sheet for this character: six bust portraits arranged in two rows and three columns, showing, in order, calm, smiling, laughing happily, surprised, shy, and sleepy. Each bust portrait is the same size, facing forward and turned slightly to one side.\nPure white background. Landscape 3:2. ${STYLE}\n${NO_TEXT}`,
    upload: 'Keep it on your computer as a reference image.',
  },
  // ── avatar ──────────────────────────────────────────────────────────
  {
    id: 'avatar-still', group: 'avatar', title: 'Avatar · Standing Image (Chibi)', where: 'The small character standing on the upper edge of the dsh chat box (displayed approximately 80 pixels tall); also used as the first and last frames of every avatar video below.', tool: '生图',
    size: '512×512 (square 1:1)', format: 'PNG (solid green background; click “Remove Background” after uploading)',
    rules: ['Chibi full-body view, approximately two heads tall, standing and facing forward but turned slightly to one side.', 'Both feet touch the bottom edge of the image: she stands on the upper edge of the chat box.', 'The character is approximately 70% of the image height, with empty space on both sides (needed for walking back and forth).', 'Solid green background, with no green on the character.'],
    how: 'Provide the “Three-View Turnaround” to the tool as a reference image.',
    prompt: `The reference image is this character’s three-view turnaround. ${SAME}\n\nDraw this character as ${Q}: full-body view, standing, facing forward and turned slightly to one side, one hand waving gently, looking at the camera with a happy smile. Both feet touch the bottom edge of the image, as though standing on the edge of a platform. The character is approximately 70% of the image height, centered, with empty space on both sides.\nSquare 1:1. ${GREEN} Crisp character edges, with no green on the character.\n${STYLE} ${NO_TEXT}`,
    upload: 'Asset Library → Avatar, then click “Remove Background”.', stage: 'Choreography → Avatar → Initial.',
  },
  {
    id: 'avatar-idle', group: 'avatar', title: 'Avatar · Standing (Idle)', where: 'How she normally looks while standing on the chat box, played on a loop.', tool: '图生视频',
    size: '512×512 (square 1:1)', format: 'MP4 (solid green background) → Remove Background', length: '4–6 seconds, loop',
    rules: ['Her feet stay in place: blinking, gently swaying from side to side〔, tail swaying〕.', 'Use “Avatar · Standing Image” (the green-background image) for both the first and last frames.'],
    how: 'Provide “Avatar · Standing Image” as both the first and last frames.',
    prompt: `The first and last frames are the same image. ${STILL_CAMERA}\n\nThe image shows ${Q}. She stands in place: blinks slowly twice, sways gently from side to side, 〔sways her tail, 〕and tilts her head slightly. Small, cute movements.\n${LOOP} ${GREEN} ${NO_TEXT} No sound.`,
    upload: 'Asset Library → Avatar, with a name such as “Standing”, then click “Remove Background”.', stage: 'Choreography → Avatar → Initial (select this together with Walking, Somersault, and Rolling Around, then choose “Random”).',
  },
  {
    id: 'avatar-walk', group: 'avatar', title: 'Avatar · Walking Back and Forth', where: 'Strolling on the chat box, alternating with “Standing”.', tool: '图生视频',
    size: '512×512 (square 1:1)', format: 'MP4 (solid green background) → Remove Background', length: '5–6 seconds, loop',
    rules: ['Keep the walk within the frame: take two or three steps left, turn around, walk back to the starting position, then turn to face forward.', 'Her feet stay on the line at the bottom edge of the image throughout.'],
    how: 'Provide “Avatar · Standing Image” as both the first and last frames.',
    prompt: `The first and last frames are the same image. ${STILL_CAMERA}\n\nThe image shows ${Q}. She takes two or three small steps toward the left of the frame, 〔her tail swishing; 〕stops and turns around, walks back to her original position, then turns to face the camera. Her feet stay on the bottom edge of the image, and she never leaves the frame.\n${LOOP} ${GREEN} ${NO_TEXT} No sound.`,
    upload: 'Asset Library → Avatar, with a name such as “Walking”, then click “Remove Background”.', stage: 'Choreography → Avatar → Initial (Random).',
  },
  {
    id: 'avatar-flip', group: 'avatar', title: 'Avatar · Somersault', where: 'An occasional somersault, alternating with “Standing”.', tool: '图生视频',
    size: '512×512 (square 1:1)', format: 'MP4 (solid green background) → Remove Background', length: '3–4 seconds',
    rules: ['Do one forward somersault in place, land steadily, and return to the standing pose.', 'Keep her entire body inside the frame at all times.'],
    how: 'Provide “Avatar · Standing Image” as both the first and last frames.',
    prompt: `The first and last frames are the same image. ${STILL_CAMERA}\n\nThe image shows ${Q}. She crouches slightly, does one rounded forward somersault in place, 〔her tail following in a circle, 〕lands steadily, spreads her hands and smiles proudly, then returns to her original standing pose. Her entire body remains inside the frame.\n${LOOP} ${GREEN} ${NO_TEXT} No sound.`,
    upload: 'Asset Library → Avatar, with a name such as “Somersault”, then click “Remove Background”.', stage: 'Choreography → Avatar → Initial (Random).',
  },
  {
    id: 'avatar-roll', group: 'avatar', title: 'Avatar · Rolling Around', where: 'An occasional roll, alternating with “Standing”.', tool: '图生视频',
    size: '512×512 (square 1:1)', format: 'MP4 (solid green background) → Remove Background', length: '4–5 seconds',
    rules: ['Lie down, roll over once, sit up, then stand back up in the original position.', 'Stay in the lower half of the frame at all times.'],
    how: 'Provide “Avatar · Standing Image” as both the first and last frames.',
    prompt: `The first and last frames are the same image. ${STILL_CAMERA}\n\nThe image shows ${Q}. She lies down on her side, happily rolls over once in place, 〔her tail patting the ground, 〕sits up and stretches a little, then stands up and returns to her original standing pose. She stays in the lower half of the frame.\n${LOOP} ${GREEN} ${NO_TEXT} No sound.`,
    upload: 'Asset Library → Avatar, with a name such as “Rolling Around”, then click “Remove Background”.', stage: 'Choreography → Avatar → Initial (Random).',
  },
  {
    id: 'avatar-speak', group: 'avatar', title: 'Avatar · Speaking', where: 'When she is speaking aloud.', tool: '图生视频',
    size: '512×512 (square 1:1)', format: 'MP4 (solid green background) → Remove Background', length: '4–6 seconds, loop',
    rules: ['Stand in place, opening and closing her mouth with a few small gestures.', 'Do not attempt actual lip-syncing: the voice is synthesized by the program, and this clip merely conveys that she is speaking.'],
    how: 'Provide “Avatar · Standing Image” as both the first and last frames.',
    prompt: `The first and last frames are the same image. ${STILL_CAMERA}\n\nThe image shows ${Q}. She stands in place looking at the camera and speaking: her mouth opens and closes naturally, she speaks in a lively rhythm, nods occasionally, and gestures with her small hands〔, her tail swaying gently〕.\n${LOOP} ${GREEN} ${NO_TEXT} No sound.`,
    upload: 'Asset Library → Avatar, with a name such as “Speaking”, then click “Remove Background”.', stage: 'Choreography → Add a scene called “While Speaking”, with the trigger set to “She Starts Speaking”.',
  },
  {
    id: 'avatar-listen', group: 'avatar', title: 'Avatar · Listening to You', where: 'When you are speaking to the character.', tool: '图生视频',
    size: '512×512 (square 1:1)', format: 'MP4 (solid green background) → Remove Background', length: '4–6 seconds, loop',
    rules: ['Mouth closed, listening attentively: one hand held to an ear, nodding.'],
    how: 'Provide “Avatar · Standing Image” as both the first and last frames.',
    prompt: `The first and last frames are the same image. ${STILL_CAMERA}\n\nThe image shows ${Q}. She is listening attentively: mouth closed, body leaning slightly forward, one small hand held to an ear, eyes wide and round, nodding slowly twice.\n${LOOP} ${GREEN} ${NO_TEXT}`,
    upload: 'Asset Library → Avatar, with a name such as “Listening to You”, then click “Remove Background”.', stage: 'Choreography → Add a scene, with the trigger set to “You Are Speaking”.',
  },
  {
    id: 'avatar-think', group: 'avatar', title: 'Avatar · Thinking', where: 'During the few seconds while she considers how to respond.', tool: '图生视频',
    size: '512×512 (square 1:1)', format: 'MP4 (solid green background) → Remove Background', length: '3–5 seconds, loop',
    rules: ['Eyes looking diagonally upward, a finger touching her chin, and small shifting steps in place.'],
    how: 'Provide “Avatar · Standing Image” as both the first and last frames.',
    prompt: `The first and last frames are the same image. ${STILL_CAMERA}\n\nThe image shows ${Q}. She is thinking: eyes looking diagonally upward, one finger touching her chin, taking a tiny step in place and then returning〔, her tail swaying slowly〕.\n${LOOP} ${GREEN} ${NO_TEXT}`,
    upload: 'Asset Library → Avatar, with a name such as “Thinking”, then click “Remove Background”.', stage: 'Choreography → Add a scene, with the trigger set to “She Is Thinking”.',
  },
  {
    id: 'avatar-touch', group: 'avatar', title: 'Avatar · Head Patted', where: 'When you click the character or pat the character on the head, played once.', tool: '图生视频',
    size: '512×512 (square 1:1)', format: 'MP4 (solid green background) → Remove Background', length: '2–4 seconds',
    rules: ['React quickly: movement should begin within the first half-second.', 'Squint, pull her neck in slightly, and smile shyly.'],
    how: 'Provide “Avatar · Standing Image” as both the first and last frames.',
    prompt: `The first and last frames are the same image. ${STILL_CAMERA}\n\nThe image shows ${Q}. Her head is gently patted: she immediately squints, pulls her neck in slightly, blushes, gives a happy little hop in place, then returns to her original standing pose.\n${LOOP} ${GREEN} ${NO_TEXT}`,
    upload: 'Asset Library → Avatar, with a name such as “Head Patted”, then click “Remove Background”.', stage: 'Choreography → Add a scene, with the trigger set to “Touched”.',
  },
  {
    id: 'avatar-hello', group: 'avatar', title: 'Avatar · Greeting', where: 'When you return to the computer or the character has just appeared.', tool: '图生视频',
    size: '512×512 (square 1:1)', format: 'MP4 (solid green background) → Remove Background', length: '3–4 seconds',
    rules: ['Hop once, wave energetically, and smile.'],
    how: 'Provide “Avatar · Standing Image” as both the first and last frames.',
    prompt: `The first and last frames are the same image. ${STILL_CAMERA}\n\nThe image shows ${Q}. She sees that the other person has returned: her eyes light up, she hops in place, raises a small hand and waves energetically, smiles happily, then lands back in her original standing pose.\n${LOOP} ${GREEN} ${NO_TEXT}`,
    upload: 'Asset Library → Avatar, with a name such as “Greeting”, then click “Remove Background”.', stage: 'Choreography → Add a scene, with the trigger set to “You Have Returned”.',
  },
  {
    id: 'avatar-sleepy', group: 'avatar', title: 'Avatar · Sleepy (At Night)', where: 'Late at night.', tool: '图生视频',
    size: '512×512 (square 1:1)', format: 'MP4 (solid green background) → Remove Background', length: '4–6 seconds, loop',
    rules: ['Yawn, rub her eyes, and nod off while standing.'],
    how: 'Provide “Avatar · Standing Image” as both the first and last frames.',
    prompt: `The first and last frames are the same image. ${STILL_CAMERA}\n\nThe image shows ${Q}. She is sleepy: she gives a small yawn, rubs her eyes with the back of her hand, nods off while standing with her head dipping repeatedly, 〔her tail drooping too, 〕then forces her eyes open again.\n${LOOP} ${GREEN} ${NO_TEXT}`,
    upload: 'Asset Library → Avatar, with a name such as “Sleepy”, then click “Remove Background”.', stage: 'Choreography → Add a scene, with the trigger set to “Time Range”, and enter 23-6.',
  },
  {
    id: 'avatar-away', group: 'avatar', title: 'Avatar · While You Are Away', where: 'After you have been away for a while, the little figure on the chat box plays on her own for a bit.', tool: '图生视频',
    size: '512×512 (square 1:1)', format: 'MP4 (solid green background) → Remove Background', length: '6 seconds, loop',
    rules: ['Her feet stay in place, and the action stays within the frame.', 'The bubble rises clear of her eyes and disappears before the end.'],
    how: 'Use the same chibi standing image, with her mouth closed and hands lowered, as both the first and last frames.',
    prompt: `The first and last frames are the same image. ${STILL_CAMERA}\n${Q}, standing in place, cups a small pale-blue bubble in her hands with her head lowered, and gently blows it toward her ear, her eyes following it upward. After the bubble pops, she lowers her hands and smiles〔, giving her tail a light swish〕.\n${LOOP}${GREEN}${NO_TEXT} No sound.`,
    upload: 'Asset Library → Avatar, with a name such as “While You Are Away”, then click “Remove Background”.',
  },
  // ── desktop ─────────────────────────────────────────────────────────
  {
    id: 'desktop-still', group: 'desktop', title: 'Desktop · Scene Image', where: 'The wallpaper area filling the entire screen; also used as the first and last frames of the desktop videos below. You can upload only this image: she becomes a gently animated wallpaper.', tool: '生图',
    size: 'Mac: 2560×1600 (16:10); Windows: 2560×1440 (16:9)', format: 'PNG or JPG',
    rules: ['Place her in the right third of the image and leave the left side empty: desktop icons are usually on the left.', 'Do not place important content near the top of the image (the Mac menu bar is there).', 'Use soft, gentle colors that are easy on the eyes: this is a background you will look at all day.'],
    how: 'Provide the “Three-View Turnaround” to the tool as a reference image.',
    prompt: `The reference image is this character’s three-view turnaround. ${SAME}\n\nA desktop wallpaper: she sits {窗边}, turned sideways to look outside with one hand supporting her cheek. Outside the window is {窗外}, and a breeze gently lifts the curtains. She is in the right third of the image; the left two-thirds consists of the windowsill, distant {远处}, and sky, left largely empty.\nLandscape 16:10, with soft, bright colors, {色调}. ${STYLE}\n${NO_TEXT}`,
    upload: 'Asset Library → Desktop.', stage: 'Choreography → Desktop → Initial.',
  },
  {
    id: 'desktop-day', group: 'desktop', title: 'Desktop · Daytime (Looping Video)', where: 'The wallpaper area, looping continuously.', tool: '图生视频',
    size: 'Same as the scene image: 2560×1600 or 2560×1440 (if the tool cannot produce files this large, use 1920×1200 / 1920×1080)', format: 'MP4', length: '8–10 seconds, loop',
    rules: ['Keep movement sparse and slow: curtains, the view outside, clouds, her hair, and her breathing.', 'She should not walk around or make large movements.'],
    how: 'Provide “Desktop · Scene Image” as both the first and last frames.',
    prompt: `The first and last frames are the same image. ${STILL_CAMERA}\n\nThe scene is very quiet: the curtains move gently in the breeze, and {窗外动}. She sits by the window looking outside, blinks slowly, her hair moves faintly in the breeze, and she occasionally changes the hand supporting her cheek. All movements are very slow and gentle.\n${LOOP} ${NO_TEXT} No sound.`,
    upload: 'Asset Library → Desktop, with a name such as “Daytime by the Window”.', stage: 'Choreography → Desktop → Initial.',
  },
  {
    id: 'desktop-night', group: 'desktop', title: 'Desktop · Night', where: 'Automatically switches to this clip in the evening.', tool: '图生视频',
    size: 'Same as the scene image: 2560×1600 or 2560×1440 (if the tool cannot produce files this large, use 1920×1200 / 1920×1080)', format: 'MP4', length: '8–10 seconds, loop',
    rules: ['First use image generation to turn “Desktop · Scene Image” into night (with the same composition), then use that image as the first and last frames.', 'The nighttime image should be darker and avoid harsh brightness.'],
    how: 'Step 1 (image generation): provide “Desktop · Scene Image” with the prompt “Keep the same composition and person, but change the scene to night: outside the window is {夜景}, and a small warm lamp is lit indoors”. Step 2 (image-to-video): provide this nighttime image as both the first and last frames, using the prompt below.',
    prompt: `The first and last frames are the same image. ${STILL_CAMERA}\n\nNight, very quiet: {夜景动}, and the small lamp’s warm light flickers gently. She sits by the window hugging her knees and looking outside, blinks slowly, and her hair moves faintly. All movements are very slow.\n${LOOP} ${NO_TEXT} No sound.`,
    upload: 'Asset Library → Desktop, with a name such as “Night by the Window”.', stage: 'Choreography → Add a scene called “Night”, with the trigger set to “Time Range”, and enter 19-6.',
  },
  {
    id: 'desktop-away', group: 'desktop', title: 'Desktop · While You Are Away', where: 'After you have been away from the computer for a while.', tool: '图生视频',
    size: 'Same as the scene image: 2560×1600 or 2560×1440 (if the tool cannot produce files this large, use 1920×1200 / 1920×1080)', format: 'MP4', length: '8–10 seconds, loop',
    rules: ['She is doing something on her own: reading, lying down asleep, or using a phone.'],
    how: 'First use image generation to create an image with the same composition of “her lying asleep on the windowsill”, then use it as the first and last frames.',
    prompt: `The first and last frames are the same image. ${STILL_CAMERA}\n\nShe lies asleep on the windowsill: her shoulders rise and fall slowly with her breathing, 〔her tail occasionally moving gently, 〕the curtains drift slowly, and the light and shadows outside change gradually. Very quiet.\n${LOOP} ${NO_TEXT} No sound.`,
    upload: 'Asset Library → Desktop, with a name such as “Asleep”.', stage: 'Choreography → Add a scene, with the trigger set to “You Have Been Inactive for a Long Time”.',
  },
  {
    id: 'desktop-play', group: 'desktop', title: 'Desktop · A Scene She Chooses Herself', where: 'She switches to it herself when something comes up in conversation (for example, going to “Play Mahjong” when mahjong is mentioned).', tool: '图生视频',
    size: 'Same as the scene image: 2560×1600 or 2560×1440 (if the tool cannot produce files this large, use 1920×1200 / 1920×1080)', format: 'MP4', length: '8–10 seconds, loop',
    rules: ['One activity per scene: playing mahjong, drinking tea, playing an instrument, cooking, and so on; create as many as you like.', 'Write a short description of what the scene is so she knows when to go there.'],
    how: 'First use image generation to create an image of this scene (provide the three-view turnaround as a reference, keeping her on the right side of the image), then use it as the first and last frames.',
    prompt: `The first and last frames are the same image. ${STILL_CAMERA}\n\nShe sits at a mahjong table: she picks up a tile and looks at it, thinks for a moment, gently plays the tile, then returns her hand to the table. Unhurried movements.\n${LOOP} ${NO_TEXT} No sound.`,
    upload: 'Asset Library → Desktop, with a name such as “Playing Mahjong”.', stage: 'Choreography → Add a scene called “Playing Mahjong”, with the trigger set to “She Chooses It Herself” and the description “When mahjong comes up in conversation or she wants to play a round”.',
  },
  // ── pet ─────────────────────────────────────────────────────────────
  {
    id: 'pet-still', group: 'pet', title: 'Pet · Standing Image', where: 'The character floating above the desktop (approximately 40% of the screen height); also used as the first and last frames of the pet videos below.', tool: '生图',
    size: '1080×1920 (portrait 9:16); minimum 720×1280', format: 'PNG (transparent background), or solid green background',
    rules: ['Full-body view, standing, facing forward but turned slightly to one side.', 'Feet touch the bottom edge of the image: she stands along the bottom edge of the screen.', 'Leave a little empty space above her head (speech bubbles appear overhead).', 'Transparent background; if the tool cannot produce transparency, use a solid green background and click “Remove Background” after uploading.'],
    how: 'Provide the “Three-View Turnaround” to the tool as a reference image.',
    prompt: `The reference image is this character’s three-view turnaround. ${SAME}\n\nDraw a full-body image of this character: standing, facing forward and turned slightly to one side, hands behind her back, looking at the camera with a smile. Her feet touch the bottom edge of the image, with a little empty space above her head.\nPortrait 9:16, with the character centered. ${GREEN} Crisp character edges, clearly separated strands of hair, and no green on the character.\n${STYLE} ${NO_TEXT}`,
    upload: 'Asset Library → Pet (for a green background, click “Remove Background”).', stage: 'Choreography → Pet → Initial.',
  },
  {
    id: 'pet-idle', group: 'pet', title: 'Pet · Standing (Idle)', where: 'How she normally looks while floating above the desktop, looping.', tool: '图生视频',
    size: '1080×1920 or 720×1280 (9:16)', format: 'MP4 (solid green background); after uploading, click “Remove Background” to convert it to transparent WebM', length: '5–8 seconds, loop',
    rules: ['Keep her feet still: she stands in place.', 'Small movements: breathing, blinking, and gentle motion in her hair〔 and tail〕.', 'The background remains the same solid green throughout, with no green on the character.'],
    how: 'Provide “Pet · Standing Image” (the green-background image) as both the first and last frames.',
    prompt: `The first and last frames are the same image. ${STILL_CAMERA}\n\nShe stands in place without moving her feet: breathing naturally, blinking slowly, her hair〔 and tail〕 swaying gently, and her body swaying slightly from side to side. Very small movements.\n${LOOP} ${GREEN} ${NO_TEXT} No sound.`,
    upload: 'Asset Library → Pet, with a name such as “Standing”, then click “Remove Background”.', stage: 'Choreography → Pet → Initial.',
  },
  {
    id: 'pet-move', group: 'pet', title: 'Pet · Small Actions (Create Several for Rotation)', where: 'Alternates with “Standing” to make her feel alive.', tool: '图生视频',
    size: '1080×1920 or 720×1280 (portrait 9:16)', format: 'MP4 (solid green background) → Remove Background', length: '5–8 seconds',
    rules: ['One action per clip: stretching, checking a phone, tidying her hair, standing on tiptoe to look around, or yawning.', 'Her feet remain in the same position, and she returns to a standing pose at the end.'],
    how: 'Provide “Pet · Standing Image” as both the first and last frames. Generate one clip per action, replacing the sentence in the middle of the prompt.',
    prompt: `The first and last frames are the same image. ${STILL_CAMERA}\n\nWith both feet planted in place, she gives a big stretch: raises her hands above her head, rises onto her toes, squints contentedly, then lowers her hands and returns to her original standing pose.\n${LOOP} ${GREEN} ${NO_TEXT} No sound.`,
    upload: 'Asset Library → Pet, with names such as “Stretching” and “Checking Phone”, then click “Remove Background”.', stage: 'Choreography → Pet → Initial: select these together with “Standing”, then choose “Rotate” or “Random”.',
  },
  {
    id: 'pet-sleep', group: 'pet', title: 'Pet · Asleep at Night', where: 'How she looks floating above the desktop late at night.', tool: '图生视频',
    size: '1080×1920 or 720×1280 (portrait 9:16)', format: 'MP4 (solid green background) → Remove Background', length: '5–8 seconds, loop',
    rules: ['First use image generation to create a green-background image of her “sitting on the ground, hugging her knees, asleep” (using the three-view turnaround as a reference), then use it as the first and last frames.'],
    how: 'Provide the sleeping image as both the first and last frames.',
    prompt: `The first and last frames are the same image. ${STILL_CAMERA}\n\nShe sits on the ground hugging her knees, asleep: her shoulders rise and fall slowly with her breathing, and her head gently dips〔, her tail occasionally moving〕. Very quiet.\n${LOOP} ${GREEN} ${NO_TEXT} No sound.`,
    upload: 'Asset Library → Pet, with a name such as “Asleep”, then click “Remove Background”.', stage: 'Choreography → The pet cell in the “Night” scene.',
  },
  {
    id: 'pet-away', group: 'pet', title: 'Pet · While You Are Away', where: 'After you have been away for a while, she reads a book while floating above the desktop.', tool: '图生视频',
    size: '1080×1920 or 720×1280 (portrait 9:16)', format: 'MP4 (solid green background) → Remove Background', length: '8 seconds, loop',
    rules: ['Seated full-body view: the pages, her fingers, the tips of her shoes〔 and her tail flukes〕 all stay within the frame.', 'The book stays in the same position, with no readable text on its pages.'],
    how: 'First use image generation, with the three-view turnaround as a reference, to create a green-background full-body image of her sitting and reading, then use it as both the first and last frames.',
    prompt: `The first and last frames are the same image. ${STILL_CAMERA}\nShe sits quietly holding a deep-blue hardcover book in both hands, her eyes moving slowly along a line of text; she blinks, then lowers her eyes to the next line. A bookmark sways gently〔, her tail flukes resting quietly at her feet〕. Her full body stays in frame, the pages stay open, and she does not turn them.\n${LOOP}${GREEN}${NO_TEXT} No sound.`,
    upload: 'Asset Library → Pet, with a name such as “While You Are Away”, then click “Remove Background”.',
  },
  // ── intro ───────────────────────────────────────────────────────────
  {
    id: 'intro', group: 'intro', title: 'Startup Animation', where: 'Plays once in the center of the screen when she appears (at approximately half the screen size), then disappears automatically.', tool: '图生视频',
    size: '1280×800 (16:10) or 1280×720', format: 'MP4; for transparency, use a solid green background and click “Remove Background” after uploading', length: '3–5 seconds, no loop',
    rules: ['A complete entrance: starting with nothing, she appears, and finally holds an attractive pose.', 'Keep it short: anything over 5 seconds feels too long.'],
    how: 'Provide “Pet · Standing Image” or “Character Design Portrait” as the final frame (the first frame can be omitted, allowing the tool to decide how the entrance unfolds).',
    prompt: `The final frame is the reference image. ${STILL_CAMERA}\n\n{开场}\n${GREEN} ${NO_TEXT} No sound.`,
    upload: 'Skin → Startup Animation → Upload.',
  },
  // ── skin ────────────────────────────────────────────────────────────
  {
    id: 'skin-bg', group: 'skin', title: 'Skin Background Image', where: 'The background of the entire dsh interface, with text layered on top.', tool: '生图',
    size: '2560×1600 (16:10)', format: 'JPG or WebP, no larger than 1 MB',
    rules: ['Keep details minimal and contrast low: a great deal of text will be placed on top.', 'Ideally create two versions: a light one (for light mode) and a dark one (for dark mode).', 'Do not include a person’s face: the character will appear in the interface herself.'],
    how: 'Use only the prompt.',
    prompt: `An image for use as a software interface background: {皮肤底}. Very few details, very low contrast, and an overall clean, quiet appearance.\nLandscape 16:10. No people and no objects. ${NO_TEXT}`,
    upload: 'Skin → Upload Skin (place it in the same folder as skin.json).', noHer: true,
  },
]

/** Which of our templates this description is, or none (the user's own). Empty means the template's own. */
const templateOf = (who: string, style: GuideStyle): GuideStyle | undefined =>
  who.trim() === '' ? style : GUIDE_STYLES.find(st => TEMPLATES[st].who === who.trim())

/**
 * Guide text for one template: the tail lines 〔…〕 appear only for the
 * Whale Girl, its own scenes and opening are inserted, and male pronouns are
 * used for him.
 */
export function adapt(text: string, style: GuideStyle = 'anime'): string {
  const t = TEMPLATES[style]
  let out = text.replace(/〔([^〕]*)〕/g, (_, kept: string) => t.whale ? kept : '')
  for (const [key, value] of Object.entries(t.scene)) out = out.split(`{${key}}`).join(value)
  out = out.split('{开场}').join(t.opening)
  if (!t.he) return out
  return out
    .replace(/\bherself\b/g, 'himself')
    .replace(/\bShe\b/g, 'He')
    .replace(/\bshe\b/g, 'he')
    .replace(/\bHer\b/g, 'His')
    .replace(/\bher\b/g, 'his')
}

/** The prompt with the character description inserted, rendered in `style`. */
export function fillPrompt(prompt: string, who: string, style: GuideStyle = 'anime'): string {
  const t = TEMPLATES[style]
  return adapt(prompt, style)
    .split(WHO).join(who.trim() === '' ? t.who : who.trim())
    .split(STYLE).join(t.look)
    .split(Q).join(t.chibi)
}

/** The line before a prompt that states its purpose (it helps the tool follow the brief). */
export function purposeLine(who: string, style: GuideStyle = 'anime'): string {
  const ours = templateOf(who, style)
  return ours === undefined ? 'This is one of the character assets designed for deepseek-harness. Requirements:' : TEMPLATES[ours].purpose
}

/**
 * An asset's whole prompt, to paste as it is: what it is for (when
 * `purpose`), the prompt with your character in it, the three things every
 * picture of her keeps (our Whale Girl only), and its size (and, for a clip,
 * how long), so nothing has to be typed into the tool beside it.
 */
export function promptFor(item: GuideItem, who: string, purpose = true, style: GuideStyle = 'anime'): string {
  const size = item.tool === '图生视频'
    ? `Video dimensions: ${item.size}${item.length === undefined ? '' : `; duration: ${item.length}`}.`
    : `Image dimensions: ${item.size}; format: ${item.format}.`
  const ours = templateOf(who, style)
  const must = item.noHer === true || ours === undefined || !TEMPLATES[ours].whale ? [] : [MUST]
  const clip = item.tool === '图生视频' ? TEMPLATES[style].clip : undefined
  const real = style === 'real' && ours === 'real' && item.noHer !== true
  const prompt = real ? realWhalePrompt(item).replace(NO_TEXT, 'Apart from the existing embroidery on her skirt, no text, subtitles, watermarks, or extra logos.') : item.prompt
  const continuity = real ? [
    'Seen from the front, the braid at her side and the whale-tail hair accessory are both on the right of the picture, the seashell belt clasp is at the center, and the DeepSeek blue whale emblem appears only on the skirt on the left of the picture. Keep the left and right of the reference image; do not mirror. Details that are hidden or outside the frame are not to be redrawn anywhere else.',
  ] : []
  return [...(purpose ? [purposeLine(who, style)] : []), fillPrompt(prompt, who, style), ...(clip === undefined ? [] : [clip]), ...must, ...continuity, size].join('\n')
}

/** The whole guide as a document (docs/素材规格与提示词.md). */
export function guideMarkdown(own?: string, style: GuideStyle = 'anime'): string {
  const text = (s: string) => adapt(s, style)
  const out: string[] = [
    '# Asset Specifications and Prompts',
    '',
    '> This document is generated by `src/core/material-guide.ts` (`node scripts/make-material-doc.mjs`) and contains the same content as the “Her → Asset Guide” page in dsh. On that page, you can replace the character settings with your own, and each prompt has a copy button next to it.',
    '',
    'Her appearance is entirely made up of images and videos you create yourself: we do not generate them for you. We only tell you **what to create, at what size, and with what requirements**, and provide prompts you can copy directly. Paste the prompts into your preferred tools (image generation: Gemini, ChatGPT, Jimeng, etc.; image-to-video: Kling, Jimeng, Hailuo, Vidu, etc., with support for **first and last frames**), then upload the finished assets to “Her → Asset Library” in dsh.',
    '',
    '## How to Use This Document',
    '',
    '1. **Define the character first**: create a character design portrait, generate several versions, and choose the one you like best.',
    '2. **Then create a three-view turnaround**: front, side, and back. Upload it to Asset Library → Three-View Turnaround, and it will appear in the overview.',
    '3. **Derive everything else from the three-view turnaround**: whenever you create an image, provide the turnaround to the tool as reference images; whenever you create a video, create an image first and use it as both the first and last frames. This keeps her appearance consistent across the avatar, desktop, and desktop pet.',
    '4. **Upload to the Asset Library and arrange everything in Choreography**: each item below specifies which row to upload it to and which Choreography scene to place it in.',
    '',
    'You do not have to finish everything at once. At minimum, you only need one **Avatar · Standing Image**, one **Pet · Standing Image** (or one **Desktop · Scene Image**) for her to appear; add the rest whenever you like.',
    '',
    '## Specifications at a Glance',
    '',
    '| Asset | Used For | Dimensions | Format | Duration |',
    '|---|---|---|---|---|',
    ...GUIDE.map(item => `| ${item.title} | ${GUIDE_GROUPS.find(g => g.id === item.group)!.title.replace(/^\d+\. /, '').replace(/ \(.*$/, '')} | ${item.size} | ${item.format} | ${item.length ?? '—'} |`),
    '',
    '## Rules for Every Video',
    '',
    ...VIDEO_RULES.map(rule => `- ${rule}`),
    '',
    '## How to Create a Transparent Background',
    '',
    'Pets (and avatars and startup animations, if desired) need transparent backgrounds, but video tools generally cannot produce transparent video. Here is what to do:',
    '',
    '1. Use a **solid green background** when generating (the prompts already specify `#00B140`), and make sure there is no green on the character.',
    '2. After uploading to the Asset Library, click **“Remove Background”** on that asset: the program uses ffmpeg to remove the background color and generates a transparent WebM (the original file is retained).',
    '3. If the background removal is messy (a green fringe around the edges or a missing patch on the character), the background is probably uneven or the clothing contains a similar color. Generate it again, or try a solid blue background instead.',
    '',
    ...(own === undefined
      ? [
        '## Six Starter Templates',
        '',
        `We provide six templates: ${GUIDE_STYLES.map(st => `**${STYLE_LABEL[st]}**`).join(', ')}. Each prompt below has six versions; open the version you want and copy it. To use your own character, select the closest template on the Asset Guide page in dsh and replace the character settings with yours.`,
        '',
        'Every image and video of the four Whale Girl templates **must retain these three features**: the whale-tail hair accessory on top of her head; the small DeepSeek blue whale logo on her skirt (or shorts or trousers); and the blue whale tail behind her. These are already included in the prompts. The photorealistic girlfriend and boyfriend are fictional adults and do not resemble any real person.',
        '',
        'Each template has its own scene and startup image: the Whale Girls are by the sea (the pixel version is in a pixel-art seaside cottage), the girlfriend is in a sunlit apartment, and the boyfriend is in a study. Their startup images are, respectively, ocean waves, bubbles and ribbons of light, a large bubble, pixel-art waves and a whale tail, wind carrying petals, and walking into the frame to say hello. For the Pixel Art Whale Girl, enable “Pixelated Display” on the “Pixel Animation” page so that she appears on screen as clean, crisp pixels.',
        '',
        ...GUIDE_STYLES.flatMap(st => [`**${STYLE_LABEL[st]}:**`, '', '```', DEFAULT_WHO[st], '```', '']),
        'The “Requirements” and “How to Create It” instructions below are written for the Anime Whale Girl; the girlfriend and boyfriend do not have tails, and their respective scenes are used instead. The prompts have already been adapted accordingly.',
        '',
      ]
      : ['## Your Character', '', '```', own, '```', '']),
  ]
  for (const group of GUIDE_GROUPS) {
    out.push(`## ${group.title}`, '', text(group.about), '')
    for (const item of GUIDE.filter(i => i.group === group.id)) {
      out.push(
        `### ${text(item.title)}`, '',
        `- **Used for**: ${text(item.where)}`,
        `- **Creation method**: ${item.tool === '图生视频' ? 'Image-to-video' : 'Image generation'}`,
        `- **Dimensions**: ${item.size}`,
        `- **Format**: ${item.format}`,
        ...(item.length === undefined ? [] : [`- **Duration**: ${item.length}`]),
        `- **Requirements**:`, ...item.rules.map(rule => `  - ${text(rule)}`),
        `- **How to create it**: ${text(item.how)}`,
        `- **When finished**: ${text(item.upload)}${item.stage === undefined ? '' : ` Then: ${text(item.stage)}`}`,
        ...(own !== undefined
          ? ['', 'Prompt (copy directly):', '', '```', promptFor(item, own, true, style), '```', '']
          : ['', ...GUIDE_STYLES.flatMap(st => [`<details><summary>Prompt · ${STYLE_LABEL[st]}</summary>`, '', '```', promptFor(item, DEFAULT_WHO[st], true, st), '```', '', '</details>', ''])]),
      )
    }
  }
  out.push(
    '## Frequently Asked Questions', '',
    '- **The loop has a visible jump**: the first and last frames are not the same image, or the tool did not end precisely on the requested final frame. Switch to a tool that supports first and last frames, or generate it again.',
    '- **The person changed (a different face or outfit)**: the three-view turnaround was not provided as a reference, or the prompt describes the appearance again in a way that conflicts with the reference. For derived images, describe only the action and scene, leaving appearance to the reference image.',
    '- **The file is too large**: select 1080p or lower when exporting video from the tool; oversized files are flagged after upload to the Asset Library.',
    '- **Want a photorealistic person or another visual style**: simply replace the “Your Character” section; the dimensions and rules remain the same. Obtain the person’s consent before using a real person’s face or voice.',
    '- **Want to import a complete set as an “Appearance” instead of using Choreography**: see [Asset Instructions for the Appearance Workshop](素材生成提示词.md) (anchor poses, background removal, multiple scenes).',
    '',
  )
  return out.join('\n')
}
