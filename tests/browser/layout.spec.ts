import { expect, test } from "@playwright/test";

type Box = { minX: number; minY: number; maxX: number; maxY: number };

/** Bounds of the drawn, top-level parts of the selected screen, in layout coordinates. */
async function screenBoxes(page: import("@playwright/test").Page, locale: string, screen: number): Promise<Box[]> {
  await page.goto(`/?ea&initialScreen=${screen}&locale=${locale}&seed=1`);
  await expect(page.locator("#sim")).toBeVisible();
  await page.waitForFunction(() => {
    type SimGlobal = { joist?: { sim?: { isConstructionCompleteProperty?: { value: boolean } } } };
    return (window as unknown as { phet?: SimGlobal }).phet?.joist?.sim?.isConstructionCompleteProperty?.value === true;
  });
  return page.evaluate(() => {
    type SceneNode = { bounds: Box; children: SceneNode[]; visible: boolean };
    type View = SceneNode & { layoutBounds: Box };
    const { phet } = window as unknown as {
      phet: { joist: { sim: { selectedScreenProperty: { value: { view: View } } } } };
    };
    const { view } = phet.joist.sim.selectedScreenProperty.value;
    const box = ({ minX, minY, maxX, maxY }: Box) => ({ minX, minY, maxX, maxY });
    // Nodes that only carry accessible content have empty, infinite bounds.
    const drawn = view.children.filter(({ visible, bounds }) => visible && Number.isFinite(bounds.minX));
    return [box(view.layoutBounds), ...drawn.map(({ bounds }) => box(bounds))];
  });
}

for (const locale of ["en", "fr", "es"]) {
  for (const screen of [1, 2, 3, 4, 5]) {
    test(`Screen ${screen} fits its layout bounds in ${locale}`, async ({ page }) => {
      const [layout, ...parts] = await screenBoxes(page, locale, screen);
      for (const { minX, minY, maxX, maxY } of parts) {
        expect(minX).toBeGreaterThanOrEqual(layout?.minX ?? NaN);
        expect(minY).toBeGreaterThanOrEqual(layout?.minY ?? NaN);
        expect(maxX).toBeLessThanOrEqual(layout?.maxX ?? NaN);
        expect(maxY).toBeLessThanOrEqual(layout?.maxY ?? NaN);
      }
    });
  }

  test(`Filtering controls clear the charts in ${locale}`, async ({ page }) => {
    const [, charts, , panels] = await screenBoxes(page, locale, 3);
    expect(panels?.minX).toBeGreaterThanOrEqual(charts?.maxX ?? NaN);
  });

  test(`Lab instrument clears the pause and reset buttons in ${locale}`, async ({ page }) => {
    const [, , instrument, , , pause, reset] = await screenBoxes(page, locale, 5);
    expect(instrument?.maxX).toBeLessThanOrEqual(Math.min(pause?.minX ?? NaN, reset?.minX ?? NaN));
  });
}
