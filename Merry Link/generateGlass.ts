import { createScope } from "@appstar/sdk/behaviors";
import type { Player } from "@/lib/use-appstar-player";
import { ornament } from "./appstar.scopes";
import { glassId } from "./paintedGlass";

export function startPainter(player: Player) {
  const scope = createScope(player, ornament);
  return {
    close: scope.close,
    async paint(prompt: string, refine: boolean) {
      if (!scope.supported) throw Error("Unsupported player");
      const result = refine ? await scope.refine(prompt) : await scope.generate(prompt);
      if (!result) return null;
      const [painting] = await scope.run([{ size: 100 }]);
      return glassId(painting);
    },
  };
}
