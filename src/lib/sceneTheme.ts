export const SCENE_BACKGROUND_CSS_VARIABLE = "--scene-background";

export type CssVariableReader = {
  getPropertyValue: (name: string) => string;
};

export function readSceneBackgroundColor(styles: CssVariableReader): string {
  const color = styles.getPropertyValue(SCENE_BACKGROUND_CSS_VARIABLE).trim();
  if (!color) {
    throw new Error(`Missing CSS variable ${SCENE_BACKGROUND_CSS_VARIABLE}.`);
  }
  return color;
}

/** Read CSS on a theme change, never from the GPU render loop. */
export function observeSceneBackground(apply: (color: string) => void) {
  const root = document.documentElement;
  let previous = "";
  function update() {
    const color = readSceneBackgroundColor(getComputedStyle(root));
    if (previous === color) return;
    previous = color;
    apply(color);
  }
  const observer = new MutationObserver(update);
  observer.observe(root, { attributes: true, attributeFilter: ["class", "style"] });
  observer.observe(document.head, { childList: true, subtree: true, characterData: true });
  update();
  return () => observer.disconnect();
}
