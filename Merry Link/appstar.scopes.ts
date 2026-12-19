import { defineScope } from "@appstar/sdk/scopes";
import { z } from "zod";

const coordinate = z.number().int().min(0).max(100);
const size = z.number().int().min(1).max(100);
const marks = z.array(z.object({
  shape: z.enum(["oval", "box", "triangle", "star", "leaf", "heart", "diamond", "crescent", "ring"]),
  color: z.enum(["ivory", "gold", "scarlet", "wine", "pine", "mint", "navy", "blue", "pink", "brown", "ink", "white", "orange", "lilac"]),
  x: coordinate, y: coordinate, w: size, h: size,
  angle: z.number().int().min(-180).max(180),
})).max(8);

export const ornament = defineScope({
  name: "ornament",
  title: "Paint an ornament",
  version: 1,
  help: "Describe a picture or pattern to paint on a glass bauble. Appstar draws it with colored shapes. The glass, cap and hanging loop stay in place.",
  placeholder: "A snowy red cottage at midnight with a golden moon",
  instructions: `Design a small vintage Christmas illustration with bold silhouettes. The host draws the glass ball, gold cap and shine. Paint inside a circle of radius 50 centered at (50,50), y down. Pick glass for the base color. Draw back, middle, front arrays in that order, each at most 8 marks. Marks have center x,y, full width w, full height h and clockwise angle in degrees. Triangle and star point up. Leaf is a pointed vertical oval. Crescent opens right. Use integer values and angle 0 for upright shapes. Build the requested subject from overlapping shapes, keeping the main silhouette large and centered. Use contrasting colors and add small highlights or stars. Always draw at least one visible mark. No text.`,
  input: z.object({ size: z.number().int().min(100).max(100) }),
  output: z.object({
    glass: z.enum(["ruby", "evergreen", "midnight", "ivory", "rose", "ice", "plum", "gold"]),
    back: marks, middle: marks, front: marks,
  }),
  samples: [{ size: 100 }],
});
